# Critical Plan Review — Net Zero SaaS Phase 2

**Role**: Principal Software Architect + Product Manager + Frappe Architect + SaaS Platform Engineer + Data Architect + Security Reviewer

**Motto**: Find what will fail, cost too much, or create future debt. Cut ruthlessly.

---

## Concern 1 — Company Custom Fields Bloat (Data Model)

**Current Plan**: 18+ custom fields on Frappe Company doctype.

**Why wrong**: Company is a core Frappe doctype shared by accounting/selling/buying. 18 custom fields pollute it, create upgrade risks, and couple SaaS config to core identity. `active_users` and `last_activity` are computed fields that will go stale without background jobs (which we're removing).

**Impact**: Medium

**Option A (recommended)**: Keep only `company_status`, `company_code`, `tenant_enabled` on Company. Move all configurables (override_enabled, default_factor_dataset, default_reporting_year, upload_limit, upload_retention, support_owner, etc.) to a new single-doctype `NetZero Tenant Config` with a Link to Company.

**Option B**: Accept the pollution. Group with `netzero_saas` fieldgroup.

**Option C**: Separate `NetZero Tenant` doctype (cleaner but adds join complexity).

**Recommendation**: A. Company gets 3 essential identity fields. Config goes in a clean separate doctype.

**Complexity**: Low

**Risk ignored**: Company becomes dumping ground. Frappe upgrades become tense.

**Decision**: Modify

---

## Concern 2 — Upload Status Rename (Migration)

**Current Plan**: Replace existing Draft/Queued/Processing/Processed/Failed with Uploaded/Validating/Calculating/Completed/Failed/Cancelled. Migration patch maps old to new.

**Why wrong**: This is a BREAKING change with ZERO business value for Phase 2. The existing frontend (DataManagement.tsx getStatusBadge) has hardcoded mappings for the current statuses. Every existing upload record changes. No Phase 2 feature requires new statuses. The spec lists them but the spec was aspirational.

**Impact**: Critical — breaks existing uploads and frontend

**Option A (recommended)**: Do NOT change statuses. Keep existing Draft/Queued/Processing/Processed/Failed. Ship faster.

**Option B**: Add new statuses alongside old (extend options string). Dont migrate existing records.

**Option C**: Full migration with feature flags.

**Recommendation**: A. Zero benefit. Real cost. Remove from plan.

**Complexity**: Low (dont do the work)

**Risk ignored**: Broken uploads on day one of deployment.

**Decision**: Remove entirely

---

## Concern 3 — Company Field Data to Link Migration (Migration)

**Current Plan**: Migration patch to change company field from type Data to Link(Company). Map existing string values to Company doc names.

**Why wrong**: High-risk migration. String-to-docname matching is fragile — what if Acme Corp doesnt match any Company doc? Frappes migration system runs ALL patches during bench migrate. If this fails, entire site goes down. Speed > perfection constraint says dont do risky migrations.

**Impact**: High — site-level migration risk

**Option A (recommended)**: Add NEW field `company_link` (Link to Company) alongside existing `company` (Data). New uploads populate `company_link`. Existing records keep `company` field as-is. Migrate later when data is critical.

**Option B**: Keep `company` as Data. Add validate hook checking Company existence.

**Option C**: Full migration with rollback.

**Recommendation**: A. Dual fields. Zero risk. 10 minute change.

**Complexity**: Low

**Risk ignored**: site down. team loses confidence.

**Decision**: Modify — dual fields

---

## Concern 4 — Override Lifecycle Overengineering (Data Model)

**Current Plan**: 5-status lifecycle: Draft, Pending, Approved, Expired, Disabled. Full approval workflow with approved_by, approval_notes, override_type, last_used, usage_count.

**Why wrong**: Enterprise overkill for Phase 2 MVP. Draft and Pending are indistinguishable — neither is used in calculation. Expired is a query-time check (effective_to < now()). Approval workflow adds 3x implementation effort. usage_count and last_used require update tracking that adds complexity.

**Impact**: Medium — wasted implementation effort

**Option A (recommended)**: Reduce to 2 statuses: **Active** (used in calculation), **Disabled** (ignored). Check effective dates at query time. Remove all approval/usage tracking fields.

**Option B**: Draft/Active/Disabled. Remove Pending/Expired. Keep approval_notes as optional.

**Option C**: Keep full lifecycle.

**Recommendation**: A. Override resolution: if exists AND Active AND effective_from<=now AND effective_to>=now, use it. Otherwise use gov factor. ~20 lines.

**Complexity**: Low

**Risk ignored**: 3 days building approval workflow nobody uses for months.

**Decision**: Modify — simplify to Active/Disabled

---

## Concern 5 — Premature Services Layer (Architecture)

**Current Plan**: Create netzero/services/ with 6 modules + base ServiceBase class. Move business logic out of netzero/api/.

**Why wrong**: Architecture astronaut move. The existing ~350 lines of business logic in api/ work fine. Moving them adds import-error risk during deployment. Standard Frappe pattern is whitelisted methods calling logic directly. Adding services = API -> Service -> Logic triple chain. Speed > perfection says dont restructure working code.

**Impact**: Medium — wasted effort + import risk

**Option A (recommended)**: Do NOT create services layer. Add new override logic as a clean module in api/ (api/overrides.py). Refactor into services in Phase 3 if proven necessary.

**Option B**: Create only override_service.py. Leave everything else in api/.

**Option C**: Create directory structure that delegates to existing api/ (strangler pattern).

**Recommendation**: A. Standard Frappe pattern. Import errors kill deployments.

**Complexity**: Low (skip the work)

**Risk ignored**: Import errors during deployment. Debugging across 3 layers.

**Decision**: Remove

---

## Concern 6 — Unnecessary Background Jobs (Architecture)

**Current Plan**: 4 background jobs: Override Resolution, Factor Cache Refresh, Tenant Validation, Cleanup.

**Why wrong**: Override expiry is a WHERE clause (WHERE effective_to > NOW()), not a job. Cache refresh solves a nonexistent problem — Frappes query cache is sufficient. Tenant validation is a doc_events concern. Only cleanup is useful but can be a 10-line scheduler function. Background jobs mean RQ workers, monitoring, retry logic — operational burden with zero Phase 2 benefit.

**Impact**: Medium — operational overhead

**Option A (recommended)**: Zero background jobs. Override expiry at query time. Validation in doc_events. Cleanup as simple hooks.py scheduler function.

**Option B**: Keep only Cleanup.

**Option C**: Keep all as simple frappe.enqueue calls (no RQ infrastructure).

**Recommendation**: A. The existing process_upload_background job is already working. Dont add more moving parts.

**Complexity**: Low

**Risk ignored**: RQ queue fills with unnecessary jobs. Ops monitors 4 more job types.

**Decision**: Remove entirely

---

## Concern 7 — Overly Broad Permission Conditions (RBAC)

**Current Plan**: permission_query_conditions on 6 doctypes including Emission Factors, Category Mapping, Emission Data Entry.

**Why wrong**: Emission Factors are GLOBAL data shared across ALL companies. Filtering by company BREAKS factor matching — companies need to see government factors. Category Mapping is also global. Emission Data Entry inherits permissions from parent Data Upload via Frappes child table system. Adding conditions on children is redundant.

**Impact**: High — calculation breaks silently

**Option A (recommended)**: Conditions on ONLY 3 doctypes: Data Upload (filter by company), Company Emission Factor Override (filter by company), ImpersonationLog (Superadmin only).

**Option B**: All 6 but carefully exclude global ones.

**Option C**: Skip permission_query_conditions entirely. Handle isolation at API layer.

**Recommendation**: A. 3 conditions. Global stays global. Children inherit naturally.

**Complexity**: Low

**Risk ignored**: Companies cant see emission factors. Upload matching breaks silently.

**Decision**: Modify — reduce to 3 doctypes

---

## Concern 8 — Impersonation Overengineered (Security)

**Current Plan**: ImpersonationHistory with 9 fields: actor, user, company, start_time, end_time, duration, ip_address, session_id, plus history query page.

**Why wrong**: Frappe has native frappe.set_user() and switch_to_user. Custom session manipulation is dangerous — orphaned sessions, permission bypass. Full audit with IP/session_id requires low-level request inspection that fails behind proxies/load balancers. Duration is a derived field (end_time - start_time).

**Impact**: High — session security risk

**Option A (recommended)**: Use frappe.set_user() for impersonation. Create minimal ImpersonationLog with 4 fields: actor, target_user, company, timestamp. No duration, IP, session_id. No history page — just a list view.

**Option B**: Full audit but use Frappe native switching.

**Option C**: Skip custom doctype. Use Frappe Activity Log.

**Recommendation**: A. Native switching is battle-tested. Minimal log is sufficient for Phase 2.

**Complexity**: Low

**Risk ignored**: Custom session code creates security holes. Hard to debug.

**Decision**: Modify — 4-field log, native switching

---

## Concern 9 — Too Many Frontend Pages (Frontend)

**Current Plan**: 5 new pages (Company Tree, Company Detail, Company Overrides, Settings/Admin, updated Emission Factors) + ImpersonationBanner component + sidebar changes.

**Why wrong**: Each page requires routes, API integration, state management, loading/empty/error states, responsive design, tests — ~2-3 days per page. Settings has no OpenDesign reference. That is ~10-15 days of frontend work. Settings can be a simple Frappe desk doctype for now.

**Impact**: Medium — schedule risk

**Option A (recommended)**: 3 pages: **Company Management** (merge Tree + Detail into split-panel view), **Company Overrides** (comparison table), **Emission Factors update** (minimal dataset info to existing page). Impersonation banner = 15 lines of conditional JSX in AppShell. Settings deferred to Frappe desk doctype.

**Option B**: Keep all but Settings as desk page.

**Option C**: All 5 pages + component.

**Recommendation**: A. Merge Tree+Detail. Defer Settings. Banner is JSX, not a component.

**Complexity**: Medium (reduced from high)

**Risk ignored**: Frontend timeline doubles. Settings stalls.

**Decision**: Modify — consolidate to 3 pages

---

## Concern 10 — Unnecessary EF Schema Changes (Data Model)

**Current Plan**: 8 new fields on Emission Factor (dataset, active, imported_at, imported_by, factor_source, checksum, effective_from, effective_to) + unique constraint on (year,factor_id) + retroactive migration setting active=1, dataset=UK-Gov-2025.

**Why wrong**: The matching engine get_emission_factor() queries tabEmission Factor without dataset filter. Adding dataset means modifying the most critical Phase 1 code path. checksum provides zero value if unread. effective_from/to duplicate year concept. Retroactive full-table migration has no rollback. factor_source is misleading — all factors in tabEmission Factor are gov factors.

**Impact**: High — calculation engine risk

**Option A (recommended)**: Add ONLY `dataset` (Data) and `active` (Check). No retroactive migration. No matching engine changes. Year already covers effective dates. New imports set dataset/active; existing factors get NULL.

**Option B**: All 8 fields, no retroactive migration.

**Option C**: Dont touch Emission Factor. Separate dataset lookup table.

**Recommendation**: A. 2 fields. No migration. No matching changes.

**Complexity**: Low

**Risk ignored**: CO2e calculation breaks silently for all uploads.

**Decision**: Modify — 2 fields only, no migration

---

## Concern 11 — TDD Overhead on Non-Critical Code (Process)

**Current Plan**: TDD for ALL 29 tasks including scaffolding, migration patches, config changes.

**Why wrong**: Writing tests for migration patches is 4x effort for a one-time operation. Tests for scaffolding test structure, not behavior — low confidence, high effort. Speed > perfection suggests focused test budget.

**Impact**: Low-Medium

**Option A (recommended)**: TDD on core business logic only: override resolution, RBAC isolation, company lifecycle. Manual verification + QA scenarios for migrations, scaffolding, config.

**Option B**: Full TDD as planned. Accept schedule impact.

**Option C**: Tests-after for everything except calculation engine.

**Recommendation**: A. Focus test budget where behavior matters. QA scenarios cover the rest.

**Complexity**: Low

**Risk ignored**: Plan takes 30% longer for low-confidence tests.

**Decision**: Modify — selective TDD

---

## Concern 12 — Copying OpenDesign CSS Instead of Patterns (UX)

**Current Plan**: Follow exact CSS from accounts-hierarchy.html, company-detail.html, etc.

**Why wrong**: Existing frontend already matches OpenDesign (same tokens.css). Copying inline CSS from static prototypes creates maintenance debt. The design handoff says preserve patterns — not copy CSS. Only tree connector lines and comparison detail panel are genuinely new patterns.

**Impact**: Low — maintenance debt

**Option A (recommended)**: Extract component patterns from OpenDesign (tree table, comparison detail). Use existing .card/.btn/.badge/.table/.tabs classes. Add new CSS only for genuinely new patterns.

**Option B**: Copy CSS directly, refactor later.

**Option C**: New CSS modules per page.

**Recommendation**: A. Existing component library covers 90%. New CSS only for tree connectors and comparison panel.

**Complexity**: Low

**Risk ignored**: CSS bloat. Inconsistency with existing pages.

**Decision**: Modify — extract patterns, not CSS

---

## Concern 13 — Override Missing Integration Point (Calculation)

**Current Plan**: OverrideService.get_resolved_factor() in separate service. upload_service calls it.

**Why wrong**: Actual calculation happens in data_processing.py:process_user_excel() calling get_emission_factor(). If override resolution is a separate service called by a separate upload_service, it NEVER runs during the actual calculation. Overrides must be resolved DURING factor matching, not as a post-process step.

**Impact**: Critical — overrides never affect calculations

**Option A (recommended)**: Modify get_emission_factor() in data_processing.py DIRECTLY. Add company parameter. Check for overrides before querying government factors. ~10 lines in the existing function.

**Option B**: Call OverrideService from within get_emission_factor().

**Option C**: Post-process upload results (wrong — defeats the purpose).

**Recommendation**: A. Direct inline modification. Same file, same function. Add company parameter, check overrides, return override value if active+effective. This is where the logic belongs.

**Complexity**: Low

**Risk ignored**: Overrides created but never applied. Feature doesnt work.

**Decision**: Modify — integrate directly into data_processing.py

---

## Concern 14 — Duplicate Override Tracking on Entries (Data Model)

**Current Plan**: Store factor_source, resolved_factor, override_id on each Emission Data Entry row.

**Why wrong**: Existing matching_method (Direct/Fallback/Override/None) already captures how the factor was resolved. emission_factor Link field already points to the resolved factor. Override_id creates orphan risk when overrides change later. At 10,000+ rows per upload, extra fields bloat storage.

**Impact**: Medium — data duplication

**Option A (recommended)**: Dont add factor_source, resolved_factor, or override_id. Use existing matching_method=Override + emission_factor Link for provenance.

**Option B**: Add only factor_source.

**Option C**: All 3 fields.

**Recommendation**: A. Existing schema covers this. matching_method=Override is sufficient.

**Complexity**: Low

**Risk ignored**: Bloated child tables. Stale override references.

**Decision**: Remove

---

## Concern 15 — Too Many Data Upload Fields (Data Model)

**Current Plan**: 9 new fields on Data Upload: reporting_year, dataset, upload_source, factor_resolution_status, override_used, override_count, calculation_version, uploaded_by, uploaded_at.

**Why wrong**: uploaded_by duplicates file_owner. uploaded_at duplicates timestamp (Frappe creation). calculation_version is premature. override_used and override_count are derivable from child records. factor_resolution_status goes stale if overrides change later.

**Impact**: Medium

**Option A (recommended)**: Add ONLY `reporting_year` and `company_link`. Everything else is captured or derivable.

**Option B**: All fields but factor_resolution_status as live query.

**Option C**: Add upload_source as useful metadata.

**Recommendation**: A. 2 fields. Ship faster.

**Complexity**: Low

**Risk ignored**: Data Upload becomes dumping ground for fields never queried.

**Decision**: Modify — 2 fields only

---

## Concern 16 — Company Lifecycle Enforcement (Implementation)

**Current Plan**: Full enforcement including login blocking for Draft companies, upload blocking for Suspended, etc.

**Why wrong**: Login blocking requires hooking into Frappes authentication flow — notoriously fragile. Enforcement points are spread across the entire app (auth, API, UI, jobs). Missing one creates inconsistency.

**Impact**: Medium

**Option A (recommended)**: Status transitions enforced at API layer in whitelisted methods. Add before_request hook as single enforcement point for API checks. Defer login-blocking for Draft companies to Phase 3.

**Option B**: Full enforcement including login blocks.

**Option C**: Display-only status field (no enforcement).

**Recommendation**: A. API-level enforcement catches 90% of cases. Login-blocking is Frappe-hacky.

**Complexity**: Medium (reduced from high)

**Risk ignored**: Draft companies cant log in OR Suspended companies still upload.

**Decision**: Modify — API-level enforcement, defer login blocking

---

## Concern 17 — Python 3.14 Type Annotations (Frappe)

**Current Plan**: require_type_annotated_api_methods = True. Type annotations on all whitelisted methods.

**Why wrong**: Python 3.14 is very new (released Oct 2025). Frappe may not fully support all 3.14 features. require_type_annotated_api_methods errors on ANY unannotated whitelisted method — including Frappe internal methods called from the app.

**Impact**: High — runtime errors

**Option A (recommended)**: Keep the setting (it is already enabled in hooks.py and presumably working). Audit ALL existing and new whitelisted methods during implementation to ensure annotations are present.

**Option B**: Disable setting. Add annotations gradually.

**Option C**: Keep setting. Comprehensive type stubs.

**Recommendation**: A. Already enabled. If working, keep it. Audit during implementation is good practice.

**Complexity**: Low

**Risk ignored**: New API methods fail with annotation errors. Hard to debug.

**Decision**: Keep — but audit all methods

---

## Concern 18 — Scope Too Large for Speed Constraint (Product)

**Current Plan**: 29 tasks, 4 waves, estimated ~30 days.

**Why wrong**: The constraint is Speed of implementation matters more than perfect migration. The current plan optimizes for completeness, not speed. Several features (full audit, background jobs, settings page, status migration, approval workflow) provide minimal Phase 2 user value. 60% of the plan can be cut without affecting the core business outcome.

**Impact**: Critical — schedule risk

**Recommendation**: Cut to 17 tasks across 3 waves, ~12 days. Remove all background jobs, status migrations, services layer, approval workflow, settings page, full audit, unnecessary fields. Defer login blocking, full audit, cache, services, settings to Phase 3.

**Result**: Same business value (multi-company SaaS, RBAC, overrides, impersonation). 60% less implementation. Zero breaking changes to Phase 1.

---

## Concern 19 — Brand Inconsistency (UX)

**Current Plan**: CarbonSight in UI (OpenDesign). netzero in code/project structure.

**Why wrong**: Creates confusion in demos, support tickets, documentation. Users see CarbonSight. Developers see netzero. Unprofessional dissonance.

**Impact**: Low

**Recommendation**: Use consistent name. Recommend NetZero (matching codebase). Update OpenDesign references.

**Complexity**: Low

**Decision**: Modify — consistent branding

---

# Recommended Final Architecture

## Keep
| Component | Why |
|---|---|
| RBAC — 4 roles (Superadmin, Company Admin, Company User, Viewer) | Core multi-tenant requirement |
| Company lifecycle via company_status (Draft/Active/Suspended/Archived) | Essential SaaS primitive |
| company_code + tenant_enabled on Company | Minimal Company extension |
| Company Emission Factor Override doctype (simplified: Active/Disabled) | Core feature |
| Override resolution in get_emission_factor() directly | Calculation pipeline integration |
| company_link on Data Upload (new field, coexist with company) | Tenant association |
| reporting_year on Data Upload | Year-scoping |
| dataset + active on Emission Factor (new fields only) | Dataset metadata |
| Permission conditions on Data Upload + Override + ImpersonationLog | Critical isolation |
| Frappe native impersonation via frappe.set_user() + 4-field log | Safe session management |
| 3 React frontend pages: Company Management, Overrides, Emission Factors update | User-facing features |
| Impersonation banner in AppShell (conditional JSX) | Admin UX |
| OpenDesign component patterns (not CSS copy) | Design consistency |

## Remove (defer to Phase 3)
| Component | Instead |
|---|---|
| Upload status rename | Keep existing statuses |
| All 4 background jobs | Query-time operations. doc_events. Simple scheduler |
| Services layer (netzero/services/) | Keep logic in api/ |
| Data-to-Link migration | Dual fields (company + company_link) |
| Override approval workflow | Active/Disabled only |
| Full impersonation audit (IP, session_id, duration) | 4-field log only |
| Settings/Admin React page | Frappe desk doctype |
| Factor retroactive migration | New fields only, no backfill |
| 12 of 18 Company custom fields | 3 on Company, rest in config doctype |
| Override tracking on Emission Data Entry | Existing matching_method covers this |
| 7 of 9 Data Upload new fields | reporting_year + company_link only |
| TDD on scaffolding/migrations | Manual QA + QA scenarios |
| EF checksum/effective tracking | Not needed for Phase 2 |

## Simplify
| Component | From | To |
|---|---|---|
| Company fields | 18 custom fields | 3 on Company + config doctype |
| Override lifecycle | 5 statuses + approval | 2 statuses (Active/Disabled) |
| Permission conditions | 6 doctypes | 3 doctypes |
| Impersonation audit | 9-field doctype | 4-field log |
| Frontend pages | 5 pages + 1 component | 3 pages + AppShell update |
| OpenDesign | Copy CSS | Use existing component classes |
| TDD | All tasks | Core business logic only |
| Upload fields | 9 new fields | 2 new fields |
| Background jobs | 4 scheduled jobs | 0 jobs |
| Migration patches | 3+ patches | 0 patches (dual fields) |

# Minimal Execution Plan (12 days)

## Wave 1 — Foundation (Days 1-3)
1. RBAC — 4 role definitions via fixtures
2. Company Status + company_code + tenant_enabled (3 custom fields)
3. Permission query conditions (Data Upload, Override, ImpersonationLog)
4. Tenant isolation helpers in api/ (get_current_company, validate_access)

## Wave 2 — Core Logic (Days 4-7)
5. Company Emission Factor Override doctype (Active/Disabled only)
6. Override resolution in get_emission_factor() in data_processing.py
7. company_link + reporting_year on Data Upload (new fields, no migration)
8. Company lifecycle transition API (activate, suspend, archive)
9. dataset + active on Emission Factor (new fields, no retroactive migration)
10. ImpersonationLog doctype (actor, target_user, company, timestamp)
11. Impersonation endpoint using frappe.set_user() + log creation
12. doc_events for Company (status validation) + Data Upload (auto-populate company_link)

## Wave 3 — UI (Days 8-12)
13. Sidebar + router update (OpenDesign nav order, hide 3 items)
14. Company Management page (Tree + Detail combined, split-panel view)
15. Company Overrides page (comparison table with expandable detail)
16. Emission Factors page update (add dataset info to existing table)
17. Impersonation banner in AppShell (conditional JSX)

**Total**: 17 tasks, 3 waves, ~12 days. Same business value. 60% less scope. Zero breaking changes.
