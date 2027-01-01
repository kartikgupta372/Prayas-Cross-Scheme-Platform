"""PRAYAS Scheme Intelligence — Clean Phase-wise FastAPI Application.

Exposes:
  - Phase 1: Schema, Auth/RBAC, Flexible Zero-Preassumption Ingestion, Approvals & Audit
  - Phase 2: Deterministic KPI Comparability Gates & Scheme Relationship Engine
  - Phase 3: Saturation Point (1a), Risk Factor (1b), Overperformers (1c) & Gap Analysis
  - Phase 4: Time-Aware Linear Trend Baseline Forecasting with Uncertainty Range
"""

from collections import Counter
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Annotated, Any, Literal
from uuid import uuid4

from fastapi import Depends, FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.auth import (
    Principal,
    VALID_ROLES,
    assert_geo_scope,
    create_access_token,
    get_current_principal,
    require_dataset_permission,
    require_roles,
)
from app.config import get_settings
from app.district_analysis import router as district_analysis_router
from app.trends import router as trends_router
from app.model_evaluation import router as model_evaluation_router
from app.db import SessionLocal, get_db, init_db
from app.models import (
    AuditEvent,
    DataSubmission,
    DatasetPermission,
    Geography,
    KPI,
    Observation,
    Scheme,
    SchemeKPI,
    User,
)
from app.onboarding import router as onboarding_router
from app.seed import DEMO_ACCOUNTS, is_demo_account, seed_database
from app.services.audit import record_audit_event
from app.services.comparability import (
    evaluate_kpi_compatibility,
    evaluate_scheme_relationship,
)
from app.services.forecasting import forecast_series
from app.services.geographic_comparison import geographic_comparison
from app.services.ingestion import publish_validated_rows, validate_submission_rows
from app.services.saturation import (
    compute_saturation_report,
    evaluate_district_saturation,
    resolve_saturation_threshold,
)

settings = get_settings()
PERMISSION_DATASETS = {"catalog", "observations", "analytics", "audit"}
READ_ONLY_DATASETS = ("catalog", "observations", "analytics")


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

app.include_router(onboarding_router, prefix=settings.api_prefix)
app.include_router(district_analysis_router, prefix=settings.api_prefix)
app.include_router(trends_router, prefix=settings.api_prefix)
app.include_router(model_evaluation_router, prefix=settings.api_prefix)


app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Request Schemas
# ---------------------------------------------------------------------------
class DemoLoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=128)


class SubmissionRequest(BaseModel):
    source_id: str = Field(min_length=1, max_length=128, pattern=r"\S")
    dataset_version: str = Field(min_length=1, max_length=64, pattern=r"\S")
    rows: list[dict[str, Any]] = Field(..., min_length=1)


class ReviewRequest(BaseModel):
    notes: str = Field(min_length=1, max_length=1000)


class PermissionGrant(BaseModel):
    dataset_key: str
    can_read: bool = False
    can_edit: bool = False
    can_add: bool = False


class CreateUserRequest(BaseModel):
    username: str = Field(..., min_length=1, max_length=128)
    full_name: str = Field(..., min_length=1, max_length=200)
    role: str
    assigned_state_code: str | None = None
    assigned_lgd_code: str | None = None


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
@app.middleware("http")
async def prevent_private_caching(request, call_next):
    response = await call_next(request)
    if request.url.path.startswith(settings.api_prefix):
        response.headers["Cache-Control"] = "no-store"
    return response


@app.get(f"{settings.api_prefix}/auth/mode")
def auth_mode() -> dict[str, bool]:
    """Expose the available sign-in methods without revealing account or issuer data."""
    return {
        "demo_enabled": settings.demo_enabled,
        "institutional_enabled": settings.identity_key is not None,
    }


@app.get(f"{settings.api_prefix}/auth/demo-accounts")
def list_demo_accounts(db: Session = Depends(get_db)):
    """Expose only sign-in options backed by active local seed identities."""
    if not settings.demo_enabled:
        return []
    candidates = db.query(User).filter(User.username.in_(DEMO_ACCOUNTS.keys())).all()
    available = {user.username for user in candidates if is_demo_account(user)}
    return [
        {
            "username": account.username,
            "label": account.full_name,
            "role": account.role,
        }
        for account in DEMO_ACCOUNTS.values()
        if account.username in available
    ]


@app.post(f"{settings.api_prefix}/auth/demo-token")
def issue_demo_token(req: DemoLoginRequest, db: Session = Depends(get_db)):
    if not settings.demo_enabled:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Demo role switching is disabled.",
        )
    user = db.query(User).filter(User.username == req.username).first()
    if not user or not is_demo_account(user):
        record_audit_event(
            db, actor_id="anonymous", actor_role="anonymous",
            action="DEMO_LOGIN", resource_type="auth", outcome="DENIED",
        )
        raise HTTPException(status_code=403, detail="Demo account unavailable.")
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
    return {
        "access_token": token,
        "token_type": "bearer",
        "expires_in": settings.jwt_expire_minutes * 60,
        "principal": principal,
    }


@app.get(f"{settings.api_prefix}/auth/me")
def get_me(principal: Annotated[Principal, Depends(get_current_principal)]):
    return principal


@app.get(f"{settings.api_prefix}/admin/users")
def list_admin_users(
    principal: Annotated[Principal, Depends(require_roles("platform_admin"))],
    db: Session = Depends(get_db),
):
    users = db.query(User).order_by(User.username).all()
    return [
        {
            "user_id": user.user_id,
            "username": user.username,
            "full_name": user.full_name,
            "role": user.role,
            "assigned_state_code": user.assigned_state_code,
            "assigned_lgd_code": user.assigned_lgd_code,
            "is_active": user.is_active,
        }
        for user in users
    ]


@app.post(f"{settings.api_prefix}/admin/users", status_code=status.HTTP_201_CREATED)
def create_admin_user(
    req: CreateUserRequest,
    principal: Annotated[Principal, Depends(require_roles("platform_admin"))],
    db: Session = Depends(get_db),
):
    if req.role not in VALID_ROLES or req.role == "platform_admin":
        raise HTTPException(status_code=422, detail="A valid non-admin role is required.")
    if db.query(User).filter(User.username == req.username).first():
        raise HTTPException(status_code=409, detail="Username already exists.")

    assigned_state_code = req.assigned_state_code
    if req.role in {"state_data_contributor", "state_analyst"}:
        state = (
            db.query(Geography)
            .filter(
                Geography.level == "STATE",
                Geography.lgd_code == req.assigned_state_code,
            )
            .first()
        )
        if not state:
            raise HTTPException(status_code=422, detail="A valid State/UT assignment is required.")
        assigned_state_code = state.lgd_code
    if req.role == "district_viewer":
        district = (
            db.query(Geography)
            .filter(
                Geography.level == "DISTRICT",
                Geography.lgd_code == req.assigned_lgd_code,
            )
            .first()
        )
        if not district:
            raise HTTPException(status_code=422, detail="A valid district LGD assignment is required.")
        if assigned_state_code and assigned_state_code != district.state_code:
            raise HTTPException(status_code=422, detail="District and State/UT assignments do not match.")
        assigned_state_code = district.state_code

    user = User(
        user_id=f"u-{uuid4().hex}",
        username=req.username,
        full_name=req.full_name,
        role=req.role,
        assigned_state_code=assigned_state_code,
        assigned_lgd_code=req.assigned_lgd_code,
    )
    db.add(user)
    db.flush()
    for dataset_key in READ_ONLY_DATASETS:
        db.add(
            DatasetPermission(
                user_id=user.user_id,
                dataset_key=dataset_key,
                can_read=True,
                can_edit=False,
                can_add=False,
                changed_by=principal.user_id,
            )
        )
    db.commit()
    record_audit_event(
        db,
        actor_id=principal.user_id,
        actor_role=principal.role,
        action="USER_CREATED",
        resource_type="user",
        resource_id=user.user_id,
        details={"role": user.role, "default_access": "read_only"},
    )
    return {
        "user_id": user.user_id,
        "username": user.username,
        "full_name": user.full_name,
        "role": user.role,
        "assigned_state_code": user.assigned_state_code,
        "assigned_lgd_code": user.assigned_lgd_code,
        "is_active": user.is_active,
    }


@app.get(f"{settings.api_prefix}/admin/users/{{user_id}}/permissions")
def get_user_permissions(
    user_id: str,
    principal: Annotated[Principal, Depends(require_roles("platform_admin"))],
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.user_id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    permissions = {
        permission.dataset_key: permission
        for permission in db.query(DatasetPermission)
        .filter(DatasetPermission.user_id == user_id)
        .all()
    }
    return [
        {
            "dataset_key": dataset_key,
            "can_read": permissions[dataset_key].can_read if dataset_key in permissions else False,
            "can_edit": permissions[dataset_key].can_edit if dataset_key in permissions else False,
            "can_add": permissions[dataset_key].can_add if dataset_key in permissions else False,
        }
        for dataset_key in sorted(PERMISSION_DATASETS)
    ]


@app.put(f"{settings.api_prefix}/admin/users/{{user_id}}/permissions")
def update_user_permissions(
    user_id: str,
    grants: list[PermissionGrant],
    principal: Annotated[Principal, Depends(require_roles("platform_admin"))],
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.user_id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    if user.role == "platform_admin":
        raise HTTPException(status_code=409, detail="Administrator permissions cannot be edited.")
    dataset_keys = [grant.dataset_key for grant in grants]
    if len(dataset_keys) != len(set(dataset_keys)) or set(dataset_keys) != PERMISSION_DATASETS:
        raise HTTPException(
            status_code=422,
            detail="Provide exactly one grant for each supported dataset.",
        )

    previous = {
        permission.dataset_key: {
            "read": permission.can_read,
            "edit": permission.can_edit,
            "add": permission.can_add,
        }
        for permission in db.query(DatasetPermission)
        .filter(DatasetPermission.user_id == user_id)
        .all()
    }
    db.query(DatasetPermission).filter(DatasetPermission.user_id == user_id).delete()
    for grant in grants:
        db.add(
            DatasetPermission(
                user_id=user_id,
                dataset_key=grant.dataset_key,
                can_read=grant.can_read,
                can_edit=grant.can_edit,
                can_add=grant.can_add,
                changed_by=principal.user_id,
            )
        )
    db.commit()
    current = {
        grant.dataset_key: {
            "read": grant.can_read,
            "edit": grant.can_edit,
            "add": grant.can_add,
        }
        for grant in grants
    }
    record_audit_event(
        db,
        actor_id=principal.user_id,
        actor_role=principal.role,
        action="USER_PERMISSIONS_UPDATED",
        resource_type="user",
        resource_id=user_id,
        details={"before": previous, "after": current},
    )
    return get_user_permissions(user_id, principal, db)


# ---------------------------------------------------------------------------
# Phase 1: Reference Catalog (Schemes, KPIs, Geographies, Observations)
# ---------------------------------------------------------------------------
@app.get(f"{settings.api_prefix}/schemes")
def list_schemes(
    principal: Annotated[Principal, Depends(get_current_principal)],
    db: Session = Depends(get_db),
):
    require_dataset_permission(principal, db, dataset_key="catalog", action="read")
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
def list_kpis(
    principal: Annotated[Principal, Depends(get_current_principal)],
    db: Session = Depends(get_db),
):
    require_dataset_permission(principal, db, dataset_key="catalog", action="read")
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
    principal: Annotated[Principal, Depends(get_current_principal)],
    level: str | None = None,
    state_code: str | None = None,
    db: Session = Depends(get_db),
):
    require_dataset_permission(principal, db, dataset_key="catalog", action="read")
    if principal.role in {"state_data_contributor", "state_analyst"}:
        assert_geo_scope(principal, state_code=state_code or principal.assigned_state_code)
        state_code = principal.assigned_state_code
    q = db.query(Geography)
    if level:
        q = q.filter(Geography.level == level.upper())
    if state_code:
        q = q.filter(Geography.state_code == state_code.upper())
    if principal.role == "district_viewer":
        if level and level.upper() == "STATE":
            district = (
                db.query(Geography)
                .filter(Geography.lgd_code == principal.assigned_lgd_code)
                .first()
            )
            q = q.filter(Geography.lgd_code == (district.state_code if district else ""))
        else:
            q = q.filter(Geography.lgd_code == principal.assigned_lgd_code)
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
    principal: Annotated[Principal, Depends(get_current_principal)],
    scheme_id: str | None = None,
    kpi_id: str | None = None,
    lgd_code: str | None = None,
    period: str | None = None,
    periods_only: bool = False,
    db: Session = Depends(get_db),
):
    require_dataset_permission(principal, db, dataset_key="observations", action="read")
    if principal.role in {"state_data_contributor", "state_analyst"}:
        assert_geo_scope(principal, state_code=principal.assigned_state_code)
    elif principal.role == "district_viewer":
        assert_geo_scope(principal, lgd_code=lgd_code or principal.assigned_lgd_code)
    if lgd_code:
        geo = db.query(Geography).filter(Geography.lgd_code == lgd_code).first()
        if geo:
            assert_geo_scope(principal, state_code=geo.state_code, lgd_code=lgd_code)
    q = db.query(Observation)
    if scheme_id:
        q = q.filter(Observation.scheme_id == scheme_id)
    if kpi_id:
        q = q.filter(Observation.kpi_id == kpi_id)
    if lgd_code:
        q = q.filter(Observation.geography_lgd_code == lgd_code)
    if period:
        q = q.filter(Observation.period == period)
    if principal.role in {"state_data_contributor", "state_analyst"}:
        q = q.join(Geography, Observation.geography_lgd_code == Geography.lgd_code).filter(
            Geography.state_code == principal.assigned_state_code
        )
    elif principal.role == "district_viewer":
        q = q.filter(Observation.geography_lgd_code == principal.assigned_lgd_code)
    if periods_only:
        periods = q.with_entities(Observation.period).distinct().order_by(Observation.period.desc())
        return [{"period": value} for (value,) in periods.all()]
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
@app.get(f"{settings.api_prefix}/auth/permissions")
def my_permissions(
    principal: Annotated[Principal, Depends(get_current_principal)],
    db: Session = Depends(get_db),
):
    grants = {
        item.dataset_key: item
        for item in db.query(DatasetPermission).filter_by(user_id=principal.user_id)
    }
    admin = principal.role == "platform_admin"
    return [
        {
            "dataset_key": key,
            "can_read": admin or (key in grants and grants[key].can_read),
            "can_add": admin or (key in grants and grants[key].can_add),
            "can_edit": admin or (key in grants and grants[key].can_edit),
        }
        for key in sorted(PERMISSION_DATASETS)
    ]


def submission_scope(principal: Principal, db: Session) -> set[str] | None:
    if principal.role in {"platform_admin", "central_analyst"}:
        return None
    if principal.role not in {"state_data_contributor", "state_analyst"}:
        raise HTTPException(status_code=403, detail="This account cannot manage submissions.")
    assert_geo_scope(principal, state_code=principal.assigned_state_code)
    return {
        code for (code,) in db.query(Geography.lgd_code).filter(
            Geography.state_code == principal.assigned_state_code
        )
    }


def within_scope(report: dict[str, Any] | None, allowed: set[str] | None) -> bool:
    """Apply the same canonical geography to the entire batch, including validation errors."""
    if allowed is None:
        return True
    rows = (report or {}).get("rows", [])
    return bool(rows) and all(
        row["canonical"]["geography_lgd_code"] in allowed for row in rows
    )


@app.post(f"{settings.api_prefix}/data-submissions", status_code=status.HTTP_201_CREATED)
def create_submission(
    req: SubmissionRequest,
    principal: Annotated[Principal, Depends(get_current_principal)],
    db: Session = Depends(get_db),
):
    require_dataset_permission(principal, db, dataset_key="observations", action="add")
    report = validate_submission_rows(db, req.rows)
    if not within_scope(report, submission_scope(principal, db)):
        raise HTTPException(status_code=403, detail="Submission outside assigned scope.")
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
    db.flush()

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
    require_dataset_permission(principal, db, dataset_key="observations", action="read")
    allowed = submission_scope(principal, db)
    query = db.query(DataSubmission)
    if principal.role != "platform_admin":
        grant = db.query(DatasetPermission).filter_by(
            user_id=principal.user_id, dataset_key="observations"
        ).one_or_none()
        if not grant or not grant.can_edit:
            query = query.filter(DataSubmission.submitted_by == principal.user_id)
    summaries = []
    for sub in query.order_by(DataSubmission.submission_id.desc()).yield_per(50):
        if within_scope(sub.validation_report, allowed):
            summaries.append(submission_summary(sub))
        if len(summaries) == 50:
            break
    return summaries


def submission_summary(sub: DataSubmission) -> dict[str, Any]:
    return {
        "submission_id": sub.submission_id,
        "source_id": sub.source_id,
        "dataset_version": sub.dataset_version,
        "status": sub.status,
        "row_count": sub.row_count,
        "valid_row_count": sub.valid_row_count,
        "flagged_row_count": sub.flagged_row_count,
        "rejected_row_count": sub.rejected_row_count,
        "submitted_by": sub.submitted_by,
        "reviewed_by": sub.reviewed_by,
        "created_at": sub.created_at.isoformat(),
    }


@app.get(f"{settings.api_prefix}/data-submissions/{{submission_id}}")
def submission_preview(
    submission_id: int,
    principal: Annotated[Principal, Depends(get_current_principal)],
    db: Session = Depends(get_db),
):
    require_dataset_permission(principal, db, dataset_key="observations", action="read")
    sub = db.get(DataSubmission, submission_id)
    if not sub:
        raise HTTPException(status_code=404, detail="Submission unavailable.")
    if principal.user_id != sub.submitted_by:
        require_dataset_permission(principal, db, dataset_key="observations", action="edit")
    if not within_scope(sub.validation_report, submission_scope(principal, db)):
        raise HTTPException(status_code=403, detail="Submission outside assigned scope.")
    return {
        **submission_summary(sub),
        "rows": sub.validation_report["rows"],
        "review_notes": sub.review_notes,
        "reviewed_at": sub.reviewed_at,
    }


def decide_submission(
    submission_id: int, req: ReviewRequest, principal: Principal, db: Session, *, approve: bool
):
    require_dataset_permission(principal, db, dataset_key="observations", action="read")
    require_dataset_permission(principal, db, dataset_key="observations", action="edit")
    sub = db.get(DataSubmission, submission_id)
    if not sub:
        raise HTTPException(status_code=404, detail="Submission unavailable.")
    if sub.submitted_by == principal.user_id:
        raise HTTPException(status_code=403, detail="A different account must review the submission.")
    if not within_scope(sub.validation_report, submission_scope(principal, db)):
        raise HTTPException(status_code=403, detail="Submission outside assigned scope.")
    if not req.notes.strip():
        raise HTTPException(status_code=422, detail="Review notes are required.")
    if approve and not (sub.valid_row_count or sub.flagged_row_count):
        raise HTTPException(status_code=422, detail="No publishable rows.")

    # Claim the pending batch before inserting observations. A concurrent or repeated
    # decision must fail before it can duplicate the published rows.
    decision = "PUBLISHED" if approve else "REJECTED"
    claimed = db.query(DataSubmission).filter_by(
        submission_id=submission_id, status="PENDING_REVIEW"
    ).update({
        "status": decision,
        "reviewed_by": principal.user_id,
        "review_notes": req.notes.strip(),
        "reviewed_at": datetime.now(timezone.utc),
    }, synchronize_session=False)
    if not claimed:
        raise HTTPException(status_code=409, detail="Submission already reviewed.")

    inserted = 0
    if approve:
        inserted = publish_validated_rows(
            db, sub.validation_report, source_id=sub.source_id, dataset_version=sub.dataset_version,
        )
    record_audit_event(
        db,
        actor_id=principal.user_id,
        actor_role=principal.role,
        action="DATA_SUBMISSION_APPROVED" if approve else "DATA_SUBMISSION_REJECTED",
        resource_type="data_submission",
        resource_id=str(submission_id),
        details={"published_observations": inserted, "notes": req.notes.strip()},
    )
    return {
        "submission_id": submission_id,
        "status": decision,
        "published_observations": inserted,
    }


@app.post(f"{settings.api_prefix}/data-submissions/{{submission_id}}/approve")
def approve_submission(
    submission_id: int,
    req: ReviewRequest,
    principal: Annotated[Principal, Depends(get_current_principal)],
    db: Session = Depends(get_db),
):
    return decide_submission(submission_id, req, principal, db, approve=True)


@app.post(f"{settings.api_prefix}/data-submissions/{{submission_id}}/reject")
def reject_submission(
    submission_id: int,
    req: ReviewRequest,
    principal: Annotated[Principal, Depends(get_current_principal)],
    db: Session = Depends(get_db),
):
    return decide_submission(submission_id, req, principal, db, approve=False)


@app.get(f"{settings.api_prefix}/audit-events")
def list_audit_events(
    principal: Annotated[Principal, Depends(get_current_principal)],
    db: Session = Depends(get_db),
):
    require_dataset_permission(principal, db, dataset_key="audit", action="read")
    query = db.query(AuditEvent)
    if principal.role != "platform_admin":
        query = query.filter(AuditEvent.actor_id == principal.user_id)
    events = query.order_by(AuditEvent.event_id.desc()).limit(100).all()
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
    principal: Annotated[Principal, Depends(get_current_principal)],
    kpi_a: str = Query(...),
    kpi_b: str = Query(...),
    db: Session = Depends(get_db),
):
    require_dataset_permission(principal, db, dataset_key="analytics", action="read")
    a = db.query(KPI).filter(KPI.kpi_id == kpi_a).first()
    b = db.query(KPI).filter(KPI.kpi_id == kpi_b).first()
    if not a or not b:
        raise HTTPException(status_code=404, detail="One or both KPIs not found.")
    return evaluate_kpi_compatibility(a, b)


RELATIONSHIP_METHOD_VERSION = "rule-engine-v1.0"


class RelationshipReview(BaseModel):
    model_config = {"extra": "forbid", "str_strip_whitespace": True}

    scheme_a_id: str = Field(min_length=1, max_length=64)
    scheme_b_id: str = Field(min_length=1, max_length=64)
    decision: Literal["ACCEPT", "REJECT", "REVISE"]
    notes: str = Field(min_length=1, max_length=1000)
    method_version: str = Field(min_length=1, max_length=64)


def review_record(event: AuditEvent, principal: Principal) -> dict[str, Any]:
    details = event.details
    can_read_notes = principal.role == "platform_admin" or event.actor_id == principal.user_id
    created_at = event.created_at
    if created_at.tzinfo is None:
        created_at = created_at.replace(tzinfo=timezone.utc)
    return {
        "scheme_a_id": details["scheme_a_id"],
        "scheme_b_id": details["scheme_b_id"],
        "decision": details["decision"],
        "method_version": details["method_version"],
        "notes": details["notes"] if can_read_notes else "",
        "created_at": created_at.isoformat(),
    }


@app.get(f"{settings.api_prefix}/relationship-reviews")
def list_relationship_reviews(
    principal: Annotated[Principal, Depends(get_current_principal)],
    db: Session = Depends(get_db),
):
    require_dataset_permission(principal, db, dataset_key="analytics", action="read")
    # The relationship engine currently scores national metadata only. There
    # are no state or district review records to expose to local accounts.
    if principal.role not in {"platform_admin", "central_analyst"}:
        return []
    events = db.query(AuditEvent).filter_by(
        action="RELATIONSHIP_REVIEWED", resource_type="national_relationship",
    ).order_by(AuditEvent.event_id.desc()).limit(100)
    return [review_record(event, principal) for event in events]


@app.post(f"{settings.api_prefix}/relationship-reviews", status_code=status.HTTP_201_CREATED)
def create_relationship_review(
    req: RelationshipReview,
    principal: Annotated[Principal, Depends(require_roles("platform_admin", "central_analyst"))],
    db: Session = Depends(get_db),
):
    require_dataset_permission(principal, db, dataset_key="analytics", action="read")
    require_dataset_permission(principal, db, dataset_key="analytics", action="edit")
    if req.method_version != RELATIONSHIP_METHOD_VERSION:
        raise HTTPException(status_code=409, detail="Method version changed. Refresh the candidate list.")
    a, b = sorted((req.scheme_a_id, req.scheme_b_id))
    if a == b:
        raise HTTPException(status_code=422, detail="Select two distinct schemes.")
    # The engine returns every unordered pair of catalog schemes, including NONE.
    if db.query(Scheme).filter(Scheme.scheme_id.in_((a, b))).count() != 2:
        raise HTTPException(status_code=404, detail="Unknown scheme pair.")
    event = record_audit_event(
        db, actor_id=principal.user_id, actor_role=principal.role,
        action="RELATIONSHIP_REVIEWED", resource_type="national_relationship",
        resource_id=f"{a}|{b}",
        details={**req.model_dump(), "scheme_a_id": a, "scheme_b_id": b},
    )
    return review_record(event, principal)


@app.get(f"{settings.api_prefix}/relationships/geography")
def geographic_relationships(
    principal: Annotated[Principal, Depends(get_current_principal)],
    scheme_a: str = Query(min_length=1, max_length=64),
    scheme_b: str = Query(min_length=1, max_length=64),
    period: str = Query("2025-Q4", pattern=r"^[0-9]{4}-Q[1-4]$"),
    state_code: str | None = Query(None, min_length=1, max_length=32),
    db: Session = Depends(get_db),
):
    """Compare primary percentages on the same accessible district population."""
    require_dataset_permission(principal, db, dataset_key="analytics", action="read")
    require_dataset_permission(principal, db, dataset_key="observations", action="read")
    state = state_code.upper() if state_code else None
    assert_geo_scope(principal, state_code=state)
    if principal.role not in {"platform_admin", "central_analyst"}:
        state = principal.assigned_state_code
    district = principal.assigned_lgd_code if principal.role == "district_viewer" else None
    return geographic_comparison(db, scheme_a, scheme_b, period, state, district)


@app.get(f"{settings.api_prefix}/relationships")
def list_relationships(
    principal: Annotated[Principal, Depends(get_current_principal)],
    db: Session = Depends(get_db),
):
    require_dataset_permission(principal, db, dataset_key="analytics", action="read")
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
        "method_version": RELATIONSHIP_METHOD_VERSION,
    }


# ---------------------------------------------------------------------------
# Phase 3: Saturation Point (1a), Risk Factor (1b), Overperformers (1c) & Gap
# ---------------------------------------------------------------------------
@app.get(f"{settings.api_prefix}/saturation")
def get_saturation_report(
    principal: Annotated[Principal, Depends(get_current_principal)],
    scheme_id: str = Query("MGNREGA"),
    kpi_id: str | None = None,
    state_code: str | None = None,
    period: str = Query("2025-Q4"),
    threshold_pct: float | None = Query(None, ge=0.0, le=100.0),
    db: Session = Depends(get_db),
):
    require_dataset_permission(principal, db, dataset_key="analytics", action="read")
    if principal.role in {"state_data_contributor", "state_analyst"}:
        assert_geo_scope(principal, state_code=state_code or principal.assigned_state_code)
        state_code = state_code or principal.assigned_state_code
    elif principal.role == "district_viewer" and principal.assigned_lgd_code:
        district = (
            db.query(Geography)
            .filter(Geography.lgd_code == principal.assigned_lgd_code)
            .first()
        )
        if district:
            assert_geo_scope(principal, state_code=state_code, lgd_code=principal.assigned_lgd_code)
            state_code = state_code or district.state_code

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

    # Restrict the population before computing *any* benchmark.
    query = db.query(Observation, Geography).join(
        Geography, Observation.geography_lgd_code == Geography.lgd_code
    ).filter(
        Observation.scheme_id == scheme_id,
        Observation.kpi_id == kpi_obj.kpi_id,
        Observation.period == period,
    )
    if principal.role == "district_viewer":
        query = query.filter(Geography.lgd_code == principal.assigned_lgd_code)
    elif principal.role in {"state_data_contributor", "state_analyst"}:
        query = query.filter(Geography.state_code == principal.assigned_state_code)

    # A version is a source record, not another district. Quarantine competing
    # reports until a reviewer can establish a single authoritative reading.
    records = []
    observations = query.order_by(Observation.observation_id.desc()).all()
    totals = Counter(row.geography_lgd_code for row, _ in observations)
    seen = set()
    for obs, geo in observations:
        code = obs.geography_lgd_code
        if code in seen:
            continue
        seen.add(code)
        conflict = totals[code] > 1
        invalid = obs.quality_status != "VALID" and (obs.value is None or obs.value <= 100)
        exclude = conflict or invalid or (obs.value is not None and obs.value < 0)
        row = evaluate_district_saturation(
            lgd_code=code,
            district_name=geo.name if geo else code,
            state_code=geo.state_code if geo else None,
            scheme_id=scheme_id,
            kpi_id=kpi_obj.kpi_id,
            period=period,
            coverage_pct=None if exclude else obs.value,
            numerator_value=None if exclude else obs.numerator_value,
            denominator_value=None if exclude else obs.denominator_value,
            saturation_threshold_pct=effective_threshold,
        )
        if conflict:
            row["data_flags"] = ["CONFLICTING_VERSIONS"]
        elif exclude and obs.value is not None:
            row["data_flags"] = ["UNVERIFIED_VALUE"]
        records.append(row)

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
    principal: Annotated[Principal, Depends(get_current_principal)],
    scheme_id: str = Query("MGNREGA"),
    kpi_id: str = Query("HH_COVERAGE_PCT"),
    lgd_code: str = Query("0812"),
    horizon: int = Query(2, ge=1, le=8),
    db: Session = Depends(get_db),
):
    require_dataset_permission(principal, db, dataset_key="analytics", action="read")
    geography = (
        db.query(Geography)
        .filter(Geography.lgd_code == lgd_code)
        .first()
    )
    if not geography:
        raise HTTPException(status_code=404, detail="Unknown geography.")
    if geography:
        assert_geo_scope(
            principal,
            state_code=geography.state_code,
            lgd_code=lgd_code,
        )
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
    periods = Counter(row.period for row in obs)
    history = [
        {"period": row.period, "value": row.value, "quality_status": row.quality_status}
        for row in obs if periods[row.period] == 1
    ]
    history.extend(
        {"period": period, "value": None, "quality_status": "CONFLICTING_VERSIONS"}
        for period, count in periods.items() if count > 1
    )
    history.sort(key=lambda item: item["period"])
    result = forecast_series(history, horizon=horizon)
    result["scheme_id"] = scheme_id
    result["kpi_id"] = kpi_id
    result["lgd_code"] = lgd_code
    result["history"] = history
    result["data_label"] = "SYNTHETIC_DEMO_DATA"
    return result
