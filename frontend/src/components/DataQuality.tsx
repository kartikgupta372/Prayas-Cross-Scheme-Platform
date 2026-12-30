import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, Printer } from "lucide-react";
import { api, apiGet } from "../lib/api";
import { useAuth } from "../context/AuthContext";

interface Counts {
  expected_count: number;
  valid_count: number;
  missing_count: number;
  flagged_count: number;
  duplicate_count: number;
  stale_count: number;
}
type Quality = Counts & {
  period: string;
  periods: string[];
  sources: { source_id: string; dataset_version: string; count: number }[];
  districts: (Counts & {
    lgd_code: string; district_name: string; state_code: string; latest_period: string | null;
  })[];
};
const metrics = [
  ["valid_count", "Valid", "bg-teal-600"],
  ["stale_count", "Overdue", "bg-orange-600"],
  ["missing_count", "Missing", "bg-slate-400"],
  ["flagged_count", "Flagged", "bg-amber-500"],
  ["duplicate_count", "Duplicate", "bg-rose-600"],
] as const;

export function DataQuality() {
  const { principal } = useAuth();
  const [period,setPeriod] = useState("2025-Q4");
  const [scheme,setScheme] = useState("");
  const [state,setState] = useState(principal?.assigned_state_code ?? "");
  const [issues,setIssues] = useState(false);
  const catalog = useQuery({queryKey:["schemes"],queryFn:() => api.getSchemes()});
  const regions = useQuery({queryKey:["geographies","STATE"],queryFn:() => api.getGeographies("STATE")});
  const readings = useQuery({
    queryKey: ["quality", period, scheme, state],
    queryFn: () => {
      const params = new URLSearchParams({period});
      if (scheme) params.set("scheme_id",scheme);
      if (state) params.set("state_code",state);
      return apiGet<Quality>("/data-quality?" + params);
    },
  });
  const data = readings.data;
  const rows = data?.districts.filter(d => !issues || d.expected_count > d.valid_count) ?? [];
  return <div className="lab">
    <header><h1>Data quality</h1><p>Track missing submissions and exceptions for each district’s expected primary indicators.</p></header>
    <div className="panel filters">
      <label>Scheme<select value={scheme} onChange={e => setScheme(e.target.value)}><option value="">All schemes</option>
        {catalog.data?.map(s => <option key={s.scheme_id}>{s.scheme_id}</option>)}
      </select></label>
      <label>State<select disabled={!!principal?.assigned_state_code} value={state} onChange={e=>setState(e.target.value)}>
        {!principal?.assigned_state_code && <option value="">All accessible states</option>}
        {regions.data?.map(g => <option key={g.lgd_code} value={g.state_code ?? ""}>{g.name}</option>)}
        {state && !regions.data?.some(g=>g.state_code===state) && <option>{state}</option>}
      </select></label>
      <label>Reporting period<select value={period} onChange={e=>setPeriod(e.target.value)}>
        {[...new Set([period,"2025-Q4",...data?.periods ?? []])].sort().reverse().map(q=><option key={q}>{q}</option>)}
      </select></label>
      <button className="control sm:ml-auto" onClick={()=>window.print()}><Printer size={16}/>Print report</button>
    </div>
    {readings.error && <div role="alert" className="panel">Quality reports unavailable for this account or selection.
      <button className="control" onClick={()=>void readings.refetch()}>Retry</button></div>}
    {readings.isLoading && <p role="status">Checking source quality…</p>}
    {data && <>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section className="panel">
          <h2>Reporting completeness</h2>
          <div className="my-4 flex items-end gap-3">
            <strong className="text-4xl tracking-tight">{data.expected_count ? (data.valid_count/data.expected_count*100).toFixed(1)+"%" : "—"}</strong>
            <p>{data.valid_count} of {data.expected_count} expected readings are valid</p>
          </div>
          <div className="flex h-4 overflow-hidden rounded-md bg-slate-100" aria-hidden="true">
            {metrics.map(([key,,color])=><span key={key} className={color} style={{width:100*data[key]/Math.max(data.expected_count,1)+"%"}}/>)}
          </div>
          <div className="mt-5 flex flex-wrap gap-4 text-xs">
            {metrics.map(([key,label,color])=><span key={key} className="inline-flex items-center gap-2"><span className={"size-3 rounded-sm "+color}/>{label} · {data[key]}</span>)}
          </div>
        </section>
        <article className="panel">
          <h2 className="flex items-center gap-2"><CalendarDays size={17}/>Reporting delays</h2>
          <strong className="my-3 block text-4xl">{data.stale_count}</strong>
          <p>Previously observed indicators with no current report. Counted separately from first-time missing readings.</p>
        </article>
      </div>
      <section className="panel">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2>District checks</h2>
          <button className="control aria-pressed:bg-blue-50" aria-pressed={issues} onClick={()=>setIssues(!issues)}>Exceptions only</button>
        </div>
        <div className="overflow-auto" tabIndex={0} role="region" aria-label="Quality by district">
          <table><thead><tr><th>District</th><th>Expected</th>{metrics.map(([k,l])=><th key={k}>{l}</th>)}<th>Latest period</th></tr></thead>
            <tbody>{rows.map(d=><tr key={d.lgd_code}>
              <td>{d.district_name} · {d.state_code}</td><td>{d.expected_count}</td>
              {metrics.map(([key])=><td key={key} className={key!=="valid_count" && d[key] ? "text-amber-800 font-semibold":""}>{d[key]}</td>)}
              <td>{d.latest_period ?? "No history"}</td>
            </tr>)}</tbody>
          </table>
          {!rows.length && <p className="py-3">No matching districts.</p>}
        </div>
      </section>
      <article className="panel"><h2>Source versions</h2>
        {data.sources.map(s=><p key={s.source_id+s.dataset_version}>{s.source_id} · {s.dataset_version} · {s.count} readings</p>)}
        {!data.sources.length && <p>No source records for this period.</p>}
      </article>
    </>}
  </div>;
}
