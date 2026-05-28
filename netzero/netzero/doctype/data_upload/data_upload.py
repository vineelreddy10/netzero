import frappe
from frappe.model.document import Document


class DataUpload(Document):
    def before_save(self):
        if self.company and not self.company_link:
            company_doc = frappe.db.exists("Company", self.company)
            if company_doc:
                self.company_link = company_doc
