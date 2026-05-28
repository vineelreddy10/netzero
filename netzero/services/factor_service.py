from __future__ import annotations

import frappe
from frappe import _
from frappe.utils import now_datetime


class FactorService:
    FACTOR_FIELDS = [
        "name",
        "factor_id",
        "year",
        "scope",
        "level_1",
        "level_2",
        "level_3",
        "level_4",
        "column_text",
        "uom",
        "ghg_unit",
        "conversion_factor",
        "dataset",
        "active",
        "factor_source",
        "imported_at",
        "imported_by",
        "checksum",
        "effective_from",
        "effective_to",
    ]

    @staticmethod
    def _build_filters(
        dataset: str | None = None,
        year: str | None = None,
        scope: str | None = None,
        level_1: str | None = None,
        factor_id: str | None = None,
        active: bool | None = None,
    ) -> dict:
        filters: dict = {}
        if dataset:
            filters["dataset"] = dataset
        if year:
            filters["year"] = year
        if scope:
            filters["scope"] = scope
        if level_1:
            filters["level_1"] = level_1
        if factor_id:
            filters["factor_id"] = factor_id
        if active is not None:
            filters["active"] = 1 if active else 0
        return filters

    @classmethod
    def list_factors(
        cls,
        dataset: str | None = None,
        year: str | None = None,
        scope: str | None = None,
        level_1: str | None = None,
        factor_id: str | None = None,
        active: bool | None = None,
        limit: int = 20,
        offset: int = 0,
    ) -> dict:
        """List emission factors with optional filtering and pagination.

        Args:
            dataset: Filter by dataset name.
            year: Filter by year (e.g. ``"2025"``).
            scope: Filter by scope (e.g. ``"Scope 1"``).
            level_1: Filter by level_1 category.
            factor_id: Filter by specific factor ID.
            active: Filter by active status.
            limit: Max records to return (default 20).
            offset: Number of records to skip (default 0).

        Returns:
            Dict with ``factors``, ``total_count``, ``offset``, ``limit``,
            and ``available_years``.
        """
        filters = cls._build_filters(
            dataset=dataset,
            year=year,
            scope=scope,
            level_1=level_1,
            factor_id=factor_id,
            active=active,
        )

        total_count = frappe.db.count("Emission Factor", filters=filters)

        factors = frappe.db.get_list(
            "Emission Factor",
            filters=filters,
            fields=cls.FACTOR_FIELDS,
            limit_start=offset,
            limit_page_length=limit,
            order_by="year desc, factor_id asc",
        )

        available_years = frappe.db.sql(
            "SELECT DISTINCT year FROM `tabEmission Factor` ORDER BY year"
        )

        return {
            "factors": factors,
            "total_count": total_count,
            "offset": offset,
            "limit": limit,
            "available_years": [y[0] for y in available_years],
        }

    @staticmethod
    def get_factor(
        factor_id: str,
        year: str,
        dataset: str | None = None,
    ) -> dict | None:
        """Get a single emission factor by its composite key.

        Args:
            factor_id: The factor identifier.
            year: The year.
            dataset: Optional dataset filter (for disambiguation).

        Returns:
            Factor dict or ``None`` if not found.
        """
        filters: dict = {"factor_id": factor_id, "year": year}
        if dataset:
            filters["dataset"] = dataset

        doc = frappe.db.get_value(
            "Emission Factor",
            filters,
            fieldname=FactorService.FACTOR_FIELDS,
            as_dict=True,
        )
        return doc

    @staticmethod
    def get_active_datasets() -> list[dict]:
        """Return a summary of all datasets present in the system.

        Each row includes dataset name, year, factor count, active count,
        and the last import timestamp.

        Returns:
            List of dicts sorted by year descending, dataset ascending.
        """
        rows = frappe.db.sql(
            """
            SELECT
                dataset,
                year,
                COUNT(*)                                           AS factor_count,
                SUM(CASE WHEN COALESCE(active, 0) = 1 THEN 1 ELSE 0 END) AS active_count,
                MAX(imported_at)                                   AS last_imported
            FROM `tabEmission Factor`
            WHERE dataset IS NOT NULL AND dataset != ''
            GROUP BY dataset, year
            ORDER BY year DESC, dataset ASC
            """,
            as_dict=True,
        )

        for row in rows:
            row["factor_count"] = int(row["factor_count"])
            row["active_count"] = int(row["active_count"])
            row["last_imported"] = (
                str(row["last_imported"]) if row["last_imported"] else None
            )

        return rows

    @staticmethod
    def activate_dataset(dataset: str, year: str) -> dict:
        """Activate a specific dataset for a given year.

        This **deactivates all factors** for the year first, then activates
        only the factors belonging to the target dataset.

        Args:
            dataset: Dataset name to activate.
            year: Target year.

        Returns:
            Dict with ``status``, ``dataset``, ``year``, ``active_count``.
        """
        if not dataset or not year:
            frappe.throw(
                _("Both dataset and year are required to activate a dataset"),
                frappe.MandatoryError,
            )

        frappe.db.sql(
            "UPDATE `tabEmission Factor` SET active = 0 WHERE year = %s",
            (year,),
        )

        frappe.db.sql(
            "UPDATE `tabEmission Factor` SET active = 1 WHERE year = %s AND dataset = %s",
            (year, dataset),
        )

        frappe.db.commit()

        active_count = frappe.db.count(
            "Emission Factor",
            filters={"year": year, "dataset": dataset, "active": 1},
        )

        return {
            "status": "success",
            "dataset": dataset,
            "year": year,
            "active_count": active_count,
        }

    @staticmethod
    def import_factors(
        file_path: str,
        dataset: str,
        default_year: str | None = None,
        replace_year: bool = False,
    ) -> dict:
        """Import emission factors from a GHG conversion factors Excel file.

        Parses the Excel file, assigns the given ``dataset`` to every
        factor, and upserts into the database.

        Args:
            file_path: Path to the Excel file on disk.
            dataset: Dataset name to assign (e.g. ``"UK Government 2025"``).
            default_year: Override auto-detected year.
            replace_year: If True, delete all existing factors for the
                detected year **for this dataset** before inserting.

        Returns:
            Dict with ``status``, ``total``, ``created``, ``updated``,
            ``errors``, and ``dataset``.
        """
        from netzero.api.emission_factors import parse_emission_factors_xlsx

        factors, parse_errors = parse_emission_factors_xlsx(
            file_path, default_year=default_year
        )

        if not factors:
            return {
                "status": "error",
                "total": 0,
                "created": 0,
                "updated": 0,
                "errors": parse_errors or ["No factors parsed from file"],
                "dataset": dataset,
            }

        detected_year = factors[0]["year"]

        if replace_year:
            frappe.db.sql(
                "DELETE FROM `tabEmission Factor` WHERE year = %s AND dataset = %s",
                (detected_year, dataset),
            )
            frappe.db.commit()

        created = 0
        updated = 0
        upsert_errors: list[str] = []
        now = now_datetime()

        for factor_data in factors:
            factor_id = factor_data["factor_id"]
            year_val = factor_data["year"]
            name = f"{factor_id}_{year_val}"

            factor_data["dataset"] = dataset
            factor_data["imported_at"] = now
            factor_data["imported_by"] = frappe.session.user

            try:
                existing = frappe.db.exists("Emission Factor", name)
                if existing:
                    doc = frappe.get_doc("Emission Factor", name)
                    doc.update(factor_data)
                    doc.save(ignore_permissions=True)
                    updated += 1
                elif frappe.db.exists(
                    "Emission Factor",
                    {"factor_id": factor_id, "year": year_val},
                ):
                    existing_name = frappe.db.get_value(
                        "Emission Factor",
                        {"factor_id": factor_id, "year": year_val},
                        "name",
                    )
                    doc = frappe.get_doc("Emission Factor", existing_name)
                    doc.update(factor_data)
                    doc.save(ignore_permissions=True)
                    updated += 1
                else:
                    doc = frappe.get_doc(
                        doctype="Emission Factor",
                        name=name,
                        **factor_data,
                    )
                    doc.insert(ignore_permissions=True)
                    created += 1
            except Exception as exc:
                upsert_errors.append(
                    f"Error processing factor {factor_id}_{year_val}: {exc}"
                )

        frappe.db.commit()

        return {
            "status": "success",
            "total": created + updated,
            "created": created,
            "updated": updated,
            "errors": parse_errors + upsert_errors if (parse_errors or upsert_errors) else [],
            "dataset": dataset,
            "year": detected_year,
        }

    @classmethod
    def delete_factors(
        cls,
        dataset: str | None = None,
        year: str | None = None,
        scope: str | None = None,
        factor_id: str | None = None,
    ) -> dict:
        """Bulk-delete emission factors matching the given filters.

        At least one filter is required to prevent accidental mass deletion.

        Args:
            dataset: Delete only factors from this dataset.
            year: Delete only factors for this year.
            scope: Delete only factors with this scope.
            factor_id: Delete a specific factor ID.

        Returns:
            Dict with ``status``, ``deleted_count``, and filters applied.
        """
        filters = cls._build_filters(
            dataset=dataset,
            year=year,
            scope=scope,
            factor_id=factor_id,
        )

        if not filters:
            frappe.throw(
                _("At least one filter (dataset, year, scope, or factor_id) is required"),
                frappe.MandatoryError,
            )

        names = frappe.db.get_list(
            "Emission Factor",
            filters=filters,
            fields=["name"],
            pluck="name",
        )

        deleted_count = 0
        for name in names:
            try:
                frappe.delete_doc("Emission Factor", name, ignore_permissions=True)
                deleted_count += 1
            except Exception:
                pass

        frappe.db.commit()

        return {
            "status": "success",
            "deleted_count": deleted_count,
            "filters": {
                "dataset": dataset,
                "year": year,
                "scope": scope,
                "factor_id": factor_id,
            },
        }
