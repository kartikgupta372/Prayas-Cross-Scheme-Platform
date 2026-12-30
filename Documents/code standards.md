# Code Standards and Engineering Conventions

## 1. General principles

- Write maintainable, typed, testable code.
- Keep UI, data contracts, analytics logic and authorization concerns separate.
- Treat PRAYAS/source data as immutable inputs; derived data must be separately versioned.
- Never hard-code production counters, geography lists, user permissions or model predictions.
- Label synthetic/demo content at the component and dataset level.

## 2. TypeScript and React

- Enable TypeScript strict mode and avoid `any`.
- Use explicit types for scheme, KPI, observation, geography, relationship, prediction, model run, audit event and user scope.
- Prefer small functional components and hooks.
- Keep data transformation logic outside presentational components.
- Use stable keys and avoid array indexes as keys when list identity can change.
- Avoid expensive graph recomputation on every render; memoize filtered graph data where useful.
- Lazy-load graph, map, and other large visualization bundles.
- Keep the graph canvas isolated from the rest of the application so a visualization error does not crash the dashboard.
- Include loading, empty, error, denied-access and no-data states.

## 3. Naming conventions

- Components/types: `PascalCase`.
- Functions/variables: `camelCase`.
- Constants: `UPPER_SNAKE_CASE` for global fixed constants.
- Files: use descriptive kebab-case or the existing project convention consistently.
- Database tables/columns: `snake_case`.
- API routes: resource-oriented plural nouns under `/api/v1`.
- Model IDs and dataset IDs must be immutable and versioned.

## 4. Component architecture

Suggested boundaries:

- `components/shell`: navigation, header, global filters, role/scope display.
- `components/prayas-core`: PRAYAS dashboards, sector/ministry/thematic views, maps, KPI trends and data operations.
- `components/cross-scheme`: graph, compatibility checks, gaps, context analysis, predictions and scenarios.
- `components/governance`: login integration, authorization state, approvals and audit views.
- `lib/data-contracts`: shared TypeScript/Zod types.
- `lib/formatters`: number/date/percentage/unit formatting.
- `services/api`: API clients and typed response adapters.
- `services/analytics`: pure comparison and gap-calculation functions.

## 5. Data and KPI standards

Every KPI definition must include, where applicable:

- `kpi_id`, `scheme_id`, name and description.
- Concept/category (input, process, output, outcome, impact).
- Unit and beneficiary unit (person, household, application, account, connection, transaction, etc.).
- Numerator and denominator definitions.
- Eligibility rule reference and target population definition.
- Geography level and LGD code.
- Reporting periodicity, reporting period and data availability window.
- Direction of improvement and target definition.
- Source system, ingestion timestamp, freshness and transformation version.

Never subtract counts with different units or populations. Never compare a beneficiary count to a target without checking whether the target is a count, rate or coverage denominator.

## 6. Relationship and similarity standards

- Store similarity category, score, dimensions, evidence, limitations, model version and validation status.
- Do not use one semantic similarity score as proof of KPI comparability.
- Keep four visual states: red/highly comparable, blue/partially comparable, yellow/edge-case, no line/not similar.
- A candidate relationship can have multiple relationship types.
- Mark whether direct KPI comparison is permitted separately from whether a graph edge exists.
- Distinguish candidate, policy-supported, statistically supported and causally evaluated relationships.

## 7. Security standards

- No secrets in source code, browser storage or client bundles.
- Validate every request server-side.
- Authenticate using the approved institutional identity provider.
- Authorize by role AND geographic scope on every API request.
- Treat dataset action grants (`read`, `edit`, `add`) separately from role names; roles do not imply write access.
- Provision regular accounts read-only. Only a platform administrator may grant dataset-level edit/add access; protect administrator privileges from regular-user grant editing.
- Audit account creation and before/after permission changes. Enforce grants server-side; frontend hiding is not security.
- Enforce state/district scope in database queries or row-level security; do not rely on frontend filters.
- Default deny; least privilege.
- Disable public signup unless formally approved.
- Protect uploads with file size/type limits, malware scanning where available, schema validation and quarantine/review states.
- Log privileged actions and exports without recording unnecessary personal data.
- Use secure cookies/session controls, CSRF protection as applicable, rate limits and dependency patching.
- Never present demo role switching as real authentication.

## 8. API and data pipeline standards

- Use versioned APIs with request/response schemas.
- Make ingestion idempotent using stable source keys and period/geography identifiers.
- Keep raw source snapshots immutable.
- Use staged processing: received → validated → standardized → approved → published.
- Reject or quarantine invalid records; never silently coerce missing values to zero.
- Record rejected rows and reasons.
- Use explicit retries and failure states; avoid duplicate ingestion.
- Version transformations and model features.

## 9. ML standards

- Establish a baseline before complex models.
- Use train/validation/test separation appropriate to the task; time-series validation must be chronological.
- Record dataset version, feature version, code commit, model version, hyperparameters and evaluation metrics.
- Keep model output separate from ground truth/source data.
- Include uncertainty ranges for forecasts where feasible.
- Evaluate fairness and error distribution across regions/population groups where lawful and data quality allows.
- Do not retrain automatically from unreviewed user feedback.
- A model recommendation must be reviewable and reproducible.

## 10. UI and accessibility

- All controls must be keyboard accessible and have accessible labels.
- Do not communicate meaning with color alone.
- Provide table fallback for graph and map views.
- Show units and denominators next to KPI values.
- Maintain visible focus states and sufficient contrast.
- Add tooltips for technical terms and methodology.

## 11. Testing requirements

- Unit tests for compatibility gates, coverage formulas, eligibility logic, permission checks and KPI normalization.
- Integration tests for ingestion, API authorization and audit logging.
- Component tests for graph interactions, filters, drawers, forms and route navigation.
- End-to-end checks for role-scoped journeys and denied cross-state/district requests.
- Build, lint and typecheck must pass before marking a phase complete.
- Test edge cases: zero denominator, negative values, actual greater than eligible, missing reporting period, changed LGD mapping, duplicate submissions and incompatible units.

## 12. Pull request / change checklist

- [ ] Requirements linked to PRD/spec.
- [ ] Types and validation updated.
- [ ] Access control reviewed.
- [ ] No source values silently overwritten.
- [ ] Tests added/updated and passing.
- [ ] Build/typecheck/lint pass.
- [ ] UI has loading/empty/error/access-denied states.
- [ ] Provenance and synthetic labels are correct.
- [ ] Documentation/status updated.
