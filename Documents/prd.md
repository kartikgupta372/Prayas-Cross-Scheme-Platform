# Product Requirements Document (PRD)

## 1. Product summary

**Working name:** PRAYAS Scheme Intelligence  
**Positioning:** An enhanced analytical layer built on top of PRAYAS.  
**Primary users:** Government data analysts, scheme/programme analysts, authorized state data contributors, state/district administrators and central policy analysts.

The platform preserves PRAYAS's core scheme-monitoring and visualization capabilities while adding explainable cross-scheme analysis. It helps authorized analysts understand scheme performance across sectors, ministries, locations and time; identify comparable KPIs; discover candidate relationships between schemes; examine beneficiary coverage gaps; account for contextual factors; and forecast selected indicators.

This is an analyst decision-support platform. It does not automatically make policy decisions, determine an individual's entitlement, approve/reject beneficiaries, or replace official scheme MIS systems.

## 2. Background and rationale

PRAYAS is described by the National Informatics Centre (NIC) as a data-driven framework for monitoring flagship government schemes using identified KPIs. The NIC description says the platform captures aggregated anonymous data from scheme IT systems through APIs at agreed frequency and granularity, and supports analysis across sector, department, state, district and time.

NIC's published PRAYAS capabilities include API-based data transfer, data-quality monitoring and alerts, analytics/BI visualizations, Local Government Directory (LGD) geographic integration, quick scheme/KPI onboarding, continuous addition of schemes/features, comparative dashboards and identification of leading/lagging States/UTs.

The proposed product must retain these capabilities and provide a new analytical extension. It must not simply reproduce a generic dashboard or imply that current PRAYAS cannot perform any comparative/interrelationship analysis.

## 3. Problem statement

Analysts need a consistent way to move from scheme-level monitoring to evidence-backed cross-scheme investigation. Key challenges include:

- Scheme KPIs may use different units, populations, denominators, eligibility rules and reporting periods.
- Similar-looking beneficiary totals may not represent comparable groups.
- Aggregate scheme totals do not reveal household/person overlap.
- District differences may be influenced by demographic, economic, geographic, infrastructure or administrative factors.
- Correlation between scheme indicators does not by itself prove that one scheme caused an outcome in another.
- Analysts need traceable explanations, data provenance, model versions and human review before results are treated as actionable.

## 4. Product objectives

1. Preserve PRAYAS's core monitoring, comparison, visualization and data-operation experience.
1a. Add a saturation point that tells that is the district saturated or not for that particular scheme.
1b. Add risk factor it shows the district with lowest percentages and the gap from the saturation they have for particular scheme in a particular state or from national saturation
1c. Also give the list of districts in a state who have overperformed on benchmark and neering saturation along with it's percentage difference from saturation. 
2. Provide a standardized metadata structure for schemes, KPIs, geography, time periods, eligibility and beneficiary units.
3. Determine which scheme/KPI pairs are directly comparable, transformable, contextually related or incompatible.
4. Identify candidate scheme relationships and explain the supporting evidence and limitations.
5. Calculate eligible-versus-covered gaps only where units, populations and definitions are compatible.
6. Enable district/state-level comparison and drill-down at available data granularity.
7. Surface context variables and potential confounders that may influence measured relationships.
8. Offer transparent classification, clustering, anomaly detection and forecasting where historical data is sufficient.
9. Provide secure, role-scoped access, controlled data updates, approvals and audit trails.
10. Make all derived findings reproducible through source lineage, dataset versions and model versions.

## 5. Non-goals

- Replacing PRAYAS or scheme-specific MIS platforms.
- Modifying upstream PRAYAS source values.
- Scraping restricted PRAYAS pages or bypassing authentication.
- Inferring individual beneficiary identity from anonymous aggregates.
- Claiming individual/household overlap without separately authorized linked data or valid overlap aggregates.
- Treating similarity scores or correlations as evidence of causal impact.
- Automatically approving, rejecting or prioritizing individual beneficiaries using ML.
- Deploying to production government infrastructure before institutional approval and security review.

## 6. User roles

| Role                   | Intended permissions                                                                       |
| ---------------------- | ------------------------------------------------------------------------------------------ |
| Platform Administrator | Manage users, roles, geographic assignments, system configuration and audit access         |
| Central Analyst        | View authorized national/state data, run analyses and review findings within granted scope |
| State Data Contributor | Submit/update data only for assigned State/UT and permitted schemes/KPIs                   |
| State Analyst          | Analyze and review data only for assigned State/UT                                         |
| District Viewer        | View approved analytics only for assigned district(s)                                      |

A role label in the frontend is not sufficient security. Production authorization must be enforced by trusted server/API and database policies. Public self-registration must be disabled unless formally approved.

Dataset permissions are explicit (`read`, `edit`, `add`) and scoped to a dataset. New regular accounts receive read-only grants for the catalog, observations and analytics; they receive no edit/add grants. Only a platform administrator can provision accounts or change grants. Administrator access is a separate, fixed privilege set and cannot be granted through the regular-user permission editor. Permission changes and account creation are audit events.

## 7. Functional requirements

### 7.1 PRAYAS Core — must be retained

- National / single-window overview of scheme performance and critical KPIs.
- Sector-wise scheme exploration.
- Ministry/department-wise scheme exploration.
- Scheme-specific KPI dashboards.
- Thematic dashboards for configured themes.
- Multi-dimensional comparisons across schemes, KPIs, States/UTs, districts and time where data exists.
- Leaders-and-laggards analysis with selected metric, period and denominator clearly displayed.
- Maps and geographic drill-down at supported granularity.
- Time-series analysis at available periodicity (e.g. daily/monthly/quarterly/yearly as supplied).
- Graphs, tables and actionable-insight views. Quadrant/exploratory views may be included where supported by the source data and requirements.
- Data collection/integration status, source, periodicity, last received date and expected due date.
- Data-due alerts.
- Data-quality monitoring for nulls, missing periods, unusual spikes/dips, outliers and inconsistent values.
- LGD-based geographic standardization using official IDs and hierarchy.
- Scheme/KPI onboarding and controlled addition/update/deactivation.
- Secure login, defined user authorization, data availability, data security and auditability.

### 7.2 Cross-Scheme Intelligence — new extension

**A. Scheme and KPI understanding**

- Store scheme objective, sector, ministry, benefit type, target population, eligibility, beneficiary unit, geography, reporting period and source.
- Classify KPI type (input, process, output, outcome, impact), unit, numerator, denominator, direction and periodicity.
- Support multi-label scheme classification because a scheme may address multiple objectives.

**B. KPI comparability**

- `DIRECT`: same/compatible construct, unit, population, denominator and period.
- `TRANSFORMABLE`: can be normalized through a documented conversion.
- `CONTEXTUAL`: related measures that can be analyzed together but not treated as the same metric.
- `INCOMPATIBLE`: do not calculate a direct comparison.
- Enforce compatibility gates before calculating difference, ratio, correlation or coverage gap.

**C. Scheme relationship discovery**

- Generate candidate pairings from objective, beneficiary, eligibility, KPI, benefit, geographic and temporal metadata.
- Classify relationships as shared/overlapping population, complementary, enabling/dependency, statistical association, negative association, possible duplication, independent or unknown.
- Keep semantic similarity, comparability, observed association and causal evidence as separate concepts.
- Store relationship evidence and limitations, not only one score.

**D. Interactive 2D relationship graph & comparability matrix**

- Node = scheme; edge = candidate relationship within selected scope.
- RED line = highly comparable.
- BLUE line = partially comparable.
- YELLOW line = edge-case similarity.
- NO LINE = not similar / no supported connection.
- Node selection opens scheme details; edge selection opens evidence drawer with score, category, matched KPIs, eligibility/beneficiary alignment, geography/time scope, source, confidence and caveats.
- Provide a sortable comparability matrix and table/list fallback for accessibility and non-graph workflows.
- Filters include State/UT, district, sector, ministry, scheme category, period and relationship class, but only show options supported by data.

**E. Beneficiary and coverage gap analysis**

- Compute eligible population, actual benefit recipients, coverage rate and gap only when numerator/denominator definitions are compatible.
- Distinguish registered, approved, active and benefit-received counts where source data defines them.
- Analyze district/geographic disparities and temporal changes.
- Identify possible delivery bottlenecks (application, verification, approval, activation, disbursement/delivery) where data is available.
- Household/person overlap requires authorized linked data or valid overlap aggregates; do not infer from separate totals.

**F. Context and confounder analysis**

- Consider relevant age/eligibility, income definition, gender where applicable, rural/urban distribution, infrastructure, bank access, geography, administrative capacity, policy dates and reporting periods.
- Use scheme-specific eligibility logic. Do not apply blanket demographic exclusions.
- Show unadjusted and adjusted relationships, model assumptions and sensitivity where appropriate.

**G. ML and predictive analytics**

- Scheme/KPI classification, district clustering, anomaly detection, coverage/performance prediction, time-series forecasting and candidate relationship scoring.
- Show model name/version, training-data period, evaluation metrics, forecast horizon, uncertainty range and limitations.
- Use time-aware validation for time-series tasks.
- Do not force deep learning when the amount/quality of data does not support it.

**H. Decision support**

- Explain findings in analyst language with source data, methodology, assumptions, caveats and recommended investigations.
- Provide what-if simulations as scenarios, not guaranteed impact estimates.
- Human analyst can mark a relationship relevant/not relevant/needs review and provide rationale. Feedback enters a reviewed/versioned label process, not immediate retraining.

### 7.3 Data operations and governance

- Controlled upload/submission with preview, schema validation, duplicate detection, source metadata and reporting period.
- No silent overwrite; preserve source snapshots and versioned corrections.
- Approval/rejection workflow.
- Pipeline status from receipt through validation, normalization, analytics, model execution and publication.
- Model registry, run history, dataset lineage and reproducible results.
- Audit events for login, access, data submission/edit/approval, model runs, role changes and exports.

### 7.4 Four-page analyst and admin experience

1. **Home dashboard:** scheme and State/UT filters; latest available district readings, each paired with its state average. The current source has no city-level or live readings, so the interface must not call district values city readings or imply live ingestion. Synthetic values must carry a visible synthetic-data label.
2. **Scheme explorer:** select a real government scheme, then a State/UT; show supported districts and line/bar comparison views. Scheme-vs-scheme comparison uses the KPI compatibility result. Incompatible or non-direct measures may be shown only as contextual, with subtraction and impact claims blocked. Simulated values are individually traceable as synthetic.
3. **State explorer:** reuse the scheme explorer controls and charts, but open with a selected state and state-first filters.
4. **Settings (admin only):** provision regular users, assign read/edit/add grants by dataset, and review permission audit events. The navigation item and every API operation are server-protected; frontend hiding is not an authorization control.

Keep headings, control labels, metric/unit labels, provenance, loading/error states, and accessibility text. Remove descriptive paragraphs that do not help navigation or interpretation.

### 7.5 Missing-data display and forecast scenario

- Preserve source observations as `NULL`. For display only, fill a missing district value with the median of non-missing peers in the same state and scheme; if that peer group has no values, use the scheme-wide median for the same KPI and period. If no peers exist, show unavailable rather than a fabricated value.
- Mark imputed values with a black outlined box and show a one-line legend on every page containing imputed values. Preserve an explicit imputed/source-missing flag in the view model; never feed the display-only value into source records or training data.
- Flag reported outliers separately; do not silently replace or clip them.
- Forecast interaction is a client-side what-if overlay on the fetched, versioned baseline forecast. Dragging the slope control changes only scenario points and uncertainty bounds in the browser; it does not persist data or call a new forecast endpoint.

## 8. Key data entities

- Scheme, Ministry/Department, Sector, Theme.
- KPI definition and scheme-KPI mapping.
- Observation (value, numerator, denominator, unit, period, geography, source, freshness).
- Geography (LGD code, level, parent-child relationship).
- Eligibility rule and eligible population estimate.
- Context variable and source.
- Scheme relationship and relationship evidence.
- Beneficiary overlap aggregate (only if authorized and supplied).
- Dataset version, model version, prediction, analyst feedback.
- User, role, scope assignment, approval and audit event.

## 9. Data integrity and analytical rules

- Never mix persons, households, applications, connections, accounts, or transactions as if they were the same unit.
- Never use total district population as a scheme denominator unless that is the scheme's valid denominator.
- Never assume eligibility from poverty status alone; use each scheme's current official eligibility rules.
- Align geography codes and reporting periods before comparison.
- Keep original values and definitions immutable; derived values must cite their transformations.
- Label correlation as association, not impact. Use causal language only when a suitable study design supports it.
- Preserve missing source data as `NULL`; presentation may apply the explicitly marked median-imputation rule in Section 7.5, but may not overwrite source values or silently turn them into zero.

## 10. Non-functional requirements

- Security: institutional authentication, least privilege, server-side authorization, secure secret handling and audit trail.
- Privacy: data minimization, aggregation by default, no real personal data in demo, suppress/restrict potentially identifying small cells as approved.
- Reliability: data validation, versioned processing, retries/idempotency and clear pipeline failure state.
- Performance: paginate large tables; aggregate server-side; lazy-load graph/visualization modules; avoid rendering all scheme relationships at once for large graphs.
- Accessibility: keyboard-accessible controls, labels, contrast, tabular alternatives and non-color-only status cues.
- Observability: structured logs, model run logs, data freshness and operational metrics.
- Maintainability: TypeScript types, modular components, tests and documented connectors.
- Compatibility : Make sure that in whatever form the data is input like some field could remain unwritten make sure data is stored in proper format and fit in the available placeholder and there should not be any preassumptions .

## 11. Acceptance criteria

1. The navigation includes PRAYAS Core, Cross-Scheme Intelligence and Governance sections.
2. PRAYAS Core views are represented as usable modules, not only placeholders.
3. Global filters propagate consistently to supported pages.
4. Every chart/table exposes KPI definition, unit, denominator, geography, period, source and data freshness.
5. The relationship graph uses the four requested edge states and a table fallback.
6. Edge detail explains why two schemes are connected and whether their KPIs are directly comparable.
7. Incompatible units/populations cannot be subtracted or directly compared.
8. Gap calculations use correct eligible denominators and show the unit.
9. All sample data is labelled synthetic.
10. Demo role switching is clearly described as a simulation; production access is server-enforced.
11. Data updates are validated, approved and versioned; no silent overwrites.
12. Model predictions expose model version, evaluation and uncertainty.
13. Build, typecheck, route checks and key interaction tests pass before any release is called verified.
14. The primary navigation exposes exactly the four experiences in Section 7.4; Settings is unavailable to non-admin users and remains server-protected.
15. No interface claims city-level or live data unless an approved source supplies that granularity and freshness metadata.
16. Each missing displayed value uses the defined median peer group and black outlined marker; an empty peer group remains unavailable.
17. A newly provisioned regular account can read but cannot edit/add until an administrator grants those actions; each grant change is present in the audit log.
18. The forecast scenario slider changes client-side scenario values without mutating fetched history or server data.

## 12. Success measures

- Share of configured schemes/KPIs with complete metadata.
- Percentage of KPI pairs correctly classified by expert review.
- Precision@K for recommended scheme relationships.
- Percentage of comparisons blocked when definitions are incompatible.
- Data freshness and validation success rate.
- Forecast error on time-based holdout periods.
- Analyst review acceptance/rejection rate and reason distribution.
- Time taken by an analyst to find and substantiate a district-level gap.

## 13. Dependencies and constraints

- Approved access to PRAYAS exports/APIs or authorized source MIS feeds.
- KPI definitions, reporting periodicity, targets and metadata.
- Official LGD geographic codes and hierarchy.
- Current scheme guidelines and eligibility rules.
- Contextual datasets with documented provenance and permitted use.
- Institutional identity provider and production hosting/security requirements.
- Model training data with adequate history and quality.

## 14. References

- NIC, [PRAYAS](c) (page checked 29 Dec 2026; page shows last updated 02 Jun 2026).
- [PRAYAS portal](https://prayas.nic.in/).
- NIC Informatics, [Prayas — Pursuing Excellence in Governance](https://informatics.nic.in/uploads/pdfs/0647ac9d_23_26_eps_prayas_compressed.pdf), April 2021.

## 15. Redesign decisions and source-note status

- The earlier-requested comparison axes are confirmed as **scheme vs. scheme**. KPI compatibility remains authoritative; the view must identify contextual comparisons and block invalid direct arithmetic.
- The original handwritten point 7 was left blank and remains unspecified. Do not infer or add a feature for it.
- The currently available repository provides synthetic district-level scheme observations only. Real city feeds, live updates, and verified official scheme datasets have not been connected.
