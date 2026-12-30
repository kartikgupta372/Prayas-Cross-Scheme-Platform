"""Authorization regression cases use the isolated seeded database only."""
import pytest

from app.config import get_settings
from app.db import get_db
from app.models import User
from test_model_phases import _auth_header, client


def test_session_lifetime_and_demo_shutdown(client, monkeypatch):
    mode = client.get("/api/v1/auth/mode")
    assert mode.status_code == 200
    assert mode.headers["cache-control"] == "no-store"
    assert mode.json() == {"demo_enabled": True, "institutional_enabled": False}
    assert client.post("/api/v1/auth/demo-token", json={}).status_code == 422
    login = client.post("/api/v1/auth/demo-token", json={"username": "admin"})
    assert login.headers["cache-control"] == "no-store"
    assert login.json()["expires_in"] == get_settings().jwt_expire_minutes * 60
    headers = {"Authorization": "Bearer " + login.json()["access_token"]}
    assert client.get("/api/v1/admin/users", headers=headers).status_code == 200
    monkeypatch.setattr(get_settings(), "allow_demo_role_switch", False)
    assert client.get("/api/v1/admin/users", headers=headers).status_code == 401
    assert client.post("/api/v1/auth/demo-token", json={"username": "admin"}).status_code == 403


    assert client.get("/api/v1/auth/mode").json() == {
        "demo_enabled": False, "institutional_enabled": False,
    }


def test_seed_identities_only(client):
    from app.seed import DEMO_ACCOUNTS

    for username, expected in DEMO_ACCOUNTS.items():
        response = client.post("/api/v1/auth/demo-token", json={"username": username})
        assert response.status_code == 200
        assert response.json()["principal"]["user_id"] == expected.user_id
    assert client.post("/api/v1/auth/demo-token", json={"username": "missing"}).status_code == 403


@pytest.mark.parametrize("field,value", [
    ("is_active", False), ("role", "central_analyst"), ("username", "renamed_admin")
])
def test_account_changes_revoke_prior_session(client, field, value):
    headers = _auth_header(client, "admin")
    dependency = client.app.dependency_overrides[get_db]()
    try:
        db = next(dependency)
        user = db.query(User).filter(User.username == "admin").one()
        setattr(user, field, value)
        db.commit()
    finally:
        dependency.close()
    assert client.get("/api/v1/admin/users", headers=headers).status_code == 401
    assert client.post("/api/v1/auth/demo-token", json={"username": "admin"}).status_code == 403


def test_scoped_aggregates_and_denials(client):
    headers = _auth_header(client, "analyst_rj")
    report = client.get("/api/v1/saturation", headers=headers).json()
    assert report["national_benchmark_pct"] == report["state_benchmark_pct"] == 81.38
    assert client.get("/api/v1/admin/users", headers=headers).status_code == 403
    viewer = _auth_header(client, "viewer_jpr")
    assert client.get("/api/v1/saturation?state_code=MP", headers=viewer).status_code == 403
    events = client.get("/api/v1/audit-events", headers=_auth_header(client, "admin")).json()
    assert any(e["action"] == "ACCESS_DENIED" and e["actor_id"] == "u-viewer-jpr" for e in events)


def test_dataset_grants_cannot_expand_scope(client):
    admin = _auth_header(client, "admin")
    contributor = _auth_header(client, "contrib_rj")
    grants = [
        {"dataset_key": "catalog"},
        {"dataset_key": "observations", "can_add": True, "can_edit": True, "can_read": True},
        {"dataset_key": "audit", "can_read": True},
        {"dataset_key": "analytics"},
    ]
    update = client.put("/api/v1/admin/users/u-contrib-rj/permissions", headers=admin, json=grants)
    assert update.status_code == 200
    assert client.get("/api/v1/saturation", headers=contributor).status_code == 403
    events = client.get("/api/v1/audit-events", headers=contributor).json()
    assert events and all(event["actor_id"] == "u-contrib-rj" for event in events)
    payload = {
        "source_id": "TEST",
        "dataset_version": "v1",
        "rows": [{"scheme": "MGNREGA", "kpi": "HH_COVERAGE_PCT", " LGD ": " 2301 ", "period": "2026-Q1", "value": 72}],
    }
    path = "/api/v1/data-submissions"
    assert client.post(path, headers=contributor, json=payload).status_code == 403
    created = client.post(path, headers=admin, json=payload)
    assert created.status_code == 201
    review = f"{path}/{created.json()['submission_id']}/approve"
    assert client.post(review, headers=contributor, json={"notes": "Outside scope"}).status_code == 403
    assert client.post(review, headers=admin, json={"notes": "Self"}).status_code == 403

def test_identity_configuration_fails_closed():
    from app.config import Settings

    with pytest.raises(ValueError):
        Settings(_env_file=None, identity_issuer="urn:example", allow_demo_role_switch=False)
    with pytest.raises(ValueError):
        Settings(_env_file=None, identity_issuer="urn:example", allow_demo_role_switch=True)


def test_institutional_token_contract(client, monkeypatch, tmp_path):
    import time
    import jwt
    from app.config import Settings

    rsa = pytest.importorskip("cryptography.hazmat.primitives.asymmetric.rsa")
    from cryptography.hazmat.primitives import serialization

    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    public_file = tmp_path / "public.pem"
    public_file.write_bytes(key.public_key().public_bytes(
        serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo,
    ))
    settings = Settings(
        _env_file=None,
        identity_issuer="urn:example",
        identity_audience="district-api",
        identity_subjects={"human-1": "u-viewer-jpr"},
        identity_public_key_file=public_file,
        allow_demo_role_switch=False,
    )
    local = get_settings()
    monkeypatch.setattr(local, "allow_demo_role_switch", False)
    monkeypatch.setattr("app.auth.get_settings", lambda: settings)
    monkeypatch.setattr("app.main.settings", settings)
    assert client.get("/api/v1/auth/mode").json() == {
        "demo_enabled": False, "institutional_enabled": True,
    }
    assert client.post("/api/v1/auth/demo-token", json={"username": "admin"}).status_code == 403
    claims = {
        "iss": "urn:example", "aud": "district-api", "sub": "human-1",
        "exp": int(time.time()) + 300, "role": "platform_admin", "lgd_code": "2301",
    }

    def bearer(payload, signing_key=key):
        return {"Authorization": "Bearer " + jwt.encode(payload, signing_key, algorithm="RS256")}

    headers = bearer(claims)
    me = client.get("/api/v1/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["role"] == "district_viewer"
    assert me.json()["is_demo"] is False
    assert client.get("/api/v1/admin/users", headers=headers).status_code == 403
    assert client.get("/api/v1/predictions?lgd_code=2301", headers=headers).status_code == 403
    for change in ({"iss": "other"}, {"aud": "other"}, {"exp": 1}, {"sub": "unknown"}):
        assert client.get("/api/v1/auth/me", headers=bearer(claims | change)).status_code == 401
    for name in ("iss", "aud", "sub", "exp"):
        incomplete = {k: v for k, v in claims.items() if k != name}
        assert client.get("/api/v1/auth/me", headers=bearer(incomplete)).status_code == 401
    other = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    assert client.get("/api/v1/auth/me", headers=bearer(claims, other)).status_code == 401


def test_available_demo_options_match_the_login_route(client, monkeypatch):
    from app.seed import DEMO_ACCOUNTS

    accounts = client.get("/api/v1/auth/demo-accounts")
    assert accounts.status_code == 200
    assert accounts.headers["cache-control"] == "no-store"
    assert {item["username"] for item in accounts.json()} == set(DEMO_ACCOUNTS)
    for option in accounts.json():
        headers = _auth_header(client, option["username"])
        profile = client.get("/api/v1/auth/me", headers=headers)
        assert profile.status_code == 200
        assert profile.json()["role"] == option["role"]

    monkeypatch.setattr(get_settings(), "allow_demo_role_switch", False)
    assert client.get("/api/v1/auth/demo-accounts").json() == []
    assert client.post("/api/v1/auth/demo-token", json={"username": "admin"}).status_code == 403
