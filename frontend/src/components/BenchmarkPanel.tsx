import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, apiGet } from "../lib/api";

interface Slot {
  scheme_id: string;
  coverage_pct: number | null;
  reported_pct: number | null;
  actual?: number;
  eligible?: number;
  gap: number | null;
  unit: string;
  issue: string | null;
  dataset_version?: string;
}

interface District {
  lgd_code: string;
  name: string;
  state_code: string;
  rank: number | null;
  score: number | null;
  local_pct: number | null;
  available_count: number;
  weight_coverage: number;
  tier: string;
  missing: string[];
  slots: Slot[];
  peer: { name: string; differences: { scheme_id: string; gap_pp: number }[] } | null;
}

interface Report {
  period: string;
  districts: District[];
  national_pct: number | null;
  weights: Record<string, number>;
  method_version: string;
}

const schemes = ["MGNREGA", "PMAY-G", "JJM", "PM-KISAN"];
const defaults = [35, 30, 20, 15];
const pct = (value: number | null) => value === null ? "—" : `${value.toFixed(2)}%`;

function Evidence({ district }: { district: District }) {
  return (
    <details className="min-w-44">
      <summary className="cursor-pointer font-medium text-indigo-700">View inputs</summary>
      <ul className="mt-2 space-y-2 text-xs leading-5">
        {district.slots.map(slot => (
          <li key={slot.scheme_id}>
            <strong>{slot.scheme_id}</strong> · {pct(slot.reported_pct)}
            <div>{slot.issue ?? `${slot.actual?.toLocaleString()} of ${slot.eligible?.toLocaleString()} · ${slot.gap?.toLocaleString()} uncovered ${slot.unit === "household" ? "households" : "farmer families"}`}</div>
            {slot.dataset_version && <div className="text-slate-500">Dataset {slot.dataset_version}</div>}
          </li>
        ))}
      </ul>
      {district.peer && (
        <p className="mt-2 border-t pt-2 text-xs leading-5">
          {district.peer.name} minus {district.name} on shared measures (pp)
          {district.peer.differences.map(item => (
            <span key={item.scheme_id} className="block">{item.scheme_id} {item.gap_pp > 0 ? "+" : ""}{item.gap_pp.toFixed(2)}</span>
          ))}
        </p>
      )}
    </details>
  );
}

export function BenchmarkPanel({ stateCode }: { stateCode?: string }) {
  const [minimum, setMinimum] = useState(50);
  const [priorities, setPriorities] = useState(defaults);
  const [ascending, setAscending] = useState(false);
  const [selection, setSelection] = useState("");
  const states = useQuery({
    queryKey: ["benchmark-states"],
    queryFn: () => api.getGeographies("STATE"),
    enabled: !stateCode,
  });
  const scope = stateCode || selection;
  const query = useQuery({
    queryKey: ["district-benchmarks", scope, minimum, priorities],
    queryFn: () => {
      const params = new URLSearchParams({
        min_weight_coverage: String(minimum / 100),
        weights: priorities.join(","),
      });
      if (scope) params.set("state_code", scope);
      return apiGet<Report>(`/benchmarks?${params}`);
    },
  });
  const report = query.data;
  const rows = report?.districts ?? [];
  const ranked = rows.filter(row => row.score !== null);
  const ordered = ascending ? [...ranked].reverse().concat(rows.filter(row => row.score === null)) : rows;

  return (
    <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 text-slate-900 sm:p-6" aria-label="District benchmarks">
      <h2 className="text-lg font-semibold">District scorecard</h2>
      <p className="mt-1 text-sm text-slate-600">Each scheme contributes its reported coverage rate. Weights are redistributed across valid readings. Counts stay separate by scheme.</p>
      <div className="my-4 flex flex-wrap items-end gap-3">
        {!stateCode && (
          <label className="grid gap-1 text-xs font-medium">
            State
            <select className="rounded-md border bg-white p-2 text-sm" value={selection} onChange={event => setSelection(event.target.value)}>
              <option value="">All visible states</option>
              {states.data?.map(state => <option key={state.lgd_code} value={state.state_code ?? ""}>{state.name}</option>)}
            </select>
          </label>
        )}
        {schemes.map((scheme, i) => (
          <label key={scheme} className="grid gap-1 text-xs font-medium">
            {scheme} weight
            <select className="rounded-md border bg-white p-2 text-sm" value={priorities[i]}
              onChange={event => setPriorities(priorities.map((value, j) => i === j ? Number(event.target.value) : value))}>
              {Array.from({ length: 20 }, (_, index) => (index + 1) * 5).map(value => <option key={value}>{value}</option>)}
            </select>
          </label>
        ))}
        <label className="grid gap-1 text-xs font-medium">
          Minimum weight covered
          <select className="rounded-md border bg-white p-2 text-sm" value={minimum}
            onChange={event => setMinimum(Number(event.target.value))}>
            {[25, 50, 60, 75, 90, 100].map(value => <option key={value} value={value}>{value}%</option>)}
          </select>
        </label>
        <button type="button" className="rounded-md border px-3 py-2 text-sm text-indigo-700"
          onClick={() => { setSelection(""); setPriorities(defaults); setMinimum(50); setAscending(false); }}>Reset</button>
      </div>
      {query.isLoading && <p role="status">Calculating scores…</p>}
      {query.isError && <p role="alert">District scores unavailable. <button type="button" className="underline" onClick={() => void query.refetch()}>Retry</button></p>}
      {report && (
        <>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg bg-slate-50 px-3 py-2 text-xs" aria-live="polite">
            <strong>{ranked.length} of {rows.length} scored</strong>
            <span className="flex items-center gap-2"><i className="h-3 w-1 bg-teal-700" />State mean within access scope</span>
            {report.national_pct !== null && <span className="flex items-center gap-2"><i className="h-3 border-l-2 border-dashed border-slate-900" />National sample mean {pct(report.national_pct)}</span>}
            <span>Synthetic · {report.period}</span>
          </div>
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Scrollable district results">
            <table className="w-full min-w-[790px] text-left text-sm tabular-nums">
              <caption className="sr-only">Weighted district coverage, available weight, local and national comparisons and peer evidence</caption>
              <thead className="text-xs text-slate-600">
                <tr>
                  <th className="py-3 pr-4">District</th>
                  <th className="w-1/4 pr-4" aria-sort={ascending ? "ascending" : "descending"}>
                    <button type="button" className="underline underline-offset-4" onClick={() => setAscending(!ascending)}>Weighted score {ascending ? "↑" : "↓"}</button>
                  </th>
                  <th>State mean</th><th>Weight covered</th><th>Peer at target</th><th>Evidence</th>
                </tr>
              </thead>
              <tbody>
                {ordered.map(row => (
                  <tr key={row.lgd_code} className="border-t align-top">
                    <th scope="row" className="py-3 pr-3 font-medium">{row.name} · {row.state_code}
                      <span className="block text-xs font-normal text-slate-500">{row.tier.toLowerCase().replaceAll("_", " ")}</span>
                    </th>
                    <td className="py-3 pr-5">
                      {row.score === null ? "Insufficient data" : (
                        <>
                          <span className="font-semibold text-indigo-800">{pct(row.score)}</span>
                          <div className="relative mt-1.5 h-2 rounded bg-slate-100" aria-hidden="true">
                            <div className="h-full rounded bg-indigo-500" style={{ width: `${row.score}%` }} />
                            {row.local_pct !== null && <i className="absolute -top-1 h-4 w-0.5 bg-teal-700" style={{ left: `${row.local_pct}%` }} />}
                            {report.national_pct !== null && <i className="absolute -top-1 h-4 border-l-2 border-dashed border-slate-950" style={{ left: `${report.national_pct}%` }} />}
                          </div>
                        </>
                      )}
                    </td>
                    <td className="py-3 pr-3 text-teal-800">{pct(row.local_pct)}</td>
                    <td className="py-3 pr-3">
                      {(row.weight_coverage * 100).toFixed(1)}% · {row.available_count}/4
                      {row.missing.length > 0 && <span className="block max-w-40 text-xs text-amber-800">Excluded: {row.missing.join(", ")}</span>}
                    </td>
                    <td className="py-3 pr-3">{row.peer?.name ?? "—"}</td>
                    <td className="py-3"><Evidence district={row} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!rows.length && <p role="status">No districts in this selection.</p>}
          <p className="mt-3 text-xs leading-5 text-slate-600">Reference lines average eligible district scores. Peer selection uses the closest qualifying same-state score with all shared inputs. {report.method_version}</p>
        </>
      )}
    </section>
  );
}
