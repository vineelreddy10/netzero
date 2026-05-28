from __future__ import annotations

import frappe
from frappe import _
from frappe.utils import now_datetime, nowdate

from netzero.services.base import ServiceBase


class CompanyService:
    """Handles company CRUD and status lifecycle.

    Status transitions: Draft -> Active -> Suspended -> Archived
    Login is NEVER blocked. Company status blocks operations only.
    """

    VALID_TRANSITIONS: dict[str, list[str]] = {
        "Draft": ["Active"],
        "Active": ["Suspended", "Archived"],
        "Suspended": ["Archived"],
        "Archived": [],  # Terminal state — no transitions allowed
    }

    VALID_STATUSES: tuple[str, ...] = ("Draft", "Active", "Suspended", "Archived")

    # ------------------------------------------------------------------
    # CRUD
    # ------------------------------------------------------------------

    @staticmethod
    def create_company(company_data: dict) -> dict:
        """Create a new company in Draft status.

        Expected keys in company_data:
            - company_name (required, becomes the docname)
            - company_code (optional, falls back to abbreviation)
            - tenant_enabled (optional, defaults to 1)
        """
        company_name = company_data.get("company_name")
        if not company_name:
            frappe.throw(_("company_name is required to create a company"), frappe.MandatoryError)

        if frappe.db.exists("Company", company_name):
            frappe.throw(
                _("Company {0} already exists").format(company_name),
                frappe.DuplicateEntryError,
            )

        doc = frappe.get_doc(
            {
                "doctype": "Company",
                "company_name": company_name,
                "company_status": "Draft",
                "company_code": company_data.get("company_code", ""),
                "tenant_enabled": company_data.get("tenant_enabled", 1),
                "abbr": company_data.get("abbr", company_name[:3].upper()),
                "default_currency": company_data.get("default_currency", "USD"),
                "country": company_data.get("country", ""),
            }
        )
        doc.flags.ignore_permissions = True
        doc.flags.ignore_mandatory = True  # minimal creation per plan
        doc.insert()

        CompanyService._log_audit("Company", doc.name, "created", company=doc.name)

        return CompanyService._company_to_dict(doc)

    @staticmethod
    def get_companies(filters: dict | None = None) -> list[dict]:
        """List companies with optional filters.

        Returns curated fields plus a status_count summary.
        """
        if filters is None:
            filters = {}

        # Whitelist safe fields for listing; pull core + NetZero fields
        fields = [
            "name",
            "company_name",
            "company_status",
            "company_code",
            "tenant_enabled",
            "go_live_date",
            "last_activity",
            "default_currency",
            "country",
            "creation",
        ]

        companies = frappe.get_list(
            "Company",
            filters=filters,
            fields=fields,
            order_by="creation desc",
        )

        # Build a status-count summary for the result set
        status_counts: dict[str, int] = {}
        for c in companies:
            status = c.get("company_status", "Draft")
            status_counts[status] = status_counts.get(status, 0) + 1

        result = list(companies)
        result.append({"_status_counts": status_counts})
        return result

    @staticmethod
    def get_company_detail(company: str) -> dict:
        """Get full company detail with computed stats.

        Stats include active user count and — when the relevant doctypes
        exist — upload and override counts.
        """
        if not frappe.db.exists("Company", company):
            frappe.throw(
                _("Company {0} not found").format(company),
                frappe.DoesNotExistError,
            )

        doc = frappe.get_doc("Company", company)

        detail = CompanyService._company_to_dict(doc)
        detail["stats"] = CompanyService._compute_stats(company)
        return detail

    # ------------------------------------------------------------------
    # Status Lifecycle
    # ------------------------------------------------------------------

    @staticmethod
    def activate_company(company: str) -> dict:
        """Transition company from Draft to Active."""
        doc = CompanyService._get_doc(company)
        CompanyService._validate_transition(doc.company_status, "Active")

        doc.company_status = "Active"
        if not doc.go_live_date:
            doc.go_live_date = nowdate()
        doc.flags.ignore_permissions = True
        doc.save()

        CompanyService._log_audit("Company", company, "activated", company=company)
        return CompanyService._company_to_dict(doc)

    @staticmethod
    def suspend_company(company: str) -> dict:
        """Transition company from Active to Suspended."""
        doc = CompanyService._get_doc(company)
        CompanyService._validate_transition(doc.company_status, "Suspended")

        doc.company_status = "Suspended"
        doc.last_activity = now_datetime()
        doc.flags.ignore_permissions = True
        doc.save()

        CompanyService._log_audit("Company", company, "suspended", company=company)
        return CompanyService._company_to_dict(doc)

    @staticmethod
    def archive_company(company: str) -> dict:
        """Transition company to Archived (from Active or Suspended).

        Also allowed directly from Draft per the plan.
        """
        doc = CompanyService._get_doc(company)
        CompanyService._validate_transition(doc.company_status, "Archived")

        doc.company_status = "Archived"
        doc.flags.ignore_permissions = True
        doc.save()

        CompanyService._log_audit("Company", company, "archived", company=company)
        return CompanyService._company_to_dict(doc)

    # ------------------------------------------------------------------
    # Operation blocking helpers
    # ------------------------------------------------------------------

    @staticmethod
    def get_operation_block_status(company: str) -> str | None:
        """Check whether the company status blocks operations.

        Returns the blocking status string (Draft | Suspended | Archived)
        when operations should be blocked, or *None* when they are
        allowed.

        Login is NEVER blocked — this only gates feature-level operations
        (Desk, API, Jobs, Workspace).
        """
        status = frappe.db.get_value("Company", company, "company_status")
        if status in ("Draft", "Suspended", "Archived"):
            return status
        return None

    @staticmethod
    def assert_operations_allowed(company: str) -> None:
        """Raise frappe.PermissionError if the company status blocks ops.

        Call this from API handlers, job entry-points, and workspace
        initialisation to enforce the status gate.
        """
        blocking = CompanyService.get_operation_block_status(company)
        if blocking:
            frappe.throw(
                _(
                    "Company {0} is in status '{1}'. "
                    "Operations are not allowed. "
                    "Please contact your administrator."
                ).format(company, blocking),
                frappe.PermissionError,
            )

    # ------------------------------------------------------------------
    # Internal helpers
    # ------------------------------------------------------------------

    @staticmethod
    def _validate_transition(current_status: str, target_status: str) -> None:
        """Validate that a status transition is allowed.

        Raises ``frappe.ValidationError`` when the transition is not
        in ``VALID_TRANSITIONS``.
        """
        allowed = CompanyService.VALID_TRANSITIONS.get(current_status, [])
        if target_status not in allowed:
            frappe.throw(
                _("Cannot transition from {0} to {1}. Allowed: {2}").format(
                    current_status,
                    target_status,
                    ", ".join(allowed) if allowed else _("none (terminal state)"),
                ),
                frappe.ValidationError,
            )

    @staticmethod
    def _get_doc(company: str) -> frappe.model.document.Document:
        """Load a Company document or throw."""
        if not frappe.db.exists("Company", company):
            frappe.throw(
                _("Company {0} not found").format(company),
                frappe.DoesNotExistError,
            )
        return frappe.get_doc("Company", company)

    @staticmethod
    def _company_to_dict(doc: frappe.model.document.Document) -> dict:
        """Serialize a Company document to a plain dict.

        Includes the standard ERPNext fields and all NetZero custom
        fields defined in the custom field list.
        """
        return {
            "name": doc.name,
            "company_name": doc.company_name,
            "company_status": doc.get("company_status", "Draft"),
            "company_code": doc.get("company_code", ""),
            "tenant_enabled": doc.get("tenant_enabled", 0),
            "default_factor_dataset": doc.get("default_factor_dataset"),
            "default_reporting_year": doc.get("default_reporting_year"),
            "override_enabled": doc.get("override_enabled", 0),
            "allow_impersonation": doc.get("allow_impersonation", 0),
            "onboarding_completed": doc.get("onboarding_completed", 0),
            "go_live_date": str(doc.get("go_live_date") or ""),
            "last_activity": str(doc.get("last_activity") or ""),
            "active_users": doc.get("active_users", 0),
            "support_owner": doc.get("support_owner"),
            "upload_limit_per_day": doc.get("upload_limit_per_day", 100),
            "upload_retention_days": doc.get("upload_retention_days", 365),
            "abbr": doc.abbr,
            "default_currency": doc.default_currency,
            "country": doc.country,
            "creation": str(doc.creation),
            "modified": str(doc.modified),
        }

    @staticmethod
    def _compute_stats(company: str) -> dict:
        """Compute aggregate statistics for a company."""
        user_count = frappe.db.count(
            "User Permission",
            filters={"allow": "Company", "for_value": company},
        )

        upload_count = 0
        if frappe.db.exists("DocType", "Upload Log"):
            upload_count = frappe.db.count(
                "Upload Log",
                filters={"company": company},
            )

        override_count = 0
        if frappe.db.exists("DocType", "Override Log"):
            override_count = frappe.db.count(
                "Override Log",
                filters={"company": company},
            )

        return {
            "user_count": user_count,
            "total_users": user_count,
            "upload_count": upload_count,
            "override_count": override_count,
        }

    @staticmethod
    def _log_audit(
        doctype: str,
        docname: str,
        action: str,
        company: str | None = None,
    ) -> None:
        """Log an audit trail event via ServiceBase."""
        ServiceBase.log_audit(
            doctype=doctype,
            docname=docname,
            action=action,
            company=company or ServiceBase.get_current_company(),
        )
