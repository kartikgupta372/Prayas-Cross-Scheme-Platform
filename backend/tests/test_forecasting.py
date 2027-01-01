import pytest

from app.services.forecasting import forecast_series
from evaluate_forecasts import evaluate


def series(*values):
    return [{"period": f"2025-Q{i}", "value": value} for i, value in enumerate(values, 1)]


def test_holdout_separation_and_forward_refit():
    points = series(88, 91, 94, 96.5)
    run = forecast_series(list(reversed(points)))
    changed = forecast_series(series(88, 91, 94, 80))
    assert run["metrics"]["holdout_predicted"] == changed["metrics"]["holdout_predicted"] == 97
    assert run["metrics"]["mae"] == run["metrics"]["rmse"] == 0.5
    assert run["metrics"]["persistence_mae"] == 2.5
    assert run["forecast"] != changed["forecast"]
    assert run["forecast"][0]["period"] == "2026-Q1"
    assert run["forecast"][1]["outside_range"]
    assert run["input_digest"] == forecast_series(points)["input_digest"]


@pytest.mark.parametrize("bad", [None, -1, 103, float("nan"), float("inf")])
def test_exclusions_preserve_calendar_distance(bad):
    points = series(40, bad, 60, 70)
    assert forecast_series(points)["status"] == "INSUFFICIENT_HISTORY"
    points.append({"period": "2026-Q1", "value": 80})
    result = forecast_series(points)
    assert result["excluded"][0]["period"] == "2025-Q2"
    assert result["slope_per_period"] == 10
    assert result["metrics"]["mae"] == 0


def test_quality_and_period_rules():
    points = series(20, 30, 40, 50)
    points[0]["is_imputed"] = True
    points[1]["quality_status"] = "FLAGGED"
    assert forecast_series(points)["data_points"] == 2
    with pytest.raises(ValueError, match="Duplicate"):
        forecast_series(points + points)
    with pytest.raises(ValueError, match="Expected"):
        forecast_series([{"period": "2025-Q5", "value": 5}])


def test_repeatable_isolated_seed_report():
    first = evaluate()
    second = evaluate()
    assert first["evaluated_series"] == len(first["series"]) == 155 * 8
    for report in (first, second):
        for item in report["series"]:
            item.pop("generated_at")
            assert item["status"] == "OK"
            assert len(item["history"]) == 12
            assert item["metrics"]["mae"] >= 0
            assert item["data_points"] in (11, 12)
    assert first == second
