"""Scoped queue, independent review and atomic publication checks."""
import pytest

from app.db import get_db
from app.models import Observation
from test_model_phases import _auth_header, client

PATH = "/api/v1/data-submissions"


@pytest.fixture
def accounts(client):
    admin = _auth_header(client, "admin")
    reviewer = _auth_header(client, "analyst_rj")
    contributor = _auth_header(client, "contrib_rj")
    for user_id, edit, add in (("u-analyst-rj", True, False), ("u-contrib-rj", False, True)):
        grants = [
            {"dataset_key": "catalog", "can_read": True},
            {"dataset_key": "observations", "can_read": True, "can_edit": edit, "can_add": add},
            {"dataset_key": "analytics", "can_read": True},
            {"dataset_key": "audit"},
        ]
        response = client.put(
            f"/api/v1/admin/users/{user_id}/permissions", headers=admin, json=grants,
        )
        assert response.status_code == 200
    return admin, reviewer, contributor


def stage(client, headers, *codes):
    payload = {
        "source_id": "GOV_TEST",
        "dataset_version": "v2",
        "rows": [
            {"scheme": "MGNREGA", "kpi": "HH_COVERAGE_PCT", "lgd_code": code,
             "period": "2026-Q1", "value": 72}
            for code in codes
        ],
    }
    response = client.post(PATH, headers=headers, json=payload)
    assert response.status_code == 201
    return response.json()["submission_id"]


@pytest.mark.parametrize("decision", ["approve", "reject"])
def test_independent_decision(client, accounts, decision):
    admin, reviewer, contributor = accounts
    submission_id = stage(client, contributor, "0812")
    path = f"{PATH}/{submission_id}"
    assert client.get(PATH, headers=reviewer).json()[0]["submission_id"] == submission_id
    preview = client.get(path, headers=reviewer).json()
    assert preview["rows"][0]["canonical"]["value"] == 72
    assert preview["review_notes"] is None
    assert client.post(f"{path}/{decision}", headers=reviewer, json={"notes": " "}).status_code == 422
    notes = {"notes": "Checked against field report"}
    assert client.post(f"{path}/{decision}", headers=contributor, json=notes).status_code == 403
    result = client.post(f"{path}/{decision}", headers=reviewer, json=notes)
    assert result.status_code == 200
    assert result.json()["published_observations"] == int(decision == "approve")
    assert client.post(f"{path}/approve", headers=admin, json=notes).status_code == 409
    reviewed = client.get(path, headers=contributor).json()
    assert reviewed["review_notes"] == notes["notes"]
    assert reviewed["reviewed_by"] == "u-analyst-rj"
    assert reviewed["status"] == ("PUBLISHED" if decision == "approve" else "REJECTED")
    events = client.get("/api/v1/audit-events", headers=admin).json()
    assert any(
        event["resource_id"] == str(submission_id)
        and event["actor_id"] == "u-analyst-rj"
        and event["details"]["notes"] == notes["notes"]
        for event in events if event["action"] in {"DATA_SUBMISSION_APPROVED", "DATA_SUBMISSION_REJECTED"}
    )
    dependency = client.app.dependency_overrides[get_db]()
    try:
        assert next(dependency).query(Observation).filter_by(source_id="GOV_TEST").count() == int(decision == "approve")
    finally:
        dependency.close()


def test_mixed_scope_and_self_review(client, accounts):
    admin, reviewer, contributor = accounts
    submission_id = stage(client, admin, "0812", "2301")
    path = f"{PATH}/{submission_id}"
    assert client.get(PATH, headers=reviewer).json() == []
    for headers in (reviewer, contributor):
        assert client.get(path, headers=headers).status_code == 403
    for decision in ("approve", "reject"):
        for headers in (admin, reviewer):
            result = client.post(f"{path}/{decision}", headers=headers, json={"notes": "Check"})
            assert result.status_code == 403
    assert client.get(path, headers=admin).json()["status"] == "PENDING_REVIEW"


def test_rejected_rows_are_never_published(client, accounts):
    admin, reviewer, contributor = accounts
    payload = {
        "source_id": "INVALID_TEST",
        "dataset_version": "v3",
        "rows": [{"scheme": "UNKNOWN", "lgd_code": "0812", "period": "2026-Q1"}],
    }
    result = client.post(PATH, headers=contributor, json=payload)
    assert result.status_code == 201
    path = f"{PATH}/{result.json()['submission_id']}"
    assert client.get(path, headers=reviewer).json()["rejected_row_count"] == 1
    notes = {"notes": "Incorrect scheme"}
    assert client.post(f"{path}/approve", headers=reviewer, json=notes).status_code == 422
    assert client.post(f"{path}/reject", headers=reviewer, json=notes).status_code == 200


def test_publication_and_audit_are_atomic(client, accounts, monkeypatch):
    from fastapi import HTTPException
    from app import main

    admin, reviewer, contributor = accounts
    path = f"{PATH}/{stage(client, contributor, '0812')}"
    original = main.record_audit_event

    def fail_approval_audit(db, **kwargs):
        if kwargs["action"] == "DATA_SUBMISSION_APPROVED":
            raise HTTPException(status_code=503, detail="Synthetic audit outage.")
        return original(db, **kwargs)

    with monkeypatch.context() as patch:
        patch.setattr(main, "record_audit_event", fail_approval_audit)
        result = client.post(f"{path}/approve", headers=reviewer, json={"notes": "Validated"})
        assert result.status_code == 503
    assert client.get(path, headers=admin).json()["status"] == "PENDING_REVIEW"
    dependency = client.app.dependency_overrides[get_db]()
    try:
        assert next(dependency).query(Observation).filter_by(source_id="GOV_TEST").count() == 0
    finally:
        dependency.close()
