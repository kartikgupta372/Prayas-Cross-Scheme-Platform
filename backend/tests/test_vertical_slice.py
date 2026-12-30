"""Integrated access and coverage checks against the seeded, isolated API."""

import pytest

from app.config import get_settings
from test_model_phases import _auth_header, client  # Reuse the isolated SQLite fixture.


def test_demo_switcher_respects_disabled_flag(client, monkeypatch):
    monkeypatch.setattr(get_settings(), "allow_demo_role_switch", False)
    response = client.post("/api/v1/auth/demo-token", json={"username": "admin"})
    assert response.status_code == 403


@pytest.mark.parametrize(
    "path",
    ["schemes", "observations", "comparisons/kpis", "saturation", "predictions"],
)
def test_unauthenticated_requests_rejected(client, path):
    assert client.get(f"/api/v1/{path}").status_code == 401


def test_district_scope_across_analytics(client):
    headers = _auth_header(client, "viewer_jpr")
    denied = client.get("/api/v1/predictions?lgd_code=0825", headers=headers)
    assert denied.status_code == 403
    allowed = client.get("/api/v1/saturation", headers=headers)
    assert allowed.status_code == 200
    report = allowed.json()
    assert [row["lgd_code"] for row in report["districts"]] == ["0812"]
    assert report["national_benchmark_pct"] == 96.5


def test_gap_guard_conditions(client):
    headers = _auth_header(client, "admin")
    response = client.get("/api/v1/saturation", headers=headers)
    assert response.status_code == 200
    report = response.json()
    rows = {row["district_name"]: row for row in report["districts"]}
    missing = rows["Koraput"]
    assert missing["coverage_pct"] is None
    assert missing["coverage_gap"] is None
    assert missing["gap_to_saturation_pct"] is None
    assert missing not in report["risk_districts"]
    anomaly = rows["Indore"]
    assert anomaly not in report["overperformers"]
    assert anomaly not in report["risk_districts"]
    valid = [row["coverage_pct"] for row in rows.values() if row["coverage_pct"] is not None and row["coverage_pct"] <= 100]
    assert report["national_benchmark_pct"] == round(sum(valid) / len(valid), 2)
    assert anomaly["coverage_pct"] == 103.0
    assert "ACTUAL_EXCEEDS_ELIGIBLE" in anomaly["data_flags"]


def test_state_benchmark_and_threshold_override(client):
    headers = _auth_header(client, "analyst_rj")
    response = client.get("/api/v1/saturation?threshold_pct=90", headers=headers)
    assert response.status_code == 200
    report = response.json()
    assert report["state_benchmark_pct"] == round((96.5 + 89 + 78 + 62) / 4, 2)
    assert report["saturation_threshold_pct"] == 90
    lowest = report["risk_districts"][0]
    assert lowest["district_name"] == "Barmer"
    assert lowest["gap_to_saturation_pct"] == 28
    assert lowest["coverage_gap"] == 3800
    assert lowest["gap_from_state_benchmark_pct"] == 19.38
    assert {row["district_name"] for row in report["overperformers"]} == {"Jaipur", "Jodhpur"}
