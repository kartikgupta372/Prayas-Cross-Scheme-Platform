import { TargetWatch } from "./TargetWatch";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import DataTable4, { type DistrictObservationRow } from "./data-table-4";
import DataError from "./ui/error-3";
import { useAuth } from "../context/AuthContext";
import { api, apiGet } from "../lib/api";
import type { DistrictSaturation, SaturationReport } from "../lib/types";

const DEMO_QUARTER = "2025-Q4";

function useQuarter(schemeId: string) {
  const [choice, setChoice] = useState({schemeId, period: ""});
  const available = useQuery({
    queryKey: ["periods", schemeId],
    queryFn: () => apiGet<{period: string}[]>("/observations?periods_only=true&scheme_id=" + encodeURIComponent(schemeId)),
    enabled: Boolean(schemeId),
  });
  const quarters = available.data?.length
    ? available.data.map(d => d.period)
    : [DEMO_QUARTER];
  const period = choice.schemeId === schemeId && quarters.includes(choice.period) ? choice.period : quarters[0];
  const control = <FilterSelect label="Reporting quarter" value={period}
    options={quarters.map(value=>({value,label:value}))}
    onChange={value => setChoice({schemeId,period:value})}/>;
  return { period, control };
}
const ExplorerComparisonChart = lazy(() =>
  import("./ExplorerCharts").then((module) => ({
    default: module.ExplorerComparisonChart,
  })),
);
const ForecastScenario = lazy(() =>
  import("./ExplorerCharts").then((module) => ({
    default: module.ForecastScenario,
  })),
);

interface DisplayDistrict extends DistrictSaturation {
  displayValue: number | null;
  isImputed: boolean;
}

function validReading(value: number | null): value is number {
  return value !== null && Number.isFinite(value) && value >= 0 && value <= 100;
}

function median(values: number[]): number | null {
  values = values.filter(validReading);
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

function displayDistricts(
  report: SaturationReport | undefined,
  schemePeerReport?: SaturationReport,
): DisplayDistrict[] {
  if (!report) return [];
  const schemeMedian = median(
    (schemePeerReport?.districts ?? report.districts).flatMap((row) =>
      row.coverage_pct === null ? [] : [row.coverage_pct],
    ),
  );
  const stateMedians = new Map<string, number>();
  for (const row of report.districts) {
    if (!row.state_code || stateMedians.has(row.state_code)) continue;
    const stateValues = report.districts.flatMap((peer) =>
      peer.state_code === row.state_code && peer.coverage_pct !== null
        ? [peer.coverage_pct]
        : [],
    );
    const peerMedian = median(stateValues);
    if (peerMedian !== null) stateMedians.set(row.state_code, peerMedian);
  }
  return report.districts.map((row) => {
    if (row.data_flags.some(flag => ["CONFLICTING_VERSIONS","UNVERIFIED_VALUE","NEGATIVE_COVERAGE"].includes(flag))) {
      return { ...row, displayValue: null, isImputed: false };
    }
    if (row.coverage_pct !== null) {
      return { ...row, displayValue: row.coverage_pct, isImputed: false };
    }
    return {
      ...row,
      displayValue: (row.state_code ? stateMedians.get(row.state_code) : null) ?? schemeMedian,
      isImputed: true,
    };
  });
}

function MissingValueLegend() {
  return (
    <p className="flex items-center gap-2 text-xs text-muted-foreground">
      <span className="inline-flex min-w-14 justify-center rounded border-2 border-black bg-white px-2 py-1 font-semibold text-black">
        Median
      </span>
      Outlined value = peer-group median used when an observation is missing; flagged values exceed 100%.
    </p>
  );
}

function FilterSelect({
  label,
  value,
  options,
  onChange,
  emptyLabel,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  emptyLabel?: string;
}) {
  return (
    <label className="grid w-full min-w-0 gap-1.5 text-xs font-medium text-muted-foreground sm:w-auto sm:max-w-full">
      {label}
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 w-full min-w-0 sm:min-w-44 rounded-lg border border-input bg-background px-3 text-sm text-foreground shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {emptyLabel !== undefined && <option value="">{emptyLabel}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </label>
  );
}

function useCatalog() {
  const schemes = useQuery({ queryKey: ["schemes"], queryFn: () => api.getSchemes() });
  const states = useQuery({
    queryKey: ["geographies", "STATE"],
    queryFn: () => api.getGeographies("STATE"),
  });
  return { schemes, states };
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function schemeLabel(name: string | undefined, id: string): string {
  return (name ?? id).replace(" (Synthetic)", "");
}

export function HomeDashboard() {
  const [schemeId, setSchemeId] = useState("MGNREGA");
  const { principal } = useAuth();
  const [stateCode, setStateCode] = useState(principal?.assigned_state_code ?? "");
  const { schemes, states } = useCatalog();
  const { period, control } = useQuarter(schemeId);
  const report = useQuery({
    queryKey: ["home-summary", period, schemeId, stateCode],
    queryFn: () => api.getSaturation(schemeId, period, stateCode || undefined),
    enabled: Boolean(schemeId),
  });
  const schemePeers = useQuery({
    queryKey: ["home-summary-scheme-peers", period, schemeId],
    queryFn: () => api.getSaturation(schemeId, period),
    enabled: Boolean(schemeId && stateCode),
  });
  const rows = displayDistricts(report.data, schemePeers.data);
  const stateAverages = useMemo(() => {
    const grouped = new Map<string, number[]>();
    for (const row of rows) {
      if (row.state_code && validReading(row.coverage_pct)) {
        grouped.set(row.state_code, [...(grouped.get(row.state_code) ?? []), row.coverage_pct]);
      }
    }
    return new Map(
      [...grouped.entries()].map(([code, values]) => [
        code,
        values.reduce((sum, value) => sum + value, 0) / values.length,
      ]),
    );
  }, [rows]);
  const stateNames = new Map((states.data ?? []).map((state) => [state.state_code ?? "", state.name]));
  const [selectedBand, setSelectedBand] = useState("All");
  const bands = [
    { name: "Below target", color: "bg-[var(--chart-1)]" },
    { name: "At or above target", color: "bg-teal-600" },
    { name: "Flagged", color: "bg-rose-500" },
    { name: "Missing", color: "bg-slate-400" },
  ];
  function bandFor(row: DisplayDistrict) {
    if (row.coverage_pct === null) return "Missing";
    if (!validReading(row.coverage_pct)) return "Flagged";
    return row.coverage_pct >= row.saturation_threshold_pct ? "At or above target" : "Below target";
  }
  const counts = bands.map((band) => ({
    ...band,
    count: rows.filter((row) => bandFor(row) === band.name).length,
  }));
  const filteredRows = rows
    .filter((row) => selectedBand === "All" || bandFor(row) === selectedBand)
    .filter((row) => !stateCode || row.state_code === stateCode)
    .sort((a, b) => {
      const left = validReading(a.coverage_pct) ? a.coverage_pct : Infinity;
      const right = validReading(b.coverage_pct) ? b.coverage_pct : Infinity;
      return left - right || a.district_name.localeCompare(b.district_name);
    });
  const availableValues = rows.flatMap((row) =>
    validReading(row.coverage_pct) ? [row.coverage_pct] : [],
  );
  const scaleMax = rows.reduce((max, row) => Math.max(max, Math.ceil((row.displayValue ?? 0) / 10) * 10), 100);
  const meanCoverage = availableValues.length
    ? availableValues.reduce((sum, value) => sum + value, 0) / availableValues.length
    : null;

  return (
    <div className="w-full space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">Coverage overview</h2>
          <a className="mt-2 inline-flex text-sm font-medium text-primary underline underline-offset-4" href="#/comparison">Compare two schemes by state or district</a>
        </div>

      </header>

      <section className="flex w-full flex-wrap items-end gap-4 rounded-xl border bg-card p-4">
        <FilterSelect
          label="Scheme"
          value={schemeId}
          options={(schemes.data ?? []).map((scheme) => ({
            value: scheme.scheme_id,
            label: schemeLabel(scheme.scheme_name, scheme.scheme_id),
          }))}
          onChange={(value) => { setSelectedBand("All"); setSchemeId(value); }}
        />
        <FilterSelect
          label="State"
          value={stateCode}
          options={(states.data ?? []).filter((state) => state.state_code).map((state) => ({
            value: state.state_code!,
            label: state.name,
          }))}
          onChange={(value) => { setSelectedBand("All"); setStateCode(value); }}
          emptyLabel={principal?.assigned_state_code ? "Assigned area" : "All states"}
        />
        {report.data && (
          <span className="pb-2 text-sm text-muted-foreground sm:ml-auto">
            {report.data.kpi_name}
          </span>
        )}
        {control}
      </section>

      {schemes.error && (
        <DataError
          title="Scheme options unavailable"
          message={errorText(schemes.error)}
          onRetry={() => void schemes.refetch()}
        />
      )}
      {states.error && (
        <DataError
          title="State options unavailable"
          message={errorText(states.error)}
          onRetry={() => void states.refetch()}
        />
      )}
      {schemePeers.error && (
        <DataError
          title="Scheme-level median unavailable"
          message={errorText(schemePeers.error)}
          onRetry={() => void schemePeers.refetch()}
        />
      )}
      {report.error && (
        <DataError
          title="Summary unavailable"
          message={errorText(report.error)}
          onRetry={() => void report.refetch()}
        />
      )}
      {report.isLoading && <p className="text-sm text-muted-foreground">Loading summary…</p>}
      {report.data && (
        <>
          <section className="overflow-hidden rounded-xl border bg-card" aria-label="District coverage distribution">
            <div className="grid items-center gap-5 p-4 sm:p-5 lg:grid-cols-[minmax(13rem,1fr)_minmax(0,3fr)]">
              <div>
                <h3 className="text-sm font-medium text-muted-foreground">Mean reported coverage</h3>
                <p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums sm:text-5xl">
                  {meanCoverage === null ? "—" : `${meanCoverage.toFixed(1)}%`}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">{availableValues.length} valid reports from {rows.length} districts</p>
              </div>
              <div className="min-w-0 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-sm font-medium">Districts by target · {report.data.saturation_threshold_pct}%</h3>
                  <button type="button" className="text-xs font-medium text-primary underline underline-offset-4" onClick={() => setSelectedBand("All")}>
                    Show all districts
                  </button>
                </div>
                <div aria-hidden="true" className="flex h-5 gap-0.5 overflow-hidden rounded-md bg-muted">
                  {counts.filter(band => band.count).map(({ name, count, color }) => (
                    <div key={name} className={color} style={{ flexGrow: count }} />
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
                  {counts.map(({ name, color, count }) => (
                    <button key={name} type="button" aria-pressed={selectedBand === name}
                      onClick={() => setSelectedBand(selectedBand === name ? "All" : name)}
                      className="flex items-center gap-2 rounded-lg border border-transparent px-1.5 py-2 text-left text-xs font-medium hover:bg-muted aria-pressed:border-primary aria-pressed:bg-muted">
                      <span className={`size-2.5 shrink-0 rounded-sm ${color}`} />
                      {name}
                      <strong className="ml-auto text-base tabular-nums">{count}</strong>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>
          <TargetWatch key={[schemeId,stateCode,period].join(":")} report={report.data} names={stateNames}/>
          <section className="overflow-hidden rounded-xl border bg-card" aria-label="District coverage rankings">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4 sm:px-5">
              <h3 className="text-lg font-semibold tracking-tight" aria-live="polite">
                {selectedBand === "All" ? "District coverage" : selectedBand}
                <span className="ml-2 text-sm font-normal text-muted-foreground">{filteredRows.length} districts</span>
              </h3>
              <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-2">
                  <span className="h-4 w-0.5 bg-foreground" />
                  {principal?.assigned_lgd_code ? "Visible mean" : "State mean"}
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="h-4 border-l-2 border-dashed border-slate-500" />
                  {report.data.saturation_threshold_pct}% target
                </span>
              </div>
            </div>
            <div role="table" aria-label="District coverage and difference from state mean" className="tabular-nums">
              <div role="row" className="hidden items-center gap-4 border-b bg-muted/50 px-5 py-2 text-xs font-medium text-muted-foreground md:grid md:grid-cols-[minmax(9rem,1.2fr)_minmax(7rem,3fr)_6rem_6rem_6rem]">
                <span role="columnheader">District / state</span>
                <span role="columnheader" className="flex justify-between">
                  {[0,25,50,75,100].map(tick => <span key={tick}>{tick * scaleMax / 100}%</span>)}
                </span>
                <span role="columnheader" className="text-right">Coverage</span>
                <span role="columnheader" className="text-right">{principal?.assigned_lgd_code ? "Visible mean" : "State mean"}</span>
                <span role="columnheader" className="text-right">Difference (pp)</span>
              </div>
              {filteredRows.map(row => {
                const mean = stateAverages.get(row.state_code ?? "");
                const reported = row.coverage_pct;
                const delta = validReading(reported) && mean !== undefined ? reported - mean : null;
                const flagged = reported !== null && !validReading(reported);
                const value = row.displayValue;
                const width = Math.max(value ?? 0, 0) / scaleMax * 100;
                return (
                  <div key={row.lgd_code} role="row"
                    className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 border-b px-4 py-3 text-sm hover:bg-muted/40 md:grid-cols-[minmax(9rem,1.2fr)_minmax(7rem,3fr)_6rem_6rem_6rem] md:px-5">
                    <div role="rowheader" className="min-w-0">
                      <h4 className="font-semibold">{row.district_name}</h4>
                      <p className="text-xs text-muted-foreground">{stateNames.get(row.state_code ?? "") ?? row.state_code} · LGD {row.lgd_code}</p>
                    </div>
                    <div role="cell" className="col-span-2 row-start-2 md:col-span-1 md:row-auto">
                      <div aria-hidden="true" className="relative my-1 h-3 rounded bg-muted">
                        <div className={row.isImputed ? "h-full rounded border-2 border-black bg-white"
                          : flagged ? "h-full rounded bg-rose-600"
                          : validReading(reported) && reported >= row.saturation_threshold_pct ? "h-full rounded bg-teal-600" : "h-full rounded bg-[var(--chart-1)]"}
                          style={{ width: width + "%" }} />
                        <span className="absolute -top-1 h-5 border-l-2 border-dashed border-slate-500" style={{ left: row.saturation_threshold_pct / scaleMax * 100 + "%" }} />
                        {mean !== undefined && (
                          <span className="absolute -top-1 h-5 w-0.5 bg-foreground" style={{ left: mean / scaleMax * 100 + "%" }} />
                        )}
                      </div>
                    </div>
                    <div role="cell" className="text-right">
                      <span className={row.isImputed ? "rounded border-2 border-black bg-white px-2 py-1 font-semibold text-black"
                        : flagged ? "text-base font-semibold text-rose-700" : "text-base font-semibold"}>
                        {value === null ? "—" : `${value.toFixed(1)}%`}
                      </span>
                      {(flagged || row.isImputed) && <p className="mt-1 text-xs font-medium text-muted-foreground">{flagged ? "Flagged" : value === null ? "Missing" : "Peer median"}</p>}
                    </div>
                    <div role="cell" className="text-xs text-muted-foreground md:text-right md:text-sm">
                      <span className="md:hidden">Mean </span>
                      {mean === undefined ? "—" : `${mean.toFixed(1)}%`}
                    </div>
                    <div role="cell" className="text-right">
                      <span className={delta === null ? "text-muted-foreground" : delta >= 0 ? "font-medium text-teal-800" : "font-medium text-amber-800"}>
                        {delta === null ? "—" : `${delta > 0 ? "+" : ""}${delta.toFixed(1)}`}
                      </span>
                      <span className="text-xs text-muted-foreground md:hidden"> pp</span>
                    </div>
                  </div>
                );
              })}
            </div>
            {filteredRows.length === 0 && (
              <p className="p-6 text-sm text-muted-foreground">No districts match this group.</p>
            )}
            <p className="bg-muted/30 px-4 py-3 text-xs leading-5 text-muted-foreground sm:px-5">
              Ordered from lowest reported coverage. Means exclude missing and flagged readings. Differences use percentage points (pp).
            </p>
          </section>
          <details className="rounded-xl border bg-card p-4 text-sm">
            <summary className="cursor-pointer font-semibold">Sources and missing values</summary>
            <p className="my-3 text-muted-foreground">Synthetic district observations · {period}. Outlined estimates use the state median, with the scheme median as fallback. The original reading stays missing.</p>
          </details>
        </>
      )}
    </div>
  );
}

export function ExplorerPage({ mode }: { mode: "scheme" | "state" }) {
  const [schemeId, setSchemeId] = useState("MGNREGA");
  const [compareSchemeId, setCompareSchemeId] = useState("PMAY-G");
  const { principal } = useAuth();
  const [stateCode, setStateCode] = useState(principal?.assigned_state_code ?? (mode === "state" ? "RJ" : ""));
  const { schemes, states } = useCatalog();
  const { period, control } = useQuarter(schemeId);
  const primary = useQuery({
    queryKey: ["explorer", period, mode, schemeId, stateCode],
    queryFn: () => api.getSaturation(schemeId, period, stateCode || undefined),
    enabled: Boolean(schemeId),
  });
  const comparison = useQuery({
    queryKey: ["explorer-comparison", period, compareSchemeId, stateCode],
    queryFn: () => api.getSaturation(compareSchemeId, period, stateCode || undefined),
    enabled: Boolean(compareSchemeId),
  });
  const primarySchemePeers = useQuery({
    queryKey: ["explorer-scheme-peers", period, schemeId],
    queryFn: () => api.getSaturation(schemeId, period),
    enabled: Boolean(schemeId && stateCode),
  });
  const comparisonSchemePeers = useQuery({
    queryKey: ["explorer-comparison-scheme-peers", period, compareSchemeId],
    queryFn: () => api.getSaturation(compareSchemeId, period),
    enabled: Boolean(compareSchemeId && stateCode),
  });
  const primaryKpi = primary.data?.kpi_id ?? "";
  const compareKpi = comparison.data?.kpi_id ?? "";
  const compatibility = useQuery({
    queryKey: ["scheme-compatibility", primaryKpi, compareKpi],
    queryFn: () => api.compareKPIs(primaryKpi, compareKpi),
    enabled: Boolean(primaryKpi && compareKpi),
  });
  const rows = displayDistricts(primary.data, primarySchemePeers.data);
  const compareRows = displayDistricts(comparison.data, comparisonSchemePeers.data);
  const canCompare = Boolean(
    primary.data && comparison.data && schemeId !== compareSchemeId &&
    compatibility.data?.allow_direct_comparison && !compatibility.error,
  );
  const compareByCode = new Map(compareRows.map((row) => [row.lgd_code, row]));
  const selectedState = (states.data ?? []).find((state) => state.state_code === stateCode);
  const stateNames = new Map(
    (states.data ?? []).map((state) => [state.state_code ?? "", state.name]),
  );
  const selectedSchemeName = schemeLabel(primary.data?.scheme_name, schemeId);
  const compareSchemeName = schemeLabel(comparison.data?.scheme_name, compareSchemeId);
  const schemeOptions = (schemes.data ?? []).map((scheme) => ({
    value: scheme.scheme_id,
    label: schemeLabel(scheme.scheme_name, scheme.scheme_id),
  }));
  const stateOptions = (states.data ?? []).filter((state) => state.state_code).map((state) => ({
    value: state.state_code!,
    label: state.name,
  }));
  const tableRows: DistrictObservationRow[] = rows.map((row) => {
    const compareRow = compareByCode.get(row.lgd_code);
    return {
      id: row.lgd_code,
      district: row.district_name,
      state: stateNames.get(row.state_code ?? "") ?? selectedState?.name ?? row.state_code ?? "—",
      coverage: row.displayValue,
      saturation: row,
      comparison: compareRow?.displayValue ?? null,
      isImputed: row.isImputed,
      comparisonIsImputed: compareRow?.isImputed ?? false,
      isOutlier: row.saturation_status === "OVER_REPORTED",
      comparisonIsOutlier: compareRow?.saturation_status === "OVER_REPORTED",
    };
  });

  useEffect(() => {
    if (schemeId === compareSchemeId && schemes.data?.length) {
      const alternative = schemes.data.find((scheme) => scheme.scheme_id !== schemeId);
      if (alternative) setCompareSchemeId(alternative.scheme_id);
    }
  }, [schemeId, compareSchemeId, schemes.data]);

  return (
    <div className="w-full space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.16em] text-primary">
            {mode === "scheme" ? "SCHEME EXPLORER" : "STATE EXPLORER"}
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
            {mode === "scheme" ? "Compare scheme coverage" : `${selectedState?.name ?? "State"} coverage`}
          </h2>
        </div>

      </header>

      <section className="flex w-full flex-wrap items-end gap-4 rounded-xl border bg-card p-4">
        {mode === "scheme" ? (
          <>
            <FilterSelect label="Scheme" value={schemeId} options={schemeOptions} onChange={setSchemeId} />
            <FilterSelect label="State" value={stateCode} options={stateOptions} onChange={setStateCode} emptyLabel={principal?.assigned_state_code ? "Assigned area" : "All states"} />
          </>
        ) : (
          <>
            <FilterSelect label="State" value={stateCode} options={stateOptions} onChange={setStateCode} />
            <FilterSelect label="Scheme" value={schemeId} options={schemeOptions} onChange={setSchemeId} />
          </>
        )}
        <FilterSelect
          label="Compare with scheme"
          value={compareSchemeId}
          options={schemeOptions.filter((option) => option.value !== schemeId)}
          onChange={setCompareSchemeId}
        />
        {control}
      </section>

      {schemes.error && (
        <DataError
          title="Scheme options unavailable"
          message={errorText(schemes.error)}
          onRetry={() => void schemes.refetch()}
        />
      )}
      {states.error && (
        <DataError
          title="State options unavailable"
          message={errorText(states.error)}
          onRetry={() => void states.refetch()}
        />
      )}
      {primary.error && (
        <DataError
          title="Scheme data unavailable"
          message={errorText(primary.error)}
          onRetry={() => void primary.refetch()}
        />
      )}
      {comparison.error && (
        <DataError
          title="Comparison data unavailable"
          message={errorText(comparison.error)}
          onRetry={() => void comparison.refetch()}
        />
      )}
      {primarySchemePeers.error && (
        <DataError
          title="Scheme-level median unavailable"
          message={errorText(primarySchemePeers.error)}
          onRetry={() => void primarySchemePeers.refetch()}
        />
      )}
      {comparisonSchemePeers.error && (
        <DataError
          title="Comparison median unavailable"
          message={errorText(comparisonSchemePeers.error)}
          onRetry={() => void comparisonSchemePeers.refetch()}
        />
      )}
      {(primary.isLoading || comparison.isLoading) && (
        <p className="text-sm text-muted-foreground">Loading district data…</p>
      )}

      {primary.data && (
        <>
          <DataTable4
            key={JSON.stringify([schemeId, stateCode, compareSchemeId, period])}
            benchmarkLabel={principal?.assigned_lgd_code ? "Visible" : stateCode || principal?.assigned_state_code ? "State" : "National"}
            threshold={primary.data.saturation_threshold_pct}
            rows={tableRows}
            primaryLabel={selectedSchemeName}
            comparisonLabel={compareSchemeName}
            renderChart={visible => (
              <div className="min-w-0 space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h3 className="font-semibold tracking-tight">Coverage by district</h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {primary.data?.kpi_name} · {stateCode ? selectedState?.name ?? stateCode : "All accessible districts"}
                    </p>
                  </div>
                  <p className="max-w-lg text-xs leading-5 text-muted-foreground">
                    {canCompare ? "Direct comparison permitted" : "Primary scheme only"} · {compatibility.error ? "Compatibility unavailable" : compatibility.data?.compatibility_class.toLowerCase() ?? "Checking compatibility"}
                    {!canCompare && ". The second scheme appears in the table for context."}
                  </p>
                </div>
                <Suspense fallback={<div className="h-72 animate-pulse rounded-lg bg-muted" />}>
                  <ExplorerComparisonChart
                    data={visible.map(row => ({
                      district: row.district,
                      coverage: row.coverage,
                      coverageImputed: row.isImputed,
                      comparison: canCompare ? row.comparison : null,
                      comparisonImputed: canCompare && row.comparisonIsImputed,
                    }))}
                    primaryName={selectedSchemeName}
                    comparisonName={canCompare ? compareSchemeName : ""}
                  />
                </Suspense>
                <details className="border-t pt-3 text-xs">
                  <summary className="cursor-pointer font-medium">Reading the chart</summary>
                  <div className="pt-3"><MissingValueLegend /></div>
                </details>
              </div>
            )}
            renderForecast={(visible, districtId, onSelect) => (
              <Suspense fallback={<div className="h-72 animate-pulse rounded-xl bg-muted" />}>
                <ForecastScenario
                  key={[schemeId, primaryKpi, districtId, period].join(":")}
                  schemeId={schemeId}
                  kpiId={primaryKpi}
                  districts={visible}
                  districtCode={districtId}
                  onChange={onSelect}
                />
              </Suspense>
            )}
          />
        </>
      )}
    </div>
  );
}
