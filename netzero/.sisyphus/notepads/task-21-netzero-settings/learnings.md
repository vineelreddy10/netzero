# Task 21 - NetZero Settings Doctype

## Completed
- Created `netzero/doctype/netzero_settings/` with JSON, controller, and `__init__.py`
- JSON defines 9 fields across 2 sections with defaults and proper permissions
- Controller validates `default_upload_limit >= 1` and `default_retention_days >= 1`
- Added 2 API endpoints to `api/endpoints.py`:
  - `GET get_netzero_settings` — available to all authenticated users
  - `POST update_netzero_settings` — Superadmin only
- Ran `bench migrate` successfully

## Pre-existing Issues Fixed
- `impersonation_log/` directory renamed to `impersonationlog/` to match Frappe's `scrub()` output
  - Frappe `scrub("ImpersonationLog")` → `impersonationlog` (no underscore insertion between CamelCase words)
  - The directory was named `impersonation_log/` which caused import failure during migration
  - Files inside also renamed from `impersonation_log.*` → `impersonationlog.*`

## Frappe Naming Gotcha
- `scrub()` only replaces spaces and hyphens, does NOT insert underscores between CamelCase words
- So `scrub("ImpersonationLog")` → `impersonationlog`, NOT `impersonation_log`
- For multi-word doctypes with spaces like "Netzero Settings": `scrub("Netzero Settings")` → `netzero_settings` ✓

## Settings Verified in DB
- All defaults set correctly:
  - default_upload_limit: 100
  - default_retention_days: 365
  - allow_self_registration: 0
  - default_factor_dataset: UK-Gov-2025
  - max_active_overrides: 50
  - track_override_usage: 1
- issingle: 1 (properly set as single doctype)
- Permissions: System Manager (read+write), NetZero Superadmin (read+write), Company Admin (read only)
