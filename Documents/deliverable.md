# Master Deliverables & Document Index — PRAYAS Scheme Intelligence

**Document Purpose:** Consolidated register of all project deliverables, ordered reading sequence of project documentation, and detailed specification of the core **Weighted Percentage Benchmarking & Peer-Gap Algorithm**.

---

## 1. Ordered Documentation Index

Read and maintain the `Documents/` folder in this logical order:

| Order | Document | Role |
|---|---|---|
| 1 | [prd.md](file:///c:/Users/Kartik/OneDrive/Desktop/Prayas_Cross_Scheme_Platform/Documents/prd.md) | Product vision, problem statement, roles, functional & non-functional requirements |
| 2 | [spec.md](file:///c:/Users/Kartik/OneDrive/Desktop/Prayas_Cross_Scheme_Platform/Documents/spec.md) | System modules, data schema, KPI compatibility rules, benchmarking & gap formulas, APIs, security |
| 3 | [techstack.md](file:///c:/Users/Kartik/OneDrive/Desktop/Prayas_Cross_Scheme_Platform/Documents/techstack.md) | Current prototype inventory vs. target SPA + FastAPI + PostgreSQL architecture |
| 4 | [phase-wise.md](file:///c:/Users/Kartik/OneDrive/Desktop/Prayas_Cross_Scheme_Platform/Documents/phase-wise.md) | Vertical-slice roadmap from Phase 0 foundation through pilot & release |
| 5 | [process.md](file:///c:/Users/Kartik/OneDrive/Desktop/Prayas_Cross_Scheme_Platform/Documents/process.md) | Incremental delivery lifecycle, review gates, onboarding, and definition of done |
| 6 | [workflow.md](file:///c:/Users/Kartik/OneDrive/Desktop/Prayas_Cross_Scheme_Platform/Documents/workflow.md) | End-to-end analyst, submission, compatibility, benchmarking, gap, and RBAC workflows |
| 7 | [code standards.md](file:///c:/Users/Kartik/OneDrive/Desktop/Prayas_Cross_Scheme_Platform/Documents/code%20standards.md) | TypeScript/Python conventions, KPI integrity rules, security, testing checklist |
| 8 | [brand.md](file:///c:/Users/Kartik/OneDrive/Desktop/Prayas_Cross_Scheme_Platform/Documents/brand.md) | Visual tokens, provenance badges, neutral tone, chart/graph accessibility |
| 9 | [status.md](file:///c:/Users/Kartik/OneDrive/Desktop/Prayas_Cross_Scheme_Platform/Documents/status.md) | Current build status, known blockers, and immediate next actions |
| 10 | [deliverable.md](file:///c:/Users/Kartik/OneDrive/Desktop/Prayas_Cross_Scheme_Platform/Documents/deliverable.md) | **This file** — consolidated deliverables inventory & primary benchmarking deliverable |

---

## 2. Primary Deliverable: Weighted Percentage Benchmarking & Peer-Gap Algorithm

> **Priority #1 Deliverable:** A transparent, deterministic algorithm and visual workbench for benchmarking districts/states across comparable or construct-similar scheme KPIs, handling unequal KPI availability, and matching lagging regions against both **Local** and **National** benchmarks.

### 2.1 Core Requirements Addressed
1. **Percentage-Based Weighted Matrix:**
   - Every KPI included in a benchmark matrix is evaluated as a normalized percentage ($0\text{–}100\%$, preserving flagged `>100%` anomalies separately without silent clipping).
   - High-impact KPIs carry higher explicit weights ($w_k$) defined in the benchmark matrix (e.g., core outcome/coverage metrics weighted higher than secondary process metrics).
2. **Handling Similar (Non-Identical) KPIs Across Schemes & Regions:**
   - Different schemes or states may track KPIs that are not identical IDs but measure a compatible construct (e.g., `DIRECT` or `TRANSFORMABLE` pairs mapped into a shared **Benchmark Construct Slot**).
   - Before placing a KPI into a benchmark slot, the **Deterministic Compatibility Gate** verifies unit, beneficiary unit, denominator validity, LGD granularity, and periodicity. `INCOMPATIBLE` metrics are blocked from mixing.
3. **Two-Tier Benchmark Lines:**
   - **Local / Regional Benchmark ($B_{\text{local}}$):** Computed across valid peer districts within the selected State/UT or nearby region cluster.
   - **National / Complete India Benchmark ($B_{\text{national}}$):** Computed across all valid districts nationally (or configured national parity target), representing the line above which regions are considered **at par**.
4. **Data Inconsistency & Unequal KPI Availability Guard:**
   - Districts frequently report **fewer KPIs** than peers due to scheme applicability or reporting lag.
   - Missing KPIs are **never coerced to `0%`**. Instead:
     - Weights are re-normalized over the available KPIs for that district:
       $$S_g = \frac{\sum_{k \in K_{\text{avail}}(g)} w_k \cdot p_{g,k}}{\sum_{k \in K_{\text{avail}}(g)} w_k}$$
     - Every scored district exposes `available_kpi_count`, `total_kpi_count`, `weight_coverage_pct`, and `data_completeness_status` (`COMPLETE`, `PARTIAL_DATA`, or `INSUFFICIENT_DATA`).
     - Districts below a minimum weight coverage threshold (default `50%`) are marked `INSUFFICIENT_DATA` and excluded from benchmark averages and ranking so incomplete data does not distort rankings or artificially depress scores.
5. **Above-Average vs. Below-Average Gap & Peer Matching:**
   - Computes both `gap_vs_local = S_g - B_local` and `gap_vs_national = S_g - B_national`.
   - Classifies every district into one of four benchmark tiers:
     - `ABOVE_BOTH` (at par locally and nationally)
     - `ABOVE_LOCAL_BELOW_NATIONAL` (leading local peers, below national par)
     - `BELOW_LOCAL_ABOVE_NATIONAL` (above national par, trailing local peers)
     - `BELOW_BOTH` (lagging both local and national benchmarks)
   - Automatically matches each below-benchmark district with nearby/same-state **Benchmark Peer Districts** that meet or exceed the benchmark, highlighting the exact weighted KPIs driving the gap.
6. **Graphical Visualization:**
   - Interactive benchmark chart plotting districts & nearby locations against horizontal/vertical **Local Benchmark** and **National Benchmark** reference lines, with visual indicators for `PARTIAL_DATA` and `ANOMALY` caveats plus a sortable table fallback.

---

## 3. Complete Deliverables Register (Vertical Slice → Full Platform)

| ID | Deliverable | Phase | Target Location | Acceptance Criteria |
|---|---|---|---|---|
| **D1** | **Weighted Benchmarking & Peer-Gap Engine** (algorithm + API + graphical view) | Phase 0 | `backend/app/services/benchmark.py`, `/api/v1/benchmarks`, Frontend Benchmark View | Handles weighted `%` scores, unequal KPI counts (`PARTIAL_DATA` / `INSUFFICIENT_DATA`), Local vs. National lines, peer matching, and unit tests |
| **D2** | **Deterministic KPI Compatibility Engine** | Phase 0 | `backend/app/services/compatibility.py`, `/api/v1/compatibility` | Classifies `DIRECT`, `TRANSFORMABLE`, `CONTEXTUAL`, `INCOMPATIBLE`; blocks direct subtraction/ratio across mismatched units |
| **D3** | **2D Interactive Relationship Graph & Comparability Matrix** | Phase 0 | Frontend Graph + Matrix View, `/api/v1/relationships` | React Flow 2D graph with Red/Blue/Yellow/No-line semantics, node/edge evidence drawers, and accessible sortable table fallback |
| **D4** | **Beneficiary Coverage & Gap Analysis Engine** | Phase 0 | `backend/app/services/gaps.py`, `/api/v1/gaps` | Enforces denominator `> 0`; missing denominator returns `UNAVAILABLE` (not `0`); `actual > eligible` flagged as `ANOMALY_ACTUAL_EXCEEDS_ELIGIBLE` |
| **D5** | **Realistic Flagship Seed Dataset & CLI** | Phase 0 | `backend/app/seed.py` | Models MGNREGA, PMAY-G, PM-KISAN, Jal Jeevan Mission across Rajasthan, MP, Odisha with intentional messy edge cases (missing denominators, unequal KPIs, LGD level mismatches, anomalies) |
| **D6** | **Server-Side Authorization & Geographic Scope** | Phase 0 | `backend/app/auth.py`, `/api/v1/auth/demo-token` | Protected reads and writes enforce dataset grants plus State/District scope; demo sign-in is disabled by default |
| **D7** | **PRAYAS Core Parity Modules** | Phase 1 | Frontend + FastAPI Core Routes | National overview, sector/ministry/scheme explorers, LGD drill-down maps, time-series, and data-due/quality alerts |
| **D8** | **Governed Data Ingestion & Approval Pipeline** | Phase 2 | Backend Staging + Governance UI | Immutable raw snapshots, 7-state submission/approval workflow, duplicate checks, audit log, Parichay/SSO integration |
| **D9** | **Context/Confounder & ML Forecasting Layer** | Phases 4–6 | Python ML/Stats Services | Confounder-adjusted analysis, chronological time-series validation, model registry, uncertainty bands, analyst feedback queue |
| **D10** | **Pilot Readiness, Security & UAT Package** | Phase 7 | Deployment + Security Review | Non-prod government environment deployment, RBAC penetration tests, expert sign-off, production checklist |
| **D11** | **Four-Page Scheme/State Workbench** | Current redesign | `frontend/src/App.tsx`, `frontend/src/components/ExplorerPages.tsx` | Home, scheme-first explorer, state-first explorer and Settings; scheme-vs-scheme compatibility label; median markers; client-side forecast scenario; synthetic/district provenance |
| **D12** | **Admin Dataset Permission Management** | Current redesign | `backend/app/models.py`, `/api/v1/admin/users`, `frontend/src/components/AdminSettings.tsx` | Admin-only account/grant management; read-only regular defaults; edit/add require grants; audit changes; role/geographic scope is still server-enforced |

## 4. Confirmed redesign decisions

- Comparison basis: **scheme vs. scheme**. A KPI compatibility result controls whether direct comparison/arithmetic is permitted.
- Forecast what-if: client-side adjustment over fetched historical/baseline data; no new backend endpoint or persisted scenario.
- Available data: synthetic district observations only; do not describe them as live or city-level. Use real scheme identities, label simulated values.
- Missing data: preserve source `NULL`; display median of same-state peers for that scheme/KPI/period, falling back to scheme peers; render with a black outlined marker and page legend. If peers are unavailable, display unavailable.
- Original handwritten note point 7 was blank. It remains unspecified; do not infer a feature.

