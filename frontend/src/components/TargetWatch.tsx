import { useState } from "react";
import type { DistrictSaturation, SaturationReport } from "../lib/types";
import { useAuth } from "../context/AuthContext";
import { ArrowUpRight } from "lucide-react";

const fmt = (value:number) => String(Number(value.toFixed(2)));
const signed = (value:number) => (value > 0 ? "+" : "") + value.toFixed(2) + " pp";
type Reading = DistrictSaturation & { coverage_pct: number };

function valid(row: DistrictSaturation): row is Reading {
  return row.coverage_pct !== null && row.coverage_pct >= 0 && row.coverage_pct <= 100 &&
    row.is_saturated !== null && !row.data_flags.length;
}

export function TargetWatch({report, names}: {report:SaturationReport; names:Map<string,string>}) {
  const { principal } = useAuth();
  const [reference,setReference] = useState("state");
  const [filter,setFilter] = useState("");
  const [riskCount,setRiskCount] = useState(5);
  const [leaderCount,setLeaderCount] = useState(5);
  const [selected,setSelected] = useState("");
  const local = !!principal?.assigned_state_code || !!principal?.assigned_lgd_code;
  const scoped = !!principal?.assigned_lgd_code;
  const useCountry = !local && reference === "national";
  const validRows = report.districts.filter(valid);
  const groups = new Map<string,number[]>();
  for (const row of validRows) {
    const code = row.state_code ?? "";
    if (!groups.has(code)) groups.set(code,[]);
    groups.get(code)!.push(row.coverage_pct);
  }
  const means = new Map([...groups].map(([key,values])=>[key, values.reduce((a,b)=>a+b,0)/values.length]));
  const query = filter.trim().toLowerCase();
  const rows = validRows.filter(row => [row.district_name,row.lgd_code,names.get(row.state_code ?? "")].join(" ").toLowerCase().includes(query))
    .sort((a,b) => a.coverage_pct-b.coverage_pct || a.district_name.localeCompare(b.district_name));
  const benchmark = (row:Reading) => useCountry ? report.national_benchmark_pct : means.get(row.state_code ?? "") ?? null;
  const risk = rows.filter(row => !row.is_saturated);
  const leaders = rows.filter(row => {
    const mean = benchmark(row);
    return mean !== null && row.coverage_pct > mean && (row.is_saturated || row.saturation_status === "NEAR_SATURATION");
  }).reverse();
  const district = report.districts.find(row => row.lgd_code===selected);
  const display = district ?? risk[0] ?? rows[0] ?? report.districts[0];
  const selectedMean = display && valid(display) && !scoped ? benchmark(display) : null;
  const referenceName = scoped ? "Visible" : useCountry ? "National" : "State";
  function listing(list:Reading[], leadersOnly:boolean) {
    const limit = leadersOnly ? leaderCount : riskCount;
    const more = leadersOnly ? setLeaderCount : setRiskCount;
    return <section className="min-w-0 overflow-hidden rounded-xl border bg-card">
      <div className="border-b px-4 py-4">
        <h3 className="font-semibold">{leadersOnly ? "Above mean · near or at target" : "Lowest coverage below target"} ({list.length})</h3>
        <p className="mt-1 text-xs text-muted-foreground">{leadersOnly ? "Highest first · lead over mean" : "Lowest first · shortfall to mean"}</p>
      </div>
      {list.slice(0,limit).map(row=>{
        const mean=benchmark(row);
        const gap = Math.max(0,row.saturation_threshold_pct-row.coverage_pct);
        return <button type="button" onClick={()=>setSelected(row.lgd_code)} key={row.lgd_code}
          aria-pressed={display===row} className="grid w-full grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-1 border-b px-4 py-3 text-left text-sm hover:bg-slate-50 aria-pressed:bg-blue-50">
          <strong className="truncate font-medium">{row.district_name}</strong>
          <b className="tabular-nums">{fmt(row.coverage_pct)}%</b>
          <span className={leadersOnly ? "text-teal-700" : "text-rose-700"}>{leadersOnly ? row.is_saturated ? "Saturated" : "Near" : row.risk_level}</span>
          <span className="truncate text-xs text-slate-500">{names.get(row.state_code ?? "") ?? row.state_code}</span>
          <span className="text-xs text-slate-600">{mean === null ? "—" : signed(row.coverage_pct-mean)}</span>
          <span className="text-xs text-slate-600">{fmt(gap)} pp left</span>
        </button>;
      })}
      {!list.length && <p className="p-4 text-sm text-muted-foreground">No qualifying reports for this selection.</p>}
      {list.length>5 && <button type="button" className="m-3 text-sm font-medium text-primary underline" onClick={()=>more(limit===5 ? list.length : 5)}>
        {limit===5 ? "Show all "+list.length : "Show first five"}</button>}
    </section>;
  }

  return <section aria-label="Saturation watch" className="space-y-4">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h2 className="text-xl font-semibold tracking-tight">Saturation watch</h2>
        <p className="text-sm text-muted-foreground">{report.scheme_id} · {report.period} · {report.saturation_threshold_pct}% target</p>
      </div>
      <a className="inline-flex items-center gap-1 text-sm font-semibold text-primary" href={"#/trends?"+new URLSearchParams({scheme:report.scheme_id,end:report.period,state:report.scope_state_code ?? ""})}>Compare growth <ArrowUpRight size={16}/></a>
    </div>
    <div className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-4">
      <label className="grid w-full gap-1 text-xs font-medium sm:w-auto">Check a district
        <select value={display?.lgd_code ?? ""} className="max-w-full rounded-lg border bg-white p-2 text-sm" onChange={e=>setSelected(e.target.value)}>
          {report.districts.map(row=><option key={row.lgd_code} value={row.lgd_code}>{row.district_name} · {row.state_code}</option>)}
        </select>
      </label>
      {display && <div aria-live="polite" className="min-w-0 text-sm">
        <strong>{display.district_name} · {valid(display) ? (display.is_saturated ? "Saturated" : display.saturation_status==="NEAR_SATURATION" ? "Near saturation" : "Below saturation") : "Under review"}</strong>
        <p className="mt-1 text-xs text-slate-600">{display.coverage_pct !== null ? fmt(display.coverage_pct)+"% reported" : "No usable reading"}
          {valid(display) && " · " + fmt(Math.max(0,display.saturation_threshold_pct-display.coverage_pct))+" pp to target"}</p>
        {display && valid(display) && selectedMean !== null && <p className="mt-1 text-xs text-slate-600">
          {referenceName} mean {fmt(selectedMean)}% · {signed(display.coverage_pct - selectedMean)}
          {selectedMean > 0 && " ("+(100*(display.coverage_pct-selectedMean)/selectedMean).toFixed(2)+"% relative to the mean)"}
        </p>}
      </div>}
      <a className="ml-auto text-sm font-semibold text-primary underline" href={"#/saturation?"+new URLSearchParams({district:display?.lgd_code ?? "",quarter:report.period,scheme:report.scheme_id})}>Check all schemes</a>
    </div>
    {!scoped && <><div className="flex flex-wrap items-end gap-3">
      <label className="grid gap-1 text-xs font-medium">Find in both lists<input type="search" className="rounded-lg border bg-card p-2 text-sm" value={filter} placeholder="District, state or code" onChange={e=>setFilter(e.target.value)}/></label>
      <label className="grid gap-1 text-xs font-medium">Compare against<select disabled={local} className="rounded-lg border bg-card p-2 text-sm" value={reference} onChange={e=>setReference(e.target.value)}>
        <option value="state">Own state mean</option>{!local && <option value="national">National district mean</option>}
      </select></label>
      <span className="text-xs text-slate-600">{referenceName} mean · each valid district counts once</span>
    </div>
    <div className="grid min-w-0 gap-4 xl:grid-cols-2">{listing(risk,false)}{listing(leaders,true)}</div>
    <details className="text-xs leading-5 text-muted-foreground"><summary className="cursor-pointer font-medium">Risk bands and benchmarks</summary>
      Risk measures target shortfall. Critical starts at 25 pp, high at 10 pp and moderate below 10 pp. The signed difference is coverage minus the selected mean. Rankings use reported values between 0 and 100 only. The national mean uses the full accessible demo sample, even when one state is selected.
    </details></>}
  </section>;
}
