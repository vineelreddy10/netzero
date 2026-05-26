import frappe
from frappe.model.document import Document

class EmissionFactor(Document):
    @frappe.whitelist()
    def upload_factors(self):
        """Placeholder - will be implemented in Task 11"""
        frappe.msgprint("Factor upload to be implemented")
