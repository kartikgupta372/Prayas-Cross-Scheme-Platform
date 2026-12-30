"""Authorized district-level analytics for a single comparable coverage KPI."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.auth import Principal, assert_geo_scope, get_current_principal, require_dataset_permission
from app.config import get_settings
from app.db import get_db
from app.services.benchmark import SLOTS, compute_benchmarks
from app.services.data_quality import quality_inventory
from app.models import Geography, Observation, SchemeKPI
from app.services.district_analysis import analyze_districts
from app.services.saturation import resolve_saturation_threshold

router = APIRouter()


@router.get("/data-quality")
def data_quality(
    principal: Annotated[Principal, Depends(get_current_principal)],
    period: str = Query("2025-Q4", pattern=r"^[0-9]{4}-Q[1-4]$"),
    scheme_id: str | None = Query(None, max_length=64),
    state_code: str | None = Query(None, max_length=32),
    lgd_code: str | None = Query(None, max_length=32),
    db: Session = Depends(get_db),
):
    """Quarterly primary coverage inventory. Source counts include conflicting versions."""
    require_dataset_permission(principal, db, dataset_key="observations", action="read")
    require_dataset_permission(principal, db, dataset_key="analytics", action="read")
    state_code = state_code.upper() if state_code else None
    assert_geo_scope(principal, state_code=state_code, lgd_code=lgd_code)
    if principal.role not in {"central_analyst", "platform_admin"}:
        state_code = principal.assigned_state_code
    if principal.role == "district_viewer":
        lgd_code = principal.assigned_lgd_code
    if scheme_id is not None and scheme_id not in SLOTS:
        raise HTTPException(404, "No coverage matrix for this scheme.")
    schemes = [scheme_id] if scheme_id else list(SLOTS)
    selection = db.query(Geography).filter(Geography.level == "DISTRICT")
    if state_code:
        selection = selection.filter(Geography.state_code == state_code)
    if lgd_code:
        selection = selection.filter(Geography.lgd_code == lgd_code)
    districts = selection.order_by(Geography.lgd_code).all()
    if lgd_code and not districts:
        raise HTTPException(404, "District unavailable in this selection.")
    records = db.query(Observation, SchemeKPI).join(
        SchemeKPI, (SchemeKPI.scheme_id == Observation.scheme_id)
        & (SchemeKPI.kpi_id == Observation.kpi_id)
    ).filter(
        Observation.scheme_id.in_(schemes),
        Observation.geography_lgd_code.in_([district.lgd_code for district in districts]),
        SchemeKPI.is_primary.is_(True),
    )
    matched = ((obs, link) for obs, link in records if obs.kpi_id == SLOTS[obs.scheme_id][0])
    return {
        "state_code": state_code,
        "lgd_code": lgd_code,
        "scheme_ids": schemes,
        **quality_inventory(districts, schemes, matched, period),
    }


@router.get("/benchmarks")
def benchmarks(
    principal: Annotated[Principal, Depends(get_current_principal)],
    period: str = Query("2025-Q4", pattern=r"^[0-9]{4}-Q[1-4]$"),
    state_code: str | None = Query(None, max_length=32),
    min_weight_coverage: float = Query(get_settings().min_benchmark_weight_coverage, gt=0, le=1),
    weights: str | None = Query(None, pattern=r"^[1-9][0-9]{0,3}(,[1-9][0-9]{0,3}){3}$"),
    db: Session = Depends(get_db),
):
    """Weights follow the versioned MGNREGA, PMAY-G, JJM, PM-KISAN order."""
    require_dataset_permission(principal, db, dataset_key="analytics", action="read")
    selected = state_code.upper() if state_code else None
    assert_geo_scope(principal, state_code=selected)
    national = principal.role in {"central_analyst", "platform_admin"}
    geos = db.query(Geography).filter(Geography.level == "DISTRICT")
    if not national:
        geos = geos.filter(Geography.state_code == principal.assigned_state_code)
        if principal.role == "district_viewer":
            geos = geos.filter(Geography.lgd_code == principal.assigned_lgd_code)
        selected = principal.assigned_state_code
    districts = geos.order_by(Geography.lgd_code).all()
    records = db.query(Observation, SchemeKPI).join(
        SchemeKPI, (SchemeKPI.scheme_id == Observation.scheme_id)
        & (SchemeKPI.kpi_id == Observation.kpi_id)
    ).filter(
        Observation.period == period,
        Observation.scheme_id.in_(list(SLOTS)),
        Observation.geography_lgd_code.in_([district.lgd_code for district in districts]),
        SchemeKPI.is_primary.is_(True),
    ).all()
    matched = [(obs, link) for obs, link in records if obs.kpi_id == SLOTS[obs.scheme_id][0]]
    priorities = {key: slot[3] for key, slot in SLOTS.items()}
    if weights:
        priorities = dict(zip(SLOTS, map(int, weights.split(",")), strict=True))
    return {
        "period": period,
        "state_code": selected,
        **compute_benchmarks(districts, matched, priorities, min_weight_coverage, national, selected),
    }


@router.get("/district-analysis")
def district_analysis(
    principal: Annotated[Principal, Depends(get_current_principal)],
    scheme_id: str = Query("MGNREGA", min_length=1, max_length=64),
    kpi_id: str | None = Query(None, max_length=64),
    period: str = Query("2025-Q4", max_length=32),
    state_code: str | None = Query(None, max_length=32),
    db: Session = Depends(get_db),
):
    require_dataset_permission(principal, db, dataset_key="analytics", action="read")
    state_code = state_code.upper() if state_code else None
    assert_geo_scope(principal, state_code=state_code)
    if principal.role in {"state_data_contributor", "state_analyst", "district_viewer"}:
        state_code = principal.assigned_state_code
    selection = db.query(SchemeKPI).filter(SchemeKPI.scheme_id == scheme_id)
    if kpi_id is None:
        selection = selection.filter(SchemeKPI.is_primary.is_(True))
    else:
        selection = selection.filter(SchemeKPI.kpi_id == kpi_id)
    mapping = selection.first()
    if mapping is None:
        raise HTTPException(404, "No matching scheme and KPI mapping.")
    kpi = mapping.kpi
    if kpi.unit != "%" or kpi.direction != "HIGHER_IS_BETTER":
        raise HTTPException(422, "Choose a higher-is-better coverage percentage.")

    query = db.query(Observation, Geography).join(
        Geography, Observation.geography_lgd_code == Geography.lgd_code
    ).filter(
        Geography.level == "DISTRICT",
        Observation.scheme_id == scheme_id,
        Observation.kpi_id == kpi.kpi_id,
        Observation.period == period,
    )
    if state_code:
        query = query.filter(Geography.state_code == state_code)
    if principal.role == "district_viewer":
        query = query.filter(Geography.lgd_code == principal.assigned_lgd_code)
    records = query.order_by(Geography.lgd_code, Observation.observation_id).all()
    threshold = resolve_saturation_threshold(
        kpi_threshold=kpi.saturation_threshold_pct,
        scheme_threshold=mapping.scheme.saturation_threshold_pct,
    )
    return {
        "scheme_id": scheme_id,
        "scheme_sector": mapping.scheme.sector,
        "kpi_id": kpi.kpi_id,
        "kpi_category": kpi.category,
        "period": period,
        "state_code": state_code,
        **analyze_districts(records, threshold),
    }
