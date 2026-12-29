import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";

export function GapAnalysisView() {
  const { token, scope } = useAuth();
  const [schemeFilter, setSchemeFilter] = useState<string>("");

  const { data, isLoading, error } = useQuery({
    queryKey: ["gaps", scope, schemeFilter],
    queryFn: () => api.getGaps(token!, schemeFilter || undefined),
    enabled: Boolean(token),
  });

  if (isLoading) return <div className="p-6 text-sm text-slate-500">Loading gap analysis...</div>;
  if (error) return <div className="p-6 text-sm text-[#C83D4D]">Error: {(error as Error).message}</div>;
  const rows = data ?? [];

  const chartData = rows
    .filter((r) => r.eligible_population !== null && r.actual_beneficiaries !== null)
    .map((r) => ({
      label: `${r.scheme_id} • ${r.geography_name}`,
      eligible: r.eligible_population,
      actual: r.actual_beneficiaries,
    }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 bg-white p-5">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-[#14243A]">
              Beneficiary &amp; Eligibility Gap Analysis
            </h2>
            <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">
              SYNTHETIC DEMO
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Missing denominators return <code>UNAVAILABLE</code> (never coerced to 0). Cases where
            actual exceeds eligible are flagged as <code>ANOMALY_ACTUAL_EXCEEDS_ELIGIBLE</code>.
          </p>
        </div>

        <label className="text-xs font-medium text-slate-600">
          Filter Scheme
          <select
            value={schemeFilter}
            onChange={(e) => setSchemeFilter(e.target.value)}
            className="mt-1 block rounded border border-slate-300 px-2.5 py-1.5 text-sm text-[#14243A]"
          >
            <option value="">All Flagship Schemes</option>
            <option value="MGNREGA">MGNREGA</option>
            <option value="PMAY-G">PMAY-G</option>
            <option value="PM-KISAN">PM-KISAN</option>
            <option value="JJM">Jal Jeevan Mission (JJM)</option>
          </select>
        </label>
      </div>

      <div className="h-72 w-full rounded-lg border border-slate-200 bg-white p-4">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
            <XAxis dataKey="label" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip />
            <Legend />
            <Bar dataKey="eligible" name="Eligible Population" fill="#1B3554" />
            <Bar dataKey="actual" name="Actual Beneficiaries" fill="#367FC4" />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
            <tr>
              <th className="px-4 py-3">Scheme / KPI</th>
              <th className="px-4 py-3">Geography (LGD)</th>
              <th className="px-4 py-3">Unit</th>
              <th className="px-4 py-3">Eligible</th>
              <th className="px-4 py-3">Actual</th>
              <th className="px-4 py-3">Coverage %</th>
              <th className="px-4 py-3">Gap</th>
              <th className="px-4 py-3">Guard Status &amp; Provenance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {rows.map((r) => (
              <tr key={`${r.scheme_id}-${r.kpi_id}-${r.lgd_code}-${r.period}`}>
                <td className="px-4 py-3 font-medium text-[#14243A]">
                  {r.scheme_id}
                  <div className="text-xs text-slate-500">{r.kpi_name}</div>
                </td>
                <td className="px-4 py-3">
                  {r.geography_name}
                  <div className="text-xs text-slate-500">
                    {r.lgd_code} ({r.geography_level}) • {r.period}
                  </div>
                </td>
                <td className="px-4 py-3 text-xs">{r.beneficiary_unit}</td>
                <td className="px-4 py-3">
                  {r.eligible_population !== null ? r.eligible_population.toLocaleString() : "MISSING"}
                </td>
                <td className="px-4 py-3">
                  {r.actual_beneficiaries !== null ? r.actual_beneficiaries.toLocaleString() : "MISSING"}
                </td>
                <td className="px-4 py-3 font-semibold">
                  {r.coverage_rate !== null ? `${r.coverage_rate}%` : "UNAVAILABLE"}
                </td>
                <td className="px-4 py-3">
                  {r.coverage_gap !== null ? r.coverage_gap.toLocaleString() : "UNAVAILABLE"}
                </td>
                <td className="px-4 py-3 text-xs">
                  <span
                    className={`inline-block rounded px-2 py-0.5 font-semibold ${
                      r.status === "VALID"
                        ? "bg-emerald-50 text-[#23845D]"
                        : r.status === "UNAVAILABLE"
                          ? "bg-amber-50 text-amber-800"
                          : "bg-rose-50 text-[#C83D4D]"
                    }`}
                  >
                    {r.status}
                  </span>
                  <div className="mt-1 text-slate-500">{r.dataset_version}</div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

