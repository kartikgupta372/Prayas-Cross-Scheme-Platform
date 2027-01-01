import { PeerOutlook } from "./PeerOutlook";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Plus, X } from "lucide-react";
import { api, apiGet } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import type { Geography, Scheme } from "../lib/types";
import { LineChart, Line } from "./charts/line-chart";
import { XAxis } from "./charts/x-axis";
import { Grid } from "./charts/grid";
import { Bar } from "./charts/bar";
import { BarChart } from "./charts/bar-chart";
import { BarXAxis } from "./charts/bar-x-axis";
import { BarYAxis } from "./charts/bar-y-axis";
import { ChartTooltip } from "./charts/tooltip";
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from "./ui/table";
import DataError from "./ui/error-3";

interface Point {
  period: string;
  rate_pct: number | null;
  numerator: number | null;
  denominator: number | null;
  valid_count: number;
  excluded_count: number;
}
interface Series {
  name: string;
  code: string;
  state_code: string;
  matched_count: number;
  total_count: number;
  points: Point[];
  change_pp: number | null;
  vs_reference_pp: number | null;
  numerator_effect_pp: number | null;
  denominator_effect_pp: number | null;
  numerator_vs_reference_pp: number | null;
  denominator_vs_reference_pp: number | null;
  driver: string;
}
interface Report {
  scheme_id: string;
  scheme_name: string;
  kpi_id: string;
  periods: string[];
  threshold_pct: number;
  series: Series[];
  limitations: string[];
  source_ids: string[];
  dataset_versions: string[];
}
type Level = "STATE" | "DISTRICT";
const clean = (name: string) => name.replace(/\s*\(synthetic\)/i,"");
const pp = (n: number | null) => n == null ? "Unavailable" : (n > 0 ? "+" : "") + n.toFixed(2) + " pp";
const rate = (n: number | null) => n == null ? "Unavailable" : n.toFixed(2) + "%";
const count = (n: number | null) => n == null ? "—" : n.toLocaleString("en-IN");
const color = (i: number) => "var(--chart-" + (i+1) + ")";
const title = (row: Series) => row.name + (row.state_code !== row.code ? " · " + row.state_code : "");

function HistoryCharts({ report }: { report: Report }) {
  const {series,periods} = report;
  const chart = periods.map((period,i) => ({
    date: new Date(Date.UTC(Number(period.slice(0,4)), (Number(period.slice(-1))-1)*3,1)),
    period,
    ...Object.fromEntries(series.map((row,k) => ["value"+k,row.points[i]?.rate_pct ?? null])),
  }));
  const names = Object.fromEntries(series.map((row,k) => ["value"+k,title(row)]));
  const bars = series.flatMap((row,k) => row.change_pp == null ? [] : [{
    area: String.fromCharCode(65+k), change: row.change_pp, name: title(row), index:k,
  }]);
  const extent = Math.max(1,...bars.map(bar => Math.abs(bar.change)));
  const barData = bars.map(row => ({...row, tone:color(row.index)}));
  const labels = periods.map(p => p.replace("-"," "));
  return <div className="grid min-w-0 gap-4 2xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
    <section className="panel">
      <h2>Quarterly coverage</h2>
      <p>Reported coverage in the same districts across every selected quarter.</p>
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs">
        {series.map((row,k) => <span key={row.code} className="inline-flex items-center gap-2">
          <b style={{color:color(k)}}>{String.fromCharCode(65+k)}</b>{title(row)}
          <span className="h-1 w-5 rounded" style={{backgroundColor:color(k)}}/>
        </span>)}
      </div>
      <div className="mt-4 max-w-full overflow-x-auto" role="region" aria-label="Coverage chart by quarter" tabIndex={0}>
        <div style={{minWidth: Math.max(265,periods.length*72)}}>
          <LineChart key={series.map(row=>row.code).join(",") + labels.join()} data={chart} xDataKey="date" aspectRatio=""
            className="h-60 w-full" margin={{top:16,bottom:28,left:26,right:26}} yScaleDomainMax={100}
            accessibility={{label:"Coverage over time by geography", rowKey:"period",rowLabel:"Quarter",names,formatValue:rate}}>
            <Grid/>
            {series.map((row,k)=><Line key={row.code} dataKey={"value"+k} stroke={color(k)} strokeWidth={2.5}
              strokeDasharray={["","6 3","2 3","10 3 2 3"][k]} showMarkers/>)}
            <XAxis labels={labels} numTicks={labels.length}/>
            <ChartTooltip content={({index})=><div className="rounded-lg border bg-white p-3 text-xs shadow-md">
              <strong>{periods[index]}</strong>
              {series.map(row=><p key={row.code}>{row.name} · {rate(row.points[index]?.rate_pct ?? null)}</p>)}
            </div>}/>
          </LineChart>
        </div>
      </div>
      <p>Quarterly percentages are calculated from covered and eligible counts. See exact totals below.</p>
    </section>
    <section className="panel">
      <h2>Net change</h2>
      <p>{periods[0]} to {periods.at(-1)} · percentage points (pp)</p>
      <div className="mt-3 max-w-full overflow-x-auto" tabIndex={0} role="region" aria-label="Change chart">
        <div className="min-w-52">
          <BarChart data={barData} xDataKey="area" orientation="vertical" aspectRatio="" className="h-48 w-full"
            valueDomain={[Math.min(0, ...bars.map(bar => bar.change)),Math.max(0,...bars.map(bar=>bar.change)) || extent]}
            barGap={0.36} margin={{top:15,left:42,right:10,bottom:30}}
            accessibility={{label:"Net change in percentage points",rowKey:"name",rowLabel:"Geography",names:{change:"Change"},formatValue:pp}}>
            <Grid/>
            <Bar dataKey="change" colorKey="tone"/>
            <BarXAxis/>
            <BarYAxis/>
            <ChartTooltip content={({index})=><div className="rounded-md border bg-white p-3 text-sm">
              {barData[index]?.name} · {pp(barData[index]?.change ?? null)}
            </div>}/>
          </BarChart>
        </div>
      </div>
      {series.map((row,k) => <div className="flex items-baseline gap-2 border-t py-2 text-sm" key={row.code}>
        <b style={{color:color(k)}}>{String.fromCharCode(65+k)}</b>
        <span>{title(row)}</span>
        <strong className="ml-auto shrink-0">{pp(row.change_pp)}</strong>
      </div>)}
    </section>
  </div>;
}

function Evidence({ report }: { report: Report }) {
  const [picked, setPicked] = useState("");
  const reference = report.series[0];
  const peers = report.series.slice(1);
  const focus = peers.find(row=>row.code===picked) ?? peers.find(row=>row.vs_reference_pp!=null) ?? peers[0] ?? reference;
  const paired = focus !== reference;
  const numerator = paired ? focus.numerator_vs_reference_pp : focus.numerator_effect_pp;
  const denominator = paired ? focus.denominator_vs_reference_pp : focus.denominator_effect_pp;
  const change = paired ? focus.vs_reference_pp : focus.change_pp;
  const lead = numerator == null || denominator == null || change == null ? "Insufficient evidence"
    : change === 0 ? "No net change"
    : Math.abs(numerator) === Math.abs(denominator) ? "Equal contributions"
    : Math.abs(numerator) > Math.abs(denominator) ? "Covered count" : "Eligible base";
  const unavailable = report.series.filter(row => !row.matched_count);
  return <>
    {unavailable.length > 0 && <p className="rounded-lg border border-amber-300 bg-amber-50 p-3" role="status">
      {unavailable.map(title).join(", ")} · No continuous valid records. Try a shorter range or a different scheme. Missing values remain unavailable.
    </p>}
    {report.series.some(row => row.matched_count > 0) && <HistoryCharts report={report}/>}
    <section className="panel">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h2>{paired ? "What accounts for the growth difference?" : "What accounts for the change?"}</h2>
          <p>{title(focus)}{paired ? " minus " + title(reference) : ""} · {report.periods[0]} to {report.periods.at(-1)}</p>
        </div>
        {peers.length > 1 && <label>Compare against {reference.name}<select value={focus.code} onChange={e=>setPicked(e.target.value)}>
          {peers.map(row=><option key={row.code} value={row.code}>{title(row)}</option>)}
        </select></label>}
      </div>
      <div className="my-4 grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          [paired ? "Growth difference" : "Coverage change",pp(change)],
          ["Covered count effect", pp(numerator)],["Eligible base effect",pp(denominator)],
          ["Largest absolute effect",lead],
        ].map(([label,value])=><div key={label}><p>{label}</p><strong className="text-xl tracking-tight">{value}</strong></div>)}
      </div>
      <p>A change in the number covered and a change in the number eligible can both move coverage. The two effects sum to the total before rounding. This breakdown describes arithmetic, not causal impact.</p>
    </section>
    <PeerOutlook key={[report.scheme_id, reference.code, focus.code, report.periods.join()].join("/")} reference={reference} focus={focus}/>
    <section className="panel">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2>Quarterly evidence</h2>
        <a className="control" href="#/saturation">Compare saturation <ChevronRight size={15}/></a>
      </div>
      <Table>
        <TableHeader><TableRow>
          {["Geography","Quarter","Covered","Eligible","Coverage","Matched districts","Main driver of own change"].map(key=><TableHead key={key}>{key}</TableHead>)}
        </TableRow></TableHeader>
        <TableBody>
          {report.series.flatMap(row => row.points.map((point,i)=>
            <TableRow key={row.code+point.period}>
              <TableCell>{title(row)}</TableCell><TableCell>{point.period}</TableCell>
              <TableCell>{count(point.numerator)}</TableCell><TableCell>{count(point.denominator)}</TableCell>
              <TableCell>{rate(point.rate_pct)}</TableCell>
              <TableCell>{row.matched_count} / {row.total_count}</TableCell>
              <TableCell>{i === row.points.length - 1 ? row.driver : "—"}</TableCell>
            </TableRow>))}
        </TableBody>
      </Table>
      <details className="mt-4"><summary>Method and source versions</summary>
        <p>Only districts with a valid report for every quarter in this window contribute. Each rate is the sum covered divided by the sum eligible, expressed as a percentage. Changing the dates can change which districts qualify.</p>
        {report.limitations.map(note=><p key={note}>{note}</p>)}
        <p>{report.kpi_id} · {report.source_ids.join(", ") || "No reports"} · {report.dataset_versions.join(", ")}</p>
      </details>
    </section>
  </>;
}

function Selection({ level, geos, schemes }: { level:Level; geos: Geography[]; schemes: Scheme[] }) {
  const keyFor = (geo: Geography) => level === "STATE" ? geo.state_code ?? geo.lgd_code : geo.lgd_code;
  const sorted = [...geos].sort((a,b)=>a.name.localeCompare(b.name));
  const params = new URLSearchParams(location.hash.split("?")[1]);
  const preferred = [params.get("state") || "RJ","MP","RJ"].map(code=>sorted.find(geo=>geo.state_code === code));
  const defaults = [...new Set([...preferred,...sorted].filter((g): g is Geography => !!g).map(keyFor))].slice(0,2);
  const [codes,setCodes] = useState(defaults);
  const [candidate, setCandidate] = useState("");
  const [scheme, setScheme] = useState(schemes.find(item=>item.scheme_id===params.get("scheme"))?.scheme_id ?? schemes.find(s=>s.scheme_id==="MGNREGA")?.scheme_id ?? schemes[0].scheme_id);
  const [from,setFrom] = useState("2023-Q1");
  const [to,setTo] = useState(params.get("end") || "2025-Q4");
  const periods = useQuery({
    queryKey: ["periods",scheme],
    queryFn: () => apiGet<{period: string}[]>("/observations?periods_only=true&scheme_id="+encodeURIComponent(scheme)),
  });
  const quarters = [...new Set((periods.data ?? []).map(r=>r.period).filter(p=>/^\d{4}-Q[1-4]$/.test(p)))].sort();
  const start = quarters.includes(from) ? from : quarters[0];
  const end = quarters.includes(to) && to>start ? to : quarters.at(-1);
  const ordered = codes.filter(code=>sorted.some(item=>keyFor(item)===code));
  const report = useQuery({
    queryKey: ["regional-trends",level,scheme,ordered,start,end],
    enabled: !!(start && end && start<end && ordered.length && !periods.error),
    queryFn: () => apiGet<Report>("/trends?" + new URLSearchParams({
      scheme_id:scheme,level,codes:ordered.join(","),start,end:end!,
    })),
  });
  const name = (code:string) => {
    const item = sorted.find(g=>keyFor(g)===code);
    return item ? item.name + (level==="DISTRICT" ? " · " + item.state_code : "") : code;
  };
  const choices = sorted.filter(geo => !ordered.includes(keyFor(geo)));
  const chosen = choices.some(geo => keyFor(geo)===candidate) ? candidate : "";
  return <>
    <section className="panel">
      <div className="filters">
        <label className="flex-1 min-w-0">Scheme<select value={scheme} onChange={event=>setScheme(event.target.value)}>
          {schemes.map(item=><option key={item.scheme_id} value={item.scheme_id}>{clean(item.scheme_name)}</option>)}
        </select></label>
        <label>From<select value={start ?? ""} disabled={quarters.length<2} onChange={event=>setFrom(event.target.value)}>
          {quarters.map(q=><option key={q} disabled={q===quarters.at(-1)}>{q}</option>)}
        </select></label>
        <label>To<select value={end ?? ""} disabled={quarters.length<2} onChange={event=>setTo(event.target.value)}>
          {quarters.map(q=><option key={q} disabled={q<=start}>{q}</option>)}
        </select></label>
      </div>
      <div className="filters mt-4">
        {choices.length>0 && <><label className="flex-1">{level==="STATE"?"Add a state or UT":"Add a district"}
          <select value={chosen} disabled={ordered.length>=4} onChange={e=>setCandidate(e.target.value)}>
            <option value="">{ordered.length>=4 ? "Remove an area to change your selection" : "Select an area"}</option>
            {choices.map(geo=><option value={keyFor(geo)} key={geo.lgd_code}>{name(keyFor(geo))}</option>)}
          </select>
        </label>
        <button disabled={!chosen || ordered.length>=4} className="control" onClick={() => {
          setCodes([...ordered,chosen]);setCandidate("");
        }}><Plus size={17}/>Add</button></>}
        {ordered.length > 1 && <label>Comparison reference<select value={ordered[0]} onChange={e => {
          const ref=e.target.value;
          setCodes([ref,...ordered.filter(code=>code!==ref)]);
        }}>{ordered.map(code=><option key={code} value={code}>{name(code)}</option>)}</select></label>}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {ordered.map((code,i)=><button key={code} className="control" disabled={ordered.length<2}
          aria-label={"Remove "+name(code)} onClick={() => setCodes(ordered.filter(item=>item!==code))}>
          <span style={{background:color(i)}} className="size-2.5 shrink-0 rounded-full"/>
          {name(code)}{i===0 && ordered.length>1 ? " · Reference" : ""}{ordered.length>1 && <X size={14}/>}
        </button>)}
      </div>
    </section>
    {(periods.isLoading || report.isLoading) && <p role="status">Matching districts across quarters…</p>}
    {(report.error || periods.error) ? <DataError message="Unable to load history for this geography and period. Check dataset permissions and the selected range."
      onRetry={() => {void periods.refetch();if(report.error) void report.refetch();}}/> :
      !periods.isLoading && quarters.length<2 ? <p className="panel">At least two reported quarters are needed to measure change.</p> :
      report.data && <Evidence report={report.data}/>}
  </>;
}

export function Trends() {
  const { principal } = useAuth();
  const [level,setLevel] = useState<Level>(principal?.assigned_lgd_code ? "DISTRICT" : "STATE");
  const catalog = useQuery({queryKey:["schemes"],queryFn: () => api.getSchemes()});
  const geos = useQuery({queryKey:["geographies",level],queryFn: () => api.getGeographies(level)});
  return <div className="lab max-w-full [overflow-wrap:anywhere] [&_select]:min-w-0 [&_select]:w-full [&_label]:min-w-0">
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1>Coverage trends</h1>
        <p>Synthetic quarterly reports · Select up to four areas to compare growth.</p>
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Geographic level">
        <button className="control aria-pressed:bg-blue-50" disabled={!!principal?.assigned_lgd_code}
          aria-pressed={level==="STATE"} onClick={()=>setLevel("STATE")}>States &amp; UTs</button>
        <button className="control aria-pressed:bg-blue-50" aria-pressed={level==="DISTRICT"} onClick={()=>setLevel("DISTRICT")}>Districts</button>
      </div>
    </header>
    {catalog.error || geos.error ? <DataError message="The geography or scheme catalog is unavailable."
      onRetry={()=>{void catalog.refetch();void geos.refetch();}}/> :
      !catalog.data || !geos.data ? <p role="status">Loading geographic catalog…</p> :
      !catalog.data.length || !geos.data.length ? <p className="panel">No active schemes or districts in this area.</p> :
      <Selection key={level} level={level} schemes={catalog.data} geos={geos.data}/>}
  </div>;
}
