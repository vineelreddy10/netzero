from __future__ import annotations

import json
from typing import Any

import frappe
from frappe import _

from netzero.services.base import ServiceBase


class UploadService:
    """Handles tenant-scoped upload operations with override resolution.

    Provides create, process, list, cancel, and retry operations for Data Upload
    documents, scoped to the current company context.

    Override integration (Task 11):
    - Pre-builds factor_map and override_map at calculation start
    - Stores them in frappe.flags for zero per-row DB lookups
    - ``get_resolved_factor`` mirrors OverrideService.get_resolved_factor
    """

    # ------------------------------------------------------------------
    # CRUD
    # ------------------------------------------------------------------

    @staticmethod
    def create_upload(
        file_url: str,
        file_name: str | None = None,
        company: str | None = None,
        reporting_year: str | None = None,
        title: str | None = None,
    ) -> dict:
        """Create a Data Upload with company context from session.

        Args:
            file_url: URL of the uploaded file (from Frappe's upload API).
            file_name: Original filename for display.
            company: Company docname. Defaults to session company.
            reporting_year: Reporting year for emission factor matching.
            title: Display title. Defaults to file_name.

        Returns:
            Data Upload document as a dict.
        """
        if not company:
            company = ServiceBase.get_current_company()
        if not company:
            frappe.throw(_("No company context available"), frappe.PermissionError)

        ServiceBase.validate_tenant_access(company)

        if not title:
            title = file_name or "Data Upload"

        doc = frappe.get_doc(
            {
                "doctype": "Data Upload",
                "title": title,
                "uploaded_file": file_url,
                "company": company,
                "company_link": company,
                "reporting_period": reporting_year,
                "file_owner": frappe.session.user,
                "status": "Draft",
            }
        )
        doc.insert(ignore_permissions=True)
        frappe.db.commit()

        return doc.as_dict()

    @staticmethod
    def process_upload(upload_name: str) -> dict:
        """Process a Data Upload with override resolution.

        Pre-builds factor_map and override_map, delegates to the existing
        ``process_user_excel`` pipeline, and updates the upload document
        with calculation results.

        Args:
            upload_name: Name of the ``Data Upload`` document.

        Returns:
            Summary dict with status, counts, and errors.
        """
        from netzero.api.data_processing import process_user_excel

        upload_doc = frappe.get_doc("Data Upload", upload_name)

        if upload_doc.status not in ("Draft", "Queued"):
            frappe.throw(
                _("Upload {0} is in status '{1}' and cannot be processed").format(
                    upload_name, upload_doc.status
                )
            )

        company = upload_doc.company_link or upload_doc.company
        year = upload_doc.reporting_period

        if not company:
            frappe.throw(_("Upload {0} has no company set").format(upload_name))

        if not upload_doc.uploaded_file:
            frappe.throw(_("Upload {0} has no file attached").format(upload_name))

        file_doc = frappe.get_doc("File", {"file_url": upload_doc.uploaded_file})
        file_path = file_doc.get_full_path()

        factor_map = UploadService._build_factor_map(year)
        override_map = UploadService._build_override_map(company, year)

        upload_doc.status = "Processing"
        upload_doc.save(ignore_permissions=True)
        frappe.db.commit()

        try:
            # Store maps in request flags for OverrideService resolution
            # during calculation (Task 11 integration point)
            frappe.flags.factor_map = factor_map
            frappe.flags.override_map = override_map

            entries, errors = process_user_excel(
                file_path, upload_name, year
            )

            # Re-load to pick up child entries created during processing
            upload_doc = frappe.get_doc("Data Upload", upload_name)

            for entry_data in entries:
                upload_doc.append("entries", entry_data)

            matched = sum(1 for e in entries if e.get("is_matched"))
            unmatched = len(entries) - matched
            total_co2e = float(
                sum(e.get("calculated_co2e", 0) or 0 for e in entries)
            )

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
                "data_upload": upload_name,
                "status": "success",
                "total_rows": len(entries),
                "total_co2e": round(total_co2e, 4),
                "matched_rows": matched,
                "unmatched_rows": unmatched,
                "errors": errors[:10],
            }

        except Exception as exc:
            upload_doc = frappe.get_doc("Data Upload", upload_name)
            upload_doc.status = "Failed"
            upload_doc.error_log = str(exc)
            upload_doc.save(ignore_permissions=True)
            frappe.db.commit()
            raise

        finally:
            frappe.flags.pop("factor_map", None)
            frappe.flags.pop("override_map", None)

    @staticmethod
    def get_company_uploads(
        company: str,
        filters: dict | None = None,
        limit: int = 50,
        offset: int = 0,
    ) -> list[dict]:
        """List uploads scoped to a company.

        Args:
            company: Company docname to scope the query.
            filters: Additional frappe.get_all filters.
            limit: Max results (default 50).
            offset: Query offset (default 0).

        Returns:
            List of Data Upload dicts, ordered by creation descending.
        """
        ServiceBase.validate_tenant_access(company)

        base_filters: dict[str, Any] = {"company_link": company}
        if filters:
            base_filters.update(filters)

        return frappe.get_all(
            "Data Upload",
            filters=base_filters,
            fields=[
                "name",
                "title",
                "status",
                "company",
                "company_link",
                "reporting_period",
                "total_records",
                "total_co2e",
                "scope_summary",
                "error_log",
                "file_owner",
                "creation",
            ],
            order_by="creation desc",
            limit=limit,
            offset=offset,
        )

    @staticmethod
    def cancel_upload(upload_name: str) -> dict:
        """Cancel an upload that is still in a cancellable state.

        Only uploads with status Draft, Queued, or Processing can be
        cancelled.  Sets status to ``Failed`` with a cancellation message.

        Args:
            upload_name: Name of the ``Data Upload`` document.

        Returns:
            Updated Data Upload document as a dict.
        """
        upload_doc = frappe.get_doc("Data Upload", upload_name)

        if upload_doc.status not in ("Draft", "Queued", "Processing"):
            frappe.throw(
                _("Upload {0} is in status '{1}' and cannot be cancelled").format(
                    upload_name, upload_doc.status
                )
            )

        upload_doc.status = "Failed"
        upload_doc.error_log = "Cancelled by user"
        upload_doc.save(ignore_permissions=True)
        frappe.db.commit()

        return upload_doc.as_dict()

    @staticmethod
    def retry_upload(upload_name: str) -> dict:
        """Retry a failed upload.

        Only uploads in ``Failed`` status can be retried. Delegates to
        ``process_upload`` for the actual re-processing.

        Args:
            upload_name: Name of the ``Data Upload`` document.

        Returns:
            Summary dict from ``process_upload``.
        """
        upload_doc = frappe.get_doc("Data Upload", upload_name)

        if upload_doc.status != "Failed":
            frappe.throw(
                _("Upload {0} is in status '{1}' and cannot be retried").format(
                    upload_name, upload_doc.status
                )
            )

        return UploadService.process_upload(upload_name)

    # ------------------------------------------------------------------
    # Override / factor resolution helpers (Task 11 integration)
    # ------------------------------------------------------------------

    @staticmethod
    def get_resolved_factor(
        factor_id: str,
        year: str | None = None,
        company: str | None = None,
    ) -> tuple[float | None, str, str | None]:
        """Resolve a factor value with override support.

        Priority:  override_map  >  factor_map  >  None.

        Mirrors the expected ``OverrideService.get_resolved_factor``
        signature (Task 11) so both services can be used interchangeably.

        Args:
            factor_id: Factor identifier (from the Emission Factor doctype).
            year: Reporting year for map key matching.
            company: Company for override lookup (used when override_map
                     was not pre-built for this company).

        Returns:
            Tuple of ``(value, source, override_id)``:
            - ``value``: The resolved factor conversion value, or None.
            - ``source``: ``"override"``, ``"factor"``, or ``"none"``.
            - ``override_id``: The override docname if source is override.
        """
        override_map = frappe.flags.get("override_map", {})
        factor_map = frappe.flags.get("factor_map", {})

        key = (factor_id, year or "")

        # Check override first
        if key in override_map:
            ov = override_map[key]
            val = float(ov.get("override_conversion_factor", 0) or 0)
            if val > 0:
                return val, "override", ov.get("name")

        # Fall back to factor map
        if key in factor_map:
            f = factor_map[key]
            val = float(f.get("conversion_factor", 0) or 0)
            if val > 0:
                return val, "factor", None

        return None, "none", None

    # ------------------------------------------------------------------
    # Private helpers
    # ------------------------------------------------------------------

    @staticmethod
    def _build_factor_map(year: str | None = None) -> dict[tuple[str, str], dict]:
        """Pre-build a factor map for zero-DB-lookup during calculation.

        Loads all Emission Factors (optionally filtered by year) into a
        dict keyed by ``(factor_id, year)`` for O(1) lookup.

        Args:
            year: If provided, only factors for this year are loaded.

        Returns:
            Dict mapping ``(factor_id, year)`` to factor dict.
        """
        filters: dict[str, Any] = {}
        if year:
            filters["year"] = year

        factors = frappe.get_all(
            "Emission Factor",
            filters=filters,
            fields=[
                "name",
                "factor_id",
                "conversion_factor",
                "ghg_unit",
                "scope",
                "year",
            ],
            limit_page_length=10000,
        )

        return {(f["factor_id"], f.get("year", "")): f for f in factors}

    @staticmethod
    def _build_override_map(
        company: str, year: str | None = None
    ) -> dict[tuple[str, str], dict]:
        """Pre-build an override map for zero-DB-lookup during calculation.

        Tries to delegate to ``OverrideService.get_override_map`` (Task 11).
        Falls back gracefully to an empty dict for Phase 1 backward
        compatibility when OverrideService is not yet available.

        Args:
            company: Company docname to scope overrides.
            year: Optional year filter for date-effective overrides.

        Returns:
            Dict of ``{(factor_id, year): override_dict, ...}``.
        """
        try:
            from netzero.services.override_service import OverrideService

            if hasattr(OverrideService, "get_override_map"):
                return OverrideService.get_override_map(company, year)
        except Exception:
            pass

        # Phase 1 fallback: query overrides directly from the database
        filters: dict[str, Any] = {
            "company": company,
            "status": "Active",
        }
        overrides = frappe.get_all(
            "Company Emission Factor Override",
            filters=filters,
            fields=[
                "name",
                "factor_id",
                "override_conversion_factor",
                "company",
            ],
            limit_page_length=10000,
        )

        return {(o["factor_id"], year or ""): o for o in overrides}
