# PRAYAS local pilot guide

All observations and geography identifiers in the pilot are synthetic. Use the verified URL from the demo launcher. Development sign-in selects a role without proving a human identity, so the launcher binds both processes to loopback. Never use this mode with official records. The institutional API validation contract is documented in [backend/identity.md](../backend/identity.md).

## Analyst acceptance exercise

1. Select the national analyst. On Home choose the employment scheme and 2025-Q4. The mean should be 83.1% for seven valid reports among nine districts. Check Missing and Flagged. A peer median has an outline and the 103% report stays visible. Neither contributes to the mean.
2. In Scheme explorer change the reporting quarter. Switch back to 2025-Q4, search for a district, sort gaps by keyboard and select Jaipur. Reconcile chart, exact table and numerator/denominator detail. Review what the comparison gate permits before interpreting a difference.
3. Set a watch level and forecast horizon. Move the scenario slider, compare the future quarters and export the CSV. The watch level is a scenario control. The forecast uses the valid series available to the API, independent of the selected historical comparison quarter.
4. In District analysis select a coverage group, filter flagged observations and inspect a record and its source. Use the CSV export for filtered results. Group assignment describes coverage only. The region codes represent a synthetic hierarchy. Approved shapes and mappings are required for real maps.
5. In Benchmarks change the minimum coverage and inspect a partial score. Identify its excluded indicators and weights. A weighted district score is an illustrative index. Gaps keep their individual denominator units. Summing across schemes cannot identify unique beneficiaries.
6. In Relationships open a candidate pair and inspect the evidence and limitations. An authorized reviewer can request revision, accept or reject. A review records a human decision and does not enable incompatible arithmetic.
7. In Data quality compare a quarter with a prior quarter. Missing readings and overdue readings are counted separately. Flagged values and competing versions require source review. Inspect source and version in Data catalog and check the KPI definitions.
8. In Model evaluation compare error on later observations against last-value persistence. One independent quarter in the seed is insufficient for model promotion. Obtain several independent holdouts and expert labels before any supervised risk model, deep learning or impact analysis.

## Administration exercise

Open a disposable demo database for write tests. Sign in as the platform admin, inspect Access settings and record initial dataset permissions. Existing demo contributors need explicit add permission for observations. An independent reviewer needs read and edit grants. Grant just the required actions to accounts with matching geography. Register a synthetic scheme and primary indicator through the preview. Registration adds metadata without observations.

Use the contributor to submit a small batch in one assigned district, using the staging template and a fresh version. Inspect the validation summary and the queue. A different authorized reviewer examines the valid rows, checks source and version, then records a decision with notes. Re-open the submission and audit trail. Check publication in the selected period, then restore the original grants and test denial. The API rechecks permissions at request time. Never use the demo role selector for real access.

## Repeatable checks

From the repository root with frontend dependencies and the backend environment installed:

```powershell
npm --prefix frontend run build
backend\.venv\Scripts\python.exe -m pytest backend/tests -q
python frontend/scripts/smoke.py
backend\.venv\Scripts\python.exe backend/pilot_check.py
```

The browser verifier needs Python Playwright and Chrome. It starts the real demo with an isolated database and captures screenshots under the ignored browser evidence folder. Its invalid account request deliberately produces 403. Positive checks must accept every offered account. The optional identity test requires the packages listed in backend/requirements-identity.txt. Check warnings and skips when recording results.

The pilot check creates only temporary SQLite files. It makes 40 synthetic reads with four concurrent clients, restores an online backup to a separate file and checks SQLite integrity plus table counts. It measures local application time, including test client overhead. A production benchmark requires the approved host, database, network and realistic traffic.

## Release responsibilities

| Phase | Local pilot evidence | Outstanding acceptance |
| --- | --- | --- |
| 0. Foundation | Local launcher, seeded API, compatibility rules, benchmark weights and drill-down | Product owner confirms the prototype scope |
| 1. Monitoring | Geographic drill-down, quarterly selectors, district comparisons, charts and quality exceptions | Ministry analysts verify parity and approve geographic reference layers |
| 2. Governance | Versioned staging, dual review, audit, dataset grants, identity validation and KPI registration | Approved feeds, source agreements, identity integration, database access policies and operational security review |
| 3. Relationships | Rule-based network, evidence, compatibility gates and reviewer decisions | Subject experts validate candidate pairs and thresholds |
| 4. Gaps | Per-district eligible gaps, shared-input peer comparisons, denominator guards | Context, household overlap and funnel measures require separately approved compatible inputs |
| 5. District models | Transparent classification, two-group fitting, anomaly flags and quality review | Independent labels, contextual variables and sufficient history for semantic and predictive models |
| 6. Decision support | Quarterly holdout, forecast scenario, watch level, CSV and validation report | Forecast acceptance by geography on adequate history and model-owner approval |
| 7. Local rehearsal | Scoped API tests, mobile/desktop Chrome checks and synthetic recovery exercise | Approved hosting, real issuer and geography, independent security and accessibility assessment, performance targets, operator training and formal pilot approval |

Keep approval evidence with the source snapshot. Only the designated owner can authorize the release. The separate model and institutional approvals must be linked before a live rollout.
