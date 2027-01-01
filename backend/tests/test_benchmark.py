import pytest

from app.db import get_db
from app.models import Observation
from test_model_phases import _auth_header, client

PATH = "/api/v1/benchmarks"


def _rows(response):
    assert response.status_code == 200
    return {row["name"]: row for row in response.json()["districts"]}


def test_weighted_normalization_and_evidence(client):
    _use_sparse_panel(client)
    admin = _auth_header(client, "admin")
    response = client.get(PATH, headers=admin)
    rows = _rows(response)
    assert rows["Jaipur"]["score"] == pytest.approx(94.425, abs=0.006)
    barmer = rows["Barmer"]
    assert barmer["score"] == round((35 * 62 + 20 * 54 + 15 * 74) / 70, 2)
    assert barmer["missing"] == ["PMAY-G"]
    assert barmer["peer"]["name"] == "Jaipur"
    assert barmer["peer"]["differences"][0]["gap_pp"] == 34.5
    assert barmer["slots"][0]["gap"] == 3800
    assert barmer["slots"][3]["unit"] == "farmer_family"
    assert rows["Indore"]["slots"][0]["reported_pct"] == 103
    assert rows["Indore"]["slots"][0]["gap"] is None
    assert rows["Indore"]["rank"] is None
    assert rows["Koraput"]["score"] is None
    assert rows["Dindori"]["status"] == "INSUFFICIENT_DATA"
    ranked = [row["score"] for row in rows.values() if row["rank"]]
    assert response.json()["national_pct"] == pytest.approx(sum(ranked) / len(ranked), abs=0.01)


def test_geographic_scope_and_permissions(client):
    assert client.get(PATH).status_code == 401
    state = _auth_header(client, "analyst_rj")
    assert client.get(PATH + "?state_code=MP", headers=state).status_code == 403
    report = client.get(PATH, headers=state).json()
    assert report["national_pct"] is None
    assert {row["state_code"] for row in report["districts"]} == {"RJ"}
    viewer = _auth_header(client, "viewer_jpr")
    district = client.get(PATH, headers=viewer).json()
    assert district["national_pct"] is None
    assert [row["lgd_code"] for row in district["districts"]] == ["0812"]
    assert district["districts"][0]["peer"] is None
    admin = _auth_header(client, "admin")
    state_view = client.get(PATH + "?state_code=RJ", headers=admin).json()
    assert state_view["national_pct"] == client.get(PATH, headers=admin).json()["national_pct"]


def test_custom_weight_coverage_and_limits(client):
    _use_sparse_panel(client)
    admin = _auth_header(client, "admin")
    for query in ("weights=0,2,3,4", "weights=1,2,3", "min_weight_coverage=0", "min_weight_coverage=1.01"):
        assert client.get(f"{PATH}?{query}", headers=admin).status_code == 422
    rows = _rows(client.get(PATH + "?weights=3,1,1,1", headers=admin))
    assert rows["Dindori"]["score"] == 68
    rows = _rows(client.get(PATH + "?weights=3,1,1,1&min_weight_coverage=0.51", headers=admin))
    assert rows["Dindori"]["score"] is None


@pytest.mark.parametrize("field,invalid", [
    ("denominator_value", 0), ("numerator_value", None), ("unit", "INR"),
    ("periodicity", "MONTHLY"), ("quality_status", "FLAGGED"),
])
def test_invalid_evidence_produces_no_gap(client, field, invalid):
    dependency = client.app.dependency_overrides[get_db]()
    try:
        db = next(dependency)
        obs = db.query(Observation).filter_by(
            scheme_id="MGNREGA", geography_lgd_code="0812", period="2025-Q4"
        ).one()
        setattr(obs, field, invalid)
        db.commit()
    finally:
        dependency.close()
    rows = _rows(client.get(PATH, headers=_auth_header(client, "admin")))
    slot = rows["Jaipur"]["slots"][0]
    assert slot["issue"] and slot["gap"] is None
    assert rows["Jaipur"]["weight_coverage"] == 0.65



def _use_sparse_panel(client):
    # Exercise the original incomplete peer groups in this test's disposable DB.
    session = client.app.dependency_overrides[get_db]()
    try:
        db = next(session)
        db.query(Observation).filter_by(source_id="SYNTHETIC_EXPANSION").delete()
        db.commit()
    finally:
        session.close()
