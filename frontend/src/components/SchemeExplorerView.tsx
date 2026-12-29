import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, Layers3, ArrowUpRight, Building2, CheckCircle2 } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";

export function SchemeExplorerView() {
  const { token, scope } = useAuth();
  const [query, setQuery] = useState("");
  const [sector, setSector] = useState("ALL");
  const [selected, setSelected] = useState<string | null>(null);
  const { data, isLoading, error } = useQuery({
    queryKey: ["scheme-explorer", token],
    queryFn: () => api.getSchemes(token!),
    enabled: Boolean(token),
  });
  const schemes = data ?? [];
  const sectors = Array.from(new Set(schemes.map((item) => item.sector_name))).sort();
  const filtered = useMemo(() => schemes.filter((scheme) => {
    const searchMatch = [scheme.scheme_id, scheme.scheme_name, scheme.ministry_name, scheme.objective]
      .join(" ").toLowerCase().includes(query.toLowerCase());
    return searchMatch && (sector === "ALL" || scheme.sector_name === sector);
  }), [schemes, query, sector]);
  const activeScheme = schemes.find((scheme) => scheme.scheme_id === selected);

  if (isLoading) return <div className="rounded-xl border bg-white p-6 text-[13px] text-slate-500">Loading scheme catalogue…</div>;
  if (error) return <div className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-[13px] text-rose-800">Unable to load schemes: {(error as Error).message}</div>;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#367FC4]">PRAYAS Core · Catalogue</p>
        <h1 className="mt-1 text-[27px] font-semibold tracking-tight text-[#14243A]">Scheme explorer</h1>
        <p className="mt-1 text-[13px] text-slate-500">Browse scheme metadata, ministry ownership, objectives, beneficiary definitions and registered KPIs.</p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row">
          <label className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by scheme, ministry or objective" className="w-full rounded-lg border border-slate-300 py-2.5 pl-9 pr-3 text-[13px] outline-none focus:border-[#367FC4] focus:ring-2 focus:ring-blue-100" />
          </label>
          <label className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Sector
            <select value={sector} onChange={(event) => setSector(event.target.value)} className="min-w-52 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-[12px] font-medium normal-case text-[#14243A]">
              <option value="ALL">All available sectors</option>
              {sectors.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </label>
        </div>
        <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
          <span>{filtered.length} of {schemes.length} schemes shown</span>
          <span className="inline-flex items-center gap-1"><CheckCircle2 size={12} /> API data · scoped role: {scope.label}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        {filtered.map((scheme) => {
          const isSelected = selected === scheme.scheme_id;
          return (
            <button key={scheme.scheme_id} type="button" onClick={() => setSelected(isSelected ? null : scheme.scheme_id)} className={"rounded-xl border bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md " + (isSelected ? "border-[#367FC4] ring-2 ring-blue-100" : "border-slate-200")}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[#14243A]"><Layers3 size={19} /></span>
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold leading-5 text-[#14243A]">{scheme.scheme_name}</p>
                    <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">{scheme.scheme_id}</p>
                  </div>
                </div>
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold uppercase text-emerald-700">{scheme.status}</span>
              </div>
              <div className="mt-4 grid grid-cols-1 gap-2 text-[11px] sm:grid-cols-2">
                <div className="rounded-lg bg-slate-50 p-3"><span className="flex items-center gap-1 text-slate-500"><Building2 size={12} /> Ministry / Department</span><strong className="mt-1 block font-semibold text-slate-700">{scheme.ministry_name}</strong></div>
                <div className="rounded-lg bg-slate-50 p-3"><span className="text-slate-500">Sector</span><strong className="mt-1 block font-semibold text-slate-700">{scheme.sector_name}</strong></div>
              </div>
              <p className="mt-3 line-clamp-2 text-[12px] leading-5 text-slate-600">{scheme.objective}</p>
              <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px]">
                <span className="font-medium text-slate-500">{scheme.kpis.length} configured KPI(s)</span>
                <span className="inline-flex items-center gap-1 font-semibold text-[#367FC4]">{isSelected ? "Hide profile" : "Open scheme profile"} <ArrowUpRight size={13} /></span>
              </div>
              {isSelected && (
                <div className="mt-4 border-t border-slate-200 pt-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div><p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Target population</p><p className="mt-1 text-[12px] leading-5 text-slate-700">{scheme.target_population}</p></div>
                    <div><p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Eligibility summary</p><p className="mt-1 text-[12px] leading-5 text-slate-700">{scheme.eligibility_summary}</p></div>
                  </div>
                  <p className="mb-2 mt-4 text-[10px] font-bold uppercase tracking-wide text-slate-400">Registered indicators</p>
                  <div className="space-y-2">
                    {scheme.kpis.map((kpi) => (
                      <div key={kpi.kpi_id} className="rounded-lg border border-slate-200 p-3">
                        <div className="flex flex-wrap items-start justify-between gap-2"><strong className="text-[12px] text-[#14243A]">{kpi.kpi_name}</strong><span className="rounded bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-800">{kpi.category}</span></div>
                        <p className="mt-1 text-[11px] leading-5 text-slate-500">{kpi.description}</p>
                        <div className="mt-2 grid gap-2 text-[10px] text-slate-600 sm:grid-cols-2">
                          <p><strong>Unit:</strong> {kpi.unit} · {kpi.beneficiary_unit}</p>
                          <p><strong>Periodicity:</strong> {kpi.periodicity} · <strong>Level:</strong> {kpi.geography_level}</p>
                          <p><strong>Numerator:</strong> {kpi.numerator_definition}</p>
                          <p><strong>Denominator:</strong> {kpi.denominator_definition ?? "Not defined"}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </button>
          );
        })}
      </div>
      {filtered.length === 0 && <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-[13px] text-slate-500">No schemes match your search.</div>}
    </div>
  );
}
