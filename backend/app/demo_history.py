"""Backfill 11 quarters in the isolated synthetic national panel only.

These scenarios model variation in reported quarterly coverage. They are not
official historical readings or beneficiary histories. The original Q4 rows
remain unchanged, including the missing report and over-reporting exception.
"""
from hashlib import sha256

from sqlalchemy.orm import Session

from app.demo_expansion import SOURCE
from app.models import Observation

PERIODS = tuple(f"{year}-Q{quarter}" for year in (2023, 2024, 2025) for quarter in range(1, 5))
GENERATOR = "history-v1"


def _series(anchor):
    """Work backwards from a demo reading. A stable digest avoids hash randomization."""
    key = f"{GENERATOR}:{anchor.scheme_id}:{anchor.kpi_id}:{anchor.geography_lgd_code}"
    seed = sha256(key.encode()).digest()
    # The last quarter's missing or impossible measurement remains unknown.
    # Use an independent scenario for prior quarters, never a peer imputation.
    value = anchor.value
    if value is None or not 0 <= value <= 100:
        value = 58 + seed[2] % 36
    denominator = int(anchor.denominator_value or 10000)
    profile = seed[0] % 4
    slope = 0.35 + (seed[1] % 130) / 100
    for lag in range(1, len(PERIODS)):
        # Eligible populations change gradually by reporting quarter.
        denominator = max(100, round(denominator * (1 + ((seed[lag + 2] % 19) - 11) / 1000)))
        noise = ((seed[lag + 14] % 21) - 10) / 10
        if profile == 0:
            change = slope + noise * 0.55
        elif profile == 1:
            change = 0 if lag <= 4 else slope + noise * 0.25
        elif profile == 2:
            change = -2.75 if lag in (2, 7) else slope + noise * 0.45
        else:
            change = 0.2 + noise * 1.6
        value = min(99.85, max(2.0, value - change))
        numerator = round(denominator * value / 100)
        yield PERIODS[-1 - lag], numerator, denominator


def expand_history(db: Session) -> None:
    """Keep all loaded versions, backfilling only genuinely absent district quarters."""
    anchors = db.query(Observation).filter(
        Observation.period == PERIODS[-1],
        ((Observation.source_id == "SYNTHETIC_SEED") & (Observation.dataset_version == "v1.0"))
        | ((Observation.source_id == SOURCE) & (Observation.dataset_version == "geo-v2")),
    ).all()
    if not any(row.source_id == SOURCE for row in anchors):
        return
    existing = set(db.query(
        Observation.scheme_id, Observation.kpi_id, Observation.geography_lgd_code,
        Observation.period,
    ).filter(Observation.period.in_(PERIODS[:-1])).all())
    generated = []
    for anchor in anchors:
        for period, numerator, denominator in _series(anchor):
            key = (anchor.scheme_id, anchor.kpi_id, anchor.geography_lgd_code, period)
            if key in existing:
                continue
            existing.add(key)
            generated.append({
                "scheme_id": anchor.scheme_id,
                "kpi_id": anchor.kpi_id,
                "geography_lgd_code": anchor.geography_lgd_code,
                "period": period,
                "periodicity": "QUARTERLY",
                "value": round(100 * numerator / denominator, 2),
                "numerator_value": numerator,
                "denominator_value": denominator,
                "unit": "%",
                "source_id": anchor.source_id,
                "dataset_version": anchor.dataset_version,
                "quality_status": "VALID",
                "extra_payload": {"generator": GENERATOR},
            })
    if generated:
        db.execute(Observation.__table__.insert(), generated)
