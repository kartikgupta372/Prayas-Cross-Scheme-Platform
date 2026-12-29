from pydantic import BaseModel
from app.auth import Role


class DemoTokenRequest(BaseModel):
    role: Role
    state_code: str | None = None
    lgd_code: str | None = None


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: Role
    state_code: str | None = None
    lgd_code: str | None = None
    is_demo: bool = True


class KPIOut(BaseModel):
    kpi_id: str
    scheme_id: str
    kpi_name: str
    description: str
    category: str
    unit: str
    beneficiary_unit: str
    numerator_definition: str
    denominator_definition: str | None
    direction: str
    periodicity: str
    geography_level: str


class SchemeOut(BaseModel):
    scheme_id: str
    scheme_name: str
    ministry_name: str
    sector_name: str
    objective: str
    benefit_type: str
    target_population: str
    eligibility_summary: str
    status: str
    source_system: str
    kpis: list[KPIOut]


class GateCheck(BaseModel):
    dimension: str
    passed: bool
    detail: str


class CompatibilityResult(BaseModel):
    kpi_a_id: str
    kpi_b_id: str
    scheme_a_id: str
    scheme_b_id: str
    compatibility_class: str  # DIRECT | TRANSFORMABLE | CONTEXTUAL | INCOMPATIBLE
    similarity_class: str  # HIGH | PARTIAL | EDGE_CASE | NONE
    similarity_score: float
    allow_direct_comparison: bool
    checks: list[GateCheck]
    limitations: list[str]
    provenance_label: str = "TRANSFORMED"


class RelationshipEdge(BaseModel):
    edge_id: str
    scheme_a_id: str
    scheme_b_id: str
    scheme_a_name: str
    scheme_b_name: str
    kpi_a_id: str
    kpi_b_id: str
    compatibility_class: str
    similarity_class: str  # HIGH (red) | PARTIAL (blue) | EDGE_CASE (yellow) | NONE
    similarity_score: float
    allow_direct_comparison: bool
    relationship_type: str
    evidence: str
    limitations: list[str]


class GapRow(BaseModel):
    scheme_id: str
    scheme_name: str
    kpi_id: str
    kpi_name: str
    lgd_code: str
    geography_name: str
    state_code: str | None
    geography_level: str
    period: str
    unit: str
    beneficiary_unit: str
    eligible_population: float | None
    actual_beneficiaries: float | None
    coverage_rate: float | None
    coverage_gap: float | None
    status: str  # VALID | UNAVAILABLE | ANOMALY_ACTUAL_EXCEEDS_ELIGIBLE | BLOCKED_UNIT
    quality_status: str
    dataset_version: str
    source_id: str
    note: str


class BenchmarkKPISlotContribution(BaseModel):
    slot_id: str
    slot_label: str
    kpi_id: str
    weight: float
    percentage_score: float | None
    status: str  # AVAILABLE | MISSING | UNAVAILABLE | ANOMALY
    note: str


class BenchmarkPeerMatch(BaseModel):
    peer_lgd_code: str
    peer_name: str
    peer_state_code: str | None
    peer_score: float
    score_delta: float
    is_local_peer: bool


class BenchmarkDistrictScore(BaseModel):
    lgd_code: str
    geography_name: str
    state_code: str | None
    composite_score: float | None
    available_kpi_count: int
    total_kpi_count: int
    weight_coverage_pct: float
    data_completeness_status: str  # COMPLETE | PARTIAL_DATA | INSUFFICIENT_DATA
    missing_kpis: list[str]
    anomaly_flags: list[str]
    local_benchmark: float | None
    national_benchmark: float | None
    gap_vs_local: float | None
    gap_vs_national: float | None
    benchmark_tier: str
    peer_matches: list[BenchmarkPeerMatch]
    contributions: list[BenchmarkKPISlotContribution]


class BenchmarkStateScore(BaseModel):
    state_code: str
    state_name: str
    local_benchmark: float | None
    national_benchmark: float | None
    gap_vs_national: float | None
    scored_district_count: int
    total_district_count: int
    below_national_count: int
    status: str  # ABOVE_NATIONAL | BELOW_NATIONAL | INSUFFICIENT_DATA


class BenchmarkResponse(BaseModel):
    matrix_id: str
    matrix_name: str
    min_weight_coverage_pct: float
    national_benchmark: float | None
    local_benchmarks: dict[str, float]
    slots: list[dict[str, object]]
    states: list[BenchmarkStateScore]
    districts: list[BenchmarkDistrictScore]

