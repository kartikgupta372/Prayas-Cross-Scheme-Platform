"""Run python evaluate_forecasts.py from backend to inspect synthetic baselines."""

import hashlib
import json
import subprocess
from collections import defaultdict
from pathlib import Path

from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app.db import Base
from app.models import Observation
from app.seed import seed_database
from app.services import forecasting


def evaluate():
    engine = create_engine("sqlite://")
    Base.metadata.create_all(engine)
    groups = defaultdict(list)
    with Session(engine) as db:
        seed_database(db)
        for row in db.scalars(select(Observation).order_by(Observation.period)):
            key = (row.scheme_id, row.kpi_id, row.geography_lgd_code, row.dataset_version)
            groups[key].append({
                "period": row.period,
                "value": row.value,
                "quality_status": row.quality_status,
            })
    reports = []
    for (scheme, kpi, lgd, version), history in sorted(groups.items()):
        reports.append({
            "scheme_id": scheme, "kpi_id": kpi, "lgd_code": lgd, "dataset_version": version,
            "history": history, **forecasting.forecast_series(history),
        })
    revision = subprocess.run(
        ["git", "rev-parse", "HEAD"], cwd=Path(__file__).parent,
        capture_output=True, text=True, check=True,
    ).stdout.strip()
    return {
        "source": "SYNTHETIC_SEED",
        "base_commit": revision,
        "forecast_source_sha256": hashlib.sha256(Path(forecasting.__file__).read_bytes()).hexdigest(),
        "evaluated_series": sum(report["status"] == "OK" for report in reports),
        "series": reports,
    }


if __name__ == "__main__":
    print(json.dumps(evaluate(), indent=2, allow_nan=False))
