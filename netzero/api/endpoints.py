import frappe
import os
from frappe import _
from netzero.api import data_processing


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


@frappe.whitelist(allow_guest=True)
def get_template_info() -> dict:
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


# =============================================================================
# Superadmin Impersonation Flow
# =============================================================================


@frappe.whitelist(methods=["POST"])
def start_impersonation(target_user: str, company: str | None = None) -> dict:
    """Start impersonating a user. Superadmin only.

    Uses native Frappe ``frappe.set_user()`` — no custom session manipulation.
    Creates ``ImpersonationLog`` audit entry for compliance.
    """
    from netzero.services.impersonation_service import ImpersonationService

    # Verify caller is Superadmin
    if "NetZero Superadmin" not in frappe.get_roles():
        frappe.throw(
            _("Only Superadmin can impersonate users"), frappe.PermissionError
        )

    return ImpersonationService.start_impersonation(target_user, company)


@frappe.whitelist(methods=["POST"])
def end_impersonation() -> dict:
    """End current impersonation and restore the original user."""
    from netzero.services.impersonation_service import ImpersonationService

    return ImpersonationService.end_impersonation()


@frappe.whitelist(methods=["GET"])
def get_impersonation_status() -> dict:
    """Check whether the current session is an impersonation.

    Returns impersonation metadata for the frontend banner (actor name,
    target name) when active, or ``{"is_impersonating": False}``.
    """
    from netzero.services.impersonation_service import ImpersonationService

    active = ImpersonationService.get_active_impersonation()
    if active:
        return {
            "is_impersonating": True,
            "actor": active["actor"],
            "target_user": active["target_user"],
            "actor_name": frappe.db.get_value(
                "User", active["actor"], "full_name"
            )
            or active["actor"],
            "target_name": frappe.db.get_value(
                "User", active["target_user"], "full_name"
            )
            or active["target_user"],
        }
    return {"is_impersonating": False}


@frappe.whitelist(methods=["GET"])
def get_impersonation_history(limit: int = 50) -> list:
    """Return impersonation audit log, most recent first. Superadmin only.

    Permission check is delegated to the caller — the service method
    returns data for all users (gate here in the API layer).
    """
    from netzero.services.impersonation_service import ImpersonationService

    if "NetZero Superadmin" not in frappe.get_roles():
        frappe.throw(
            _("Only Superadmin can view impersonation history"),
            frappe.PermissionError,
        )

    return ImpersonationService.get_history()


# =============================================================================
# Company Operations
# =============================================================================


@frappe.whitelist(methods=["GET"])
def get_company_list() -> list:
    """Return companies visible to the current user."""
    from netzero.services.tenant_service import TenantService

    return TenantService.get_user_companies()


@frappe.whitelist(methods=["GET"])
def get_company_detail(company: str) -> dict:
    """Return full detail for a single company."""
    from netzero.services.company_service import CompanyService

    return CompanyService.get_company_detail(company)


@frappe.whitelist(methods=["POST"])
def activate_company(company: str) -> dict:
    """Transition a company from **Draft** → **Active**."""
    from netzero.services.company_service import CompanyService

    return CompanyService.activate_company(company)


@frappe.whitelist(methods=["POST"])
def suspend_company(company: str) -> dict:
    """Transition a company from **Active** → **Suspended**."""
    from netzero.services.company_service import CompanyService

    return CompanyService.suspend_company(company)


@frappe.whitelist(methods=["GET"])
def get_netzero_settings() -> dict:
    """Get NetZero settings. Available to all authenticated users."""
    settings = frappe.get_single("Netzero Settings")
    return settings.as_dict()


@frappe.whitelist(methods=["POST"])
def update_netzero_settings() -> dict:
    """Update NetZero settings. Superadmin only."""
    if "NetZero Superadmin" not in frappe.get_roles():
        frappe.throw("Only Superadmin can update settings", frappe.PermissionError)

    data = frappe.local.form_dict
    settings = frappe.get_single("Netzero Settings")
    for key, value in data.items():
        if hasattr(settings, key):
            settings.set(key, value)
    settings.save(ignore_permissions=True)
    return settings.as_dict()
