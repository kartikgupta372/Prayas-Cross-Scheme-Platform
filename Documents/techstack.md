# Technology Stack and Architecture

## 1. Stack summary

This document distinguishes **what is visible in the current prototype scaffold** from the **recommended target architecture**. A dependency being installed does not mean that a production backend or integration is implemented.

## 2. Current repository stack

| Layer | Current / scaffold evidence | Status |
|---|---|---|
| App framework | Vite + React 19 + TypeScript | Current SPA |
| Styling | Tailwind CSS v4, shadcn Base UI primitives, Geist Variable sans-serif | Current |
| Charts | Bklit line/bar chart sources for scheme comparison and forecast; Recharts remains in a legacy view | Current and legacy |
| Client data state | TanStack Query + React context | API-backed prototype |
| API | FastAPI under `backend/app/` | Current local service |
| ORM/database | SQLAlchemy; SQLite local, PostgreSQL target | Current local schema and seeded data |
| Migrations | Alembic | Migration history previously empty; permission table migration added |
| Authentication | FastAPI JWT demo-token endpoint | Development-only; demo role switching disabled by default |
| Authorization | Server-checked dataset read/edit/add grants and geography scope | Dataset grants are audited; institutional SSO is not connected |
| Data | Four real scheme identities with synthetic observations and synthetic LGD-style geographies | No approved live PRAYAS feed or city-level readings |
| Package manager | npm | `frontend/package-lock.json` |

### Current UI and data behavior

- Four primary pages: Home dashboard, Scheme Explorer, State Explorer, and administrator-only Settings.
- Signed-in pages use a responsive, full-width shell adapted from the Watermelon Medesk dashboard registry; no clinic demo content or remote profile assets are retained.
- Scheme comparison and forecast use Bklit chart sources; explorer charts are loaded on demand. District observations use the adapted data-table component, with concise data notes and explicit API error states.
- The UI uses Geist Variable throughout; the requested serif font dependency was removed.
- Comparison axis confirmed as scheme vs. scheme; direct arithmetic remains subject to the backend KPI compatibility gate.
- Missing source values remain `NULL`; view-only values use the same-state/scheme-peer median with an outlined marker. Imputations do not enter writes or model training.
- Forecast what-if slope changes are calculated client-side over the fetched baseline; no new backend endpoint is required.
- Development JWTs are held in memory by the frontend and cleared on reload/sign-out. Production authentication must use an approved identity provider and secure session design.
- City/live data, official source verification and production identity integration remain dependencies, not implemented capabilities.

## 3. Recommended target architecture

### Frontend

- **Vite + React + TypeScript + TanStack Router** SPA managed with `npm` (no Bun or TanStack Start SSR overhead).
- Tailwind CSS v4 and accessible component primitives.
- **2D interactive relationship graph** (`@xyflow/react`) paired with a sortable comparability matrix (replacing Three.js 3D to avoid occlusion, build fragility, and accessibility barriers).
- Recharts for analytical & benchmarking charts.
- MapLibre GL or an approved mapping library for geographical views (deferred until geographic map views are prioritized).
- TanStack Query for server-state caching, retries and invalidation.
- Zod for client request/response validation where needed.

### Backend/API

- **Python FastAPI** as the single API backend + PostgreSQL.
- Separate ingestion, analytics and model-serving modules as the codebase grows.
- Simple JWT/session authentication in FastAPI with server-side role/geographic-scope middleware for the 5 roles; keep an explicit `DEMO_ROLE_SWITCHER` flag strictly for local/dev testing.
- API versioning (`/api/v1/...`) and OpenAPI contracts.
- Background job queue deferred until ingestion/ML workloads require async execution.

### Data layer

| Data need | Recommended technology |
|---|---|
| Transactional/metadata database | PostgreSQL (with `dataset_version` and `quality_status` on observations) |
| Geographic hierarchy and spatial queries | PostgreSQL + official LGD codes (defer PostGIS until spatial polygons/queries are required) |
| Large historical observations | PostgreSQL initially; consider approved warehouse/lakehouse only when scale requires |
| Raw immutable source snapshots | Repeatable Python CLI/seed scripts initially; approved object storage when live ingestion begins |
| Graph persistence | PostgreSQL relationship tables initially; Neo4j only if graph query complexity/scale justifies it |
| Cache | Deferred (add Redis only when load/latency requires it) |
| Data contracts | JSON Schema / Pydantic / Zod |

### Data science and ML

| Task | Candidate stack |
|---|---|
| Data cleaning | Pandas, NumPy |
| KPI rule checks | Python, Pydantic, Pandera or Great Expectations |
| Classification / clustering | Scikit-learn |
| Gradient boosting | XGBoost or LightGBM, subject to deployment approval |
| NLP / semantic embeddings | Sentence Transformers; evaluate model licensing and deployment constraints |
| Deep learning | PyTorch only when dataset size and validation justify it |
| Time-series | Statsmodels, XGBoost; evaluate LSTM only with adequate temporal data |
| Explainability | SHAP / interpretable coefficients where appropriate |
| Experiment tracking | MLflow or institution-approved model registry |
| Feature management | Versioned feature tables; feature store only if justified |

### Security and operations

- Institutional Parichay/SSO integration or an approved identity provider. The prototype role selector is not an implementation of Parichay.
- Server-side RBAC and geographic row-level access checks.
- Database row-level security where supported and tested.
- Secrets in an approved secret manager; never in source code or frontend bundles.
- Centralized logs, metrics, alerts and audit records.
- CI pipeline with lint, typecheck, tests, dependency scanning and build verification.
- Deployment to an approved Government of India/NIC or otherwise authorized environment. Hosting decision must be approved by the system owner.

## 4. Logical architecture

```text
Approved PRAYAS export/API / authorized scheme MIS feeds
                         |
                         v
              Connector / Ingestion Layer
                         |
                         v
          Immutable Raw Snapshot + Provenance
                         |
                         v
          Schema / Quality / Duplicate Checks
                         |
                         v
          Standardization + LGD Mapping
                         |
              +----------+----------+
              |                     |
              v                     v
       PRAYAS Core Views      Cross-Scheme Feature Layer
              |                     |
              |             +-------+--------+
              |             |                |
              |             v                v
              |        Matching/Graph   Gap/Context Analysis
              |             |                |
              |             +-------+--------+
              |                     v
              |              ML/Forecasting
              |                     |
              +----------+----------+
                         |
                         v
            API + AuthZ + Audit + Model Registry
                         |
                         v
           Analyst Workbench / Maps / 2D Graph & Matrix
```

## 5. Data integration principles

- PRAYAS remains the upstream source of truth for the approved PRAYAS dataset.
- Ingest only through approved exports/APIs or authorized source MIS integrations.
- Never invent endpoint URLs, scrape restricted interfaces or bypass access controls.
- Preserve original scheme/KPI identifiers and source definitions.
- Store raw snapshots separately from normalized and derived features.
- Keep source data immutable; use corrections/amendment versions.
- Record source system, ingestion time, reporting period, geographic level, LGD code, transformation version and data steward.
- Build idempotent ingestion so repeated delivery does not duplicate records.

## 6. Scaling guidance

Start with PostgreSQL and well-indexed aggregate observations. Avoid introducing Kafka, a feature store, Neo4j, Kubernetes or deep-learning infrastructure until actual volume, latency, governance and hosting requirements justify them.

## 7. Technology decisions still open

- Approved government hosting environment and deployment model.
- Backend language/service boundary.
- Institutional identity and Parichay integration contract.
- PRAYAS source export/API method and data agreement.
- Database/warehouse scale and retention.
- Mapping service and permitted base-map provider.
- Approved ML model hosting, licensing and telemetry policy.
