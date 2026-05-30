# Net Zero SaaS - Phase 2 Implementation Plan

## TL;DR

> **Quick Summary**: Convert the single-tenant Net Zero Emissions Management Platform (CarbonSight) into a multi-company SaaS with RBAC, company-specific factor overrides, tenant isolation, superadmin impersonation, and SaaS administration - while preserving all Phase 1 upload, calculation, and realtime functionality.

> **Deliverables**:
> - Extended Company doctype with SaaS fields + status lifecycle
> - 4 custom roles with User Permissions + Permission Query Conditions
> - Enhanced Emission Factor doctype with dataset support
> - Company Emission Factor Override doctype
> - Extended Data Upload with tenant metadata
> - Impersonation system with audit trail
> - Services layer (services/*.py)
> - Background jobs for override resolution, cache, cleanup
> - Migration patches (zero-downtime, backward-compatible)
> - React frontend pages: Company Tree, Company Detail, Overrides, Settings, Administration
> - Updated sidebar navigation (OpenDesign-compliant)

> **Estimated Effort**: XL (30+ tasks across 4 waves + final verification)
> **Parallel Execution**: YES - 4 waves with maximum parallelism (5-8 tasks per wave)
> **Critical Path**: Permissions & RBAC - Company SaaS fields - Override doctype - Upload extension - Frontend pages - Verification

---

## Context

### Original Request
Convert existing Net Zero app to multi-company SaaS. Support company onboarding, RBAC, tenant isolation, factor overrides, superadmin impersonation.

### Interview Summary
- **Scope**: Company, Users, Emission Factors, Overrides, Uploads, Settings, Administration IN scope. Analytics, Reports, Dashboard EXCLUDED.
- **Test strategy**: TDD confirmed.
- **Design source**: OpenDesign Netzero project screens followed exactly.
- **Tenant model**: Reuse existing Frappe Company doctype (no custom tenant system).
- **Tech stack**: Frappe Framework (Python 3.14+), React 19 + Vite + TypeScript frontend.

### Metis Review - Gaps Addressed
- **Upload status rename (REVISED)**: Existing statuses (Draft/Queued/Processing/Processed/Failed) preserved as-is. No rename, no migration. New fields added without status changes.
- **Company field Data->Link**: Migration patch converts existing company values to Links
- **Current All role permissions**: RBAC implemented in Wave 1 before data migration
- **Emission Factor model**: Factors are global library, grouped by dataset; companies select default dataset; overrides per-company
- **Company doctype**: Uses core Frappe Company doctype; SaaS fields added via custom fields
- **UX Reference**: OpenDesign screens accessible, match existing tokens.css

---

## Work Objectives

### Core Objective
Convert CarbonSight into a production-ready multi-company SaaS platform with complete tenant isolation, RBAC, and company-specific emission factor management.

### Concrete Deliverables
1. Extended Company doctype with 18+ SaaS fields + status lifecycle
2. 4 custom roles with permission query conditions
3. Company Emission Factor Override doctype (full CRUD + status lifecycle)
4. Enhanced Emission Factor doctype with dataset support
5. Extended Data Upload with tenant metadata + new statuses
6. ImpersonationHistory doctype for audit
7. 6 service modules in netzero/services/
8. 4 background job handlers
9. 5+ migration patches (backward-compatible)
10. 4 new frontend pages (Company Tree, Company Detail, Company Overrides, Settings/Admin)
11. Updated sidebar + router with OpenDesign-compliant navigation

### Definition of Done
- [ ] All Phase 1 upload/calculation/realtime flows continue working unchanged
- [ ] Company lifecycle (Draft->Active->Suspended->Archived) enforced
- [ ] RBAC isolates tenants: Company Admin sees only their company's data
- [ ] Superadmin can impersonate any company user, audit logged
- [ ] Factor overrides resolve at calculation time (override > government factor)
- [ ] OpenDesign UX patterns followed in all new pages
- [ ] `bun test` and `pytest` both pass with >90% coverage on new code

### Must Have
- Complete tenant isolation - no cross-company data leakage
- Company status transitions enforced at doctype level
- Override resolution in calculation pipeline
- Impersonation audit trail (actor, user, company, timestamp, IP)
- Zero downtime migration (no data loss, rollback supported)
- OpenDesign-compliant UI for all new screens

### Must NOT Have (Guardrails)
- NO custom tenant system - reuse Company doctree
- NO multi-country support - UK Government factors only
- NO rewriting of Phase 1 calculation engine (co2e = activity_value * emission_factor)
- NO modification to existing upload Excel templates
- NO cross-company data exposure
- NO Superadmin impersonating other Superadmins
- NO nested impersonation

---

## Verification Strategy

> ZERO HUMAN INTERVENTION - ALL verification is agent-executed.

### Test Decision
- **Infrastructure exists**: YES (pytest for backend, vitest for frontend)
- **Automated tests**: TDD (Red-Green-Refactor)
- **Framework**: pytest (backend) + Vitest/React Testing Library (frontend)

---

## Execution Strategy

### Parallel Execution Waves

Wave 1 (Foundation - RBAC + Company fields + Services scaffold):
  Task 1: RBAC role definitions + permission setup
  Task 2: Company SaaS fields extension
  Task 3: Services directory + base service classes
  Task 4: company_service.py (CRUD + status lifecycle)
  Task 5: tenant_service.py (isolation + validation)
  Task 6: Emission Factor dataset fields + migration
  Task 7: Docs + test scaffold for RBAC
  Task 8: Migration: patch Data Upload company field Data->Link

Wave 2 (Core business logic - Overrides + Upload extension + Jobs):
  Task 9: Company Emission Factor Override doctype + controller
  Task 10: factor_service.py (global factor management)
  Task 11: override_service.py (resolution logic + status workflow)
  Task 12: upload_service.py (tenant metadata + new statuses)
  Task 13: Extended Data Upload doctype fields + migration
  Task 14: Override resolution background job
  Task 15: Factor cache refresh background job
  Task 16: Tenant validation + cleanup background jobs

Wave 3 (Admin features - Impersonation + Settings + Permissions):
  Task 17: ImpersonationService + ImpersonationHistory doctype
  Task 18: Superadmin impersonation flow (login banner + restrictions)
  Task 19: Permission query conditions for all doctypes
  Task 20: Doc_events + hooks configuration (scheduler, permissions)
  Task 21: Company settings page (SaaS configuration)

Wave 4 (Frontend - All new React pages + sidebar update):
  Task 22: Update router + sidebar nav (OpenDesign ordering)
  Task 23: Company Tree page (accounts-hierarchy.html pattern)
  Task 24: Company Detail page (tabbed - OpenDesign pattern)
  Task 25: Company Overrides page (comparison table pattern)
  Task 26: Settings / Administration page
  Task 27: Emission Factors page (dataset view - OpenDesign update)
  Task 28: Impersonation banner component
  Task 29: Hide unfinished menu items (Analytics/Reports/Dashboard)

Wave FINAL:
  Task F1: Plan compliance audit (oracle)
  Task F2: Code quality review (unspecified-high)
  Task F3: Real manual QA - all scenarios executed (unspecified-high + playwright)
  Task F4: Scope fidelity check (deep)

---

## TODOs

### Wave 1 - Foundation (RBAC + Company fields + Services)

- [x] 1. **RBAC - Role Definitions + Permission Setup**

  **What to do**: Create 4 custom roles via fixtures: NetZero Superadmin, Company Admin, Company User, Viewer. Configure role properties (desk_access, home_page, search_bar). NetZero Superadmin has full access. Company Admin: create/write on owned company data. Company User: read/write within company scope. Viewer: read-only within company scope. Write TDD tests.

  **Must NOT do**: Do NOT remove existing System Manager / All roles until migration. Do NOT grant cross-company access.

  **Parallelization**: NO - Blocks all other tasks. **Blocks**: Tasks 2-29. **Blocked By**: None.

  **References**: Frappe fixture system for roles: hooks.py fixtures section.

  **QA Scenarios**:
  `Scenario: Superadmin can see all companies` Tool: Bash (frappe whitelisted API call). Verify all companies returned.

  **Commit**: YES - `feat(saas): add RBAC roles`

- [x] 2. **Company SaaS Fields Extension**

  **What to do**: Add custom fields to Company doctype: override_enabled, default_factor_dataset, default_reporting_year, company_status (Draft/Active/Suspended/Archived), tenant_enabled, allow_impersonation, onboarding_completed, go_live_date, company_code, support_owner (Link User), upload_limit_per_day, upload_retention_days, active_users, last_activity, onboarding_notes. Set default company_status = Draft. Write TDD tests.

  **Must NOT do**: Do NOT modify core company.json - use custom fields.

  **Parallelization**: YES - with Tasks 3,5,6,7. **Blocked By**: Task 1.

  **References**: Existing EF doctype: netzero/netzero/doctype/emission_factor/emission_factor.json.

  **QA Scenarios**: Verify via frappe.get_meta("Company") that all 18+ custom fields exist with correct fieldtypes.

- [x] 3. **Services Directory + Base Service Classes**

  **What to do**: Create netzero/services/__init__.py with ServiceBase providing: get_current_company(), validate_tenant_access(), get_session_user(), log_audit(). Create init files for company_service, tenant_service, factor_service, override_service, upload_service, impersonation_service. Write TDD tests.

  **Must NOT do**: No business logic yet - just scaffolding. Clear boundaries: doctype controllers handle validation. services/ handle business logic. api/ handles HTTP + whitelisting. tasks handle background jobs. Do NOT move Frappe-native validation out of doctype controllers..

  **Parallelization**: YES - with Tasks 2,5,6,7. **Blocked By**: Task 1.

  **QA Scenarios**:
  

- [x] 4. **company_service.py - CRUD + Status Lifecycle**

  **What to do**: Implement CompanyService: create_company (Draft), activate_company (Draft->Active), suspend_company (Active->Suspended), archive_company (->Archived), get_companies, get_company_detail. Enforce: Draft blocks Desk/API/Jobs/Workspace (all operations). Login always allowed. Suspended blocks operations, shows company-suspended banner. Active is normal. Archived is historical (no processing). Login is NEVER blocked — company status blocks operations, not authentication.. Write TDD tests for transitions.

  **Must NOT do**: No invalid transitions (e.g. Draft->Suspended). Do NOT modify Frappe authentication. Login always works. Block operations via API check + before_request hook.

  **Parallelization**: YES - with Tasks 2,3,5,6,7. **Blocked By**: Tasks 1,3.

  **References**: OpenDesign company-detail.html, accounts-hierarchy.html.

  **QA Scenarios**:
  

- [x] 5. **tenant_service.py - Isolation + Validation**

  **What to do**: Implement TenantService: validate_company_access(), get_user_companies(), get_current_company(), scope_query(), enforce_isolation(). All doctype queries filter by company. Write TDD tests.

  **Must NOT do**: No cross-company data access, no client-side filtering.

  **Parallelization**: YES - with Tasks 2,3,4,6,7. **Blocked By**: Tasks 1,3.

  **References**: Frappe permission_query_conditions in hooks.py.

  **QA Scenarios**:
  

- [x] 6. **Emission Factor Dataset Fields + Migration**

  **What to do**: Add fields via patch: dataset, active (Check), imported_at, imported_by, factor_source, checksum, effective_from, effective_to. Create unique constraint on (year,factor_id). Migration: set active=1 on all existing, dataset="UK-Gov-2025". Write TDD tests.

  **Must NOT do**: Do NOT change existing data or break matching engine.

  **Parallelization**: YES - with Tasks 2,3,4,5,7. **Blocked By**: Task 1.

  **References**: netzero/netzero/doctype/emission_factor/emission_factor.json, netzero/api/data_processing.py.

  
  **QA Scenarios**:
  
**Commit**: YES - `feat(factors): add dataset fields to emission factor doctype`

- [x] 7. **Docs + Test Scaffold for RBAC**

  **What to do**: Integration tests for role-permission mappings. Test Company Admin isolation, Viewer restrictions, Superadmin full access. Update conftest.py.

  **Parallelization**: YES - with Tasks 2-6. **Blocked By**: Task 1.

  **References**: netzero/tests/test_emission_factors_api.py patterns.

  **QA Scenarios**:
  

- [x] 8. **Migration: Data Upload Company Field Data->Link**

  **What to do**: Patch to change company field from Data to Link(Company). Map existing string values to Company doc names. Add fallback for unmapped. Write rollback script. TDD tests.

  **Must NOT do**: Do NOT run until RBAC active. Do NOT lose existing data.

  **Parallelization**: NO. **Blocked By**: Task 1. **Blocks**: Tasks 12,13.

  **References**: netzero/netzero/doctype/data_upload/data_upload.json, netzero/patches.txt.

  
  **QA Scenarios**:
  
**Commit**: YES - `fix(upload): migrate company from Data to Link`

---

### Wave 2 - Core Business Logic (Overrides + Upload Extension + Jobs)

- [x] 9. **Company Emission Factor Override - New Doctype**

  **What to do**: Create Company Emission Factor Override doctype. Fields: company (Link Company), factor_id, override_conversion_factor (Float), override_reason, status (Draft/Pending/Approved/Expired/Disabled), effective_from/to, approved_by, created_by, approval_notes, override_type, last_used, usage_count. Controller validates transitions. Status lifecycle: Draft/Pending=not used, Approved=used, Expired/Disabled=ignore. List/Form/Quick Entry views. TDD tests.

  **Must NOT do**: Do NOT affect government factor data. Do NOT allow deletion of Approved.

  **Parallelization**: YES - with Tasks 10,11,12. **Blocked By**: Tasks 1,2,3,8.

  **References**: OpenDesign company-overrides.html, netzero/netzero/doctype/emission_factor/emission_factor.json.

  
  **QA Scenarios**:
  
**Commit**: YES - `feat(overrides): add company emission factor override doctype`

- [x] 10. **factor_service.py - Global Factor Management**

  **What to do**: FactorService: list_factors(filters), get_factor(factor_id,year,dataset), get_active_datasets(), activate_dataset(dataset), import_factors(file_url,dataset,year), delete_factors(filters). Dataset-scoped queries. TDD tests.

  **Must NOT do**: Do NOT replace matching engine in data_processing.py.

  **Parallelization**: YES - with Tasks 9,11,12. **Blocked By**: Tasks 1,3,6.

  **References**: netzero/api/emission_factors.py, netzero/api/data_processing.py:get_emission_factor().

  **QA Scenarios**:
  
- [x] 11. **override_service.py - Resolution Logic + Status Workflow**

  **What to do**: OverrideService: get_resolved_factor(factor_id,year,company) -> (value, source, override_id). Resolution: company_override (approved + effective) > government_factor. **CRITICAL: Build factor_map cache at calculation start.** Load all factors for target year into dict {(year,factor_id): factor_dict}. Resolve overrides against this map — zero per-row DB lookups. Use frappe.cache() for cross-request caching. Function signature: get_resolved_factor(factor_id, year, company, factor_map=None). create_override, approve_override (Draft->Approved), disable_override, expire_overrides (bulk). Write TDD tests for resolution priority + cache hit/miss.

  **Must NOT do**: Do NOT modify government factors. Resolution with pre-loaded factor_map cache — NOT per-row DB queries.

  **Parallelization**: YES - with Tasks 9,10,12. **Blocked By**: Tasks 3,9.

  **References**: OpenDesign company-overrides.html comparison table, company-detail.html overrides tab.

  **QA Scenarios**:
  
- [x] 12. **upload_service.py - Tenant Metadata + New Statuses**

  **What to do**: UploadService: create_upload (with company context), process_upload (with override resolution), get_company_uploads, cancel_upload, retry_upload. Enhance calculation to use get_resolved_factor() for overrides. TDD tests.

  **Must NOT do**: Do NOT modify existing templates. Phase 1 must work for companies without overrides.

  **Parallelization**: YES - with Tasks 9,10,11. **Blocked By**: Tasks 3,8,11.

  **References**: netzero/api/endpoints.py, netzero/api/tasks.py, netzero/api/data_processing.py.

  **QA Scenarios**:
  
- [x] 13. **Extended Data Upload Fields + Migration**

  **What to do**: Add fields: reporting_year, dataset, upload_source, factor_resolution_status, override_used, override_count, calculation_version, uploaded_by, uploaded_at. Preserve existing statuses (Draft/Queued/Processing/Processed/Failed). Do NOT rename. Add only the new fields alongside existing statuses.. Rollback script. TDD tests.

  **Must NOT do**: Do NOT remove old statuses until migration. Do NOT break frontend display.

  **Parallelization**: YES - with Tasks 9,10,11,12. **Blocked By**: Tasks 1,8.

  **References**: netzero/netzero/doctype/data_upload/data_upload.json, dashboard/src/types/emission.ts.

  
  **QA Scenarios**:
  
**Commit**: YES - `feat(upload): extend data upload with tenant metadata`

- [ ] 14. **Override Resolution Background Job**

  **What to do**: Scheduled job that expires overrides past effective_to, updates active_overrides count on Company. frappe.enqueue integration. TDD tests.

  **Parallelization**: YES - with Tasks 15,16. **Blocked By**: Tasks 9,11,12.

  **References**: netzero/api/tasks.py:process_upload_background, netzero/utils/realtime.py.

  **QA Scenarios**:
  
- [ ] 15. **Factor Cache Refresh Background Job**

  **What to do**: Daily job to clear cached factor queries, rebuild lookup table. Register in scheduler_events. TDD tests.

  **Parallelization**: YES - with Tasks 14,16. **Blocked By**: Tasks 6,10.

  **References**: hooks.py scheduler_events section.

  **QA Scenarios**:
  
- [ ] 16. **Tenant Validation + Cleanup Background Jobs**

  **What to do**: validate_tenants: verifies company status, upload limits, storage/retention, updates active_users/last_activity. cleanup_expired_data: removes old uploads per retention_days. TDD tests.

  **Parallelization**: YES - with Tasks 14,15. **Blocked By**: Tasks 2,5.

  **References**: hooks.py scheduler_events section.

  **QA Scenarios**:
  

---

### Wave 3 - Admin Features (Impersonation + Settings + Permissions)

- [x] 17. **ImpersonationService + ImpersonationHistory Doctype**

  **What to do**: Create ImpersonationHistory (actor, user, company, start_time, end_time, duration, ip_address, session_id). ImpersonationService: start_impersonation using `frappe.set_user(target_user)` (Frappe native — NOT custom session manipulation). Create ImpersonationLog entry. end_impersonation via `frappe.set_user(original_user)`. get_active, get_history. Restrictions: no Superadmin->Superadmin, no nested impersonation. TDD tests.

  **Must NOT do**: No custom session switching — use ONLY frappe.set_user(). No cross-Superadmin impersonation. No nested impersonation.

  **Parallelization**: YES - with Tasks 18,19,20. **Blocked By**: Tasks 1,3,5.

  **References**: Frappe native session management/switching. OpenDesign company-detail.html audit logs tab.

  
  **QA Scenarios**:
  
**Commit**: YES - `feat(admin): add impersonation system with audit trail`

- [x] 18. **Superadmin Impersonation Flow - Frontend Banner**

  **What to do**: React ImpersonationBanner: amber banner "Impersonating: User (Company)" with Exit button. Sticky positioning. API endpoints: start_impersonation, end_impersonation. TDD tests.

  **Must NOT do**: No banner for non-impersonated users. No XSS in name fields.

  **Parallelization**: YES - with Tasks 17,19,20. **Blocked By**: Tasks 1,17.

  **References**: dashboard/src/layout/AppShell.tsx, netzero/api/endpoints.py.

  **QA Scenarios**: Playwright - verify banner appears during impersonation, Exit clears it.

- [x] 19. **Permission Query Conditions for All Doctypes**

  **What to do**: Implement triple-layer permission system:
  - Layer 1 — DocType permissions (JSON): read/write/create/delete per role
  - Layer 2 — permission_query_conditions (hooks.py): Data Upload (by company), Override (by company), ImpersonationLog (Superadmin only). Emission Factors and Category Mapping are GLOBAL (no company filter). Children inherit from parent.
  - Layer 3 — Service-level validation: TenantService.validate_company_access() in business logic for whitelisted method calls.
  Use frappe.has_permission() in doctype controllers for programmatic checks. TDD tests for all 3 layers.

  **Must NOT do**: No company filter on Emission Factors (government data is global).

  **Parallelization**: YES - with Tasks 17,18,20. **Blocked By**: Tasks 1,5,8.

  **References**: hooks.py permission_query_conditions section. Frappe permissions docs.

  
  **QA Scenarios**:
  
**Commit**: YES - `feat(auth): add permission query conditions for tenant isolation`

- [x] 20. **Doc Events + Hooks Configuration**

  **What to do**: Configure hooks.py doc_events: Company validate (status transitions). Company on_update (last_activity). before_request (check company_status: block Desk/API/Jobs/Workspace if not Active; NEVER block login). Data Upload validate (company context, limits). Override validate (effective dates). Scheduler: daily (cache refresh, tenant validation, cleanup), hourly (override resolution). before_request (set frappe.flags.company). TDD tests.

  **Must NOT do**: No heavy processing in doc_events (use background jobs).

  **Parallelization**: YES - with Tasks 17,18,19. **Blocked By**: Tasks 4,5.

  **References**: netzero/hooks.py (currently empty sections).

  **QA Scenarios**:
  
- [x] 21. **Company Settings Page - SaaS Configuration**

  **What to do**: Create Single doctype NetZero Settings: default_upload_limit, default_retention_days, allow_self_registration, smtp_settings. Or React settings page. Admin/Superadmin only. TDD tests.

  **Must NOT do**: No exposure to Company Users.

  **Parallelization**: YES - with Tasks 17,18,19,20. **Blocked By**: Tasks 1,2.

  **References**: OpenDesign sidebar: Settings link in footer.

  
  **QA Scenarios**:
  
**Commit**: YES - `feat(settings): add SaaS configuration settings`

---

### Wave 4 - Frontend (All New React Pages + Sidebar Update)

- [x] 22. **Update Router + Sidebar Nav - OpenDesign Ordering**

  **What to do**: Update router.tsx with new routes. Update AppShell sidebar to OpenDesign order: Landing & Accounts, Company Home, Company Tree, Company Detail, Emission Factors, Company Overrides, Data Management. Settings in footer. Hide Analytics/Reports/Dashboard. Exact SVG icons from OpenDesign. TDD tests.

  **Must NOT do**: No broken routes, no exposed hidden items.

  **Parallelization**: NO - blocks Tasks 23-29. **Blocked By**: Task 1.

  **References**: OpenDesign accounts-hierarchy.html (exact sidebar HTML), dashboard/src/router.tsx, dashboard/src/layout/AppShell.tsx.

  **QA Scenarios**: Playwright verify sidebar order and hidden items.

  
  **QA Scenarios**:
  


  **QA Scenarios**:
  

**Commit**: YES - `feat(ui): update sidebar and router for Phase 2`

- [x] 23. **Company Tree Page (accounts-hierarchy.html pattern)**

  **What to do**: Create CompanyTree.tsx with TreeTable (expand/collapse), TreeRow (name, industry, status badge, users, last active, actions), search, Add Company modal, Assign Users modal. Status badges: Complete (success), In Progress (warning), Pending (info), Setup (neutral). Legend for parent/child/grandchild levels. Summary bar. Tree connector lines. frappe-react-sdk data fetching. TDD tests.

  **Must NOT do**: No hardcoded mock data, no pagination that breaks tree.

  **Parallelization**: YES - with Tasks 24,25,26,27,28. **Blocked By**: Tasks 1,2,22.

  **References**: OpenDesign screens/accounts-hierarchy.html (complete HTML). EmissionFactors.tsx for hook pattern.

  **QA Scenarios**: Playwright verify tree renders, expand/collapse, search, modals.

- [x] 24. **Company Detail Page (tabbed - OpenDesign pattern)**

  **What to do**: Create CompanyDetail.tsx with tabs: Overview (stats cards: emissions, overrides, users, year + Company Info + Emission Summary), Users (list with avatars + role badges), Emission Configuration (scopes + dataset), Overrides (comparison table), Audit Logs (timeline with colored dots). Follow exact CSS from company-detail.html. TDD tests.

  **Parallelization**: YES - with Tasks 23,25,26,27,28. **Blocked By**: Tasks 1,2,22.

  **References**: OpenDesign screens/company-detail.html (complete HTML). DataManagement.tsx for structure.

  **QA Scenarios**: Playwright verify tab switching, data rendering per tab.

- [x] 25. **Company Overrides Page (comparison table pattern)**

  **What to do**: Create CompanyOverrides.tsx with filter bar (Year, Factor ID, Scope, Status), override table (Description, Scope badge, UK Gov Value blue, Company Value amber, Status, Actions), expandable rows (Difference %, Reason, Modified By/Date), Create Override button+modal, Audit Summary panel. GOV badge blue, OVERRIDDEN badge amber. Follow company-overrides.html CSS. TDD tests.

  **Parallelization**: YES - with Tasks 23,24,26,27,28. **Blocked By**: Tasks 1,2,9,11,22.

  **References**: OpenDesign screens/company-overrides.html (complete HTML with comparison table, filters, audit).

  **QA Scenarios**: Playwright verify comparison table, expandable detail, create override modal.

- [x] 26. **Settings / Administration Page**

  **What to do**: Create Settings.tsx. Superadmin: system settings, company list with status counts, global datasets. Company Admin: company profile, reporting year, dataset, user management (invite), limits. Card + form patterns. TDD tests.

  **Must NOT do**: Superadmin settings hidden from company admins.

  **Parallelization**: YES - with Tasks 23,24,25,27,28. **Blocked By**: Tasks 1,2,21,22.

  **References**: OpenDesign sidebar footer: Settings link. DataManagement.tsx form patterns.

  **QA Scenarios**: Playwright verify settings accessible, update works.

- [x] 27. **Emission Factors Page (dataset view - OpenDesign update)**

  **What to do**: Refactor EmissionFactors.tsx adding dataset-level table (name, year, published, status, actions) and upload zone. Keep existing factor browsing. Status: Active (success), Inactive (neutral), Archived (neutral). Follow emission-factors.html patterns. TDD tests.

  **Must NOT do**: Do NOT remove existing factor browsing. Do NOT break factor upload.

  **Parallelization**: YES - with Tasks 23,24,25,26,28. **Blocked By**: Tasks 1,6,10,22.

  **References**: OpenDesign screens/emission-factors.html (dataset table + upload zone). Existing EmissionFactors.tsx.

  **QA Scenarios**: Playwright verify dataset table renders, upload zone visible, factor list accessible.

- [x] 28. **Impersonation Banner Component**

  **What to do**: Create ImpersonationBanner.tsx: amber banner "Impersonating: User (Company Name)" with Exit button. Sticky positioning above header. Check session on mount. API to end impersonation. TDD tests.

  **Must NOT do**: No XSS, no banner for non-impersonated users.

  **Parallelization**: YES - with Tasks 23,24,25,26,27. **Blocked By**: Tasks 17,22.

  **References**: Frappe native impersonation session detection.

  **QA Scenarios**: Playwright verify banner display + exit functionality.

- [x] 29. **Hide Unfinished Menu Items**

  **What to do**: Remove Analytics/Reports/Dashboard from sidebar. Conditional rendering or feature flags. Route blockers for hidden paths. No broken links.

  **Must NOT do**: Do NOT delete existing route files (may be used in Phase 3).

  **Parallelization**: NO - final frontend cleanup. **Blocked By**: Tasks 22.

  **References**: dashboard/src/router.tsx, dashboard/src/layout/AppShell.tsx.

  **QA Scenarios**: Playwright verify hidden items not accessible via nav or direct URL.

---

## Final Verification Wave

- [ ] F1. **Plan Compliance Audit** - `oracle`
  Verify every Must Have is implemented, every Must NOT Have is absent. Check evidence files. Compare deliverables against plan.
  Output: `Must Have [N/N] | Must NOT Have [N/N] | Tasks [N/N] | VERDICT: APPROVE/REJECT`

- [ ] F2. **Code Quality Review** - `unspecified-high`
  Run tsc --noEmit + linter + bun test + pytest. Check for as any, empty catches, console.log in prod, unused imports, AI slop.
  Output: `Build [PASS/FAIL] | Lint [PASS/FAIL] | Tests [N pass/N fail] | VERDICT`

- [ ] F3. **Real Manual QA** - `unspecified-high` (+ playwright)
  Execute EVERY QA scenario from EVERY task. Test cross-task integration. Edge cases. Save to .sisyphus/evidence/final-qa/.
  Output: `Scenarios [N/N pass] | Integration [N/N] | Edge Cases [N tested] | VERDICT`

- [ ] F4. **Scope Fidelity Check** - `deep`
  For each task: verify 1:1 spec-to-implementation. Check Must NOT do compliance. Detect cross-task contamination. Flag unaccounted changes.
  Output: `Tasks [N/N compliant] | Contamination [CLEAN/N issues] | VERDICT`

---

## Commit Strategy
- Tasks 1-8: `feat(saas): RBAC + company fields + services scaffold`
- Tasks 9-16: `feat(overrides): factor override system + upload extension`
- Tasks 17-21: `feat(admin): impersonation + permissions + settings`
- Tasks 22-29: `feat(ui): frontend pages + sidebar navigation`

---

## Success Criteria

### Verification Commands
```bash
pytest netzero/tests/ -v
cd dashboard && bun test
cd dashboard && tsc --noEmit
ruff check netzero/
```

### Final Checklist
- [ ] All Phase 1 flows working (upload, calculate, realtime)
- [ ] RBAC isolates tenants (Company Admin sees only their data)
- [ ] Company lifecycle enforced (Draft->Active->Suspended->Archived)
- [ ] Factor overrides resolve at calculation time
- [ ] Impersonation works with audit trail
- [ ] OpenDesign UX patterns followed
- [ ] All tests pass
- [ ] No data loss from migrations
