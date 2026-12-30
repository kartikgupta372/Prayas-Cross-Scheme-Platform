"""Versioned coverage matrix. Every slot uses its own scheme's eligible population."""

from collections import defaultdict
from math import isfinite
from statistics import mean

from app.models import Geography, Observation, SchemeKPI

# Keep the four distinct constructs separate even when two share a KPI identifier.
# These synthetic priorities are analyst-adjustable, not official weights.
SLOTS = {
    "MGNREGA": ("HH_COVERAGE_PCT", "household", "Eligible rural households", 35),
    "PMAY-G": ("HH_COVERAGE_PCT", "household", "Eligible rural households", 30),
    "JJM": ("TAP_CONNECTION_PCT", "household", "Eligible rural households", 20),
    "PM-KISAN": ("FARMER_COVERAGE_PCT", "farmer_family", "Registered eligible farmer families", 15),
}


def measurement_issue(obs: Observation, mapping: SchemeKPI, unit: str, population: str) -> str | None:
    kpi = mapping.kpi
    if not (
        mapping.geography_level in (None, "DISTRICT")
        and mapping.construct_slot == "coverage"
        and kpi.unit == obs.unit == "%"
        and kpi.direction == "HIGHER_IS_BETTER"
        and kpi.periodicity == obs.periodicity == "QUARTERLY"
        and kpi.beneficiary_unit == mapping.scheme.beneficiary_unit == unit
        and kpi.numerator_definition
        and kpi.denominator_definition == population
    ):
        return "Incompatible unit, population, geography or frequency"
    actual, eligible = obs.numerator_value, obs.denominator_value
    if actual is None or eligible is None or obs.value is None:
        return "Missing reading or counts"
    if not all(isfinite(x) for x in (actual, eligible, obs.value)):
        return "Nonfinite input"
    if eligible <= 0 or actual < 0:
        return "Invalid counts"
    if actual > eligible or not 0 <= obs.value <= 100:
        return "Outside eligible range"
    if obs.quality_status != "VALID" or obs.quality_flags or abs(100 * actual / eligible - obs.value) > 0.005:
        return "Source quality or percentage mismatch"
    return None


def _contribution(scheme, matches, weight):
    kpi, unit, population, _ = SLOTS[scheme]
    entry = {
        "scheme_id": scheme, "kpi_id": kpi, "unit": unit, "population": population,
        "weight": weight, "coverage_pct": None, "gap": None, "reported_pct": None,
    }
    if len(matches) != 1:
        return {**entry, "issue": "Conflicting records" if matches else "Missing"}
    obs, mapping = matches[0]
    issue = measurement_issue(obs, mapping, unit, population)
    entry.update(
        issue=issue, dataset_version=obs.dataset_version, source_id=obs.source_id,
        observation_id=obs.observation_id,
        reported_pct=obs.value if obs.value is not None and isfinite(obs.value) else None,
    )
    if not issue:
        entry.update(
            actual=obs.numerator_value, eligible=obs.denominator_value,
            gap=obs.denominator_value - obs.numerator_value,
            coverage_pct=100 * obs.numerator_value / obs.denominator_value,
        )
    return entry


def _score(geo: Geography, observations, weights, minimum):
    slots = [_contribution(key, observations[key], weight) for key, weight in weights.items()]
    valid = [slot for slot in slots if not slot["issue"]]
    available = sum(slot["weight"] for slot in valid)
    fraction = available / sum(weights.values())
    score = None
    status = "INSUFFICIENT_DATA"
    if valid and fraction >= minimum:
        score = sum(slot["weight"] * slot["coverage_pct"] for slot in valid) / available
        status = "COMPLETE" if len(valid) == len(slots) else "PARTIAL_DATA"
    return {
        "lgd_code": geo.lgd_code, "name": geo.name, "state_code": geo.state_code,
        "score": score, "status": status, "weight_coverage": fraction,
        "available_count": len(valid), "slots": slots,
        "missing": [slot["scheme_id"] for slot in slots if slot["issue"]],
        "rank": None, "tier": status, "peer": None,
    }


def _peer(row, candidates):
    """Choose the nearest eligible same-state score with matching evidence."""
    candidates = [p for p in candidates if p["lgd_code"] != row["lgd_code"]
                  and set(p["missing"]).issubset(row["missing"])]
    if not candidates:
        return None
    peer = min(candidates, key=lambda p: (p["score"], p["lgd_code"]))
    deltas = []
    for own, other in zip(row["slots"], peer["slots"]):
        if own["issue"] or other["issue"]:
            continue
        deltas.append({
            "scheme_id": own["scheme_id"],
            "gap_pp": round(other["coverage_pct"] - own["coverage_pct"], 2),
        })
    return {
        "name": peer["name"], "lgd_code": peer["lgd_code"],
        "differences": deltas,
        "score": round(peer["score"], 2),
    }


def compute_benchmarks(geographies, records, weights, minimum, national, state_code=None):
    grouped = defaultdict(lambda: defaultdict(list))
    for obs, mapping in records:
        grouped[obs.geography_lgd_code][obs.scheme_id].append((obs, mapping))
    rows = [_score(geo, grouped[geo.lgd_code], weights, minimum) for geo in geographies]
    eligible = [row for row in rows if row["score"] is not None]
    reference = mean(row["score"] for row in eligible) if national and eligible else None
    local_groups = defaultdict(list)
    for row in eligible:
        local_groups[row["state_code"]].append(row)
    local = {state: mean(row["score"] for row in group) for state, group in local_groups.items()}
    peers = defaultdict(list)
    for row in eligible:
        if row["score"] >= local[row["state_code"]] and (reference is None or row["score"] >= reference):
            peers[row["state_code"]].append(row)
    visible = [row for row in rows if not state_code or row["state_code"] == state_code]
    visible.sort(key=lambda row: (row["score"] is None, -(row["score"] or 0), row["name"]))
    previous = None
    group_rank = 0
    for rank, row in enumerate(visible, 1):
        state = row["state_code"]
        row["local_pct"] = local.get(state)
        score = row["score"]
        if score is None:
            continue
        if previous != score:
            group_rank = rank
            previous = score
        row["rank"] = group_rank
        above = score >= local[state]
        if reference is None:
            row["tier"] = "ABOVE_LOCAL" if above else "BELOW_LOCAL"
        elif above:
            row["tier"] = "ABOVE_BOTH" if score >= reference else "ABOVE_LOCAL_BELOW_NATIONAL"
        else:
            row["tier"] = "BELOW_LOCAL_ABOVE_NATIONAL" if score >= reference else "BELOW_BOTH"
        if not above or (reference is not None and score < reference):
            row["peer"] = _peer(row, peers[state])
        row["score"] = round(score, 2)
    return {
        "national_pct": round(reference, 2) if reference is not None else None,
        "minimum": minimum, "weights": weights, "districts": visible,
        "method_version": "district-weighted-v1",
    }
