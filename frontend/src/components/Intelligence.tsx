import { OfficialWater } from "./OfficialWater";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDownToLine, ArrowUpDown, ChevronRight, Printer, ShieldCheck } from "lucide-react";
import { api, apiGet, authenticatedFetch } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import type { RelationshipEdge } from "../lib/types";

type District = {
  lgd_code: string; district_name: string; state_code: string; coverage_pct: number | null;
  classification: string; cluster: string | null; deviation_pp: number | null;
  flags: string[]; source_id: string; dataset_version: string; observation_id: number;
};
type Profile = {
  method_version: string; method: string; districts: District[]; median_pct: number | null;
  eligible_count: number; threshold_pct: number; limitations: string[];
  clusters: { label: string; center_pct: number; count: number }[];
  period: string; kpi_id: string; source_ids: string[]; dataset_versions: string[];
};
const percent = (n: number | null) => n === null ? "Unavailable" : n.toFixed(1) + "%";
const human = (s: string) => s.toLowerCase().replaceAll("_", " ");
const clean = (s: string) => s.replace(/\s*\(synthetic\)/i, "");
const delta = (n: number | null) => n === null ? "—" : (n > 0 ? "+" : "") + n.toFixed(1) + " pp";

function download(data: (string | number | null)[][], name: string) {
  const contents = data.map(row => row.map(value => {
    const str = String(value ?? "");
    const safe = typeof value === "string" && /^\s*[=+@-]/.test(str) ? "'" + str : str;
    return '"' + safe.replaceAll('"', '""') + '"';
  }).join(",")).join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob(["\uFEFF", contents], { type: "text/csv;charset=utf-8" }));
  link.download = name + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function Failure({error, retry}: {error: Error; retry: () => void}) {
  return <div role="alert" className="panel">
    <p>{error.message.includes("403") ? "Your account lacks access to this dataset or region." : "Could not load these records."}</p>
    <button className="control mt-3" onClick={retry}>Retry</button>
  </div>;
}

function useCatalog() {
  return useQuery({ queryKey: ["schemes"], queryFn: () => api.getSchemes() });
}

type ReportPoint = {
  period:string; value:number|null; quality_status:string;
  kpi_id:string; geography_lgd_code:string; dataset_version:string;
};

function DistrictHistory({ district, kpi, scheme }: { district:District; kpi:string; scheme:string }) {
  const past = useQuery({
    queryKey: ["district-history", scheme, kpi, district.lgd_code],
    queryFn: () => apiGet<ReportPoint[]>("/observations?" + new URLSearchParams({
      scheme_id: scheme, kpi_id: kpi, lgd_code: district.lgd_code,
    })),
  });
  const groups = new Map<string, ReportPoint[]>();
  for (const point of past.data ?? []) {
    const entries = groups.get(point.period) ?? [];
    entries.push(point);
    groups.set(point.period,entries);
  }
  const points = [...groups].sort(([a],[b]) => a.localeCompare(b));
  return <section className="my-4 border-t pt-4">
    <h3>Reporting history</h3>
    {past.isLoading ? <p>Checking earlier quarters…</p> :
      past.error ? <p role="alert">Historical observations unavailable.</p> :
      !points.length ? <p>No quarterly records in this scope.</p> :
      points.map(([quarter, values]) => {
        const row = values[0];
        const conflict = values.length > 1;
        const valid = !conflict && row.quality_status === "VALID" && row.value !== null && row.value >= 0 && row.value <= 100;
        return <div className="mt-3" key={quarter}>
          <div className="flex justify-between gap-3 text-xs">
            <span>{quarter}</span>
            <strong>{conflict ? "Conflicting versions" : row.value === null ? "Missing" : percent(row.value) + (valid ? "" : " flagged")}</strong>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-sm bg-slate-100">
            {valid && <div className="h-full bg-blue-600" style={{width:row.value+"%"}}/>}
          </div>
        </div>;
      })}
  </section>;
}

export function DistrictLab() {
  const {principal} = useAuth();
  const schemes = useCatalog();
  const [scheme, setScheme] = useState("");
  const [period, setPeriod] = useState("2025-Q4");
  const [region, setRegion] = useState(principal?.assigned_state_code ?? "");
  const [search, setSearch] = useState("");
  const [onlyFlags, setOnlyFlags] = useState(false);
  const [group, setGroup] = useState("");
  const [ascending, setAscending] = useState(true);
  const [code, setCode] = useState("");
  const states = useQuery({queryKey: ["geographies","STATE"], queryFn: () => api.getGeographies("STATE")});
  const schemeId = scheme || schemes.data?.find(s => s.scheme_id === "MGNREGA")?.scheme_id || schemes.data?.[0]?.scheme_id || "";
  const query = useQuery({
    queryKey: ["district-analysis",schemeId,period,region],
    enabled: !!schemeId,
    queryFn: () => {
      const params = new URLSearchParams({scheme_id: schemeId, period});
      if (region) params.set("state_code", region);
      return apiGet<Profile>("/district-analysis?" + params);
    },
  });
  const data = query.data;
  const rows = (data?.districts ?? []).filter(row =>
    (!onlyFlags || row.flags.length > 0) && (!group || row.cluster === group) &&
    [row.district_name,row.lgd_code,row.state_code].join(" ").toLowerCase().includes(search.trim().toLowerCase()),
  ).sort((a,b) => {
    if (a.coverage_pct === null) return b.coverage_pct === null ? 0 : 1;
    if (b.coverage_pct === null) return -1;
    return (ascending ? 1 : -1) * (a.coverage_pct - b.coverage_pct);
  });
  const active = rows.find(row => row.lgd_code === code) ?? rows[0];
  const reset = () => {setSearch("");setOnlyFlags(false);setGroup("");setCode("");};
  const periods = useQuery({
    queryKey: ["periods",schemeId],
    enabled: !!schemeId,
    queryFn: () => apiGet<{period:string}[]>("/observations?periods_only=true&scheme_id=" + encodeURIComponent(schemeId)),
  });
  const quarters = [...new Set(["2025-Q4",period,...(periods.data ?? []).map(row => row.period)])].sort().reverse();
  const max = rows.reduce((highest, row) => Math.max(highest, row.coverage_pct ?? 0), 100);
  return <div className="lab">
    <header><h1>District analysis</h1><p>Compare reported coverage against the median of districts in your selection.</p></header>
    <section className="panel filters">
      <label>Scheme<select value={schemeId} onChange={e => { setScheme(e.target.value); reset(); setPeriod("2025-Q4"); }}>
        {schemes.data?.map(item => <option key={item.scheme_id} value={item.scheme_id}>{clean(item.scheme_name)}</option>)}
      </select></label>
      <label>State<select value={region} disabled={!!principal?.assigned_state_code} onChange={e => {setRegion(e.target.value); reset();}}>
        {!principal?.assigned_state_code && <option value="">All accessible states</option>}
        {states.data?.map(state => <option key={state.lgd_code} value={state.state_code ?? ""}>{state.name}</option>)}
        {region && !states.data?.some(state => state.state_code === region) && <option value={region}>{region}</option>}
      </select></label>
      <label>Quarter<select value={period} onChange={e => {setPeriod(e.target.value);reset();}}>
        {quarters.map(q => <option key={q}>{q}</option>)}
      </select></label>
      <button className="control sm:ml-auto" onClick={() => window.print()}><Printer size={16}/>Print report</button>
      <button className="control" disabled={!rows.length} onClick={() => download([
        ["Dataset","Scheme","KPI","Quarter","District code","District","State","Reported %","Median %","Difference (pp)","Status","Group","Flags","Source","Version","Method"],
        ...rows.map(row => ["Synthetic",schemeId,data!.kpi_id,period,row.lgd_code,row.district_name,row.state_code,row.coverage_pct,data!.median_pct,row.deviation_pp,row.classification,row.cluster,row.flags.join("; "),row.source_id,row.dataset_version,data!.method_version]),
      ], "districts-" + schemeId + "-" + period)}><ArrowDownToLine size={16}/>Export CSV</button>
    </section>
    {(schemes.error || query.error || states.error) && <Failure error={(schemes.error || query.error || states.error)!} retry={() => { void schemes.refetch();void states.refetch();if (schemeId) void query.refetch(); }}/>}
    {(schemes.isLoading || query.isLoading) && <p role="status">Loading district readings…</p>}
    {data && <><div className="grid gap-3 sm:grid-cols-3">
      {[
        ["District median",percent(data.median_pct),data.eligible_count + " valid reports"],
        ["Review queue",data.districts.filter(row => row.flags.length).length, "Flagged or missing observations"],
        ["Coverage target",percent(data.threshold_pct),data.kpi_id],
      ].map(([title, value, sub]) => <article className="panel" key={title}>
        <p>{title}</p><strong className="my-2 block text-3xl font-semibold tracking-tight">{value}</strong><p>{sub}</p>
      </article>)}
    </div>
    <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_310px]">
      <section className="panel">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2>Coverage by district</h2>
          <button className="control" onClick={() => setAscending(!ascending)}><ArrowUpDown size={15}/>{ascending ? "Lowest first" : "Highest first"}</button>
        </div>
        <div className="filters my-4">
          <label className="grow">Find district<input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Name or district code"/></label>
          <label>Coverage group<select value={group} onChange={e => setGroup(e.target.value)}>
            <option value="">All groups</option>
            {data.clusters.map(c => <option key={c.label} value={c.label}>{c.label} ({c.count})</option>)}
          </select></label>
          <button className="control aria-pressed:bg-blue-100" aria-pressed={onlyFlags} onClick={() => setOnlyFlags(!onlyFlags)}>Flagged only</button>
        </div>
        <p className="mb-3">The vertical line marks the scope median. Values above 100% appear in red.</p>
        {rows.length === 0 && <div role="status"><p>No matching district readings for this selection.</p><button className="control mt-3" onClick={reset}>Clear filters</button></div>}
        {rows.map(row => {
          return <button type="button" key={row.lgd_code} aria-pressed={active === row}
            className="grid w-full grid-cols-[minmax(76px,1fr)_minmax(40px,2fr)_62px] items-center gap-3 rounded-lg px-2 py-3 text-left text-sm hover:bg-slate-50 aria-pressed:bg-blue-50"
            onClick={() => setCode(row.lgd_code)}>
            <span className="font-medium">{row.district_name}<small className="block text-slate-500">{row.state_code}</small></span>
            <span className="relative h-3 rounded-sm bg-slate-100">
              <span className={`block h-full rounded-sm ${row.flags.length ? "bg-rose-500" : (row.deviation_pp ?? 0) >= 0 ? "bg-teal-600" : "bg-blue-600"}`}
                style={{width: Math.max(0,row.coverage_pct ?? 0) / max * 100 + "%"}} />
              {data.median_pct !== null && <span className="absolute -top-1 h-5 border-l-2 border-slate-800" style={{left:data.median_pct/max*100+"%"}}/>}
            </span>
            <span className="text-right text-xs font-semibold">{row.coverage_pct === null ? "Missing" : percent(row.coverage_pct)}</span>
          </button>;
        })}
      </section>
      {active && <article className="panel self-start" aria-live="polite">
        <p>District record · {active.lgd_code}</p>
        <h2 className="mt-1">{active.district_name}</h2>
        <div className="my-5 text-4xl font-semibold tracking-tight">{percent(active.coverage_pct)}</div>
        <dl className="divide-y text-sm">{[
          ["Status",human(active.classification)],["From median",delta(active.deviation_pp)],
          ["Peer group",active.cluster ?? "Unassigned"],["Source", active.source_id],
          ["Dataset",active.dataset_version],["Record",String(active.observation_id)],
        ].map(([key,value]) => <div key={key} className="flex flex-wrap justify-between gap-1 py-3"><dt className="text-slate-500">{key}</dt><dd className="max-w-full break-words font-medium">{value}</dd></div>)}</dl>
        <DistrictHistory district={active} kpi={data.kpi_id} scheme={schemeId}/>
        {active.flags.map(flag => <p className="mt-2 rounded-lg bg-amber-50 p-3" key={flag}>{flag}</p>)}
      </article>}
    </div>
    <details className="panel"><summary>Method, limitations and source versions</summary>
      <p>{data.method} · {data.method_version}</p>
      {data.clusters.map(c => <p key={c.label}>{c.label} · {c.count} districts · centre {percent(c.center_pct)}</p>)}
      {data.limitations.map(note => <p key={note}>{note}</p>)}
      <p>{data.source_ids.join(", ")} · {data.dataset_versions.join(", ")} · {period} · Synthetic observations</p>
    </details></>}
  </div>;
}

type Review = {
  scheme_a_id: string;
  scheme_b_id: string;
  decision: "ACCEPT" | "REJECT" | "REVISE";
  method_version: string;
  notes: string;
  created_at: string;
};

function ReviewPanel({ pair, version }: { pair: RelationshipEdge; version: string }) {
  const { principal, token } = useAuth();
  const [decision, setDecision] = useState<Review["decision"]>("REVISE");
  const [notes, setNotes] = useState("");
  const qc = useQueryClient();
  const reviews = useQuery({
    queryKey: ["relationship-reviews", principal?.user_id],
    queryFn: () => apiGet<Review[]>("/relationship-reviews"),
  });
  const grants = useQuery({
    queryKey: ["my-permissions", principal?.user_id],
    queryFn: () => apiGet<import("../lib/types").DatasetPermission[]>("/auth/permissions"),
  });
  const canReview = principal?.role === "platform_admin" ||
    (principal?.role === "central_analyst" && grants.data?.some(d => d.dataset_key === "analytics" && d.can_edit));
  const submit = useMutation({
    mutationFn: async () => {
      const result = await authenticatedFetch("/api/v1/relationship-reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        body: JSON.stringify({
          scheme_a_id: pair.scheme_a_id, scheme_b_id: pair.scheme_b_id,
          decision, method_version: version, notes: notes.trim(),
        }),
      });
      if (!result.ok) throw new Error(result.status === 409 ? "The method changed. Refresh the evidence." : "Unable to record the review. Check your permissions and notes.");
    },
    onSuccess: () => {
      setNotes("");
      void qc.invalidateQueries({ queryKey: ["relationship-reviews"] });
      void qc.invalidateQueries({ queryKey: ["audit"] });
    },
  });
  const history = reviews.data?.filter(r => [r.scheme_a_id,r.scheme_b_id].includes(pair.scheme_a_id) &&
    [r.scheme_a_id,r.scheme_b_id].includes(pair.scheme_b_id) && r.method_version === version);
  return <div className="mt-4 border-t pt-4">
    <h3>Analyst review</h3>
    {reviews.error && <p role="alert">Review history unavailable.</p>}
    {history && !history.length && <p>No visible reviews for this method.</p>}
    {history?.slice(0,3).map((review,i) => <p key={review.created_at+i} className="my-2">
      <strong>{review.decision}</strong> · {new Date(review.created_at).toLocaleDateString()} {review.notes}
    </p>)}
    {canReview && <form className="mt-3 grid gap-3" onSubmit={e=>{e.preventDefault();submit.mutate();}}>
      <label>Decision<select value={decision} onChange={e=>setDecision(e.target.value as Review["decision"])}>
        <option value="REVISE">Request revision</option><option value="ACCEPT">Accept evidence</option><option value="REJECT">Reject evidence</option>
      </select></label>
      <label>Review notes<textarea className="rounded-lg border p-2 text-sm" maxLength={500} required value={notes} onChange={e=>setNotes(e.target.value)} placeholder="What evidence supports your decision?"/></label>
      <button className="control" disabled={submit.isPending || !notes.trim()}>Record decision</button>
      {submit.error && <p role="alert">{submit.error.message}</p>}
      {submit.isSuccess && <p role="status">Decision recorded for this scheme pair.</p>}
    </form>}
  </div>;
}

export function Relationships() {
  const query = useQuery({queryKey:["relationships"],queryFn: () => api.getRelationships()});
  const [focus,setFocus] = useState("");
  const [min,setMin] = useState(0);
  const [picked,setPicked] = useState<RelationshipEdge | null>(null);
  if (query.error) return <Failure error={query.error} retry={() => void query.refetch()}/>;
  if (!query.data) return <p role="status">Loading relationship evidence…</p>;
  const {nodes,edges} = query.data;
  const labels = new Map(nodes.map(n => [n.scheme_id, clean(n.scheme_name)]));
  const candidates = edges.filter(edge => (!focus || [edge.scheme_a_id,edge.scheme_b_id].includes(focus)) && edge.similarity_score*100 >= min)
    .sort((a,b) => b.similarity_score - a.similarity_score);
  const selected = picked && candidates.includes(picked) ? picked : candidates[0];
  const point = (i: number) => {
    const angle = 2 * Math.PI * i / nodes.length - Math.PI/2;
    return [245+153*Math.cos(angle), 195+142*Math.sin(angle)];
  };
  const coords = new Map(nodes.map((n,i) => [n.scheme_id,point(i)]));
  return <div className="lab">
    <header><h1>Scheme relationships</h1><p>Inspect shared indicators, target populations and the evidence behind each rule-based score.</p></header>
    <a href="#/comparison" className="control w-fit">Compare schemes by state or district</a>
    <section className="filters panel">
      <label>Focus scheme<select value={focus} onChange={e => setFocus(e.target.value)}><option value="">All schemes</option>
        {nodes.map(n => <option key={n.scheme_id}>{n.scheme_id}</option>)}</select></label>
      <label>Minimum similarity · {min}%<input type="range" min="0" max="100" value={min} onChange={e => setMin(+e.target.value)}/></label>
      <button className="control" onClick={() => { setMin(0); setFocus(""); setPicked(null); }}>Reset</button>
    </section>
    <div className="grid min-w-0 gap-4 xl:grid-cols-[1.2fr_1fr]">
      <section className="panel">
        <h2>Relationship network</h2>
        <svg viewBox="0 0 490 390" role="img" className="mx-auto max-h-[385px] w-full" aria-label="Scheme network. Select a pair in the table for its evidence.">
          {candidates.filter(e => e.edge_color !== "NONE").map(edge => {
            const a = coords.get(edge.scheme_a_id)!;
            const b = coords.get(edge.scheme_b_id)!;
            return <line key={edge.scheme_a_id+edge.scheme_b_id} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]}
              stroke={({RED:"#ce4454",BLUE:"#3166ce",YELLOW:"#bf8719"})[edge.edge_color as "RED"|"BLUE"|"YELLOW"]}
              strokeWidth={selected === edge ? 5 : 2} opacity={selected === edge ? 1 : .55} onClick={() => setPicked(edge)} className="cursor-pointer"/>;
          })}
          {nodes.map(({scheme_id},i) => {
            const [x,y] = point(i);
            const active = selected && [selected.scheme_a_id,selected.scheme_b_id].includes(scheme_id);
            return <g key={scheme_id} transform={`translate(${x},${y})`}>
              <rect x="-58" y="-20" rx="10" width="116" height="40" fill={active ? "#143867" : "#f0f5fc"} stroke="#c5d6ed" />
              <text textAnchor="middle" dy="5" fontSize="15" fontWeight="600" fill={active ? "white" : "#223b5c"}>{scheme_id}</text>
            </g>;
          })}
        </svg>
        <p>Red links indicate high similarity, blue partial similarity and yellow borderline similarity. The table includes unlinked pairs.</p>
      </section>
      <section className="panel" aria-live="polite">
        <h2>Comparison evidence</h2>
        {selected ? <>
          <h3 className="mt-5">{labels.get(selected.scheme_a_id)} / {labels.get(selected.scheme_b_id)}</h3>
          <strong className="mt-2 block text-4xl">{Math.round(selected.similarity_score*100)}%</strong>
          <p>{human(selected.similarity_class)} · {selected.direct_kpi_matches} direct KPI matches</p>
          <ul className="my-4 list-disc space-y-2 pl-4 text-sm">{selected.evidence.map(item => <li key={item}>{item}</li>)}</ul>
          {selected.limitations.map(item => <p key={item}>{item}</p>)}
          <a className="control my-3 w-fit" href={"#/saturation?"+new URLSearchParams({scheme:selected.scheme_a_id,peer:selected.scheme_b_id})}>View joint KPI history</a>
          <ReviewPanel pair={selected} key={selected.scheme_a_id + ":" + selected.scheme_b_id} version={query.data.method_version}/>
          <p className="mt-3">Method {selected.method_version} · Similarity cannot establish household overlap or causation.</p>
        </> : <p>No pairs match the filters.</p>}
      </section>
    </div>
    <section className="panel overflow-x-auto">
      <table><caption className="mb-3 text-left font-semibold">Candidate pairs ({candidates.length})</caption>
        <thead><tr><th>Scheme pair</th><th>Similarity</th><th>Class</th><th>Direct KPI matches</th></tr></thead>
        <tbody>{candidates.map(edge => <tr key={edge.scheme_a_id+edge.scheme_b_id} className={selected===edge ? "bg-blue-50":""}>
          <td><button className="flex items-center gap-2 text-primary underline" onClick={() => setPicked(edge)}>{edge.scheme_a_id} / {edge.scheme_b_id}<ChevronRight size={15}/></button></td>
          <td>{Math.round(edge.similarity_score*100)}%</td><td>{human(edge.similarity_class)}</td><td>{edge.direct_kpi_matches}</td>
        </tr>)}</tbody>
      </table>
    </section>
  </div>;
}

type Observation = {
  observation_id:number; scheme_id:string; kpi_id:string; geography_lgd_code:string;
  period:string; value:number|null; source_id:string; dataset_version:string; quality_status:string;
};

export function Catalog() {
  const schemes = useCatalog();
  const kpis = useQuery({queryKey:["kpis"],queryFn: () => api.getKPIs()});
  const [term,setTerm] = useState("");
  const [scheme,setScheme] = useState("");
  const [period,setPeriod] = useState("");
  const [appliedPeriod,applyPeriod] = useState("");
  const [issues,setIssues] = useState(false);
  const query = new URLSearchParams();
  if (scheme) query.set("scheme_id",scheme);
  if (appliedPeriod) query.set("period",appliedPeriod);
  const observations = useQuery({
    queryKey:["catalog-observations",scheme,appliedPeriod],
    queryFn: () => apiGet<Observation[]>("/observations?" + query),
  });
  const matches = (...fields:(string|null)[]) => fields.join(" ").toLowerCase().includes(term.trim().toLowerCase());
  const readings = (observations.data ?? []).filter(o => (!issues || o.quality_status!=="VALID" || o.value === null || o.value > 100 || o.value < 0) && matches(o.scheme_id,o.kpi_id,o.geography_lgd_code,o.source_id,o.dataset_version));
  return <div className="lab">
    <header><h1>Data catalog</h1><p>Inspect scheme definitions, KPI denominators and the source versions behind each observation.</p></header>
    <OfficialWater/>
    <section className="panel filters">
      <label className="grow">Search catalog<input type="search" placeholder="Scheme, ministry, KPI or district code" value={term} onChange={e => setTerm(e.target.value)}/></label>
      <label>Scheme<select value={scheme} onChange={e => setScheme(e.target.value)}><option value="">All schemes</option>
        {schemes.data?.map(s => <option key={s.scheme_id} value={s.scheme_id}>{s.scheme_id}</option>)}</select></label>
      <label>Quarter<input placeholder="2025-Q4" value={period}
        onChange={e => {setPeriod(e.target.value);if(!e.target.value) applyPeriod("");}}
        onKeyDown={e => {if(e.key==="Enter" && e.currentTarget.validity.valid) applyPeriod(period);}}
        pattern="[0-9]{4}-Q[1-4]"/></label>
      <button className="control" disabled={!/^([0-9]{4}-Q[1-4])?$/.test(period)} onClick={()=>applyPeriod(period)}>Apply quarter</button>
    </section>
    {schemes.error && <Failure error={schemes.error} retry={() => void schemes.refetch()}/>}
    <section className="grid gap-4 md:grid-cols-2">
      {schemes.data?.filter(s => (!scheme || scheme===s.scheme_id) && matches(s.scheme_id,s.scheme_name,s.ministry,s.sector,s.target_population)).map(s =>
        <article key={s.scheme_id} className="panel">
          <p>{s.ministry} · {s.sector}</p>
          <h2 className="my-2">{clean(s.scheme_name)}</h2>
          <p>{s.target_population} · {s.beneficiary_unit}</p>
          <p className="mt-3">{s.source_system} · {s.saturation_threshold_pct}% target</p>
        </article>)}
    </section>
    <details className="panel"><summary>KPI dictionary</summary>
      {kpis.error && <Failure error={kpis.error} retry={() => void kpis.refetch()}/>}
      {kpis.data?.filter(k => matches(k.kpi_id,k.kpi_name,k.category,k.denominator_definition,k.numerator_definition)).map(k =>
        <article className="my-4 border-t pt-3" key={k.kpi_id}><h3>{k.kpi_name}</h3><p>{k.kpi_id} · {k.periodicity} · {k.unit}</p>
          <p>Numerator · {k.numerator_definition ?? "Unspecified"}</p><p>Denominator · {k.denominator_definition ?? "Unspecified"}</p></article>)}
    </details>
    <section className="panel">
      <div className="filters mb-4">
        <h2 className="mr-auto">Observation register ({readings.length}) {appliedPeriod}</h2>
        <button className="control aria-pressed:bg-blue-50" aria-pressed={issues} onClick={() => setIssues(!issues)}><ShieldCheck size={16}/>Quality issues</button>
      </div>
      {observations.error ? <Failure error={observations.error} retry={() => void observations.refetch()}/> :
      observations.isLoading ? <p>Loading observations…</p> :
      <div className="overflow-auto">
        <table><thead><tr>{["Period","Scheme","KPI","District code","Reported","Quality","Source","Version"].map(c => <th key={c}>{c}</th>)}</tr></thead>
        <tbody>{readings.map(r => <tr key={r.observation_id}>
          <td>{r.period}</td><td>{r.scheme_id}</td><td>{r.kpi_id}</td><td>{r.geography_lgd_code}</td>
          <td>{r.value ?? "Missing"}</td><td>{r.quality_status}</td><td>{r.source_id}</td><td>{r.dataset_version}</td>
        </tr>)}</tbody></table>
        {!readings.length && <p className="py-4">No readings for these filters.</p>}
        <p className="mt-3">Up to 200 recent observations in your assigned area. Source values are shown as reported.</p>
      </div>}
    </section>
  </div>;
}
