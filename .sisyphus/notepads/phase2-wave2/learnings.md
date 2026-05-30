# Learnings - Phase 2 Wave 2

## Task 11 - Override Service

### Doctype Structure
- Override doctype is `Company Emission Factor Override` (not `Override` or `Emission Factor Override`)
- Naming: `format:OVR-{company}-{factor_id}` (Expression-based)
- Statuses: `Active` | `Disabled` (not Draft/Pending/Approved/Expired as originally planned)
- Effective dates are Date type, required on both from/to
- Controller validates `effective_from < effective_to`
- Only `company`, `factor_id`, `override_conversion_factor`, `effective_from`, `effective_to` are required fields

### Factor Map Cache Pattern
- Two separate dicts: `factor_map` (government factors) and `override_map` (company overrides)
- Both keyed by `(year, factor_id)` for O(1) lookup
- `build_factor_map(year, dataset)` loads ALL factors for a year
- `build_override_map(company, year)` loads ALL Active overrides, filtered by date overlap
- Resolution: Override > Government > Not Found
- Fallback `_db_resolve` for non-cached usage (single-row query, not for hot path)

### Resolution Output
- Returns: `{conversion_factor, source, override_id, factor_name, ghg_unit, uom}`
- source is one of: "Override", "Government", "Not Found"

### Key Patterns
- Static methods (no instance state), matching existing service pattern
- `flags.ignore_permissions = True` for service-level operations
- `flags.ignore_mandatory = True` for minimal creation
- Duplicate check before create_override
- Status validation in disable/re_enable

## Task 12 - Upload Service

### Existing Upload Flow
- `endpoints.py:upload_data_file` creates Data Upload with status "Queued", enqueues background job
- `tasks.py:process_upload_background` calls `data_processing:process_user_excel`, updates doc
- `Data Upload` doctype has `company_link` custom field (added by patch v1_company_field_to_link.py)
- `Data Upload` controller auto-sets `company_link` from `company` field on before_save

### Company Link Field
- `company` is Data type (legacy), `company_link` is Link to Company (custom field via patch)
- Both exist; `company_link` should be used for Links/queries, `company` preserved for reference
- The controller at `data_upload.py` auto-sets `company_link` if `company` is set but `company_link` is not

## Task 25 - Company Overrides Page

### API Architecture
- Created `netzero/api/overrides.py` with `@frappe.whitelist()` endpoints wrapping `OverrideService`
- Endpoints: `list_company_overrides`, `create_override`, `disable_override`, `re_enable_override`, `get_override_stats`, `get_current_company`
- `list_company_overrides` joins Emission Factor data for comparison table (gov value, scope, description)
- Difference % calculated server-side: `((company_value - gov_value) / gov_value) * 100`
- Client-side filtering for factor_id search and scope (after server pagination)

### Frontend Pattern
- Hooks: `useOverrideList`, `useOverrideStats`, `useCreateOverride`, `useDisableOverride`, `useReEnableOverride`, `useCurrentCompany`
- Hook path format: `netzero.api.overrides.method_name` maps to `netzero/api/overrides.py` functions
- Cache key pattern: `overrides_{company}_{year}_{scope}_{status}_{offset}` for SWR
- Uses `useFrappeGetCall` for reads, `useFrappePostCall` for mutations (POST to whitelisted methods)

### Component Structure
- Page at `/overrides` route, lazy-loaded in router
- Filter bar: Year select, Factor ID search, Scope select, Status select, Create Override button
- Comparison table: Factor Description (with factor_id as subtext), Scope badge (color-coded), UK Gov Value (blue/info), Company Value (amber/warning), Status badge (Active=success, Disabled=neutral), Actions (Edit/Disable/Re-enable)
- Expandable rows: Difference %, Reason, Modified By, Date — inline below row
- Disabled rows: 60% opacity via inline style on all cells
- Audit Summary: grid-4 stats (Total, Last Modified, Active, Disabled) + Scope Distribution (progress bars for Scope 1/2/3)
- Create Override modal: Factor ID input, override value, reason textarea, effective date range
- Modal dismiss on Escape key and backdrop click

### CSS Approach
- Uses existing design system: `.card`, `.btn`, `.badge`, `.input`, `.page-header`, `.page-title`, `.page-description`, `.table-container`, `.stat`, `.stat-value`, `.stat-label`, `.progress-bar`, `.progress-fill`, `.grid-4`, `.text-mono`
- Inline styles for layout gaps and color overrides (blue=info, amber=warning)
- Custom SVG icons for action buttons, expand chevron, create modal close

### Types
- `OverrideComparisonRow` — flattened joined view for the comparison table
- `OverrideAuditSummary` — aggregate stats for summary panel
- `CreateOverridePayload` — form data for modal
- `OverrideActionResponse` — mutation response wrapper

### Upload Status Lifecycle
- Existing statuses: Draft, Queued, Processing, Processed, Failed (preserved from Phase 1)
- Draft → Only recently added for the new create_upload path
- Queued → Set by legacy upload_data_file endpoint (enqueues background)
- Processing → Set before actual Excel processing begins
- Processed → Success (with total_records, total_co2e, scope_summary populated)
- Failed → Error state with error_log populated

### Cancel Logic
- Cancellable statuses: Draft, Queued, Processing
- Sets status to "Failed" with error_log "Cancelled by user"

### Retry Logic
- Only Failed uploads can be retried
- Delegates to process_upload (same path as initial processing)

### Integration with OverrideService (Task 11)
- Factor map: `{(factor_id, year): factor_dict}` built from Emission Factor table
- Override map: `{(factor_id, year): override_dict}` built from Company Emission Factor Override
- Maps stored in `frappe.flags` for calculation-time consumption
- `get_resolved_factor()` mirrors OverrideService method signature for interchangeable use
- Graceful fallback: tries OverrideService first, then queries DB directly, then empty dict

### Scoped Queries
- `get_company_uploads` filters by `company_link` for proper Link-based scoping
- Validates tenant access before returning results
- Pagination via limit/offset parameters

## Task 22 - Router + Sidebar Nav (OpenDesign Ordering)

### File Locations
- Dashboard source: `/home/vineel/dev/net_zero_software/carbon/apps/netzero/dashboard/src/`
- Router: `dashboard/src/router.tsx`
- Layout: `dashboard/src/layout/AppShell.tsx` + `AppShell.css`
- Entry: `dashboard/src/main.tsx`

### Router Architecture
- Uses `react-router-dom` v6 `createBrowserRouter` with `basename: '/dashboard'`
- `FrappeProvider` wraps `RouterProvider` in main.tsx (no basename in provider)
- AppShell is the root layout element (shell around all child routes via `<Outlet />`)

### Sidebar Structure
- CSS Grid layout: `grid-template-columns: 260px 1fr`, `grid-template-rows: 60px 1fr`
- Sidebar spans both rows (`grid-row: 1 / 3`)
- Header and main content in column 2
- Brand uses `--fg-strong` background, nav links use oklch color space
- CSS variables: `--space-3`, `--space-5`, `--fg-strong`, `--surface`, `--border`

### CSS Changes for SVG Icons
- `.sidebar-link` changed from `display: block` to `display: flex` + `align-items: center` + `gap: var(--space-3)`
- Added `.sidebar-link svg { width: 18px; height: 18px; flex-shrink: 0; }`
- Added `.sidebar-footer { border-top: 1px solid oklch(20% 0.02 170); padding: var(--space-2) 0; }`

### OpenDesign Navigation Order
Sidebar follows exact ordering:
1. Landing & Accounts (/accounts)
2. Company Home (/home)
3. Company Tree (/company-tree)
4. Company Detail (/company-detail/:id)
5. Emission Factors (/emission-factors)
6. Company Overrides (/overrides)
7. Data Management (/data)
- Footer: Settings (/settings)
- HIDDEN from sidebar: Analytics, Reports, Dashboard (routes still exist)

### Stub Pages
- Created 5 stub pages (CompanyTree, CompanyDetail, CompanyOverrides, Settings, Administration) to avoid TS module resolution errors
- All use React.lazy + Suspense for code-splitting when full implementation arrives
- No OpenDesign accounts-hierarchy.html exists in project — SVG icons inline from task spec

### Build Verification
- `npm run build` output: `../netzero/public/dashboard/` with separate chunks for each stub page
- CSS at `assets/index-CtwRVYAw.css` (22.81 KB), JS at `assets/index-BPx1XC9h.js` (443.57 KB)
- Entry HTML copied to `../netzero/www/dashboard.html`
