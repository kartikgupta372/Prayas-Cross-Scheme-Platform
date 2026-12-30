import { useMemo, useState, type ReactNode } from "react";
import type { DistrictSaturation } from "@/lib/types";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export interface DistrictObservationRow {
  saturation: DistrictSaturation;
  id: string;
  district: string;
  state: string;
  coverage: number | null;
  comparison: number | null;
  isImputed: boolean;
  comparisonIsImputed: boolean;
  isOutlier: boolean;
  comparisonIsOutlier: boolean;
}

interface DataTable4Props {
  benchmarkLabel: "State" | "National" | "Visible";
  threshold: number;
  rows: DistrictObservationRow[];
  primaryLabel: string;
  comparisonLabel: string;
  renderChart: (visible: DistrictObservationRow[]) => ReactNode;
  renderForecast: (visible: DistrictObservationRow[], district: string, onChange: (id: string) => void) => ReactNode;
}

function formatValue(value: number | null): string {
  return value === null ? "—" : `${value.toFixed(1)}%`;
}

function parseBound(value: string): number | null {
  if (!value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export default function DataTable4({
  benchmarkLabel,
  threshold,
  rows,
  primaryLabel,
  comparisonLabel,
  renderChart,
  renderForecast,
}: DataTable4Props) {
  const [selectedId, setSelectedId] = useState("");
  const [query, setQuery] = useState("");
  const [minimum, setMinimum] = useState("");
  const [maximum, setMaximum] = useState("");
  const [largestFirst, setLargestFirst] = useState(true);
  const [leadersOnly, setLeadersOnly] = useState(false);
  function gap(row: DistrictObservationRow) {
    if (row.isImputed || row.isOutlier) return null;
    return row.saturation.gap_to_saturation_pct;
  }
  function benchmarkDelta(row: DistrictObservationRow) {
    if (gap(row) === null) return null;
    const shortfall = benchmarkLabel === "State"
      ? row.saturation.gap_from_state_benchmark_pct
      : row.saturation.gap_from_national_benchmark_pct;
    return shortfall === null ? null : -shortfall;
  }
  const visibleRows = useMemo(() => {
    const search = query.trim().toLocaleLowerCase();
    const min = parseBound(minimum);
    const max = parseBound(maximum);
    return rows.filter((row) => {
      if (leadersOnly && !((benchmarkDelta(row) ?? 0) > 0 &&
        ["NEAR_SATURATION", "SATURATED"].includes(row.saturation.saturation_status))) return false;
      const matchesName = !search
        || row.district.toLocaleLowerCase().includes(search)
        || row.state.toLocaleLowerCase().includes(search)
        || row.id.includes(search);
      const matchesMinimum = min === null || (row.coverage !== null && row.coverage >= min);
      const matchesMaximum = max === null || (row.coverage !== null && row.coverage <= max);
      return matchesName && matchesMinimum && matchesMaximum;
    }).sort((a, b) => {
      const left = gap(a);
      const right = gap(b);
      if (left === null) return right === null ? 0 : 1;
      if (right === null) return -1;
      return largestFirst ? right - left : left - right;
    });
  }, [maximum, minimum, query, rows, largestFirst, leadersOnly, benchmarkLabel]);

  const selected = visibleRows.find(row => row.id === selectedId) ?? visibleRows[0];
  const valid = visibleRows.filter(row => gap(row) !== null && row.coverage !== null);
  const average = valid.length ? valid.reduce((sum, row) => sum + (row.coverage ?? 0), 0) / valid.length : null;
  const atTarget = valid.filter(row => gap(row) === 0).length;
  const unresolved = visibleRows.length - valid.length;
  const min = parseBound(minimum);
  const max = parseBound(maximum);
  const reversed = min !== null && max !== null && min > max;
  function clearFilters() {
    setQuery("");
    setMinimum("");
    setMaximum("");
    setLeadersOnly(false);
  }

  const valueCell = (
    value: number | null,
    isImputed: boolean,
    isOutlier: boolean,
  ) => (
    <span className="inline-flex items-center gap-2">
      <span className={isImputed
        ? "inline-flex min-w-16 justify-center rounded border-2 border-black bg-white px-2 py-1 font-semibold text-black"
        : isOutlier
          ? "font-semibold text-destructive"
          : "font-medium text-foreground"
      }>
        {formatValue(value)}
      </span>
      {isOutlier && <span className="text-xs font-medium text-destructive">Flagged</span>}
      {value === null && <span className="text-xs text-muted-foreground">No peer value</span>}
    </span>
  );

  return (
    <div className="min-w-0 space-y-5">
      <section className="min-w-0 overflow-hidden rounded-xl border bg-card">
        <div className="grid grid-cols-2 divide-x border-b bg-muted/30 sm:grid-cols-4">
          {[
            ["Districts shown", `${visibleRows.length} / ${rows.length}`],
            ["Reported mean", formatValue(average)],
            [`At target (≥${threshold}%)`, `${atTarget} / ${valid.length}`],
            ["Missing or flagged", unresolved],
          ].map(([label, value]) => (
            <div key={label} className="p-3 sm:px-5 sm:py-4">
              <p className="text-xs font-medium text-muted-foreground">{label}</p>
              <p className="mt-1 text-xl font-semibold tracking-tight tabular-nums sm:text-2xl">{value}</p>
            </div>
          ))}
        </div>
        <div className="grid items-end gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[minmax(12rem,1fr)_repeat(2,minmax(9rem,auto))_auto]">
          <div className="space-y-2">
            <Label htmlFor="district-filter">District or state</Label>
            <Input
              id="district-filter"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search district, state or LGD code"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="minimum-coverage">Minimum coverage (%)</Label>
            <Input
              id="minimum-coverage"
              type="number"
              min="0"
              step="any"
              value={minimum}
              onChange={(event) => setMinimum(event.target.value)}
              placeholder="Any"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="maximum-coverage">Maximum coverage (%)</Label>
            <Input
              id="maximum-coverage"
              type="number"
              min="0"
              step="any"
              value={maximum}
              onChange={(event) => setMaximum(event.target.value)}
              placeholder="Any"
            />
          </div>
          <button type="button" className="h-9 rounded-lg border px-4 text-sm font-medium hover:bg-muted" onClick={clearFilters}>Clear filters</button>
        </div>
        {reversed && <p role="alert" className="px-4 pb-2 text-xs text-destructive">Minimum coverage exceeds maximum coverage.</p>}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 pb-4">
          <label className="flex items-center gap-2 text-xs font-medium">
            <input type="checkbox" checked={leadersOnly} onChange={event => setLeadersOnly(event.target.checked)} />
            Above {benchmarkLabel.toLowerCase()} mean and near or at target
          </label>
          <button type="button" className="text-xs font-medium underline underline-offset-4" onClick={() => setLargestFirst(value => !value)}>
            {largestFirst ? "Largest gaps first" : "Smallest gaps first"}
          </button>
        </div>
        <div className="p-4 sm:p-5">{renderChart(visibleRows)}</div>
      </section>
      <section className="overflow-hidden rounded-xl border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
          <div>
            <h3 className="font-semibold">{primaryLabel} district saturation</h3>
            <p className="mt-1 text-xs text-muted-foreground">Target {threshold}% · Gaps and differences in percentage points (pp) · Rank uses reported coverage from 0% to 100%.</p>
          </div>
          <span role="status" className="text-xs text-muted-foreground">{visibleRows.length} of {rows.length} districts</span>
        </div>
        <Table className="tabular-nums">

          <caption className="sr-only">
            District coverage observations for {primaryLabel} and {comparisonLabel}
          </caption>
          <TableHeader className="bg-muted/60">
            <TableRow>
              <TableHead className="pl-4">District</TableHead>
              <TableHead>{primaryLabel}</TableHead>
              <TableHead aria-sort={largestFirst ? "descending" : "ascending"}>
                <button type="button" className="cursor-pointer underline underline-offset-4" onClick={() => setLargestFirst(value => !value)}>
                  Gap to target (pp) {largestFirst ? "↓" : "↑"}
                </button>
              </TableHead>
              <TableHead>vs. {benchmarkLabel.toLowerCase()} mean (pp)</TableHead>
              <TableHead>Saturation</TableHead>
              <TableHead>{comparisonLabel}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibleRows.map((row) => {
              const delta = benchmarkDelta(row);
              return (
              <TableRow key={row.id} data-state={selected?.id === row.id ? "selected" : undefined}>
                <TableCell className="pl-4">
                  <button type="button" className="flex flex-col items-start gap-1 py-1 text-left hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                    aria-pressed={selected?.id === row.id} aria-controls="district-details"
                    onClick={() => setSelectedId(row.id)}>
                    <span className="font-semibold">{row.district}</span>
                    <span className="text-xs text-muted-foreground">{row.state}</span>
                  </button>
                </TableCell>
                <TableCell>{valueCell(row.coverage, row.isImputed, row.isOutlier)}</TableCell>
                <TableCell className="tabular-nums">{gap(row)?.toFixed(2) ?? "—"}</TableCell>
                <TableCell className="tabular-nums">
                  {delta === null ? "—" : `${delta > 0 ? "+" : ""}${delta.toFixed(2)}`}
                </TableCell>
                <TableCell>
                  <span className="inline-flex items-center gap-2 capitalize">
                    <span className={row.isOutlier ? "size-2 rounded-full bg-rose-500"
                      : row.isImputed ? "size-2 rounded-full bg-slate-400"
                      : gap(row) === 0 ? "size-2 rounded-full bg-teal-600" : "size-2 rounded-full bg-amber-500"} />
                    {row.saturation.saturation_status.toLowerCase().replaceAll("_", " ")}
                  </span>
                </TableCell>
                <TableCell>{valueCell(row.comparison, row.comparisonIsImputed, row.comparisonIsOutlier)}</TableCell>
              </TableRow>
              );
            })}
            {visibleRows.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                  No observations match these filters.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        <div id="district-details" aria-live="polite">
          {selected && (
            <div className="border-t bg-muted/30 p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h4 className="font-semibold">{selected.district} · {selected.state}</h4>
                <p className="text-xs text-muted-foreground">LGD {selected.id} · {selected.saturation.period}</p>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-3 text-sm tabular-nums lg:grid-cols-4">
                {[
                  ["Reported coverage", formatValue(selected.saturation.coverage_pct)],
                  ["Covered units", selected.saturation.numerator_value?.toLocaleString("en-IN")],
                  ["Eligible units", selected.saturation.denominator_value?.toLocaleString("en-IN")],
                  ["Uncovered units", selected.isOutlier || selected.isImputed ? null : selected.saturation.coverage_gap?.toLocaleString("en-IN")],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd className="mt-1 font-semibold">{value ?? "Unavailable"}</dd>
                  </div>
                ))}
              </dl>
              {!!selected.saturation.data_flags.length && (
                <p className="mt-2 text-xs text-muted-foreground">{selected.saturation.data_flags.join(", ").replaceAll("_", " ").toLowerCase()}</p>
              )}
            </div>
          )}
        </div>
      </section>
      {selected && renderForecast(visibleRows, selected.id, setSelectedId)}
    </div>
  );
}
