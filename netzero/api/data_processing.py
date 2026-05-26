"""Excel processor and CO2e calculation engine.

Reads the multi-sheet user template, matches each row to emission factors,
calculates CO2e (all 4 GHG components), and creates Emission Data Entry
child records under a Data Upload parent.
"""

from __future__ import annotations

import json
from datetime import datetime
from typing import Any

import frappe
import openpyxl
from frappe import _
from frappe.utils import now_datetime


# ── Sheet-name → Scope mapping ───────────────────────────────────────────────
# Sheets not listed here are derived from their name prefix.
SHEET_SCOPE_OVERRIDE: dict[str, str] = {
    "Company Vehicles": "Scope 1",
}

SHEETS_TO_SKIP: set[str] = {"Overview", "Company"}


def _generate_month_labels(year: str) -> list[str]:
    """Generate month labels like ``["Jan-2025", ..., "Dec-2025"]``."""
    months: list[str] = [
        "Jan", "Feb", "Mar", "Apr", "May", "Jun",
        "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
    ]
    return [f"{m}-{year}" for m in months]

# ── Helpers ──────────────────────────────────────────────────────────────────


def _derive_scope(sheet_name: str) -> str:
    """Derive scope from sheet name."""
    if sheet_name in SHEET_SCOPE_OVERRIDE:
        return SHEET_SCOPE_OVERRIDE[sheet_name]
    if sheet_name.startswith("Scope 1"):
        return "Scope 1"
    if sheet_name.startswith("Scope 2"):
        return "Scope 2"
    if sheet_name.startswith("Scope 3"):
        return "Scope 3"
    return "Scope 3"  # default


def _is_carbon_factor_column(header: str | None) -> bool:
    """Detect whether a column header indicates a user-supplied carbon factor."""
    if not header:
        return False
    h = str(header).strip().lower()
    # "CO2/unit kg" or similar patterns
    return ("co2" in h or "carbon" in h) and ("unit" in h or "factor" in h or "kg" in h)


def _detect_column_layout(row2: tuple) -> dict[str, int]:
    """Map semantic column names to zero-based column indices.

    Returns a dict with keys: sub_category, type, sub_type, unit,
    carbon_factor, monthly_start, workplace, meter_name, meter_number.
    """
    layout: dict[str, int] = {
        "sub_category": 1,
        "type": 2,
        "sub_type": 3,
        "unit": 4,
        "cost_per_unit": 5,
        "workplace": 6,
        "meter_name": 7,
        "meter_number": 8,
        "carbon_factor": None,
        "monthly_start": 13,
    }

    # Detect carbon factor column from header
    for idx, header in enumerate(row2):
        if _is_carbon_factor_column(header):
            layout["carbon_factor"] = idx
            break

    return layout


def _safe_float(val: Any) -> float | None:
    """Convert value to float, returning None on failure."""
    if val is None:
        return None
    try:
        v = float(val)
        return v
    except (ValueError, TypeError):
        return None


def _clean_str(val: Any) -> str:
    """Convert to stripped string or empty string."""
    if val is None:
        return ""
    return str(val).strip()


# ── Emission factor matching ─────────────────────────────────────────────────


def get_emission_factor(
    scope: str,
    sub_category: str,
    type_val: str,
    sub_type: str,
    uom: str,
    year: str | None = None,
) -> tuple[str | None, str, list[dict]]:
    """Match a template row to an Emission Factor using progressive relaxation.

    Returns:
        Tuple of (emission_factor_name, method, matching_factors_list).
    """

    def _emit_result(name: str | None, method: str, factors: list[dict]) -> tuple:
        if factors and name:
            total_co2e = [f for f in factors if f.ghg_unit == "kg CO2e"]
            if total_co2e:
                return total_co2e[0].name, method, total_co2e
            return factors[0].name, method, factors
        return name, method, factors

    def _query(ef_filters: dict[str, Any]) -> list[dict]:
        return frappe.get_all(
            "Emission Factor", filters=ef_filters,
            fields=["name", "conversion_factor", "ghg_unit", "factor_id"],
            limit_page_length=50,
        )

    def _sql_like(distinct_field: str, filters: dict, pattern: str) -> list[str]:
        clauses = [f"{k}=%s" for k in filters if k != distinct_field]
        vals = [v for k, v in filters.items() if k != distinct_field]
        clauses.append(f"{distinct_field} LIKE %s")
        vals.append(f"%{pattern}%")
        rows = frappe.db.sql(
            f"SELECT DISTINCT {distinct_field} FROM `tabEmission Factor` WHERE {' AND '.join(clauses)}",
            vals, as_dict=True,
        )
        return [r[distinct_field] for r in rows]

    def _split_tokens(text: str) -> list[str]:
        import re
        return [t for t in re.split(r'[/\-\(\)\s]+', text) if t and len(t) > 1]

    # ── Build candidate filters progressively ───────────────────────────
    base: dict[str, Any] = {"scope": scope}
    if year:
        base["year"] = year

    # Collect candidates: list of (filters, method_suffix)
    candidates: list[tuple[dict[str, Any], str]] = []

    # Step 1: Exact match — full filters
    exact = dict(base)
    if uom: exact["uom"] = uom
    if sub_category: exact["level_1"] = sub_category
    if type_val: exact["level_2"] = type_val
    if sub_type: exact["level_3"] = sub_type
    candidates.append((exact, "Direct"))

    # Step 2: Relax uom
    if uom:
        relaxed = {k: v for k, v in exact.items() if k != "uom"}
        candidates.append((relaxed, "Direct-Relaxed"))

    # Step 3: Relax level_2 via LIKE (keep year, drop uom)
    if type_val:
        for token in _split_tokens(type_val):
            l2_base = {"scope": scope}
            if year: l2_base["year"] = year
            for l2_val in _sql_like("level_2", l2_base, token):
                cand = {"scope": scope, "level_2": l2_val}
                if year: cand["year"] = year
                if sub_category: cand["level_1"] = sub_category
                if sub_type: cand["level_3"] = sub_type
                candidates.append((cand, "Direct-Relaxed"))

    # Step 4: Relax level_2 via LIKE, drop level_3 (keep year)
    if type_val:
        for token in _split_tokens(type_val):
            l2_base = {"scope": scope}
            if year: l2_base["year"] = year
            for l2_val in _sql_like("level_2", l2_base, token):
                cand = {"scope": scope, "level_2": l2_val}
                if year: cand["year"] = year
                if sub_category: cand["level_1"] = sub_category
                candidates.append((cand, "Direct-Relaxed"))

    # Step 5: Relax level_3 via LIKE, no level_2 (keep year)
    if sub_type:
        l3_base = {"scope": scope}
        if year: l3_base["year"] = year
        if sub_category: l3_base["level_1"] = sub_category
        for token in _split_tokens(sub_type):
            for l3_val in _sql_like("level_3", l3_base, token):
                cand = {"scope": scope, "level_3": l3_val}
                if year: cand["year"] = year
                if sub_category: cand["level_1"] = sub_category
                candidates.append((cand, "Direct-Relaxed"))

    # Try each candidate, return the first one that yields results
    for filters_candidate, method in candidates:
        result = _query(filters_candidate)
        if result:
            return _emit_result(result[0].name, method, result)

    # ── Nearest-year fallback ────────────────────────────────────────
    if year and sub_category:
        yf = dict(base)
        if uom: yf["uom"] = uom
        if sub_category: yf["level_1"] = sub_category
        if type_val: yf["level_2"] = type_val
        if sub_type: yf["level_3"] = sub_type
        if "year" in yf: del yf["year"]
        distinct_years = frappe.get_all(
            "Emission Factor", filters=yf, pluck="year", distinct=True,
        )
        year_ints = sorted(int(y) for y in distinct_years if y and str(y).isdigit())
        if year_ints:
            target = int(year)
            if target in year_ints:
                best = target
            else:
                prior = [y for y in year_ints if y < target]
                future = [y for y in year_ints if y > target]
                best = max(prior) if prior else (min(future) if future else year_ints[0])
            yf["year"] = str(best)
            result = _query(yf)
            if result:
                return _emit_result(result[0].name, f"Fallback-{best}", result)

    # ── Category Mapping fallback ────────────────────────────────────
    mapping_filters: dict[str, Any] = {}
    if sub_category: mapping_filters["template_sub_category"] = sub_category
    if type_val: mapping_filters["template_type"] = type_val
    if sub_type: mapping_filters["template_sub_type"] = sub_type
    if mapping_filters:
        mapping = frappe.db.get_value("Category Mapping", mapping_filters, "emission_factor")
        if mapping:
            mapped = _query({"name": mapping})
            return _emit_result(mapping, "Fallback", mapped)

    return None, "None", []


# ── CO2e calculation ─────────────────────────────────────────────────────────


def calculate_co2e_components(
    factors_list: list[dict],
    month_value: float,
    carbon_factor_override: float | None,
    matching_method: str,
) -> dict[str, Any]:
    """Calculate all 4 GHG components from matched factors and user value.

    Args:
        factors_list: List of matched emission factor dicts with
            ``conversion_factor`` and ``ghg_unit``.
        month_value: User's input consumption value for the month.
        carbon_factor_override: User-supplied override factor (from
            the CO2/unit kg column in the template).
        matching_method: How the factor was matched (Direct/Fallback/None).

    Returns:
        Dict with ``calculated_co2e``, ``co2_component``, ``ch4_component``,
        ``n2o_component``, and ``matching_method``.
    """
    # ── Override takes precedence ────────────────────────────────────────
    if carbon_factor_override is not None and carbon_factor_override > 0:
        total = month_value * carbon_factor_override
        return {
            "calculated_co2e": round(total, 6),
            "co2_component": round(total, 6),
            "ch4_component": 0.0,
            "n2o_component": 0.0,
            "matching_method": "Override",
        }

    if not factors_list:
        return {
            "calculated_co2e": 0.0,
            "co2_component": 0.0,
            "ch4_component": 0.0,
            "n2o_component": 0.0,
            "matching_method": matching_method,
        }

    # ── Calculate from matched factors ───────────────────────────────────
    calculated_co2e = 0.0
    co2_val = 0.0
    ch4_val = 0.0
    n2o_val = 0.0

    for f in factors_list:
        ghg_unit = str(f.get("ghg_unit", "") or "")
        factor_val = float(f.get("conversion_factor", 0) or 0)

        if ghg_unit == "kg CO2e":
            calculated_co2e = round(month_value * factor_val, 6)
        elif "/" in ghg_unit or ghg_unit.startswith("CO2"):
            # e.g. "kg CO2/unit", "CO2"
            co2_val = round(month_value * factor_val, 6)
        elif "CH4" in ghg_unit.upper():
            ch4_val = round(month_value * factor_val, 6)
        elif "N2O" in ghg_unit.upper():
            n2o_val = round(month_value * factor_val, 6)

    return {
        "calculated_co2e": calculated_co2e,
        "co2_component": co2_val,
        "ch4_component": ch4_val,
        "n2o_component": n2o_val,
        "matching_method": matching_method,
    }


def _extract_year_from_header(header_row, monthly_start):
    """Extract year from the first month column header like 'Jan-2025'."""
    import re
    if len(header_row) > monthly_start and header_row[monthly_start]:
        header_val = str(header_row[monthly_start])
        match = re.search(r'(\d{4})', header_val)
        if match:
            return match.group(1)
    return None


# ── Sheet processing ─────────────────────────────────────────────────────────


def process_sheet(
    wb: openpyxl.Workbook,
    sheet_name: str,
    data_upload_name: str,
    scope: str,
    errors: list[str],
    year: str | None = None,
) -> list[dict[str, Any]]:
    """Process a single sheet from the template and return child entry dicts.

    Scans data rows (starting from row 3), matches to emission factors,
    calculates CO2e for each monthly cell, and returns a list of entry dicts
    ready to be inserted as Emission Data Entry child records.
    """
    ws = wb[sheet_name]

    # Read header row to detect column layout
    header_row = next(ws.iter_rows(min_row=2, max_row=2, values_only=True))
    layout = _detect_column_layout(header_row)

    entries: list[dict[str, Any]] = []

    monthly_start = layout.get("monthly_start", 13)
    template_year = _extract_year_from_header(header_row, monthly_start) or year or str(datetime.now().year)
    month_labels = _generate_month_labels(template_year)

    for row in ws.iter_rows(min_row=3, values_only=True):
        if not row:
            continue

        sub_category = _clean_str(row[layout["sub_category"]] if len(row) > layout["sub_category"] else None)
        type_val = _clean_str(row[layout["type"]] if len(row) > layout["type"] else None)
        sub_type = _clean_str(row[layout["sub_type"]] if len(row) > layout["sub_type"] else None)
        unit = _clean_str(row[layout["unit"]] if len(row) > layout["unit"] else None)

        # Skip completely empty rows / section dividers
        if not sub_category and not type_val:
            continue

        workplace = ""
        meter_name = ""
        meter_number = ""

        if len(row) > layout.get("workplace", 6):
            workplace = _clean_str(row[layout.get("workplace", 6)])
        if len(row) > layout.get("meter_name", 7):
            meter_name = _clean_str(row[layout.get("meter_name", 7)])
        if len(row) > layout.get("meter_number", 8):
            meter_number = _clean_str(row[layout.get("meter_number", 8)])

        # Carbon Factor override (from CO2/unit kg column if present)
        carbon_factor_override: float | None = None
        cf_col = layout.get("carbon_factor")
        if cf_col is not None and len(row) > cf_col:
            carbon_factor_override = _safe_float(row[cf_col])

        # Category header (col A)
        category = _clean_str(row[0] if len(row) > 0 else None)

        # Match to emission factor
        ef_name, method, factors = get_emission_factor(
            scope, sub_category, type_val, sub_type, unit, template_year,
        )

        if not ef_name:
            errors.append(
                f"[{sheet_name}] No factor match: "
                f"sub_category={sub_category}, type={type_val}, "
                f"sub_type={sub_type}, uom={unit}"
            )

        for month_idx, month in enumerate(month_labels):
            col_idx = monthly_start + month_idx
            if col_idx >= len(row):
                continue

            month_val = _safe_float(row[col_idx])
            if month_val is None or month_val <= 0:
                continue

            calc_results = calculate_co2e_components(
                factors,
                month_val,
                carbon_factor_override,
                method,
            )

            entry = {
                "sheet_name": sheet_name,
                "scope": scope,
                "category": category,
                "sub_category": sub_category,
                "type": type_val,
                "sub_type": sub_type,
                "unit": unit,
                "workplace": workplace,
                "meter_name": meter_name,
                "meter_number": meter_number,
                "month": month,
                "month_value": month_val,
                "emission_factor": ef_name or "",
                "calculated_co2e": calc_results["calculated_co2e"],
                "co2_component": calc_results["co2_component"],
                "ch4_component": calc_results["ch4_component"],
                "n2o_component": calc_results["n2o_component"],
                "is_matched": 1 if ef_name else 0,
                "matching_method": calc_results.get("matching_method", method),
                "carbon_factor_override": carbon_factor_override or 0.0,
            }
            entries.append(entry)

    return entries


# ── Orchestrator ─────────────────────────────────────────────────────────────


def process_user_excel(
    file_path: str,
    data_upload_name: str,
    year: str | None = None,
) -> tuple[list[dict[str, Any]], list[str]]:
    """Process the entire user Excel workbook.

    Args:
        file_path: Path to the uploaded Excel file.
        data_upload_name: Name of the parent ``Data Upload`` document.
        year: Reporting year for emission factor matching (optional).

    Returns:
        Tuple of (all_entry_dicts, error_messages).
    """
    wb = openpyxl.load_workbook(file_path, data_only=True, read_only=True)
    errors: list[str] = []
    all_entries: list[dict[str, Any]] = []

    for sheet_name in wb.sheetnames:
        if sheet_name in SHEETS_TO_SKIP:
            continue

        scope = _derive_scope(sheet_name)
        entries = process_sheet(wb, sheet_name, data_upload_name, scope, errors, year)
        all_entries.extend(entries)

    wb.close()
    return all_entries, errors


# ── Whitelisted API endpoint ─────────────────────────────────────────────────


def process_upload() -> dict[str, Any]:
    """Process an uploaded Excel file (internal, not whitelisted).

    This function is called internally by ``process_upload_background`` (the
    RQ worker) and is no longer exposed as a whitelisted API endpoint.
    Use ``upload_data_file`` in ``endpoints.py`` instead.
    """
    file_url: str | None = frappe.form_dict.get("file_url")
    data_upload_name: str | None = frappe.form_dict.get("data_upload")
    year: str | None = frappe.form_dict.get("year")

    if not file_url or not data_upload_name:
        frappe.throw(_("Missing file_url or data_upload parameter"))

    # Resolve file path
    file_doc = frappe.get_doc("File", {"file_url": file_url})
    file_path = file_doc.get_full_path()

    upload_doc = frappe.get_doc("Data Upload", data_upload_name)
    upload_doc.status = "Processing"
    upload_doc.save(ignore_permissions=True)
    frappe.db.commit()

    try:
        entries, errors = process_user_excel(file_path, data_upload_name, year)

        # Re-load the doc to pick up children
        upload_doc = frappe.get_doc("Data Upload", data_upload_name)

        # Append child entries using proper Frappe child table pattern
        for entry_data in entries:
            upload_doc.append("entries", entry_data)

        matched = sum(1 for e in entries if e.get("is_matched"))
        unmatched = len(entries) - matched
        total_co2e = float(sum(e.get("calculated_co2e", 0) or 0 for e in entries))

        upload_doc.total_records = len(entries)
        upload_doc.total_co2e = round(total_co2e, 4)
        upload_doc.scope_summary = json.dumps(
            {
                "total": len(entries),
                "matched": matched,
                "unmatched": unmatched,
            },
            indent=2,
        )
        upload_doc.error_log = "\n".join(errors[:100]) if errors else ""
        upload_doc.status = "Processed"
        upload_doc.save(ignore_permissions=True)
        frappe.db.commit()

        return {
            "data_upload": data_upload_name,
            "status": "success",
            "total_rows": len(entries),
            "total_co2e": round(total_co2e, 4),
            "matched_rows": matched,
            "unmatched_rows": unmatched,
            "errors": errors[:10],
        }

    except Exception as exc:
        upload_doc.status = "Failed"
        upload_doc.error_log = str(exc)
        upload_doc.save(ignore_permissions=True)
        frappe.db.commit()
        frappe.throw(str(exc))
