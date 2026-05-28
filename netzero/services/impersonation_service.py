import frappe
from frappe import _
from frappe.utils import now_datetime


class ImpersonationService:
    """Handles superadmin impersonation using native Frappe session switching.

    Uses ONLY frappe.set_user() -- NO custom session manipulation.
    """

    @staticmethod
    def start_impersonation(target_user: str, company: str | None = None) -> dict:
        """Start impersonating a target user.

        Uses native frappe.set_user() for safe session switching.
        Creates audit log entry.

        Restrictions:
        - Cannot impersonate another NetZero Superadmin
        - No nested impersonation (check if already impersonating)
        """
        actor = frappe.session.user

        # Prevent Superadmin-to-Superadmin impersonation
        target_roles = frappe.get_roles(target_user)
        if "NetZero Superadmin" in target_roles:
            frappe.throw(
                _("Cannot impersonate another Superadmin user"),
                frappe.PermissionError,
            )

        # Prevent nested impersonation (track via frappe.flags)
        active = frappe.get_all(
            "ImpersonationLog",
            filters={"actor": actor, "end_time": ("is", "not set")},
            limit=1,
        )
        if active:
            frappe.throw(
                _("Already impersonating. End current impersonation first."),
                frappe.PermissionError,
            )

        # Store original user
        frappe.flags.impersonation_original_user = actor

        # Create audit log BEFORE session switch
        log = frappe.get_doc(
            {
                "doctype": "ImpersonationLog",
                "actor": actor,
                "target_user": target_user,
                "company": company,
                "timestamp": now_datetime(),
            }
        )
        log.insert(ignore_permissions=True)

        # Switch session using NATIVE Frappe method
        frappe.set_user(target_user)

        return {
            "status": "active",
            "actor": actor,
            "target_user": target_user,
            "company": company,
        }

    @staticmethod
    def end_impersonation() -> dict:
        """End impersonation and restore original user."""
        original_user = frappe.flags.get("impersonation_original_user")
        if not original_user:
            frappe.throw(
                _("No active impersonation session found"),
                frappe.PermissionError,
            )

        current_user = frappe.session.user

        # Log end
        active_logs = frappe.get_all(
            "ImpersonationLog",
            filters={
                "target_user": current_user,
                "end_time": ("is", "not set"),
            },
            limit=1,
        )

        if active_logs:
            log = frappe.get_doc("ImpersonationLog", active_logs[0].name)
            log.end_time = now_datetime()
            log.save(ignore_permissions=True)

        # Restore using NATIVE Frappe method
        frappe.set_user(original_user)
        frappe.flags.impersonation_original_user = None

        return {
            "status": "ended",
            "original_user": original_user,
        }

    @staticmethod
    def get_active_impersonation() -> dict | None:
        """Check if current session is an impersonation."""
        original = frappe.flags.get("impersonation_original_user")
        if original:
            return {
                "actor": original,
                "target_user": frappe.session.user,
            }
        return None

    @staticmethod
    def get_history(filters: dict | None = None) -> list:
        """Get impersonation audit history."""
        if not filters:
            filters = {}
        logs = frappe.get_all(
            "ImpersonationLog",
            filters=filters,
            fields=["actor", "target_user", "company", "timestamp", "end_time"],
            order_by="timestamp desc",
            limit_page_length=50,
        )
        return logs
