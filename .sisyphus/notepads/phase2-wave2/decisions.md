# Decisions - Phase 2 Wave 2

## Task 11 - Override Service

### Status Model Simplified
- Plan originally had Draft/Pending/Approved/Expired/Disabled statuses
- Actual doctype uses Active/Disabled only
- `create_override` → Active, `disable_override` → Disabled, `re_enable_override` → Active
- Effective date range (effective_from/effective_to) handles temporal validity instead of Expired status

### Cache Strategy: Python Dict, Not Redis
- Per-upload dict cache (not `frappe.cache()` / Redis) as specified
- Maps are built once at start via `integrate_override_resolution(company, year)`
- Zero per-row DB lookups during hot calculation loop

### Method Signature
- `get_resolved_factor(factor_id, year, company, factor_map, override_map)` accepts both maps
- Compared to plan which only mentioned `factor_map=None`
- Both maps needed for override > government resolution without DB queries

### Fallback DB Query
- Added `_db_resolve()` for callers that don't use pre-built maps
- Single-row query, explicitly not for hot path use
