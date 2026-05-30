import frappe

def company_query_conditions(user=None):
    if not user:
        user = frappe.session.user
    if "NetZero Superadmin" in frappe.get_roles(user):
        return ""
    return "`tabCompany`.`tenant_enabled` = 1"


def company_has_permission(doc, permtype="read", user=None):
    if not user:
        user = frappe.session.user
    if "NetZero Superadmin" in frappe.get_roles(user):
        return True
    if not frappe.db.get_value("Company", doc.name, "tenant_enabled"):
        return False
    if permtype in ("read", "print", "email", "export", "report"):
        return True
    company_status = frappe.db.get_value("Company", doc.name, "company_status") or "Active"
    if company_status != "Active":
        return False
    return True
