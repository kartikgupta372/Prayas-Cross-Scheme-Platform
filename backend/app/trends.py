"""Read-only geographical series with authorization applied before any grouping."""
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload

from app.auth import Principal, assert_geo_scope, get_current_principal, require_dataset_permission
from app.config import get_settings
from app.db import get_db
from app.models import Geography, Observation, SchemeKPI
from app.services.trend_metrics import quarter_range, trend_report

router = APIRouter()


def _selection(db, principal, codes, level):
    restricted = principal.role not in {"central_analyst", "platform_admin"}
    if level == "STATE" and principal.role == "district_viewer":
        raise HTTPException(403, "District access cannot be used to infer state totals.")
    for code in codes:
        if level == "STATE":
            assert_geo_scope(principal, state_code=code)
        else:
            assert_geo_scope(principal, lgd_code=code)
    query = db.query(Geography).filter(Geography.level == level, Geography.lgd_code.in_(codes))
    if restricted:
        query = query.filter(Geography.state_code == principal.assigned_state_code)
    names = {geo.lgd_code: geo for geo in query}
    if len(names) != len(codes):
        raise HTTPException(404, "Location unavailable for this level and scope.")
    groups = {code: [] for code in codes}
    if level == "DISTRICT":
        for code in codes:
            groups[code].append(code)
    else:
        districts = db.query(Geography).filter(
            Geography.level == "DISTRICT", Geography.state_code.in_(codes)
        ).order_by(Geography.lgd_code)
        for district in districts:
            groups[district.state_code].append(district.lgd_code)
    return groups, names


@router.get("/trends")
def trends(
    principal: Annotated[Principal, Depends(get_current_principal)],
    include_panel: bool = False,
    codes: str = Query(min_length=1, max_length=395),
    scheme_id: str = Query("MGNREGA", min_length=1, max_length=64),
    level: Literal["STATE", "DISTRICT"] = "STATE",
    start: str = Query("2025-Q1", pattern=r"^[0-9]{4}-Q[1-4]$"),
    end: str = Query("2025-Q4", pattern=r"^[0-9]{4}-Q[1-4]$"),
    db: Session = Depends(get_db),
):
    """Compare a scheme over the same reporting quarters, keeping the first area as reference."""
    for dataset in ("analytics", "observations"):
        require_dataset_permission(principal, db, dataset_key=dataset, action="read")
    selected = [code.strip().upper() for code in codes.split(",")]
    if not 1 <= len(selected) <= 12 or len(set(selected)) != len(selected) or any(
        not code or len(code) > 32 for code in selected
    ):
        raise HTTPException(422, "Select one to 12 distinct location codes.")
    try:
        periods = quarter_range(start, end)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    groups, names = _selection(db, principal, selected, level)
    mappings = {}
    links = db.query(SchemeKPI).options(
        joinedload(SchemeKPI.kpi), joinedload(SchemeKPI.scheme)
    ).filter_by(is_primary=True).order_by(SchemeKPI.scheme_id)
    for link in links:
        if (
            link.kpi.unit == "%" and link.kpi.periodicity == "QUARTERLY"
            and link.kpi.direction == "HIGHER_IS_BETTER" and link.construct_slot == "coverage"
        ):
            if link.scheme_id in mappings:
                raise HTTPException(409, "Conflicting primary coverage mappings.")
            mappings[link.scheme_id] = link
    if scheme_id not in mappings:
        raise HTTPException(404, "No primary quarterly coverage KPI for this scheme.")
    observations = db.query(Observation).join(
        SchemeKPI,
        (Observation.scheme_id == SchemeKPI.scheme_id) & (Observation.kpi_id == SchemeKPI.kpi_id),
    ).filter(
        SchemeKPI.is_primary.is_(True),
        Observation.period.in_(periods),
        Observation.geography_lgd_code.in_([code for group in groups.values() for code in group]),
        ((Observation.period.in_(periods) if include_panel else Observation.period == end) & Observation.scheme_id.in_(list(mappings)))
        | (Observation.scheme_id == scheme_id),
    )
    return {
        "level": level,
        **trend_report(
            scheme_id, mappings, groups, names, periods, observations,
            get_settings().near_saturation_margin_pct, include_panel=include_panel,
        ),
    }
