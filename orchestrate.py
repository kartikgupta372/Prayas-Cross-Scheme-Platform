from pathlib import Path
import subprocess, zipfile, sys, json, datetime, hashlib

root = Path(__file__).resolve().parent
memory = root / ".prayas"
memory.mkdir(exist_ok=True)

def sources():
    names = subprocess.check_output(["git", "ls-files", "-co", "--exclude-standard", "-z"], cwd=root)
    for name in sorted(names.decode().split("\0")):
        path = root / name
        if path.is_file() and not path.is_symlink() and path.suffix.lower() in {
            ".py", ".ts", ".tsx", ".css", ".json", ".md", ".html", ".ini", ".mako",
            ".toml", ".yml", ".txt", ".svg", ".mjs", ""
        } and not path.name.startswith(".env"):
            yield name, path.read_bytes()

def snapshot():
    digest = hashlib.sha256()
    files = list(sources())
    for name, data in files:
        digest.update(name.encode() + b"\0" + hashlib.sha256(data).digest())
    key = digest.hexdigest()
    archive = memory / (key + ".zip")
    if not archive.exists():
        with zipfile.ZipFile(archive, "x", zipfile.ZIP_DEFLATED) as bundle:
            for name, data in files:
                bundle.writestr(name, data)
    with zipfile.ZipFile(archive) as bundle:
        if bundle.namelist() != [name for name, _ in files] or any(bundle.read(n) != d for n,d in files):
            raise SystemExit("Snapshot mismatch")
    return key

def record(event, **details):
    entry = dict(time=datetime.datetime.now(datetime.timezone.utc).isoformat(), event=event, **details)
    with (memory / "history.jsonl").open("a", encoding="utf8") as stream:
        print(json.dumps(entry), file=stream)
    print(entry)

def main():
    import argparse
    import re
    import shutil
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["save", "note", "check", "review", "approve", "reject", "recover", "package"])
    parser.add_argument("task")
    parser.add_argument("detail", nargs="?", default="")
    args = parser.parse_args()
    action, task, detail = args.action, args.task, args.detail.strip()
    if not re.fullmatch("[A-Za-z0-9_-]+", task):
        parser.error("Invalid task ID")
    if action == "recover":
        if not re.fullmatch("[0-9a-f]{64}", detail):
            parser.error("Supply full snapshot ID")
        target = memory / ("recovered-" + detail)
        target.mkdir()
        shutil.unpack_archive(memory / (detail + ".zip"), target)
        print(target)
        return
    key = snapshot()
    history = memory / "history.jsonl"
    events = [json.loads(line) for line in history.read_text().splitlines()] if history.exists() else []
    last = next((e for e in reversed(events) if e.get("task") == task and e["event"] != "note"), {})
    if action == "check":
        record("checking", task=task, source=key)
        checks = {
            "api": (root / "backend", [str(root / "backend/.venv/Scripts/python.exe"), "-m", "pytest", "-q"]),
            "ui": (root / "frontend", ["npm.cmd", "run", "build"]),
        }
        results = {}
        for label, (cwd, command) in checks.items():
            log = memory / f"{task}-{key}-{label}-{len(events)}.log"
            with log.open("wb") as output:
                code = subprocess.run(command, cwd=cwd, stdout=output, stderr=subprocess.STDOUT).returncode
            results[label] = dict(exit_code=code, log=log.name)
        passed = snapshot() == key and all(item["exit_code"] == 0 for item in results.values())
        record("verified" if passed else "failed", task=task, source=key, results=results)
        sys.exit(0 if passed else 1)
    if action == "review":
        if last.get("event") != "verified" or last.get("source") != key or not detail:
            parser.error("Verify this source first and supply independent evaluation evidence")
        detail = json.dumps({"evidence": detail, "checks": last["results"]})
    if action in ("approve", "package"):
        expected = "review" if action == "approve" else "approve"
        if last.get("event") != expected or last.get("source") != key or detail != key:
            parser.error(f"Require {expected} and matching current snapshot ID")
        if action == "package":
            shutil.copyfile(memory / (key + ".zip"), memory / f"{task}-{key}.zip")
    if action in ("reject", "note") and not detail:
        parser.error("Include feedback or evidence")
    record(action, task=task, source=key, detail=detail)

if __name__ == "__main__":
    main()
