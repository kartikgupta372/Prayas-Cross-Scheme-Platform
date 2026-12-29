import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, ShieldAlert } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";

export function CompatibilityView() {
  const { token, scope } = useAuth();
  const [kpiA, setKpiA] = useState("MGNREGA-HH-WORK");
  const [kpiB, setKpiB] = useState("PMAYG-HH-COMPLETED");

  const schemesQuery = useQuery({
    queryKey: ["schemes", scope],
    queryFn: () => api.getSchemes(token!),
    enabled: Boolean(token),
  });

  const allKpis = (schemesQuery.data ?? []).flatMap((s) => s.kpis);

  useEffect(() => {
    if (allKpis.length >= 2 && !allKpis.some((k) => k.kpi_id === kpiA)) {
      setKpiA(allKpis[0].kpi_id);
      setKpiB(allKpis[1].kpi_id);
    }
  }, [allKpis, kpiA]);

  const compatQuery = useQuery({
    queryKey: ["compatibility", kpiA, kpiB],
    queryFn: () => api.getCompatibility(token!, kpiA, kpiB),
    enabled: Boolean(token && kpiA && kpiB),
  });

  const res = compatQuery.data;

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-semibold text-[#14243A]">
          Deterministic KPI Compatibility Gate Inspector
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Compares unit, beneficiary unit, denominator definition, LGD geography level, and
          periodicity before permitting direct subtraction or ratio analysis.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="text-xs font-medium text-slate-600">
            KPI A
            <select
              value={kpiA}
              onChange={(e) => setKpiA(e.target.value)}
              className="mt-1 block w-full rounded border border-slate-300 px-3 py-2 text-sm text-[#14243A]"
            >
              {allKpis.map((k) => (
                <option key={k.kpi_id} value={k.kpi_id}>
                  {k.scheme_id} — {k.kpi_name} ({k.beneficiary_unit}, {k.geography_level})
                </option>
              ))}
            </select>
          </label>

          <label className="text-xs font-medium text-slate-600">
            KPI B
            <select
              value={kpiB}
              onChange={(e) => setKpiB(e.target.value)}
              className="mt-1 block w-full rounded border border-slate-300 px-3 py-2 text-sm text-[#14243A]"
            >
              {allKpis.map((k) => (
                <option key={k.kpi_id} value={k.kpi_id}>
                  {k.scheme_id} — {k.kpi_name} ({k.beneficiary_unit}, {k.geography_level})
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {res && (
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <div className="text-xs uppercase text-slate-500">Gate Verdict</div>
              <div className="mt-1 flex items-center gap-2 text-xl font-bold text-[#14243A]">
                {res.compatibility_class}
                <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                  Score {res.similarity_score}
                </span>
              </div>
            </div>
            <div
              className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-semibold ${
                res.allow_direct_comparison
                  ? "bg-emerald-50 text-[#23845D]"
                  : "bg-rose-50 text-[#C83D4D]"
              }`}
            >
              {res.allow_direct_comparison ? (
                <>
                  <CheckCircle2 className="h-4 w-4" /> Direct Comparison Permitted
                </>
              ) : (
                <>
                  <ShieldAlert className="h-4 w-4" /> Direct Comparison Blocked
                </>
              )}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {res.checks.map((chk) => (
              <div key={chk.dimension} className="rounded border border-slate-200 p-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-[#14243A]">{chk.dimension}</span>
                  <span
                    className={`text-xs font-semibold ${
                      chk.passed ? "text-[#23845D]" : "text-[#C83D4D]"
                    }`}
                  >
                    {chk.passed ? "PASS" : "FAIL"}
                  </span>
                </div>
                <div className="mt-1 text-xs text-slate-600">{chk.detail}</div>
              </div>
            ))}
          </div>

          {res.limitations.length > 0 && (
            <div className="mt-4 rounded border border-rose-200 bg-rose-50 p-3 text-xs text-[#C83D4D]">
              <strong>Analytical Limitations:</strong>
              <ul className="mt-1 list-disc pl-5">
                {res.limitations.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

