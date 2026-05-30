# Features 2 & 3 — Company Status Engine + RBAC

## TL;DR

> **Quick Summary**: Implement centralized company lifecycle validation + native Frappe role-based access control with 4 roles, tenant isolation, and status-gated operations.
>
> **Deliverables**:
> - `netzero/services/company_service.py` — centralized status validation
> - `netzero/fixtures/role/*.json` — 4 RBAC role fixtures
> - `netzero/permissions.py` — query conditions + has_permission
> - `hooks.py` — updated with permission hooks + role fixtures
> - Status checks applied to all API endpoints
>
> **Estimated Effort**: Short (2-3 tasks per wave, 3 waves)
> **Parallel Execution**: YES — 3 waves
> **Critical Path**: Task 1 → Task 2 → Task 3 → Task 4 → Task 5 → Bench Migrate

---

## Context

### Original Request
User wants two features built simultaneously following Frappe standards:
- **Feature 2**: Company lifecycle engine controlling access by company_status
- **Feature 3**: RBAC using native Frappe roles, permission_query_conditions, has_permission

### Interview Summary
- **Company status fields already exist** on the Company doctype via custom fields (company_status, tenant_enabled, etc.)
- **No existing service files** — `netzero/services/` exists but is empty
- **No existing role fixtures** — need to create 4 roles from scratch
- **hooks.py** already has fixtures for Custom Field — need to add Role fixtures + permission hooks
- **API endpoints** in `endpoints.py` — need status validation applied
- **Use native Frappe RBAC only** — no custom auth/session logic

### Metis Review (auto-incorporated)
Key gaps identified and addressed:
- Service layer must be import-safe (no circular imports with Frappe internals)
- Permission query conditions must handle superadmin bypass
- Role fixtures need proper `desk_access` and `is_custom` flags
- Status validation must not block read-only operations in Suspended state

---

## Work Objectives

### Core Objective
Implement company lifecycle status engine that gates operations + 4-role RBAC with tenant isolation.

### Concrete Deliverables
- `netzero/services/__init__.py` — package init
- `netzero/services/company_service.py` — validate_company_access() + helpers
- `netzero/fixtures/role/net_zero_superadmin.json` — role fixture
- `netzero/fixtures/role/company_admin.json` — role fixture
- `netzero/fixtures/role/company_user.json` — role fixture
- `netzero/fixtures/role/viewer.json` — role fixture
- `netzero/permissions.py` — query_conditions + has_permission
- `hooks.py` — updated with permission hooks + role fixtures

### Definition of Done
- [ ] `frappe.get_doc("Company", "X").company_status` gates uploads, writes, calculations
- [ ] `bench --site test.localhost migrate` creates all 4 roles without errors
- [ ] Non-superadmin users see only tenant_enabled companies in list views
- [ ] Draft/Suspended/Archived companies reject uploads via API

### Must Have
- validate_company_access() applied to all mutation endpoints
- 4 role fixtures synced via bench migrate
- permission_query_conditions filtering by tenant_enabled for non-superadmin
- has_permission hook on Company doctype

### Must NOT Have (Guardrails)
- ❌ Custom auth/session logic — use only Frappe native mechanisms
- ❌ Blocking read-only endpoints (GET requests) for Suspended companies
- ❌ Cross-company data leakage — query conditions must isolate tenants
- ❌ Circular imports — service module must not import from api/ or hooks.py

---

## Verification Strategy

### Test Decision
- **Infrastructure exists**: YES (pytest via bench)
- **Automated tests**: Tests-after (write test script after implementation)
- **Framework**: pytest
- **Agent-Executed QA**: Mandatory for every task

### QA Policy
Every task includes agent-executed verification using `bench execute` for Python code and `bench --site test.localhost migrate` for fixtures. Evidence saved to `.sisyphus/evidence/`.

---

## Execution Strategy

### Parallel Execution Waves

```
Wave 1 (Start Immediately — foundation):
├── Task 1: Create services/__init__.py + company_service.py [quick]
└── Task 2: Create 4 role fixture JSON files [quick]

Wave 2 (After Wave 1 — hooks + permissions):
├── Task 3: Create netzero/permissions.py [quick]
└── Task 4: Update hooks.py (fixtures + permission hooks) [quick]

Wave 3 (After Wave 2 — apply everywhere):
├── Task 5: Apply validate_company_access in endpoints.py [quick]
└── Task 6: Bench migrate + verify roles exist [quick]

Critical Path: Task 1 → Task 4 → Task 5 → Task 6
Parallel Speedup: ~40% faster than sequential
Max Concurrent: 2 (Waves 1, 2)
```

---

## TODOs

- [ ] 1. Create `netzero/services/company_service.py`

  **What to do**:
  - Create `netzero/services/__init__.py` (empty file — makes services a package)
  - Create `netzero/services/company_service.py` with these functions:
    - `validate_company_access(company: str, action: Literal["login","uploads","calculations","write","read"]) -> bool` — raises `frappe.PermissionError` if action blocked
    - Status rules: Draft=all blocked, Active=all allowed, Suspended=read only, Archived=read only
    - `get_company_status(company) -> str` — returns status or "Active" default
    - `is_company_active(company) -> bool` — convenience check
  - Use `frappe.db.get_value("Company", company, "company_status")` for lookups
  - Do NOT import from netzero.api or netzero.hooks (avoid circular imports)

  **Must NOT do**:
  - ❌ Don't import frappe.get_doc (db query is sufficient for status lookup)
  - ❌ Don't create any new DocTypes
  - ❌ Don't write test files (Task 6 handles verification)

  **Recommended Agent Profile**:
  - **Category**: `quick`
    - Reason: Single file, straightforward logic, no UI
  - **Skills**: [`frappe-dev`]
    - `frappe-dev`: Frappe ORM patterns (frappe.db.get_value, frappe.throw, PermissionError)

  **Parallelization**:
  - **Can Run In Parallel**: YES
  - **Parallel Group**: Wave 1 (with Task 2)
  - **Blocks**: Task 4, Task 5
  - **Blocked By**: None (can start immediately)

  **QA Scenarios**:

  ```
  Scenario: Active company allows write
    Tool: Bash (bench execute)
    Preconditions: Company "asakta" exists with company_status="Active"
    Steps:
      1. bench --site test.localhost execute "from netzero.services.company_service import validate_company_access; print(validate_company_access('asakta', 'write'))"
    Expected Result: Prints "True" with no error
    Evidence: .sisyphus/evidence/task-1-active-write.txt

  Scenario: Draft company blocks write
    Tool: Bash (bench execute)
    Preconditions: Company exists with company_status="Draft"
    Steps:
      1. Create test company: bench --site test.localhost execute "d=...company_status='Draft'..."
      2. bench --site test.localhost execute "from netzero.services.company_service import validate_company_access; validate_company_access('TestDraft', 'write')"
    Expected Result: frappe.PermissionError raised
    Evidence: .sisyphus/evidence/task-1-draft-block.txt

  Scenario: Suspended company allows read
    Tool: Bash (bench execute)
    Preconditions: Company exists with company_status="Suspended"
    Steps:
      1. bench --site test.localhost execute "from netzero.services.company_service import validate_company_access; print(validate_company_access('TestSuspended', 'read'))"
    Expected Result: Prints "True"
    Evidence: .sisyphus/evidence/task-1-suspended-read.txt
  ```

  **Commit**: YES (groups with Task 2), Message: `feat: add company status validation service`

- [ ] 2. Create 4 RBAC role fixtures

  **What to do**:
  - Create `netzero/fixtures/role/` directory
  - Create 4 JSON files (one per role), each structured as a Role doctype doc:
    - `net_zero_superadmin.json`: desk_access=1, is_custom=0
    - `company_admin.json`: desk_access=1, is_custom=0
    - `company_user.json`: desk_access=1, is_custom=0
    - `viewer.json`: desk_access=0, is_custom=0
  - Each file: `{"name": "NetZero Superadmin", "doctype": "Role", "desk_access": 1, "is_custom": 0}`
  - Use snake_case for file/folder names matching Frappe convention

  **Must NOT do**:
  - ❌ Don't put role JSON in custom_field.json
  - ❌ Don't use spaces in filenames

  **Recommended Agent Profile**:
  - **Category**: `quick`
    - Reason: Simple JSON file creation, no logic
  - **Skills**: [`frappe-dev`]
    - `frappe-dev`: Role fixture conventions (permissions.md reference)

  **Parallelization**:
  - **Can Run In Parallel**: YES
  - **Parallel Group**: Wave 1 (with Task 1)
  - **Blocks**: Task 4, Task 6
  - **Blocked By**: None (can start immediately)

  **QA Scenarios**:

  ```
  Scenario: Role fixtures are valid JSON
    Tool: Bash
    Preconditions: Files created
    Steps:
      1. python3 -m json.tool netzero/fixtures/role/net_zero_superadmin.json > /dev/null && echo "PASS"
      2. Repeat for all 4 role files
    Expected Result: All 4 files print PASS
    Evidence: .sisyphus/evidence/task-2-json-valid.txt

  Scenario: Roles created after bench migrate
    Tool: Bash (bench execute)
    Preconditions: bench migrate ran successfully
    Steps:
      1. bench --site test.localhost execute "roles = frappe.get_all('Role', filters={'name': ['in', ['NetZero Superadmin', 'Company Admin', 'Company User', 'Viewer']]}); print(len(roles))"
    Expected Result: Prints 4
    Evidence: .sisyphus/evidence/task-2-roles-created.txt
  ```

  **Commit**: YES (groups with Task 1), Message: `feat: add RBAC role fixtures`

- [ ] 3. Create `netzero/permissions.py`

  **What to do**:
  - Create `netzero/permissions.py` with two functions:
    - `company_query_conditions(user=None) -> str` — returns SQL WHERE clause filtering Company list by tenant_enabled=1 for non-superadmin users. Returns `""` for NetZero Superadmin (no restriction).
    - `company_has_permission(doc, permtype="read", user=None) -> bool` — checks if user can access a specific Company. NetZero Superadmin: always True. Others: checks tenant_enabled+company_status.
  - Use `frappe.get_roles(user)` to check for superadmin role
  - Query condition must use backtick-quoted table name: `` `tabCompany`.`tenant_enabled` = 1 ``

  **Must NOT do**:
  - ❌ Don't import from netzero.services (keep permissions.py self-contained)
  - ❌ Don't use frappe.qb here (return raw SQL string, not a query object)

  **Recommended Agent Profile**:
  - **Category**: `quick`
    - Reason: Two functions with well-defined SQL patterns
  - **Skills**: [`frappe-dev`]
    - `frappe-dev`: Frappe permission hooks pattern

  **Parallelization**:
  - **Can Run In Parallel**: YES
  - **Parallel Group**: Wave 2 (with Task 4)
  - **Blocks**: Task 5
  - **Blocked By**: Task 1 (needs knowledge of company_status field)

  **QA Scenarios**:
  ```
  Scenario: Superadmin sees all companies
    Tool: Bash (bench execute)
    Steps:
      1. bench --site test.localhost execute "from netzero.permissions import company_query_conditions; print(repr(company_query_conditions(user='Administrator')))"
    Expected Result: Prints "" (empty string — no restriction)
    Evidence: .sisyphus/evidence/task-3-superadmin.txt

  Scenario: Non-superadmin sees only tenant-enabled
    Tool: Bash (bench execute)
    Steps:
      1. bench --site test.localhost execute "from netzero.permissions import company_query_conditions; print(repr(company_query_conditions(user='guest@example.com')))"
    Expected Result: Prints a SQL string containing "tenant_enabled"
    Evidence: .sisyphus/evidence/task-3-tenant-filter.txt
  ```

  **Commit**: YES, Message: `feat: add RBAC permission query conditions`, Files: `netzero/permissions.py`

- [ ] 4. Update hooks.py with role fixtures and permission hooks

  **What to do**:
  - Edit `netzero/hooks.py`:
    1. Add Role to existing fixtures list: `{"dt": "Role", "filters": [["name", "in", ["NetZero Superadmin", "Company Admin", "Company User", "Viewer"]]]}`
    2. Add `permission_query_conditions` dict (currently commented out at line ~129):
       ```python
       permission_query_conditions = {
           "Company": "netzero.permissions.company_query_conditions",
       }
       ```
    3. Add `has_permission` dict:
       ```python
       has_permission = {
           "Company": "netzero.permissions.company_has_permission",
       }
       ```

  **Must NOT do**:
  - ❌ Don't change existing fixtures or website_route_rules
  - ❌ Don't add any other doctypes to permission hooks yet

  **Recommended Agent Profile**:
  - **Category**: `quick`
    - Reason: Config changes in a single file
  - **Skills**: `[]` — no domain-specific skill needed

  **Parallelization**:
  - **Can Run In Parallel**: YES
  - **Parallel Group**: Wave 2 (with Task 3)
  - **Blocks**: Task 6
  - **Blocked By**: Task 1, Task 2 (need services + roles to exist)

  **QA Scenarios**:
  ```
  Scenario: hooks.py has all 3 configs
    Tool: Bash (grep)
    Steps:
      1. grep "NetZero Superadmin" netzero/hooks.py — match on fixtures
      2. grep "permission_query_conditions" netzero/hooks.py — match on hook
      3. grep "has_permission" netzero/hooks.py — match on hook
    Expected Result: All 3 grep commands return matches
    Evidence: .sisyphus/evidence/task-4-hooks-verify.txt
  ```

  **Commit**: YES, Message: `feat: wire up RBAC roles and permission hooks`, Files: `netzero/hooks.py`

- [ ] 5. Apply validate_company_access in endpoints.py

  **What to do**:
  - Edit `netzero/api/endpoints.py`:
    1. Add import: `from netzero.services.company_service import validate_company_access`
    2. In `upload_data_file()`: Add `validate_company_access(company, "uploads")` before processing
    3. In `update_company_saas_settings()`: Add `validate_company_access(company, "write")` before save
  - The `upload_data_file` function currently takes an optional `year` param — need to accept `company` param too, or get company from the uploaded data's metadata
  
  **Must NOT do**:
  - ❌ Don't add validation to GET endpoints (read is always allowed in Suspended/Archived)
  - ❌ Don't change the return signatures of existing endpoints

  **Recommended Agent Profile**:
  - **Category**: `quick`
    - Reason: Adding validation calls to existing functions
  - **Skills**: [`frappe-dev`]
    - `frappe-dev`: Frappe whitelisted method patterns

  **Parallelization**:
  - **Can Run In Parallel**: NO
  - **Parallel Group**: Wave 3 (alone)
  - **Blocks**: Task 6
  - **Blocked By**: Task 1, Task 3, Task 4 (need services + permissions)

  **QA Scenarios**:
  ```
  Scenario: Active company can upload
    Tool: Bash (bench execute)
    Steps:
      1. bench --site test.localhost execute "frappe.db.set_value('Company', 'asakta', 'company_status', 'Active'); try: validate_company_access('asakta', 'uploads'); print('ALLOWED'); except: print('BLOCKED')"
    Expected Result: Prints "ALLOWED"
    Evidence: .sisyphus/evidence/task-5-upload-allowed.txt

  Scenario: Draft company cannot upload
    Tool: Bash (bench execute)
    Steps:
      1. bench --site test.localhost execute "frappe.db.set_value('Company', 'asakta', 'company_status', 'Draft'); try: validate_company_access('asakta', 'uploads'); print('ALLOWED'); except: print('BLOCKED')"
    Expected Result: Prints "BLOCKED"
    Evidence: .sisyphus/evidence/task-5-upload-blocked.txt
  ```

  **Commit**: YES, Message: `feat: apply company status validation to endpoints`, Files: `netzero/api/endpoints.py`

- [ ] 6. Bench migrate + verify everything

  **What to do**:
  - Run `bench --site test.localhost migrate` to sync role fixtures
  - Verify roles were created in the database
  - Verify company_service validates correctly
  - Verify permission_query_conditions filters correctly
  - Restore any test data to clean state (set asakta back to Active)

  **Must NOT do**:
  - ❌ Don't skip migrate — roles won't exist in DB without it
  - ❌ Don't leave test companies in non-Active state

  **Recommended Agent Profile**:
  - **Category**: `quick`
    - Reason: Verification commands only
  - **Skills**: `[]`

  **Parallelization**:
  - **Can Run In Parallel**: NO (final wave)
  - **Parallel Group**: Wave 3
  - **Blocks**: Nothing
  - **Blocked By**: All previous tasks

  **QA Scenarios**:
  ```
  Scenario: All 4 roles exist after migrate
    Tool: Bash (bench execute)
    Steps:
      1. bench --site test.localhost execute "r = frappe.get_all('Role', filters={'name': ['in', ['NetZero Superadmin', 'Company Admin', 'Company User', 'Viewer']]}); print(f'Found {len(r)} roles: {[x.name for x in r]}'); assert len(r)==4"
    Expected Result: Prints "Found 4 roles: [...]" with no assertion error
    Evidence: .sisyphus/evidence/task-6-roles.txt

  Scenario: Service imports without errors
    Tool: Bash (bench execute)
    Steps:
      1. bench --site test.localhost execute "from netzero.services.company_service import validate_company_access, get_company_status; print('import ok')"
    Expected Result: Prints "import ok"
    Evidence: .sisyphus/evidence/task-6-import.txt
  ```

  **Commit**: NO (verification only)

## Final Verification Wave

- [ ] F1 — Plan compliance: Verify all 4 roles in DB, service imports, permissions work
- [ ] F2 — Code quality: No circular imports, no ignore_permissions abuse
- [ ] F3 — QA: Active=allow, Draft=block, Suspended=readonly
- [ ] F4 — Scope: Nothing beyond spec

## Commit Strategy

- **1**: `feat: add company status validation service` — `services/*`
- **2**: `feat: add RBAC role fixtures` — `fixtures/role/*`
- **3**: `feat: add RBAC permission functions` — `permissions.py`
- **4**: `feat: wire up RBAC in hooks` — `hooks.py`
- **5**: `feat: apply status validation to endpoints` — `api/endpoints.py`

## Success Criteria

```bash
bench --site test.localhost execute "frappe.get_all('Role', filters={'name': ['in', ['NetZero Superadmin', 'Company Admin', 'Company User', 'Viewer']]})"
bench --site test.localhost execute "from netzero.services.company_service import validate_company_access; print(validate_company_access('asakta', 'read'))"
bench --site test.localhost execute "from netzero.permissions import company_query_conditions; print(company_query_conditions())"

- [ ] F1. Run full consolidation: `bench --site test.localhost migrate --skip-failing` then verify roles/service/permissions import + validate_company_access for all 4 statuses
- [ ] F2. Verify get_company_list API still works for all user roles after permission_query_conditions applied
- [ ] F3. Verify upload API blocks Draft/Suspended/Archived companies but allows Active

---

## Commit Strategy

- **1-2**: `feat: add company status validation service + RBAC role fixtures`
  - Files: `netzero/services/__init__.py`, `netzero/services/company_service.py`, `netzero/fixtures/role/*.json`
- **3**: `feat: add RBAC permission query conditions`
  - Files: `netzero/permissions.py`
- **4**: `feat: wire up RBAC permissions and role fixtures in hooks`
  - Files: `netzero/hooks.py`
- **5**: `feat: apply company status validation to mutation endpoints`
  - Files: `netzero/api/endpoints.py`
- **6**: `chore: bench migrate and verify all features`
  - Amends previous commit, no new files

---

## Success Criteria

### Verification Commands
```bash
# Roles: expect 4
bench --site test.localhost execute "print(len(frappe.get_all('Role', filters={'name':['in',['NetZero Superadmin','Company Admin','Company User','Viewer']]})))"

# Service import: expect OK
bench --site test.localhost execute "from netzero.services.company_service import validate_company_access; print('OK')"

# Active company write: expect True
bench --site test.localhost execute "from netzero.services.company_service import validate_company_access; print(validate_company_access('asakta','write'))"

# Draft company write: expect PermissionError
bench --site test.localhost execute "frappe.db.set_value('Company','asakta','company_status','Draft');from netzero.services.company_service import validate_company_access;validate_company_access('asakta','write')"

# Reset
bench --site test.localhost execute "frappe.db.set_value('Company','asakta','company_status','Active')"
```

### Final Checklist
- [ ] All 4 roles created in database
- [ ] validate_company_access blocks Draft/Suspended/Archived for write/uploads
- [ ] validate_company_access allows read for Suspended/Archived
- [ ] validate_company_access allows all for Active
- [ ] permission_query_conditions filters by tenant_enabled
- [ ] Account page still loads with company list
- [ ] bench migrate runs without errors

### Verification Commands
```bash
# Verify roles
bench --site test.localhost execute "frappe.get_all('Role', filters={'name': ['in', ['NetZero Superadmin', 'Company Admin', 'Company User', 'Viewer']]})"

# Verify service
bench --site test.localhost execute "from netzero.services.company_service import validate_company_access; print(validate_company_access('asakta', 'read'))"

# Verify permissions
bench --site test.localhost execute "from netzero.permissions import company_query_conditions; print(company_query_conditions())"
```

### Final Checklist
- [ ] All 4 roles exist in DB
- [ ] company_service.validate_company_access() works for all 4 statuses
- [ ] Endpoints call validate_company_access before mutations
- [ ] permission_query_conditions filters by tenant_enabled
- [ ] No circular imports
- [ ] bench migrate completes without errors
