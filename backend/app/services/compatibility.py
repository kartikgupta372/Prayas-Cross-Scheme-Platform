from app.models import KPI, Scheme
from app.schemas import CompatibilityResult, GateCheck


def evaluate_kpi_compatibility(
    kpi_a: KPI,
    kpi_b: KPI,
    scheme_a: Scheme,
    scheme_b: Scheme,
) -> CompatibilityResult:
    """
    100% deterministic rule-based KPI comparability gate.
    Evaluates unit, beneficiary_unit, denominator, geography_level, periodicity, and sector context.
    Never allows direct comparison across incompatible beneficiary units or missing denominators.
    """
    checks: list[GateCheck] = []
    limitations: list[str] = []

    unit_match = kpi_a.unit == kpi_b.unit
    checks.append(
        GateCheck(
            dimension="Measurement Unit",
            passed=unit_match,
            detail=f"{kpi_a.unit} vs {kpi_b.unit}",
        )
    )

    beneficiary_match = kpi_a.beneficiary_unit == kpi_b.beneficiary_unit
    checks.append(
        GateCheck(
            dimension="Beneficiary Unit",
            passed=beneficiary_match,
            detail=f"{kpi_a.beneficiary_unit} vs {kpi_b.beneficiary_unit}",
        )
    )
    if not beneficiary_match:
        limitations.append(
            f"Beneficiary unit mismatch ({kpi_a.beneficiary_unit} vs {kpi_b.beneficiary_unit}): direct subtraction or ratio blocked."
        )

    has_both_denoms = bool(kpi_a.denominator_definition and kpi_b.denominator_definition)
    checks.append(
        GateCheck(
            dimension="Denominator Definition",
            passed=has_both_denoms,
            detail=(
                "Both KPIs define denominators"
                if has_both_denoms
                else "One or both KPIs lack a defined eligible denominator"
            ),
        )
    )
    if not has_both_denoms:
        limitations.append("Missing denominator definition prevents direct coverage-rate comparison.")

    geo_match = kpi_a.geography_level == kpi_b.geography_level
    checks.append(
        GateCheck(
            dimension="LGD Geography Level",
            passed=geo_match,
            detail=f"{kpi_a.geography_level} vs {kpi_b.geography_level}",
        )
    )
    if not geo_match:
        limitations.append(
            f"Geography granularity differs ({kpi_a.geography_level} vs {kpi_b.geography_level}); requires documented LGD roll-up."
        )

    period_match = kpi_a.periodicity == kpi_b.periodicity
    checks.append(
        GateCheck(
            dimension="Reporting Periodicity",
            passed=period_match,
            detail=f"{kpi_a.periodicity} vs {kpi_b.periodicity}",
        )
    )
    if not period_match:
        limitations.append(
            f"Periodicity differs ({kpi_a.periodicity} vs {kpi_b.periodicity}); requires temporal alignment."
        )

    same_sector = scheme_a.sector_name == scheme_b.sector_name
    checks.append(
        GateCheck(
            dimension="Domain / Sector Alignment",
            passed=same_sector,
            detail=f"{scheme_a.sector_name} vs {scheme_b.sector_name}",
        )
    )

    # Deterministic classification rules
    if not unit_match or not beneficiary_match:
        # Different beneficiary units cannot be directly compared.
        # Same sector or shared rural household context can still be CONTEXTUAL (Yellow/Blue), never DIRECT.
        if same_sector and geo_match:
            compatibility_class = "CONTEXTUAL"
            similarity_class = "EDGE_CASE"
            score = 0.42
        elif (
            {kpi_a.beneficiary_unit, kpi_b.beneficiary_unit} == {"household", "tap_connection"}
            and geo_match
        ):
            # Household infrastructure schemes (e.g., PMAY-G housing + JJM household tap connection)
            compatibility_class = "CONTEXTUAL"
            similarity_class = "PARTIAL"
            score = 0.61
            limitations.append(
                "Household and tap_connection are contextually related at household level, not identical units."
            )
        else:
            compatibility_class = "INCOMPATIBLE"
            similarity_class = "NONE"
            score = 0.15
        allow_direct = False
    elif unit_match and beneficiary_match and has_both_denoms and geo_match and period_match:
        compatibility_class = "DIRECT"
        similarity_class = "HIGH"
        score = 0.91 if same_sector else 0.84
        allow_direct = True
    elif unit_match and beneficiary_match and (not geo_match or not period_match):
        compatibility_class = "TRANSFORMABLE"
        similarity_class = "PARTIAL"
        score = 0.72
        allow_direct = False
        limitations.append("Direct comparison permitted only after LGD/period normalization.")
    else:
        # Same unit & beneficiary_unit, but missing denominator definition
        compatibility_class = "CONTEXTUAL"
        similarity_class = "EDGE_CASE"
        score = 0.52
        allow_direct = False

    return CompatibilityResult(
        kpi_a_id=kpi_a.kpi_id,
        kpi_b_id=kpi_b.kpi_id,
        scheme_a_id=scheme_a.scheme_id,
        scheme_b_id=scheme_b.scheme_id,
        compatibility_class=compatibility_class,
        similarity_class=similarity_class,
        similarity_score=round(score, 2),
        allow_direct_comparison=allow_direct,
        checks=checks,
        limitations=limitations,
    )

