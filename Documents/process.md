# Project Process and Delivery Method

## 1. Delivery approach

Use incremental, **vertical-slice delivery** with a working, testable release at the end of every phase. Start by stabilizing the local SPA + FastAPI/PostgreSQL foundation and delivering deterministic KPI comparability and beneficiary gap analysis on realistic flagship schemes before expanding to full PRAYAS Core parity or ML. Do not begin with deep-learning complexity before definitions, source data and comparability rules are stable.

## 2. Work intake and prioritization

Every feature request should be recorded with:

- User/problem statement.
- PRAYAS Core or Cross-Scheme Intelligence classification.
- Data dependency and source owner.
- Roles affected.
- KPI/geography/period definitions affected.
- Security/privacy impact.
- Acceptance criteria and test cases.

Priority order:
1. Build stability, local FastAPI + PostgreSQL vertical slice, and data correctness.
2. Authentication/authorization (JWT/session RBAC) and versioned data foundation (`dataset_version`, `quality_status`).
3. Deterministic KPI normalization and comparability gates.
4. Relationship (2D graph + matrix) and beneficiary gap analysis on realistic flagship schemes.
5. Full PRAYAS Core parity and data-submission/approval UI.
6. ML/predictions and decision support.
7. Optimization and advanced visualizations.

## 3. Development lifecycle

1. **Discovery:** confirm official PRAYAS behavior, source data, access permissions and analyst journeys.
2. **Specification:** define data contract, KPI formula, eligibility rule, role/scope and acceptance test.
3. **Design:** create page flows, state diagrams, empty/error/denied states and responsive behavior.
4. **Implementation:** work in small modules and maintain typed interfaces.
5. **Data validation:** test schema, units, denominators, LGD mapping, periods and provenance.
6. **Testing:** unit, component, integration, end-to-end, security and regression checks.
7. **Review:** analyst/domain expert validates scheme interpretation and relationship evidence.
8. **Release:** deploy to approved non-production environment first; obtain sign-off before production.
9. **Monitoring:** monitor data freshness, pipeline failures, access events, model drift and analyst feedback.

## 4. Data change process

- All new/updated data enters a staging area.
- Run file checks, schema checks, duplicate checks and KPI validation.
- Compare with existing records and show changes before approval.
- Reject, quarantine or request correction for invalid submissions.
- Approved data is versioned and published.
- Corrections create a new version and retain the previous record for audit.

## 5. Scheme/KPI onboarding process

1. Scheme owner submits scheme/KPI onboarding request.
2. Product/data team confirms scheme metadata and KPI definition.
3. Agree numerator, denominator, unit, eligibility, geography, periodicity and source.
4. Confirm responsible nodal/data team and integration method.
5. Implement API/data transfer contract.
6. Validate sample payloads and quality rules.
7. Configure transformations and dashboards.
8. Conduct analyst/user acceptance testing.
9. Obtain owner approval and activate the scheme/KPI.
10. Monitor timeliness and quality after activation.

## 6. Model lifecycle process

1. Define analytical question and intended decision use.
2. Confirm enough approved historical data exists.
3. Create a baseline rule/statistical model.
4. Build train/validation/test datasets with time-aware splitting where applicable.
5. Train model and capture parameters, dataset and code version.
6. Evaluate errors, calibration, subgroup performance and limitations.
7. Domain expert reviews outputs and false positives/negatives.
8. Register candidate model.
9. Approve and deploy to authorized analysts.
10. Monitor drift and prediction performance.
11. Retrain only through a controlled versioned process.

Analyst feedback is a label candidate, not training truth. It must be reviewed before entering a training dataset.

## 7. Review gates

| Gate | Required sign-off |
|---|---|
| KPI/eligibility definitions | Scheme/data owner or authorized domain expert |
| Data integration | Source-system owner and platform data team |
| Relationship evidence | Analyst/domain reviewer |
| Model candidate | Data science lead + domain reviewer |
| Production access | System owner/security authority |
| Production deployment | Authorized platform owner and change process |

## 8. Issue management

Classify issues as:
- Data correctness / provenance.
- KPI definition / comparability.
- Security / access control.
- Model quality / drift.
- UI / accessibility.
- Integration / availability.
- Performance / scalability.

Security or data-integrity defects block release. A visually complete UI does not override these release gates.

## 9. Definition of done

A feature is complete only when:
- Its acceptance criteria are met.
- Data definitions and source are visible.
- Authorization is tested for relevant roles/scopes.
- Errors, empty states and audit needs are covered.
- Build, typecheck and tests pass.
- A reviewer has validated analytical meaning.
- Status and documentation are updated.
