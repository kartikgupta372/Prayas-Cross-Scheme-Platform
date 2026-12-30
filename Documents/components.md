# Frontend component source and reuse log

## District analysis · 2026-12-30

The source finder traced the installed files below and sent the district table and chart selections to the frontend developer. Paths in this table start at `frontend/src/components/`. The Vite and TypeScript alias `@/` resolves to `frontend/src/`.

| Local component | Evidence of use | Decision |
| --- | --- | --- |
| `watermelon/medesk-dashboard/dashboard-layout.tsx` | `src/App.tsx` renders DashboardLayout | Reuse the existing navigation and page shell. |
| `data-table-4.tsx`, `ui/table.tsx`, `ui/input.tsx`, `ui/label.tsx` | ExplorerPages imports DataTable4, which composes the three primitives | Extend the searchable district table. Use keyboard-operable sort headers with visible direction and aria-sort. Keep missing, imputed and outlier states distinct. |
| `charts/bar-chart.tsx`, `charts/bar.tsx`, `charts/line-chart.tsx`, axes, grid and tooltip | ExplorerCharts imports local Bklit components | Reuse bars for comparison and lines for time series. Keep exact values accessible in text or a table. |
| `ui/error-3.tsx`, `ui/faq-1.tsx` | ExplorerPages imports both. ExplorerCharts imports DataError. | Keep query errors and contextual help alongside the analysis. |
| `shimmering-text.tsx` | Imported by `charts/chart-loading-label.tsx` | Reserve animation for loading feedback. |

## Provenance

- [Frontend configuration](../frontend/components.json) specifies shadcn base-nova, Tailwind, Lucide and the Bklit registry at `https://ui.bklit.com/r/{name}.json`. [Skills lock](../skills-lock.json) pins the Bklit guidance to `bklit/bklit-ui` commit `a71feb4cd05a830388902c2e16de6d6e0a2345ec`. The copied chart version is unverified.
- [Nested configuration](../frontend/components/components.json) lists Kokonut UI. The sibling motion-primitives folder contains text-effect, scroll-progress and border-trail outside the TypeScript source include. Registry configuration alone cannot establish authorship of an individual file.
- The working tree contained untracked components at intake. Original installation commands and upstream licenses for individual blocks are unconfirmed. This selection reused local files and downloaded nothing.

## Future imports

For each new component log the task, source URL, revision, reuse license, dependencies, local destination, consuming page and verification result. Inspect local exports first. For external components use authorized public sources, check compatibility and license before importing, and record adaptations. The frontend developer links the implementation and the verifier records build, keyboard, narrow-screen and data-state checks with the task.

## SEC-ANALYSIS-08 · analyst charts

ExplorerCharts.tsx reuses the installed Bklit horizontal BarChart, Bar, BarXAxis, BarYAxis, Grid, LineChart, Line, XAxis and ChartTooltip. The bar domain expands for flagged values. Coverage notes and custom tooltips distinguish peer medians and missing readings. Forecast labels use model quarters. The scenario table retains the baseline prediction range. No external dependencies added. The source and license limits above still apply.

## PILOT-09

The new role-aware dashboard supersedes the retired template shell. Explorer views retain the installed table, bar and line chart components. The district comparison, model evaluation and governed catalog import use the existing controls and theme. The network uses the scoped relationships API with a keyboard-accessible pair table. No new external component source was downloaded. The old saturation snapshot and its Recharts dependency have been removed. Recheck installed blocks and individual licenses before external release.
