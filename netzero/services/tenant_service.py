from __future__ import annotations

import frappe
from frappe import _

from netzero.services.base import ServiceBase


class TenantService:
    """Tenant isolation and validation service.

    This is Layer 3 of the permission system:
    - Layer 1: DocType-level permissions (JSON)
    - Layer 2: permission_query_conditions (hooks.py)
    - Layer 3: Service-level validation (this class)
    """

    @staticmethod
    def validate_company_access(
        company: str | None = None,
        user: str | None = None,
        operation: str | None = None,
    ) -> bool:
        """Validate user has access to company.

        Checks User Permission records. Returns True/False.
        Does NOT throw — caller decides how to handle denial.
        """
        if not company:
            company = TenantService.get_current_company()
        if not user:
            user = frappe.session.user

        # Superadmin bypass (no company restriction = has access to all)
        if "NetZero Superadmin" in frappe.get_roles(user):
            return True

        # Check User Permission
        has_access = frappe.db.exists(
            "User Permission",
            {
                "user": user,
                "allow": "Company",
                "for_value": company,
            },
        )

        if not has_access:
            # Fallback: check primary_company on User document
            default_company = frappe.db.get_value("User", user, "primary_company")
            if default_company == company:
                return True

        return bool(has_access)

    @staticmethod
    def get_user_companies(user: str | None = None) -> list[str]:
        """Return list of company docnames the user has access to."""
        if not user:
            user = frappe.session.user

        # Superadmin sees all
        if "NetZero Superadmin" in frappe.get_roles(user):
            return frappe.get_list("Company", pluck="name")

        # Get from User Permissions
        company_perms = frappe.get_all(
            "User Permission",
            {
                "user": user,
                "allow": "Company",
            },
            pluck="for_value",
        )

        # Also check primary_company on User
        primary = frappe.db.get_value("User", user, "primary_company")
        if primary and primary not in company_perms:
            company_perms.append(primary)

        return company_perms

    @staticmethod
    def get_current_company() -> str | None:
        """Get the current company context from session/flags."""
        # Check frappe.flags first (set by before_request hook)
        company = frappe.flags.get("company")
        if company:
            return company

        # Fall back to User Permission via ServiceBase
        return ServiceBase.get_current_company()

    @staticmethod
    def scope_query(doctype: str) -> str:
        """Return a WHERE clause for permission_query_conditions.

        This generates a condition that can be used in hooks.py
        permission_query_conditions to filter doctype lists.

        Returns SQL condition like: "company = 'Acme Corp'"
        or empty string for global doctypes.
        """
        company = TenantService.get_current_company()
        if not company:
            return ""

        # Map doctype to their company field
        company_fields = {
            "Data Upload": "company",
            "Company Emission Factor Override": "company",
        }

        field = company_fields.get(doctype)
        if not field:
            return ""  # Global doctype — no filter

        # Check user is not Superadmin (Superadmin sees all)
        if "NetZero Superadmin" in frappe.get_roles():
            return ""

        return f"{field} = '{frappe.db.escape(company)}'"

    # ── Layer 2: permission_query_conditions ──────────────────────────

    @staticmethod
    def scope_query_data_upload(user: str | None = None) -> str:
        """Permission query condition for Data Upload.

        Superadmin: no filter (sees all)
        Others: filter by company_link field
        """
        if not user:
            user = frappe.session.user
        if "NetZero Superadmin" in frappe.get_roles(user) or user == "Administrator":
            return ""
        company = TenantService.get_current_company()
        if company:
            return f"company_link = '{frappe.db.escape(company)}'"
        return ""

    @staticmethod
    def scope_query_override(user: str | None = None) -> str:
        """Permission query condition for Company Emission Factor Override.

        Superadmin: no filter (sees all)
        Others: filter by company field
        """
        if not user:
            user = frappe.session.user
        if "NetZero Superadmin" in frappe.get_roles(user) or user == "Administrator":
            return ""
        company = TenantService.get_current_company()
        if company:
            return f"company = '{frappe.db.escape(company)}'"
        return ""

    @staticmethod
    def scope_query_impersonation_log(user: str | None = None) -> str:
        """Permission query condition for ImpersonationLog.

        Only Superadmin can see impersonation logs.
        """
        if not user:
            user = frappe.session.user
        if "NetZero Superadmin" in frappe.get_roles(user) or user == "Administrator":
            return ""
        return "1=0"

    # ── Layer 2: has_permission ───────────────────────────────────────

    @staticmethod
    def has_permission_data_upload(doc, ptype, user=None):
        """Permission check for Data Upload documents.

        Superadmin: always allowed
        Others: must match company context
        """
        if not user:
            user = frappe.session.user
        if "NetZero Superadmin" in frappe.get_roles(user) or user == "Administrator":
            return True

        doc_company = doc.get("company_link") or doc.get("company")
        if not doc_company:
            return False

        user_company = TenantService.get_current_company()
        return doc_company == user_company

    @staticmethod
    def has_permission_override(doc, ptype, user=None):
        """Permission check for Override documents."""
        if not user:
            user = frappe.session.user
        if "NetZero Superadmin" in frappe.get_roles(user) or user == "Administrator":
            return True

        user_company = TenantService.get_current_company()
        return doc.get("company") == user_company

    @staticmethod
    def has_permission_impersonation_log(doc, ptype, user=None):
        """Only Superadmin can see impersonation logs."""
        if not user:
            user = frappe.session.user
        return "NetZero Superadmin" in frappe.get_roles(user) or user == "Administrator"

    @staticmethod
    def enforce_isolation() -> None:
        """Enforce tenant isolation in the current request.

        Called from before_request hook. Sets frappe.flags.company
        for the duration of the request.
        """
        user = frappe.session.user

        # Skip for system users
        if user == "Administrator" or "NetZero Superadmin" in frappe.get_roles(user):
            return

        # Get primary company from User document
        primary = frappe.db.get_value("User", user, "primary_company")
        if primary:
            frappe.flags.company = primary
        else:
            # Try User Permission
            perms = frappe.get_all(
                "User Permission",
                {
                    "user": user,
                    "allow": "Company",
                },
                pluck="for_value",
                limit=1,
            )

            if perms:
                frappe.flags.company = perms[0]

    @staticmethod
    def company_status_allows_operation(company: str) -> bool:
        """Check if company status allows operations.

        Login is NEVER blocked. This only blocks:
        - Desk access
        - API operations
        - Background jobs
        - Workspace operations

        Returns True if operations allowed, False if blocked.
        """
        status = frappe.db.get_value("Company", company, "company_status")
        if status == "Active":
            return True
        # Draft, Suspended, Archived all block operations
        return False
