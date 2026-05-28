# Learnings

## Task 19 — Permission Query Conditions + has_permission

### What was done
- Uncommented and populated `permission_query_conditions` and `has_permission` dicts in `hooks.py` for 3 doctypes
- Added 6 new static methods to `TenantService`:
  - `scope_query_data_upload` — filters by `company_link`
  - `scope_query_override` — filters by `company`
  - `scope_query_impersonation_log` — `1=0` for non-Superadmins
  - `has_permission_data_upload` — checks `company_link` or `company` matches session
  - `has_permission_override` — checks `company` matches session
  - `has_permission_impersonation_log` — Superadmin only

### Key patterns
1. **Superadmin bypass** — every method checks `"NetZero Superadmin" in frappe.get_roles(user) or user == "Administrator"` first
2. **`permission_query_conditions`** — return SQL WHERE clause string; empty string = no filter (sees all)
3. **`has_permission`** — return boolean; called per-document (after list filtering)
4. **Docstrings kept** — these are the primary public API docs for the hooks.py permission system (security-critical, explains who can see what)
5. **Section separator comments** kept — useful navigation in long class files

### Doctypes with NO company filter (global)
- Emission Factors — government data, global
- Category Mapping — global data

## ImpersonationBanner Component

### Created
- `dashboard/src/components/ImpersonationBanner.tsx` — React component for impersonation banner
- Updated `dashboard/src/layout/AppShell.tsx` — integrated banner before header
- Updated `dashboard/src/layout/AppShell.css` — added `.content-column` flex wrapper replacing grid placements

### Component details
- Uses `useFrappeGetCall` to poll `netzero.api.endpoints.get_impersonation_status` every 30s
- Uses `useFrappePostCall` for `netzero.api.endpoints.end_impersonation`
- Returns `null` (no render) when `is_impersonating` is false
- Amber banner using design tokens: `--warning-bg` background, `--danger` exit button
- Sticky positioning at `z-index: 200`, `top: 0`
- Exit button calls API then reloads page via `window.location.reload()`
- All styles inline following design token conventions

### Layout changes
- New `.content-column` wrapper in AppShell takes `grid-column: 2; grid-row: 1/3` with flex column layout
- `.app-header` and `.app-main` now flex children (no longer direct grid children)
- Headers: `.app-header` gained `min-height: 60px` and `flex-shrink: 0`
- Main: `.app-main` now uses `flex: 1` instead of explicit grid row
- Responsive breakpoint updated: `.content-column` gets `grid-column: 1` on mobile
