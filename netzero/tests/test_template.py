import frappe


def test_download_template_endpoint_exists():
    frappe.call("netzero.api.template.download_template")
    assert frappe.response.get("type") == "download"
    assert frappe.response.get("filename") == "carbon_data_template.xlsx"


def test_get_template_info():
    info = frappe.call("netzero.api.template.get_template_info")
    assert info.get("available") is True
    assert info.get("filename") == "carbon_data_template.xlsx"
    assert info.get("size", 0) > 0
