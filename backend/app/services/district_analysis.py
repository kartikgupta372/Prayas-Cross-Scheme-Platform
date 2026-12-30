"""Deterministic district coverage diagnostics within one authorized population."""

from collections import Counter
from math import isfinite
from statistics import mean, median, quantiles

from app.config import get_settings
from app.models import Observation


def _clusters(rows: list[dict]) -> list[dict]:
    """Exact 1-D k-means: compare contiguous cuts using cumulative sums."""
    rows.sort(key=lambda row: row["coverage_pct"])
    values = [row["coverage_pct"] for row in rows]
    n = len(values)
    total = sum(values)
    subtotal = 0
    best_score = 0.0
    split = None
    for index, value in enumerate(values, start=1):
        subtotal += value
        if index < 2 or n - index < 2 or value == values[index]:
            continue
        # Maximizing separation is equivalent to minimizing within-group SSE.
        difference = subtotal / index - (total - subtotal) / (n - index)
        score = index * (n - index) * difference ** 2
        if score > best_score:
            best_score = score
            split = index
    if split is None:
        return []
    clusters = []
    for label, group in (("Lower coverage", rows[:split]), ("Higher coverage", rows[split:])):
        for row in group:
            row["cluster"] = label
        clusters.append({
            "label": label,
            "center_pct": round(mean(row["coverage_pct"] for row in group), 2),
            "count": len(group),
        })
    return clusters


def _quality_flags(obs: Observation) -> list[str]:
    flags = []
    if obs.value is None:
        flags.append("Missing reported coverage")
    elif not 0 <= obs.value <= 100:
        flags.append("Coverage outside 0–100%")
    if obs.unit != "%":
        flags.append("Unexpected unit")
    if obs.denominator_value is not None:
        if obs.denominator_value <= 0:
            flags.append("Invalid denominator")
        elif obs.numerator_value is not None and not 0 <= obs.numerator_value <= obs.denominator_value:
            flags.append("Count outside eligible population")
    if obs.quality_status != "VALID" and not flags:
        flags.append("Source quality review required")
    return flags


def analyze_districts(records: list, threshold: float) -> dict:
    margin = get_settings().near_saturation_margin_pct
    counts = Counter(obs.geography_lgd_code for obs, _ in records)
    seen = set()
    districts = []
    valid = []
    for obs, district in records:
        if district.lgd_code in seen:
            continue
        seen.add(district.lgd_code)
        duplicate = counts[district.lgd_code] > 1
        flags = ["Conflicting versions require review"] if duplicate else _quality_flags(obs)
        value = None if duplicate else obs.value
        if duplicate:
            classification = "FLAGGED"
        elif value is None:
            classification = "MISSING"
        elif flags:
            classification = "FLAGGED"
        elif value >= threshold:
            classification = "SATURATED"
        elif value >= threshold - margin:
            classification = "NEAR_SATURATION"
        else:
            classification = "BELOW_SATURATION"
        row = {
            "lgd_code": district.lgd_code,
            "district_name": district.name,
            "state_code": district.state_code,
            "coverage_pct": value if value is not None and isfinite(value) else None,
            "classification": classification,
            "cluster": None,
            "deviation_pp": None,
            "flags": flags,
            "source_id": None if duplicate else obs.source_id,
            "dataset_version": None if duplicate else obs.dataset_version,
            "observation_id": None if duplicate else obs.observation_id,
        }
        districts.append(row)
        if not flags:
            valid.append(row)

    values = [row["coverage_pct"] for row in valid]
    midpoint = median(values) if values else None
    limitations = [
        "Exploratory groups use only reported, valid coverage in the selected scope.",
        "Group membership describes coverage and cannot explain causes.",
    ]
    clusters = _clusters(valid)
    if not clusters:
        limitations.append("Two distinct coverage groups require at least two observations each.")
    for row in valid:
        row["deviation_pp"] = round(row["coverage_pct"] - midpoint, 2)
    fences = None
    if len(values) >= 5:
        q1, _, q3 = quantiles(values, n=4, method="inclusive")
        spread = q3 - q1
        if spread > 0:
            low, high = q1 - 1.5 * spread, q3 + 1.5 * spread
            fences = {"lower_pct": round(low, 2), "upper_pct": round(high, 2)}
            for row in valid:
                if not low <= row["coverage_pct"] <= high:
                    row["flags"].append("Outside the 1.5 IQR fences; verify reading")
    if fences is None:
        limitations.append("Outlier screening requires five valid readings and a positive interquartile range.")
    return {
        "method_version": "district-coverage-v1.0",
        "method": "Exact two-group least squares by district percentage; inclusive quartile fences.",
        "source_ids": sorted({obs.source_id for obs, _ in records}),
        "dataset_versions": sorted({obs.dataset_version for obs, _ in records}),
        "threshold_pct": threshold,
        "near_margin_pp": margin,
        "eligible_count": len(valid),
        "median_pct": midpoint,
        "outlier_fences": fences,
        "clusters": clusters,
        "districts": districts,
        "limitations": limitations,
    }
