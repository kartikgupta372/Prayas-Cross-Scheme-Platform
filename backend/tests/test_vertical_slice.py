import pytest
from fastapi.testclient import TestClient

from app.config import settings
from app.db import Base, SessionLocal, engine
from app.main import app
from app.seed import seed_database


@pytest.fixture(autouse=True)
def reset_db():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


client = TestClient(app)


def get_token(role: str, state_code: str | None = None, lgd_code: str | None = None) -> str:
    res = client.post(
        "/api/v1/auth/demo-token",
        json={"role": role, "state_code": state_code, "lgd_code": lgd_code},
    )
    assert res.status_code == 200
    return res.json()["access_token"]


def test_unauthenticated_requests_rejected():
    res = client.get("/api/v1/schemes")
    assert res.status_code == 401


def test_demo_switcher_respects_disabled_flag(monkeypatch):
    monkeypatch.setattr(settings, "demo_role_switcher", False)
    res = client.post("/api/v1/auth/demo-token", json={"role": "central_analyst"})
    assert res.status_code == 403


def test_deterministic_compatibility_gates():
    token = get_token("central_analyst")
    headers = {"Authorization": f"Bearer {token}"}

    # 1. DIRECT: MGNREGA (household/district/quarterly) vs PMAY-G (household/district/quarterly)
    direct = client.get(
        "/api/v1/compatibility",
        params={"kpi_a_id": "MGNREGA-HH-WORK", "kpi_b_id": "PMAYG-HH-COMPLETED"},
        headers=headers,
    )
    assert direct.status_code == 200
    assert direct.json()["compatibility_class"] == "DIRECT"
    assert direct.json()["similarity_class"] == "HIGH"
    assert direct.json()["allow_direct_comparison"] is True

    # 2. TRANSFORMABLE: PMAY-G (household/district/quarterly) vs JJM-FHTC-BLOCK (household/block/monthly)
    transformable = client.get(
        "/api/v1/compatibility",
        params={"kpi_a_id": "PMAYG-HH-COMPLETED", "kpi_b_id": "JJM-FHTC-BLOCK"},
        headers=headers,
    )
    assert transformable.status_code == 200
    assert transformable.json()["compatibility_class"] == "TRANSFORMABLE"
    assert transformable.json()["allow_direct_comparison"] is False

    # 3. INCOMPATIBLE: MGNREGA (household) vs PM-KISAN (person)
    incompatible = client.get(
        "/api/v1/compatibility",
        params={"kpi_a_id": "MGNREGA-HH-WORK", "kpi_b_id": "PMKISAN-FARMERS-PAID"},
        headers=headers,
    )
    assert incompatible.status_code == 200
    assert incompatible.json()["compatibility_class"] == "INCOMPATIBLE"
    assert incompatible.json()["allow_direct_comparison"] is False


def test_gap_guard_conditions_messy_edge_cases():
    token = get_token("central_analyst")
    headers = {"Authorization": f"Bearer {token}"}

    res = client.get("/api/v1/gaps", headers=headers)
    assert res.status_code == 200
    rows = res.json()

    # Koraput (DT-2102) MGNREGA missing denominator -> UNAVAILABLE, not 0
    koraput = next(r for r in rows if r["scheme_id"] == "MGNREGA" and r["lgd_code"] == "DT-2102")
    assert koraput["status"] == "UNAVAILABLE"
    assert koraput["coverage_rate"] is None
    assert koraput["coverage_gap"] is None

    # Bhopal (DT-2301) JJM actual > eligible -> ANOMALY_ACTUAL_EXCEEDS_ELIGIBLE, not clipped
    bhopal_jjm = next(r for r in rows if r["scheme_id"] == "JJM" and r["lgd_code"] == "DT-2301")
    assert bhopal_jjm["status"] == "ANOMALY_ACTUAL_EXCEEDS_ELIGIBLE"
    assert bhopal_jjm["coverage_rate"] > 100.0


def test_rbac_district_viewer_and_state_analyst_scope():
    # District viewer assigned to Jaipur (DT-0801) cannot view Barmer (DT-0802)
    dt_token = get_token("district_viewer", state_code="08", lgd_code="DT-0801")
    dt_headers = {"Authorization": f"Bearer {dt_token}"}

    denied = client.get("/api/v1/gaps", params={"lgd_code": "DT-0802"}, headers=dt_headers)
    assert denied.status_code == 403

    allowed = client.get("/api/v1/gaps", headers=dt_headers)
    assert allowed.status_code == 200
    assert all(r["lgd_code"] == "DT-0801" for r in allowed.json())

    # State analyst assigned to Rajasthan (08) cannot query Odisha (21)
    st_token = get_token("state_analyst", state_code="08")
    st_headers = {"Authorization": f"Bearer {st_token}"}
    cross_state = client.get("/api/v1/gaps", params={"state_code": "21"}, headers=st_headers)
    assert cross_state.status_code == 403


def test_weighted_benchmark_algorithm_and_unequal_kpis():
    token = get_token("central_analyst")
    headers = {"Authorization": f"Bearer {token}"}

    res = client.get("/api/v1/benchmarks", headers=headers)
    assert res.status_code == 200
    data = res.json()

    assert data["national_benchmark"] is not None
    assert "08" in data["local_benchmarks"]
    districts = {d["lgd_code"]: d for d in data["districts"]}

    # Jaipur (DT-0801) has all 4 KPIs -> COMPLETE
    jaipur = districts["DT-0801"]
    assert jaipur["data_completeness_status"] == "COMPLETE"
    assert jaipur["available_kpi_count"] == 4
    assert jaipur["weight_coverage_pct"] == 100.0

    # Mandla (DT-2302) has only MGNREGA (0.35) + PMAY-G (0.30) = 65% weight -> PARTIAL_DATA (not 0-penalized!)
    mandla = districts["DT-2302"]
    assert mandla["data_completeness_status"] == "PARTIAL_DATA"
    assert mandla["available_kpi_count"] == 2
    assert mandla["weight_coverage_pct"] == 65.0
    # Weighted score should be re-normalized over available 0.65 weight (~78.52%), not dragged down to ~51%
    assert mandla["composite_score"] > 75.0

    # Koraput (DT-2102) has MGNREGA missing denominator + only PMAY-G (30% weight < 50% min) -> INSUFFICIENT_DATA
    koraput = districts["DT-2102"]
    assert koraput["data_completeness_status"] == "INSUFFICIENT_DATA"
    assert koraput["composite_score"] is None
    assert koraput["benchmark_tier"] == "INSUFFICIENT_DATA"

    # Barmer (DT-0802) is below national & local benchmark and should get peer matches (including Jaipur locally)
    barmer = districts["DT-0802"]
    assert barmer["benchmark_tier"] == "BELOW_BOTH"
    assert len(barmer["peer_matches"]) >= 1
    assert any(p["peer_lgd_code"] == "DT-0801" and p["is_local_peer"] for p in barmer["peer_matches"])

    # Bhopal (DT-2301) preserves JJM >100% anomaly flag without crashing
    bhopal = districts["DT-2301"]
    assert len(bhopal["anomaly_flags"]) == 1

    # States rollup is populated and includes national benchmark comparisons
    states = {s["state_code"]: s for s in data["states"]}
    assert set(states.keys()) == {"08", "21", "23"}

    # Custom slot weightage shifts composite scores and normalizes returned weights
    weighted = client.get(
        "/api/v1/benchmarks",
        params={"weights": "SLOT_EMPLOYMENT:0.70,SLOT_HOUSING:0.10,SLOT_TAP_WATER:0.10,SLOT_FARMER_INCOME:0.10"},
        headers=headers,
    )
    assert weighted.status_code == 200
    w_jaipur = next(d for d in weighted.json()["districts"] if d["lgd_code"] == "DT-0801")
    assert w_jaipur["composite_score"] != jaipur["composite_score"]

