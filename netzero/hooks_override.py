import frappe
from frappe import _


def validate_override(doc, method):
    """Validate override effective dates."""
    if doc.effective_from and doc.effective_to:
        if doc.effective_from > doc.effective_to:
            frappe.throw(
                _("Effective From must be before Effective To"),
                frappe.ValidationError,
            )
