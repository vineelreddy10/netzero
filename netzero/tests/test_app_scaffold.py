import frappe


def test_app_name_hook():
    app_names = frappe.get_hooks("app_name")
    assert "netzero" in app_names, f"Expected 'netzero' in app_names, got {app_names}"


def test_app_include_js_not_empty():
    js_hooks = frappe.get_hooks("app_include_js")
    assert js_hooks, "app_include_js should not be empty"
    assert any("dashboard" in path for path in js_hooks), (
        f"Expected dashboard JS path, got {js_hooks}"
    )


def test_bench_is_functional():
    exists = frappe.db.exists("DocType", "DocType")
    assert exists, f"DocType DocType should exist in a functional bench, got {exists}"
