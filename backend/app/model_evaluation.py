"""Read-only, in-scope evaluation of quarterly coverage baselines."""

from collections import defaultdict
from datetime import datetime, timezone
from statistics import mean
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.auth import Principal, assert_geo_scope, get_current_principal, require_dataset_permission
from app.db import get_db
from app.models import Geography, Observation, SchemeKPI
from app.services.benchmark import SLOTS, measurement_issue
from app.services.forecasting import forecast_series

router = APIRouter()


def _compare(history: list[dict]) -> dict:
    """Score historical prefixes so every test period follows all training periods."""
    try:
        run = forecast_series(history, horizon=1)
    except ValueError as exc:
        return {
            "status": "INVALID_HISTORY", "message": str(exc), "folds": [],
            "data_points": 0, "excluded": [], "input_digest": None,
        }
    result = {
        key: run[key] for key in
        ("status", "model_version", "feature_version", "input_digest", "data_points", "excluded")
    }
    if run["status"] != "OK":
        return {**result, "message": run["message"], "folds": []}
    values = {row["period"]: row["value"] for row in history}
    periods = run["training_periods"]
    folds = []
    for index in range(3, len(periods)):
        # Each prefix has one independent final holdout inside forecast_series.
        prefix = [{"period": period, "value": values[period]} for period in periods[:index + 1]]
        metrics = run["metrics"] if index == len(periods) - 1 else forecast_series(prefix, horizon=1)["metrics"]
        folds.append({
            "train_start": periods[0],
            "train_end": periods[index - 1],
            "holdout": metrics["holdout_period"],
            "steps": metrics["holdout_steps"],
            "actual": metrics["holdout_actual"],
            "trend": metrics["holdout_predicted"],
            "persistence": values[periods[index - 1]],
            "trend_error_pp": metrics["mae"],
            "persistence_error_pp": metrics["persistence_mae"],
        })
    return {
        **result, "folds": folds,
        "trend_mae_pp": round(mean(fold["trend_error_pp"] for fold in folds), 2),
        "persistence_mae_pp": round(mean(fold["persistence_error_pp"] for fold in folds), 2),
    }


@router.get("/model-evaluation")
def model_evaluation(
    principal: Annotated[Principal, Depends(get_current_principal)],
    scheme_id: str = Query("MGNREGA", max_length=64),
    state_code: str | None = Query(None, max_length=32),
    lgd_code: str | None = Query(None, max_length=32),
    db: Session = Depends(get_db),
):
    require_dataset_permission(principal, db, dataset_key="analytics", action="read")
    require_dataset_permission(principal, db, dataset_key="observations", action="read")
    state_code = state_code.upper() if state_code else None
    assert_geo_scope(principal, state_code=state_code, lgd_code=lgd_code)
    if principal.role not in {"platform_admin", "central_analyst"}:
        state_code = principal.assigned_state_code
    if principal.role == "district_viewer":
        lgd_code = principal.assigned_lgd_code
    if scheme_id not in SLOTS:
        raise HTTPException(404, "No registered coverage indicator for this scheme.")
    kpi, unit, population, _ = SLOTS[scheme_id]
    selection = db.query(Observation, Geography, SchemeKPI).join(
        Geography, Geography.lgd_code == Observation.geography_lgd_code,
    ).join(
        SchemeKPI, (SchemeKPI.scheme_id == Observation.scheme_id)
        & (SchemeKPI.kpi_id == Observation.kpi_id),
    ).filter(
        Geography.level == "DISTRICT",
        Observation.scheme_id == scheme_id,
        Observation.kpi_id == kpi,
        SchemeKPI.is_primary.is_(True),
    )
    if state_code:
        selection = selection.filter(Geography.state_code == state_code)
    if lgd_code:
        selection = selection.filter(Geography.lgd_code == lgd_code)
    groups = defaultdict(list)
    for obs, geo, link in selection.order_by(Geography.lgd_code, Observation.period):
        key = (geo.lgd_code, geo.name, obs.source_id, obs.dataset_version)
        groups[key].append({
            "period": obs.period,
            "value": obs.value,
            "quality_status": "FLAGGED" if measurement_issue(obs, link, unit, population) else "VALID",
            "is_imputed": bool((obs.extra_payload or {}).get("is_imputed")),
        })
    reports = []
    for (code, name, source, version), points in sorted(groups.items()):
        reports.append({
            "lgd_code": code, "district_name": name, "source_id": source,
            "dataset_version": version, **_compare(points),
        })
    return {
        "report_version": "rolling-origin-v1",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "scheme_id": scheme_id,
        "kpi_id": kpi,
        "review_status": "PENDING_REVIEW",
        "data_label": "SYNTHETIC_DEMO_DATA",
        "evaluated_series": sum(row["status"] == "OK" for row in reports),
        "series": reports,
    }
