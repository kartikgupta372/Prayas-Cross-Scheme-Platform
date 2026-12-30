# System Specification

## 1. Product architecture

The platform consists of three logical areas:

- **PRAYAS Core:** scheme/KPI monitoring and visualization.
- **Cross-Scheme Intelligence:** derived analytical layer.
- **Platform Governance:** identity, roles, approvals, audit and model governance.

PRAYAS/source MIS remains the source of truth. The extension must not change upstream values.

## 2. Navigation specification

The primary application shell contains four pages:

1. **Home dashboard:** scheme and State/UT filters; available district values paired with their state averages.
2. **Scheme explorer:** scheme-first selection, State/UT drill-down, district charts, and scheme-vs-scheme comparison.
3. **State explorer:** reuse the explorer components, with a selected state and state-first controls.
4. **Settings:** administrator-only user provisioning, dataset read/edit/add grants, and permission audit events.

Do not label district aggregates as city readings or synthetic seed observations as live data. Existing analytic modules may be composed within these pages, but must not add another top-level page.

### PRAYAS Core

- National Overview
- Sector Explorer
- Ministry & Department Explorer
- Scheme Dashboards
- Thematic Dashboards
- Comparative Analysis
- State / UT Performance
- District & Map Explorer
- Time Series & KPI Trends
- Quadrant & Exploratory Analysis (where supported)
- Data Operations & Quality
- Scheme / KPI Onboarding

### Cross-Scheme Intelligence

- Benchmark & Peer-Gap Explorer (Local vs. National Benchmarks)
- Relationship Graph (2D Interactive Graph + Comparability Matrix)
- KPI Compatibility
- Beneficiary & Eligibility Gaps
- Context / Confounder Analysis
- ML Classification & Clustering
- Predictions & Early Warning
- What-if Scenarios
- Reports & Analyst Insights

### Platform Governance

- Workflow / Model Registry
- User Roles & Geographic Scope
- Approvals & Audit Log

## 3. Core data model

### `schemes`

- `scheme_id` (source-preserved stable identifier)
- `scheme_name`, `ministry_id`, `department_id`, `sector_id`
- `objective`, `benefit_type`, `target_population`
- `eligibility_rule_version`, `status`, `source_system`

### `kpis`

- `kpi_id`, `kpi_name`, `description`, `category`
- `unit`, `beneficiary_unit`, `numerator_definition`, `denominator_definition`
- `direction`, `periodicity`, `expected_due_rule`

### `scheme_kpis`

- `scheme_id`, `kpi_id`, `target_definition`, `geography_level`, `active_from`, `active_to`

### `geographies`

- `lgd_code`, `name`, `level`, `parent_lgd_code`, `state_code`, `valid_from`, `valid_to`
- Never fabricate an LGD code. Preserve source code and mapping version.

### `observations`

- `observation_id`, `scheme_id`, `kpi_id`, `geography_lgd_code`
- `period_start`, `period_end`, `periodicity`
- `value`, `numerator_value`, `denominator_value`, `unit`
- `source_id`, `received_at`, `source_updated_at`, `dataset_version`, `quality_status`

### `eligibility_rules`

- `rule_id`, `scheme_id`, `version`, `effective_from`, `effective_to`
- Structured conditions plus official text/source reference.

### `context_variables`

- `variable_id`, `geography_lgd_code`, `period`, `value`, `unit`, `source`, `quality_status`.

### `scheme_relationships`

- `relationship_id`, `scheme_a_id`, `scheme_b_id`, `scope_lgd_code`, `period`
- `similarity_score`, `similarity_class`, `relationship_types`
- `kpi_compatibility`, `beneficiary_compatibility`, `eligibility_compatibility`
- `evidence`, `limitations`, `method_version`, `validation_status`.

### Governance entities

- `users`, `roles`, `scope_assignments`, `submissions`, `approvals`, `audit_events`.
- `dataset_permissions` (`user_id`, `dataset_key`, `can_read`, `can_edit`, `can_add`, `changed_by`, `updated_at`), unique per user/dataset.
- `datasets`, `model_registry`, `model_runs`, `predictions`, `analyst_feedback`.

## 4. KPI compatibility logic

Compatibility must be multi-dimensional, **deterministic (rule-based first)**, and transparent. Any future NLP/semantic similarity scores are non-authoritative hints and must never override unit, denominator, or periodicity gates.

Dimensions:
- Concept/definition.
- Unit and beneficiary unit.
- Numerator and denominator.
- Target population and eligibility.
- Geography level and LGD alignment.
- Periodicity and reporting window.
- Source quality and data freshness.

Compatibility classes:

| Class | System behavior |
|---|---|
| Direct | Direct comparison permitted after validating shared scope and period |
| Transformable | Apply documented transformation and show formula |
| Contextual | Analyze co-movement/pathway; do not subtract raw numbers |
| Incompatible | Block direct comparison and show reason |

## 5. Relationship graph specification

- Graph data must be scoped to selected State/UT, district and period.
- Nodes represent schemes and are colored by domain/sector.
- Edges represent supported candidate relationships.
- Red = highly comparable; Blue = partially comparable; Yellow = edge-case similarity; no edge = not similar.
- Similarity threshold values must be configurable and documented after expert validation; do not treat arbitrary thresholds as policy truth.
- Edge drawer shows score, class, matching dimensions, matched KPIs, eligibility and beneficiary compatibility, geography/time alignment, evidence, limitations, model version and review state.
- Node drawer shows scheme profile, objective, target group, eligibility, KPIs, values and trends.
- Provide an accessible table with all candidate pairs and a way to search no-connection pairs.

## 6. Gap calculation specification

For a valid compatible population/unit:

`coverage_rate = actual_beneficiaries / eligible_population * 100`

`coverage_gap = eligible_population - actual_beneficiaries`

Guard conditions:
- Eligible population must be defined and greater than zero.
- Actual count and eligible population must use same unit, population, geography and period.
- If actual exceeds eligible, flag as data-quality/definition issue; do not silently clip.
- If numerator/denominator missing, return unavailable, not zero.
- Do not calculate gap for incompatible units or unverified denominators.

## 6A. Weighted percentage benchmarking & peer-gap specification

Every benchmark matrix defines weighted KPI slots ($w_k > 0$, normalized as percentages $p_{g,k} \in [0, 100]$). Similar-but-non-identical KPIs across schemes or regions may map to a shared construct slot only after passing deterministic compatibility checks (`DIRECT` or `TRANSFORMABLE`).

Composite score for geography $g$ over available KPIs $K_{\text{avail}}(g)$:
$$S_g = \frac{\sum_{k \in K_{\text{avail}}(g)} w_k \cdot p_{g,k}}{\sum_{k \in K_{\text{avail}}(g)} w_k}$$

Guard conditions for unequal KPI counts:
- Missing KPIs remain missing and are never coerced to `0%`.
- If weight coverage $W_{\text{avail}}(g) / W_{\text{total}} < 0.50$ (configurable threshold), mark `INSUFFICIENT_DATA` and exclude from benchmark averages and ranking.
- If $0.50 \le \text{coverage} < 1.0$, mark `PARTIAL_DATA` and surface `available_kpi_count / total_kpi_count` and missing KPIs alongside the score.
- Compute both **Local / Regional Benchmark ($B_{\text{local}}$)** (within state/peer cluster) and **National / All-India Benchmark ($B_{\text{national}}$)**, classify each district's tier (`ABOVE_BOTH`, `ABOVE_LOCAL_BELOW_NATIONAL`, `BELOW_LOCAL_ABOVE_NATIONAL`, `BELOW_BOTH`), and match below-benchmark districts to nearby/same-state benchmark peers.

## 7. Prediction specification

Every prediction record should include:

- Target KPI and geography.
- Forecast horizon and timestamp.
- Model name/version.
- Dataset and feature versions.
- Training period and validation period.
- Actual historical values.
- Prediction and uncertainty interval.
- Evaluation metrics and known caveats.
- Generation time and reviewer status.

Time-series validation must preserve time order. Never train/test split randomly across future/past observations.

## 8. API boundary (illustrative contracts)

These are proposed API routes; no live APIs are confirmed.

- `GET /api/v1/schemes`
- `GET /api/v1/schemes/{scheme_id}`
- `GET /api/v1/kpis`
- `GET /api/v1/observations?scheme_id=&kpi_id=&lgd_code=&period=`
- `GET /api/v1/comparisons`
- `GET /api/v1/benchmarks?state_code=&period=`
- `GET /api/v1/relationships?lgd_code=&period=`
- `GET /api/v1/gaps?scheme_id=&lgd_code=&period=`
- `GET /api/v1/predictions?scheme_id=&kpi_id=&lgd_code=`
- `POST /api/v1/data-submissions`
- `POST /api/v1/data-submissions/{id}/validate`
- `POST /api/v1/data-submissions/{id}/approve`
- `POST /api/v1/analyst-feedback`
- `GET /api/v1/audit-events`
- `GET /api/v1/admin/users`
- `POST /api/v1/admin/users` (regular user only; read-only defaults)
- `GET /api/v1/admin/users/{user_id}/permissions`
- `PUT /api/v1/admin/users/{user_id}/permissions`

All data/analytics endpoints authenticate and enforce dataset grants and geographic scope server-side. Admin routes require `platform_admin`. Permission updates replace the target regular user's dataset grants and write an append-only audit event. Demo-token issuance is disabled unless the local/development flag is explicitly enabled.

## 9. Security specification

- **Vertical slice / dev:** Simple JWT/session authentication in FastAPI with server-side role + geographic scope middleware for the 5 roles; demo role switching gated behind a local/dev flag only.
- **Production target:** Approved Parichay/SSO identity integration boundary.
- No public registration.
- Role + geographic scope checks for every request.
- Default deny.
- New regular accounts receive read-only access to catalog, observations and analytics. No add/edit permission is implied by role. Only platform administrators can grant dataset-level read/edit/add access. Platform-admin privileges are separate and cannot be changed through the regular-user permission editor.
- Reads require an explicit dataset read grant. Submission requires `observations.add`; publication/approval requires `observations.edit`. Geographic checks remain independent and apply even when a dataset permission is granted.
- Account provisioning and permission changes are audit logged with before/after grants.
- Database access policies and server-side checks.
- Audit authentication, authorization failures, data updates, approvals, exports and model runs.
- Separate demo access from real institutional identity.
- Use only synthetic demo data until approved data access is granted.

## 12. Missing observations and forecast scenario

- Preserve source values as `NULL`. For display only, fill a missing district value with the median of non-missing same-state peers for that scheme/KPI/period; if none exist, use the scheme-wide median for the same KPI/period. If neither group has values, render unavailable.
- Render imputed values with a black outlined marker and a one-line page legend. Never write display imputations into source observations or use them as training values. Preserve reported outliers and visually flag them for review.
- The forecast what-if interaction changes a client-side scenario slope over fetched baseline history/forecast. It does not update backend data and does not require a new forecast endpoint.
- Chart comparison axes are **scheme vs. scheme**. Display the deterministic KPI compatibility class; block difference/ratio operations unless the gate explicitly allows direct comparison. Label contextual comparisons.

## 13. Source-note decisions

- Handwritten note point 7 was blank and remains unspecified; do not infer scope.
- The current seed dataset is synthetic and district-level. No live city-level source is configured.

## 10. Operational states

Data item states: `RECEIVED`, `VALIDATING`, `REJECTED`, `PENDING_REVIEW`, `APPROVED`, `PUBLISHED`, `SUPERSEDED`.

Model states: `DRAFT`, `TRAINING`, `EVALUATING`, `PENDING_APPROVAL`, `APPROVED`, `DEPLOYED`, `RETIRED`, `FAILED`.

Relationship states: `CANDIDATE`, `POLICY_SUPPORTED`, `STATISTICALLY_SUPPORTED`, `CAUSALLY_EVALUATED`, `REJECTED`, `NEEDS_REVIEW`.

## 11. Acceptance test themes

- Correct global filter propagation.
- Correct geography drill-down and LGD lineage.
- KPI comparability gates.
- Coverage and denominator edge cases.
- 2D relationship graph edge/node selection and comparability matrix/table fallback.
- Role-specific allowed/denied access.
- Upload validation, duplicate detection and versioning.
- Model prediction provenance and uncertainty.
- Audit logging and export controls.
- Full route, accessibility, responsive and build checks.
