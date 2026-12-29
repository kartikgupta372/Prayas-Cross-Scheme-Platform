from contextlib import asynccontextmanager
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session, joinedload

from app.auth import (
    Role,
    UserContext,
    create_access_token,
    enforce_geo_scope,
    get_current_user,
)
from app.config import settings
from app.db import Base, SessionLocal, engine, get_db
from app.models import KPI, Geography, Observation, Scheme
from app.schemas import (
    BenchmarkResponse,
    CompatibilityResult,
    DemoTokenRequest,
    GapRow,
    KPIOut,
    RelationshipEdge,
    SchemeOut,
    TokenResponse,
)
from app.seed import seed_database
from app.services.benchmark import compute_benchmarks
from app.services.compatibility import evaluate_kpi_compatibility
from app.services.gaps import compute_gap_row


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if db.query(Scheme).count() == 0:
            seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(title=settings.app_name, lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "app": settings.app_name}


@app.post(f"{settings.api_v1_prefix}/auth/demo-token", response_model=TokenResponse)
def issue_demo_token(req: DemoTokenRequest) -> TokenResponse:
    if not settings.demo_role_switcher:
        raise HTTPException(status_code=403, detail="Demo role switcher is disabled")

    user = UserContext(
        user_id=f"demo-{req.role.value}",
        username=f"demo_{req.role.value}",
        role=req.role,
        state_code=req.state_code,
        lgd_code=req.lgd_code,
        is_demo=True,
    )
    token = create_access_token(user)
    return TokenResponse(
        access_token=token,
        role=req.role,
        state_code=req.state_code,
        lgd_code=req.lgd_code,
        is_demo=True,
    )


@app.get(f"{settings.api_v1_prefix}/schemes", response_model=list[SchemeOut])
def list_schemes(
    _: Annotated[UserContext, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> list[SchemeOut]:
    schemes = db.query(Scheme).options(joinedload(Scheme.kpis)).order_by(Scheme.scheme_id).all()
    return [
        SchemeOut(
            scheme_id=s.scheme_id,
            scheme_name=s.scheme_name,
            ministry_name=s.ministry_name,
            sector_name=s.sector_name,
            objective=s.objective,
            benefit_type=s.benefit_type,
            target_population=s.target_population,
            eligibility_summary=s.eligibility_summary,
            status=s.status,
            source_system=s.source_system,
            kpis=[
                KPIOut(
                    kpi_id=k.kpi_id,
                    scheme_id=k.scheme_id,
                    kpi_name=k.kpi_name,
                    description=k.description,
                    category=k.category,
                    unit=k.unit,
                    beneficiary_unit=k.beneficiary_unit,
                    numerator_definition=k.numerator_definition,
                    denominator_definition=k.denominator_definition,
                    direction=k.direction,
                    periodicity=k.periodicity,
                    geography_level=k.geography_level,
                )
                for k in sorted(s.kpis, key=lambda x: x.kpi_id)
            ],
        )
        for s in schemes
    ]


@app.get(f"{settings.api_v1_prefix}/compatibility", response_model=CompatibilityResult)
def check_compatibility(
    kpi_a_id: Annotated[str, Query()],
    kpi_b_id: Annotated[str, Query()],
    _: Annotated[UserContext, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> CompatibilityResult:
    kpi_a = db.query(KPI).filter(KPI.kpi_id == kpi_a_id).first()
    kpi_b = db.query(KPI).filter(KPI.kpi_id == kpi_b_id).first()
    if not kpi_a or not kpi_b:
        raise HTTPException(status_code=404, detail="One or both KPIs not found")

    scheme_a = db.query(Scheme).filter(Scheme.scheme_id == kpi_a.scheme_id).first()
    scheme_b = db.query(Scheme).filter(Scheme.scheme_id == kpi_b.scheme_id).first()
    assert scheme_a and scheme_b

    return evaluate_kpi_compatibility(kpi_a, kpi_b, scheme_a, scheme_b)


@app.get(f"{settings.api_v1_prefix}/relationships", response_model=list[RelationshipEdge])
def list_relationships(
    _: Annotated[UserContext, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> list[RelationshipEdge]:
    kpis = db.query(KPI).order_by(KPI.kpi_id).all()
    schemes = {s.scheme_id: s for s in db.query(Scheme).all()}
    edges: list[RelationshipEdge] = []

    for i in range(len(kpis)):
        for j in range(i + 1, len(kpis)):
            ka, kb = kpis[i], kpis[j]
            if ka.scheme_id == kb.scheme_id:
                continue
            sa, sb = schemes[ka.scheme_id], schemes[kb.scheme_id]
            res = evaluate_kpi_compatibility(ka, kb, sa, sb)

            rel_type = (
                "Shared Rural Household Population"
                if ka.beneficiary_unit == "household" and kb.beneficiary_unit == "household"
                else "Complementary Infrastructure / Income"
                if res.similarity_class != "NONE"
                else "Incompatible Beneficiary Unit"
            )
            evidence = (
                f"Deterministic gate: {res.compatibility_class} "
                f"({ka.beneficiary_unit}/{ka.geography_level}/{ka.periodicity} vs "
                f"{kb.beneficiary_unit}/{kb.geography_level}/{kb.periodicity})."
            )
            edges.append(
                RelationshipEdge(
                    edge_id=f"{ka.kpi_id}__{kb.kpi_id}",
                    scheme_a_id=sa.scheme_id,
                    scheme_b_id=sb.scheme_id,
                    scheme_a_name=sa.scheme_name,
                    scheme_b_name=sb.scheme_name,
                    kpi_a_id=ka.kpi_id,
                    kpi_b_id=kb.kpi_id,
                    compatibility_class=res.compatibility_class,
                    similarity_class=res.similarity_class,
                    similarity_score=res.similarity_score,
                    allow_direct_comparison=res.allow_direct_comparison,
                    relationship_type=rel_type,
                    evidence=evidence,
                    limitations=res.limitations,
                )
            )
    return edges


@app.get(f"{settings.api_v1_prefix}/gaps", response_model=list[GapRow])
def list_gaps(
    user: Annotated[UserContext, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    scheme_id: Annotated[str | None, Query()] = None,
    state_code: Annotated[str | None, Query()] = None,
    lgd_code: Annotated[str | None, Query()] = None,
) -> list[GapRow]:
    scoped_state, scoped_lgd = enforce_geo_scope(user, state_code, lgd_code)

    query = (
        db.query(Observation, Scheme, KPI, Geography)
        .join(Scheme, Observation.scheme_id == Scheme.scheme_id)
        .join(KPI, Observation.kpi_id == KPI.kpi_id)
        .join(Geography, Observation.lgd_code == Geography.lgd_code)
    )
    if scheme_id:
        query = query.filter(Observation.scheme_id == scheme_id)
    if scoped_state:
        query = query.filter(Geography.state_code == scoped_state)
    if scoped_lgd:
        query = query.filter(Geography.lgd_code == scoped_lgd)

    rows = query.order_by(Observation.scheme_id, Geography.lgd_code).all()
    return [compute_gap_row(obs, scheme, kpi, geo) for obs, scheme, kpi, geo in rows]


@app.get(f"{settings.api_v1_prefix}/benchmarks", response_model=BenchmarkResponse)
def get_benchmarks(
    user: Annotated[UserContext, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    state_code: Annotated[str | None, Query()] = None,
    national_target: Annotated[float | None, Query(ge=0.0, le=100.0)] = None,
    weights: Annotated[str | None, Query(description="Comma-separated slot_id:weight pairs")] = None,
) -> BenchmarkResponse:
    scoped_state, scoped_lgd = enforce_geo_scope(user, state_code, None)

    weight_overrides: dict[str, float] = {}
    if weights:
        for item in weights.split(","):
            if ":" not in item:
                continue
            slot_id, raw_val = item.split(":", 1)
            try:
                parsed = float(raw_val)
            except ValueError as exc:
                raise HTTPException(status_code=422, detail=f"Invalid weight for {slot_id}") from exc
            if parsed <= 0:
                raise HTTPException(status_code=422, detail=f"Weight for {slot_id} must be > 0")
            weight_overrides[slot_id.strip()] = parsed

    geographies = db.query(Geography).all()
    kpis = {k.kpi_id: k for k in db.query(KPI).all()}
    schemes = {s.scheme_id: s for s in db.query(Scheme).all()}
    observations = db.query(Observation).all()

    full_result = compute_benchmarks(
        geographies=geographies,
        kpis=kpis,
        schemes=schemes,
        observations=observations,
        national_target_override=national_target,
        slot_weight_overrides=weight_overrides or None,
    )

    # Filter returned states/districts to user's authorized scope while preserving
    # the authoritative National and Local benchmark reference lines.
    filtered_districts = full_result.districts
    filtered_states = full_result.states
    if scoped_state:
        filtered_districts = [d for d in filtered_districts if d.state_code == scoped_state]
        filtered_states = [s for s in filtered_states if s.state_code == scoped_state]
    if scoped_lgd:
        filtered_districts = [d for d in filtered_districts if d.lgd_code == scoped_lgd]

    full_result.districts = filtered_districts
    full_result.states = filtered_states
    return full_result

