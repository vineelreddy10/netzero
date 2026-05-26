import frappe
import json
from typing import Any


def process_upload_background(file_url: str, data_upload_name: str) -> None:
    """Process uploaded Excel file in background (RQ job).

    This function is called via ``frappe.enqueue`` so the HTTP endpoint
    returns immediately with a ``queued`` status.  The actual processing
    (parsing, matching, CO2e calculation) happens asynchronously in an
    RQ worker.

    Args:
        file_url: URL of the uploaded file attachment.
        data_upload_name: Name of the ``Data Upload`` parent document.
    """
    from netzero.api.data_processing import process_user_excel

    file_doc = frappe.get_doc("File", {"file_url": file_url})
    file_path = file_doc.get_full_path()

    upload_doc = frappe.get_doc("Data Upload", data_upload_name)
    upload_doc.status = "Processing"
    upload_doc.save(ignore_permissions=True)
    frappe.db.commit()

    try:
        entries, errors = process_user_excel(file_path, data_upload_name)

        upload_doc = frappe.get_doc("Data Upload", data_upload_name)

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
    except Exception as exc:
        upload_doc = frappe.get_doc("Data Upload", data_upload_name)
        upload_doc.status = "Failed"
        upload_doc.error_log = str(exc)
        upload_doc.save(ignore_permissions=True)
        frappe.db.commit()


def process_ef_upload_background(file_url: str, default_year: str | None = None, replace_year: bool = False) -> None:
    """Parse and store emission factors from a GHG Excel file in the background.

    Runs as an RQ job so large uploads (7000+ rows) don't block the HTTP response.

    Master-data handling:
        - Default mode (replace_year=False): **Upsert by factor_id**. Same ID → update
          existing. New ID → create. This handles corrections to an existing year's file.
        - Replace mode (replace_year=True): **Delete all factors for the detected year,
          then insert fresh**. Use this when the government releases a completely
          revised dataset and you want a clean slate.

    Args:
        file_url: URL of the uploaded file.
        default_year: Override the auto-detected year (optional).
        replace_year: If True, purge all factors for the year before inserting.
    """
    from netzero.api.emission_factors import parse_emission_factors_xlsx

    file_doc = frappe.get_doc("File", {"file_url": file_url})
    file_path = file_doc.get_full_path()
    factors, errors = parse_emission_factors_xlsx(file_path, default_year=default_year)

    if not factors:
        frappe.log_error("No emission factors parsed from file", "EF Upload")
        return

    detected_year = factors[0]["year"]

    if replace_year:
        deleted = frappe.db.sql(
            "DELETE FROM `tabEmission Factor` WHERE year=%s", (detected_year,)
        )
        frappe.db.commit()
        frappe.log_error(
            f"Replaced {deleted} emission factors for year {detected_year}",
            "EF Upload",
        )

    created = 0
    updated = 0

    for factor_data in factors:
        factor_id = factor_data["factor_id"]
        year_val = factor_data["year"]
        name = f"{factor_id}_{year_val}"

        existing = frappe.db.exists("Emission Factor", name)
        if existing:
            doc = frappe.get_doc("Emission Factor", name)
            doc.update(factor_data)
            doc.save()
            updated += 1
        elif frappe.db.exists("Emission Factor", {"factor_id": factor_id, "year": year_val}):
            existing_name = frappe.db.get_value(
                "Emission Factor",
                {"factor_id": factor_id, "year": year_val},
                "name",
            )
            doc = frappe.get_doc("Emission Factor", existing_name)
            doc.update(factor_data)
            doc.save()
            updated += 1
        else:
            doc = frappe.get_doc(
                doctype="Emission Factor",
                name=name,
                **factor_data,
            )
            doc.insert()
            created += 1

    frappe.db.commit()
