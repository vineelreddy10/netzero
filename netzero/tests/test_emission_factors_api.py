"""Tests for emission factor API endpoints and year-aware matching logic.

Tests call the Python functions directly (no HTTP), matching the existing
test_emission_factor_parser.py pattern.
"""

import frappe
import pytest
from netzero.api.data_processing import get_emission_factor, _generate_month_labels
from netzero.api.emission_factors import (
    list_emission_factors,
    delete_emission_factor,
    delete_all_emission_factors,
)


# ── _generate_month_labels (pure, no DB needed) ──────────────────────────────


class TestGenerateMonthLabels:
    """Tests for the _generate_month_labels utility function."""

    def test_generate_month_labels_2025(self):
        labels = _generate_month_labels("2025")
        assert labels[0] == "Jan-2025"
        assert labels[11] == "Dec-2025"
        assert len(labels) == 12

    def test_generate_month_labels_2026(self):
        labels = _generate_month_labels("2026")
        assert labels[0] == "Jan-2026"
        assert labels[11] == "Dec-2026"
        assert len(labels) == 12


# ── API endpoint tests ───────────────────────────────────────────────────────


class TestEmissionFactorsAPI:
    """Tests for emission factor API functions (list, delete)."""

    def test_list_factors_empty(self):
        """No factors in DB should return empty list with pagination info."""
        result = list_emission_factors()
        assert result["total_count"] >= 0
        assert isinstance(result["factors"], list)
        assert result["offset"] == 0
        assert result["limit"] == 20

    def test_list_factors_with_year(self):
        """Filtering by year works even when no factors match."""
        result = list_emission_factors(year="2025")
        assert isinstance(result["factors"], list)
        assert "total_count" in result

    def test_list_factors_pagination(self):
        """Custom pagination parameters flow through the response."""
        result = list_emission_factors(limit=10, offset=5)
        assert result["offset"] == 5
        assert result["limit"] == 10

    def test_delete_nonexistent(self):
        """Deleting a non-existent factor returns an error gracefully (no crash)."""
        result = delete_emission_factor("NONEXISTENT_FACTOR_12345")
        assert result["status"] == "error"
        assert "not found" in result["message"].lower()

    def test_delete_all_empty(self):
        """Delete all factors when the table is empty."""
        result = delete_all_emission_factors()
        assert "deleted_count" in result
        assert result["status"] == "success"

    def test_get_emission_factor_no_match(self):
        """When no factor exists, get_emission_factor returns None/None/[]."""
        result = get_emission_factor("Scope 1", "NONEXISTENT", "", "", "")
        assert result[0] is None
        assert result[1] == "None"
        assert result[2] == []


# ── Fixtures for year-aware matching tests ────────────────────────────────────


@pytest.fixture
def emission_factor_2025():
    """Insert a single Emission Factor record for year 2025 and clean up."""
    fid = "TEST_EF_2025"
    name = f"{fid}_2025"
    frappe.db.delete("Emission Factor", {"name": name})
    frappe.db.commit()
    doc = frappe.get_doc(
        {
            "doctype": "Emission Factor",
            "name": name,
            "factor_id": fid,
            "scope": "Scope 1",
            "level_1": "Stationary Combustion",
            "level_2": "Diesel",
            "level_3": "",
            "year": "2025",
            "uom": "kWh",
            "ghg_unit": "kg CO2e",
            "conversion_factor": 0.2532,
        }
    )
    doc.insert()
    frappe.db.commit()
    yield
    frappe.db.delete("Emission Factor", {"name": name})
    frappe.db.commit()


@pytest.fixture
def emission_factor_2024():
    """Insert a single Emission Factor record for year 2024 and clean up."""
    fid = "TEST_EF_2024"
    name = f"{fid}_2024"
    frappe.db.delete("Emission Factor", {"name": name})
    frappe.db.commit()
    doc = frappe.get_doc(
        {
            "doctype": "Emission Factor",
            "name": name,
            "factor_id": fid,
            "scope": "Scope 1",
            "level_1": "Stationary Combustion",
            "level_2": "Diesel",
            "level_3": "",
            "year": "2024",
            "uom": "kWh",
            "ghg_unit": "kg CO2e",
            "conversion_factor": 0.2500,
        }
    )
    doc.insert()
    frappe.db.commit()
    yield
    frappe.db.delete("Emission Factor", {"name": name})
    frappe.db.commit()


# ── Year-aware matching tests ────────────────────────────────────────────────


class TestEmissionFactorMatching:
    """Tests for get_emission_factor year-aware matching and fallback logic."""

    def test_exact_year_match(self, emission_factor_2025):
        """Direct year match should return method='Direct' and a valid name."""
        result = get_emission_factor(
            "Scope 1", "Stationary Combustion", "Diesel", "", "kWh", "2025"
        )
        assert result[1] == "Direct"
        assert result[0] is not None
        assert len(result[2]) > 0

    def test_nearest_year_fallback(self, emission_factor_2024):
        """When the requested year has no match, fall back to the nearest
        prior year (2024) and report it as 'Fallback-2024'."""
        result = get_emission_factor(
            "Scope 1", "Stationary Combustion", "Diesel", "", "kWh", "2025"
        )
        assert "Fallback" in result[1]
        assert "2024" in result[1]
        assert result[0] is not None
        assert len(result[2]) > 0

    def test_relaxed_match_stripped_type(self, emission_factor_2025):
        """Template 'Fuels - Gaseous' should match GHG factor 'Gaseous fuels'
        via the Direct-Relaxed fallback (stripping 'Fuels - ' prefix)."""
        result = get_emission_factor(
            "Scope 1", "Stationary Combustion", "Diesel - Wrong", "", "kWh", "2025"
        )
        # 'Diesel - Wrong' should be stripped to 'Wrong', which won't match 'Diesel'
        # Use a case where the STRIPPED type is the correct one
        # The factor has level_2='Diesel', so query level_2='Some - Diesel'→ strip to 'Diesel'→ match
        result = get_emission_factor(
            "Scope 1", "Stationary Combustion", "Prefix - Diesel", "", "kWh", "2025"
        )
        assert result[1] == "Direct-Relaxed"
        assert result[0] is not None
        assert len(result[2]) > 0

    def test_relaxed_match_no_uom(self, emission_factor_2025):
        """Template values with 'X - Y' format should match via level_2 LIKE fallback
        even when uom doesn't match (fallback skips uom filter)."""
        # The fixture creates level_2='Diesel'. Querying with 'Prefix - Diesel'
        # should strip to 'Diesel', find matching level_2 via LIKE.
        result = get_emission_factor(
            "Scope 1", "Stationary Combustion", "Prefix - Diesel", "", "NONEXISTENT_UOM", "2025"
        )
        assert result[1] == "Direct-Relaxed"
        assert result[0] is not None
        assert len(result[2]) > 0

    def test_list_factors_with_existing_data(self, emission_factor_2025):
        """After inserting a factor, list_emission_factors should include it."""
        result = list_emission_factors()
        assert result["total_count"] > 0
        assert len(result["factors"]) > 0

    def test_delete_existing_factor(self, emission_factor_2025):
        """Deleting an existing factor should succeed with status='success'."""
        result = delete_emission_factor("TEST_EF_2025_2025")
        assert result["status"] == "success"
        assert "deleted" in result["message"].lower()
