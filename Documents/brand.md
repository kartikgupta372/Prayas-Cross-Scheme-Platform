# Brand and User Experience Guide

## 1. Product identity

**Product name:** PRAYAS Scheme Intelligence (working name)  
**Descriptor:** PRAYAS Core + Cross-Scheme Intelligence  
**Audience:** Government data analysts and authorized administrators.

The product should look like a credible public-sector analytical workbench: precise, calm, information-dense and transparent. It should not look like a consumer SaaS product, political campaign, or public-beneficiary portal.

The working name and visual identity are for the prototype. Do not imply official endorsement, affiliation, or government approval beyond what has been formally authorized. Do not reproduce official logos or seals without written permission.

## 2. Brand attributes

- **Trustworthy:** every figure has a source, period, unit and definition.
- **Analytical:** strong hierarchy for filters, metrics, evidence and caveats.
- **Neutral:** do not make political or evaluative claims about a scheme or region.
- **Explainable:** show why a relationship or insight was generated.
- **Accessible:** readable tables and keyboard alternatives for graphs/maps.
- **Secure:** user scope and data sensitivity are always apparent.

## 3. Proposed color tokens

These are recommended design tokens, not confirmation of a finalized government brand palette.

| Token | Hex | Use |
|---|---|---|
| `navy-900` | `#14243A` | Navigation, primary text on light backgrounds |
| `navy-800` | `#1B3554` | Sidebar/header emphasis |
| `slate-700` | `#334155` | Body text |
| `slate-500` | `#64748B` | Secondary labels |
| `slate-100` | `#F1F5F9` | App background / panels |
| `white` | `#FFFFFF` | Cards and surfaces |
| `saffron` | `#E89B36` | Limited accent, not status by itself |
| `green` | `#23845D` | Verified/success states |
| `danger` | `#C83D4D` | Critical errors and high similarity edge class (graph-specific) |
| `blue` | `#367FC4` | Informational states and partial similarity edge class |
| `yellow` | `#D7A52D` | Caution/edge-case similarity class |

Graph edge semantics are fixed and must not be reused for unrelated meanings without an additional label:

- **Red line:** highly comparable.
- **Blue line:** partially comparable.
- **Yellow line:** edge-case similarity.
- **No line:** not similar / no supported connection.

Always provide labels, icons or table states in addition to color. A no-line pair should be discoverable in a table/search result even though no connection is drawn.

## 4. Typography

- Use a highly legible sans-serif UI font such as Inter or an approved system font.
- Use tabular numerals for KPI values and tables.
- Use concise headings and explicit units.
- Avoid oversized marketing-style headings inside data views.
- Keep axis labels and chart legends readable at normal desktop zoom.

## 5. Layout principles

- Desktop-first analyst workbench with responsive support for tablet.
- Persistent sidebar with clearly separated groups: PRAYAS Core, Cross-Scheme Intelligence, Platform Governance.
- Persistent global filters for geography, sector, ministry, scheme and reporting period where available.
- Main content area favors charts/tables over ornamental cards.
- Evidence drawer or side panel for selected KPI, node, edge or insight.
- Breadcrumbs for national → State/UT → district → lower geography, only where data granularity supports it.
- Provide table/matrix fallback for 2D graph and map views.
- Do not overload the overview dashboard with every advanced function; guide analysts to dedicated pages.

## 6. Data visualization rules

- Show metric name, current value, unit, numerator/denominator, geography, reporting period, source and freshness.
- Show target and actual separately; never imply a target is an eligible population.
- Use consistent scales for comparable regional charts.
- Mark missing values as missing, not zero.
- For a missing district value that is median-imputed for display, use a black outlined marker and a one-line legend. Keep the raw value missing and label the display value as imputed.
- Use a separate text/icon treatment for flagged reported outliers; do not make outliers look like imputed values.
- Show uncertainty bands for predictions.
- Separate observed, transformed, predicted and human-validated values with visible labels.
- Do not use red/green alone to imply political judgment or scheme quality.
- Graph node color should encode sector/domain; edge color encodes the four similarity states.

## 7. Voice and content tone

Use neutral, evidence-based wording:

- Prefer “coverage gap identified for review” to “scheme failed”.
- Prefer “candidate relationship” to “proven impact”.
- Prefer “statistical association” to “caused by”.
- Prefer “model estimate” to “expected guaranteed result”.
- State “not directly comparable” when KPI definitions are incompatible.

## 8. Labels and badges

Use explicit provenance labels:

- `SOURCE DATA` — values directly received from an approved source.
- `TRANSFORMED` — calculated or normalized values.
- `MODEL OUTPUT` — classifier, similarity or anomaly result.
- `FORECAST` — prediction with horizon and uncertainty.
- `HUMAN REVIEWED` — reviewed by an authorized analyst.
- `SYNTHETIC DEMO` — invented demonstration values.
- `IMPUTED (MEDIAN)` — display-only median of same-state peers, falling back to scheme peers; never a source observation.

## 9. Logo and government identity

The prototype may use a restrained wordmark reading “PRAYAS Scheme Intelligence”. Do not use Ashoka emblem, national insignia, ministry seals, official logo assets or government identity marks without explicit authorization. If the official PRAYAS identity is licensed for this extension, obtain approved source artwork and brand rules from the owning authority.
