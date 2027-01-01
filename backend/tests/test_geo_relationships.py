from app.db import get_db
from app.models import Observation
from test_model_phases import _auth_header, client

PATH = "/api/v1/relationships/geography"
PAIR = {"scheme_a": "MGNREGA", "scheme_b": "PMAY-G"}


def test_geographic_scope_and_valid_pair(client):
    assert client.get(PATH, params=PAIR).status_code == 401
    state = _auth_header(client, "analyst_rj")
    assert client.get(PATH, params={**PAIR, "state_code": "MP"}, headers=state).status_code == 403
    result = client.get(PATH, params=PAIR, headers=state).json()
    assert {r["state_code"] for r in result["districts"]} == {"RJ"}
    assert len(result["states"]) == 1
    viewer = _auth_header(client, "viewer_jpr")
    scoped = client.get(PATH, params=PAIR, headers=viewer).json()
    assert len(scoped["districts"]) == 1
    assert scoped["districts"][0]["code"] == "0812"
    state_row = scoped["states"][0]
    assert state_row["paired_count"] == state_row["total_count"] == 1
    assert state_row["rate_a"] == 96.5 and state_row["rate_b"] == 92.0
    assert state_row["gap_pp"] == 4.5
    assert scoped["districts"][0]["gap_pp"] == 4.5
    assert client.get(PATH, params={**PAIR, "state_code": "MP"}, headers=viewer).status_code == 403


def test_pair_gates_and_missing_quarter(client):
    admin = _auth_header(client, "admin")
    for options in [{"scheme_b": "MGNREGA"}, {"period": "2025-Q8"}]:
        assert client.get(PATH, params=PAIR | options, headers=admin).status_code == 422
    assert client.get(PATH, params=PAIR | {"scheme_a": "UNLISTED"}, headers=admin).status_code == 404
    empty = client.get(PATH, params=PAIR | {"period": "2029-Q4"}, headers=admin).json()
    assert empty["source_ids"] == []
    assert all(r["rate_a"] is None and r["gap_pp"] is None for r in empty["states"])
    farmer = client.get(PATH, params=PAIR | {"scheme_b": "PM-KISAN"}, headers=admin).json()
    assert not farmer["allow_subtraction"]
    assert any(row["paired_count"] for row in farmer["states"])
    assert all(row["gap_pp"] is None for row in farmer["districts"] + farmer["states"])
    rates = client.get(PATH, params=PAIR, headers=admin).json()
    assert all(row["rate_a"] is None or row["rate_a"] <= 100 for row in rates["districts"])
    assert any(row["status"] == "FLAGGED" for row in rates["districts"])
    assert sum(row["paired_count"] for row in rates["states"]) == sum(
        row["paired_count"] for row in rates["districts"]
    )


def test_duplicate_is_not_evidence(client):
    connection = client.app.dependency_overrides[get_db]()
    try:
        db = next(connection)
        db.add(Observation(
            scheme_id="MGNREGA", kpi_id="HH_COVERAGE_PCT", geography_lgd_code="0812",
            period="2025-Q4", periodicity="QUARTERLY", unit="%", value=80,
            numerator_value=8000, denominator_value=10000,
            source_id="SECOND_REPORT", dataset_version="v2",
        ))
        db.commit()
    finally:
        connection.close()
    headers = _auth_header(client, "viewer_jpr")
    report = client.get(PATH, params=PAIR, headers=headers).json()
    assert report["districts"][0]["status"] == "DUPLICATE"
    assert report["states"][0]["paired_count"] == 0
    assert report["states"][0]["rate_a"] is report["states"][0]["rate_b"] is None
    assert report["districts"][0]["rate_b"] == 92


def test_geo_grants_checked_on_every_call(client):
    admin = _auth_header(client, "admin")
    state = _auth_header(client, "analyst_rj")
    url = "/api/v1/admin/users/u-analyst-rj/permissions"
    grants = client.get(url, headers=admin).json()
    for grant in grants:
        if grant["dataset_key"] == "observations":
            grant["can_read"] = False
    assert client.put(url, headers=admin, json=grants).status_code == 200
    assert client.get(PATH, params=PAIR, headers=state).status_code == 403


def test_state_rate_is_ratio_of_matched_totals(client):
    connection = client.app.dependency_overrides[get_db]()
    try:
        db = next(connection)
        for scheme, code, num, den in [
            ("MGNREGA", "0812", 1, 2), ("PMAY-G", "0812", 1, 2),
            ("MGNREGA", "0815", 8, 8), ("PMAY-G", "0815", 1, 8),
            ("MGNREGA", "0820", 200, 200),
        ]:
            db.add(Observation(
                scheme_id=scheme, kpi_id="HH_COVERAGE_PCT", geography_lgd_code=code,
                period="2027-Q1", periodicity="QUARTERLY", unit="%", value=100*num/den,
                numerator_value=num, denominator_value=den, source_id="TEST", dataset_version="v1",
            ))
        db.commit()
    finally:
        connection.close()
    headers = _auth_header(client, "analyst_rj")
    report = client.get(PATH, params=PAIR | {"period": "2027-Q1"}, headers=headers).json()
    assert report["states"][0]["paired_count"] == 2
    assert report["states"][0]["rate_a"] == 90.0
    assert report["states"][0]["rate_b"] == 20.0
    assert report["states"][0]["gap_pp"] == 70.0
    partial = next(row for row in report["districts"] if row["code"] == "0820")
    assert partial["rate_a"] == 100
    assert partial["rate_b"] is None and partial["gap_pp"] is None
