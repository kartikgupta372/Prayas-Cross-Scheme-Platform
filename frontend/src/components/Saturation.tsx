import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../context/AuthContext";
import { api, apiGet } from "../lib/api";
import { SchemeMatrix, type SchemeRow } from "./SchemeMatrix";

type Panel = {periods:string[]; saturation:SchemeRow[]; limitations:string[]};
const pct = (rate:number|null)=>rate==null?"Unavailable":rate.toFixed(2)+"%";
function quarterBefore(quarter:string, count:number) {
  const n=Number(quarter.slice(0,4))*4+Number(quarter.at(-1))-1-count;
  return Math.floor(n/4)+"-Q"+(n%4+1);
}

export function Saturation() {
  const {principal}=useAuth();
  const params=new URLSearchParams(location.hash.split("?")[1]);
  const [region,setRegion]=useState(principal?.assigned_state_code ?? params.get("state") ?? "");
  const [district,setDistrict]=useState(principal?.assigned_lgd_code ?? params.get("district") ?? "");
  const [quarter,setQuarter]=useState(params.get("quarter") ?? "2025-Q4");
  const [span,setSpan]=useState(12);
  const [focus,setFocus]=useState(params.get("scheme") ?? "");
  const areas=useQuery({queryKey:["geographies","DISTRICT"],queryFn:()=>api.getGeographies("DISTRICT")});
  const states=useQuery({queryKey:["geographies","STATE"],queryFn:()=>api.getGeographies("STATE")});
  const schemes=useQuery({queryKey:["schemes"],queryFn:()=>api.getSchemes()});
  const periods=useQuery({queryKey:["all-quarters"],queryFn:()=>apiGet<{period:string}[]>("/observations?periods_only=true")});
  const scheme=schemes.data?.find(s=>s.scheme_id===focus)?.scheme_id ?? schemes.data?.[0]?.scheme_id;
  const geos=areas.data ?? [];
  const pick=geos.find(d=>d.lgd_code===district);
  const state=(region && geos.some(d=>d.state_code===region) ? region : pick?.state_code) || geos[0]?.state_code || "";
  const available=geos.filter(d=>d.state_code===state);
  const code=available.find(d=>d.lgd_code===district)?.lgd_code ?? available[0]?.lgd_code;
  const options=[...new Set((periods.data ?? []).map(d=>d.period).filter(q=>/^\d{4}-Q[1-4]$/.test(q)))].sort().reverse();
  const end=options.includes(quarter) ? quarter : options[0];
  const start=end ? quarterBefore(end,span-1) : "";
  const districtOnly=!!principal?.assigned_lgd_code;
  const [level,setLevel]=useState(districtOnly || params.get("district") ? "DISTRICT" : "STATE");
  function request(kind:string, key:string|undefined){
    return {
      queryKey:["all-scheme-history",kind,key,start,end,scheme],
      enabled:Boolean(key && scheme && end && !(districtOnly && kind==="STATE")),
      queryFn:()=>apiGet<Panel>("/trends?"+new URLSearchParams({
        codes:key!,level:kind,start,end,scheme_id:scheme!,include_panel:"true",
      })),
    };
  }
  const province=useQuery(request("STATE",state));
  const local=useQuery(request("DISTRICT",code));
  const view=level==="STATE" ? province : local;
  const matrix=view.data?.saturation ?? [];
  const label=states.data?.find(g=>g.state_code===state)?.name ?? state;
  const districtName=available.find(d=>d.lgd_code===code)?.name;
  const place=level==="STATE" ? label : districtName;
  const error=[areas,states,schemes,periods,local,province].find(q=>q.isError);
  return <div className="lab min-w-0">
    <header><h1>Scheme saturation</h1>
      <p>Check district and state targets, compare quarterly KPIs and test future growth in one area.</p>
    </header>
    <div className="panel filters">
      <label>State or UT<select disabled={!!principal?.assigned_state_code} value={state} onChange={e=>{setRegion(e.target.value);setDistrict("");}}>
        {states.data?.map(g=><option key={g.lgd_code} value={g.state_code ?? g.lgd_code}>{g.name}</option>)}
        {!states.data?.some(g=>g.state_code===state) && <option value={state}>{state}</option>}
      </select></label>
      <label>District<select disabled={districtOnly} value={code ?? ""} onChange={e=>setDistrict(e.target.value)}>
        {available.map(g=><option key={g.lgd_code} value={g.lgd_code}>{g.name}</option>)}
      </select></label>
      <label>Through<select value={end ?? ""} onChange={e=>setQuarter(e.target.value)}>
        {options.map(q=><option key={q}>{q}</option>)}
      </select></label>
      <label>History<select value={span} onChange={e=>setSpan(+e.target.value)}>
        {[4,8,12].map(n=><option key={n} value={n}>{n} quarters</option>)}</select></label>
      <a className="control sm:ml-auto" href="#/trends">Compare regions over time</a>
    </div>
    {error ? <div role="alert" className="panel">Unable to load the selected coverage panel. <button className="underline" onClick={()=>void error.refetch()}>Retry</button></div>
      : !end && periods.isSuccess ? <p>No quarterly observations in this scope.</p>
      : !view.data ? <p role="status">Matching district reports…</p> : <>
        <section className="panel">
          <h2>Target check · {end}</h2>
          <p>State coverage divides the sum of covered counts by the sum eligible for that scheme. Each district counts once. Check the valid report count before interpreting partial totals.</p>
          <div className="mt-4 overflow-auto" role="region" tabIndex={0} aria-label="District and state scheme status">
            <table><thead><tr><th>Scheme</th><th>Target</th><th>{districtName}</th><th>District gap</th><th>District status</th>
              {!districtOnly && <><th>{label}</th><th>State gap</th><th>State status</th><th>Reports</th></>}</tr></thead>
              <tbody>{matrix.map(item=>{
                const town=local.data?.saturation.find(s=>s.scheme_id===item.scheme_id)?.rows[0];
                const regionRow=province.data?.saturation.find(s=>s.scheme_id===item.scheme_id)?.rows[0];
                function summary(reading:typeof town) {
                  if(reading?.rate_pct==null) return <><td>—</td><td>—</td><td>Unavailable</td></>;
                  const gap=Math.max(0,item.threshold_pct-reading.rate_pct);
                  return <><td>{pct(reading.rate_pct)}</td><td>{gap.toFixed(2)} pp</td>
                    <td><span className={reading.status==="SATURATED"?"font-medium text-teal-700":reading.status==="NEAR_SATURATION"?"text-amber-800":"text-slate-700"}>
                      {reading.status==="SATURATED"?"Saturated":reading.status==="NEAR_SATURATION"?"Near saturation":"Below target"}
                    </span></td></>;
                }
                return <tr key={item.scheme_id} className={scheme===item.scheme_id?"bg-blue-50":""}>
                  <td><button className="font-semibold text-primary underline" onClick={()=>setFocus(item.scheme_id)}>{item.scheme_id}</button></td>
                  <td>{item.threshold_pct}%</td>{summary(town)}
                  {!districtOnly && <>{summary(regionRow)}<td>{regionRow?.valid_count ?? 0}/{regionRow?.total_count ?? "—"}</td></>}
                </tr>;
              })}</tbody>
            </table>
          </div>
          <p className="mt-3">Gaps are percentage points remaining to each target. Near means within the configured margin below the target. Missing and invalid readings are excluded.</p>
        </section>
        <div className="flex flex-wrap gap-2">
          {!districtOnly && <button className="control aria-pressed:bg-blue-100" aria-pressed={level==="STATE"} onClick={()=>setLevel("STATE")}>State · {label}</button>}
          <button className="control aria-pressed:bg-blue-100" aria-pressed={level==="DISTRICT"} onClick={()=>setLevel("DISTRICT")}>District · {districtName}</button>
        </div>
        {matrix.length>1 && <SchemeMatrix key={[level,state,code,scheme,start,end].join("/")} schemes={[...matrix].sort((a,b)=>Number(b.scheme_id===scheme)-Number(a.scheme_id===scheme))} area={place ?? state}/>}
        {matrix.length<2 && <p>Two quarterly percentage schemes are required for the heatmap.</p>}
      </>}
  </div>;
}
