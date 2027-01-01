# Delivery board

Use the repository root in Windows PowerShell. Run python orchestrate.py followed by the action and task ID. Each task ends at human review. Pick the next unblocked card after approval.

## DIST-01 · PRD 1a–1c · district analysis

Source finder → frontend developer owns ExplorerPages and data-table-4. Backend owns saturation.py and API tests. Auth checker validates scope. Integration and independent verification own the demo walkthrough. Review these five cases with synthetic MGNREGA 2025-Q4.

1. Sort Rajasthan gaps in both directions. At a 90% API threshold Barmer at 62% is 28 percentage points short. At 95% expect 33 points.
2. At 90% expect Jaipur and Jodhpur above the Rajasthan mean near or at target. Confirm chart and table use the same selection.
3. Koraput stays missing at source. Indore stays visible at 103%. Both stay outside rankings and benchmark means.
4. Jaipur viewer sees only 0812 and a scoped mean of 96.5%. Anonymous reads fail and disabled demo access is denied.
5. Build the existing table and charts. Check keyboard sorting, leader filter, empty results, reset and horizontal scrolling on a narrow screen.

## Remaining work in dependency order

| Task | Owner and scope | Evidence required before review |
| --- | --- | --- |
| CORE-02 | Frontend and integration, PRD 7.1 | Four-page walkthrough, trend and drill-down, keyboard and mobile evidence, unsupported views identified |
| DATA-03 | Backend and auth, workflow 2–3 | Approved source contract, versioned LGD mapping, duplicate rejection, approval history and scoped audit tests |
| KPI-04 | Backend then integration, spec 4 and 6A | Weighted matrix, direct and transformed fixtures, blocked incompatible arithmetic, below 50% excluded and partial weights visible |
| GRAPH-05 | Source finder then UI and backend, spec 5–6 | Scoped graph and accessible matrix agree, denominator guard and evidence drawer tested |
| MODEL-06 | ML then MLOps, spec 7 | Chronological baseline, error by geography, versioned reproducible predictions and rollback rehearsal. Defer deep learning pending sufficient history |
| PILOT-07 | Auth, integration and finalize, phase 7 | Approved identity, row policies, scope regression tests, accessibility and owner sign-off |

## Local evidence and recovery

The Codex session dispatches agents. The Python utility handles local evidence, automated checks and packaging. Use save TASK at handoffs and note TASK "worker and result" for observations. check TASK runs the Windows backend virtual environment and frontend build. Inspect .prayas/history.jsonl and the referenced logs. A verified event covers automated checks only.

Use recover TASK HASH to extract a local snapshot into a new .prayas/recovered-HASH directory. Compare files before selecting paths to restore. Local archives contain selected source and documentation extensions including untracked components. They exclude ignored environments, databases and dependency caches. Keep local history on this machine. After human acceptance use approve TASK HASH then package TASK HASH. Review approval is recorded by the operator. The command does not authenticate the reviewer.

## SEC-ANALYSIS-08 · active review

- Authentication and backend own backend/app excluding model services and tests/test_access.py. Require scoped reads, disabled accounts and grant revocation to fail closed. Verify permitted controls as well as denied cases.
- Component sourcing and UI own ExplorerCharts and component log. Integration owns ExplorerPages, App and session client. Require labelled bars with readable 103%, missing-value flags, reported-only means, KPI gate and expired session cleanup.
- ML and MLOps own offline forecast evaluation and focused tests. Require chronological holdout, error metrics and refusal of insufficient history.
- Independent verifier checks the full suite, UI build and browser interactions. Memory records handoffs. Human reviews the reference population and dashboard usability before local packaging.


## Review handoff

After check, the verifier supplies the observed acceptance outcomes to the eval owner. Record review TASK "evidence and limitations" before the human decision. Only record approval for a reviewed snapshot after the reviewer accepts all required gates. Use reject for changes. A source edit requires rechecking.

For SEC-ANALYSIS-08, use synthetic 2025-Q4 coverage as the fixture. Check that a mobile analyst sees 7 valid readings among 9 districts, 83.1% mean, Koraput under Missing and Indore under Flagged. Validate Jaipur's forecast against the held-out observation and deny a district viewer access to another district. Include the optional institutional tests with backend/requirements-identity.txt installed.

## PILOT-09 - integrated local pilot

Root owns launchers, shell, analyst and governance pages, cleanup and review. Auth owns identity routes and denial tests. Charts owns ExplorerPages, ExplorerCharts and district table. ML owns analysis service and tests. Check default-disabled API, opt-in sign-in through proxy with occupied ports, scope, filters, anomalies, data review, mobile and desktop. Institution owns live approvals.

### PILOT-09 evaluation

1. Demo accounts and proxy. The API disables development access by default. The launcher enables only the isolated local demo. The login page checks mode and loads active seeded identities. Verify all five identities, 401 without a session and 403 for an unknown identity. A standalone API must remain closed.
2. Access. Confirm grant changes on existing sessions, protected admin routes, denial audit records, geography filtering before aggregation and account isolation on sign-out.
3. Analyst UI. Verify the keyboard and mobile dashboard, quarter selection, synchronized scheme comparisons, peer score, benchmark evidence, district provenance, scenarios, source flags and relationship limitations.
4. Data workflow. Stage and preview scoped rows, block self-approval and replay, rehearse an audit failure, verify grants, and record previewed catalog registration and human pair decisions.
5. Forecasting. Confirm chronological evaluation, insufficient-history refusal, baseline comparison, display-only median separation, duplicate versions and deployment hold.
6. Software. Require production build, Chrome smoke on mobile and desktop, full API suite including optional identity, snapshot and restore integrity. Confirm the retired dashboard shell and unused chart implementation have no remaining imports.
7. Human gate. See pilot.md for the operator walkthrough, model limitations and external decisions. Keep the source at review until accepted. Approval is separate from authorization for hosting.

The orchestrator dispatched the authentication, frontend and modelling workers in parallel. Integration checked the API, activation of the new routes, UI permissions, role selection and review inputs. One smoke attempt failed because the new account catalog replaced a hardcoded option label. A later admin check surfaced a collapsed registration form. The display now exposes the form at the top of the page. The verifier selects users by the stable account name and role contract.

## GEO-10
Seed worker owns backend/app/seed.py, expansion service and seed tests. API worker owns scoped relationship endpoint, router registration and tests. UI worker owns geographic comparison component. Root owns Integration, docs, explorer coverage and checks. Input 2025-Q4, MGNREGA and PMAY-G, RJ and Jaipur. Expect valid pairs by state and district, provenance and denied scope. Human decision on synthetic scope and evidence before packaging.

## TREND-11
Requirement: scheme history for scoped states and multiple districts, explained growth, cross-scheme saturation, home risk and high performers, contextual guides. Owner root integrates App, ExplorerPages and new home widgets. Seed worker owns backend/app/demo_history.py and seed.py + history tests. Analytics worker owns backend/app/trends.py, main.py registration, services/trend_metrics.py and new trend tests. UI worker owns frontend/src/components/Trends.tsx and Documents/components.md. Inputs 2025-Q1 to Q4, Rajasthan and MP, multiple districts; expect matched denominator rates, transparent explanations, grants, synthetic provenance, keyboard/phone and build tests. Human decides acceptance of reference and history.
