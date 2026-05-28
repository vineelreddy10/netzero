from __future__ import annotations

import frappe
from frappe import _
from frappe.utils import today


class OverrideService:
    """Service for company emission factor override resolution and lifecycle.

    Resolution priority:         Override > Government > Not Found
    Cache strategy (per-upload): Pre-build factor_map and override_map dicts
                                 at start of batch processing for zero per-row
                                 DB lookups during the hot calculation loop.
    """

    DOCTYPE = "Company Emission Factor Override"

    # ------------------------------------------------------------------
    # Cache map builders (called once per batch)
    # ------------------------------------------------------------------

    @staticmethod
    def build_factor_map(year: str, dataset: str | None = None) -> dict:
        """Load ALL government factors for a year into an in-memory dict.

        Keys are ``(year, factor_id)`` tuples for O(1) lookups.

        Args:
            year: The reporting year.
            dataset: Optional dataset filter (custom field on Emission Factor).

        Returns:
            ``{(year, factor_id): frappe.db.row}`` — zero per-row queries.
        """
        filters: dict = {"year": year}
        if dataset:
            filters["dataset"] = dataset

        factors = frappe.get_all(
            "Emission Factor",
            filters=filters,
            fields=[
                "name",
                "year",
                "factor_id",
                "conversion_factor",
                "ghg_unit",
                "uom",
                "scope",
                "level_1",
                "level_2",
                "level_3",
                "level_4",
            ],
        )

        return {(str(f.year), f.factor_id): f for f in factors}

    @staticmethod
    def build_override_map(company: str, year: str) -> dict:
        """Load ALL Active overrides for a company into an in-memory dict.

        Only includes overrides whose effective date range overlaps with the
        given year.

        Returns:
            ``{(year, factor_id): frappe.db.row}`` — keyed identically to
            the factor map so resolution is a simple two-dict check.
        """
        overrides = frappe.get_all(
            OverrideService.DOCTYPE,
            filters={
                "company": company,
                "status": "Active",
            },
            fields=[
                "name",
                "factor_id",
                "override_conversion_factor",
                "override_reason",
                "effective_from",
                "effective_to",
                "status",
                "approved_by",
            ],
        )

        year_start = f"{year}-01-01"
        year_end = f"{year}-12-31"

        override_map: dict = {}
        for o in overrides:
            from_date = str(o.effective_from or "")
            to_date = str(o.effective_to or "")

            # Date-range overlap: from <= year_end AND to >= year_start
            if from_date and to_date and from_date <= year_end and to_date >= year_start:
                key = (year, o.factor_id)
                override_map[key] = o

        return override_map

    # ------------------------------------------------------------------
    # Resolution (hot path — no DB queries when maps are pre-built)
    # ------------------------------------------------------------------

    @staticmethod
    def get_resolved_factor(
        factor_id: str,
        year: str,
        company: str,
        factor_map: dict | None = None,
        override_map: dict | None = None,
    ) -> dict:
        """Resolve an emission factor respecting company overrides.

        Resolution priority:
            1. Override (company-specific, must be Active + date-effective)
            2. Government (global factor library)
            3. Not Found

        When ``factor_map`` and ``override_map`` are pre-built (see
        ``integrate_override_resolution``) this method performs **zero**
        database queries — pure dict lookups.

        Returns:
            ``{
                "conversion_factor": float | None,
                "source": "Override" | "Government" | "Not Found",
                "override_id": str | None,
                "factor_name": str,
                "ghg_unit": str | None,
                "uom": str | None,
            }``
        """
        key = (str(year), factor_id)

        # ── 1. Override resolution ───────────────────────────────────────
        if override_map is not None and key in override_map:
            override = override_map[key]
            return {
                "conversion_factor": override.override_conversion_factor,
                "source": "Override",
                "override_id": override.name,
                "factor_name": factor_id,
                "ghg_unit": None,
                "uom": None,
            }

        # ── 2. Government factor resolution ──────────────────────────────
        if factor_map is not None and key in factor_map:
            factor = factor_map[key]
            return {
                "conversion_factor": factor.conversion_factor,
                "source": "Government",
                "override_id": None,
                "factor_name": factor_id,
                "ghg_unit": factor.get("ghg_unit"),
                "uom": factor.get("uom"),
            }

        # ── 3. Fallback DB query (when maps not pre-built) ───────────────
        if factor_map is None or override_map is None:
            return OverrideService._db_resolve(factor_id, year, company)

        # ── 4. Not found in any map ──────────────────────────────────────
        return OverrideService._not_found_result(factor_id)

    # ------------------------------------------------------------------
    # Override CRUD & lifecycle
    # ------------------------------------------------------------------

    @staticmethod
    def create_override(data: dict) -> dict:
        """Create a new override in Active status.

        Expected keys in ``data``:

        - ``company`` *(required)* — Link to Company doctype.
        - ``factor_id`` *(required)* — Emission factor identifier string.
        - ``override_conversion_factor`` *(required)* — The custom factor
          value the company wants to apply.
        - ``effective_from`` *(required)* — Date the override becomes active.
        - ``effective_to`` *(required)* — Date the override expires.
        - ``override_reason`` *(optional)* — Free-text justification.
        - ``approved_by`` *(optional)* — Who approved the override.
        """
        company = data.get("company")
        factor_id = data.get("factor_id")

        if not company:
            frappe.throw(_("company is required"), frappe.MandatoryError)
        if not factor_id:
            frappe.throw(_("factor_id is required"), frappe.MandatoryError)
        if not data.get("override_conversion_factor"):
            frappe.throw(
                _("override_conversion_factor is required"),
                frappe.MandatoryError,
            )

        # Prevent duplicate active overrides for the same company+factor
        existing = frappe.db.exists(
            OverrideService.DOCTYPE,
            {
                "company": company,
                "factor_id": factor_id,
                "status": "Active",
            },
        )
        if existing:
            frappe.throw(
                _("An active override already exists for factor {0} in company {1}").format(
                    factor_id, company
                ),
                frappe.DuplicateEntryError,
            )

        doc = frappe.get_doc(
            {
                "doctype": OverrideService.DOCTYPE,
                "company": company,
                "factor_id": factor_id,
                "override_conversion_factor": data["override_conversion_factor"],
                "override_reason": data.get("override_reason"),
                "status": "Active",
                "effective_from": data.get("effective_from"),
                "effective_to": data.get("effective_to"),
                "approved_by": data.get("approved_by"),
            }
        )
        doc.flags.ignore_permissions = True
        doc.flags.ignore_mandatory = True
        doc.insert()

        return OverrideService._override_to_dict(doc)

    @staticmethod
    def disable_override(name: str) -> dict:
        """Transition an override from Active → Disabled."""
        doc = frappe.get_doc(OverrideService.DOCTYPE, name)

        if doc.status != "Active":
            frappe.throw(
                _("Only Active overrides can be disabled. Current status: {0}").format(
                    doc.status
                ),
                frappe.ValidationError,
            )

        doc.status = "Disabled"
        doc.flags.ignore_permissions = True
        doc.save()

        return OverrideService._override_to_dict(doc)

    @staticmethod
    def re_enable_override(name: str) -> dict:
        """Transition an override from Disabled → Active."""
        doc = frappe.get_doc(OverrideService.DOCTYPE, name)

        if doc.status != "Disabled":
            frappe.throw(
                _("Only Disabled overrides can be re-enabled. Current status: {0}").format(
                    doc.status
                ),
                frappe.ValidationError,
            )

        doc.status = "Active"
        doc.flags.ignore_permissions = True
        doc.save()

        return OverrideService._override_to_dict(doc)

    # ------------------------------------------------------------------
    # Queries
    # ------------------------------------------------------------------

    @staticmethod
    def get_company_overrides(
        company: str,
        filters: dict | None = None,
    ) -> list[dict]:
        """List overrides for a company, newest first.

        Args:
            company: Company name / docname.
            filters: Optional additional filter dict (e.g.
                     ``{"status": "Active"}``).

        Returns:
            List of override dicts suitable for JSON serialisation.
        """
        base_filters: dict = {"company": company}
        if filters:
            base_filters.update(filters)

        overrides = frappe.get_all(
            OverrideService.DOCTYPE,
            filters=base_filters,
            fields=[
                "name",
                "company",
                "factor_id",
                "override_conversion_factor",
                "override_reason",
                "status",
                "effective_from",
                "effective_to",
                "approved_by",
                "created_by",
                "creation",
                "modified",
            ],
            order_by="modified desc",
        )

        return [dict(o) for o in overrides]

    @staticmethod
    def get_override_stats(company: str) -> dict:
        """Return override counts grouped by status for a company.

        Returns:
            ``{"total": int, "Active": int, "Disabled": int}``
        """
        rows = frappe.get_all(
            OverrideService.DOCTYPE,
            filters={"company": company},
            fields=["status", "count(name) as count"],
            group_by="status",
        )

        stats: dict = {"total": 0, "Active": 0, "Disabled": 0}
        for row in rows:
            stats[row.status] = row.count
            stats["total"] += row.count

        return stats

    # ------------------------------------------------------------------
    # Batch integration (hook for data_processing.py / upload_service)
    # ------------------------------------------------------------------

    @staticmethod
    def integrate_override_resolution(company: str, year: str) -> tuple[dict, dict]:
        """Pre-build both factor and override maps for batch processing.

        Call this **once** at the start of upload processing, then pass the
        returned maps to ``get_resolved_factor()`` for every row —
        **zero DB queries** in the hot calculation loop.

        Returns:
            ``(factor_map, override_map)``
        """
        factor_map = OverrideService.build_factor_map(year)
        override_map = OverrideService.build_override_map(company, year)
        return factor_map, override_map

    # ------------------------------------------------------------------
    # Internal helpers
    # ------------------------------------------------------------------

    @staticmethod
    def _db_resolve(factor_id: str, year: str, company: str) -> dict:
        """Fallback resolution that hits the database.

        This is a safety net for callers that do NOT use the pre-built cache
        maps.  Avoid in hot loops.
        """
        # Check for an active, date-effective override
        override = frappe.db.get_value(
            OverrideService.DOCTYPE,
            {
                "company": company,
                "factor_id": factor_id,
                "status": "Active",
                "effective_from": ("<=", f"{year}-12-31"),
                "effective_to": (">=", f"{year}-01-01"),
            },
            ["name", "override_conversion_factor"],
            as_dict=True,
        )

        if override:
            return {
                "conversion_factor": override.override_conversion_factor,
                "source": "Override",
                "override_id": override.name,
                "factor_name": factor_id,
                "ghg_unit": None,
                "uom": None,
            }

        # Check for a government factor
        factor = frappe.db.get_value(
            "Emission Factor",
            {"year": year, "factor_id": factor_id},
            ["name", "conversion_factor", "ghg_unit", "uom"],
            as_dict=True,
        )

        if factor:
            return {
                "conversion_factor": factor.conversion_factor,
                "source": "Government",
                "override_id": None,
                "factor_name": factor_id,
                "ghg_unit": factor.get("ghg_unit"),
                "uom": factor.get("uom"),
            }

        return OverrideService._not_found_result(factor_id)

    @staticmethod
    def _not_found_result(factor_id: str) -> dict:
        return {
            "conversion_factor": None,
            "source": "Not Found",
            "override_id": None,
            "factor_name": factor_id,
            "ghg_unit": None,
            "uom": None,
        }

    @staticmethod
    def _override_to_dict(doc) -> dict:
        """Convert a frappe Document to a plain dict for API responses."""
        return {
            "name": doc.name,
            "company": doc.company,
            "factor_id": doc.factor_id,
            "override_conversion_factor": doc.override_conversion_factor,
            "override_reason": doc.get("override_reason"),
            "status": doc.status,
            "effective_from": str(doc.effective_from or ""),
            "effective_to": str(doc.effective_to or ""),
            "approved_by": doc.get("approved_by"),
            "created_by": doc.get("created_by"),
            "creation": str(doc.creation),
            "modified": str(doc.modified),
        }
