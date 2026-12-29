# Project Status

**Status date:** 29 December 2026  
**Project:** PRAYAS Scheme Intelligence  
**Lovable project ID:** `f07ffd41-96d9-4e36-9acc-8b9afe93bcc0`  
**Editor:** https://lovable.dev/projects/f07ffd41-96d9-4e36-9acc-8b9afe93bcc0  
**Preview:** https://id-preview--f07ffd41-96d9-4e36-9acc-8b9afe93bcc0.lovable.app

## 1. Overall status

**Local Phase 0 vertical slice (`backend/` + `frontend/` + `docker-compose.yml`) is implemented and build/test-verified on synthetic flagship scheme data, but is not connected to live PRAYAS data or approved for production.**

The earlier Lovable prototype (`f07ffd41-96d9-4e36-9acc-8b9afe93bcc0`) remained `out_of_credits` with unverified Three.js errors and was superseded by the clean local workspace:
- **Backend (`backend/`):** FastAPI + SQLAlchemy (PostgreSQL target with SQLite local fallback), JWT/session RBAC for all 5 roles, deterministic KPI compatibility gates, beneficiary gap guardrails, Weighted Percentage Benchmarking & Peer-Gap engine, and repeatable Python seed script (`MGNREGA`, `PMAY-G`, `PM-KISAN`, `JJM` with messy edge cases). `pytest` passes 6/6 tests.
- **Frontend (`frontend/`):** Vite + React + TypeScript + TanStack Router SPA with Benchmarks & Peer Gaps (Recharts Local vs. National lines), 2D Relationship Graph (`@xyflow/react`) + Comparability Matrix, KPI Compatibility Gate Inspector, and Beneficiary Gap Analysis. `tsc -b && vite build` passes cleanly.

## 2. Implemented / present in project changes (not yet build-verified)

The current change set includes:

- Shared workbench shell and navigation component.
- Synthetic scheme catalogue with 10 fictional scheme profiles.
- Synthetic relationship data with red/blue/yellow candidate edges.
- Scheme metadata including domain, beneficiary unit, target population, eligibility, KPI, numerator and denominator.
- Three.js / React Three Fiber graph component with OrbitControls, clickable scheme nodes and relationship lines.
- Graph/table view control, domain and relationship filters, score labels and legend.
- Relationship evidence/limitation fields in demo data.
- KPI compatibility check component.
- Eligible-versus-actual coverage logic and synthetic district coverage rows.
- Prediction/forecast component work in analytics module (must be build-verified).
- Demo roles: Platform Admin, Central Analyst, State Data Contributor, State Analyst and District Viewer.
- Client-side demonstration scope helpers and role selector.
- Roadmap file in project.

### Synthetic data caveat

The current demo data contains fictional scheme names such as Rural Livelihood Mission, Household Resilience Fund, Skills for Tomorrow, Community Health Access, Learning Continuity Grant and Water for Every Home. These are illustrative placeholders and must not be presented as official PRAYAS scheme records. The current synthetic geography list includes Rajasthan, Madhya Pradesh and Odisha with sample districts. These are not a complete or authoritative geographic catalogue.

## 3. Known blockers and incomplete work

| Area | Current status |
|---|---|
| Build/typecheck | Errors reported; not fixed or verified |
| Three.js graph | Component written; needs build and interaction verification |
| Scheme Explorer | Component written; route completeness not verified |
| Gap Analysis | Component written; formula and UI tests required |
| Prediction view | Component code exists; model is illustrative, not a trained production model |
| Data Workspace | Reported unfinished |
| Model & Workflow | Reported unfinished/read-only or incomplete |
| Access & Audit | Reported unfinished; role selector is demo-only |
| Routing | Some destinations reported unfinished |
| Backend/API | No confirmed production backend/API |
| Database | No confirmed production database |
| Authentication | No real Parichay/SSO authentication |
| Authorization | No verified server-side or database-level geographic enforcement |
| PRAYAS integration | No live API/export integration confirmed |
| PRAYAS Core parity | Expansion request submitted; not yet confirmed implemented |
| Testing | No completed end-to-end verification |
| Production deployment | Not published; not approved |

## 4. PRAYAS-core expansion request

A follow-up request was sent to the existing Lovable project to restructure it into:

1. PRAYAS Core (national overview, sector/ministry/thematic views, scheme dashboards, comparison, State/UT performance, maps, time-series, analysis, data operations and onboarding).
2. Cross-Scheme Intelligence (relationship graph, KPI compatibility, gap/context analysis, ML, prediction, scenarios and analyst insights).
3. Platform Governance (identity integration boundary, roles/scope, approvals and audit).

At the last status check, this request was queued/paused and had not been confirmed as implemented. Re-check Lovable message/project status before treating these modules as present.

## 5. Immediate next actions

1. Run local dev stack (`uvicorn app.main:app --reload` in `backend/` and `npm run dev` in `frontend/`) or bring up PostgreSQL via `docker-compose up -d`.
2. Add Alembic migrations and switch `DATABASE_URL` to PostgreSQL when deploying beyond local SQLite.
3. Expand Phase 1 PRAYAS Core parity modules (sector/ministry explorers, LGD drill-down maps, time-series, and data-due alerts).
4. Implement Phase 2 governed submission/approval workflow and institutional Parichay/SSO integration after authority contract sign-off.
5. Conduct security, data governance, and user acceptance review before any real data integration.

## 6. Release readiness rule

Do not call the application complete, production-ready, government-approved, Parichay-integrated or connected to live PRAYAS data until those claims have been independently verified. Use the phrase **“synthetic prototype”** until build, feature, security and source-integration checks are complete.
