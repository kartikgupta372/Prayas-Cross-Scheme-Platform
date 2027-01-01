# Project Status

**Status date:** 30 December 2026
**Project:** PRAYAS Scheme Intelligence
**Environment:** Local synthetic prototype

## Current implementation

- The local pilot includes analyst, quality, catalog, evaluation, data review and administrator pages. See [the pilot guide](pilot.md) for scope and workflows.
- Signed-in screens now use a responsive full-width dashboard shell, Geist sans-serif typography, Bklit comparison/forecast charts, and an adapted district data table. The chart chunk loads on demand; data labels, median markers, retryable errors, and a short data-notes accordion are retained.
- Home and explorer pages use district-level seeded coverage observations and state averages. The UI explicitly says the data is synthetic and not live city data.
- Scheme comparisons are scheme-vs-scheme and display the backend KPI compatibility result. The current line/bar charts do not claim causal impact.
- Missing values remain `NULL` in storage. The UI applies same-state, same-scheme/KPI/period median imputation, falls back to scheme peers, and marks imputed values with a black outlined box. Reported values above 100% are flagged, not clipped.
- The forecast slope control changes a client-side scenario over the fetched baseline; it does not persist data or call a new endpoint.
- FastAPI authenticates protected reads, checks dataset read/edit/add grants and geography scope, and limits administration routes to `platform_admin`. Newly provisioned regular users receive read-only catalog, observation, and analytics grants. Permission/account changes are audited.
- Demo-token authentication is disabled by default; local development requires `ALLOW_DEMO_ROLE_SWITCH=true`.

## Data and identity limits

- The database seed uses real scheme identifiers/names but synthetic observations/geographies. No official live source feed or verified city-level readings are connected.
- Current geography records are district-level and synthetic LGD-style values.
- Demo JWTs are not institutional authentication. Production SSO, secure session design, database row-level policies, security review, and source-data approval remain out of scope.
- Handwritten note point 7 remains unspecified. Scheme-vs-scheme is the confirmed comparison axis.

## Validation status

| Check | Result |
|---|---|
| Frontend build | Passed with lazy-loaded charts, model evaluation and administrative pages |
| Backend analytics, permissions and governance | Full pytest and pilot evidence are recorded in the local verification ledger. |
| Python compile check | Pass |
| Backend app import | Pass |
| Backend suite | Full backend run and optional identity contract checked for PILOT-09 |

## Remaining work

1. Connect approved official data sources and verified LGD geography before describing readings as real or live.
2. Replace the development token flow with an approved institutional identity provider and review session/token handling.
3. Add database-level access policies, expanded per-dataset/per-scope permission tests, and security review.
4. Test the approved issuer against the opt-in bearer contract and verify subject mappings.
5. Add screen-reader and domain-expert acceptance to the signed-in browser checks.
6. Confirm the intended content of handwritten point 7 before adding any corresponding feature.

Do not describe the application as production-ready, live-connected, government-approved, or SSO-integrated.

## GEO-10

Local scheme analytics use synthetic readings. The demo expands on startup to 155 illustrative districts across 36 states and UTs, eight schemes and 1,240 district-scheme slots for 2025-Q4. See the geographic comparison guide in pilot.md. The official rural water snapshot in the catalog is a separate, static public reference. Neither demo codes nor district means are official government statistics.

## TREND-11

Synthetic coverage history spans 2023-Q1 to 2025-Q4. Home, Coverage trends, and Scheme saturation share percentage targets and geographic scope. District means and pooled coverage differ intentionally. The analyst guide in pilot.md specifies the membership, gap calculations and limitations. Treat earlier references to four quarterly readings and a single eligible series as historical snapshots.
