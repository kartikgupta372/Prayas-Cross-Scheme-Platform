import { useEffect, useRef } from "react";
import { X } from "lucide-react";

const steps: Record<string, string[]> = {
  home: [
    "Choose a scheme, reporting quarter and state. Click a colour band to narrow the district rankings.",
    "Choose the state or national district mean in the saturation panel. A positive shortfall shows how many percentage points a district needs to catch up.",
    "Open a district to compare its scheme targets. Missing readings, display estimates and outliers stay out of rankings.",
  ],
  schemes: [
    "Choose a primary scheme, quarter and comparison scheme. Check whether the KPIs allow direct comparison.",
    "Use district search and coverage limits to filter the chart and table together. Select a district to check the reported counts.",
    "Adjust the forecast slope and watch level. The scenario uses the available history and does not update the source.",
  ],
  states: [
    "Choose a state first, then the primary and comparison schemes.",
    "Sort by the target gap. Compare the reported percentage with the state reference and inspect missing readings before ranking.",
    "Select a district to explore forecasts. Open Compare regions to see a different state alongside this one.",
  ],
  trends: [
    "Choose a scheme and switch between states and districts. Put the comparison area first, then add peers.",
    "Select the first and last quarters. The same districts must have usable readings throughout the comparison.",
    "Choose the comparison reference and a peer below the growth bars. Compare the count and eligible-base effects, then vary the projected count pace. This helps explain the arithmetic, not policy impact.",
  ],
  saturation: [
    "Select a state and district. Each scheme uses its own indicator, eligible population and threshold.",
    "Read the district and state columns against the target marker. Target minus reported coverage is the remaining gap in percentage points, floored at zero.",
    "Pick A and B, then choose Selected pair. Hover a square or expand exact readings. Move the pace slider to project A. Change the geographic level to see the selected state or district.",
  ],
  districts: [
    "Select the scheme, geography and quarter. Order districts by coverage or isolate flagged records.",
    "Select a bar for the reporting history, source and peer group. The marker is the median of valid districts in scope.",
    "Export the filtered rows. Group labels describe similar reported percentages and cannot establish impact.",
  ],
  benchmarks: [
    "Set the minimum weight coverage and weights. Each slot identifies its unit and scheme.",
    "Sort the district scores and inspect the evidence for each slot. Unavailable slots reduce the usable weight.",
    "Compare peers with shared evidence. Keep gaps in their own beneficiary units.",
  ],
  evaluation: [
    "Choose a scheme. Check how many series have enough quarterly history.",
    "Compare trend errors with persistence, which carries the last observation forward.",
    "Review the number of held-out periods and exclusions before relying on projections.",
  ],
  comparison: [
    "Choose schemes A and B and a common quarter. Check the matched report count.",
    "Choose a state to inspect its districts, or search across all accessible districts.",
    "Swap the pair to reverse the direction of a permitted gap. Different denominators may rule out subtraction.",
  ],
  relationships: [
    "Focus on a scheme and move the minimum similarity filter.",
    "Select a pair, inspect the evidence, then open its joint KPI history to compare quarterly readings.",
    "Authorized reviewers can record a decision and notes. The score cannot establish shared beneficiaries.",
  ],
  quality: [
    "Choose a scheme, region and quarter. Compare valid reports against the expected count.",
    "Filter for exceptions. Distinguish overdue reports from first-time missing data, duplicates and flagged readings.",
    "Check the source versions before requesting corrections.",
  ],
  catalog: [
    "Search the official Jal Jeevan Mission snapshot by state or UT. This public table stays separate from the pilot data.",
    "Use catalog search and the KPI dictionary to check numerator, denominator and unit.",
    "Apply a quarter to the observation register. Toggle quality issues and inspect the source and version.",
  ],
  submissions: [
    "Enter a source and a new dataset version. Stage rows using the supplied format.",
    "Inspect validation messages. Another authorized reviewer must check the rows and record a decision.",
    "Check the published results and audit history. Never upload personal information to this demo.",
  ],
  onboarding: [
    "Enter the scheme ID, source, scope and primary quarterly KPI definitions.",
    "Preview and check the denominator, beneficiary unit and threshold before confirming.",
    "Registration creates synthetic metadata only. Stage observations separately in Data review.",
  ],
  settings: [
    "Choose a user and verify the role and geographic assignment.",
    "Grant only the dataset actions required. Editing permissions cannot expand the geographic scope.",
    "Save, review the audit entry and verify the restricted account independently.",
  ],
};

export function Guide({ page, title, close }: { page: string; title: string; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog ref={ref} aria-labelledby="guide-title" className="m-auto max-h-[85svh] w-[min(92vw,460px)] rounded-2xl bg-white p-6 text-slate-900 shadow-xl backdrop:bg-slate-900/45"
    onCancel={close} onClick={e=>{if(e.target===e.currentTarget)close();}}>
    <div className="flex items-center justify-between gap-4">
      <h2 className="text-xl font-semibold tracking-tight" id="guide-title">{title} guide</h2>
      <button aria-label="Close guide" className="rounded-lg border p-2" onClick={close}><X size={17}/></button>
    </div>
    <ol className="my-5 grid gap-4 text-sm leading-6 text-slate-700">
      {steps[page]?.map((step,i)=><li key={step} className="flex gap-3">
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-blue-50 font-semibold text-blue-800">{i+1}</span>
        {step}
      </li>)}
    </ol>
    <p className="border-t pt-4 text-xs leading-5 text-slate-500">pp = percentage points. A rise from 80% to 85% is 5 pp. The pilot uses synthetic district observations.</p>
  </dialog>;
}
