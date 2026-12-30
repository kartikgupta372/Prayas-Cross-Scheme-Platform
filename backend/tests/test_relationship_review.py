"""Human decisions must leave the metadata engine and its evidence intact."""
import pytest

from test_model_phases import _auth_header, client


PATH = "/api/v1/relationship-reviews"


@pytest.fixture
def review(client):
    catalog = client.get("/api/v1/relationships", headers=_auth_header(client, "admin")).json()
    candidate = catalog["edges"][0]
    return {
        "scheme_a_id": candidate["scheme_b_id"],
        "scheme_b_id": candidate["scheme_a_id"],
        "method_version": catalog["method_version"],
        "decision": "REVISE",
        "notes": "  Confirm eligibility definitions.  ",
    }


def set_access(client, admin, target, *, read, edit):
    grants = [
        {"dataset_key": "catalog", "can_read": True},
        {"dataset_key": "observations", "can_read": True},
        {"dataset_key": "analytics", "can_read": read, "can_edit": edit},
        {"dataset_key": "audit"},
    ]
    response = client.put(
        f"/api/v1/admin/users/{target}/permissions", headers=admin, json=grants,
    )
    assert response.status_code == 200


def test_review_history_and_scope(client, review):
    admin = _auth_header(client, "admin")
    central = _auth_header(client, "central")
    state = _auth_header(client, "analyst_rj")
    assert client.get(PATH).status_code == 401
    assert client.post(PATH, json=review).status_code == 401
    assert client.post(PATH, headers=central, json=review).status_code == 403
    result = client.post(PATH, headers=admin, json=review)
    assert result.status_code == 201
    item = result.json()
    assert item["notes"] == review["notes"].strip()
    assert item["scheme_a_id"] == review["scheme_b_id"]
    assert item["scheme_b_id"] == review["scheme_a_id"]
    assert item["created_at"]
    assert client.get(PATH, headers=central).json() == [{**item, "notes": ""}]
    set_access(client, admin, "u-analyst-rj", read=True, edit=True)
    assert client.get(PATH, headers=state).json() == []
    assert client.post(PATH, headers=state, json=review).status_code == 403
    set_access(client, admin, "u-central", read=True, edit=True)
    updated = client.post(PATH, headers=central, json={
        **review, "decision": "ACCEPT", "notes": "Compared denominator records.",
    })
    assert updated.status_code == 201
    assert client.get(PATH, headers=admin).json() == [updated.json(), item]
    assert client.get(PATH, headers=central).json()[0] == updated.json()
    events = client.get("/api/v1/audit-events", headers=admin).json()
    assert len([e for e in events if e["action"] == "RELATIONSHIP_REVIEWED"]) == 2
    set_access(client, admin, "u-central", read=False, edit=True)
    assert client.get(PATH, headers=central).status_code == 403
    assert client.post(PATH, headers=central, json=review).status_code == 403


def test_review_validation(client, review):
    admin = _auth_header(client, "admin")
    for patch, expected in [
        ({"scheme_a_id": review["scheme_b_id"]}, 422),
        ({"scheme_a_id": "unknown"}, 404),
        ({"decision": "APPROVE"}, 422),
        ({"notes": "  "}, 422),
        ({"notes": "x" * 1001}, 422),
        ({"method_version": "outdated"}, 409),
        ({"actor_id": "different-person"}, 422),
    ]:
        result = client.post(PATH, headers=admin, json=review | patch)
        assert result.status_code == expected, result.text
    assert client.get(PATH, headers=admin).json() == []
    assert client.post(PATH, headers=admin, json=review | {"decision": "REJECT"}).status_code == 201
