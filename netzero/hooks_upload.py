import frappe
from frappe import _
from netzero.services.tenant_service import TenantService


def validate_upload(doc, method):
    """Validate Data Upload against company context."""
    if doc.is_new():
        if not doc.company_link:
            company = TenantService.get_current_company()
            if company:
                doc.company_link = company

        company = doc.company_link or doc.company
        if company:
            status = frappe.db.get_value("Company", company, "company_status")
            if status != "Active":
                frappe.throw(
                    _("Company is not active. Current status: {0}").format(status),
                    frappe.ValidationError,
                )
