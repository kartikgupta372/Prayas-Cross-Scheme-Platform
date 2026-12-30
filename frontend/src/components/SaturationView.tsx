import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../lib/api";
import type { DistrictSaturation } from "../lib/types";

const STATUS_BADGE: Record<DistrictSaturation["saturation_status"], string> = {
  SATURATED: "bg-emerald-100 text-emerald-800 border-emerald-200",
  NEAR_SATURATION: "bg-amber-100 text-amber-800 border-amber-200",
  BELOW_SATURATION: "bg-rose-100 text-rose-800 border-rose-200",
  OVER_REPORTED: "bg-purple-100 text-purple-800 border-purple-200",
  INSUFFICIENT_DATA: "bg-slate-100 text-slate-600 border-slate-200",
};

const RISK_BADGE: Record<DistrictSaturation["risk_level"], string> = {
  CRITICAL: "bg-red-100 text-red-800",
  HIGH: "bg-orange-100 text-orange-800",
  MODERATE: "bg-yellow-100 text-yellow-800",
  LOW: "bg-emerald-100 text-emerald-800",
  UNKNOWN: "bg-slate-100 text-slate-600",
};

export function SaturationView() {
  const [schemeId, setSchemeId] = useState("MGNREGA");
  const [stateCode, setStateCode] = useState<string>("");
  const [thresholdPct, setThresholdPct] = useState<number>(95);

  const { data, isLoading, error } = useQuery({
    queryKey: ["saturation", schemeId, stateCode, thresholdPct],
    queryFn: () =>
      api.getSaturation(schemeId, "2025-Q4", stateCode || undefined, thresholdPct),
  });

  const chartData = (data?.districts ?? [])
    .filter((d) => d.coverage_pct !== null)
    .map((d) => ({
      name: d.district_name,
      coverage: d.coverage_pct,
      gap: d.gap_to_saturation_pct,
    }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Scheme
          </label>
          <select
            value={schemeId}
            onChange={(e) => setSchemeId(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
          >
            <option value="MGNREGA">MGNREGA</option>
            <option value="PMAY-G">PMAY-G</option>
            <option value="JJM">JJM</option>
            <option value="PM-KISAN">PM-KISAN</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">
            State Filter
          </label>
          <select
            value={stateCode}
            onChange={(e) => setStateCode(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
          >
            <option value="">All India (National)</option>
            <option value="RJ">Rajasthan (RJ)</option>
            <option value="MP">Madhya Pradesh (MP)</option>
            <option value="OD">Odisha (OD)</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Saturation Threshold: {thresholdPct}%
          </label>
          <input
            type="range"
            min={50}
            max={100}
            step={1}
            value={thresholdPct}
            onChange={(e) => setThresholdPct(Number(e.target.value))}
            className="w-44 accent-indigo-600"
          />
        </div>

        <span className="ml-auto rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700 border border-amber-200">
          SYNTHETIC DEMO DATA
        </span>
      </div>

      {isLoading && (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading saturation &amp; risk analysis...
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Failed to load saturation report: {(error as Error).message}
        </div>
      )}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Saturated</div>
              <div className="mt-1 text-2xl font-bold text-emerald-700">
                {data.saturated_count}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Near Saturation</div>
              <div className="mt-1 text-2xl font-bold text-amber-600">
                {data.near_saturation_count}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Below Saturation</div>
              <div className="mt-1 text-2xl font-bold text-rose-600">
                {data.below_saturation_count}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">State Benchmark</div>
              <div className="mt-1 text-2xl font-bold text-slate-800">
                {data.state_benchmark_pct !== null ? `${data.state_benchmark_pct}%` : "N/A"}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">National Benchmark</div>
              <div className="mt-1 text-2xl font-bold text-indigo-700">
                {data.national_benchmark_pct !== null ? `${data.national_benchmark_pct}%` : "N/A"}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h3 className="mb-3 text-sm font-semibold text-slate-800">
              District Coverage vs. Saturation Threshold ({data.saturation_threshold_pct}%)
            </h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis domain={[0, 110]} tick={{ fontSize: 12 }} unit="%" />
                  <Tooltip />
                  <ReferenceLine
                    y={data.saturation_threshold_pct}
                    stroke="#059669"
                    strokeDasharray="4 4"
                    label={{ value: `Sat ${data.saturation_threshold_pct}%`, fontSize: 11, fill: "#059669" }}
                  />
                  <Bar dataKey="coverage" name="Coverage %" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <h3 className="mb-3 text-sm font-semibold text-slate-800">
                1b. Risk Districts (Lowest Coverage &amp; Gap from Saturation)
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2 pr-2">District</th>
                      <th className="py-2 pr-2">Coverage</th>
                      <th className="py-2 pr-2">Gap to Sat.</th>
                      <th className="py-2">Risk</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.risk_districts.map((d) => (
                      <tr key={d.lgd_code}>
                        <td className="py-2 pr-2 font-medium text-slate-800">
                          {d.district_name}
                        </td>
                        <td className="py-2 pr-2">{d.coverage_pct}%</td>
                        <td className="py-2 pr-2 text-rose-700 font-medium">
                          {d.gap_to_saturation_pct}%
                        </td>
                        <td className="py-2">
                          <span className={`rounded px-2 py-0.5 font-medium ${RISK_BADGE[d.risk_level]}`}>
                            {d.risk_level}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <h3 className="mb-3 text-sm font-semibold text-slate-800">
                1c. Overperformers Nearing / At Saturation
              </h3>
              {data.overperformers.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No districts currently meet both benchmark and near-saturation criteria.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 text-slate-500">
                      <tr>
                        <th className="py-2 pr-2">District</th>
                        <th className="py-2 pr-2">Coverage</th>
                        <th className="py-2 pr-2">Diff vs Sat.</th>
                        <th className="py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.overperformers.map((d) => (
                        <tr key={d.lgd_code}>
                          <td className="py-2 pr-2 font-medium text-slate-800">
                            {d.district_name}
                          </td>
                          <td className="py-2 pr-2">{d.coverage_pct}%</td>
                          <td className="py-2 pr-2 font-medium text-emerald-700">
                            {d.diff_from_saturation_pct !== null && d.diff_from_saturation_pct >= 0
                              ? `+${d.diff_from_saturation_pct}%`
                              : `${d.diff_from_saturation_pct}%`}
                          </td>
                          <td className="py-2">
                            <span
                              className={`rounded border px-2 py-0.5 font-medium ${STATUS_BADGE[d.saturation_status]}`}
                            >
                              {d.saturation_status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

