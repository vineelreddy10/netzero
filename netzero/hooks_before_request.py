import frappe
from netzero.services.tenant_service import TenantService


def set_company_context():
    """Set frappe.flags.company before every request.

    Login is NEVER blocked. This sets the company context
    for scoping data access, not for blocking authentication.
    """
    if frappe.session.user == "Administrator":
        return

    if frappe.request and frappe.request.path and frappe.request.path.startswith("/api/method/login"):
        return

    TenantService.enforce_isolation()
