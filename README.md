# PRAYAS Scheme Intelligence

Local prototype for exploring scheme coverage using synthetic demo observations. It is not connected to live PRAYAS data, city feeds, or an institutional identity provider.

## Start the demo on Windows

Double-click **Start-Demo.cmd** in the project folder. For a terminal already in frontend, use **npm run demo**. Keep the terminal open and use the address directly under "Verified local demo". The launcher checks the sign-in mode of its own backend and its Vite proxy before printing this URL. An existing tab may still point at a different backend.

The sign-in page requests the active demo accounts. Choose a role and press Development sign-in. If the page says access is disabled, switch to the newly printed URL. A standalone API defaults to disabled. A 403 for an unlisted account or a restricted action is an expected denial. Keep demo access on loopback and synthetic data only.

## Analyst workflows

- Filter and rank reported coverage in the dashboard. Drill into a district from either explorer, compare compatible KPIs, adjust a forecast and export scenario results.
- District analysis supports historical readings, median deviations, reporting flags and scoped CSV export. Benchmarks expose weights, missing slots, denominator gaps and peer evidence.
- Relationships shows candidate pairs, indicator evidence and analyst reviews. Model evaluation compares a trend with a last-observed baseline using chronological holdouts.
- Data quality tracks missing, stale, duplicate and flagged observations. The catalog lists KPI definitions and source versions. Data review supports staging, independent approval or rejection and audit history. Administrators manage access and preview new synthetic scheme definitions.

See [Pilot guide](Documents/pilot.md) for verification, role exercises, recovery, and release conditions.

## Run locally

For the synthetic demo, use one terminal from the repository root after installing the backend virtual environment and frontend dependencies.

```powershell
npm --prefix frontend run demo
```

If your terminal is already in frontend, run `npm run demo`. Open the **Local** URL printed by Vite and select Development sign-in. Vite starts at port 5173 and moves to the next free port if needed. The demo API uses a dynamically assigned loopback port and a separate synthetic database (backend/demo-local.db). Demo access applies only to this process. Stop both services with Ctrl+C.

For separate processes use the steps below.

### Standalone API for development

From `backend/`, enable the development-only role switch explicitly and start FastAPI:

```powershell
$env:ALLOW_DEMO_ROLE_SWITCH = "true"
.\.venv\Scripts\uvicorn.exe app.main:app --reload
```

Demo role switching is disabled by default. It issues development JWTs only and is not production authentication.

- API: `http://127.0.0.1:8000`
- OpenAPI: `http://127.0.0.1:8000/docs`
- Health: `http://127.0.0.1:8000/health`

### Standalone Vite client for port 8000

From `frontend/`:

```powershell
npm run dev
```

Open the URL printed by that terminal. This separate client uses port 8000. Use the combined demo above for automatic API ports.

## Validation

From the repository root:

```powershell
Set-Location backend
.\.venv\Scripts\python.exe -m pytest -q

Set-Location ..\frontend
npm run build
```

For optional institutional API verification, see [identity configuration](backend/identity.md). Development sessions use a process-specific signing key by default. A restart invalidates them. The browser clears its in-memory session and query cache on expiry or an authenticated 401.

Run python evaluate_forecasts.py in the backend environment to evaluate synthetic quarterly history. The script uses an isolated in-memory database. Only reported, valid values in the 0â€“100% range qualify. Four usable quarters are required for the three-point minimum fit and one later holdout.

## Data and production limits

- Seeded scheme, KPI and geography observations are synthetic; official source verification and live ingestion are not implemented.
- The available geography granularity is district, not city.
- Permission checks are enforced by FastAPI for supported datasets and geographic scope. Production login/session hardening, SSO, database row-level security, and policy review are still required.
- See `Documents/prd.md`, `Documents/spec.md`, and `Documents/status.md` for requirements and current status.
