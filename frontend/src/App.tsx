import { useState } from "react";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { api } from "./lib/api";
import { GovernanceView } from "./components/GovernanceView";
import { SaturationView } from "./components/SaturationView";

const queryClient = new QueryClient();

type TabId = "saturation" | "relationships" | "forecast" | "schemes" | "governance";

const EDGE_COLOR_BADGE: Record<string, string> = {
  RED: "bg-red-100 text-red-800 border-red-300",
  BLUE: "bg-blue-100 text-blue-800 border-blue-300",
  YELLOW: "bg-yellow-100 text-yellow-800 border-yellow-300",
  NONE: "bg-slate-100 text-slate-600 border-slate-300",
};

function RelationshipsTab() {
  const { data, isLoading } = useQuery({
    queryKey: ["relationships"],
    queryFn: () => api.getRelationships(),
  });
  const [kpiA, setKpiA] = useState("HH_COVERAGE_PCT");
  const [kpiB, setKpiB] = useState("TAP_CONNECTION_PCT");
  const compat = useQuery({
    queryKey: ["compare", kpiA, kpiB],
    queryFn: () => api.compareKPIs(kpiA, kpiB),
  });

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <h3 className="mb-3 text-sm font-semibold text-slate-800">
          Deterministic KPI Comparability Gate
        </h3>
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={kpiA}
            onChange={(e) => setKpiA(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
          >
            <option value="HH_COVERAGE_PCT">HH_COVERAGE_PCT (% / household)</option>
            <option value="TAP_CONNECTION_PCT">TAP_CONNECTION_PCT (% / household)</option>
            <option value="FARMER_COVERAGE_PCT">FARMER_COVERAGE_PCT (% / farmer_family)</option>
            <option value="DBT_DISBURSED_INR">DBT_DISBURSED_INR (inr_lakh / farmer_family)</option>
          </select>
          <span className="text-xs font-medium text-slate-500">vs</span>
          <select
            value={kpiB}
            onChange={(e) => setKpiB(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
          >
            <option value="TAP_CONNECTION_PCT">TAP_CONNECTION_PCT (% / household)</option>
            <option value="HH_COVERAGE_PCT">HH_COVERAGE_PCT (% / household)</option>
            <option value="FARMER_COVERAGE_PCT">FARMER_COVERAGE_PCT (% / farmer_family)</option>
            <option value="DBT_DISBURSED_INR">DBT_DISBURSED_INR (inr_lakh / farmer_family)</option>
          </select>
          {compat.data && (
            <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-800">
              {compat.data.compatibility_class}
            </span>
          )}
        </div>
        {compat.data && (
          <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-slate-600">
            {compat.data.reasons.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <h3 className="mb-3 text-sm font-semibold text-slate-800">
          Scheme Relationship Matrix (4-State PRD Edge Classification)
        </h3>
        {isLoading ? (
          <p className="text-xs text-slate-500">Loading relationships...</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Scheme Pair</th>
                  <th className="py-2 pr-3">Score</th>
                  <th className="py-2 pr-3">Edge State</th>
                  <th className="py-2">Evidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.edges ?? []).map((e) => (
                  <tr key={`${e.scheme_a_id}-${e.scheme_b_id}`}>
                    <td className="py-2 pr-3 font-medium text-slate-800">
                      {e.scheme_a_id} &harr; {e.scheme_b_id}
                    </td>
                    <td className="py-2 pr-3">{e.similarity_score}</td>
                    <td className="py-2 pr-3">
                      <span className={`rounded border px-2 py-0.5 font-medium ${EDGE_COLOR_BADGE[e.edge_color]}`}>
                        {e.edge_color} ({e.similarity_class})
                      </span>
                    </td>
                    <td className="py-2 text-slate-600">{e.evidence.join(" ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function ForecastTab() {
  const { data, isLoading } = useQuery({
    queryKey: ["forecast"],
    queryFn: () => api.getPredictions("MGNREGA", "HH_COVERAGE_PCT", "0812", 2),
  });

  if (isLoading) return <p className="text-sm text-slate-500">Loading forecast...</p>;
  if (!data) return null;

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-800">
          Time-Aware Baseline Forecast — {data.scheme_id} / {data.kpi_id} (Jaipur — 0812)
        </h3>
        <span className="rounded bg-slate-100 px-2.5 py-1 text-xs font-mono text-slate-700">
          {data.model_version}
        </span>
      </div>
      {data.metrics && (
        <div className="flex flex-wrap gap-6 rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
          <span>Holdout Period: <strong>{data.metrics.holdout_period}</strong></span>
          <span>Actual: <strong>{data.metrics.holdout_actual}%</strong></span>
          <span>Predicted: <strong>{data.metrics.holdout_predicted}%</strong></span>
          <span>MAE: <strong>{data.metrics.mae}</strong></span>
          <span>RMSE: <strong>{data.metrics.rmse}</strong></span>
        </div>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        {data.forecast.map((f) => (
          <div key={f.label} className="rounded-lg border border-indigo-100 bg-indigo-50/40 p-4">
            <div className="text-xs font-medium text-indigo-700">Horizon {f.label}</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">{f.predicted_value}%</div>
            <div className="mt-1 text-xs text-slate-600">
              95% Uncertainty Range: {f.lower_95}% – {f.upper_95}%
            </div>
          </div>
        ))}
      </div>
      <ul className="list-disc pl-5 text-xs text-slate-500">
        {data.limitations.map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ul>
    </div>
  );
}

function SchemesTab() {
  const { data, isLoading } = useQuery({
    queryKey: ["schemes"],
    queryFn: () => api.getSchemes(),
  });
  if (isLoading) return <p className="text-sm text-slate-500">Loading schemes...</p>;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <h3 className="mb-3 text-sm font-semibold text-slate-800">
        Registered Schemes &amp; Configurable Saturation Thresholds
      </h3>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 text-slate-500">
            <tr>
              <th className="py-2 pr-3">ID</th>
              <th className="py-2 pr-3">Scheme Name</th>
              <th className="py-2 pr-3">Sector</th>
              <th className="py-2 pr-3">Beneficiary Unit</th>
              <th className="py-2">Saturation Threshold</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(data ?? []).map((s) => (
              <tr key={s.scheme_id}>
                <td className="py-2 pr-3 font-mono font-medium text-indigo-700">{s.scheme_id}</td>
                <td className="py-2 pr-3 text-slate-800">{s.scheme_name}</td>
                <td className="py-2 pr-3 text-slate-600">{s.sector}</td>
                <td className="py-2 pr-3 text-slate-600">{s.beneficiary_unit}</td>
                <td className="py-2 font-semibold text-emerald-700">{s.saturation_threshold_pct}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function DashboardShell() {
  const [tab, setTab] = useState<TabId>("saturation");
  const tabs: { id: TabId; label: string }[] = [
    { id: "saturation", label: "Saturation & Risk (1a/1b/1c)" },
    { id: "relationships", label: "Comparability & Relationships" },
    { id: "forecast", label: "Baseline Forecast" },
    { id: "schemes", label: "Schemes Registry" },
    { id: "governance", label: "Governance & Ingestion" },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              PRAYAS Scheme Intelligence
            </h1>
            <p className="text-xs text-slate-500">
              Cross-Scheme Analytical Layer — Phase 1–4 Implementation
            </p>
          </div>
          <nav className="flex flex-wrap gap-2">
            {tabs.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  tab === t.id
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {t.label}
              </button>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-6">
        {tab === "saturation" && <SaturationView />}
        {tab === "relationships" && <RelationshipsTab />}
        {tab === "forecast" && <ForecastTab />}
        {tab === "schemes" && <SchemesTab />}
        {tab === "governance" && <GovernanceView />}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <DashboardShell />
    </QueryClientProvider>
  );
}
