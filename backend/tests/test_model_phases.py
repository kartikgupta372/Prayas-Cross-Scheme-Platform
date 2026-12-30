"""End-to-end automated tests covering Phases 1 through 4."""

import os
import tempfile
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.db import Base, get_db
from app.main import app
from app.seed import seed_database


@pytest.fixture()
def client():
    fd, path = tempfile.mkstemp(suffix=".db")
    os.close(fd)
    test_url = f"sqlite:///{path}"
    engine = create_engine(test_url, connect_args={"check_same_thread": False})
    TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    Base.metadata.create_all(bind=engine)

    with TestingSession() as db:
        seed_database(db)

    def _override_get_db():
        db = TestingSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _override_get_db
    tc = TestClient(app)
    yield tc
    app.dependency_overrides.clear()
    engine.dispose()
    try:
        os.remove(path)
    except OSError:
        pass


def _auth_header(client: TestClient, username: str) -> dict[str, str]:
    resp = client.post("/api/v1/auth/demo-token", json={"username": username})
    assert resp.status_code == 200
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_health(client: TestClient):
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


def test_phase1_flexible_ingestion_and_approval(client: TestClient):
    contrib_headers = _auth_header(client, "contrib_rj")
    admin_headers = _auth_header(client, "admin")
    viewer_headers = _auth_header(client, "viewer_jpr")

    # Viewer cannot submit data (server-side RBAC)
    denied = client.post(
        "/api/v1/data-submissions",
        headers=viewer_headers,
        json={"source_id": "TEST", "dataset_version": "v2.0", "rows": [{}]},
    )
    assert denied.status_code == 403

    # Flexible ingestion: aliases, blank/N/A kept NULL, unmapped extra fields preserved
    payload = {
        "source_id": "TEST_UPLOAD",
        "dataset_version": "v2.0",
        "rows": [
            {
                "scheme": "MGNREGA",
                "kpi": "HH_COVERAGE_PCT",
                "district_code": "0812",
                "fy": "2026-Q1",
                "actual": "9500",
                "eligible": "10000",
                "custom_note": "field survey ok",
            },
            {
                "scheme_id": "MGNREGA",
                "kpi_id": "HH_COVERAGE_PCT",
                "lgd_code": "0825",
                "period": "2026-Q1",
                "value": "N/A",
                "eligible": "",
            },
            {
                "scheme_id": "UNKNOWN_SCHEME",
                "kpi_id": "HH_COVERAGE_PCT",
                "lgd_code": "0812",
                "period": "2026-Q1",
            },
        ],
    }
    sub_resp = client.post("/api/v1/data-submissions", headers=contrib_headers, json=payload)
    assert sub_resp.status_code == 201
    data = sub_resp.json()
    assert data["validation_summary"]["valid_row_count"] == 1
    assert data["validation_summary"]["flagged_row_count"] == 1
    assert data["validation_summary"]["rejected_row_count"] == 1

    # Approve and publish VALID + FLAGGED rows (REJECTED excluded)
    sub_id = data["submission_id"]
    app_resp = client.post(
        f"/api/v1/data-submissions/{sub_id}/approve",
        headers=admin_headers,
        json={"notes": "Approved for v2.0"},
    )
    assert app_resp.status_code == 200
    assert app_resp.json()["published_observations"] == 2

    # Verify missing value stayed NULL (None), never coerced to 0, and extra_payload kept
    obs = client.get("/api/v1/observations?period=2026-Q1").json()
    assert len(obs) == 2
    by_geo = {o["geography_lgd_code"]: o for o in obs}
    assert by_geo["0812"]["value"] == 95.0
    assert by_geo["0812"]["extra_payload"]["custom_note"] == "field survey ok"
    assert by_geo["0825"]["value"] is None
    assert "MISSING_VALUE" in (by_geo["0825"]["quality_flags"] or [])


def test_phase2_kpi_compatibility_and_relationships(client: TestClient):
    # DIRECT match
    direct = client.get(
        "/api/v1/comparisons/kpis?kpi_a=HH_COVERAGE_PCT&kpi_b=TAP_CONNECTION_PCT"
    ).json()
    assert direct["compatibility_class"] == "DIRECT"
    assert direct["allow_direct_comparison"] is True

    # INCOMPATIBLE match (different unit, beneficiary_unit, periodicity)
    incompat = client.get(
        "/api/v1/comparisons/kpis?kpi_a=HH_COVERAGE_PCT&kpi_b=DBT_DISBURSED_INR"
    ).json()
    assert incompat["compatibility_class"] == "INCOMPATIBLE"
    assert incompat["allow_subtraction"] is False

    # Scheme relationships graph payload
    rel = client.get("/api/v1/relationships").json()
    assert len(rel["nodes"]) == 4
    assert len(rel["edges"]) == 6
    edge_colors = {e["edge_color"] for e in rel["edges"]}
    assert edge_colors.issubset({"RED", "BLUE", "YELLOW", "NONE"})


def test_phase3_saturation_risk_and_overperformers(client: TestClient):
    r = client.get("/api/v1/saturation?scheme_id=MGNREGA&state_code=RJ&period=2025-Q4")
    assert r.status_code == 200
    data = r.json()
    assert data["saturation_threshold_pct"] == 95.0
    assert data["saturated_count"] == 1        # Jaipur (96.5%)
    assert data["near_saturation_count"] == 1  # Jodhpur (89.0%)
    assert data["risk_districts"][0]["district_name"] == "Barmer"
    assert data["risk_districts"][0]["risk_level"] == "CRITICAL"
    # Overperformers include Jaipur (above benchmark & saturated)
    over_names = [d["district_name"] for d in data["overperformers"]]
    assert "Jaipur" in over_names

    # National scope exposes OVER_REPORTED (Indore 103%) and INSUFFICIENT_DATA (Koraput None)
    nat = client.get("/api/v1/saturation?scheme_id=MGNREGA&period=2025-Q4").json()
    statuses = {d["district_name"]: d["saturation_status"] for d in nat["districts"]}
    assert statuses["Indore"] == "OVER_REPORTED"
    assert statuses["Koraput"] == "INSUFFICIENT_DATA"


def test_phase4_baseline_forecasting(client: TestClient):
    r = client.get(
        "/api/v1/predictions?scheme_id=MGNREGA&kpi_id=HH_COVERAGE_PCT&lgd_code=0812&horizon=2"
    )
    assert r.status_code == 200
    data = r.json()
    assert data["status"] == "OK"
    assert len(data["forecast"]) == 2
    assert data["metrics"] is not None
    assert data["metrics"]["mae"] >= 0.0
    assert data["forecast"][0]["lower_95"] <= data["forecast"][0]["predicted_value"]
    assert data["forecast"][0]["predicted_value"] <= data["forecast"][0]["upper_95"]
