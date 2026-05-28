import frappe


def daily_cleanup():
    companies = frappe.get_all("Company", pluck="name")
    for company in companies:
        user_count = frappe.db.count("User Permission", {
            "allow": "Company",
            "for_value": company,
        })
        frappe.db.set_value("Company", company, "active_users", user_count, update_modified=False)

    frappe.db.commit()
