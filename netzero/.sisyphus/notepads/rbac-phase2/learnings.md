# RBAC Phase 2 - Task 1 Learnings

## Completed Work
- Created 4 custom role fixture JSON files under `netzero/netzero/role/`
- Updated `hooks.py` with fixtures section for Role auto-loading
- Replaced "All" role permissions with specific roles on 3 doctypes

## Role Fixture Locations
- `netzero/netzero/role/net_zero_superadmin/net_zero_superadmin.json`
- `netzero/netzero/role/company_admin/company_admin.json`
- `netzero/netzero/role/company_user/company_user.json`
- `netzero/netzero/role/viewer/viewer.json`

## Fixture Format
Frappe role fixtures use `__meta` block + `doctype`, `role_name`, `desk_access`, `home_page`, `search_bar`, `is_custom` fields.

## hooks.py Pattern
Fixtures section goes at the very end of hooks.py using:
```python
fixtures = [
    {"dt": "Role", "filters": [["name", "in", ["Role1", "Role2", ...]]]}
]
```

## Permission Changes
- **System Manager** preserved on all doctypes (full access)
- **Data Upload**: Superadmin full access; Company Admin/User create+read+write (no delete); Viewer read-only
- **Emission Factor**: Superadmin full access; Company Admin/User/Viewer read-only
- **Category Mapping**: Superadmin full access; Company Admin/User/Viewer read-only
- "All" role permissions removed from all 3 doctypes

## Verification
- All JSON files pass Python json.load() validation
- Each doctype has exactly 5 permission entries (System Manager + 4 new roles)

## 2026-05-27: Task 7 - Docs + Test Scaffold for RBAC

- Created `netzero/tests/test_rbac.py` with class `TestNetZeroRoles`
- 7 test methods covering:
  - `test_all_roles_exist` — confirms 4 custom roles exist in system
  - `test_role_properties` — desk_access and home_page per role
  - `test_data_upload_permissions` — R/W/C/D per role on Data Upload
  - `test_emission_factor_permissions` — Company User read only, Superadmin full access
  - `test_category_mapping_permissions` — Superadmin has R/W on Category Mapping
  - `test_system_manager_preserved` — System Manager retains full access on all 3 doctypes
  - `test_fixtures_in_hooks` — hooks.py contains Role fixtures config
- Pattern matches existing tests: plain functions in a class, `frappe.*` API, `assert` only
- Verified Python syntax compiles cleanly
- Actual permissions verified against JSON definitions:
  - Data Upload: System Manager/Superadmin full, Company Admin/User R/W/C, Viewer R only
  - Emission Factor: System Manager/Superadmin full, Company Admin/User/Viewer R only
  - Category Mapping: System Manager/Superadmin full, Company Admin/User/Viewer R only

## 2026-05-27: Task 9 - Company Emission Factor Override Doctype

- Created new doctype `Company Emission Factor Override` at `netzero/netzero/doctype/company_emission_factor_override/`
- **Doctype JSON**: `company_emission_factor_override.json` with:
  - 9 fields: company (Link→Company), factor_id (Data), override_conversion_factor (Float), override_reason (Small Text), status (Select Active/Disabled, default Active), effective_from (Date), effective_to (Date), approved_by (Data), created_by (Data)
  - autoname: `format:OVR-{company}-{factor_id}` with naming_rule = Expression
  - track_changes: 1
  - Permissions: System Manager full, NetZero Superadmin full, Company Admin R/W/C (no delete), Company User R, Viewer R
- **Controller**: `company_emission_factor_override.py` with:
  - `validate()`: throws if effective_from >= effective_to
  - `before_insert()`: sets created_by = frappe.session.user
- **Pre-existing issue**: `bench migrate` fails with `ModuleNotFoundError: No module named 'netzero.patches.v1_company_field_to_link.execute'` — appears to be a Python 3.14 compatibility issue with the patch import mechanism. Not related to this task.
