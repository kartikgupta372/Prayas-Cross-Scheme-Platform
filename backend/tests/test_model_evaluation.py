import pytest

from app.model_evaluation import _compare
from test_model_phases import _auth_header, client

PATH = "/api/v1/model-evaluation"


def test_scope_and_holdout(client):
    assert client.get(PATH).status_code == 401
    viewer = _auth_header(client, "viewer_jpr")
    assert client.get(PATH + "?lgd_code=0825", headers=viewer).status_code == 403
    report = client.get(PATH, headers=viewer).json()
    assert report["evaluated_series"] == len(report["series"]) == 1
    row = report["series"][0]
    assert row["lgd_code"] == "0812"
    assert row["source_id"] == "SYNTHETIC_SEED"
    assert len(row["folds"]) == 9
    test = row["folds"][-1]
    assert test["actual"] == 96.5
    assert test["persistence"] == 94
    assert test["trend_error_pp"] == pytest.approx(abs(test["trend"] - 96.5), abs=0.01)
    assert test["persistence_error_pp"] == 2.5
    assert test["train_start"] == "2023-Q1"
    assert test["train_end"] == "2025-Q3"
    assert test["holdout"] == "2025-Q4"
    assert "history" not in row and "forecast" not in row
    assert report["review_status"] == "PENDING_REVIEW"


def test_analytics_grant_and_no_cross_state_metadata(client):
    state = _auth_header(client, "analyst_rj")
    assert client.get(PATH + "?state_code=MP", headers=state).status_code == 403
    scoped = client.get(PATH, headers=state).json()
    assert len(scoped["series"]) == 4
    assert all(row["lgd_code"].startswith("08") for row in scoped["series"])
    assert {row["status"] for row in scoped["series"]} == {"OK"}
    admin = _auth_header(client, "admin")
    url = "/api/v1/admin/users/u-analyst-rj/permissions"
    grants = client.get(url, headers=admin).json()
    for grant in grants:
        if grant["dataset_key"] == "analytics":
            grant["can_read"] = False
    assert client.put(url, headers=admin, json=grants).status_code == 200
    assert client.get(PATH, headers=state).status_code == 403


def test_rolling_error_uses_no_future_readings():
    history = [
        {"period": f"2024-Q{i}", "value": value}
        for i, value in enumerate((10, 20, 30, 40), start=1)
    ]
    history.append({"period": "2025-Q1", "value": 52})
    run = _compare(history)
    assert run["trend_mae_pp"] == 1
    assert run["persistence_mae_pp"] == 11
    changed = _compare(history[:-1] + [{"period": "2025-Q1", "value": 1}])
    assert run["folds"][0] == changed["folds"][0]
    assert run["folds"][1]["trend"] == changed["folds"][1]["trend"]
    assert _compare(history + history)["status"] == "INVALID_HISTORY"
    history[0]["is_imputed"] = True
    history[1]["quality_status"] = "FLAGGED"
    assert _compare(history)["status"] == "INSUFFICIENT_HISTORY"
    assert _compare(history)["folds"] == []
