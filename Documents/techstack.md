# Technology Stack and Architecture

## 1. Stack summary

This document distinguishes **what is visible in the current prototype scaffold** from the **recommended target architecture**. A dependency being installed does not mean that a production backend or integration is implemented.

## 2. Current prototype stack (observed from project changes)

| Layer | Current / scaffold evidence | Status |
|---|---|---|
| App framework | TanStack Start project scaffold with TanStack Router | Present in scaffold; routes incomplete |
| UI | React + TypeScript | Present |
| Styling | Tailwind CSS v4 plus project CSS | Present |
| UI primitives | Radix UI / shadcn-style components | Present in starter/project |
| 3D visualization | `three`, `@react-three/fiber`, `@react-three/drei`, `@types/three` | Added to dependencies; graph component written, build errors reported |
| Charts | Recharts | Used by analytics component |
| Icons | lucide-react | Used by components |
| Client data state | React state/context and TanStack Query dependency | Prototype-level; no authoritative API data source |
| Notifications | Sonner | Dependency/components present |
| Package manager | Bun lockfile (`bun.lock`) | Present |
| Backend/API | Not confirmed in completed prototype | Not production-ready |
| Database | Not confirmed | Not implemented/verified |
| Authentication | Demo role selector only | Not real authentication |
| Authorization | Client-side demo scope helpers | Not server/database enforcement |
| PRAYAS integration | No live connector confirmed | Mock/synthetic data only |

### Current code areas observed

- `src/components/prayas/analytics.tsx`
- `src/components/prayas/common.tsx`
- `src/components/prayas/context.tsx`
- `src/components/prayas/drawers.tsx`
- `src/components/prayas/graph.tsx`
- `src/components/prayas/shell.tsx`
- `src/lib/prayas-data.ts`
- `src/styles.css`
- `roadmap.md`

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
