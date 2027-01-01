import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowLeftRight, ArrowUp, ArrowUpDown, ChevronRight, MapPin, Printer } from "lucide-react";
import { api, apiGet } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import type { Scheme } from "../lib/types";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";
import DataError from "./ui/error-3";

interface Entry {
  code: string;
  name: string;
  state_code: string;
  rate_a: number | null;
  rate_b: number | null;
  paired_count: number;
  total_count: number;
  gap_pp: number | null;
  status: string;
}

interface Report {
  scheme_a: string;
  scheme_b: string;
  period: string;
  compatibility_class: string;
  allow_subtraction: boolean;
  reasons: string[];
  states: Entry[];
  districts: Entry[];
  source_ids: string[];
  dataset_versions: string[];
}

type SortKey = "name" | "rate_a" | "rate_b" | "gap_pp" | "paired_count";
const labels: Record<string, string> = {
  COMPLETE: "Complete", PARTIAL: "Partial", NO_PAIRS: "No matched districts",
  PAIRED: "Matched", MISSING: "Missing", FLAGGED: "Flagged", DUPLICATE: "Duplicate",
};
const pct = (n: number | null) => n == null ? "—" : n.toFixed(2) + "%";
const delta = (n: number | null) => n == null ? "—" : (n > 0 ? "+" : "") + n.toFixed(2) + " pp";
const clean = (name: string) => name.replace(/\s*\(synthetic\)/i,"");

function Rate({ rate, second = false }: { rate: number | null; second?: boolean }) {
  if (rate == null) return <span className="text-slate-500">Unavailable</span>;
  return <div className="flex items-center gap-3">
    <div aria-hidden="true" className="h-2.5 min-w-24 flex-1 overflow-hidden rounded-sm bg-slate-100">
      <div className={second ? "h-full bg-teal-600" : "h-full bg-blue-600"}
        style={{ width: Math.max(0, Math.min(100, rate)) + "%" }}/>
    </div>
    <span className="w-16 text-right font-medium">{pct(rate)}</span>
  </div>;
}

function usePeriods(scheme: string) {
  return useQuery({
    queryKey: ["periods", scheme],
    queryFn: () => apiGet<{period:string}[]>("/observations?periods_only=true&scheme_id=" + encodeURIComponent(scheme)),
    enabled: Boolean(scheme),
  });
}

function Compare({ schemes }: { schemes: Scheme[] }) {
  const { principal } = useAuth();
  const scope = principal?.assigned_state_code ?? "";
  const first = schemes.find(s => s.scheme_id === "MGNREGA") ?? schemes[0];
  const second = schemes.find(s => s.scheme_id === "PMAY-G" && s !== first) ?? schemes.find(s => s !== first)!;
  const [[a,b], setPair] = useState([first.scheme_id,second.scheme_id]);
  const [quarter, setQuarter] = useState("2025-Q4");
  const [state,setState] = useState(scope);
  const [allDistricts,setAllDistricts] = useState(false);
  const [query,setQuery] = useState("");
  const [issues,setIssues] = useState(false);
  const [sort,setSort] = useState<SortKey>("rate_a");
  const [desc,setDesc] = useState(true);
  const periodsA = usePeriods(a);
  const periodsB = usePeriods(b);
  const quarters = [...new Set([...(periodsA.data ?? []), ...(periodsB.data ?? [])].map(o => o.period))]
    .filter(p => /^\d{4}-Q[1-4]$/.test(p)).sort().reverse();
  if (!quarters.length) quarters.push("2025-Q4");
  const period = quarters.includes(quarter) ? quarter : quarters[0];
  const report = useQuery({
    queryKey: ["geo-pair",principal?.user_id,a,b,period,scope],
    queryFn: () => {
      const params = new URLSearchParams({scheme_a:a, scheme_b:b, period});
      if (scope) params.set("state_code", scope);
      return apiGet<Report>("/relationships/geography?" + params);
    },
  });
  const data = report.data;
  const chosen = data?.states.find(s => s.state_code === state);
  const stateNames = new Map(data?.states.map(row => [row.state_code,row.name]));
  const districtMode = Boolean(state) || allDistricts;
  const areas = state ? data?.districts.filter(row => row.state_code === state) : allDistricts ? data?.districts : data?.states;
  const allowGap = data?.allow_subtraction === true;
  const order = !allowGap && sort === "gap_pp" ? "rate_a" : sort;
  const rows = (areas ?? []).filter(row =>
    (!issues || row.paired_count < row.total_count) &&
    [row.name,row.code,row.state_code].join(" ").toLowerCase().includes(query.toLowerCase().trim())
  ).sort((x,y) => {
    const u = x[order];
    const v = y[order];
    if (u == null || v == null) return Number(u == null) - Number(v == null);
    const diff = typeof u === "number" ? u - Number(v) : u.localeCompare(String(v));
    return (desc ? -diff : diff) || x.name.localeCompare(y.name);
  });
  const scopeRows = chosen ? [chosen] : data?.states ?? [];
  const matched = scopeRows.reduce((n,r) => n+r.paired_count,0);
  const total = scopeRows.reduce((n,r) => n+r.total_count,0);

  function narrow(code: string) {
    setState(code);
    setAllDistricts(false);
    setQuery("");
    setIssues(false);
  }

  function changePair(x:string,y:string) {
    setPair([x,y]);
    setQuery("");
    setIssues(false);
    setSort("rate_a");
    setDesc(true);
  }

  function sortable(key:SortKey, title:string) {
    const Direction = order !== key ? ArrowUpDown : desc ? ArrowDown : ArrowUp;
    return <TableHead aria-sort={order !== key ? "none" : desc ? "descending" : "ascending"}>
      <button type="button" className="inline-flex items-center gap-1" onClick={() => {
        setDesc(order === key ? !desc : key !== "name");
        setSort(key);
      }}>{title} <Direction size={13} aria-hidden="true"/></button>
    </TableHead>;
  }

  function choose(side: "A" | "B", selected: string, other: string) {
    return <label className="min-w-0">Scheme {side}
      <select value={selected} onChange={e => {
        const next = e.target.value;
        const peer = next === other ? selected : other;
        if (side === "A") changePair(next,peer);
        else changePair(peer,next);
      }}>
        {schemes.map(s => <option key={s.scheme_id} value={s.scheme_id}>{clean(s.scheme_name)}</option>)}
      </select>
    </label>;
  }

  return <div className="lab min-w-0 max-w-full [overflow-wrap:anywhere]">
    <header>
      <div className="flex flex-wrap items-center gap-3">
        <h1>Compare regions</h1>
        <span className="rounded-md bg-amber-100 px-2 py-1 text-xs font-medium text-amber-950">Synthetic observations</span>
      </div>
      <p>Compare two schemes in the same quarter. Select a state or union territory to inspect its districts.</p>
    </header>
    <section className="panel filters [&>label]:min-w-0 [&>label]:max-w-full [&>label]:flex-[1_1_170px] [&_select]:w-full [&_select]:min-w-0">
      {choose("A",a,b)}
      <button type="button" className="control" aria-label="Swap schemes" title="Swap schemes" onClick={() => changePair(b,a)}>
        <ArrowLeftRight size={17}/>
      </button>
      {choose("B",b,a)}
      <label>Quarter<select value={period} onChange={event=>setQuarter(event.target.value)}>
        {quarters.map(q => <option key={q}>{q}</option>)}
      </select></label>
      <label>State or UT<select value={state} disabled={!!scope || !data} onChange={event => narrow(event.target.value)}>
        {!scope && <option value="">All accessible states</option>}
        {data?.states.map(row => <option key={row.code} value={row.state_code}>{row.name}</option>)}
        {state && !chosen && <option value={state}>{state}</option>}
      </select></label>
    </section>
    {report.isLoading && <p role="status">Matching eligible reports…</p>}
    {report.error && <DataError message={report.error.message.includes("403") ?
      "Your account lacks permission for this comparison." : "Unable to load the pair for this selection."}
      onRetry={() => void report.refetch()}/>}
    {data && <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Aggregation level" className="flex gap-2">
          <button type="button" disabled={!!scope} className="control aria-pressed:bg-blue-50" aria-pressed={!districtMode} onClick={()=>narrow("")}>States &amp; UTs</button>
          <button type="button" className="control aria-pressed:bg-blue-50" aria-pressed={districtMode} onClick={() => {
            if (districtMode) return;
            setQuery("");
            setIssues(false);
            setAllDistricts(true);
          }}>Districts</button>
        </div>
        <p>{a} and {b} · {period} · {principal?.assigned_lgd_code ? "District scope" : chosen?.name ?? "All accessible states"}</p>
      </div>
      <section className="panel grid gap-5 md:grid-cols-[1fr_1fr_2fr]">
        <div>
          <p>Matched districts</p>
          <strong className="text-3xl tracking-tight">{matched} <span className="text-lg text-slate-500">/ {total}</span></strong>
          <p>{principal?.assigned_lgd_code ? "Assigned district" : chosen?.name ?? "Accessible geography"}</p>
        </div>
        <div>
          <p>Comparison rules</p>
          <strong className="my-1 block text-lg capitalize">{data.compatibility_class.toLowerCase().replaceAll("_"," ")}</strong>
          <p>{allowGap ? "Difference in percentage points" : "Subtraction blocked"}</p>
        </div>
        <div>
          <h2>What the rates mean</h2>
          <p>Each state rate uses the reported numerator and denominator totals from matched districts only. Each program keeps its own eligible population.</p>
          <details className="mt-2"><summary>Evidence and limits</summary>
            {data.reasons.map((reason,i) => <p key={i}>{reason}</p>)}
            <p>Co-occurrence cannot identify shared beneficiaries or establish impact. The scope excludes missing, flagged and conflicting reports from paired totals.</p>
          </details>
        </div>
      </section>
      {chosen && <section className="panel flex flex-wrap items-center justify-between gap-4" aria-label="Selected area averages">
        <div><h2 className="flex items-center gap-2"><MapPin size={17}/>{chosen.name}</h2>
          <p>{principal?.assigned_lgd_code ? "District scope only" : "Weighted rates for matched districts"}</p></div>
        <div><p>{a}</p><strong className="text-xl text-blue-700">{pct(chosen.rate_a)}</strong></div>
        <div><p>{b}</p><strong className="text-xl text-teal-700">{pct(chosen.rate_b)}</strong></div>
        {allowGap && <div><p>A minus B</p><strong className="text-xl">{delta(chosen.gap_pp)}</strong></div>}
        {!scope && <button className="control" onClick={()=>{narrow("");setAllDistricts(true);}}>All districts</button>}
      </section>}
      <section className="panel">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 aria-live="polite">{districtMode ? "Districts" : "States and union territories"} ({rows.length}) · {period}</h2>
          <a className="control" href={"#/saturation?"+new URLSearchParams({scheme:a,peer:b,state,quarter:period})}>See pair heatmap</a>
          <button className="control" onClick={() => window.print()}><Printer size={15}/>Print comparison</button>
        </div>
        <div className="filters my-4">
          <label className="grow">Search {districtMode ? "districts" : "states"}
            <input type="search" value={query} placeholder="Name or code" onChange={e => setQuery(e.target.value)}/>
          </label>
          <button className="control aria-pressed:bg-blue-50" aria-pressed={issues} onClick={() => setIssues(!issues)}>
            {districtMode ? "Unmatched only" : "Incomplete states only"}
          </button>
        </div>
        <p className="mb-3">Both scales run from 0% to 100%. {allowGap ? "The gap is A minus B in percentage points." : "Compare the reported rates as context only."} Filters affect the rows below; the summary uses the full geographic selection.</p>
        <div className="max-w-full overflow-auto">
        <Table>
          <TableHeader><TableRow>
            {sortable("name",districtMode ? "District" : "State or UT")}
            {sortable("rate_a", "A · " + a)}
            {sortable("rate_b", "B · " + b)}
            {allowGap && sortable("gap_pp", "A − B (pp)")}
            {!districtMode && sortable("paired_count","Paired districts")}
            <TableHead>Status</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {rows.map(row => <TableRow key={row.code}>
              <TableCell>{districtMode ? <>{row.name}<small className="mt-1 block text-slate-500">{stateNames.get(row.state_code)} · {row.code}</small></> :
                <button type="button" className="flex min-h-8 items-center gap-1 font-semibold text-primary hover:underline" onClick={() => narrow(row.state_code)}>
                  {row.name}<ChevronRight size={15} aria-hidden="true"/>
                </button>}
              </TableCell>
              <TableCell><Rate rate={row.rate_a}/></TableCell>
              <TableCell><Rate rate={row.rate_b} second/></TableCell>
              {allowGap && <TableCell>{delta(row.gap_pp)}</TableCell>}
              {!districtMode && <TableCell>{row.paired_count} / {row.total_count}</TableCell>}
              <TableCell>{labels[row.status] ?? row.status}</TableCell>
            </TableRow>)}
          </TableBody>
        </Table>
        </div>
        {!rows.length && <p className="py-5" role="status">{areas?.length ? "No rows match these filters." : "No districts available for these selections."}</p>}
        <p className="mt-4">Synthetic observations · {data.source_ids.join(", ") || "No source reports"} · {data.dataset_versions.join(", ")}</p>
      </section>
    </>}
  </div>;
}

export function GeoComparison() {
  const catalog = useQuery({queryKey:["schemes"],queryFn: () => api.getSchemes()});
  if (catalog.error) return <DataError message="Scheme catalog unavailable. Check dataset access." onRetry={() => void catalog.refetch()}/>;
  if (!catalog.data) return <p role="status">Loading scheme catalog…</p>;
  if (catalog.data.length < 2) return <p className="panel">Two schemes are required for geographic comparison.</p>;
  return <Compare schemes={catalog.data}/>;
}
