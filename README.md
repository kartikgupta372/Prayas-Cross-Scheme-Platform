# PRAYAS Scheme Intelligence

An analytical layer built on top of PRAYAS concepts to help analysts compare government schemes, check KPI compatibility, track district saturation/risk, forecast trends, and govern data updates.

> **Note:** All sample data in this repository is **synthetic demo data** (`MGNREGA`, `PMAY-G`, `JJM`, `PM-KISAN`) for development and testing. It is not connected to live PRAYAS data.

---

## Project Structure

- `backend/` — FastAPI + SQLAlchemy backend (SQLite for local dev, PostgreSQL-ready via Alembic).
- `frontend/` — React + TypeScript + Vite web interface (Tailwind CSS + Recharts).
- `Documents/` — Product requirements (`prd.md`), system specs (`spec.md`), workflows (`workflow.md`), phase-wise plan (`phase-wise.md`), and status (`status.md`).

---

## How to Run

### 1. Run the Backend

Open a terminal in `backend/`:

```powershell


# Start the FastAPI server
.\.venv\Scripts\uvicorn.exe app.main:app --reload
```

- API base URL: `http://127.0.0.1:8000`
- Interactive API docs: `http://127.0.0.1:8000/docs`
- Health check: `http://127.0.0.1:8000/health`

### 2. Run the Frontend

Open a second terminal in `frontend/`:

```powershell
npm run dev
```

Open the URL shown in the terminal (usually `http://localhost:5173`).

### 3. Run Tests & Build Checks

```powershell
# Backend tests (from project root)
backend\.venv\Scripts\pytest.exe backend\tests\test_model_phases.py -v

# Frontend production build check (from project root)
npm --prefix frontend run build
```

### 4. Database Migrations (Alembic — PostgreSQL/SQLite)

From `backend/`:

```powershell
.\.venv\Scripts\alembic.exe revision --autogenerate -m "initial phase 1-4 schema"
.\.venv\Scripts\alembic.exe upgrade head
```

---

## Features & Basic User Manual

### 1. Saturation & Risk Analysis (Phase 3 — PRD 1a, 1b, 1c)

- **Tab:** `Saturation & Risk (1a/1b/1c)`
- **What it does:** Checks whether districts have reached a scheme's saturation point (default `95%`), highlights lowest-performing **risk districts**, and lists **overperformers** nearing or at saturation.
- **How to use:**
  1. Choose a **Scheme** (`MGNREGA`, `PMAY-G`, `JJM`, `PM-KISAN`).
  2. Optionally filter by **State** (`RJ`, `MP`, `OD`) or keep **All India (National)**.
  3. Adjust the **Saturation Threshold** slider (`50%`–`100%`).
  4. Review the bar chart, **1b. Risk Districts** table, and **1c. Overperformers** table.
  5. Missing values remain `INSUFFICIENT_DATA` (never turned into `0%`), and values above `100%` are flagged as `OVER_REPORTED`.

### 2. KPI Comparability & Relationships (Phase 2)

- **Tab:** `Comparability & Relationships`
- **What it does:** Deterministically checks whether two KPIs can be safely compared and classifies scheme pairs into 4 edge states:
  - `RED` — Highly comparable
  - `BLUE` — Partially comparable
  - `YELLOW` — Edge-case similarity
  - `NONE` — Not similar
- **How to use:**
  1. Pick two KPIs in the **Deterministic KPI Comparability Gate** dropdowns to see if they are `DIRECT`, `TRANSFORMABLE`, `CONTEXTUAL`, or `INCOMPATIBLE` and why.
  2. Review the **Scheme Relationship Matrix** below for evidence on each pair.

### 3. Baseline Forecasting (Phase 4)

- **Tab:** `Baseline Forecast`
- **What it does:** Runs a transparent linear-trend baseline forecast using chronological holdout validation (no random splits).
- **How to use:**
  1. Open the tab to view the holdout period `MAE`/`RMSE`, predicted values for upcoming horizons (`T+1`, `T+2`), 95% uncertainty range, and model limitations.

### 4. Schemes Registry (Phase 1)

- **Tab:** `Schemes Registry`
- **What it does:** Lists registered schemes, sector, beneficiary unit, and each scheme's configured saturation threshold.

### 5. Governance & Flexible Data Ingestion (Phase 1)

- **Tab:** `Governance & Ingestion`
- **What it does:** Provides server-enforced demo RBAC, zero-preassumption JSON data ingestion (accepts partial/blank fields and preserves unmapped columns), staging/approval workflow, and an append-only audit log.
- **How to use:**
  1. Pick a demo role (e.g., `Platform Admin`, `State Contributor`, `District Viewer`) and click **Sign In** (issues a JWT from FastAPI).
  2. Edit or paste a JSON array of records (missing/`"N/A"` values stay `NULL`, extra fields are preserved).
  3. Click **Validate & Stage Submission** to see `valid / flagged / rejected` counts.
  4. As an authorized role (`platform_admin`, `central_analyst`, or `state_analyst`), click **Approve** in the **Staging & Approval Queue** to publish valid/flagged rows.
  5. Inspect the **Append-Only Audit Log** to verify every login, submission, and approval event.
  6. _Tip:_ Try submitting as `District Viewer` to verify server-side `403 Forbidden` enforcement.
