# Learnings - RBAC Phase 2

## Task 8: Data Upload Company Field Data->Link Migration

### Frappe Migration Patch Patterns
- Patches live in `netzero/patches/` and are registered in `patches.txt` under `[post_model_sync]`
- `create_custom_fields()` from `frappe.custom.doctype.custom_field.custom_field` adds custom fields
- `make_property_setter()` from `frappe.custom.doctype.property_setter.property_setter` adds property setters
- Patches must be idempotent — check existence before creating
- Rollback scripts mirror the forward migration (delete custom fields, delete property setters, clear data)

### Dual-Fields Migration Strategy
- Keeps old `company` (Data) field intact — Phase 1 code continues to read it
- Adds `company_link` (Link to Company) — Phase 2 code uses this for multi-company operations
- Old field is hidden via Property Setter, not deleted (zero data loss)
- Controller auto-populates `company_link` from `company` on `before_save` for backward compat

### Key APIs
- `frappe.db.exists("Custom Field", {"dt": "...", "fieldname": "..."})` — check custom field existence
- `frappe.get_all("DocType", fields=[...], filters=...)` — query records for migration mapping
- `frappe.db.set_value("DocType", name, field, value)` — bulk update individual records
- `frappe.log_error(title="...", message="...")` — log migration results
