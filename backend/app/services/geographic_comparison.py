"""Calculate paired, role-scoped scheme rates without pooling beneficiary types."""
from collections import defaultdict

from fastapi import HTTPException
from sqlalchemy.orm import Session, joinedload

from app.models import Geography, Observation, SchemeKPI
from app.services.benchmark import measurement_issue
from app.services.comparability import evaluate_kpi_compatibility


def _primary(db: Session, scheme_id: str) -> SchemeKPI:
    mapping = db.query(SchemeKPI).options(
        joinedload(SchemeKPI.scheme), joinedload(SchemeKPI.kpi)
    ).filter_by(scheme_id=scheme_id, is_primary=True).one_or_none()
    if not mapping:
        raise HTTPException(404, "No primary KPI found for that scheme.")
    kpi = mapping.kpi
    if kpi.unit != "%" or kpi.periodicity != "QUARTERLY" or kpi.direction != "HIGHER_IS_BETTER":
        raise HTTPException(422, "Select quarterly, higher-is-better percentage indicators.")
    return mapping


def _reading(records, mapping):
    if len(records) > 1:
        return None, "DUPLICATE"
    if not records:
        return None, "MISSING"
    obs = records[0]
    if None in (obs.value, obs.numerator_value, obs.denominator_value):
        return None, "MISSING"
    if measurement_issue(obs, mapping, mapping.scheme.beneficiary_unit, mapping.kpi.denominator_definition):
        return None, "FLAGGED"
    return obs, "VALID"


def _rate(rows):
    if not rows:
        return None
    return round(100 * sum(r.numerator_value for r in rows) / sum(r.denominator_value for r in rows), 2)


def geographic_comparison(db: Session, scheme_a, scheme_b, period, state_code, district_code):
    if scheme_a == scheme_b:
        raise HTTPException(422, "Choose two distinct schemes.")
    a, b = _primary(db, scheme_a), _primary(db, scheme_b)
    gate = evaluate_kpi_compatibility(a.kpi, b.kpi)
    allowed = gate["allow_subtraction"]
    geos = db.query(Geography).filter_by(level="DISTRICT")
    if state_code:
        geos = geos.filter_by(state_code=state_code)
    if district_code:
        geos = geos.filter_by(lgd_code=district_code)
    districts = geos.order_by(Geography.name, Geography.lgd_code).all()
    if state_code and not districts:
        raise HTTPException(404, "No districts available for this scope.")
    by_state = defaultdict(list)
    for geo in districts:
        by_state[geo.state_code].append(geo)
    names = {g.lgd_code: g.name for g in db.query(Geography).filter(
        Geography.lgd_code.in_(list(by_state))
    )}
    query = db.query(Observation).filter(
        Observation.period == period,
        Observation.geography_lgd_code.in_(geos.with_entities(Geography.lgd_code)),
        ((Observation.scheme_id == scheme_a) & (Observation.kpi_id == a.kpi_id))
        | ((Observation.scheme_id == scheme_b) & (Observation.kpi_id == b.kpi_id)),
    )
    records = defaultdict(list)
    sources, versions = set(), set()
    for obs in query:
        records[obs.geography_lgd_code, obs.scheme_id].append(obs)
        sources.add(obs.source_id)
        versions.add(obs.dataset_version)

    def result(code, name, state, rate_a, rate_b, matched, total, status):
        gap = None
        if allowed and rate_a is not None and rate_b is not None:
            gap = round(rate_a - rate_b, 2)
        return dict(code=code, name=name, state_code=state, rate_a=rate_a, rate_b=rate_b,
                    paired_count=matched, total_count=total, gap_pp=gap, status=status)

    states, rows = [], []
    for state, group in by_state.items():
        left, right = [], []
        for geo in group:
            code = geo.lgd_code
            x, issue_a = _reading(records[code, scheme_a], a)
            y, issue_b = _reading(records[code, scheme_b], b)
            paired = x is not None and y is not None
            if paired:
                left.append(x)
                right.append(y)
            status = next((label for label in ("DUPLICATE", "FLAGGED", "MISSING")
                           if label in (issue_a, issue_b)), "PAIRED")
            rows.append(result(code, geo.name, state, x.value if x else None, y.value if y else None,
                               int(paired), 1, status))
        count = len(left)
        status = "COMPLETE" if count == len(group) else "PARTIAL" if count else "NO_PAIRS"
        states.append(result(state, names.get(state, state), state, _rate(left), _rate(right),
                             count, len(group), status))
    return {
        "scheme_a": scheme_a, "scheme_b": scheme_b, "period": period,
        "state_code": state_code, "compatibility_class": gate["compatibility_class"],
        "allow_subtraction": allowed, "reasons": gate["reasons"],
        "states": sorted(states, key=lambda row: row["name"]), "districts": rows,
        "source_ids": sorted(sources), "dataset_versions": sorted(versions),
    }
