# Phase-wise Implementation Plan

## Overview

Build in a **vertical slice first** before expanding to full PRAYAS Core parity or ML. The immediate priority is to stabilize/scaffold the local frontend + FastAPI/PostgreSQL backend and ship **Weighted Percentage Benchmarking + KPI Comparability + Beneficiary Gap Analysis** end-to-end using realistic synthetic flagship schemes.

## Phase 0 — Vertical Slice Foundation (Prototype + FastAPI + Seed Data)

**Goal:** Establish a build-clean local SPA, a single Python FastAPI + PostgreSQL backend, the Weighted Benchmarking & Peer-Gap engine, and realistic messy seed data.

Tasks:

- Scaffold/migrate the local Vite + React + TypeScript + TanStack Router SPA (managed via `npm`) and fix any TypeScript/build errors.
- Implement the **Weighted Percentage Benchmarking & Peer-Gap Algorithm** (supporting similar construct-mapped KPIs, unequal KPI availability per district, Local vs. National benchmark lines, peer matching, and graphical visualization).
- Replace the Three.js 3D graph with a 2D interactive graph (`@xyflow/react`) + sortable comparability matrix.
- Stand up Python FastAPI + PostgreSQL (with SQLite local fallback) including `dataset_version` and `quality_status` columns.
- Implement JWT/session auth in FastAPI with server-side role/geographic-scope middleware for the 5 roles (keeping demo role switching behind a local/dev flag).
- Create a repeatable Python CLI/seed script modeling 4–5 realistic flagship schemes (e.g., MGNREGA, PMAY-G, PM-KISAN, Jal Jeevan Mission) with intentional messy edge cases (unit mismatches, missing denominators, unequal district KPI counts, LGD level mismatches).
- Consolidate all deliverables and benchmark specifications in [deliverable.md](file:///c:/Users/Kartik/OneDrive/Desktop/Prayas_Cross_Scheme_Platform/Documents/deliverable.md).
- Run lint, typecheck, build and unit/API tests.

Deliverables:

- Build-clean SPA + FastAPI/PostgreSQL vertical slice.
- Seeded realistic scheme dataset with edge-case test coverage.
- Updated `status.md`.

Exit criteria: no known typecheck/build errors; auth, compatibility gates, and gap math pass automated tests.

## Phase 1 — PRAYAS Core parity

**Goal:** Ensure the website retains and exposes PRAYAS's established functionality.

Tasks:

- National/single-window KPI overview.
- Sector and ministry/department explorers.
- Scheme-level dashboards and thematic views.
- Multi-dimensional comparative dashboards.
- State/UT leaders and laggards.
- Maps and geography drill-down using real supported LGD hierarchy.
- Time-series views at source-supported periodicities.
- Graphs, tables and actionable-insight views; quadrant/exploratory views where required.
- Data freshness, due alerts and quality monitoring.
- Scheme/KPI onboarding workflow.

Deliverables: navigable PRAYAS Core experience with consistent filters and data provenance.

Exit criteria: each required core view has a route, working demo interaction and documented data contract.

## Phase 2 — Data foundation and governance

**Goal:** Establish trusted source data, metadata, access and update controls.

Tasks:

- Scheme/KPI/geography/observation/context schema.
- KPI dictionary and numerator/denominator definitions.
- LGD-based geographic mappings.
- Immutable raw snapshots and versioned normalized data.
- Data validation, duplicate detection, due alerts and quality review queue.
- Submission, correction and approval process.
- Institutional identity integration design and server-side role/geography authorization.
- Audit logging.

Deliverables: governed data foundation and secure integration contracts.

Exit criteria: data lineage and permissions pass tests; no production data accepted through an unapproved route.

## Phase 3 — Comparability and scheme relationship engine

**Goal:** Decide which schemes/KPIs can be meaningfully related.

Tasks:

- Scheme taxonomy and eligibility metadata.
- KPI compatibility classes (direct, transformable, contextual, incompatible).
- Unit/population/geography/period validation.
- Rule-based candidate generation.
- Relationship evidence model and human review status.
- Multi-layer relationship graph and evidence drawer.

Deliverables: explainable relationship explorer.

Exit criteria: domain reviewers validate candidate pairs; incompatible comparisons are blocked.

## Phase 4 — Beneficiary gap and contextual analysis

**Goal:** Detect coverage gaps and help analysts investigate contributing factors.

Tasks:

- Eligible population estimates by scheme and geography.
- Eligible-versus-actual coverage calculations.
- Application-to-benefit funnel where the data exists.
- Multi-scheme geographic gap views.
- Context variables and confounder analysis.
- Aggregate-only safeguards; beneficiary overlap only when separately authorized linked data/aggregate overlaps exist.

Deliverables: district/state gap analysis and contextual evidence panels.

Exit criteria: all gaps have matching units/denominators and clear source/period; no unsupported household overlap inference.

## Phase 5 — ML classification, clustering and anomaly detection

**Goal:** Automate selected analyst tasks after the metadata/data foundation is trusted.

Tasks:

- Scheme and KPI classification.
- Semantic candidate matching.
- District clustering.
- Data/performance anomaly detection.
- Expert-labelled validation dataset and feedback review queue.

Deliverables: model registry, evaluation report and model outputs with evidence.

Exit criteria: models outperform documented baselines and have accepted limitations.

## Phase 6 — Forecasting and decision support

**Goal:** Predict selected KPI trajectories and provide transparent scenario tools.

Tasks:

- Baseline forecasts and comparison with ML models.
- Chronological holdout evaluation.
- Uncertainty intervals and horizon controls.
- Early warning alerts.
- What-if scenario engine.
- Exportable reports with methodology and caveats.

Deliverables: prediction workspace and decision-support reports.

Exit criteria: forecast quality is measured on unseen periods; no forecast is presented as a guaranteed outcome.

## Phase 7 — Pilot, security assessment and release

**Goal:** Run a controlled pilot with authorized users.

Tasks:

- Deploy to approved non-production environment.
- Conduct security review, access-control tests and data-protection review.
- Validate with scheme/domain experts and state/district analysts.
- Test data freshness, failures, recovery, load and audit.
- Complete documentation and training.
- Obtain formal approvals before production deployment.

Deliverables: pilot report, sign-offs, production readiness checklist.

Exit criteria: all security, functional, analytical and deployment gates are passed.

## Priority rule

Do not move to advanced deep learning merely because it is available. Move forward when the dataset size, historical length, label quality and problem definition justify it. A clear rule-based or statistical baseline is required first.
