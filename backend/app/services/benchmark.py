from dataclasses import dataclass
from statistics import mean

from app.models import KPI, Geography, Observation, Scheme
from app.schemas import (
    BenchmarkDistrictScore,
    BenchmarkKPISlotContribution,
    BenchmarkPeerMatch,
    BenchmarkResponse,
    BenchmarkStateScore,
)
from app.services.compatibility import evaluate_kpi_compatibility


@dataclass(frozen=True)
class BenchmarkSlotConfig:
    slot_id: str
    slot_label: str
    primary_kpi_id: str
    similar_kpi_ids: tuple[str, ...]
    weight: float


DEFAULT_BENCHMARK_SLOTS: tuple[BenchmarkSlotConfig, ...] = (
    BenchmarkSlotConfig(
        slot_id="SLOT_EMPLOYMENT",
        slot_label="Rural Wage Employment Coverage",
        primary_kpi_id="MGNREGA-HH-WORK",
        similar_kpi_ids=("MGNREGA-HH-WORK",),
        weight=0.35,
    ),
    BenchmarkSlotConfig(
        slot_id="SLOT_HOUSING",
        slot_label="Rural Pucca Housing Completion",
        primary_kpi_id="PMAYG-HH-COMPLETED",
        similar_kpi_ids=("PMAYG-HH-COMPLETED",),
        weight=0.30,
    ),
    BenchmarkSlotConfig(
        slot_id="SLOT_TAP_WATER",
        slot_label="Household Tap Water Coverage",
        primary_kpi_id="JJM-FHTC-PROVIDED",
        similar_kpi_ids=("JJM-FHTC-PROVIDED", "JJM-FHTC-BLOCK"),
        weight=0.20,
    ),
    BenchmarkSlotConfig(
        slot_id="SLOT_FARMER_INCOME",
        slot_label="Landholding Farmer Income Support",
        primary_kpi_id="PMKISAN-FARMERS-PAID",
        similar_kpi_ids=("PMKISAN-FARMERS-PAID",),
        weight=0.15,
    ),
)

MIN_WEIGHT_COVERAGE = 0.50


def _compute_kpi_percentage(obs: Observation, kpi: KPI) -> tuple[float | None, bool, str | None]:
    """Return (percentage_score, is_anomaly, note) without coercing missing denominators to 0."""
    if not kpi.denominator_definition or obs.denominator_value is None or obs.denominator_value <= 0 or obs.numerator_value is None:
        return None, False, "Missing or non-positive denominator; excluded from weighted sum."

    pct = round((obs.numerator_value / obs.denominator_value) * 100.0, 2)
    if kpi.direction == "LOWER_IS_BETTER":
        pct = max(0.0, round(100.0 - pct, 2))

    if obs.numerator_value > obs.denominator_value:
        return (
            pct,
            True,
            f"Actual exceeds eligible ({pct:.2f}%); preserved in raw breakdown and flagged for audit.",
        )

    return pct, False, None


def compute_benchmarks(
    geographies: list[Geography],
    kpis: dict[str, KPI],
    schemes: dict[str, Scheme],
    observations: list[Observation],
    slots: tuple[BenchmarkSlotConfig, ...] = DEFAULT_BENCHMARK_SLOTS,
    min_weight_coverage: float = MIN_WEIGHT_COVERAGE,
    national_target_override: float | None = None,
    slot_weight_overrides: dict[str, float] | None = None,
) -> BenchmarkResponse:
    """
    Weighted percentage benchmarking & peer-gap algorithm:
    1. Applies any analyst-supplied slot weight overrides (only positive weights).
    2. Maps primary and compatible similar KPIs per geography into weighted slots.
    3. Re-normalizes weights over available KPIs when districts have fewer KPIs,
       marking PARTIAL_DATA vs INSUFFICIENT_DATA (< min_weight_coverage).
    4. Computes both National (complete India) and Local (per-state) benchmark lines.
    5. Classifies districts and states above/below benchmarks and matches lagging districts to peers.
    """
    effective_slots = tuple(
        BenchmarkSlotConfig(
            slot_id=s.slot_id,
            slot_label=s.slot_label,
            primary_kpi_id=s.primary_kpi_id,
            similar_kpi_ids=s.similar_kpi_ids,
            weight=slot_weight_overrides[s.slot_id]
            if slot_weight_overrides and s.slot_id in slot_weight_overrides and slot_weight_overrides[s.slot_id] > 0
            else s.weight,
        )
        for s in slots
    )
    total_weight = sum(s.weight for s in effective_slots)
    obs_by_geo: dict[str, dict[str, Observation]] = {}
    for obs in observations:
        obs_by_geo.setdefault(obs.lgd_code, {})[obs.kpi_id] = obs

    district_geos = [g for g in geographies if g.level == "district"]
    raw_scores: list[BenchmarkDistrictScore] = []

    for geo in sorted(district_geos, key=lambda g: g.lgd_code):
        geo_obs = obs_by_geo.get(geo.lgd_code, {})
        contributions: list[BenchmarkKPISlotContribution] = []
        missing_slots: list[str] = []
        avail_weight = 0.0
        weighted_sum = 0.0
        anomaly_flags: list[str] = []

        for slot in effective_slots:
            primary_kpi = kpis.get(slot.primary_kpi_id)
            matched_obs: Observation | None = None
            matched_kpi: KPI | None = None
            compatibility_note = "Primary slot KPI"

            for candidate_kpi_id in slot.similar_kpi_ids:
                if candidate_kpi_id in geo_obs and candidate_kpi_id in kpis:
                    candidate_kpi = kpis[candidate_kpi_id]
                    if primary_kpi and candidate_kpi_id != primary_kpi.kpi_id:
                        comp = evaluate_kpi_compatibility(
                            primary_kpi,
                            candidate_kpi,
                            schemes[primary_kpi.scheme_id],
                            schemes[candidate_kpi.scheme_id],
                        )
                        if comp.compatibility_class not in ("DIRECT", "TRANSFORMABLE"):
                            continue
                        compatibility_note = f"Matched similar KPI via {comp.compatibility_class} gate"
                    matched_obs = geo_obs[candidate_kpi_id]
                    matched_kpi = candidate_kpi
                    break

            if matched_obs is None or matched_kpi is None:
                missing_slots.append(slot.slot_label)
                contributions.append(
                    BenchmarkKPISlotContribution(
                        slot_id=slot.slot_id,
                        slot_label=slot.slot_label,
                        kpi_id=slot.primary_kpi_id,
                        weight=slot.weight,
                        percentage_score=None,
                        status="MISSING",
                        note="No observation reported for this district.",
                    )
                )
                continue

            pct, is_anomaly, note = _compute_kpi_percentage(matched_obs, matched_kpi)
            if pct is None:
                missing_slots.append(slot.slot_label)
                contributions.append(
                    BenchmarkKPISlotContribution(
                        slot_id=slot.slot_id,
                        slot_label=slot.slot_label,
                        kpi_id=matched_kpi.kpi_id,
                        weight=slot.weight,
                        percentage_score=None,
                        status="UNAVAILABLE",
                        note=note or "Unavailable",
                    )
                )
                continue

            if is_anomaly:
                anomaly_flags.append(f"{matched_kpi.kpi_id}: {note}")

            # Cap individual slot contribution at 100.0% when computing composite benchmark parity
            # while keeping raw pct visible in contributions and anomaly_flags.
            capped_pct = min(pct, 100.0)
            avail_weight += slot.weight
            weighted_sum += slot.weight * capped_pct
            contributions.append(
                BenchmarkKPISlotContribution(
                    slot_id=slot.slot_id,
                    slot_label=slot.slot_label,
                    kpi_id=matched_kpi.kpi_id,
                    weight=slot.weight,
                    percentage_score=pct,
                    status="ANOMALY" if is_anomaly else "AVAILABLE",
                    note=note or compatibility_note,
                )
            )

        weight_cov_pct = round((avail_weight / total_weight) * 100.0, 2) if total_weight > 0 else 0.0
        avail_count = sum(1 for c in contributions if c.percentage_score is not None)

        if avail_weight == 0 or (avail_weight / total_weight) < min_weight_coverage:
            completeness = "INSUFFICIENT_DATA"
            composite_score = None
        elif avail_count < len(effective_slots):
            completeness = "PARTIAL_DATA"
            composite_score = round(weighted_sum / avail_weight, 2)
        else:
            completeness = "COMPLETE"
            composite_score = round(weighted_sum / avail_weight, 2)

        raw_scores.append(
            BenchmarkDistrictScore(
                lgd_code=geo.lgd_code,
                geography_name=geo.name,
                state_code=geo.state_code,
                composite_score=composite_score,
                available_kpi_count=avail_count,
                total_kpi_count=len(effective_slots),
                weight_coverage_pct=weight_cov_pct,
                data_completeness_status=completeness,
                missing_kpis=missing_slots,
                anomaly_flags=anomaly_flags,
                local_benchmark=None,
                national_benchmark=None,
                gap_vs_local=None,
                gap_vs_national=None,
                benchmark_tier="INSUFFICIENT_DATA" if composite_score is None else "PENDING",
                peer_matches=[],
                contributions=contributions,
            )
        )

    valid_scores = [d.composite_score for d in raw_scores if d.composite_score is not None]
    national_benchmark = (
        round(national_target_override, 2)
        if national_target_override is not None
        else (round(mean(valid_scores), 2) if valid_scores else None)
    )

    # Local (per-state) benchmarks
    state_buckets: dict[str, list[float]] = {}
    for d in raw_scores:
        if d.composite_score is not None and d.state_code:
            state_buckets.setdefault(d.state_code, []).append(d.composite_score)

    local_benchmarks: dict[str, float] = {
        st: round(mean(vals), 2) for st, vals in state_buckets.items() if vals
    }

    # Assign gaps, tiers, and peer matches
    for d in raw_scores:
        local_b = local_benchmarks.get(d.state_code or "")
        d.local_benchmark = local_b
        d.national_benchmark = national_benchmark

        if d.composite_score is None:
            continue

        if local_b is not None:
            d.gap_vs_local = round(d.composite_score - local_b, 2)
        if national_benchmark is not None:
            d.gap_vs_national = round(d.composite_score - national_benchmark, 2)

        above_local = d.gap_vs_local is not None and d.gap_vs_local >= 0
        above_national = d.gap_vs_national is not None and d.gap_vs_national >= 0

        if above_local and above_national:
            d.benchmark_tier = "ABOVE_BOTH"
        elif above_local and not above_national:
            d.benchmark_tier = "ABOVE_LOCAL_BELOW_NATIONAL"
        elif not above_local and above_national:
            d.benchmark_tier = "BELOW_LOCAL_ABOVE_NATIONAL"
        else:
            d.benchmark_tier = "BELOW_BOTH"

        # Match lagging districts to benchmark peers (same state first, then national peers)
        if d.benchmark_tier != "ABOVE_BOTH":
            peers = [
                p
                for p in raw_scores
                if p.lgd_code != d.lgd_code
                and p.composite_score is not None
                and p.composite_score >= (national_benchmark or 0.0)
            ]
            # Sort same-state peers first, then by highest score
            peers.sort(
                key=lambda p: (
                    0 if p.state_code == d.state_code else 1,
                    -(p.composite_score or 0.0),
                )
            )
            d.peer_matches = [
                BenchmarkPeerMatch(
                    peer_lgd_code=p.lgd_code,
                    peer_name=p.geography_name,
                    peer_state_code=p.state_code,
                    peer_score=p.composite_score or 0.0,
                    score_delta=round((p.composite_score or 0.0) - d.composite_score, 2),
                    is_local_peer=(p.state_code == d.state_code),
                )
                for p in peers[:2]
            ]

    state_geos = {g.state_code: g.name for g in geographies if g.level == "state" and g.state_code}
    state_scores: list[BenchmarkStateScore] = []
    for st_code in sorted(state_geos.keys()):
        st_districts = [d for d in raw_scores if d.state_code == st_code]
        scored = [d for d in st_districts if d.composite_score is not None]
        local_b = local_benchmarks.get(st_code)
        gap_nat = round(local_b - national_benchmark, 2) if (local_b is not None and national_benchmark is not None) else None
        below_nat = sum(1 for d in scored if d.gap_vs_national is not None and d.gap_vs_national < 0)
        st_status = (
            "INSUFFICIENT_DATA"
            if local_b is None
            else ("ABOVE_NATIONAL" if (gap_nat is not None and gap_nat >= 0) else "BELOW_NATIONAL")
        )
        state_scores.append(
            BenchmarkStateScore(
                state_code=st_code,
                state_name=state_geos[st_code],
                local_benchmark=local_b,
                national_benchmark=national_benchmark,
                gap_vs_national=gap_nat,
                scored_district_count=len(scored),
                total_district_count=len(st_districts),
                below_national_count=below_nat,
                status=st_status,
            )
        )

    return BenchmarkResponse(
        matrix_id="RURAL_INFRA_LIVELIHOOD_V1",
        matrix_name="Rural Flagship Composite Benchmark (Weighted %)",
        min_weight_coverage_pct=round(min_weight_coverage * 100.0, 2),
        national_benchmark=national_benchmark,
        local_benchmarks=local_benchmarks,
        slots=[
            {
                "slot_id": s.slot_id,
                "slot_label": s.slot_label,
                "primary_kpi_id": s.primary_kpi_id,
                "weight": round(s.weight / total_weight, 4) if total_weight > 0 else s.weight,
            }
            for s in effective_slots
        ],
        states=state_scores,
        districts=raw_scores,
    )

