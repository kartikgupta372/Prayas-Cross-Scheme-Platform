"""Expanded time panel, including restart and partial database upgrade tests."""

from collections import Counter
from time import perf_counter

from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.db import Base
from app.demo_history import GENERATOR, PERIODS
from app.models import Observation
from app.seed import seed_database


def test_demo_panel_history_is_complete_and_preserves_legacy_rows():
    engine = create_engine("sqlite://")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        start = perf_counter()
        seed_database(db)
        seeded = perf_counter()
        readings = db.query(Observation)
        assert readings.count() == 8 * 155 * 12
        inventory = Counter(
            (row.scheme_id, row.period)
            for row in db.query(Observation.scheme_id, Observation.period)
        )
        assert inventory == {(scheme, quarter): 155 for scheme, _ in inventory for quarter in PERIODS}
        changed = set()
        generated = 0
        sources = {}
        previous = {}
        for item in readings.order_by(Observation.period):
            group = item.scheme_id, item.kpi_id, item.geography_lgd_code
            source = item.source_id, item.dataset_version
            assert sources.setdefault(group, source) == source
            if (item.extra_payload or {}).get("generator") != GENERATOR:
                continue
            assert item.quality_status == "VALID"
            assert 0 <= item.numerator_value <= item.denominator_value
            assert item.value == round(100 * item.numerator_value / item.denominator_value, 2)
            if group in previous:
                delta = round(item.value - previous[group], 2)
                changed.add("increase" if delta > 0.1 else "decline" if delta < -0.1 else "flat")
            previous[group] = item.value
            generated += 1
        assert generated == 8 * 155 * 11 - 3
        assert changed == {"increase", "decline", "flat"}

        key = (db.query(Observation).filter_by(period="2023-Q1").first())
        original = key.value
        match = dict(scheme_id=key.scheme_id, kpi_id=key.kpi_id,
                     geography_lgd_code=key.geography_lgd_code, period=key.period)
        db.delete(key)
        legacy = readings.filter_by(scheme_id="MGNREGA", geography_lgd_code="0812", period="2025-Q1").one()
        assert legacy.value == 88.0
        legacy.value = 87.0
        db.commit()

        seed_database(db)
        assert readings.filter_by(**match).one().value == original
        assert legacy.value == 87.0
        recheck = perf_counter()
        seed_database(db)
        print(f"load {seeded-start:.3f}s, existing demo {perf_counter()-recheck:.3f}s")
        assert readings.count() == 8 * 155 * 12
    engine.dispose()
