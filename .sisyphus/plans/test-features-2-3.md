# Test Plan — Features 2 & 3 (Company Status Engine + RBAC)

## TL;DR

> **Quick Summary**: End-to-end test plan covering company lifecycle validation and role-based access control. Uses real emission factor data (2023 UK GHG) and carbon data templates for calculation pipeline testing.
>
> **Test Data Files**:
> - `/home/vineel/Downloads/ghg-conversion-factors-2023-flat-file-update.xlsx` — 2023 UK GHG conversion factors
> - `/home/vineel/Downloads/carbon_data_template_2.xlsx` — multi-sheet carbon data template
>
> **Test Phases**: 4 phases across 15 test cases
> **Duration**: ~30-45 min
> **Parallel Execution**: Phases 1-2 can run in parallel

---

## Context

### What We're Testing

**Feature 2 — Company Status Engine**: Centralized `validate_company_access(company, action)` that gates uploads, writes, and calculations based on `company_status` (Draft/Active/Suspended/Archived).

**Feature 3 — Company RBAC**: 4 roles (NetZero Superadmin, Company Admin, Company User, Viewer) with `permission_query_conditions` filtering company lists and `has_permission` gating document access.

### Data Flow Under Test
1. Upload emission factor Excel → inserts Emission Factor records
2. Upload carbon data Excel → creates Data Upload + Emission Data Entry child records
3. Processing pipeline: sheet → scope → factor matching → CO2e calculation
4. Status validation gates uploads and SaaS settings updates

---

## Test Strategy

### Phase 1: Demo Data Setup (Pre-Test)
Create test companies in all 4 statuses and test users in all 4 roles.

### Phase 2: Status Engine Testing
Test `validate_company_access` for each status-action combination.

### Phase 3: RBAC Testing
Test permission filters, cross-tenant isolation, and role-based access.

### Phase 4: Integration Testing (Full Pipeline)
Upload real emission factors, run calculations, verify end-to-end with status gates.

---

## Verification Strategy

### Test Infrastructure
- **Framework**: pytest (via `bench --site test.localhost run-tests`)
- **Agent QA**: bench execute + bench console for ad-hoc verification
- **Evidence**: `.sisyphus/evidence/test-*/` directories

---

## Execution Strategy

```
Phase 1 (Setup) → Phase 2 (Status) + Phase 3 (RBAC) can run in parallel
→ Phase 4 (Integration - depends on Phase 1-3)
```

---

## TODOs

### Phase 1 — Demo Data Setup (4 test cases)

- [ ] P1.1 Create 4 test companies with different statuses

  **What to do**:
  - Create 4 companies via `frappe.get_doc(...).insert(ignore_permissions=True)`:
    | Company | Status | Tenant Enabled | Currency |
    |---------|--------|---------------|----------|
    | TestDraft | Draft | 1 | INR |
    | TestActive | Active | 1 | INR |
    | TestSuspended | Suspended | 1 | INR |
    | TestArchived | Archived | 1 | INR |
  - Set `abbr` to first 4 chars of name, `company_name` same as name
  - Verify all 4 created with correct status in DB

  **Must NOT do**:
  - Don't skip the verification query after creation

  **Recommended Agent Profile**:
  - **Category**: `quick`
    - Reason: Simple document creation via bench execute
  - **Skills**: [`frappe-dev`]

  **QA Scenarios**:
  ```
  Scenario: All 4 companies exist with correct statuses
    Tool: Bash (bench execute via Python)
    Steps:
      1. Create all 4 companies
      2. Query: SELECT name, company_status FROM tabCompany WHERE name IN ('TestDraft','TestActive','TestSuspended','TestArchived')
    Expected Result: 4 rows returned, statuses match
    Evidence: .sisyphus/evidence/test-p1-companies.txt
  ```

- [ ] P1.2 Create 4 test users with different roles

  **What to do**:
  - Create 4 test users via `frappe.get_doc(...).insert(ignore_permissions=True)`:
    | Email | Full Name | Role |
    |-------|-----------|------|
    | superadmin@test.com | Test Superadmin | NetZero Superadmin |
    | admin@test.com | Test Company Admin | Company Admin |
    | user@test.com | Test Company User | Company User |
    | viewer@test.com | Test Viewer | Viewer |
  - Set `send_welcome_email=0`, `enabled=1`
  - Give each user the corresponding role via `roles` child table

  **QA Scenarios**:
  ```
  Scenario: All 4 users exist with correct roles
    Tool: Bash (bench execute)
    Steps:
      1. Create all 4 users
      2. For each: frappe.get_roles(user_email) contains expected role
    Expected Result: All 4 roles assigned correctly
    Evidence: .sisyphus/evidence/test-p1-users.txt
  ```

- [ ] P1.3 Verify emission factors file is importable

  **What to do**:
  - Check the emission factor import endpoint exists
  - Verify the file at `/home/vineel/Downloads/ghg-conversion-factors-2023-flat-file-update.xlsx` can be read
  - Check the factors sheet structure: what columns/datatypes does it expect
  - Test importing a single sheet first (dry run)

  **QA Scenarios**:
  ```
  Scenario: Emission factor file is readable with correct structure
    Tool: Bash (Python + openpyxl)
    Steps:
      1. python3 -c "import openpyxl; wb=openpyxl.load_workbook('/home/vineel/Downloads/ghg-conversion-factors-2023-flat-file-update.xlsx'); print(wb.sheetnames); ws=wb['Factors by Category']; print(f'Rows: {ws.max_row}, Cols: {ws.max_column}')"
    Expected Result: Sheet names printed, rows > 100
    Evidence: .sisyphus/evidence/test-p1-factors.txt
  ```

- [ ] P1.4 Verify carbon data template is importable

  **What to do**:
  - Check the template file structure
  - Verify it has the expected sheets (Overview, Company, Scope 1-N)
  - Check that the data sheets have the expected column layout
  - Verify the upload_data_file endpoint accepts the file

  **QA Scenarios**:
  ```
  Scenario: Carbon data template has correct sheet structure
    Tool: Bash (Python + openpyxl)
    Steps:
      1. python3 -c "import openpyxl; wb=openpyxl.load_workbook('/home/vineel/Downloads/carbon_data_template_2.xlsx'); scopes=[s for s in wb.sheetnames if 'Scope' in s]; print(f'Found {len(scopes)} scope sheets: {scopes[:5]}...')"
    Expected Result: 15+ scope sheets found
    Evidence: .sisyphus/evidence/test-p1-template.txt
  ```

### Phase 2 — Company Status Engine Testing (5 test cases)

- [ ] P2.1 Active company allows all operations

  **What to do**:
  Run via bench console:
  ```python
  from netzero.services.company_service import validate_company_access
  assert validate_company_access("TestActive", "write") == True
  assert validate_company_access("TestActive", "uploads") == True
  assert validate_company_access("TestActive", "calculations") == True
  assert validate_company_access("TestActive", "read") == True
  assert validate_company_access("TestActive", "login") == True
  ```

  **QA Scenarios**:
  ```
  Scenario: Active company passes all 5 action checks
    Tool: Bash (bench console)
    Steps:
      1. bench --site test.localhost console
      2. from netzero.services.company_service import validate_company_access
      3. print(validate_company_access("TestActive", "write"))
      4. print(validate_company_access("TestActive", "uploads"))
      5. print(validate_company_access("TestActive", "read"))
      6. print(validate_company_access("TestActive", "login"))
    Expected Result: All print "True"
    Evidence: .sisyphus/evidence/test-p2-active.txt
  ```

- [ ] P2.2 Draft company blocks all operations including read

  **What to do**:
  All 5 actions should raise PermissionError for Draft companies.

  **QA Scenarios**:
  ```
  Scenario: Draft blocks all 5 actions with PermissionError
    Tool: Bash (bench console)
    Steps:
      1. For actions in [write, uploads, calculations, read, login]
      2. verify validate_company_access("TestDraft", action) raises PermissionError
    Expected Result: 5/5 PermissionError, 0/5 passes
    Evidence: .sisyphus/evidence/test-p2-draft.txt
  ```

- [ ] P2.3 Suspended company allows read but blocks mutations

  **QA Scenarios**:
  ```
  Scenario: Suspended=readonly
    Tool: Bash (bench console)
    Steps:
      1. validate_company_access("TestSuspended", "read") → True
      2. validate_company_access("TestSuspended", "write") → PermissionError
      3. validate_company_access("TestSuspended", "uploads") → PermissionError
    Expected Result: Read=pass, write/upload=blocked
    Evidence: .sisyphus/evidence/test-p2-suspended.txt
  ```

- [ ] P2.4 Archived company is read-only

  **QA Scenarios**:
  ```
  Scenario: Archived=historical readonly
    Tool: Bash (bench console)
    Steps:
      1. validate_company_access("TestArchived", "read") → True
      2. validate_company_access("TestArchived", "write") → PermissionError
    Expected Result: Read only
    Evidence: .sisyphus/evidence/test-p2-archived.txt
  ```

- [ ] P2.5 API endpoint status gating

  **What to do**:
  Test `update_company_saas_settings` with each company status via bench execute.
  Active → success. Draft/Suspended/Archived → PermissionError.

  **QA Scenarios**:
  ```
  Scenario: API rejects non-Active company mutations
    Tool: Bash (bench execute)
    Steps:
      1. Call update_company_saas_settings with company="TestActive" → success
      2. Call update_company_saas_settings with company="TestDraft" → PermissionError
      3. Call update_company_saas_settings with company="TestSuspended" → PermissionError
    Expected Result: Active passes, others fail
    Evidence: .sisyphus/evidence/test-p2-api.txt
  ```

---

## Final Verification

---

## Commit Strategy

## Success Criteria

### Phase 3 — RBAC Testing (4 test cases)

- [ ] P3.1 Permission query conditions filter by tenant_enabled

  **What to do**:
  - Create 2 companies: `TenantEnabled` (tenant_enabled=1), `TenantDisabled` (tenant_enabled=0)
  - Test `company_query_conditions(user)` for each role:
    - Superadmin → returns `""` (no restriction)
    - Company Admin → returns `\`tabCompany\`.\`tenant_enabled\` = 1`
    - Company User → returns filter
    - Viewer → returns filter

  **QA Scenarios**:
  ```
  Scenario: Only Superadmin sees all companies; others filtered
    Tool: Bash (bench console)
    Steps:
      1. company_query_conditions("superadmin@test.com") → ""
      2. company_query_conditions("admin@test.com") → contains "tenant_enabled"
      3. company_query_conditions("user@test.com") → contains "tenant_enabled"
    Expected Result: Superadmin empty, others filtered
    Evidence: .sisyphus/evidence/test-p3-query.txt
  ```

- [ ] P3.2 has_permission blocks non-Active companies for non-superadmin

  **QA Scenarios**:
  ```
  Scenario: Superadmin can write Draft; Admin cannot
    Tool: Bash (bench console)
    Steps:
      1. has_permission(TestDraft, "write", user="superadmin@test.com") → True
      2. has_permission(TestDraft, "write", user="admin@test.com") → False
      3. has_permission(TestActive, "write", user="admin@test.com") → True
    Expected Result: Superadmin bypasses, Admin restricted by status
    Evidence: .sisyphus/evidence/test-p3-haspermission.txt
  ```

- [ ] P3.3 Cross-tenant isolation

  **QA Scenarios**:
  ```
  Scenario: Company Admin cannot cross-access other companies
    Tool: Bash (bench execute)
    Steps:
      1. Login as admin@test.com, attempt write on other company → blocked
      2. Login as user@test.com, attempt write on other company → blocked
    Expected Result: Cross-tenant access blocked
    Evidence: .sisyphus/evidence/test-p3-isolation.txt
  ```

- [ ] P3.4 Viewer cannot mutate data

  **QA Scenarios**:
  ```
  Scenario: Viewer role has read-only access
    Tool: Bash (bench execute)
    Steps:
      1. Upload as viewer@test.com → PermissionError
      2. Update SaaS settings as viewer@test.com → PermissionError
    Expected Result: All mutations blocked for Viewer
    Evidence: .sisyphus/evidence/test-p3-viewer.txt
  ```

### Phase 4 — Integration Testing (2 test cases)

- [ ] P4.1 Full pipeline: import factors → upload data → calculate emissions

  **What to do**:
  - Import 2023 UK GHG conversion factors from the Excel file
  - Upload carbon data template for TestActive company
  - Verify Data Upload record created with status="Processed"
  - Verify Emission Data Entry child records contain calculated_co2e
  - Verify total_co2e > 0

  **QA Scenarios**:
  ```
  Scenario: Full calculation pipeline produces CO2e results
    Tool: Bash (bench execute + bench console)
    Steps:
      1. Import emission factors from ghg-conversion-factors-2023-flat-file-update.xlsx
      2. Upload carbon_data_template_2.xlsx for TestActive
      3. Check Data Upload: status=Processed, total_records>0, total_co2e>0
      4. Check child entries have calculated_co2e values
    Expected Result: Processed status, CO2e computed
    Evidence: .sisyphus/evidence/test-p4-pipeline.txt
  ```

- [ ] P4.2 Status gates block uploads in full pipeline

  **QA Scenarios**:
  ```
  Scenario: Draft/Suspended/Archived reject uploads
    Tool: Bash (bench execute)
    Steps:
      1. Upload to TestDraft → PermissionError
      2. Upload to TestSuspended → PermissionError
      3. Upload to TestArchived → PermissionError
      4. Upload to TestActive → success (queued)
    Expected Result: 3 blocked, 1 allowed
    Evidence: .sisyphus/evidence/test-p4-gates.txt
  ```

---

## Final Verification

- [ ] F1. Run all Phase 2 assertions for all 4 statuses in single script
- [ ] F2. Run all Phase 3 assertions for all 4 roles in single script
- [ ] F3. Run full pipeline test (Phase 4) and verify data integrity
- [ ] F4. Clean up: delete test companies and test users

---

## Commit Strategy

No commits needed — testing plan only. All changes via bench execute/console.

## Success Criteria

- [ ] All 4 company statuses correctly gate operations (5 actions × 4 statuses = 20 assertions)
- [ ] All 4 roles correctly filter/restrict access (query conditions + has_permission)
- [ ] Full upload → calculation pipeline works for Active company
- [ ] Status gates block upload pipeline for Draft/Suspended/Archived
- [ ] No cross-tenant data leakage
- [ ] All test data cleaned up after testing
