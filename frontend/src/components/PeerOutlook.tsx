import { useState } from "react";
import { Line, LineChart } from "./charts/line-chart";
import { XAxis } from "./charts/x-axis";
import { Grid } from "./charts/grid";
import { ChartTooltip } from "./charts/tooltip";

type Counts = {period:string; numerator:number|null; denominator:number|null; rate_pct:number|null};
type Area = {name:string; points:Counts[]};
const percent=(v:number)=>v.toFixed(2)+"%";
const difference=(v:number)=>(v>0?"+":"")+v.toFixed(2)+" pp";
const floorRate=(v:number)=>Math.min(100,Math.max(0,v));
function date(q:string) {
  return new Date(Number(q.slice(0,4)),(Number(q.at(-1))-1)*3,1);
}

// Apply the observed count trends separately. Show which input moves the gap
// using the average of both update orders instead of attributing an interaction twice.
function estimate(area:Area,horizon:number,pace:number) {
  const history=area.points;
  const first=history.at(-4), last=history.at(-1);
  if (!first || !last || first.numerator==null || last.numerator==null ||
    !first.denominator || !last.denominator || last.rate_pct==null) return null;
  const n=last.numerator, d=last.denominator;
  const future=Array.from({length:horizon},(_,i)=>{
    const step=i+1;
    const eligible=d+step*(d-first.denominator!)/3;
    const covered=n+step*(n-first.numerator!)/3*pace;
    if(eligible<=0) return null;
    const adjusted=Math.max(0, Math.min(eligible,covered));
    const volume=50*(adjusted-n)*(1/d+1/eligible);
    const base=50*(n+adjusted)*(1/eligible-1/d);
    return {rate:floorRate(100*adjusted/eligible), volume,base, limited:adjusted!==covered};
  });
  const lastPoint=future.at(-1);
  if (!lastPoint || future.some(value=>value===null)) return null;
  return {future,lastPoint,change:lastPoint.rate-last.rate_pct};
}

export function PeerOutlook({focus,reference}: {focus:Area; reference:Area}) {
  const [pace,setPace]=useState(0);
  const [horizon,setHorizon]=useState(4);
  const single=focus===reference;
  const a=estimate(reference,horizon,1);
  const b=estimate(focus,horizon,1+pace/100);
  if (!a || !b) return <p className="panel">Growth scenarios need four consecutive valid quarters and a positive projected eligible count in each location.</p>;
  const change=b.change-(single ? 0 : a.change);
  const volume=b.lastPoint.volume-(single ? 0 : a.lastPoint.volume);
  const base=b.lastPoint.base-(single ? 0 : a.lastPoint.base);
  const contributing=Math.abs(volume)>Math.abs(base) ? "covered count" : "eligible population";
  const dates=reference.points.map(pt=>pt.period);
  const quarter=dates.at(-1)!;
  const last=Number(quarter.slice(0,4))*4+Number(quarter.at(-1))-1;
  const periods=[...dates,...b.future.map((_,i)=>Math.floor((last+i+1)/4)+"-Q"+((last+i+1)%4+1))];
  const points=periods.map((period,i)=>{
    const j=i-dates.length;
    return {period,date:date(period),
      reported:reference.points[i]?.rate_pct ?? null,
      other:focus.points[i]?.rate_pct ?? null,
      baseline:j===-1 ? reference.points[i].rate_pct : a.future[j]?.rate ?? null,
      scenario:j===-1 ? focus.points[i].rate_pct : b.future[j]?.rate ?? null};
  });
  return <section className="panel min-w-0 space-y-4">
    <div className="flex flex-wrap items-end gap-4">
      <div className="grow"><h2>Projected growth drivers</h2>
        <p>{focus.name}{single ? "" : " versus "+reference.name} · Dashed lines start after {quarter}.</p></div>
      <label>Quarters ahead<select value={horizon} onChange={e=>setHorizon(Number(e.target.value))}>
        {[1,2,3,4].map(count=><option key={count}>{count}</option>)}</select></label>
      <label>Covered count pace · {focus.name} · {pace>0?"+":""}{pace}%
        <input type="range" min="-100" max="100" step="5" value={pace} onChange={e=>setPace(+e.target.value)}/>
      </label>
    </div>
    <div className="flex flex-wrap gap-4 text-sm font-medium">
      <span style={{color:"var(--chart-1)"}}>{reference.name} at current pace · {percent(a.lastPoint.rate)}</span>
      <span style={{color:"var(--chart-2)"}}>{focus.name} scenario · {percent(b.lastPoint.rate)}</span>
    </div>
    <div className="overflow-auto"><div style={{minWidth:points.length*60}}>
      <LineChart data={points} xDataKey="date" aspectRatio="" className="h-60 w-full" yScaleDomainMax={100}
        margin={{top:14,left:26,right:24,bottom:32}}>
        <Grid/>
        <Line dataKey="reported" stroke="var(--chart-1)" strokeWidth={2.5} showMarkers/>
        {!single && <Line dataKey="other" stroke="var(--chart-2)" strokeWidth={2.5} showMarkers/>}
        <Line dataKey="baseline" stroke="var(--chart-1)" strokeWidth={2} strokeDasharray="6 3" showMarkers/>
        <Line dataKey="scenario" stroke="var(--chart-2)" strokeWidth={2} strokeDasharray="3 3" showMarkers/>
        <XAxis labels={periods.map(p=>p.slice(2))} numTicks={periods.length}/>
        <ChartTooltip content={({index})=>{
          const p=points[index];
          if(!p) return null;
          return <div className="rounded-xl border bg-white p-3 text-xs"><strong>{p.period}</strong>
            <p>{reference.name}: {percent((p.reported ?? p.baseline)!)}</p>
            <p>{focus.name}: {percent((p.other ?? p.scenario)!)}</p></div>;
        }}/>
      </LineChart>
    </div></div>
    <div className="rounded-xl bg-slate-50 p-4">
      <strong>{periods.at(-1)} · {single?"Projected change":"Projected growth difference"} {difference(change)}</strong>
      <p>Covered count: {difference(volume)} · Eligible population: {difference(base)}.
        {Math.abs(change)<0.005 ? " No net movement." : Math.abs(Math.abs(volume)-Math.abs(base))<0.005 ? " Both contributions are similar in size." :
        " The "+contributing+" contributes most to the projected "+(change>0 ? single?"increase.":"lead.":single?"decline.":"lag.")}</p>
      <p>Count trends use the last four matched reports. The slider scales the covered-count slope. Eligibility follows its observed trend. {a.future.concat(b.future).some(r=>r?.limited) && "The scenario limits covered counts to the eligible range. "}These conditional projections do not identify external causes.</p>
    </div>
    <details><summary>Projected readings by quarter</summary>
      <div className="overflow-auto"><table><thead><tr><th>Quarter</th><th>{reference.name} baseline</th><th>{focus.name} scenario</th><th>Growth difference</th></tr></thead>
        <tbody>{points.slice(-horizon).map(row=><tr key={row.period}><td>{row.period}</td><td>{percent(row.baseline!)}</td>
          <td>{percent(row.scenario!)}</td><td>{difference(row.scenario!-focus.points.at(-1)!.rate_pct!-(row.baseline!-reference.points.at(-1)!.rate_pct!))}</td></tr>)}</tbody>
      </table></div>
    </details>
  </section>;
}
