import frappe


def test_parser_imports():
    from netzero.api.emission_factors import parse_emission_factors_xlsx
    assert parse_emission_factors_xlsx is not None


def test_parser_counts():
    from netzero.api.emission_factors import parse_emission_factors_xlsx
    factors, errors = parse_emission_factors_xlsx(
        "/home/vineel/dev/net_zero_software/ghg-conversion-factors-2025-flat-format.xlsx"
    )
    assert len(factors) > 7000, f"Expected 7000+ factors, got {len(factors)}"
    assert len(errors) > 0, f"Expected some errors for rows missing conversion factors, got {len(errors)}"
    assert factors[0]["factor_id"] is not None
    assert float(factors[0]["conversion_factor"]) > 0


def test_parser_structure():
    from netzero.api.emission_factors import parse_emission_factors_xlsx
    factors, _ = parse_emission_factors_xlsx(
        "/home/vineel/dev/net_zero_software/ghg-conversion-factors-2025-flat-format.xlsx"
    )
    first = factors[0]
    assert "scope" in first
    assert "level_1" in first
    assert "level_2" in first
    assert "uom" in first
    assert "ghg_unit" in first
    assert "conversion_factor" in first


def test_parser_scopes():
    from netzero.api.emission_factors import parse_emission_factors_xlsx
    factors, _ = parse_emission_factors_xlsx(
        "/home/vineel/dev/net_zero_software/ghg-conversion-factors-2025-flat-format.xlsx"
    )
    scopes = set(f["scope"] for f in factors)
    assert "Scope 1" in scopes
    assert "Scope 2" in scopes
    assert "Scope 3" in scopes


def test_parser_data_processing_imports():
    from netzero.api.data_processing import (
        get_emission_factor,
        calculate_co2e_components,
        process_user_excel,
    )
    assert get_emission_factor is not None
    assert calculate_co2e_components is not None
    assert process_user_excel is not None


def test_calculate_co2e_components():
    from netzero.api.data_processing import calculate_co2e_components
    factors_list = [
        {"ghg_unit": "kg CO2e", "conversion_factor": 3.0},
        {"ghg_unit": "kg CO2/unit", "conversion_factor": 2.5},
        {"ghg_unit": "kg CO2e of CH4 per unit", "conversion_factor": 0.3},
        {"ghg_unit": "kg CO2e of N2O per unit", "conversion_factor": 0.2},
    ]
    result = calculate_co2e_components(factors_list, 100, None, "Direct")
    assert result["calculated_co2e"] == 300.0
    assert result["co2_component"] == 250.0
    assert result["ch4_component"] == 30.0
    assert result["n2o_component"] == 20.0
    assert result["matching_method"] == "Direct"


def test_calculate_co2e_with_override():
    from netzero.api.data_processing import calculate_co2e_components
    factors_list = [
        {"ghg_unit": "kg CO2e", "conversion_factor": 3.0},
    ]
    result = calculate_co2e_components(factors_list, 100, 5.0, "Override")
    assert result["calculated_co2e"] == 500.0
    assert result["matching_method"] == "Override"
