"""Measure the isolated synthetic API and exercise a SQLite backup and restore.

Run from backend with the backend virtual environment. No live DB URL or demo file
is opened. Timings include in-process test client overhead and exclude the network.
"""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from statistics import median
from tempfile import TemporaryDirectory
import json
import os
import sqlite3
import time

from fastapi.testclient import TestClient


def counts(db):
    return {
        name: db.execute(f"SELECT count(*) FROM {name}").fetchone()[0]
        for name in ("observations", "users", "audit_events", "dataset_permissions")
    }


def exercise():
    with TemporaryDirectory() as scratch:
        working = Path(scratch) / "pilot.sqlite"
        os.environ["DATABASE_URL"] = "sqlite:///" + working.as_posix()
        os.environ["ALLOW_DEMO_ROLE_SWITCH"] = "true"
        from app.config import get_settings

        # Refuse an inherited connection or institutional configuration.
        if get_settings().database_url != os.environ["DATABASE_URL"] or not get_settings().demo_enabled:
            raise RuntimeError("Use a fresh demo process with institutional identity disabled.")

        from app.db import engine
        from app.main import app

        try:
            with TestClient(app) as client:
                url = get_settings().api_prefix
                options = client.get(url + "/auth/demo-accounts").raise_for_status().json()
                national = next(user for user in options if user["role"] == "central_analyst")
                session = client.post(url + "/auth/demo-token", json={
                    "username": national["username"]
                }).raise_for_status().json()
                headers = {"Authorization": "Bearer " + session["access_token"]}

                def read(path):
                    start = time.perf_counter()
                    result = client.get(url + path, headers=headers).raise_for_status().json()
                    if not result:
                        raise RuntimeError("Empty demo response for " + path)
                    return 1000 * (time.perf_counter() - start)

                paths = ["/saturation", "/district-analysis", "/benchmarks", "/data-quality"]
                with ThreadPoolExecutor(max_workers=4) as pool:
                    elapsed = sorted(pool.map(read, paths * 10))
        finally:
            engine.dispose()

        if not working.exists():
            raise RuntimeError("The expected isolated database is absent.")
        archive = Path(scratch) / "backup.sqlite"
        restored = Path(scratch) / "restored.sqlite"
        with sqlite3.connect(working) as source, sqlite3.connect(archive) as backup:
            before = counts(source)
            source.backup(backup)
        source.close()
        with sqlite3.connect(restored) as copy:
            backup.backup(copy)
            if copy.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
                raise RuntimeError("Integrity check failed after restore.")
            if counts(copy) != before or not before["observations"]:
                raise RuntimeError("Restored counts differ from the source.")
        backup.close()
        copy.close()
        return {
            "source": "isolated synthetic seed",
            "parallel_readers": 4,
            "successful_requests": len(elapsed),
            "median_ms": round(median(elapsed), 1),
            "p95_ms": round(elapsed[37], 1),
            "restored_records": before,
            "sqlite_integrity": "ok",
        }


if __name__ == "__main__":
    print(json.dumps(exercise(), indent=2))
