import frappe
from frappe.model.document import Document


class NetzeroSettings(Document):
    """Singleton doctype for NetZero SaaS configuration settings."""

    def validate(self) -> None:
        """Validate settings values."""
        if self.default_upload_limit < 1:
            frappe.throw("Default upload limit must be at least 1")
        if self.default_retention_days < 1:
            frappe.throw("Default retention days must be at least 1")
