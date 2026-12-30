"""Quality inventory for a pre-scoped collection of quarterly primary KPIs."""

import re
from collections import Counter, defaultdict

from app.services.benchmark import SLOTS, measurement_issue


def quality_inventory(districts, schemes, records, period):
    """Partition each expected district/scheme slot into exactly one status."""
    readings = defaultdict(list)
    latest = {}
    sources = Counter()
    periods = Counter()
    for obs, mapping in records:
        if not re.fullmatch(r"[0-9]{4}-Q[1-4]", obs.period):
            continue
        key = (obs.geography_lgd_code, obs.scheme_id)
        periods[obs.period] += 1
        if obs.period <= period:
            latest[key] = max(latest.get(key, ""), obs.period)
        if obs.period == period:
            readings[key].append((obs, mapping))
            sources[(obs.source_id, obs.dataset_version)] += 1

    totals = dict.fromkeys(
        ("expected_count", "valid_count", "duplicate_count", "missing_count", "flagged_count", "stale_count"),
        0,
    )
    rows = []
    for geo in districts:
        counts = dict.fromkeys(totals, 0)
        counts["expected_count"] = len(schemes)
        last = []
        for scheme in schemes:
            key = (geo.lgd_code, scheme)
            if key in latest:
                last.append(latest[key])
            matches = readings[key]
            if not matches:
                counts["stale_count" if key in latest else "missing_count"] += 1
            elif len(matches) > 1:
                counts["duplicate_count"] += 1
            else:
                obs, mapping = matches[0]
                if obs.value is None or obs.numerator_value is None or obs.denominator_value is None:
                    counts["missing_count"] += 1
                elif measurement_issue(obs, mapping, *SLOTS[scheme][1:3]):
                    counts["flagged_count"] += 1
                else:
                    counts["valid_count"] += 1
        rows.append({
            **counts,
            "lgd_code": geo.lgd_code,
            "district_name": geo.name,
            "state_code": geo.state_code,
            "latest_period": max(last, default=None),
        })
        for field, count in counts.items():
            totals[field] += count
    return {
        **totals,
        "period": period,
        "periods": sorted(periods, reverse=True),
        "period_inventory": [{"period": key, "count": periods[key]} for key in sorted(periods, reverse=True)],
        "sources": [
            {"source_id": source, "dataset_version": version, "count": count}
            for (source, version), count in sorted(sources.items())
        ],
        "districts": rows,
    }
