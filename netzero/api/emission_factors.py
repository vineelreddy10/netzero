import frappe
import openpyxl
import re
from datetime import datetime


def parse_emission_factors_xlsx(file_path, default_year=None):
    """Parse the GHG Conversion Factors Excel and return list of dicts.

    Args:
        file_path: Path to the GHG Conversion Factors Excel file.
        default_year: Fallback year if header extraction fails (optional).

    Returns:
        Tuple of (list of factor dicts, list of error messages).
    """
    wb = openpyxl.load_workbook(file_path, data_only=True, read_only=True)
    sheet = wb["Factors by Category"]

    # Extract year from the header row (row 6), column 9 (0-indexed)
    # Header format: "GHG Conversion Factor YYYY"
    header_row = next(sheet.iter_rows(min_row=6, max_row=6, values_only=True))
    header = str(header_row[9]) if header_row[9] is not None else ""
    year_match = re.search(r"(\d{4})", header)
    year = year_match.group(1) if year_match else (default_year or str(datetime.now().year))

    factors = []
    errors = []

    for row in sheet.iter_rows(min_row=7, values_only=True):
        # Columns: A=ID, B=Scope, C=Level1, D=Level2, E=Level3, F=Level4,
        #          G=ColumnText, H=UOM, I=GHG/Unit, J=GHG Conversion Factor 2025
        factor_id = str(row[0]).strip() if row[0] is not None else None
        if not factor_id:
            continue

        scope = str(row[1]).strip() if row[1] is not None else ""
        if scope in ("", "END", "None"):
            continue

        conversion_factor = row[9]
        if conversion_factor is None:
            errors.append(
                f"Missing conversion factor at row: factor_id={factor_id}"
            )
            continue

        try:
            conversion_factor = float(conversion_factor)
        except (ValueError, TypeError):
            errors.append(
                f"Invalid conversion factor at row: "
                f"factor_id={factor_id}, value={conversion_factor}"
            )
            continue

        factors.append(
            {
                "factor_id": factor_id,
                "year": year,
                "scope": scope,
                "level_1": (
                    str(row[2]).strip() if row[2] is not None else ""
                ),
                "level_2": (
                    str(row[3]).strip() if row[3] is not None else ""
                ),
                "level_3": (
                    str(row[4]).strip() if row[4] is not None else ""
                ),
                "level_4": (
                    str(row[5]).strip() if row[5] is not None else ""
                ),
                "column_text": (
                    str(row[6]).strip() if row[6] is not None else ""
                ),
                "uom": (
                    str(row[7]).strip() if row[7] is not None else ""
                ),
                "ghg_unit": (
                    str(row[8]).strip() if row[8] is not None else ""
                ),
                "conversion_factor": conversion_factor,
            }
        )

    wb.close()
    return factors, errors


@frappe.whitelist(methods=["POST"])
def upload_emission_factors(file_url: str | None = None, default_year: str | None = None, replace_year: bool = False) -> dict:
    """Enqueue emission factor upload as a background RQ job.

    For large files (7000+ rows), processing synchronously blocks the HTTP
    response.  This endpoint enqueues the work and returns immediately.

    Master-data handling via ``replace_year``:
        - ``replace_year=False`` (default): **Upsert by factor_id**.  Same ID →
          update existing.  New ID → create.  Safe for uploading corrections.
        - ``replace_year=True``: **Purge all factors for the auto-detected year,
          then insert fresh**.  Use when replacing a full dataset.

    Args:
        file_url: URL of the previously-uploaded Excel file.
        default_year: Override auto-detected year.
        replace_year: If True, delete existing factors for the year first.
    """
    if not file_url:
        file_url = frappe.form_dict.get("file_url")
    if not file_url:
        frappe.throw("No file_url provided")

    if not frappe.db.exists("File", {"file_url": file_url}):
        frappe.throw(f"File not found: {file_url}")

    # Convert string "true"/"false" from form_dict to bool if needed
    if isinstance(replace_year, str):
        replace_year = replace_year.lower() in ("true", "1", "yes")

    job = frappe.enqueue(
        "netzero.api.tasks.process_ef_upload_background",
        file_url=file_url,
        default_year=default_year,
        replace_year=replace_year,
        queue="default",
        timeout=900,
        enqueue_after_commit=True,
    )

    return {
        "status": "queued",
        "job_id": getattr(job, "id", None),
        "message": (
            f"Emission factor upload enqueued. replace_year={replace_year}. "
            "Processing in background..."
        ),
    }


@frappe.whitelist(methods=["GET"])
def list_emission_factors(
    year: str | None = None,
    scope: str | None = None,
    level_1: str | None = None,
    limit: int = 20,
    offset: int = 0,
) -> dict:
    """List emission factors with optional filtering and pagination.

    Args:
        year: Filter by year (e.g. "2025").
        scope: Filter by scope (e.g. "Scope 1").
        level_1: Filter by level_1 category.
        limit: Maximum records to return (default 20).
        offset: Number of records to skip (default 0).

    Returns:
        Dict with factors list, total_count, offset, and limit.
    """
    filters: dict = {}
    if year:
        filters["year"] = year
    if scope:
        filters["scope"] = scope
    if level_1:
        filters["level_1"] = level_1

    fields = [
        "name",
        "factor_id",
        "year",
        "scope",
        "level_1",
        "level_2",
        "level_3",
        "level_4",
        "column_text",
        "uom",
        "ghg_unit",
        "conversion_factor",
    ]

    total_count = frappe.db.count("Emission Factor", filters=filters)

    factors = frappe.db.get_list(
        "Emission Factor",
        filters=filters,
        fields=fields,
        limit_start=offset,
        limit_page_length=limit,
        order_by="creation desc",
    )

    # Get all available distinct years for the filter dropdown
    available_years = frappe.db.sql(
        "SELECT DISTINCT year FROM `tabEmission Factor` ORDER BY year"
    )

    return {
        "factors": factors,
        "total_count": total_count,
        "offset": offset,
        "limit": limit,
        "available_years": [y[0] for y in available_years],
    }


@frappe.whitelist(methods=["DELETE"])
def delete_emission_factor(name: str) -> dict:
    """Delete a single emission factor by name.

    The name is the composite key ``{factor_id}_{year}``.
    """
    if not name:
        return {"status": "error", "message": "name is required"}

    if not frappe.db.exists("Emission Factor", name):
        return {"status": "error", "message": f"Emission factor {name} not found"}

    frappe.db.delete("Emission Factor", {"name": name})
    frappe.db.commit()

    return {"status": "success", "message": f"Emission factor {name} deleted"}


@frappe.whitelist(methods=["GET"])
def list_datasets() -> dict:
    """Return a summary of all datasets in the system.

    Returns:
        Dict with ``datasets`` list (dataset name, year, factor_count,
        active_count, last_imported).
    """
    from netzero.services.factor_service import FactorService

    datasets = FactorService.get_active_datasets()

    return {
        "datasets": datasets,
    }


@frappe.whitelist(methods=["POST"])
def upload_dataset(
    file_url: str | None = None,
    dataset: str | None = None,
    default_year: str | None = None,
    replace_year: bool = False,
) -> dict:
    """Upload a new emission factor dataset.

    Accepts a file upload and assigns a dataset name to all factors.

    Args:
        file_url: URL of the previously-uploaded Excel file.
        dataset: Dataset name (e.g. "UK Government 2025").
        default_year: Override auto-detected year.
        replace_year: If True, delete existing factors for the year + dataset.
    """
    if not file_url:
        file_url = frappe.form_dict.get("file_url")
    if not dataset:
        frappe.throw("dataset is required")
    if not file_url:
        frappe.throw("No file_url provided")

    if not frappe.db.exists("File", {"file_url": file_url}):
        frappe.throw(f"File not found: {file_url}")

    if isinstance(replace_year, str):
        replace_year = replace_year.lower() in ("true", "1", "yes")

    job = frappe.enqueue(
        "netzero.api.tasks.process_ef_upload_background",
        file_url=file_url,
        dataset=dataset,
        default_year=default_year,
        replace_year=replace_year,
        queue="default",
        timeout=900,
        enqueue_after_commit=True,
    )

    return {
        "status": "queued",
        "job_id": getattr(job, "id", None),
        "dataset": dataset,
        "message": (
            f"Dataset upload enqueued. "
            "Processing in background..."
        ),
    }


@frappe.whitelist(methods=["POST"])
def activate_dataset(dataset: str, year: str) -> dict:
    """Activate a dataset, deactivating all others for that year.

    Args:
        dataset: Dataset name to activate.
        year: Target year.
    """
    from netzero.services.factor_service import FactorService

    if not dataset or not year:
        frappe.throw("Both dataset and year are required")

    result = FactorService.activate_dataset(dataset, year)
    return result


@frappe.whitelist(methods=["DELETE"])
def delete_all_emission_factors() -> dict:
    """Delete all emission factors.

    Returns:
        Dict with status and deleted_count.
    """
    count = frappe.db.count("Emission Factor")
    frappe.db.delete("Emission Factor")
    frappe.db.commit()

    return {
        "status": "success",
        "deleted_count": count,
    }
