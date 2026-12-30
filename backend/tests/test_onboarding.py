"""Only confirmed synthetic catalog definitions enter the isolated test database."""
from datetime import datetime, timedelta, timezone

import pytest

from app.db import get_db
from app.models import AuditEvent, KPI, Observation, Scheme, SchemeKPI
from app.services.ingestion import validate_submission_rows
from test_model_phases import _auth_header, client


PATH = "/api/v1/admin/onboarding"
DRAFT = {
    "scheme_id": "DEMO_WATER",
    "scheme_name": "Synthetic water access",
    "ministry": "Demo water department",
    "sector": "Water",
    "target_population": "Eligible test households",
    "beneficiary_unit": "household",
    "saturation_threshold_pct": 94.5,
    "kpi_id": "DEMO_WATER_PCT",
    "kpi_name": "Demo water supply coverage",
    "numerator_definition": "Households receiving water service",
    "denominator_definition": "Eligible test households",
    "source_reference": "Synthetic fixture",
    "dataset_version": "v1.2",
}


def test_register_synthetic_catalog(client):
    admin = _auth_header(client, "admin")
    analyst = _auth_header(client, "central")
    assert client.post(f"{PATH}/preview", json=DRAFT).status_code == 401
    assert client.post(f"{PATH}/preview", headers=analyst, json=DRAFT).status_code == 403
    preview = client.post(f"{PATH}/preview", headers=admin, json=DRAFT)
    assert preview.status_code == 200
    assert preview.json()["draft"] == DRAFT
    assert not any(row["scheme_id"] == DRAFT["scheme_id"] for row in client.get("/api/v1/schemes", headers=admin).json())
    confirmation = {"preview_id": preview.json()["preview_id"], "confirmed": True}
    target = f"{PATH}/register"
    assert client.post(target, headers=analyst, json=confirmation).status_code == 403
    assert client.post(target, headers=admin, json=confirmation | {"confirmed": False}).status_code == 422
    assert client.post(target, headers=admin, json=confirmation | {"unit": "INR"}).status_code == 422
    assert client.post(target, headers=admin, json=confirmation | {"preview_id": 99999}).status_code == 404
    response = client.post(target, headers=admin, json=confirmation)
    assert response.status_code == 201, response.text
    assert response.json()["status"] == "SYNTHETIC"
    assert client.post(target, headers=admin, json=confirmation).status_code == 409
    for patch in (
        {"scheme_id": "OTHER", "scheme_name": "Other scheme"},
        {"kpi_id": "SECOND", "kpi_name": "Other KPI"},
        {"scheme_id": "OTHER", "kpi_id": "SECOND", "kpi_name": "Other KPI"},
    ):
        assert client.post(f"{PATH}/preview", headers=admin, json=DRAFT | patch).status_code == 409

    report = client.get("/api/v1/saturation?scheme_id=DEMO_WATER", headers=analyst)
    assert report.status_code == 200, report.text
    assert report.json()["kpi_id"] == DRAFT["kpi_id"]
    assert report.json()["districts"] == []
    dependency = client.app.dependency_overrides[get_db]()
    try:
        db = next(dependency)
        scheme = db.get(Scheme, DRAFT["scheme_id"])
        kpi = db.get(KPI, DRAFT["kpi_id"])
        assert scheme.saturation_threshold_pct == 94.5
        assert scheme.source_system == "SYNTHETIC_ONBOARDING"
        assert kpi.unit == "%" and kpi.periodicity == "QUARTERLY"
        assert kpi.extra_metadata["dataset_version"] == DRAFT["dataset_version"]
        assert kpi.extra_metadata["preview_id"] == confirmation["preview_id"]
        assert db.query(SchemeKPI).filter_by(scheme_id=scheme.scheme_id, is_primary=True).count() == 1
        assert not db.query(Observation).filter_by(scheme_id=scheme.scheme_id).count()
        example = {
            "scheme_id": scheme.scheme_id, "kpi_id": kpi.kpi_id, "period": "2026-Q1",
            "periodicity": "QUARTERLY", "unit": "%", "district_code": "0812",
            "numerator_value": 72, "denominator_value": 100,
        }
        assert validate_submission_rows(db, [example])["valid_row_count"] == 1
        events = db.query(AuditEvent).filter_by(resource_id=scheme.scheme_id).order_by(AuditEvent.event_id)
        assert [event.action for event in events] == [
            "SYNTHETIC_CATALOG_PREVIEWED", "SYNTHETIC_CATALOG_REGISTERED",
        ]
    finally:
        dependency.close()


def test_invalid_drafts_and_expired_preview(client):
    admin = _auth_header(client, "admin")
    for change in [
        {"scheme_id": "bad code"}, {"kpi_id": "A" * 65}, {"scheme_name": "  "},
        {"denominator_definition": DRAFT["numerator_definition"]}, {"beneficiary_unit": "account"},
        {"unit": "INR"}, {"source_system": "LIVE"}, {"saturation_threshold_pct": 0},
        {"saturation_threshold_pct": 101}, {"saturation_threshold_pct": True}, {"dataset_version": "?"}
    ]:
        assert client.post(f"{PATH}/preview", headers=admin, json=DRAFT | change).status_code == 422
    result = client.post(f"{PATH}/preview", headers=admin, json=DRAFT)
    preview_id = result.json()["preview_id"]
    dependency = client.app.dependency_overrides[get_db]()
    try:
        db = next(dependency)
        db.get(AuditEvent, preview_id).created_at = datetime.now(timezone.utc) - timedelta(minutes=16)
        db.commit()
    finally:
        dependency.close()
    expired = client.post(f"{PATH}/register", headers=admin, json={"preview_id": preview_id, "confirmed": True})
    assert expired.status_code == 409
