import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, apiGet } from "../lib/api";

interface Holdout {
  train_start: string;
  train_end: string;
  holdout: string;
  steps: number;
  actual: number;
  trend: number;
  persistence: number;
  trend_error_pp: number;
  persistence_error_pp: number;
}

interface HistoryReport {
  lgd_code: string;
  district_name: string;
  model_version?: string;
  feature_version?: string;
  dataset_version: string;
  source_id: string;
  input_digest: string | null;
  status: "OK" | "INSUFFICIENT_HISTORY" | "INVALID_HISTORY";
  data_points: number;
  message?: string;
  excluded: { period: string; reason: string }[];
  trend_mae_pp?: number;
  persistence_mae_pp?: number;
  folds: Holdout[];
}

interface EvaluationReport {
  report_version: string;
  generated_at: string;
  kpi_id: string;
  evaluated_series: number;
  series: HistoryReport[];
}

function Scorecard({ series }: { series: HistoryReport }) {
  const maxError = Math.max(1, ...series.folds.flatMap(fold => [fold.trend_error_pp, fold.persistence_error_pp]));
  return (
    <div className="space-y-4 rounded-lg border border-slate-200 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">{series.district_name} · LGD {series.lgd_code}</h3>
        <span className="text-xs text-slate-600">{series.source_id} · {series.dataset_version}</span>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <p className="text-xs text-slate-600">Reported quarters used</p>
          <p className="mt-1 text-xl font-semibold tabular-nums">{series.data_points}</p>
        </div>
        <div>
          <p className="text-xs text-slate-600">Trend mean absolute error</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-indigo-700">{series.trend_mae_pp?.toFixed(2)} pp</p>
        </div>
        <div>
          <p className="text-xs text-slate-600">Last reading mean absolute error</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-teal-700">{series.persistence_mae_pp?.toFixed(2)} pp</p>
        </div>
      </div>
      <div className="overflow-x-auto" role="region" tabIndex={0} aria-label="Forecast validation periods">
        <table className="w-full min-w-[650px] text-left text-sm tabular-nums">
          <caption className="pb-2 text-left text-xs text-slate-600">
            Absolute errors in percentage points (pp). Shorter bars indicate smaller errors.
          </caption>
          <thead className="text-xs text-slate-600">
            <tr>
              <th className="py-2">Training window</th>
              <th>Holdout</th><th>Observed</th><th>Trend</th><th>Last reading</th>
              <th>Trend error</th><th>Last reading error</th>
            </tr>
          </thead>
          <tbody>
            {series.folds.map(row => (
              <tr key={row.holdout} className="border-t">
                <td className="py-3">{row.train_start} – {row.train_end}</td>
                <td>{row.holdout}<span className="block text-xs text-slate-500">{row.steps}Q ahead</span></td>
                <td className="font-semibold">{row.actual}%</td>
                <td>{row.trend}%</td>
                <td>{row.persistence}%</td>
                <td className="pr-5">{row.trend_error_pp.toFixed(2)}
                  <div aria-hidden="true" className="h-1.5 rounded bg-slate-100">
                    <div className="h-full rounded bg-indigo-600" style={{ width: `${100 * row.trend_error_pp / maxError}%` }} />
                  </div>
                </td>
                <td>{row.persistence_error_pp.toFixed(2)}
                  <div aria-hidden="true" className="h-1.5 rounded bg-slate-100">
                    <div className="h-full rounded bg-teal-600" style={{ width: `${100 * row.persistence_error_pp / maxError}%` }} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-slate-600">
        {series.folds.length === 1 && "A single held-out quarter provides limited evidence of future reliability. "}
        {series.model_version} · {series.feature_version}
      </p>
      <details className="text-xs text-slate-600">
        <summary className="cursor-pointer font-medium">Evaluation inputs</summary>
        <p className="mt-1 break-all">Input digest {series.input_digest}</p>
        {series.excluded.map(entry => <p key={entry.period}>{entry.period} · {entry.reason.toLowerCase()}</p>)}
      </details>
    </div>
  );
}

export function ModelEvaluation() {
  const [scheme, setScheme] = useState("MGNREGA");
  const schemes = useQuery({ queryKey: ["schemes"], queryFn: () => api.getSchemes() });
  const report = useQuery({
    queryKey: ["forecast-evaluation", scheme],
    queryFn: () => apiGet<EvaluationReport>(`/model-evaluation?scheme_id=${encodeURIComponent(scheme)}`),
    retry: false,
  });
  const data = report.data;
  const blocked = data?.series.filter(row => row.status !== "OK") ?? [];
  return (
    <section aria-label="Forecast validation" className="min-w-0 space-y-4 rounded-xl border bg-white p-4 text-slate-900 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Forecast validation</h2>
          <p className="text-sm text-slate-600">Synthetic quarterly coverage · Awaiting analyst review</p>
        </div>
        <label className="grid gap-1 text-xs font-medium">Evaluation scheme
          <select className="rounded-md border bg-white p-2 text-sm" value={scheme} onChange={event => setScheme(event.target.value)}>
            {(schemes.data?.map(item => item.scheme_id) ?? [scheme]).map(id => <option key={id}>{id}</option>)}
          </select>
        </label>
      </div>
      <p className="text-sm text-slate-600">Starting with three valid readings, each test compares a linear trend with repeating the latest known value. Both use only earlier quarters in the same district, source and dataset version.</p>
      {report.isLoading && <p role="status">Checking quarterly history…</p>}
      {report.isError && <p role="alert">Evaluation unavailable. <button type="button" className="underline" onClick={() => void report.refetch()}>Retry</button></p>}
      {data && (
        <>
          <p role="status" className="rounded-lg bg-slate-50 p-3 text-sm">
            {data.evaluated_series} of {data.series.length} district series evaluated · {data.kpi_id}
          </p>
          {data.series.filter(row => row.status === "OK").map(row => (
            <Scorecard key={JSON.stringify([row.lgd_code, row.source_id, row.dataset_version])} series={row} />
          ))}
          {blocked.length > 0 && (
            <details>
              <summary className="cursor-pointer text-sm font-medium text-indigo-700">Unevaluated series ({blocked.length})</summary>
              <ul className="mt-2 space-y-2 text-xs leading-5">
                {blocked.map(row => (
                  <li key={JSON.stringify([row.lgd_code, row.source_id, row.dataset_version])}>
                    <strong>{row.district_name} · {row.dataset_version}</strong> · {row.message}
                    {row.excluded.map(reading => <span className="block" key={reading.period}>{reading.period} · {reading.reason.toLowerCase()}</span>)}
                  </li>
                ))}
              </ul>
            </details>
          )}
          <p className="text-xs text-slate-600">Generated {new Date(data.generated_at).toLocaleString()} · {data.report_version}</p>
        </>
      )}
    </section>
  );
}
