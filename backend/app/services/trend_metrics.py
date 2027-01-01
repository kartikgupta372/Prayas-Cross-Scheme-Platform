"""Descriptive analysis of a fixed, authorized district panel over reporting quarters."""
from collections import defaultdict
from math import fsum

from app.services.geographic_comparison import _reading
from app.services.saturation import resolve_saturation_threshold


def quarter_range(start: str, end: str) -> list[str]:
    """Inputs are validated YYYY-Qn strings. Return a dense calendar grid."""
    def index(quarter):
        return int(quarter[:4]) * 4 + int(quarter[-1]) - 1

    span = index(end) - index(start) + 1
    if not 1 <= span <= 24:
        raise ValueError("Choose between one and 24 consecutive quarters.")
    return [f"{q // 4:04}-Q{q % 4 + 1}" for q in range(index(start), index(end) + 1)]


def threshold(mapping):
    return resolve_saturation_threshold(
        kpi_threshold=mapping.kpi.saturation_threshold_pct,
        scheme_threshold=mapping.scheme.saturation_threshold_pct,
    )


def _totals(readings):
    if not readings:
        return None, None, None
    actual = fsum(r.numerator_value for r in readings)
    eligible = fsum(r.denominator_value for r in readings)
    return actual, eligible, 100 * actual / eligible


def decompose(first, last):
    """Split a ratio change exactly by averaging both possible update orders."""
    n0, d0 = first["numerator"], first["denominator"]
    n1, d1 = last["numerator"], last["denominator"]
    count_effect = 50 * (n1 - n0) * (1 / d0 + 1 / d1)
    base_effect = 50 * (n0 + n1) * (1 / d1 - 1 / d0)
    return count_effect, base_effect


def _driver(change, count_effect, base_effect):
    if change is None:
        return "Insufficient data"
    if round(change, 2) == 0:
        return "No net change"
    if round(abs(count_effect) - abs(base_effect), 2) == 0:
        return "Balanced"
    return "Covered count" if abs(count_effect) > abs(base_effect) else "Eligible base"


def _rounded(value):
    return None if value is None else round(value, 2)


def _series(group, periods, readings):
    panel = {}
    for period in periods:
        valid = {}
        for code in group:
            obs = readings.get((code, period))
            if obs is not None:
                valid[code] = obs
        panel[period] = valid
    common = set(group).intersection(*panel.values())
    points = []
    for period, period_rows in panel.items():
        actual, eligible, rate = _totals([period_rows[code] for code in group if code in common])
        points.append({
            "period": period, "numerator": actual, "denominator": eligible,
            "rate_pct": _rounded(rate), "valid_count": len(period_rows),
            "excluded_count": len(group) - len(period_rows),
        })
    effects = (None, None)
    if common and len(points) >= 2:
        effects = decompose(points[0], points[-1])
    return points, sorted(common), effects


def trend_report(selected, mappings, groups, names, periods, observations, margin, *, include_panel=False):
    by_slot = defaultdict(list)
    sources, versions = set(), set()
    for obs in observations:
        by_slot[obs.scheme_id, obs.geography_lgd_code, obs.period].append(obs)
        sources.add(obs.source_id)
        versions.add(obs.dataset_version)
    valid = defaultdict(dict)
    excluded = defaultdict(int)
    for (scheme, code, period), candidates in by_slot.items():
        value, reason = _reading(candidates, mappings[scheme])
        if value is not None:
            valid[scheme][code, period] = value
        else:
            excluded[reason] += 1

    series = []
    reference = None
    for key, codes in groups.items():
        points, matched, effects = _series(codes, periods, valid[selected])
        if reference is None:
            reference = effects
        count, base = effects
        change = count + base if count is not None else None
        diff_count = diff_base = delta = None
        if count is not None and reference[0] is not None:
            diff_count, diff_base = count - reference[0], base - reference[1]
            delta = diff_count + diff_base
        geo = names[key]
        series.append({
            "code": key, "name": geo.name, "state_code": geo.state_code,
            "total_count": len(codes), "matched_count": len(matched),
            "matched_codes": matched, "points": points, "change_pp": _rounded(change),
            "vs_reference_pp": _rounded(delta),
            "numerator_effect_pp": _rounded(count), "denominator_effect_pp": _rounded(base),
            "numerator_vs_reference_pp": _rounded(diff_count),
            "denominator_vs_reference_pp": _rounded(diff_base),
            "driver": _driver(change, count, base),
            "peer_driver": _driver(delta, diff_count, diff_base),
        })

    matrix = []
    for scheme, link in mappings.items():
        target = threshold(link)
        cells = []
        for key, codes in groups.items():
            rows = [valid[scheme][code, periods[-1]] for code in codes if (code, periods[-1]) in valid[scheme]]
            _, _, rate = _totals(rows)
            if rate is None:
                status = "INSUFFICIENT_DATA"
            elif rate >= target:
                status = "SATURATED"
            elif rate >= target - margin:
                status = "NEAR_SATURATION"
            else:
                status = "BELOW_SATURATION"
            history = {}
            if include_panel:
                line, matched, effects = _series(codes, periods, valid[scheme])
                history = {
                    "history": line,
                    "matched_count": len(matched),
                    "matched_codes": matched,
                    "numerator_pp": _rounded(effects[0]),
                    "denominator_pp": _rounded(effects[1]),
                }
            cells.append({
                **history, "code": key, "rate_pct": _rounded(rate), "valid_count": len(rows),
                "total_count": len(codes), "status": status,
            })
        matrix.append({
            "scheme_id": scheme, "scheme_name": link.scheme.scheme_name,
            "kpi_id": link.kpi_id, "threshold_pct": target, "rows": cells,
            "kpi_name": link.kpi.kpi_name,
            "unit": link.kpi.beneficiary_unit,
            "denominator": link.kpi.denominator_definition,
        })
    primary = mappings[selected]
    return {
        "scheme_id": selected, "scheme_name": primary.scheme.scheme_name,
        "kpi_id": primary.kpi_id, "periods": periods, "threshold_pct": threshold(primary),
        "source_ids": sorted(sources), "dataset_versions": sorted(versions),
        "reference_code": series[0]["code"], "series": series, "saturation": matrix,
        "excluded_reports": dict(excluded), "method_version": "matched-ratio-v1",
        "limitations": [
            "Trends use summed counts for only districts with valid reports in every quarter. Missing, flagged and duplicate values are excluded.",
            "Contributions average updating the covered and eligible counts in both orders. Small rounding differences are possible.",
            "The first location is the reference. Changes reflect arithmetic, not causes, impact or forecasts. Population composition may change.",
            "End-quarter saturation includes all valid reports for each scheme. Denominators may differ. Do not subtract across schemes.",
        ],
    }
