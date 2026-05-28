import frappe
from frappe import _
from frappe.utils import today
from netzero.services.override_service import OverrideService


@frappe.whitelist()
def list_company_overrides(
    company: str = "",
    year: str | None = None,
    factor_id: str | None = None,
    scope: str | None = None,
    status: str | None = None,
    limit: int = 50,
    offset: int = 0,
):
    if not company:
        frappe.throw(_("Company is required"))

    base_filters = {"company": company}
    if status:
        base_filters["status"] = status

    overrides = frappe.get_all(
        OverrideService.DOCTYPE,
        filters=base_filters,
        fields=[
            "name",
            "company",
            "factor_id",
            "override_conversion_factor",
            "override_reason",
            "status",
            "effective_from",
            "effective_to",
            "approved_by",
            "created_by",
            "creation",
            "modified",
        ],
        order_by="modified desc",
        limit_start=offset,
        limit_page_length=limit,
    )

    total_count = frappe.db.count(OverrideService.DOCTYPE, filters=base_filters)

    rows = []
    for o in overrides:
        factor_filter = {"factor_id": o.factor_id}
        if year:
            factor_filter["year"] = year
        factor = frappe.db.get_value(
            "Emission Factor",
            factor_filter,
            ["column_text", "scope", "level_1", "level_2", "conversion_factor", "ghg_unit"],
            as_dict=True,
        )

        gov_value = factor.conversion_factor if factor else None
        gov_unit = factor.ghg_unit if factor else None

        diff_pct = None
        if gov_value and gov_value != 0:
            diff_pct = round(
                ((o.override_conversion_factor - gov_value) / gov_value) * 100, 1
            )

        rows.append({
            "name": o.name,
            "factor_id": o.factor_id,
            "factor_description": factor.column_text if factor else o.factor_id,
            "scope": factor.scope if factor else None,
            "level_1": factor.level_1 if factor else None,
            "level_2": factor.level_2 if factor else None,
            "gov_value": gov_value,
            "gov_unit": gov_unit,
            "company_value": o.override_conversion_factor,
            "difference_pct": diff_pct,
            "status": o.status,
            "override_reason": o.override_reason,
            "modified_by": o.created_by,
            "modified": str(o.modified),
            "created_by": o.created_by,
            "creation": str(o.creation),
            "effective_from": str(o.effective_from) if o.effective_from else None,
            "effective_to": str(o.effective_to) if o.effective_to else None,
            "approved_by": o.approved_by,
        })

    if factor_id:
        rows = [r for r in rows if factor_id.lower() in r["factor_id"].lower()]
    if scope and scope != "all":
        rows = [r for r in rows if r["scope"] == scope]

    available_years = _get_available_years()
    available_scopes = _get_available_scopes()

    return {
        "overrides": rows,
        "total_count": total_count,
        "available_years": available_years,
        "available_scopes": available_scopes,
    }


@frappe.whitelist(methods=["POST"])
def create_override(
    company: str,
    factor_id: str,
    override_conversion_factor: float,
    override_reason: str | None = None,
    effective_from: str | None = None,
    effective_to: str | None = None,
    approved_by: str | None = None,
):
    data = {
        "company": company,
        "factor_id": factor_id,
        "override_conversion_factor": float(override_conversion_factor),
        "override_reason": override_reason,
        "effective_from": effective_from,
        "effective_to": effective_to,
        "approved_by": approved_by,
    }
    override = OverrideService.create_override(data)
    return {"status": "success", "override": override}


@frappe.whitelist(methods=["POST"])
def disable_override(name: str):
    if not name:
        frappe.throw(_("Override name is required"))
    override = OverrideService.disable_override(name)
    return {"status": "success", "override": override}


@frappe.whitelist(methods=["POST"])
def re_enable_override(name: str):
    if not name:
        frappe.throw(_("Override name is required"))
    override = OverrideService.re_enable_override(name)
    return {"status": "success", "override": override}


@frappe.whitelist()
def get_override_stats(company: str):
    if not company:
        frappe.throw(_("Company is required"))

    stats = OverrideService.get_override_stats(company)

    scope_dist = frappe.db.sql("""
        SELECT ef.scope, COUNT(*) as cnt
        FROM `tabCompany Emission Factor Override` o
        JOIN `tabEmission Factor` ef ON ef.factor_id = o.factor_id
        WHERE o.company = %s
        GROUP BY ef.scope
    """, (company,), as_dict=True)

    scope_counts = {"Scope 1": 0, "Scope 2": 0, "Scope 3": 0}
    for row in scope_dist:
        scope_counts[row["scope"]] = row["cnt"]

    last_mod = frappe.db.get_value(
        OverrideService.DOCTYPE,
        {"company": company},
        "modified",
        order_by="modified desc",
    )

    return {
        "total": stats.get("total", 0),
        "active": stats.get("Active", 0),
        "disabled": stats.get("Disabled", 0),
        "last_modified": str(last_mod) if last_mod else None,
        "scope_1_count": scope_counts.get("Scope 1", 0),
        "scope_2_count": scope_counts.get("Scope 2", 0),
        "scope_3_count": scope_counts.get("Scope 3", 0),
    }


@frappe.whitelist()
def get_current_company():
    company = frappe.defaults.get_user_default("company")
    if not company:
        company = frappe.db.get_value(
            "User Permission",
            {"user": frappe.session.user, "allow": "Company"},
            "for_value",
        )
    return {"company": company or ""}


def _get_available_years():
    rows = frappe.db.sql(
        "SELECT DISTINCT year FROM `tabEmission Factor` ORDER BY year",
        as_dict=True,
    )
    return [r["year"] for r in rows]


def _get_available_scopes():
    return ["Scope 1", "Scope 2", "Scope 3", "Outside of Scopes"]
