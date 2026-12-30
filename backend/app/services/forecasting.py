"""Quarterly percentage trend for synthetic district KPIs."""

import hashlib
import json
import math
import re
from datetime import datetime, timezone
from statistics import mean
from typing import Any


def _quarter(period: str) -> int:
    year, quarter = period.split("-Q")
    return 4 * int(year) + int(quarter) - 1


def _fit(series: list[tuple[int, float]]) -> tuple[float, float]:
    center = mean(x for x, _ in series)
    level = mean(y for _, y in series)
    spread = sum((x - center) ** 2 for x, _ in series)
    slope = sum((x - center) * (y - level) for x, y in series) / spread
    return slope, level - slope * center


def forecast_series(
    points: list[dict[str, Any]],
    *,
    horizon: int = 2,
    model_version: str = "quarterly-trend-v2.0",
) -> dict[str, Any]:
    """Hold out the latest usable period, then refit on all valid history."""
    if not 1 <= horizon <= 8:
        raise ValueError("Expected a horizon of 1 to 8 quarters")
    observations: dict[str, float] = {}
    exclusions = []
    seen = set()
    for row in points:
        period = row["period"]
        value = row.get("value")
        if not isinstance(period, str) or not re.fullmatch(r"[0-9]{4}-Q[1-4]", period):
            raise ValueError("Expected YYYY-Q1 through YYYY-Q4")
        if period in seen:
            raise ValueError(f"Duplicate observation for {period}")
        seen.add(period)
        if value is None:
            reason = "MISSING"
        elif not math.isfinite(value) or not 0 <= value <= 100:
            reason = "INVALID_PERCENTAGE"
        elif row.get("quality_status", "VALID") != "VALID" or row.get("is_imputed"):
            reason = "UNVERIFIED"
        else:
            observations[period] = float(value)
            continue
        exclusions.append({"period": period, "reason": reason})

    periods = sorted(observations)
    result = {
        "model_version": model_version,
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "review_status": "PENDING_REVIEW",
        "feature_version": "calendar-quarter-v1",
        "horizon": horizon,
        "data_points": len(periods),
        "input_digest": hashlib.sha256(json.dumps(observations, sort_keys=True).encode()).hexdigest(),
        "excluded": sorted(exclusions, key=lambda item: item["period"]),
    }
    if len(periods) < 4:
        return {
            **result,
            "status": "INSUFFICIENT_HISTORY",
            "message": "Four valid quarters are required for training and independent evaluation.",
            "forecast": [],
            "metrics": None,
            "limitations": ["At least three training values and one holdout are required."],
        }

    origin = _quarter(periods[0])
    series = [(_quarter(period) - origin, observations[period]) for period in periods]
    train = series[:-1]
    test_x, actual = series[-1]
    slope, intercept = _fit(train)
    estimate = slope * test_x + intercept
    error = round(abs(actual - estimate), 2)
    metrics = {
        "training_periods": periods[:-1],
        "holdout_period": periods[-1],
        "holdout_actual": actual,
        "holdout_predicted": round(estimate, 2),
        "holdout_steps": test_x - train[-1][0],
        "mae": error,
        "rmse": error,
        "persistence_mae": round(abs(actual - train[-1][1]), 2),
        "unit": "percentage points",
    }

    slope, intercept = _fit(series)
    n = len(series)
    center = mean(x for x, _ in series)
    spread = sum((x - center) ** 2 for x, _ in series)
    rss = sum((y - slope * x - intercept) ** 2 for x, y in series)
    residual_sd = math.sqrt(rss / (n - 2))
    forecast = []
    for step in range(1, horizon + 1):
        x = test_x + step
        year, quarter = divmod(origin + x, 4)
        predicted = slope * x + intercept
        margin = 1.96 * residual_sd * math.sqrt(1 + 1 / n + (x - center) ** 2 / spread)
        forecast.append({
            "step": step,
            "label": f"T+{step}",
            "period": f"{year:04}-Q{quarter + 1}",
            "predicted_value": round(predicted, 2),
            "outside_range": not 0 <= predicted <= 100,
            "lower_95": round(predicted - margin, 2),
            "upper_95": round(predicted + margin, 2),
        })
    return {
        **result,
        "status": "OK",
        "training_points": n,
        "training_periods": periods,
        "slope_per_period": round(slope, 3),
        "metrics": metrics,
        "forecast": forecast,
        "limitations": [
            "One holdout gives limited evidence. MAE and RMSE coincide for one error.",
            "Linear extrapolation may exceed 100% and ignores policy changes and seasonality.",
            "Illustrative normal prediction intervals may underestimate small-sample uncertainty.",
        ],
    }
