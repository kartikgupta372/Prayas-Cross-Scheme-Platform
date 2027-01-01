import { useState } from "react";

// Published percentages, not ratios reconstructed from rounded counts.
const coverage: [string, number | null, number][] = [
  ["Andaman and Nicobar Islands",46.02,100],
  ["Arunachal Pradesh",9.97,100],
  ["Dadra and Nagar Haveli and Daman and Diu",null,100],
  ["Goa",75.44,100],
  ["Gujarat",71.46,100],
  ["Haryana",58.08,100],
  ["Himachal Pradesh",44.64,100],
  ["Mizoram",6.91,100],
  ["Puducherry",81.33,100],
  ["Punjab",48.98,100],
  ["Telangana",29.05,100],
  ["Uttarakhand",9,97.68],
  ["Ladakh",3.48,97.58],
  ["Bihar",1.89,95.71],
  ["Nagaland",3.82,93.83],
  ["Sikkim",52.97,92.09],
  ["Lakshadweep",null,91.45],
  ["Uttar Pradesh",1.93,90.84],
  ["Maharashtra",33,90.19],
  ["Tamil Nadu",17.37,89.37],
  ["Karnataka",24.2,86.4],
  ["Tripura",3.26,86.22],
  ["Meghalaya",0.7,83.17],
  ["Assam",1.54,81.65],
  ["Chhattisgarh",6.4,81.64],
  ["Jammu and Kashmir",29.89,81.22],
  ["Manipur",5.74,79.6],
  ["Odisha",3.51,77.13],
  ["Andhra Pradesh",32.18,74.31],
  ["Madhya Pradesh",12.13,72.52],
  ["Rajasthan",10.9,57.55],
  ["West Bengal",1.22,56.45],
  ["Jharkhand",5.52,55.09],
  ["Kerala",23.51,54.77],
];

export function OfficialWater() {
  const [search, setSearch] = useState("");
  const [order, setOrder] = useState("coverage");
  const rows = coverage.filter(([name]) => name.toLowerCase().includes(search.trim().toLowerCase()))
    .sort(([a,x,y],[b,u,v]) => order==="name" ? a.localeCompare(b) :
      order==="change" ? (x===null ? (u===null ? a.localeCompare(b) : 1) : u===null ? -1 : (v-u)-(y-x)) : y-v);
  return <section className="panel space-y-4">
    <h2>Jal Jeevan Mission | Official state readings</h2>
    <p>Share of rural households with tap water supply. India reported 81.37% on 3 December 2025. These published figures stay separate from synthetic district comparisons.</p>
    <div className="filters">
      <label>Find state or UT<input type="search" value={search} onChange={e=>setSearch(e.target.value)}/></label>
      <label>Order by<select value={order} onChange={e=>setOrder(e.target.value)}>
        <option value="coverage">Highest coverage</option><option value="change">Largest increase</option><option value="name">Name</option>
      </select></label>
      <p>{rows.length} of {coverage.length} reporting states and UTs</p>
    </div>
    <div className="overflow-auto max-h-96" tabIndex={0} role="region" aria-label="Official rural tap coverage">
      <table><thead className="sticky top-0 z-10"><tr><th>State or UT</th><th>15 Aug 2019</th><th>3 Dec 2025</th><th>Change (pp)</th></tr></thead>
      <tbody>{rows.map(([name,base,current])=><tr key={name}>
        <td>{name}</td><td>{base === null ? "Unreported" : base.toFixed(2)+"%"}</td>
        <td><div className="flex items-center gap-3">
          <div aria-hidden="true" className="h-2 w-32 rounded bg-slate-100"><div className="h-full rounded bg-teal-600" style={{width:current+"%"}}/></div>
          {current.toFixed(2)}%</div></td>
        <td>{base === null ? "Unavailable" : (current-base).toFixed(2)}</td>
      </tr>)}</tbody></table>
      {!rows.length && <p role="status">No matching state or UT.</p>}
    </div>
    <p>Source: <a className="underline" href="https://www.pib.gov.in/PressReleasePage.aspx?PRID=2200339&lang=1&reg=3" target="_blank" rel="noreferrer">JJM-IMIS via Press Information Bureau, annexure</a>. Changes subtract the two published percentages. Delhi and Chandigarh have no rural population in this table.</p>
  </section>;
}
