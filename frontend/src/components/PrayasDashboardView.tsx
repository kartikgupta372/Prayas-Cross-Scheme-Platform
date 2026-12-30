import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Database,
  Download,
  FileSearch,
  Layers3,
  MapPinned,
  Network,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Link } from "@tanstack/react-router";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";

const COLORS = {
  navy: "#14243A",
  blue: "#367FC4",
  green: "#23845D",
  saffron: "#E89B36",
  red: "#C83D4D",
  yellow: "#D7A52D",
  slate: "#94A3B8",
  pale: "#E2E8F0",
};

const numberFormat = new Intl.NumberFormat("en-IN");
const formatNumber = (value: number) => numberFormat.format(Math.round(value));
const formatPercent = (value: number | null | undefined) =>
  value === null || value === undefined ? "—" : value.toFixed(1) + "%";

function StatCard({
  label,
  value,
  detail,
  icon,
  accent,
}: {
  label: string;
  value: string;
  detail: string;
  icon: ReactNode;
  accent: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-slate-500">{label}</p>
          <p className="mt-2 text-[29px] font-semibold leading-none tracking-tight text-[#14243A]">{value}</p>
          <p className="mt-2 text-[12px] leading-5 text-slate-500">{detail}</p>
        </div>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ color: accent, backgroundColor: accent + "14" }}>
          {icon}
        </span>
      </div>
    </div>
  );
}

function SectionHeading({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-[16px] font-semibold tracking-tight text-[#14243A]">{title}</h2>
        {description && <p className="mt-1 text-[12px] leading-5 text-slate-500">{description}</p>}
      </div>
      {action}
    </div>
  );
}

function Panel({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <section className={"rounded-xl border border-slate-200 bg-white p-4 shadow-sm " + className}>{children}</section>;
}

export function PrayasDashboardView() {
  const { token, scope } = useAuth();
  const [stateFilter, setStateFilter] = useState(scope.state_code ?? "ALL");
  const [districtFilter, setDistrictFilter] = useState("ALL");
  const [sectorFilter, setSectorFilter] = useState("ALL");

  useEffect(() => {
    setStateFilter(scope.state_code ?? "ALL");
    setDistrictFilter(scope.lgd_code ?? "ALL");
  }, [scope.state_code, scope.lgd_code]);

  const schemesQuery = useQuery({
    queryKey: ["prayas-dashboard-schemes", token],
    queryFn: () => api.getSchemes(token!),
    enabled: Boolean(token),
  });
  const relationshipsQuery = useQuery({
    queryKey: ["prayas-dashboard-relationships", token],
    queryFn: () => api.getRelationships(token!),
    enabled: Boolean(token),
  });
  const gapsQuery = useQuery({
    queryKey: ["prayas-dashboard-gaps", token],
    queryFn: () => api.getGaps(token!),
    enabled: Boolean(token),
  });
  const benchmarksQuery = useQuery({
    queryKey: ["prayas-dashboard-benchmarks", token],
    queryFn: () => api.getBenchmarks(token!),
    enabled: Boolean(token),
  });

  const isLoading =
    schemesQuery.isLoading ||
    relationshipsQuery.isLoading ||
    gapsQuery.isLoading ||
    benchmarksQuery.isLoading;
  const firstError =
    schemesQuery.error || relationshipsQuery.error || gapsQuery.error || benchmarksQuery.error;

  const schemes = schemesQuery.data ?? [];
  const relationships = relationshipsQuery.data ?? [];
  const gaps = gapsQuery.data ?? [];
  const benchmarks = benchmarksQuery.data;

  const stateOptions = useMemo(() => {
    const all = benchmarks?.states ?? [];
    return scope.state_code ? all.filter((item) => item.state_code === scope.state_code) : all;
  }, [benchmarks?.states, scope.state_code]);

  const effectiveState = scope.state_code ?? stateFilter;
  const stateRows = (benchmarks?.districts ?? []).filter(
    (row) => effectiveState === "ALL" || row.state_code === effectiveState,
  );
  const visibleDistrictRows = stateRows.filter(
    (row) => districtFilter === "ALL" || row.lgd_code === districtFilter,
  );
  const visibleGapRows = gaps.filter((row) => {
    const stateMatch = effectiveState === "ALL" || row.state_code === effectiveState;
    const districtMatch = districtFilter === "ALL" || row.lgd_code === districtFilter;
    const scheme = schemes.find((item) => item.scheme_id === row.scheme_id);
    const sectorMatch = sectorFilter === "ALL" || scheme?.sector_name === sectorFilter;
    return stateMatch && districtMatch && sectorMatch;
  });

  const sectors = Array.from(new Set(schemes.map((scheme) => scheme.sector_name))).sort();
  const visibleSchemes = schemes.filter(
    (scheme) => sectorFilter === "ALL" || scheme.sector_name === sectorFilter,
  );
  const kpiCount = schemes.reduce((total, scheme) => total + scheme.kpis.length, 0);
  const highCount = relationships.filter((item) => item.similarity_class === "HIGH").length;
  const partialCount = relationships.filter((item) => item.similarity_class === "PARTIAL").length;
  const edgeCaseCount = relationships.filter((item) => item.similarity_class === "EDGE_CASE").length;
  const candidateRelationshipCount = highCount + partialCount + edgeCaseCount;
  const qualityRows = visibleGapRows.filter(
    (row) => row.status !== "VALID" || row.quality_status !== "APPROVED",
  );
  const anomalyCount = visibleDistrictRows.reduce(
    (total, row) => total + row.anomaly_flags.length,
    0,
  );
  const missingKpiCount = visibleDistrictRows.reduce(
    (total, row) => total + row.missing_kpis.length,
    0,
  );
  const period = visibleGapRows[0]?.period ?? gaps[0]?.period ?? "Period unavailable";

  const districtChartData = visibleDistrictRows
    .filter((row) => row.composite_score !== null)
    .slice()
    .sort((a, b) => (b.composite_score ?? 0) - (a.composite_score ?? 0))
    .map((row) => ({
      name: row.geography_name,
      score: row.composite_score ?? 0,
      state: row.state_code ?? "—",
      completeness: row.data_completeness_status,
    }));

  const stateChartData = stateOptions.map((row) => ({
    name: row.state_name,
    score: row.local_benchmark ?? 0,
    status: row.status,
    below: row.below_national_count,
  }));

  const qualityData = [
    {
      name: "Complete",
      value: visibleDistrictRows.filter((row) => row.data_completeness_status === "COMPLETE").length,
      color: COLORS.green,
    },
    {
      name: "Partial",
      value: visibleDistrictRows.filter((row) => row.data_completeness_status === "PARTIAL_DATA").length,
      color: COLORS.yellow,
    },
    {
      name: "Insufficient",
      value: visibleDistrictRows.filter((row) => row.data_completeness_status === "INSUFFICIENT_DATA").length,
      color: COLORS.red,
    },
  ].filter((item) => item.value > 0);

  const leaderRows = visibleDistrictRows
    .filter((row) => row.composite_score !== null)
    .slice()
    .sort((a, b) => (b.composite_score ?? 0) - (a.composite_score ?? 0));
  const leaders = leaderRows.slice(0, 3);
  const laggards = leaderRows.slice(-3).reverse();

  const sectorData = sectors.map((sector) => ({
    name: sector,
    count: schemes.filter((scheme) => scheme.sector_name === sector).length,
  }));

  const exportSnapshot = () => {
    const rows = [
      ["District", "LGD code", "State code", "Composite benchmark %", "Completeness", "Missing KPIs", "Anomaly flags"],
      ...visibleDistrictRows.map((row) => [
        row.geography_name,
        row.lgd_code,
        row.state_code ?? "",
        row.composite_score === null ? "" : String(row.composite_score),
        row.data_completeness_status,
        String(row.missing_kpis.length),
        String(row.anomaly_flags.length),
      ]),
    ];
    const csv = rows.map((row) => row.map((value) => '"' + String(value).replace(/"/g, '""') + '"').join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "prayas-demo-dashboard-snapshot.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-72 animate-pulse rounded bg-slate-200" />
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div className="h-28 animate-pulse rounded-xl bg-white" key={index} />
          ))}
        </div>
        <div className="h-80 animate-pulse rounded-xl bg-white" />
      </div>
    );
  }

  if (firstError) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
        <div className="flex items-center gap-2 font-semibold"><AlertTriangle size={18} /> Dashboard data could not be loaded</div>
        <p className="mt-2">{(firstError as Error).message}</p>
        <p className="mt-2 text-xs">Confirm that the FastAPI backend and seeded synthetic database are running.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="grid gap-5 bg-[linear-gradient(110deg,#14243A_0%,#1B3554_70%,#23496B_100%)] p-5 text-white md:grid-cols-[1.5fr_0.8fr] md:p-7">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-amber-200">
                PRAYAS Core · Analyst Workbench
              </span>
              <span className="rounded-full bg-amber-300 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[#14243A]">
                Synthetic demo
              </span>
            </div>
            <h1 className="mt-4 max-w-2xl text-[26px] font-semibold leading-tight tracking-tight md:text-[31px]">
              Scheme performance, viewed across India.
            </h1>
            <p className="mt-2 max-w-2xl text-[13px] leading-6 text-slate-200">
              A consolidated view of scheme indicators, regional benchmarking and data quality.
              Use this foundation to explore where performance differs and which records need analyst attention.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link to="/benchmarks" className="inline-flex items-center gap-2 rounded-lg bg-white px-3.5 py-2.5 text-[12px] font-semibold text-[#14243A] transition hover:bg-slate-100">
                Open comparative analysis <ArrowRight size={14} />
              </Link>
              <Link to="/visual-references" className="inline-flex items-center gap-2 rounded-lg border border-white/30 px-3.5 py-2.5 text-[12px] font-semibold text-white transition hover:bg-white/10">
                <BookOpen size={14} /> PRAYAS visual references
              </Link>
            </div>
          </div>
          <div className="flex flex-col justify-between rounded-xl border border-white/15 bg-white/5 p-4">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.11em] text-slate-300">
              <ShieldCheck size={15} className="text-emerald-300" /> Data scope
            </div>
            <div className="mt-4">
              <p className="text-[20px] font-semibold">
                {scope.state_code ? (stateOptions[0]?.state_name ?? "Assigned state") : "National view"}
              </p>
              <p className="mt-1 text-[12px] text-slate-300">
                {scope.lgd_code ? "District-restricted demo access" : "Authorized demo role scope"}
              </p>
            </div>
            <div className="mt-5 flex items-center justify-between border-t border-white/15 pt-3 text-[11px] text-slate-300">
              <span>Reporting period</span>
              <strong className="text-white">{period}</strong>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3 text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-semibold text-amber-800">
            <Database size={13} /> DEMO DATASET
          </span>
          <span className="text-slate-500">Seeded examples only · not official PRAYAS values · no beneficiary personal data</span>
          <span className="ml-auto inline-flex items-center gap-1 text-slate-500">
            <RefreshCw size={12} /> API-backed prototype view
          </span>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Schemes in catalogue" value={formatNumber(schemes.length)} detail="Loaded from the scheme registry API" icon={<Layers3 size={19} />} accent={COLORS.navy} />
        <StatCard label="Configured indicators" value={formatNumber(kpiCount)} detail="KPI definitions attached to schemes" icon={<BarChart3 size={19} />} accent={COLORS.blue} />
        <StatCard label="Candidate relationships" value={formatNumber(candidateRelationshipCount)} detail={highCount + " high · " + partialCount + " partial · " + edgeCaseCount + " edge cases"} icon={<Network size={19} />} accent={COLORS.green} />
        <StatCard label="Geographic records" value={formatNumber(visibleDistrictRows.length)} detail={anomalyCount + " anomaly flags · " + missingKpiCount + " missing KPI slots"} icon={<MapPinned size={19} />} accent={COLORS.saffron} />
      </div>

      <Panel className="p-3 md:p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#14243A]">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100"><FileSearch size={16} /></span>
            Analysis filters
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              State / UT
              <select
                value={effectiveState}
                onChange={(event) => {
                  setStateFilter(event.target.value);
                  setDistrictFilter("ALL");
                }}
                disabled={Boolean(scope.state_code)}
                className="mt-1 block min-w-40 rounded-lg border border-slate-300 bg-white px-3 py-2 text-[12px] font-medium normal-case text-[#14243A] outline-none focus:border-[#367FC4] focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100"
              >
                {!scope.state_code && <option value="ALL">All available states</option>}
                {stateOptions.map((state) => (
                  <option key={state.state_code} value={state.state_code}>{state.state_name}</option>
                ))}
              </select>
            </label>
            <label className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              District
              <select
                value={districtFilter}
                onChange={(event) => setDistrictFilter(event.target.value)}
                className="mt-1 block min-w-40 rounded-lg border border-slate-300 bg-white px-3 py-2 text-[12px] font-medium normal-case text-[#14243A] outline-none focus:border-[#367FC4] focus:ring-2 focus:ring-blue-100"
              >
                {!scope.lgd_code && <option value="ALL">All available districts</option>}
                {stateRows.map((district) => (
                  <option key={district.lgd_code} value={district.lgd_code}>{district.geography_name}</option>
                ))}
              </select>
            </label>
            <label className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              Sector
              <select
                value={sectorFilter}
                onChange={(event) => setSectorFilter(event.target.value)}
                className="mt-1 block min-w-44 rounded-lg border border-slate-300 bg-white px-3 py-2 text-[12px] font-medium normal-case text-[#14243A] outline-none focus:border-[#367FC4] focus:ring-2 focus:ring-blue-100"
              >
                <option value="ALL">All configured sectors</option>
                {sectors.map((sector) => <option key={sector} value={sector}>{sector}</option>)}
              </select>
            </label>
            <button
              type="button"
              onClick={exportSnapshot}
              className="inline-flex h-[37px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-[12px] font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <Download size={14} /> Export view
            </button>
          </div>
        </div>
        <p className="mt-2 text-[11px] text-slate-500">Filters apply to the charts and regional summaries below. Options are limited to the synthetic dataset and the current user's API scope.</p>
      </Panel>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.5fr_0.9fr]">
        <Panel>
          <SectionHeading title="District benchmark position" description="Composite percentage across configured compatible KPI slots · synthetic calculation" />
          {districtChartData.length > 0 ? (
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={districtChartData} margin={{ top: 8, right: 12, left: -18, bottom: 26 }}>
                  <CartesianGrid stroke="#E8EDF3" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748B" }} angle={-18} textAnchor="end" interval={0} height={48} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#64748B" }} unit="%" />
                  <Tooltip formatter={(value) => [Number(value).toFixed(1) + "%", "Weighted benchmark"]} contentStyle={{ borderRadius: 10, borderColor: "#E2E8F0", fontSize: 12 }} />
                  <Bar dataKey="score" name="Weighted benchmark" radius={[5, 5, 0, 0]} maxBarSize={52}>
                    {districtChartData.map((row, index) => (
                      <Cell key={row.name} fill={index === 0 ? COLORS.green : index === districtChartData.length - 1 ? COLORS.red : COLORS.blue} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-[260px] items-center justify-center rounded-lg bg-slate-50 text-[13px] text-slate-500">No scored district records in this scope.</div>
          )}
          <p className="mt-1 text-[11px] text-slate-500">This composite is a seeded demonstration benchmark, not an official PRAYAS index or scheme-impact measure.</p>
        </Panel>

        <Panel>
          <SectionHeading title="Data completeness" description="District benchmark availability in selected scope" />
          <div className="h-[220px]">
            {qualityData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={qualityData} dataKey="value" nameKey="name" innerRadius={58} outerRadius={82} paddingAngle={3}>
                    {qualityData.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                  </Pie>
                  <Tooltip formatter={(value: number) => [value, "District records"]} contentStyle={{ borderRadius: 10, borderColor: "#E2E8F0", fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-[12px] text-slate-500">No completeness records.</div>
            )}
          </div>
          <div className="space-y-2">
            {[
              { label: "Complete", value: qualityData.find((item) => item.name === "Complete")?.value ?? 0, color: COLORS.green },
              { label: "Partial data", value: qualityData.find((item) => item.name === "Partial")?.value ?? 0, color: COLORS.yellow },
              { label: "Insufficient", value: qualityData.find((item) => item.name === "Insufficient")?.value ?? 0, color: COLORS.red },
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between text-[12px]">
                <span className="flex items-center gap-2 text-slate-600"><i className="h-2.5 w-2.5 rounded-full" style={{ background: item.color }} />{item.label}</span>
                <strong className="font-semibold text-[#14243A]">{item.value}</strong>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Panel>
          <SectionHeading title="State / UT comparison" description="Local benchmark across the states available to this demo role" action={<Link to="/benchmarks" className="text-[11px] font-semibold text-[#367FC4] hover:underline">Full comparison →</Link>} />
          {stateChartData.length > 0 ? (
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stateChartData} margin={{ top: 8, right: 12, left: -20, bottom: 8 }}>
                  <CartesianGrid stroke="#E8EDF3" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748B" }} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: "#64748B" }} />
                  <Tooltip formatter={(value) => [Number(value).toFixed(1) + "%", "Local benchmark"]} contentStyle={{ borderRadius: 10, borderColor: "#E2E8F0", fontSize: 12 }} />
                  <Bar dataKey="score" name="Local benchmark" radius={[5, 5, 0, 0]} maxBarSize={64}>
                    {stateChartData.map((row) => <Cell key={row.name} fill={row.status === "ABOVE_NATIONAL" ? COLORS.green : row.status === "BELOW_NATIONAL" ? COLORS.saffron : COLORS.slate} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="rounded-lg bg-slate-50 p-8 text-center text-[12px] text-slate-500">State roll-up is not available for this role's current scope.</div>
          )}
        </Panel>

        <Panel>
          <SectionHeading title="Scheme portfolio by sector" description="Configured schemes in the current synthetic catalogue" action={<Link to="/schemes" className="text-[11px] font-semibold text-[#367FC4] hover:underline">Explore schemes →</Link>} />
          <div className="space-y-3">
            {sectorData.slice(0, 6).map((sector) => (
              <div key={sector.name}>
                <div className="mb-1.5 flex items-center justify-between gap-2 text-[12px]">
                  <span className="font-medium text-slate-700">{sector.name}</span>
                  <span className="font-semibold text-[#14243A]">{sector.count} {sector.count === 1 ? "scheme" : "schemes"}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-[#367FC4]" style={{ width: Math.max(6, (sector.count / Math.max(1, schemes.length)) * 100) + "%" }} />
                </div>
              </div>
            ))}
            {sectorData.length === 0 && <p className="text-[12px] text-slate-500">No sector metadata available.</p>}
          </div>
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Panel>
          <SectionHeading title="Regional leaders and laggards" description="Ranked by the same demonstration benchmark and selected geography scope" />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <p className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-emerald-700"><ArrowUpRight size={14} /> Higher benchmark</p>
              <div className="space-y-2">
                {leaders.map((row, index) => (
                  <div key={row.lgd_code} className="flex items-center justify-between rounded-lg bg-emerald-50/70 px-3 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <span className="text-[11px] font-semibold text-emerald-700">0{index + 1}</span>
                      <div><p className="text-[12px] font-semibold text-[#14243A]">{row.geography_name}</p><p className="text-[10px] text-slate-500">{row.lgd_code}</p></div>
                    </div>
                    <strong className="text-[13px] text-emerald-800">{formatPercent(row.composite_score)}</strong>
                  </div>
                ))}
                {leaders.length === 0 && <p className="text-[12px] text-slate-500">No scored regions.</p>}
              </div>
            </div>
            <div>
              <p className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-rose-700"><ArrowDownRight size={14} /> Lower benchmark</p>
              <div className="space-y-2">
                {laggards.map((row, index) => (
                  <div key={row.lgd_code} className="flex items-center justify-between rounded-lg bg-rose-50/70 px-3 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <span className="text-[11px] font-semibold text-rose-700">0{index + 1}</span>
                      <div><p className="text-[12px] font-semibold text-[#14243A]">{row.geography_name}</p><p className="text-[10px] text-slate-500">{row.lgd_code}</p></div>
                    </div>
                    <strong className="text-[13px] text-rose-800">{formatPercent(row.composite_score)}</strong>
                  </div>
                ))}
                {laggards.length === 0 && <p className="text-[12px] text-slate-500">No scored regions.</p>}
              </div>
            </div>
          </div>
          <p className="mt-3 text-[10px] text-slate-500">Rankings are descriptive within the demo dataset. They do not establish scheme effectiveness or make a policy judgment.</p>
        </Panel>

        <Panel>
          <SectionHeading title="Data quality watchlist" description="Records that should be checked before interpretation" action={<Link to="/gaps" className="text-[11px] font-semibold text-[#367FC4] hover:underline">Open gap analysis →</Link>} />
          <div className="space-y-2">
            {qualityRows.slice(0, 5).map((row) => (
              <div key={row.scheme_id + row.lgd_code + row.kpi_id} className="flex gap-3 rounded-lg border border-slate-200 p-3">
                <span className="mt-0.5 text-amber-600"><AlertTriangle size={16} /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] font-semibold text-[#14243A]">{row.scheme_name} · {row.geography_name}</p>
                  <p className="mt-0.5 text-[11px] leading-5 text-slate-500">{row.status} · {row.quality_status} · {row.kpi_name}</p>
                </div>
                <span className="shrink-0 text-[10px] font-semibold text-slate-500">{row.period}</span>
              </div>
            ))}
            {qualityRows.length === 0 && (
              <div className="flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-[12px] text-emerald-800"><CheckCircle2 size={16} /> No flagged records in this selected scope.</div>
            )}
          </div>
          <div className="mt-3 rounded-lg bg-slate-50 p-3 text-[11px] leading-5 text-slate-600">
            Missing denominators remain unavailable; actual values above eligible denominators are flagged rather than silently capped in the source data.
          </div>
        </Panel>
      </div>

      <Panel className="p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div>
            <h2 className="text-[15px] font-semibold text-[#14243A]">Scheme performance register</h2>
            <p className="mt-1 text-[11px] text-slate-500">Catalogue view with ministry, sector and KPI inventory</p>
          </div>
          <Link to="/schemes" className="text-[11px] font-semibold text-[#367FC4] hover:underline">Open scheme explorer →</Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left">
            <thead className="bg-slate-50 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Scheme</th>
                <th className="px-4 py-3">Ministry / department</th>
                <th className="px-4 py-3">Sector</th>
                <th className="px-4 py-3">KPIs</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[12px]">
              {visibleSchemes.slice(0, 8).map((scheme) => (
                <tr key={scheme.scheme_id} className="hover:bg-slate-50">
                  <td className="px-4 py-3"><strong className="font-semibold text-[#14243A]">{scheme.scheme_name}</strong><span className="mt-0.5 block text-[10px] text-slate-500">{scheme.scheme_id}</span></td>
                  <td className="px-4 py-3 text-slate-600">{scheme.ministry_name}</td>
                  <td className="px-4 py-3 text-slate-600">{scheme.sector_name}</td>
                  <td className="px-4 py-3 text-slate-700">{scheme.kpis.length}</td>
                  <td className="px-4 py-3"><span className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-semibold uppercase text-emerald-700">{scheme.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-100 bg-blue-50/70 px-4 py-3 text-[11px] leading-5 text-blue-900">
        <span className="flex items-center gap-2"><Sparkles size={14} /> Cross-scheme analysis is an additional layer; source KPIs and definitions remain authoritative.</span>
        <Link to="/graph" className="font-semibold underline underline-offset-2">Explore relationships</Link>
      </div>
    </div>
  );
}
