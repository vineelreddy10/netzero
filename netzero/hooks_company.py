import frappe
from frappe import _


def validate_company_status(doc, method):
    """Validate company status transitions.

    Called during Company.validate(). Login is NEVER blocked.
    Only Active status allows operations.

    Prevent invalid transitions when saving:
    - Draft -> Active
    - Active -> Suspended or Archived
    - Suspended -> Archived
    - Archived -> (terminal state)
    """
    if doc.is_new():
        return

    old_doc = frappe.db.get_value("Company", doc.name, "company_status", as_dict=True)
    if not old_doc:
        return

    old_status = old_doc.get("company_status")
    new_status = doc.company_status

    if old_status == new_status:
        return

    VALID_TRANSITIONS = {
        "Draft": ["Active"],
        "Active": ["Suspended", "Archived"],
        "Suspended": ["Archived"],
        "Archived": [],
    }

    allowed = VALID_TRANSITIONS.get(old_status, [])
    if new_status not in allowed:
        frappe.throw(
            _("Cannot transition Company from {0} to {1}. Allowed: {2}").format(
                old_status, new_status, ", ".join(allowed) or "none"
            ),
            frappe.ValidationError,
        )


def on_company_update(doc, method):
    """Update last_activity when company changes."""
    if not doc.flags.get("skip_last_activity"):
        frappe.db.set_value("Company", doc.name, "last_activity", frappe.utils.now_datetime())
