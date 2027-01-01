import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import { HeatmapCells, HeatmapChart, HeatmapInteractionBoundary, HeatmapInteractionProvider,
  HeatmapLegend, HeatmapTooltip, HeatmapXAxis, HeatmapYAxis } from "@/components/charts/heatmap";
import { Line, LineChart } from "./charts/line-chart";
import { XAxis } from "./charts/x-axis";
import { Grid } from "./charts/grid";
import { ChartTooltip } from "./charts/tooltip";

type Point = { period:string; numerator:number|null; denominator:number|null; rate_pct:number|null };
export type SchemeRow = {
  scheme_id:string; scheme_name:string; kpi_id:string; kpi_name:string; threshold_pct:number;
  unit:string|null; denominator:string|null;
  rows:{code:string; rate_pct:number|null; status:string; total_count:number; valid_count:number;
    matched_count:number; matched_codes:string[]; history:Point[]; numerator_pp:number|null; denominator_pp:number|null}[];
};
const pct = (v:number|null) => v==null ? "No reading" : v.toFixed(2)+"%";
const pp = (v:number) => (v>0?"+":"")+v.toFixed(2)+" pp";
const band = (v:number|null) => v===null ? 0 : v<60 ? 1 : v<80 ? 2 : v<95 ? 3 : 4;
const levels = ["var(--muted)","color-mix(in srgb,var(--chart-2) 22%,white)","color-mix(in srgb,var(--chart-2) 50%,white)","var(--chart-2)","var(--chart-1)"] as const;

const colorScale = (v: number | null | undefined) => levels[v ?? 0] ?? levels[0];

function movement(a: Point[], b: Point[]) {
  const pairs: [number,number][] = [];
  for(let i=1;i<a.length;i++) {
    const x=a[i].rate_pct, y=b[i]?.rate_pct, px=a[i-1].rate_pct, py=b[i-1]?.rate_pct;
    if(x!=null && y!=null && px!=null && py!=null) pairs.push([x-px,y-py]);
  }
  const n=pairs.length;
  const mean=(k:number)=>pairs.reduce((total,p)=>total+p[k],0)/n;
  const x=mean(0), y=mean(1);
  const sum=(i:number,j:number)=>pairs.reduce((v,p)=>v+(p[i]-meanFor(i))*(p[j]-meanFor(j)),0);
  function meanFor(k:number){return k===0?x:y;}
  const scale=Math.sqrt(sum(0,0)*sum(1,1));
  return { n, r: n>=4 && scale>0 ? sum(0,1)/scale : null,
    aligned:pairs.filter(([u,v])=>u*v>0).length };
}

export function SchemeMatrix({schemes,area}: {schemes:SchemeRow[];area:string}) {
  const [one,setOne] = useState(schemes[0].scheme_id);
  const [two,setTwo] = useState(() => {
    const requested = new URLSearchParams(location.hash.split("?")[1]).get("peer");
    return schemes.find(s=>s.scheme_id===requested && s.scheme_id!==one)?.scheme_id ?? schemes[1].scheme_id;
  });
  const a=schemes.find(s=>s.scheme_id===one) ?? schemes[0];
  const b=schemes.find(s=>s.scheme_id===two && s!==a) ?? schemes.find(s=>s!==a)!;
  const gate=useQuery({queryKey:["pair-rule",a.kpi_id,b.kpi_id],queryFn:()=>api.compareKPIs(a.kpi_id,b.kpi_id)});
  const rows=[a,b,...schemes.filter(s=>s!==a && s!==b)];
  const periods=a.rows[0].history.map(p=>p.period);
  const [metric,setMetric] = useState(new URLSearchParams(location.hash.split("?")[1]).has("peer") ? "pair" : "all");
  const shown = metric==="pair" ? rows.slice(0,2) : rows;
  const tooltip = new Map<number,string>();
  const data=periods.map((q,i)=>({bin:i,bins:shown.map((s,j)=>{
    // A unique internal coordinate lets the stock tooltip retrieve a cell's exact value.
    const date = new Date(2000,0,1+i*shown.length+j);
    const reading = s.rows[0].history[i].rate_pct;
    tooltip.set(+date, s.scheme_id+" · "+q+" · "+pct(reading));
    return {bin:j,count:band(reading),date};
  })}));
  const linked=movement(a.rows[0].history,b.rows[0].history);
  const currentA=a.rows[0].history.at(-1)?.rate_pct;
  const currentB=b.rows[0].history.at(-1)?.rate_pct;
  const commonArea = a.rows[0].matched_codes.length===b.rows[0].matched_codes.length &&
    a.rows[0].matched_codes.every(code=>b.rows[0].matched_codes.includes(code));
  const allowed=commonArea && gate.data?.allow_subtraction && currentA!=null && currentB!=null;
  const filters = [a,b].map((item,i)=><label key={i}>Scheme {i?"B":"A"}
    <select value={item.scheme_id} onChange={e=>{
      const id=e.target.value;
      if(i===0){setOne(id); if(id===two)setTwo(one);}
      else {setTwo(id); if(id===one)setOne(two);}
    }}>{schemes.map(s=><option key={s.scheme_id} value={s.scheme_id}>{s.scheme_id}</option>)}</select>
  </label>);
  return <section className="panel min-w-0 space-y-4">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h2>Scheme relationship heatmap</h2><p>{area} · Quarterly coverage (%) · Matched reports within each scheme</p></div>
      <div className="filters">{filters}<label>Rows<select value={metric} onChange={e=>setMetric(e.target.value)}>
        <option value="all">All schemes</option><option value="pair">Selected pair</option>
      </select></label></div>
    </div>
    <div className="grid min-w-0 gap-5 xl:grid-cols-[1.5fr_1fr]">
      <div className="min-w-0 overflow-x-auto" role="region" aria-label="Quarterly coverage heatmap" tabIndex={0}>
        <div style={{width:126+periods.length*43}} className="mx-auto">
          <HeatmapInteractionProvider>
            <HeatmapInteractionBoundary>
              <HeatmapChart key={shown.map(s=>s.scheme_id).join()+periods.join()} data={data}
                levelColors={levels} colorScale={colorScale} margin={{top:32,right:10,left:116,bottom:8}} gap={4}>
                <HeatmapCells inactiveOpacity={1}/>
                <HeatmapXAxis columnLabels={periods.map(q=>q.slice(2).replace("-"," "))}/>
                <HeatmapYAxis rowLabels={shown.map(s=>s.scheme_id)}/>
                <HeatmapTooltip cellHeading={(col,row)=>shown[row]?.scheme_id+" · "+periods[col]}
                  formatLabel={(_,date)=>tooltip.get(+date) ?? "No reading"}/>
              </HeatmapChart>
              <HeatmapLegend inactiveOpacity={1} colorScale={colorScale} lessLabel="No data" moreLabel="95–100%"/>
            </HeatmapInteractionBoundary>
          </HeatmapInteractionProvider>
        </div>
        <p>Grey = unavailable. Coverage bands: under 60%, 60 to &lt;80%, 80 to &lt;95%, 95–100%. Each scheme has its own target.</p>
      </div>
      <div className="space-y-3 rounded-xl bg-slate-50 p-4">
        <h3>{a.scheme_id} × {b.scheme_id}</h3>
        {[a,b].map(s=><div key={s.scheme_id}><strong className="text-sm">{s.kpi_name}</strong>
          <p>{s.kpi_id} · {s.denominator || s.unit || "Check the KPI dictionary"}</p></div>)}
        <p>{gate.error ? "Compatibility unavailable" : gate.data?.compatibility_class ?? "Checking compatibility"}</p>
        <strong className="block">{allowed ? "A − B: "+pp(currentA!-currentB!) : "No direct gap available"}</strong>
        <p>{gate.data?.reasons.join(" ")}</p>
        {!commonArea && <p>The matched districts differ. Gaps are suppressed; the series may describe different reporting groups.</p>}
        <p>{linked.aligned} of {linked.n} quarterly changes moved in the same direction. {linked.r==null ? "Need at least four changes with variation in both series." : "Correlation of changes: "+linked.r.toFixed(2)+"."} This cannot establish shared beneficiaries or impact.</p>
      </div>
    </div>
    <details><summary>Exact quarterly readings and sample sizes</summary>
      <div className="overflow-x-auto"><table><thead><tr><th>Scheme</th><th>Districts</th>{periods.map(q=><th key={q}>{q}</th>)}</tr></thead>
      <tbody>{shown.map(s=><tr key={s.scheme_id}><td>{s.scheme_id}</td><td>{s.rows[0].matched_count}/{s.rows[0].total_count}</td>
        {s.rows[0].history.map(point=><td key={point.period}>{pct(point.rate_pct)}</td>)}</tr>)}</tbody></table></div>
    </details>
    <Scenario scheme={a} key={a.scheme_id+area+periods.join()}/>
  </section>;
}

// Local scenario simulation. Only the last four matched observations set the pace.
function Scenario({scheme}:{scheme:SchemeRow}) {
  const [speed,setSpeed]=useState(25);
  const history=scheme.rows[0].history;
  const latest=history.at(-1)!;
  const base=history.at(-4);
  if(!base || base.rate_pct==null || latest.rate_pct==null) return <p>{scheme.scheme_id} needs four valid consecutive quarters for scenarios.</p>;
  const slope=(latest.rate_pct-base.rate_pct)/3;
  const pace=Math.abs(slope)*speed/100;
  const clamp=(n:number)=>Math.min(100,Math.max(0,n));
  const quarter=(q:string,step:number)=>{
    const slot=Number(q.slice(0,4))*4+Number(q.at(-1))-1+step;
    return Math.floor(slot/4)+"-Q"+(slot%4+1);
  };
  const points=Array.from({length:history.length+4},(_,i)=>{
    const step=i-history.length+1;
    const period=quarter(latest.period,step);
    const future=(growth:number)=> step<0 ? null : clamp(latest.rate_pct!+step*growth);
    return {date:new Date(Number(period.slice(0,4)),(Number(period.at(-1))-1)*3,1), period,
      observed:history[i]?.rate_pct ?? null, baseline:future(slope), faster:future(slope+pace), slower:future(slope-pace)};
  });
  const names = { observed:"Observed", baseline:"Same pace", faster:"Faster", slower:"Slower" };
  const colors = ["var(--chart-1)","var(--chart-4)","var(--chart-2)","var(--chart-3)"];
  const keys = Object.keys(names) as (keyof typeof names)[];
  return <div className="space-y-3 border-t pt-5">
    <div className="filters"><div className="grow"><h2>{scheme.scheme_id} · Four-quarter outlook</h2>
      <p>Reported slope {pp(slope)} per quarter over the last four reports. Illustrative projections stop at 0% and 100%.</p></div>
      <label>Change in pace ±{speed}%<input type="range" value={speed} min="0" max="100" step="5" onChange={e=>setSpeed(Number(e.target.value))}/></label>
    </div>
    <div className="flex flex-wrap gap-4 text-xs">{keys.map((key,i)=><span key={key} className="inline-flex items-center gap-1">
      <i className="h-1 w-4 rounded-sm" style={{background:colors[i]}}/>{names[key]} · {pct(points.at(-1)![key])}</span>)}</div>
    <div className="min-w-0 overflow-x-auto"><div style={{minWidth:points.length*54}}>
      <LineChart data={points} xDataKey="date" aspectRatio="" className="h-64 w-full" margin={{top:16,bottom:32,left:32,right:35}} yScaleDomainMax={100}>
        <Grid/>
        {keys.map((key,index)=><Line key={key} dataKey={key} stroke={colors[index]} strokeWidth={2.5} strokeDasharray={["","7 3","3 3","10 4"][index]} showMarkers/>)}
        <XAxis labels={points.map(pt=>pt.period.slice(2))} numTicks={points.length}/>
        <ChartTooltip content={({index})=><div className="rounded-xl border bg-white p-3 text-xs text-slate-900">
          <strong>{points[index]?.period}</strong>
          {keys.map(key=>points[index]?.[key]!=null && <p key={key}>{names[key]} · {pct(points[index][key])}</p>)}
        </div>}/>
      </LineChart>
    </div></div>
    <div className="overflow-x-auto"><table><thead><tr><th>Quarter</th><th>Same pace</th><th>Faster</th><th>Slower</th><th>Target</th></tr></thead>
      <tbody>{points.slice(-4).map(row=><tr key={row.period}><td>{row.period}</td><td>{pct(row.baseline)}</td><td>{pct(row.faster)}</td>
        <td>{pct(row.slower)}</td><td>{row.baseline!>=scheme.threshold_pct ? "Reached at same pace" : pp(scheme.threshold_pct-row.baseline!)+" below"}</td></tr>)}</tbody>
    </table></div>
    <p>Adjusting the pace changes the historical slope by ±{pp(pace)} per quarter. A flat series stays flat. These projections assume the same reporting population and no changes in delivery conditions.</p>
  </div>;
}
