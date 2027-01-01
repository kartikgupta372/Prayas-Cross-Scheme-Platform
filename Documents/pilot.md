# PRAYAS local pilot guide

All observations and geography identifiers in the pilot are synthetic. Use the verified URL from the demo launcher. Development sign-in selects a role without proving a human identity, so the launcher binds both processes to loopback. Never use this mode with official records. The institutional API validation contract is documented in [backend/identity.md](../backend/identity.md).

## Analyst acceptance exercise

1. Select the national analyst. Choose the employment scheme and 2025-Q4. Verify 155 district slots, 153 eligible readings, a missing report in Koraput and an over-reported reading in Indore. Home uses only valid observed readings for its mean.
2. In Scheme explorer change the reporting quarter. Switch back to 2025-Q4, search for a district, sort gaps by keyboard and select Jaipur. Reconcile chart, exact table and numerator/denominator detail. Review what the comparison gate permits before interpreting a difference.
3. Set a watch level and forecast horizon. Move the scenario slider, compare the future quarters and export the CSV. The watch level is a scenario control. The forecast uses the valid series available to the API, independent of the selected historical comparison quarter.
4. In District analysis select a coverage group, filter flagged observations and inspect a record and its source. Use the CSV export for filtered results. Group assignment describes coverage only. The region codes represent a synthetic hierarchy. Approved shapes and mappings are required for real maps.
5. In Benchmarks change the minimum coverage and inspect a partial score. Identify its excluded indicators and weights. A weighted district score is an illustrative index. Gaps keep their individual denominator units. Summing across schemes cannot identify unique beneficiaries.
6. In Relationships open a candidate pair and inspect the evidence and limitations. An authorized reviewer can request revision, accept or reject. A review records a human decision and does not enable incompatible arithmetic.
7. In Data quality compare a quarter with a prior quarter. Missing readings and overdue readings are counted separately. Flagged values and competing versions require source review. Inspect source and version in Data catalog and check the KPI definitions.
8. In Model evaluation compare error on later observations against last-value persistence. Synthetic history is insufficient for model promotion. Obtain several independent holdouts and expert labels before any supervised risk model, deep learning or impact analysis.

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

## Geographic comparisons

Use Analysis > Compare regions. Choose two schemes and a common quarter. Start with the employment and rural housing pair. In Rajasthan drill down to Jaipur. Compare the two synthetic percentages (96.5% and 92%) and verify the 4.5 percentage point difference. Switch to the tap water or farmer programme and inspect the indicator compatibility message. A contextual pair cannot establish an overlap count. Each state uses matched eligible district records and separate denominators. Missing or conflicting readings are excluded from matched totals. Districts represent a limited sample, never the entire state's population.

The expanded 2025-Q4 demo covers 36 states and union territories, 155 illustrative districts and eight schemes. It retains earlier seed anomalies. Geographic identifiers are illustrative. The expansion adds earlier quarterly readings as described in the history section below. Restart the local demo to backfill the existing synthetic database. The backfill preserves existing observations.

Data catalog has a separate public snapshot of rural tap water supply from JJM-IMIS via the Press Information Bureau (release 2200339, 3 December 2025). This table uses the published 2019 and 2025 percentages for 34 reporting states and UTs. Blank baselines remain unavailable. The government figures never enter demo benchmarks, district rankings or relationship calculations.

## Time, gaps and joint scheme analysis

The synthetic district panel contains 14,880 slots across the 12 quarters from 2023-Q1 to 2025-Q4. Original anchor readings including missing and greater-than-100 reports are preserved. The history generator creates earlier synthetic paths, sometimes continuing a reported anchor in reverse. These are simulated trajectories. Their apparent predictability and co-movement cannot validate a policy model on real data.

1. Go to Home dashboard. Select a quarter, scheme and state. In Saturation watch check a district. The signed peer difference is the district reading minus the valid district mean, in percentage points. Relative difference divides that difference by the mean (only with a positive mean). Switch from own-state to national when the account has national scope. Means describe the pilot sample, not an official India aggregate.
2. Select Check all schemes to open the district in Scheme saturation. The end-quarter table uses all valid readings at that quarter. The state divides pooled covered counts by pooled eligible counts and shows the reporting fraction. This differs from the equally weighted district mean used for ranking. Missing reports are not evidence of zero coverage. Risk bands express distance from the configured target, not a probability of deterioration.
3. Pick a scheme pair and choose a state or district in the heatmap. Each row has its own eligible base. Open the readings to inspect exact values. Direct subtraction requires the KPI gate and identical matched district sets. The same-direction count and Pearson coefficient use consecutive observed changes only. With fewer than four changes or a constant series the coefficient is unavailable.
4. For regional changes, open Coverage trends. Choose one scheme, quarter window and up to four states or districts. Changing the reference reverses the direction of a comparison. The matched district set within a geography is held fixed for each window. Invalid, missing and conflicting readings do not enter its trend. Changing the span may change that set. A state may have no matched panel even when it has an end-quarter observation.
5. Check the quarterly evidence behind a change. We average the two possible orders of updating reported count and eligible population. Subtracting the peer effects yields the two contributions to the relative change. The leading factor is the larger absolute contribution. Offset effects can hide major changes. These arithmetic terms do not establish whether funding, eligibility policy or operations caused the difference.
6. Adjust the pace and horizon to explore alternatives. The comparison chart uses changes in counts and eligibility over the four most recent matched readings. The target chart projects a recent coverage slope. Its upper and lower scenarios change the slope, and the lines stop at the percentage bounds. These sensitivity analyses are independent of the district baseline model evaluation. No points come from a live feed.
7. Use Guide in the upper right of each page for its controls. Press Escape to return to work. A user restricted to a district may examine that district's synthetic history but cannot recover a restricted state or national rate.
