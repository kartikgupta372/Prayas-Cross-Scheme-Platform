"""Saturation Point, Risk Factor, Overperformer & Gap Engine (Phase 3).

Why:
    Directly implements PRD Objectives 1a, 1b, and 1c plus System Spec Sections
    6 and 6A:
      - 1a: Saturation point (default 95.0%, configurable per scheme/KPI) telling
            whether a district is saturated for a given scheme.
      - 1b: Risk factor showing districts with the lowest percentages and their
            gap from state and national saturation.
      - 1c: List of districts in a state that overperformed the benchmark and
            are nearing/at saturation, with percentage difference from saturation.
      - Gap guardrails: missing data stays unavailable (never coerced to 0),
            actual > eligible is flagged as OVER_REPORTED rather than clipped.
"""

from typing import Any
from app.config import get_settings


def resolve_saturation_threshold(
    *,
    kpi_threshold: float | None = None,
    scheme_threshold: float | None = None,
) -> float:
    """Resolve effective saturation threshold: KPI override -> Scheme -> Config default."""
    if kpi_threshold is not None:
        return float(kpi_threshold)
    if scheme_threshold is not None:
        return float(scheme_threshold)
    return get_settings().default_saturation_threshold_pct


def evaluate_district_saturation(
    *,
    lgd_code: str,
    district_name: str,
    state_code: str | None,
    scheme_id: str,
    kpi_id: str,
    period: str,
    coverage_pct: float | None,
    numerator_value: float | None,
    denominator_value: float | None,
    saturation_threshold_pct: float,
    near_margin_pct: float | None = None,
) -> dict[str, Any]:
    """Compute saturation status, eligible-vs-actual gap, and risk metrics for one record."""
    if near_margin_pct is None:
        near_margin_pct = get_settings().near_saturation_margin_pct

    # Derive coverage_pct if missing but valid numerator & denominator exist
    effective_pct = coverage_pct
    if (
        effective_pct is None
        and numerator_value is not None
        and denominator_value is not None
        and denominator_value > 0
    ):
        effective_pct = round((numerator_value / denominator_value) * 100.0, 2)

    # Gap guardrail: eligible - actual only when both exist and denominator > 0
    coverage_gap = None
    data_flags: list[str] = []
    if numerator_value is not None and denominator_value is not None:
        if denominator_value <= 0:
            data_flags.append("NON_POSITIVE_DENOMINATOR")
        else:
            if 0 <= numerator_value <= denominator_value:
                coverage_gap = round(denominator_value - numerator_value, 2)
            if numerator_value > denominator_value:
                data_flags.append("ACTUAL_EXCEEDS_ELIGIBLE")

    if effective_pct is not None and effective_pct < 0:
        data_flags.append("NEGATIVE_COVERAGE")
        effective_pct = None
    if effective_pct is None:
        return {
            "lgd_code": lgd_code,
            "district_name": district_name,
            "state_code": state_code,
            "scheme_id": scheme_id,
            "kpi_id": kpi_id,
            "period": period,
            "coverage_pct": None,
            "numerator_value": numerator_value,
            "denominator_value": denominator_value,
            "coverage_gap": coverage_gap,
            "saturation_threshold_pct": saturation_threshold_pct,
            "is_saturated": None,
            "saturation_status": "INSUFFICIENT_DATA",
            "diff_from_saturation_pct": None,
            "gap_to_saturation_pct": None,
            "data_flags": data_flags or ["MISSING_VALUE"],
        }

    # Positive means above saturation; negative means below saturation
    diff_from_sat = round(effective_pct - saturation_threshold_pct, 2)
    # Gap to reach saturation (0 if already saturated or above)
    gap_to_sat = round(max(0.0, saturation_threshold_pct - effective_pct), 2)

    if effective_pct > 100.0:
        status = "OVER_REPORTED"
        is_saturated = None
        if "ACTUAL_EXCEEDS_ELIGIBLE" not in data_flags:
            data_flags.append("COVERAGE_ABOVE_100_PCT")
    elif effective_pct >= saturation_threshold_pct:
        status = "SATURATED"
        is_saturated = True
    elif effective_pct >= (saturation_threshold_pct - near_margin_pct):
        status = "NEAR_SATURATION"
        is_saturated = False
    else:
        status = "BELOW_SATURATION"
        is_saturated = False

    return {
        "lgd_code": lgd_code,
        "district_name": district_name,
        "state_code": state_code,
        "scheme_id": scheme_id,
        "kpi_id": kpi_id,
        "period": period,
        "coverage_pct": round(effective_pct, 2),
        "numerator_value": numerator_value,
        "denominator_value": denominator_value,
        "coverage_gap": coverage_gap,
        "saturation_threshold_pct": saturation_threshold_pct,
        "is_saturated": is_saturated,
        "saturation_status": status,
        "diff_from_saturation_pct": diff_from_sat,
        "gap_to_saturation_pct": gap_to_sat,
        "data_flags": data_flags,
    }


def compute_saturation_report(
    records: list[dict[str, Any]],
    *,
    state_code: str | None = None,
    saturation_threshold_pct: float = 95.0,
) -> dict[str, Any]:
    """Build PRD 1a/1b/1c summary: saturation counts, risk districts, and overperformers."""
    valid = [r for r in records if r["coverage_pct"] is not None and 0 <= r["coverage_pct"] <= 100]
    national_avg = (
        round(sum(r["coverage_pct"] for r in valid) / len(valid), 2)
        if valid
        else None
    )

    scoped = [r for r in records if (state_code is None or r["state_code"] == state_code)]
    scoped_valid = [r for r in scoped if r["coverage_pct"] is not None and 0 <= r["coverage_pct"] <= 100]
    state_avg = (
        round(sum(r["coverage_pct"] for r in scoped_valid) / len(scoped_valid), 2)
        if scoped_valid
        else None
    )

    # Enrich each scoped record with benchmark comparison and risk level
    enriched: list[dict[str, Any]] = []
    for r in scoped:
        pct = r["coverage_pct"]
        gap_from_state_avg = (
            round(state_avg - pct, 2) if (pct is not None and state_avg is not None) else None
        )
        gap_from_national_avg = (
            round(national_avg - pct, 2)
            if (pct is not None and national_avg is not None)
            else None
        )

        # Risk factor classification (PRD 1b)
        if pct is None or pct > 100:
            risk_level = "UNKNOWN"
        elif r["gap_to_saturation_pct"] >= 25.0:
            risk_level = "CRITICAL"
        elif r["gap_to_saturation_pct"] >= 10.0:
            risk_level = "HIGH"
        elif r["gap_to_saturation_pct"] > 0.0:
            risk_level = "MODERATE"
        else:
            risk_level = "LOW"

        enriched.append(
            {
                **r,
                "state_benchmark_pct": state_avg,
                "national_benchmark_pct": national_avg,
                "gap_from_state_benchmark_pct": gap_from_state_avg,
                "gap_from_national_benchmark_pct": gap_from_national_avg,
                "risk_level": risk_level,
            }
        )

    # 1b: Risk districts — lowest percentages first with gap from saturation
    risk_districts = sorted(
        [r for r in enriched if r["coverage_pct"] is not None and 0 <= r["coverage_pct"] <= 100],
        key=lambda x: x["coverage_pct"],
    )

    # 1c: Overperformers nearing or at saturation
    benchmark_ref = state_avg if state_avg is not None else (national_avg or 0.0)
    overperformers = sorted(
        [
            r
            for r in enriched
            if r["coverage_pct"] is not None and 0 <= r["coverage_pct"] <= 100
            and r["coverage_pct"] > benchmark_ref
            and r["saturation_status"] in {"SATURATED", "NEAR_SATURATION"}
        ],
        key=lambda x: x["coverage_pct"],
        reverse=True,
    )

    return {
        "scope_state_code": state_code,
        "saturation_threshold_pct": saturation_threshold_pct,
        "state_benchmark_pct": state_avg,
        "national_benchmark_pct": national_avg,
        "total_districts": len(enriched),
        "saturated_count": sum(1 for r in enriched if r["saturation_status"] == "SATURATED"),
        "near_saturation_count": sum(1 for r in enriched if r["saturation_status"] == "NEAR_SATURATION"),
        "below_saturation_count": sum(1 for r in enriched if r["saturation_status"] == "BELOW_SATURATION"),
        "insufficient_data_count": sum(1 for r in enriched if r["saturation_status"] == "INSUFFICIENT_DATA"),
        "risk_districts": risk_districts[:10],
        "overperformers": overperformers,
        "districts": enriched,
    }

