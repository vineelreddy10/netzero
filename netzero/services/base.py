from __future__ import annotations

import frappe
from frappe import _


class ServiceBase:
    """Base class for all NetZero SaaS services.

    Clear boundaries:
    - Doctype controllers handle validation
    - Services handle business logic
    - api/ handles HTTP + whitelisting
    - tasks handle background jobs
    """

    @staticmethod
    def get_current_company() -> str | None:
        """Return the company context from the current session."""
        return (
            frappe.flags.get("company")
            or frappe.db.get_value(
                "User Permission",
                {
                    "user": frappe.session.user,
                    "allow": "Company",
                },
                "for_value",
            )
        )

    @staticmethod
    def validate_tenant_access(
        company: str | None = None, user: str | None = None
    ) -> None:
        """Validate that the user has access to the given company.

        Raises frappe.PermissionError if access is denied.
        """
        if not company:
            company = ServiceBase.get_current_company()
        if not company:
            return  # Superadmin with no company restriction
        if not user:
            user = frappe.session.user

        # Check if user has User Permission for this company
        has_access = frappe.db.exists(
            "User Permission",
            {
                "user": user,
                "allow": "Company",
                "for_value": company,
            },
        )
        if not has_access:
            frappe.throw(
                _("You do not have access to company {0}").format(company),
                frappe.PermissionError,
            )

    @staticmethod
    def get_session_user() -> str:
        """Return the current session user."""
        return frappe.session.user

    @staticmethod
    def log_audit(
        doctype: str,
        docname: str,
        action: str,
        company: str | None = None,
        notes: str | None = None,
    ) -> None:
        """Log an audit trail entry (stub for future implementation)."""
        if not company:
            company = ServiceBase.get_current_company()
        # Will be implemented with ImpersonationLog doctype in Task 17
        pass
