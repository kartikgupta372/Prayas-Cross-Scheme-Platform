# Platform Workflows

## 1. End-to-end information flow

```text
Approved PRAYAS export/API or authorized MIS feed
        ↓
Connector / data receipt
        ↓
Schema, freshness, duplicate and quality checks
        ↓
Immutable source snapshot
        ↓
Standardization (KPI, unit, period, LGD geography)
        ↓
Approved dataset version
        ↓
PRAYAS Core dashboards and comparisons
        ↓
KPI comparability and scheme matching
        ↓
Relationship graph and evidence
        ↓
Beneficiary gap and contextual analysis
        ↓
ML classification / clustering / anomaly / forecast
        ↓
Human analyst review and feedback
        ↓
Approved insight / report
```

## 2. Data submission workflow

1. Authorized contributor signs in through the approved identity service.
2. Server checks role and assigned State/UT scope.
3. Contributor chooses an approved scheme/KPI, geography and reporting period.
4. Upload or API payload is received into staging.
5. System checks file type/size, schema, required columns, types, units, duplicate keys and period/geography validity.
6. System displays valid rows, rejected rows and reasons.
7. Contributor confirms submission; existing records are not silently overwritten.
8. Submission receives a unique ID and audit event.
9. Reviewer approves, rejects or requests correction.
10. Approved data is assigned a dataset version and made available to authorized analytics.

## 3. Data processing workflow

Stages and recommended outputs:

| Stage | Checks/output |
|---|---|
| Received | Source ID, timestamp, checksum, submission ID |
| Validation | Schema, nulls, type, duplicate, range, missing period |
| Standardization | Units, naming, numerator/denominator, LGD mapping |
| Approval | Authorized review and signed decision |
| Publish | Immutable approved version and lineage |
| Monitor | Freshness, due date, anomaly and quality alerts |

Source values remain `NULL`; they must not silently become zero. A missing district value may be median-imputed for display only using same-state peers for that scheme/KPI/period, falling back to scheme-wide peers; if no peers exist, display unavailable. Use a black outlined marker and page legend for every imputed value. Never persist imputation into source observations or training data. Outliers are flagged for verification, not automatically deleted.

## 4. PRAYAS Core analyst workflow

1. Select national/state/district scope supported by available data.
2. Select sector, ministry, scheme, KPI and reporting period.
3. Review overview values, growth status, source and freshness.
4. Drill into scheme dashboard, time-series, comparative view or map.
5. Compare regions or periods using consistent KPI definitions.
6. Review leaders/laggards with clear metric, period and denominator.
7. Inspect data-quality or data-due alerts.
8. Export/report findings with filters and source metadata.

## 5. Scheme relationship workflow

1. Analyst selects State/UT, district and reporting period.
2. System loads approved schemes/KPIs for that scope.
3. Deterministic compatibility rules evaluate candidate scheme pairs first (checking unit, `beneficiary_unit`, denominator, LGD level, and periodicity). Any future NLP/semantic scoring acts only as a non-authoritative hint.
4. Eligibility, target population, beneficiary unit, KPI definition, geography and time are checked.
5. Candidate is assigned a similarity state: red/high, blue/partial, yellow/edge case, no line/not similar.
6. Compatible KPI pairs are separately labelled direct/transformable/contextual/incompatible.
7. Analyst clicks an edge to inspect evidence and limitations.
8. Analyst can mark relevant/not relevant/needs review with a rationale.
9. Feedback is stored as a review label for a later curated training set.
10. Relationship graph and model version are updated only through a controlled release.

## 6. Gap analysis workflow

1. Select one scheme and one compatible KPI/population definition.
2. Load eligible population and actual beneficiaries for same unit, geography and reporting period.
3. Validate denominator and source freshness.
4. Calculate coverage and gap only if valid.
5. Compare districts/blocks where granularity exists.
6. Show application/delivery funnel if the scheme has those stages.
7. Add relevant contextual variables (e.g., infrastructure, rural/urban, age rules, administrative capacity).
8. Mark possible explanations as hypotheses, not proven causes.
9. Generate analyst investigation checklist and report.

## 7. Prediction workflow

1. Select KPI, geography and horizon.
2. Check historical length, data quality and periodicity.
3. Create chronological train/validation/test splits.
4. Train baseline model and candidate model.
5. Evaluate using MAE/RMSE and suitable additional metrics.
6. Register model and dataset versions.
7. Generate forecast with uncertainty range and model quality panel.
8. Analyst reviews forecast and caveats.
9. Approved forecast is shown to authorized roles; it does not automatically trigger a policy or beneficiary decision.

## 8. Model feedback and retraining workflow

- Feedback action: relevant / not relevant / needs review + optional rationale.
- Feedback is queued with user role, scope, timestamp and insight/model version.
- Authorized reviewer labels whether feedback is usable for training.
- Approved labels are added to a versioned evaluation/training dataset.
- Model retraining is triggered by an approved schedule/change request, not by each feedback click.
- Candidate model is evaluated against current production model and baseline.
- Deployment requires model owner and domain review.

## 9. Authentication and authorization workflow

- **Vertical slice / dev:** User authenticates via FastAPI JWT/session endpoints; a local/dev-only Demo Role Switcher may be enabled behind an explicit flag.
- **Production target:** User is redirected to approved institutional identity provider (Parichay/SSO integration as authorized).
- Identity token is validated server-side.
- User role and geographic/scheme scope are loaded from authoritative assignments.
- Every API and database operation checks role and scope.
- Unauthorized access is denied and audited.
- Frontend filters improve UX but are never the security boundary.
- Public registration is disabled.

### Administrator provisioning and grant changes

1. A platform administrator provisions a regular account. The account receives read-only dataset grants for catalog, observations and analytics; audit, edit and add grants remain denied unless assigned.
2. The administrator selects a dataset and changes `read`, `edit`, or `add` grants.
3. The server verifies the caller is a platform administrator, rejects attempts to modify another administrator's grants, writes the grant set, and records before/after values in the append-only audit log.
4. Every API checks both dataset grants and geographic scope. A regular role does not imply add/edit access.
5. The Settings page is only a navigation convenience; the API is the security boundary.

## 10. Baseline permission matrix

| Access | Platform Admin | All regular users at creation |
|---|---:|---:|
| Catalog read | Yes | Yes |
| Observation read | Yes | Yes, within geographic scope |
| Analytics read | Yes | Yes, within geographic scope |
| Audit read | Yes | No |
| Dataset edit/add | Yes | No; admin grant required |
| Manage accounts/grants | Yes | No |

An administrator may grant regular-user dataset read/edit/add permissions. Geographic scope is always independently enforced. The demo identity switcher is disabled unless the local/development flag is explicitly enabled.

## 11. Page and chart workflow

1. Home filters the available district observations by scheme and State/UT and pairs each district with its state's average.
2. Scheme Explorer selects a scheme first, then an optional state; State Explorer uses the same charts with a state-first default.
3. Scheme comparison is the confirmed axis. The KPI compatibility service decides whether a direct comparison is allowed; contextual comparisons are not subtracted.
4. Forecast scenario control adjusts the fetched baseline slope client-side. It is not persisted and is not an impact claim.
5. UI copy remains limited to headings, metric/control labels, provenance, accessibility, and required caveats.

## 12. Scheme/KPI onboarding workflow

Scheme owner request → scheme/KPI definition → target population/eligibility → unit and formula approval → source-system API/data contract → test payload → quality rules → dashboard configuration → user testing → owner sign-off → activation → freshness/quality monitoring.

## 13. Audit events

Record, at minimum:
- Authentication success/failure and session events.
- Denied access and scope violations.
- Data submissions, corrections, approvals and rejections.
- Data exports and report generation.
- Model training, evaluation, approval and deployment.
- Relationship feedback and review decision.
- Role and geographic assignment changes.

Keep audit records append-only or tamper-evident according to institutional requirements.
