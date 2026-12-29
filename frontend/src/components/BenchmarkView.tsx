import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import type { BenchmarkDistrictScore } from "../lib/types";

const TIER_COLORS: Record<string, string> = {
  ABOVE_BOTH: "#23845D",
  ABOVE_LOCAL_BELOW_NATIONAL: "#367FC4",
  BELOW_LOCAL_ABOVE_NATIONAL: "#D7A52D",
  BELOW_BOTH: "#C83D4D",
  INSUFFICIENT_DATA: "#94A3B8",
};

export function BenchmarkView() {
  const { token, scope } = useAuth();
  const [targetOverride, setTargetOverride] = useState<string>("");
  const [weightInputs, setWeightInputs] = useState<Record<string, number>>({});
  const [selectedDistrict, setSelectedDistrict] = useState<BenchmarkDistrictScore | null>(null);

  const parsedTarget =
    targetOverride.trim() !== "" && !Number.isNaN(Number(targetOverride))
      ? Math.min(100, Math.max(0, Number(targetOverride)))
      : undefined;

  const { data, isLoading, error } = useQuery({
    queryKey: ["benchmarks", scope, parsedTarget, weightInputs],
    queryFn: () => api.getBenchmarks(token!, parsedTarget, weightInputs),
    enabled: Boolean(token),
  });

  if (isLoading) return <div className="p-6 text-sm text-slate-500">Computing weighted benchmarks...</div>;
  if (error) return <div className="p-6 text-sm text-[#C83D4D]">Error: {(error as Error).message}</div>;
  if (!data) return null;

  const chartData = data.districts.map((d) => ({
    name: `${d.geography_name} (${d.lgd_code})`,
    score: d.composite_score ?? 0,
    hasScore: d.composite_score !== null,
    localBenchmark: d.local_benchmark,
    tier: d.benchmark_tier,
    completeness: d.data_completeness_status,
    avail: `${d.available_kpi_count}/${d.total_kpi_count}`,
    raw: d,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-lg border border-slate-200 bg-white p-5">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-[#14243A]">{data.matrix_name}</h2>
            <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">
              SYNTHETIC DEMO
            </span>
            <span className="rounded bg-sky-100 px-2 py-0.5 text-xs font-medium text-sky-900">
              TRANSFORMED
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Weighted percentage benchmark across compatible flagship KPIs. Districts with fewer KPIs
            re-normalize weights across available slots (min coverage {data.min_weight_coverage_pct}%),
            never coercing missing metrics to zero.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label className="text-xs font-medium text-slate-600">
            National Target Override (%)
            <input
              type="number"
              min={0}
              max={100}
              placeholder={data.national_benchmark?.toString() ?? "Auto"}
              value={targetOverride}
              onChange={(e) => setTargetOverride(e.target.value)}
              className="mt-1 block w-36 rounded border border-slate-300 px-2.5 py-1.5 text-sm text-[#14243A]"
            />
          </label>
        </div>
      </div>

      {/* Interactive Weighted Slot Weights Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {data.slots.map((slot) => {
          const currentPct = Math.round((weightInputs[slot.slot_id] ?? slot.weight) * 100);
          return (
            <div key={slot.slot_id} className="rounded-lg border border-slate-200 bg-white p-3.5">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>{slot.primary_kpi_id}</span>
                <span className="font-semibold text-[#14243A]">
                  Norm. {(slot.weight * 100).toFixed(0)}%
                </span>
              </div>
              <div className="mt-1 text-sm font-medium text-[#14243A]">{slot.slot_label}</div>
              <label className="mt-2 flex items-center justify-between gap-2 text-xs text-slate-500">
                <span>Metric Weightage</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={currentPct}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (!Number.isNaN(val) && val > 0) {
                      setWeightInputs((prev) => ({ ...prev, [slot.slot_id]: val / 100 }));
                    }
                  }}
                  className="w-16 rounded border border-slate-300 px-2 py-0.5 text-right text-xs font-semibold text-[#14243A]"
                />
              </label>
            </div>
          );
        })}
      </div>

      {/* State-Level Benchmark Rollup */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {data.states.map((st) => (
          <div key={st.state_code} className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#14243A]">
                {st.state_name} (State {st.state_code})
              </span>
              <span
                className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                  st.status === "ABOVE_NATIONAL"
                    ? "bg-emerald-50 text-[#23845D]"
                    : st.status === "BELOW_NATIONAL"
                      ? "bg-rose-50 text-[#C83D4D]"
                      : "bg-slate-100 text-slate-500"
                }`}
              >
                {st.status}
              </span>
            </div>
            <div className="mt-2 flex items-baseline justify-between text-xs text-slate-600">
              <span>
                Local Line:{" "}
                <strong className="text-[#14243A]">
                  {st.local_benchmark !== null ? `${st.local_benchmark}%` : "N/A"}
                </strong>
              </span>
              <span>
                vs National:{" "}
                <strong
                  className={
                    (st.gap_vs_national ?? 0) >= 0 ? "text-[#23845D]" : "text-[#C83D4D]"
                  }
                >
                  {st.gap_vs_national !== null
                    ? `${st.gap_vs_national >= 0 ? "+" : ""}${st.gap_vs_national}%`
                    : "—"}
                </strong>
              </span>
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              {st.scored_district_count}/{st.total_district_count} districts scored •{" "}
              {st.below_national_count} below national par
            </div>
          </div>
        ))}
      </div>

      {/* Graphical Local vs National Benchmark Chart */}
      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-[#14243A]">
              District Benchmark Position vs. Local &amp; National Lines
            </h3>
            <p className="text-xs text-slate-500">
              National Benchmark:{" "}
              <strong className="text-[#14243A]">
                {data.national_benchmark !== null ? `${data.national_benchmark}%` : "N/A"}
              </strong>{" "}
              | Click any row below to inspect weighted KPI breakdown and peer matches.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 text-xs">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#23845D]" /> Above Both
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#367FC4]" /> Above Local Only
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#C83D4D]" /> Below Both
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-slate-400" /> Insufficient Data
            </span>
          </div>
        </div>

        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 16, right: 24, left: 0, bottom: 16 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#334155" }} />
              <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12, fill: "#334155" }} />
              <Tooltip
                formatter={(val: unknown, name: unknown) => {
                  if (name === "score") return [`${val}%`, "Composite Score"];
                  if (name === "localBenchmark") return [`${val}%`, "Local State Benchmark"];
                  return [String(val), String(name)];
                }}
              />
              <Legend />
              {data.national_benchmark !== null && (
                <ReferenceLine
                  y={data.national_benchmark}
                  stroke="#14243A"
                  strokeWidth={2}
                  strokeDasharray="6 4"
                  label={{
                    value: `National Par (${data.national_benchmark}%)`,
                    position: "insideTopRight",
                    fill: "#14243A",
                    fontSize: 12,
                  }}
                />
              )}
              <Bar dataKey="score" name="District Composite (%)" barSize={40}>
                {chartData.map((entry) => (
                  <Cell
                    key={entry.name}
                    fill={TIER_COLORS[entry.tier] ?? "#64748B"}
                    fillOpacity={entry.hasScore ? 0.9 : 0.25}
                  />
                ))}
              </Bar>
              <Line
                type="monotone"
                dataKey="localBenchmark"
                name="Local (State) Benchmark"
                stroke="#E89B36"
                strokeWidth={2.5}
                dot={{ r: 5, fill: "#E89B36" }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Detailed Table + Peer Matching */}
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
            <tr>
              <th className="px-4 py-3">District (LGD)</th>
              <th className="px-4 py-3">Composite %</th>
              <th className="px-4 py-3">Local Line</th>
              <th className="px-4 py-3">National Gap</th>
              <th className="px-4 py-3">KPI Coverage</th>
              <th className="px-4 py-3">Tier / Flags</th>
              <th className="px-4 py-3">Matched Benchmark Peers</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {data.districts.map((d) => (
              <tr
                key={d.lgd_code}
                onClick={() => setSelectedDistrict(d)}
                className="cursor-pointer hover:bg-slate-50"
              >
                <td className="px-4 py-3 font-medium text-[#14243A]">
                  {d.geography_name}
                  <div className="text-xs text-slate-500">
                    {d.lgd_code} • State {d.state_code}
                  </div>
                </td>
                <td className="px-4 py-3 font-semibold text-[#14243A]">
                  {d.composite_score !== null ? `${d.composite_score}%` : "UNAVAILABLE"}
                </td>
                <td className="px-4 py-3 text-slate-600">
                  {d.local_benchmark !== null ? `${d.local_benchmark}%` : "—"}
                  {d.gap_vs_local !== null && (
                    <span
                      className={`ml-1.5 text-xs font-medium ${
                        d.gap_vs_local >= 0 ? "text-[#23845D]" : "text-[#C83D4D]"
                      }`}
                    >
                      ({d.gap_vs_local >= 0 ? "+" : ""}
                      {d.gap_vs_local}%)
                    </span>
                  )}
                </td>
                <td className="px-4 py-3">
                  {d.gap_vs_national !== null ? (
                    <span
                      className={`font-medium ${
                        d.gap_vs_national >= 0 ? "text-[#23845D]" : "text-[#C83D4D]"
                      }`}
                    >
                      {d.gap_vs_national >= 0 ? "+" : ""}
                      {d.gap_vs_national}%
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400">Excluded (&lt;50% weight)</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <span className="font-medium">
                    {d.available_kpi_count}/{d.total_kpi_count}
                  </span>{" "}
                  <span className="text-xs text-slate-500">({d.weight_coverage_pct}% wt)</span>
                  <div className="mt-0.5 text-xs">
                    {d.data_completeness_status === "COMPLETE" && (
                      <span className="inline-flex items-center gap-1 text-[#23845D]">
                        <CheckCircle2 className="h-3 w-3" /> Complete
                      </span>
                    )}
                    {d.data_completeness_status === "PARTIAL_DATA" && (
                      <span className="inline-flex items-center gap-1 text-[#D7A52D]">
                        <Info className="h-3 w-3" /> Partial (re-weighted)
                      </span>
                    )}
                    {d.data_completeness_status === "INSUFFICIENT_DATA" && (
                      <span className="inline-flex items-center gap-1 text-[#C83D4D]">
                        <AlertTriangle className="h-3 w-3" /> Insufficient Data
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <span
                    className="inline-block rounded px-2 py-0.5 text-xs font-medium text-white"
                    style={{ backgroundColor: TIER_COLORS[d.benchmark_tier] ?? "#64748B" }}
                  >
                    {d.benchmark_tier}
                  </span>
                  {d.anomaly_flags.length > 0 && (
                    <div className="mt-1 text-xs font-medium text-[#C83D4D]">
                      {d.anomaly_flags.length} anomaly flag(s)
                    </div>
                  )}
                </td>
                <td className="px-4 py-3 text-xs text-slate-600">
                  {d.peer_matches.length === 0 ? (
                    <span className="text-slate-400">At benchmark / N/A</span>
                  ) : (
                    <ul className="space-y-1">
                      {d.peer_matches.map((p) => (
                        <li key={p.peer_lgd_code}>
                          <strong className="text-[#14243A]">{p.peer_name}</strong> ({p.peer_score}%, +
                          {p.score_delta}%) {p.is_local_peer ? "• Local Peer" : "• National Peer"}
                        </li>
                      ))}
                    </ul>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Selected District Contribution Drawer */}
      {selectedDistrict && (
        <div className="rounded-lg border border-slate-300 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h4 className="text-base font-semibold text-[#14243A]">
              Weighted KPI Breakdown — {selectedDistrict.geography_name} ({selectedDistrict.lgd_code})
            </h4>
            <button
              type="button"
              onClick={() => setSelectedDistrict(null)}
              className="rounded border border-slate-300 px-2.5 py-1 text-xs hover:bg-slate-100"
            >
              Close
            </button>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            {selectedDistrict.contributions.map((c) => (
              <div key={c.slot_id} className="rounded border border-slate-200 p-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-[#14243A]">{c.slot_label}</span>
                  <span className="text-xs font-semibold text-slate-500">
                    Wt {(c.weight * 100).toFixed(0)}%
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between">
                  <span className="text-xs text-slate-500">{c.kpi_id}</span>
                  <span className="font-semibold text-[#14243A]">
                    {c.percentage_score !== null ? `${c.percentage_score}%` : c.status}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">{c.note}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

