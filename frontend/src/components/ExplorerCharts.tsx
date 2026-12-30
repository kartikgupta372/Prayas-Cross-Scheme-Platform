import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bar } from "./charts/bar";
import { BarChart } from "./charts/bar-chart";
import { BarXAxis } from "./charts/bar-x-axis";
import { BarYAxis } from "./charts/bar-y-axis";
import { Grid } from "./charts/grid";
import { Line, LineChart } from "./charts/line-chart";
import { ChartTooltip } from "./charts/tooltip";
import { XAxis } from "./charts/x-axis";
import DataError from "./ui/error-3";
import { api } from "../lib/api";

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

interface DistrictPoint {
  district: string;
  coverage: number | null;
  comparison: number | null;
  coverageImputed: boolean;
  comparisonImputed: boolean;
}

function percent(value: number | null) {
  return value === null ? "Unavailable" : `${value}%`;
}

function reading(value: number | null, imputed: boolean) {
  if (value === null) return "Unavailable";
  if (imputed) return `${percent(value)} peer median`;
  return value > 100 ? `${percent(value)} flagged` : percent(value);
}

export function ExplorerComparisonChart({
  data,
  primaryName,
  comparisonName,
}: {
  data: DistrictPoint[];
  primaryName: string;
  comparisonName: string;
}) {
  if (!data.length) return <p role="status">No districts in this selection.</p>;
  const notes: string[] = [];
  let highest = 100;
  const bars = data.map((row) => {
    for (const key of ["coverage", "comparison"] as const) {
      if (key === "comparison" && !comparisonName) continue;
      const value = row[key];
      const imputed = row[`${key}Imputed`];
      highest = Math.max(highest, value ?? 0);
      if (imputed || value === null || value > 100) {
        const scheme = key === "coverage" ? primaryName : comparisonName;
        notes.push(`${row.district} · ${scheme} · ${reading(value, imputed)}`);
      }
    }
    return { ...row };
  });
  return (
    <div className="w-full space-y-3">
      <div className="flex flex-wrap gap-4 text-xs font-medium">
        <span className="inline-flex items-center gap-2">
          <span className="size-2.5 rounded-sm bg-[var(--chart-1)]" />
          {primaryName}
        </span>
        {comparisonName && (
          <span className="inline-flex items-center gap-2">
            <span className="size-2.5 rounded-sm bg-[var(--chart-2)]" />
            {comparisonName}
          </span>
        )}
      </div>
      <div className="max-h-[32rem] overflow-auto" tabIndex={0} aria-label="District chart">
        <div className="min-w-[22rem]" style={{ height: Math.max(160, bars.length * 50 + 52) }}>
          <BarChart
            data={bars}
            xDataKey="district"
            orientation="horizontal"
            aspectRatio=""
            margin={{ top: 8, right: 32, bottom: 32, left: 82 }}
            valueDomain={[0, Math.ceil(highest / 10) * 10]}
            className="h-full w-full"
            accessibility={{
              label: "District scheme coverage comparison",
              rowKey: "district",
              rowLabel: "District",
              names: { coverage: primaryName, comparison: comparisonName },
              formatValue: percent,
            }}
          >
            <Grid horizontal={false} vertical />
            <Bar dataKey="coverage" fill="var(--chart-1)" groupGap={4} />
            {comparisonName && <Bar dataKey="comparison" fill="var(--chart-2)" groupGap={4} />}
            <BarXAxis formatValue={(value) => `${value}%`} />
            <BarYAxis />
            <ChartTooltip content={({ index }) => {
              const row = data[index];
              if (!row) return null;
              return (
                <div className="rounded-lg border bg-popover p-3 text-xs text-popover-foreground shadow-md">
                  <strong>{row.district}</strong>
                  <p>{primaryName} · {reading(row.coverage, row.coverageImputed)}</p>
                  {comparisonName && <p>{comparisonName} · {reading(row.comparison, row.comparisonImputed)}</p>}
                </div>
              );
            }} />
          </BarChart>
        </div>
      </div>
      {notes.length > 0 && (
        <ul className="flex flex-wrap gap-2 text-xs">
          {notes.map((note) => (
            <li key={note} className="rounded-md border border-foreground px-2 py-1">{note}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

function quarterDate(period: string): Date {
  const quarter = /^(\d{4})-Q([1-4])$/.exec(period);
  if (!quarter) throw new Error("Expected quarterly forecast history");
  return new Date(Date.UTC(Number(quarter[1]), (Number(quarter[2]) - 1) * 3, 1));
}

export function ForecastScenario({
  schemeId,
  kpiId,
  districts,
  districtCode,
  onChange,
}: {
  schemeId: string;
  kpiId: string;
  districts: { id: string; district: string; state: string }[];
  districtCode: string;
  onChange: (code: string) => void;
}) {
  const [slopeDelta, setSlopeDelta] = useState(0);
  const [horizon, setHorizon] = useState(4);
  const [target, setTarget] = useState(95);
  const prediction = useQuery({
    queryKey: ["forecast", schemeId, kpiId, districtCode, horizon],
    queryFn: () => api.getPredictions(schemeId, kpiId, districtCode, horizon),
    enabled: Boolean(districtCode),
  });
  const scenarioData = useMemo(() => {
    if (!prediction.data || prediction.data.status !== "OK") return [];
    const usable = prediction.data.history.filter(point =>
      point.quality_status === "VALID" && point.value !== null && point.value >= 0 && point.value <= 100
    );
    const latest = usable.at(-1);
    if (!latest) return [];
    const observed = usable.map((point) => ({
      date: quarterDate(point.period),
      period: point.period,
      actual: point.value,
      baseline: null,
      lower: null,
      upper: null,
      scenario: point.period === latest.period ? point.value : null,
    }));
    const forecast = prediction.data.forecast.map((point) => {
      const date = quarterDate(point.period);
      const adjustment = slopeDelta * point.step;
      return {
        date,
        period: point.period,
        actual: null,
        baseline: point.predicted_value,
        lower: point.lower_95,
        upper: point.upper_95,
        scenario: Number((point.predicted_value + adjustment).toFixed(2)),
      };
    });
    return [...observed, ...forecast];
  }, [prediction.data, slopeDelta]);

  const future = scenarioData.filter(row => row.baseline !== null);
  const below = future.filter(row => row.scenario !== null && row.scenario < target);
  const outside = future.filter(row => row.scenario !== null && (row.scenario < 0 || row.scenario > 100));
  const exportScenario = () => {
    const records = [
      ["Data","Scheme","KPI","District","Quarter","Baseline (%)","Lower estimate","Upper estimate","Scenario (%)","Slope change (pp)","Watch level (%)","Method","Caveat"],
      ...future.map(row => [
        "Synthetic", schemeId, kpiId, districtCode, row.period, row.baseline, row.lower,
        row.upper, row.scenario, slopeDelta, target, prediction.data?.model_version,
        "Illustrative linear extrapolation. One holdout. Scenario is not a causal estimate.",
      ]),
    ];
    const csv = records.map(record => record.map(field => {
      const value = String(field ?? "");
      const safe = typeof field === "string" && /^[=+@-]/.test(value.trimStart()) ? "'" + value : value;
      return '"' + safe.replaceAll('"', '""') + '"';
    }).join(",")).join("\r\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([csv], {type:"text/csv;charset=utf-8"}));
    link.download = "forecast-" + districtCode + ".csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };

  return (
    <section className="w-full space-y-4 rounded-xl border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="font-semibold tracking-tight text-foreground">Forecast scenario</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Coverage (%) · model {prediction.data?.model_version ?? "loading"}
          </p>
        </div>
        <label className="grid gap-1 text-xs font-medium text-muted-foreground">
          Horizon
          <select className="h-10 rounded-lg border bg-card px-3 text-sm text-foreground"
            value={horizon} onChange={e => setHorizon(Number(e.target.value))}>
            {[1,2,3,4,5,6,7,8].map(n => <option value={n} key={n}>{n} {n === 1 ? "quarter" : "quarters"}</option>)}
          </select>
        </label>
        <label className="grid w-full min-w-0 gap-1.5 text-xs font-medium text-muted-foreground sm:w-auto sm:max-w-full">
          Forecast district
          <select
            aria-label="Forecast district"
            value={districtCode}
            onChange={(event) => onChange(event.target.value)}
            className="h-10 w-full min-w-0 sm:min-w-44 rounded-lg border border-input bg-background px-3 text-sm text-foreground shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {districts.map((item) => (
              <option key={item.id} value={item.id}>{item.district} · {item.state}</option>
            ))}
          </select>
        </label>
      </div>
      {prediction.isLoading && <p className="text-sm text-muted-foreground">Loading forecast…</p>}
      {prediction.error && (
        <DataError
          title="Forecast unavailable"
          message={errorText(prediction.error)}
          onRetry={() => void prediction.refetch()}
        />
      )}
      {prediction.data?.status === "INSUFFICIENT_HISTORY" && (
        <p className="text-sm text-amber-900">{prediction.data.message}</p>
      )}
      {prediction.data?.status === "OK" && (
        <>
          <label className="grid gap-2 text-sm text-foreground sm:grid-cols-[1fr_auto] sm:items-center">
            <span>
              Adjust projected slope: {slopeDelta > 0 ? "+" : ""}
              {slopeDelta.toFixed(1)} percentage points per quarter
            </span>
            <input
              aria-label="Forecast slope adjustment"
              aria-valuetext={`${slopeDelta.toFixed(1)} percentage points per quarter`}
              type="range"
              min="-10"
              max="10"
              step="0.5"
              value={slopeDelta}
              onChange={(event) => setSlopeDelta(Number(event.target.value))}
              className="w-full accent-primary sm:w-64"
            />
          </label>
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-2"><span className="w-5 border-t-2 border-[var(--chart-1)]" />Observed</span>
            <span className="inline-flex items-center gap-2"><span className="w-5 border-t-2 border-dashed border-[var(--chart-3)]" />Baseline</span>
            <span className="inline-flex items-center gap-2"><span className="w-5 border-t-2 border-dashed border-[var(--chart-2)]" />Scenario</span>
            <span className="inline-flex items-center gap-2"><span className="w-5 border-t-2 border-dotted border-[var(--chart-4)]" />Baseline range</span>
            <button type="button" className="ml-auto underline underline-offset-4" onClick={() => setSlopeDelta(0)}>Reset slope</button>
          </div>
          {future.length > 0 && <div className="flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 p-4 text-sm">
        <label className="flex flex-wrap items-center gap-3">Watch level · {target}%
          <input type="range" min={0} max={100} value={target} aria-label="Forecast watch level"
            onChange={event => setTarget(Number(event.target.value))} />
        </label>
        <span role="status" className="text-slate-700">
          {below.length ? below.length + " quarters below this level, starting " + below[0].period : "No scenario quarters below this level."}
          {outside.length > 0 && " Check " + outside.map(r => r.period).join(", ") + " for projections outside 0–100%."}
        </span>
        <button className="ml-auto rounded-lg border bg-white px-3 py-2 font-medium text-primary" onClick={exportScenario}>Export scenario CSV</button>
      </div>}
      {scenarioData.length > 0 && (
            <LineChart
              data={scenarioData}
              xDataKey="date"
              aspectRatio=""
              className="h-72 w-full"
              margin={{ top: 20, right: 12, bottom: 20, left: 12 }}
              accessibility={{
                label: "Observed coverage and adjusted forecast",
                rowKey: "period",
                rowLabel: "Quarter",
                names: {
                  actual: "Observed",
                  baseline: "Baseline forecast",
                  lower: "Baseline lower bound",
                  upper: "Baseline upper bound",
                  scenario: "Adjusted scenario",
                },
                formatValue: percent,
                formatRow: (value) => String(value),
              }}
            >
              <Grid />
              <Line dataKey="actual" stroke="var(--chart-1)" strokeWidth={2.5} showMarkers />
              <Line dataKey="baseline" stroke="var(--chart-3)" strokeWidth={1.5} strokeDasharray="3 4" />
              <Line dataKey="lower" stroke="var(--chart-4)" strokeWidth={1} strokeDasharray="2 4" />
              <Line dataKey="upper" stroke="var(--chart-4)" strokeWidth={1} strokeDasharray="2 4" />
              <Line dataKey="scenario" stroke="var(--chart-2)" strokeWidth={2.5} strokeDasharray="6 4" showMarkers />
              <XAxis
                labels={scenarioData.map((point) => point.period)}
                numTicks={Math.min(6, scenarioData.length)}
              />
              <ChartTooltip content={({ index }) => {
                const row = scenarioData[index];
                if (!row) return null;
                return (
                  <div className="rounded-lg border bg-popover p-3 text-xs text-popover-foreground shadow-md">
                    <strong>{row.period}</strong>
                    {row.actual !== null ? <p>Observed · {percent(row.actual)}</p> : (
                      <>
                        <p>Baseline · {percent(row.baseline)}</p>
                        <p>Scenario · {percent(row.scenario)}</p>
                        <p>Range · {percent(row.lower)} to {percent(row.upper)}</p>
                      </>
                    )}
                  </div>
                );
              }} />
            </LineChart>
          )}
          <div className="overflow-auto">
            <table className="w-full whitespace-nowrap text-right text-xs tabular-nums">
              <caption className="sr-only">Projected district coverage by quarter</caption>
              <thead>
                <tr className="border-b text-muted-foreground">
                  <th className="py-2 text-left">Quarter</th>
                  <th>Baseline</th>
                  <th>Illustrative 95% range</th>
                  <th>Scenario</th>
                </tr>
              </thead>
              <tbody>
                {scenarioData.filter(row => row.baseline !== null).map(row => (
                  <tr key={row.period} className="border-b">
                    <th className="py-2 text-left font-medium">{row.period}</th>
                    <td>{percent(row.baseline)}</td>
                    <td>{percent(row.lower)} to {percent(row.upper)}</td>
                    <td>{percent(row.scenario)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs leading-5 text-muted-foreground">
            {prediction.data.training_points} observations. {prediction.data.metrics
              ? `Absolute error in ${prediction.data.metrics.holdout_period} was ${prediction.data.metrics.mae} percentage points. `
              : "Holdout error unavailable. "}
            The range comes from baseline residuals and can understate uncertainty with few observations. Adjusting the slope changes only the local scenario. Values outside 0–100% fall outside feasible coverage. These scenarios cannot establish impact.
          </p>
        </>
      )}
    </section>
  );
}
