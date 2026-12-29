from app.models import KPI, Geography, Observation, Scheme
from app.schemas import GapRow


def compute_gap_row(
    obs: Observation,
    scheme: Scheme,
    kpi: KPI,
    geo: Geography,
) -> GapRow:
    """
    Compute coverage rate and gap with strict guard conditions per spec.md Section 6:
    - Eligible population must be defined and > 0.
    - Missing denominator returns UNAVAILABLE, never 0.
    - If actual > eligible, flag as ANOMALY_ACTUAL_EXCEEDS_ELIGIBLE; never silently clip.
    - If KPI has no denominator definition, mark UNAVAILABLE.
    """
    eligible = obs.denominator_value
    actual = obs.numerator_value

    if not kpi.denominator_definition or eligible is None or eligible <= 0 or actual is None:
        return GapRow(
            scheme_id=scheme.scheme_id,
            scheme_name=scheme.scheme_name,
            kpi_id=kpi.kpi_id,
            kpi_name=kpi.kpi_name,
            lgd_code=geo.lgd_code,
            geography_name=geo.name,
            state_code=geo.state_code,
            geography_level=geo.level,
            period=obs.period,
            unit=obs.unit,
            beneficiary_unit=kpi.beneficiary_unit,
            eligible_population=eligible,
            actual_beneficiaries=actual,
            coverage_rate=None,
            coverage_gap=None,
            status="UNAVAILABLE",
            quality_status=obs.quality_status,
            dataset_version=obs.dataset_version,
            source_id=obs.source_id,
            note="Eligible denominator missing or <= 0; gap unavailable (not coerced to zero).",
        )

    rate = round((actual / eligible) * 100.0, 2)
    gap = round(eligible - actual, 2)

    if actual > eligible:
        return GapRow(
            scheme_id=scheme.scheme_id,
            scheme_name=scheme.scheme_name,
            kpi_id=kpi.kpi_id,
            kpi_name=kpi.kpi_name,
            lgd_code=geo.lgd_code,
            geography_name=geo.name,
            state_code=geo.state_code,
            geography_level=geo.level,
            period=obs.period,
            unit=obs.unit,
            beneficiary_unit=kpi.beneficiary_unit,
            eligible_population=eligible,
            actual_beneficiaries=actual,
            coverage_rate=rate,
            coverage_gap=gap,
            status="ANOMALY_ACTUAL_EXCEEDS_ELIGIBLE",
            quality_status=obs.quality_status,
            dataset_version=obs.dataset_version,
            source_id=obs.source_id,
            note="Actual exceeds eligible denominator; flagged for data-quality/definition review (not clipped).",
        )

    return GapRow(
        scheme_id=scheme.scheme_id,
        scheme_name=scheme.scheme_name,
        kpi_id=kpi.kpi_id,
        kpi_name=kpi.kpi_name,
        lgd_code=geo.lgd_code,
        geography_name=geo.name,
        state_code=geo.state_code,
        geography_level=geo.level,
        period=obs.period,
        unit=obs.unit,
        beneficiary_unit=kpi.beneficiary_unit,
        eligible_population=eligible,
        actual_beneficiaries=actual,
        coverage_rate=rate,
        coverage_gap=gap,
        status="VALID",
        quality_status=obs.quality_status,
        dataset_version=obs.dataset_version,
        source_id=obs.source_id,
        note="Valid compatible unit, denominator, geography, and period.",
    )

