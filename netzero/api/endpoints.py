import frappe
import os
from frappe import _
from netzero.api import data_processing
from netzero.services.company_service import validate_company_access

CUSTOM_ROLES = ["NetZero Superadmin", "Company Admin", "Company User", "Viewer"]


@frappe.whitelist(allow_guest=True)
def download_template() -> None:
    """Download the carbon data Excel template for multi-sheet mass upload."""
    file_path = frappe.get_app_path("netzero", "public", "files", "carbon_data_template.xlsx")

    if not os.path.exists(file_path):
        frappe.throw("Template file not found. Please contact the administrator.")

    with open(file_path, "rb") as f:
        content = f.read()

    frappe.response["filename"] = "carbon_data_template.xlsx"
    frappe.response["filecontent"] = content
    frappe.response["type"] = "download"
    frappe.response["content_type"] = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


@frappe.whitelist(allow_guest=True)
def get_socketio_sid() -> dict:
    """Return the current session's ID for Socket.IO authentication.

    The session ID is stored in the HttpOnly ``sid`` cookie, which
    JavaScript cannot read directly.  This endpoint exposes it so the
    frontend can pass it to the Socket.IO server on port 9000 for
    user-based realtime events.
    """
    return {"sid": frappe.session.sid, "user": frappe.session.user}
    """Return metadata about the available template."""
    file_path = frappe.get_app_path("netzero", "public", "files", "carbon_data_template.xlsx")
    if os.path.exists(file_path):
        return {
            "available": True,
            "filename": "carbon_data_template.xlsx",
            "size": os.path.getsize(file_path),
        }
    return {"available": False}


@frappe.whitelist(methods=["POST"])
def upload_data_file(
    year: str | None = None,
    company: str | None = None,
) -> dict:
    """Upload a carbon data Excel file, create a Data Upload record, and queue background processing.

    Expects JSON with:
    - ``file_url``: URL of the file previously uploaded via Frappe's upload_file API
    - ``file_name``: Original filename for display
    - ``title``: Title for the Data Upload record (defaults to filename)
    - ``company``, ``reporting_period``, ``country``, ``site_name`` (optional)
    - ``year``: Reporting year for emission factor matching (optional)

    Returns immediately with ``status: "queued"`` — actual processing happens
    asynchronously in an RQ worker via ``process_upload_background``.
    """
    if company:
        validate_company_access(company, "uploads")
    file_url = frappe.form_dict.get("file_url")
    file_name = frappe.form_dict.get("file_name")
    if not file_url:
        frappe.throw(_("No file uploaded"))

    title = frappe.form_dict.get("title") or file_name or "Data Upload"

    if not frappe.db.exists("File", {"file_url": file_url}):
        frappe.throw(_("Uploaded file record not found. Please re-upload."))

    upload_doc = frappe.get_doc(
        {
            "doctype": "Data Upload",
            "title": title,
            "company": frappe.form_dict.get("company"),
            "reporting_period": frappe.form_dict.get("reporting_period") or year,
            "country": frappe.form_dict.get("country"),
            "site_name": frappe.form_dict.get("site_name"),
            "file_owner": frappe.session.user,
            "status": "Queued",
            "uploaded_file": file_url,
        }
    )
    upload_doc.insert(ignore_permissions=True)
    frappe.db.commit()

    # Enqueue background processing — the endpoint returns immediately
    job = frappe.enqueue(
        "netzero.api.tasks.process_upload_background",
        file_url=file_url,
        data_upload_name=upload_doc.name,
        queue="default",
        timeout=900,
        enqueue_after_commit=True,
    )

    return {
        "status": "queued",
        "data_upload": upload_doc.name,
        "job_id": getattr(job, "id", None),
        "message": "File accepted. Processing started in background...",
    }


@frappe.whitelist()
def get_upload_list() -> list:
    """Return list of Data Upload records ordered by creation date (limit 50)."""
    uploads = frappe.get_all(
        "Data Upload",
        fields=[
            "name",
            "title",
            "status",
            "company",
            "reporting_period",
            "total_records",
            "total_co2e",
            "file_owner",
            "creation",
        ],
        order_by="creation desc",
        limit=50,
    )
    return uploads


@frappe.whitelist()
def get_upload_detail(name: str) -> dict:
    """Return a single Data Upload record with its emission data entries."""
    if not name:
        frappe.throw(_("Parameter 'name' is required"))

    if not frappe.db.exists("Data Upload", name):
        frappe.throw(_("Data Upload {0} not found").format(name))

    upload = frappe.get_doc("Data Upload", name)

    entries = frappe.db.get_all(
        "Emission Data Entry",
        filters={"parent": name, "parenttype": "Data Upload"},
        fields=["*"],
        order_by="idx asc",
    )

    result = upload.as_dict()
    result["entries"] = entries
    return result


@frappe.whitelist()
def get_data_quality() -> dict:
    """Return data quality metrics as scope matching percentages."""
    data = frappe.db.sql(
        """
        SELECT scope, COUNT(*) as total,
               SUM(CASE WHEN is_matched = 1 THEN 1 ELSE 0 END) as matched
        FROM `tabEmission Data Entry`
        GROUP BY scope
        """,
        as_dict=True,
    )

    result: dict[str, float] = {}
    for row in data:
        scope_key = row.scope.lower().replace(" ", "_") + "_pct"
        if row.total > 0:
            result[scope_key] = round(row.matched / row.total * 100, 1)
        else:
            result[scope_key] = 0.0

    # Ensure all three scopes are always present
    for scope_name in ("scope_1_pct", "scope_2_pct", "scope_3_pct"):
        result.setdefault(scope_name, 0.0)

    return result

@frappe.whitelist(methods=["GET"])
def get_company_list() -> dict:
    """List all companies visible to the current user.

    Returns tenant-enabled companies plus any parent companies needed
    to build the full hierarchy tree.
    """
    fields = [
        "name",
        "company_name",
        "parent_company",
        "is_group",
        "tenant_enabled",
        "company_status",
        "default_factor_dataset",
        "default_reporting_year",
        "override_enabled",
        "allow_impersonation",
    ]

    tenants = frappe.get_list(
        "Company",
        fields=fields,
        filters={"tenant_enabled": 1},
        order_by="company_name asc",
    )

    # Collect all parent companies needed for the hierarchy
    seen = set()
    parents_to_fetch: set[str] = set()
    for t in tenants:
        seen.add(t.name)
        if t.parent_company:
            parents_to_fetch.add(t.parent_company)

    # Fetch missing parents (not already in tenants)
    missing = [p for p in parents_to_fetch if p not in seen]
    if missing:
        parents = frappe.get_list(
            "Company",
            fields=fields,
            filters={"name": ["in", missing]},
        )
        tenants.extend(parents)
        seen.update(p.name for p in parents)

        # Second level: fetch parents of parents (grandparents)
        grandparent_ids = {p.parent_company for p in parents if p.parent_company and p.parent_company not in seen}
        if grandparent_ids:
            grandparents = frappe.get_list(
                "Company",
                fields=fields,
                filters={"name": ["in", list(grandparent_ids)]},
            )
            tenants.extend(grandparents)

    return {"companies": tenants}


@frappe.whitelist(methods=["GET"])
def get_company_detail(company: str) -> dict:
    """Get full detail for a single company."""
    doc = frappe.get_doc("Company", company)
    return {
        "name": doc.name,
        "company_name": doc.company_name,
        "parent_company": doc.parent_company,
        "is_group": doc.is_group,
        "tenant_enabled": doc.tenant_enabled,
        "company_status": doc.company_status,
        "default_factor_dataset": doc.default_factor_dataset,
        "default_reporting_year": doc.default_reporting_year,
        "override_enabled": doc.override_enabled,
        "allow_impersonation": doc.allow_impersonation,
        "company_logo": doc.company_logo,
        "date_of_incorporation": doc.date_of_incorporation,
        "phone_no": doc.phone_no,
        "email": doc.email,
        "website": doc.website,
    }


@frappe.whitelist(methods=["GET"])
def get_company_users(company: str) -> dict:
    """List users belonging to a company. Returns users with the Company User role for this company."""
    users = frappe.get_all(
        "User",
        filters=[
            ["Has Role", "role", "=", "Company User"],
        ],
        fields=["name", "full_name", "email", "user_image", "enabled"],
        order_by="full_name asc",
    )
    return {"users": users}
    
    return {"users": users}


@frappe.whitelist(methods=["POST"])
def update_company_saas_settings(
    company: str,
    tenant_enabled: int = 0,
    company_status: str = "Active",
    default_factor_dataset: str | None = None,
    default_reporting_year: str | None = None,
    override_enabled: int = 0,
    allow_impersonation: int = 0,
) -> dict:
    """Update SaaS settings for a Company."""
    validate_company_access(company, "write")
    doc = frappe.get_doc("Company", company)
    
    doc.tenant_enabled = tenant_enabled
    doc.company_status = company_status
    doc.default_factor_dataset = default_factor_dataset
    doc.default_reporting_year = default_reporting_year
    doc.override_enabled = override_enabled
    doc.allow_impersonation = allow_impersonation
    
    doc.save(ignore_permissions=True)
    frappe.db.commit()
    
    return {"success": True, "company": company}


@frappe.whitelist(methods=["GET"])
def get_permissions_users() -> dict:
    """List all users with their roles and company permissions."""
    users_list = frappe.get_list(
        "User",
        fields=["name", "full_name", "email", "enabled", "user_image"],
        order_by="name asc",
    )
    
    result = []
    for u in users_list:
        all_roles = frappe.get_roles(u.name)
        # Get ALL company permissions for this user
        company_perms = frappe.get_all(
            "User Permission",
            filters={"user": u.name, "allow": "Company"},
            fields=["for_value"]
        )
        companies = [p.for_value for p in company_perms]
        role = next((r for r in all_roles if r in CUSTOM_ROLES), "Viewer")
        result.append({
            "name": u.name,
            "full_name": u.full_name,
            "email": u.email or u.name,
            "enabled": u.enabled,
            "user_image": u.user_image,
            "role": role,
            "companies": companies,
        })
    
    return {"users": result, "total": len(result)}


@frappe.whitelist(methods=["GET"])
def get_permissions_detail(user: str) -> dict:
    """Get detail for a single user including permissions."""
    user_doc = frappe.get_doc("User", user)
    all_roles = [r.role for r in user_doc.roles]
    role = next((r for r in all_roles if r in CUSTOM_ROLES), "Viewer")
    
    # Get ALL company permissions for this user
    company_perms = frappe.get_all(
        "User Permission",
        filters={"user": user, "allow": "Company"},
        fields=["for_value"]
    )
    companies = [p.for_value for p in company_perms]
    
    return {
        "name": user_doc.name,
        "full_name": user_doc.full_name,
        "email": user_doc.email,
        "enabled": user_doc.enabled,
        "user_image": user_doc.user_image,
        "role": role,
        "companies": companies,
    }


def _get_all_descendants(company_name):
    """Recursively get a company and all its descendant companies."""
    result = {company_name}
    children = frappe.get_all("Company", filters={"parent_company": company_name}, pluck="name")
    for child in children:
        result.update(_get_all_descendants(child))
    return list(result)


@frappe.whitelist(methods=["POST"])
def create_user_with_permissions(
    email: str,
    full_name: str,
    role: str,
    companies: str = "",
) -> dict:
    """Create a new user, assign role, and create User Permissions."""
    if frappe.db.exists("User", email):
        frappe.throw("User {0} already exists".format(email))
    
    valid_roles = ["NetZero Superadmin", "Company Admin", "Company User", "Viewer"]
    if role not in valid_roles:
        frappe.throw("Invalid role. Must be one of: {0}".format(", ".join(valid_roles)))
    
    doc = frappe.get_doc({
        "doctype": "User",
        "email": email,
        "full_name": full_name,
        "first_name": full_name.split(" ")[0] if " " in full_name else full_name,
        "send_welcome_email": 0,
        "enabled": 1,
        "roles": [{"role": role}],
    })
    doc.insert(ignore_permissions=True)
    frappe.db.commit()  # Commit user creation before adding permissions
    
    # Create User Permissions with parent-child expansion
    if companies and role != "NetZero Superadmin":
        company_list = [c.strip() for c in companies.split(",") if c.strip()]
        all_companies = set()
        for c in company_list:
            if frappe.db.exists("Company", c):
                all_companies.update(_get_all_descendants(c))
        for c in all_companies:
            perm = frappe.get_doc({
                "doctype": "User Permission",
                "user": email,
                "allow": "Company",
                "for_value": c,
                "apply_to_all_doctypes": 1,
            })
            perm.insert(ignore_permissions=True)
    
    frappe.db.commit()
    return {"success": True, "user": email}


@frappe.whitelist(methods=["POST"])
def update_user_role(
    user: str,
    role: str,
    companies: str = "",
) -> dict:
    """Update a user's role and company permissions."""
    valid_roles = ["NetZero Superadmin", "Company Admin", "Company User", "Viewer"]
    if role not in valid_roles:
        frappe.throw("Invalid role. Must be one of: {0}".format(", ".join(valid_roles)))
    
    user_doc = frappe.get_doc("User", user)
    for r in list(user_doc.roles):
        if r.role in valid_roles:
            user_doc.remove(r)
    user_doc.append("roles", {"role": role})
    user_doc.save(ignore_permissions=True)
    
    existing_perms = frappe.get_all("User Permission", filters={"user": user, "allow": "Company"}, pluck="name")
    for p_name in existing_perms:
        frappe.delete_doc("User Permission", p_name, ignore_permissions=True)
    frappe.db.commit()  # Commit deletions before new inserts
    
    # Create new permissions with parent-child expansion
    if companies and role != "NetZero Superadmin":
        company_list = [c.strip() for c in companies.split(",") if c.strip()]
        all_companies = set()
        for c in company_list:
            if frappe.db.exists("Company", c):
                all_companies.update(_get_all_descendants(c))
        for c in sorted(all_companies):
            perm = frappe.get_doc({
                "doctype": "User Permission",
                "user": user,
                "allow": "Company",
                "for_value": c,
                "apply_to_all_doctypes": 1,
            })
            perm.insert(ignore_permissions=True)
    
    frappe.db.commit()
    return {"success": True, "user": user, "role": role, "companies": companies}


@frappe.whitelist(methods=["POST"])
def remove_user(user: str) -> dict:
    """Disable a user and clean up permissions."""
    perms = frappe.get_all("User Permission", filters={"user": user})
    for p in perms:
        frappe.delete_doc("User Permission", p.name, ignore_permissions=True)
    
    frappe.db.set_value("User", user, "enabled", 0)
    frappe.db.commit()
    
    return {"success": True, "user": user, "status": "disabled"}


@frappe.whitelist(methods=["GET"])
def get_user_permissions_list() -> dict:
    """List all User Permission records for Company doctype."""
    perms = frappe.get_list(
        "User Permission",
        fields=["name", "user", "allow", "for_value", "creation"],
        filters={"allow": "Company"},
        order_by="creation desc",
    )
    return {"permissions": perms, "total": len(perms)}
