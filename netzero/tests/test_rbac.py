import frappe


class TestNetZeroRoles:
    """Verify RBAC role definitions and permissions."""

    def test_all_roles_exist(self):
        """4 custom roles should exist in system."""
        roles = frappe.db.get_list("Role", pluck="name")
        for role_name in ["NetZero Superadmin", "Company Admin", "Company User", "Viewer"]:
            assert role_name in roles, f"Role {role_name} not found"

    def test_role_properties(self):
        """Each role should have correct desk_access and home_page."""
        for role_name, expected in {
            "NetZero Superadmin": {"desk_access": 1, "home_page": "/dashboard"},
            "Company Admin": {"desk_access": 1, "home_page": "/dashboard"},
            "Company User": {"desk_access": 1, "home_page": "/dashboard"},
            "Viewer": {"desk_access": 1, "home_page": "/dashboard"},
        }.items():
            role = frappe.get_doc("Role", role_name)
            for field, value in expected.items():
                assert role.get(field) == value, (
                    f"{role_name}.{field} expected {value} got {role.get(field)}"
                )

    def test_data_upload_permissions(self):
        """Verify Data Upload doctype permissions for each role."""
        meta = frappe.get_meta("Data Upload")
        perms = {}
        for p in meta.permissions:
            perms[(p.role, "read")] = p.read
            perms[(p.role, "write")] = p.write
            perms[(p.role, "create")] = p.create
            perms[(p.role, "delete")] = p.delete

        # Superadmin: full access
        assert perms.get(("NetZero Superadmin", "read")) == 1
        assert perms.get(("NetZero Superadmin", "write")) == 1
        assert perms.get(("NetZero Superadmin", "create")) == 1
        assert perms.get(("NetZero Superadmin", "delete")) == 1

        # Company Admin: R/W/C, no delete
        assert perms.get(("Company Admin", "read")) == 1
        assert perms.get(("Company Admin", "write")) == 1
        assert perms.get(("Company Admin", "create")) == 1
        assert perms.get(("Company Admin", "delete")) in (0, None)

        # Viewer: read only
        assert perms.get(("Viewer", "read")) == 1
        assert perms.get(("Viewer", "write")) in (0, None)
        assert perms.get(("Viewer", "create")) in (0, None)
        assert perms.get(("Viewer", "delete")) in (0, None)

    def test_emission_factor_permissions(self):
        """Verify Emission Factor permissions (global read, admin write)."""
        meta = frappe.get_meta("Emission Factor")

        # Company User: read only
        cu_perm = [p for p in meta.permissions if p.role == "Company User"]
        assert len(cu_perm) > 0
        assert cu_perm[0].read == 1
        assert cu_perm[0].write == 0

        # NetZero Superadmin: full access
        sa_perm = [p for p in meta.permissions if p.role == "NetZero Superadmin"]
        assert len(sa_perm) > 0
        assert sa_perm[0].read == 1
        assert sa_perm[0].write == 1
        assert sa_perm[0].delete == 1

    def test_category_mapping_permissions(self):
        """Verify Category Mapping permissions (global read, superadmin write)."""
        meta = frappe.get_meta("Category Mapping")
        sa_perm = [p for p in meta.permissions if p.role == "NetZero Superadmin"]
        assert len(sa_perm) > 0
        assert sa_perm[0].read == 1
        assert sa_perm[0].write == 1

    def test_system_manager_preserved(self):
        """Verify System Manager role still has full access on all doctypes."""
        for dt in ["Data Upload", "Emission Factor", "Category Mapping"]:
            meta = frappe.get_meta(dt)
            sm_perm = [p for p in meta.permissions if p.role == "System Manager"]
            assert len(sm_perm) > 0, f"System Manager not found in {dt}"
            assert sm_perm[0].read == 1
            assert sm_perm[0].write == 1
            assert sm_perm[0].delete == 1

    def test_fixtures_in_hooks(self):
        """Verify hooks.py has fixtures section for these roles."""
        fixtures = frappe.get_hooks("fixtures", {})
        assert len(fixtures) > 0, "No fixtures configured in hooks.py"
        # Check our role fixtures exist
        role_fixture = [
            f for f in fixtures
            if isinstance(f, dict) and f.get("dt") == "Role"
        ]
        assert len(role_fixture) > 0, "No Role fixtures found"
