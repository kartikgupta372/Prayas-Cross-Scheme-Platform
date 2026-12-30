"""Transparent Time-Aware Baseline Forecasting Engine (Phase 4).

Why:
    Per PRD Section 7.2G and Phase-wise Priority Rule:
    "Do not move to advanced deep learning merely because it is available.
    A clear rule-based or statistical baseline is required first."
    Time-series validation must preserve chronological order — never random split.

How:
    Uses a linear-trend (OLS) baseline with a chronological holdout window
    to report MAE, RMSE, forecast horizon, uncertainty range (±1.96 × residual
    std dev), model version, and explicit limitations.
"""

import math
from typing import Any


def forecast_series(
    points: list[dict[str, Any]],
    *,
    horizon: int = 2,
    model_version: str = "linear-trend-baseline-v1.0",
) -> dict[str, Any]:
    """Produce a chronological holdout-evaluated forecast for a KPI series.

    Each item in ``points`` must contain ``{"period": str, "value": float | None}``.
    Missing values are excluded rather than coerced to 0.
    """
    clean = [p for p in points if p.get("value") is not None]
    if len(clean) < 3:
        return {
            "status": "INSUFFICIENT_HISTORY",
            "model_version": model_version,
            "data_points": len(clean),
            "message": "At least 3 non-missing chronological observations are required for baseline forecasting.",
            "forecast": [],
            "metrics": None,
            "limitations": ["Insufficient historical length for trend estimation or holdout evaluation."],
        }

    # Chronological split: reserve last point as holdout when >= 4 points exist
    if len(clean) >= 4:
        train = clean[:-1]
        test = clean[-1:]
    else:
        train = clean
        test = []

    def _fit_ols(series: list[dict[str, Any]]) -> tuple[float, float]:
        n = len(series)
        xs = list(range(n))
        ys = [float(p["value"]) for p in series]
        x_mean = sum(xs) / n
        y_mean = sum(ys) / n
        denom = sum((x - x_mean) ** 2 for x in xs)
        if denom == 0:
            return 0.0, y_mean
        slope = sum((x - x_mean) * (y - y_mean) for x, y in zip(xs, ys)) / denom
        intercept = y_mean - slope * x_mean
        return slope, intercept

    slope, intercept = _fit_ols(train)

    metrics = None
    if test:
        pred_test = slope * len(train) + intercept
        actual_test = float(test[0]["value"])
        err = abs(actual_test - pred_test)
        metrics = {
            "holdout_period": test[0]["period"],
            "holdout_actual": round(actual_test, 2),
            "holdout_predicted": round(pred_test, 2),
            "mae": round(err, 2),
            "rmse": round(err, 2),
        }

    # Refit on all clean historical observations for forward forecast
    full_slope, full_intercept = _fit_ols(clean)
    n_full = len(clean)
    residuals = [
        float(clean[i]["value"]) - (full_slope * i + full_intercept)
        for i in range(n_full)
    ]
    res_std = (
        math.sqrt(sum(r * r for r in residuals) / max(1, n_full - 2))
        if n_full > 2
        else 0.0
    )
    margin = round(1.96 * res_std, 2)

    forecast_points = []
    for step in range(1, max(1, horizon) + 1):
        idx = n_full - 1 + step
        pred = full_slope * idx + full_intercept
        # Clamp display bounds gently only for uncertainty documentation note
        forecast_points.append(
            {
                "step": step,
                "label": f"T+{step}",
                "predicted_value": round(pred, 2),
                "lower_95": round(pred - margin, 2),
                "upper_95": round(pred + margin, 2),
            }
        )

    return {
        "status": "OK",
        "model_version": model_version,
        "training_points": n_full,
        "slope_per_period": round(full_slope, 3),
        "metrics": metrics,
        "forecast": forecast_points,
        "limitations": [
            "Baseline linear trend assumes recent trajectory continues unchanged.",
            "Does not model policy shocks, seasonal dips, or budget changes.",
            "Uncertainty range is illustrative and based on small-sample residuals.",
        ],
    }

