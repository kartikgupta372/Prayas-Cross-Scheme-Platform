"""PRAYAS Scheme Intelligence — Clean Phase-wise FastAPI Application.

Exposes:
  - Phase 1: Schema, Auth/RBAC, Flexible Zero-Preassumption Ingestion, Approvals & Audit
  - Phase 2: Deterministic KPI Comparability Gates & Scheme Relationship Engine
  - Phase 3: Saturation Point (1a), Risk Factor (1b), Overperformers (1c) & Gap Analysis
  - Phase 4: Time-Aware Linear Trend Baseline Forecasting with Uncertainty Range
"""

from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Annotated, Any

from fastapi import Depends, FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.auth import (
    Principal,
    assert_geo_scope,
    create_access_token,
    get_current_principal,
    require_roles,
)
from app.config import get_settings
from app.db import SessionLocal, get_db, init_db
from app.models import (
    AuditEvent,
    DataSubmission,
    Geography,
    KPI,
    Observation,
    Scheme,
    SchemeKPI,
    User,
)
from app.seed import seed_database
from app.services.audit import record_audit_event
from app.services.comparability import (
    evaluate_kpi_compatibility,
    evaluate_scheme_relationship,
)
from app.services.forecasting import forecast_series
from app.services.ingestion import publish_validated_rows, validate_submission_rows
from app.services.saturation import (
    compute_saturation_report,
    evaluate_district_saturation,
    resolve_saturation_threshold,
)

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    with SessionLocal() as db:
        seed_database(db)
    yield


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Request Schemas
# ---------------------------------------------------------------------------
class DemoLoginRequest(BaseModel):
    username: str = "admin"


class SubmissionRequest(BaseModel):
    source_id: str = Field(..., min_length=1)
    dataset_version: str = Field(..., min_length=1)
    rows: list[dict[str, Any]] = Field(..., min_length=1)


class ReviewRequest(BaseModel):
    notes: str | None = None


# ---------------------------------------------------------------------------
# Health
# ---------------------------------------------------------------------------
@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "app": settings.app_name,
        "version": settings.app_version,
        "data_label": "SYNTHETIC_DEMO_DATA",
    }


# ---------------------------------------------------------------------------
# Phase 1: Authentication & RBAC
# ---------------------------------------------------------------------------
@app.post(f"{settings.api_prefix}/auth/demo-token")
def issue_demo_token(req: DemoLoginRequest, db: Session = Depends(get_db)):
    if not settings.allow_demo_role_switch:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Demo role switching is disabled.",
        )
    user = db.query(User).filter(User.username == req.username).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Demo user '{req.username}' not found.",
        )
    principal = Principal(
        user_id=user.user_id,
        full_name=user.full_name,
        role=user.role,
        assigned_state_code=user.assigned_state_code,
        assigned_lgd_code=user.assigned_lgd_code,
        is_demo=True,
    )
    token = create_access_token(principal)
    record_audit_event(
        db,
        actor_id=user.user_id,
        actor_role=user.role,
        action="DEMO_LOGIN",
        resource_type="auth",
        resource_id=user.user_id,
    )
    return {"access_token": token, "token_type": "bearer", "principal": principal}


@app.get(f"{settings.api_prefix}/auth/me")
def get_me(principal: Annotated[Principal, Depends(get_current_principal)]):
    return principal


# ---------------------------------------------------------------------------
# Phase 1: Reference Catalog (Schemes, KPIs, Geographies, Observations)
# ---------------------------------------------------------------------------
@app.get(f"{settings.api_prefix}/schemes")
def list_schemes(db: Session = Depends(get_db)):
    schemes = db.query(Scheme).order_by(Scheme.scheme_id).all()
    return [
        {
            "scheme_id": s.scheme_id,
            "scheme_name": s.scheme_name,
            "ministry": s.ministry,
            "sector": s.sector,
            "benefit_type": s.benefit_type,
            "target_population": s.target_population,
            "beneficiary_unit": s.beneficiary_unit,
            "saturation_threshold_pct": s.saturation_threshold_pct,
            "status": s.status,
            "source_system": s.source_system,
        }
        for s in schemes
    ]


@app.get(f"{settings.api_prefix}/kpis")
def list_kpis(db: Session = Depends(get_db)):
    kpis = db.query(KPI).order_by(KPI.kpi_id).all()
    return [
        {
            "kpi_id": k.kpi_id,
            "kpi_name": k.kpi_name,
            "category": k.category,
            "unit": k.unit,
            "beneficiary_unit": k.beneficiary_unit,
            "numerator_definition": k.numerator_definition,
            "denominator_definition": k.denominator_definition,
            "periodicity": k.periodicity,
            "saturation_threshold_pct": k.saturation_threshold_pct,
        }
        for k in kpis
    ]


@app.get(f"{settings.api_prefix}/geographies")
def list_geographies(
    level: str | None = None,
    state_code: str | None = None,
    db: Session = Depends(get_db),
):
    q = db.query(Geography)
    if level:
        q = q.filter(Geography.level == level.upper())
    if state_code:
        q = q.filter(Geography.state_code == state_code.upper())
    geos = q.order_by(Geography.lgd_code).all()
    return [
        {
            "lgd_code": g.lgd_code,
            "name": g.name,
            "level": g.level,
            "parent_lgd_code": g.parent_lgd_code,
            "state_code": g.state_code,
            "is_synthetic": g.is_synthetic,
        }
        for g in geos
    ]


@app.get(f"{settings.api_prefix}/observations")
def list_observations(
    scheme_id: str | None = None,
    kpi_id: str | None = None,
    lgd_code: str | None = None,
    period: str | None = None,
    db: Session = Depends(get_db),
):
    q = db.query(Observation)
    if scheme_id:
        q = q.filter(Observation.scheme_id == scheme_id)
    if kpi_id:
        q = q.filter(Observation.kpi_id == kpi_id)
    if lgd_code:
        q = q.filter(Observation.geography_lgd_code == lgd_code)
    if period:
        q = q.filter(Observation.period == period)
    rows = q.order_by(Observation.observation_id.desc()).limit(200).all()
    return [
        {
            "observation_id": o.observation_id,
            "scheme_id": o.scheme_id,
            "kpi_id": o.kpi_id,
            "geography_lgd_code": o.geography_lgd_code,
            "period": o.period,
            "value": o.value,
            "numerator_value": o.numerator_value,
            "denominator_value": o.denominator_value,
            "unit": o.unit,
            "source_id": o.source_id,
            "dataset_version": o.dataset_version,
            "quality_status": o.quality_status,
            "quality_flags": o.quality_flags,
            "extra_payload": o.extra_payload,
        }
        for o in rows
    ]


# ---------------------------------------------------------------------------
# Phase 1: Flexible Ingestion, Approvals & Audit
# ---------------------------------------------------------------------------
@app.post(f"{settings.api_prefix}/data-submissions", status_code=status.HTTP_201_CREATED)
def create_submission(
    req: SubmissionRequest,
    principal: Annotated[
        Principal,
        Depends(
            require_roles(
                "platform_admin", "central_analyst", "state_data_contributor"
            )
        ),
    ],
    db: Session = Depends(get_db),
):
    report = validate_submission_rows(db, req.rows)
    sub = DataSubmission(
        source_id=req.source_id,
        dataset_version=req.dataset_version,
        status="PENDING_REVIEW",
        row_count=report["row_count"],
        valid_row_count=report["valid_row_count"],
        flagged_row_count=report["flagged_row_count"],
        rejected_row_count=report["rejected_row_count"],
        raw_payload=req.rows,
        validation_report=report,
        submitted_by=principal.user_id,
        submitted_role=principal.role,
    )
    db.add(sub)
    db.commit()
    db.refresh(sub)

    record_audit_event(
        db,
        actor_id=principal.user_id,
        actor_role=principal.role,
        action="DATA_SUBMISSION_CREATED",
        resource_type="data_submission",
        resource_id=str(sub.submission_id),
        details={
            "source_id": req.source_id,
            "dataset_version": req.dataset_version,
            "row_count": report["row_count"],
            "valid": report["valid_row_count"],
            "flagged": report["flagged_row_count"],
            "rejected": report["rejected_row_count"],
        },
    )
    return {
        "submission_id": sub.submission_id,
        "status": sub.status,
        "validation_summary": {
            "row_count": report["row_count"],
            "valid_row_count": report["valid_row_count"],
            "flagged_row_count": report["flagged_row_count"],
            "rejected_row_count": report["rejected_row_count"],
        },
        "validation_report": report,
    }


@app.get(f"{settings.api_prefix}/data-submissions")
def list_submissions(
    principal: Annotated[Principal, Depends(get_current_principal)],
    db: Session = Depends(get_db),
):
    subs = (
        db.query(DataSubmission)
        .order_by(DataSubmission.submission_id.desc())
        .limit(50)
        .all()
    )
    return [
        {
            "submission_id": s.submission_id,
            "source_id": s.source_id,
            "dataset_version": s.dataset_version,
            "status": s.status,
            "row_count": s.row_count,
            "valid_row_count": s.valid_row_count,
            "flagged_row_count": s.flagged_row_count,
            "rejected_row_count": s.rejected_row_count,
            "submitted_by": s.submitted_by,
            "reviewed_by": s.reviewed_by,
            "created_at": s.created_at.isoformat(),
        }
        for s in subs
    ]


@app.post(f"{settings.api_prefix}/data-submissions/{{submission_id}}/approve")
def approve_submission(
    submission_id: int,
    req: ReviewRequest,
    principal: Annotated[
        Principal,
        Depends(require_roles("platform_admin", "central_analyst", "state_analyst")),
    ],
    db: Session = Depends(get_db),
):
    sub = db.query(DataSubmission).filter(DataSubmission.submission_id == submission_id).first()
    if not sub:
        raise HTTPException(status_code=404, detail="Submission not found.")
    if sub.status != "PENDING_REVIEW":
        raise HTTPException(
            status_code=409,
            detail=f"Submission is in status '{sub.status}' and cannot be approved.",
        )

    inserted = publish_validated_rows(
        db,
        sub.validation_report or {"rows": []},
        source_id=sub.source_id,
        dataset_version=sub.dataset_version,
    )
    sub.status = "PUBLISHED"
    sub.reviewed_by = principal.user_id
    sub.review_notes = req.notes
    sub.reviewed_at = datetime.now(timezone.utc)
    db.commit()

    record_audit_event(
        db,
        actor_id=principal.user_id,
        actor_role=principal.role,
        action="DATA_SUBMISSION_APPROVED",
        resource_type="data_submission",
        resource_id=str(submission_id),
        details={"published_observations": inserted},
    )
    return {
        "submission_id": sub.submission_id,
        "status": sub.status,
        "published_observations": inserted,
    }


@app.get(f"{settings.api_prefix}/audit-events")
def list_audit_events(
    principal: Annotated[
        Principal,
        Depends(require_roles("platform_admin", "central_analyst", "state_analyst")),
    ],
    db: Session = Depends(get_db),
):
    events = db.query(AuditEvent).order_by(AuditEvent.event_id.desc()).limit(100).all()
    return [
        {
            "event_id": e.event_id,
            "actor_id": e.actor_id,
            "actor_role": e.actor_role,
            "action": e.action,
            "resource_type": e.resource_type,
            "resource_id": e.resource_id,
            "outcome": e.outcome,
            "details": e.details,
            "created_at": e.created_at.isoformat(),
        }
        for e in events
    ]


# ---------------------------------------------------------------------------
# Phase 2: KPI Comparability & Scheme Relationship Engine
# ---------------------------------------------------------------------------
@app.get(f"{settings.api_prefix}/comparisons/kpis")
def compare_kpis(
    kpi_a: str = Query(...),
    kpi_b: str = Query(...),
    db: Session = Depends(get_db),
):
    a = db.query(KPI).filter(KPI.kpi_id == kpi_a).first()
    b = db.query(KPI).filter(KPI.kpi_id == kpi_b).first()
    if not a or not b:
        raise HTTPException(status_code=404, detail="One or both KPIs not found.")
    return evaluate_kpi_compatibility(a, b)


@app.get(f"{settings.api_prefix}/relationships")
def list_relationships(db: Session = Depends(get_db)):
    schemes = db.query(Scheme).order_by(Scheme.scheme_id).all()
    kpis_by_id = {k.kpi_id: k for k in db.query(KPI).all()}
    scheme_kpis: dict[str, list[KPI]] = {s.scheme_id: [] for s in schemes}
    for m in db.query(SchemeKPI).all():
        if m.kpi_id in kpis_by_id and m.scheme_id in scheme_kpis:
            scheme_kpis[m.scheme_id].append(kpis_by_id[m.kpi_id])

    edges = []
    for i in range(len(schemes)):
        for j in range(i + 1, len(schemes)):
            sa, sb = schemes[i], schemes[j]
            kpi_pairs = [
                evaluate_kpi_compatibility(ka, kb)
                for ka in scheme_kpis[sa.scheme_id]
                for kb in scheme_kpis[sb.scheme_id]
            ]
            edges.append(evaluate_scheme_relationship(sa, sb, kpi_pairs))

    return {
        "nodes": [
            {
                "scheme_id": s.scheme_id,
                "scheme_name": s.scheme_name,
                "sector": s.sector,
                "ministry": s.ministry,
                "beneficiary_unit": s.beneficiary_unit,
                "saturation_threshold_pct": s.saturation_threshold_pct,
            }
            for s in schemes
        ],
        "edges": edges,
        "method_version": "rule-engine-v1.0",
    }


# ---------------------------------------------------------------------------
# Phase 3: Saturation Point (1a), Risk Factor (1b), Overperformers (1c) & Gap
# ---------------------------------------------------------------------------
@app.get(f"{settings.api_prefix}/saturation")
def get_saturation_report(
    scheme_id: str = Query("MGNREGA"),
    kpi_id: str | None = None,
    state_code: str | None = None,
    period: str = Query("2025-Q4"),
    threshold_pct: float | None = Query(None, ge=0.0, le=100.0),
    db: Session = Depends(get_db),
):
    scheme = db.query(Scheme).filter(Scheme.scheme_id == scheme_id).first()
    if not scheme:
        raise HTTPException(status_code=404, detail=f"Scheme '{scheme_id}' not found.")

    kpi_obj = None
    if kpi_id:
        kpi_obj = db.query(KPI).filter(KPI.kpi_id == kpi_id).first()
    else:
        primary = (
            db.query(SchemeKPI)
            .filter(SchemeKPI.scheme_id == scheme_id, SchemeKPI.is_primary.is_(True))
            .first()
        )
        if primary:
            kpi_obj = db.query(KPI).filter(KPI.kpi_id == primary.kpi_id).first()

    if not kpi_obj:
        raise HTTPException(status_code=404, detail=f"No KPI found for scheme '{scheme_id}'.")

    effective_threshold = (
        threshold_pct
        if threshold_pct is not None
        else resolve_saturation_threshold(
            kpi_threshold=kpi_obj.saturation_threshold_pct,
            scheme_threshold=scheme.saturation_threshold_pct,
        )
    )

    geos = {g.lgd_code: g for g in db.query(Geography).all()}
    obs_list = (
        db.query(Observation)
        .filter(
            Observation.scheme_id == scheme_id,
            Observation.kpi_id == kpi_obj.kpi_id,
            Observation.period == period,
        )
        .all()
    )

    records = []
    for o in obs_list:
        g = geos.get(o.geography_lgd_code)
        records.append(
            evaluate_district_saturation(
                lgd_code=o.geography_lgd_code,
                district_name=g.name if g else o.geography_lgd_code,
                state_code=g.state_code if g else None,
                scheme_id=scheme_id,
                kpi_id=kpi_obj.kpi_id,
                period=period,
                coverage_pct=o.value,
                numerator_value=o.numerator_value,
                denominator_value=o.denominator_value,
                saturation_threshold_pct=effective_threshold,
            )
        )

    report = compute_saturation_report(
        records,
        state_code=state_code.upper() if state_code else None,
        saturation_threshold_pct=effective_threshold,
    )
    report["scheme_id"] = scheme.scheme_id
    report["scheme_name"] = scheme.scheme_name
    report["kpi_id"] = kpi_obj.kpi_id
    report["kpi_name"] = kpi_obj.kpi_name
    report["period"] = period
    report["unit"] = kpi_obj.unit
    report["denominator_definition"] = kpi_obj.denominator_definition
    report["data_label"] = "SYNTHETIC_DEMO_DATA"
    return report


# ---------------------------------------------------------------------------
# Phase 4: Transparent Baseline Forecasting
# ---------------------------------------------------------------------------
@app.get(f"{settings.api_prefix}/predictions")
def get_predictions(
    scheme_id: str = Query("MGNREGA"),
    kpi_id: str = Query("HH_COVERAGE_PCT"),
    lgd_code: str = Query("0812"),
    horizon: int = Query(2, ge=1, le=8),
    db: Session = Depends(get_db),
):
    obs = (
        db.query(Observation)
        .filter(
            Observation.scheme_id == scheme_id,
            Observation.kpi_id == kpi_id,
            Observation.geography_lgd_code == lgd_code,
        )
        .order_by(Observation.period.asc())
        .all()
    )
    history = [{"period": o.period, "value": o.value} for o in obs]
    result = forecast_series(history, horizon=horizon)
    result["scheme_id"] = scheme_id
    result["kpi_id"] = kpi_id
    result["lgd_code"] = lgd_code
    result["history"] = history
    result["data_label"] = "SYNTHETIC_DEMO_DATA"
    return result
