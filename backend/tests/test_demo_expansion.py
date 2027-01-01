"""Synthetic geography panel and local upgrades."""
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.db import Base
from app.demo_expansion import EXTRA, SOURCE
from app.models import Geography, Observation, Scheme
from app.seed import seed_database


def test_national_seed_is_repeatable_and_preserves_legacy_readings():
    engine = create_engine("sqlite://")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        seed_database(db)
        states = {g.lgd_code for g in db.query(Geography).filter_by(level="STATE")}
        districts = {g.lgd_code: g for g in db.query(Geography).filter_by(level="DISTRICT")}
        assert len(states) == 36
        assert len(districts) == 155
        assert {g.parent_lgd_code for g in districts.values()} == states
        assert db.query(Scheme).count() == 8
        for scheme in EXTRA:
            rows = db.query(Observation).filter_by(scheme_id=scheme, period="2025-Q4").all()
            assert {row.geography_lgd_code for row in rows} == set(districts)
            assert all(row.source_id == SOURCE and 0 < row.numerator_value <= row.denominator_value
                       and row.value == round(100 * row.numerator_value / row.denominator_value, 2)
                       for row in rows)
        readings = db.query(Observation).filter_by(period="2025-Q4")
        expected = len(districts) * 8
        assert readings.count() == expected
        original = readings.filter_by(geography_lgd_code="0812").filter(
            Observation.scheme_id.notin_(EXTRA)
        ).first()
        original.value = 45.75
        sample = db.query(Observation).filter_by(source_id=SOURCE).first()
        key = (sample.scheme_id, sample.geography_lgd_code)
        value = sample.value
        db.delete(sample)
        db.commit()
        seed_database(db)
        seed_database(db)
        assert original.value == 45.75
        assert readings.count() == expected
        assert readings.filter_by(scheme_id=key[0], geography_lgd_code=key[1]).one().value == value
    engine.dispose()
