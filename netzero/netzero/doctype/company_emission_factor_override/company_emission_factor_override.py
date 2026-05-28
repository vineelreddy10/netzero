import frappe
from frappe import _
from frappe.model.document import Document


class CompanyEmissionFactorOverride(Document):
    def validate(self):
        if self.effective_from and self.effective_to:
            if self.effective_from >= self.effective_to:
                frappe.throw(
                    _("Effective From must be earlier than Effective To")
                )

    def before_insert(self):
        self.created_by = frappe.session.user
