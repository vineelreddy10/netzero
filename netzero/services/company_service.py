import frappe

COMPANY_STATUS_RULES = {
    "Draft": {"login": False, "uploads": False, "calculations": False, "write": False, "read": False},
    "Active": {"login": True, "uploads": True, "calculations": True, "write": True, "read": True},
    "Suspended": {"login": False, "uploads": False, "calculations": False, "write": False, "read": True},
    "Archived": {"login": False, "uploads": False, "calculations": False, "write": False, "read": True},
}

def validate_company_access(company, action):
    """Check if company status allows action. Raises PermissionError if blocked. Returns True if allowed."""
    status = frappe.db.get_value("Company", company, "company_status")
    if not status:
        frappe.throw("Company {} not found".format(company))
    rules = COMPANY_STATUS_RULES.get(status, COMPANY_STATUS_RULES["Active"])
    if not rules.get(action, True):
        frappe.throw(
            "Company {} is {}. {} is not allowed.".format(company, status, action),
            frappe.PermissionError,
        )
    return True

def get_company_status(company):
    """Get current company_status."""
    return frappe.db.get_value("Company", company, "company_status") or "Active"

def is_company_active(company):
    """Check if company is in Active status."""
    return get_company_status(company) == "Active"

def is_company_historical(company):
    """Check if company is Archived (historical, read-only)."""
    return get_company_status(company) == "Archived"
