import { useState } from "react";
import { ExternalLink, Image as ImageIcon, FileText, Info, Layers3 } from "lucide-react";

const nicAssets = [
  {
    title: "Journey of PRAYAS",
    type: "Timeline graphic",
    description: "Public milestone timeline, from initial conceptualization through scheme expansion.",
    url: "https://cdnbbsr.s3waas.gov.in/s3dcf6070a4ab7f3afbfd2809173e0824b/uploads/2024/11/20241105127158177.png",
  },
  {
    title: "Real-time performance management",
    type: "Dashboard reference",
    description: "Public NIC illustration describing performance monitoring and regional leaders/laggards.",
    url: "https://cdnbbsr.s3waas.gov.in/s3dcf6070a4ab7f3afbfd2809173e0824b/uploads/2024/11/20241105196468978.png",
  },
  {
    title: "Data transfer through APIs",
    type: "Process icon",
    description: "Public diagram for scheme data transfer from departments through APIs.",
    url: "https://cdnbbsr.s3waas.gov.in/s3dcf6070a4ab7f3afbfd2809173e0824b/uploads/2025/01/20250129768367532.svg",
  },
  {
    title: "Data quality check",
    type: "Process icon",
    description: "Public diagram for data-quality checks in the data-to-insight journey.",
    url: "https://cdnbbsr.s3waas.gov.in/s3dcf6070a4ab7f3afbfd2809173e0824b/uploads/2025/01/202501291941116927.svg",
  },
  {
    title: "Analytics",
    type: "Process icon",
    description: "Public diagram for the analytics stage.",
    url: "https://cdnbbsr.s3waas.gov.in/s3dcf6070a4ab7f3afbfd2809173e0824b/uploads/2025/01/202501291208674295.svg",
  },
  {
    title: "Data processing",
    type: "Process icon",
    description: "Public diagram for data processing before dashboard visualization.",
    url: "https://cdnbbsr.s3waas.gov.in/s3dcf6070a4ab7f3afbfd2809173e0824b/uploads/2025/01/202501291743899022.svg",
  },
  {
    title: "Visualization dashboard",
    type: "Process icon",
    description: "Public diagram for the PRAYAS visualization dashboard stage.",
    url: "https://cdnbbsr.s3waas.gov.in/s3dcf6070a4ab7f3afbfd2809173e0824b/uploads/2025/01/202501291968053689.svg",
  },
  {
    title: "Access through Parichay",
    type: "Process icon",
    description: "Public diagram describing identity-based access to PRAYAS.",
    url: "https://cdnbbsr.s3waas.gov.in/s3dcf6070a4ab7f3afbfd2809173e0824b/uploads/2025/01/202501291157399757.svg",
  },
  {
    title: "Parichay authentication",
    type: "Authentication reference",
    description: "Public NIC illustration for the authentication layer. This is a reference only; it is not an integration credential or login screen.",
    url: "https://cdnbbsr.s3waas.gov.in/s3dcf6070a4ab7f3afbfd2809173e0824b/uploads/2024/11/20241105923535068.png",
  },
  {
    title: "Analyze scheme performance",
    type: "Analyst workflow reference",
    description: "Public illustration describing how policy and implementation users inspect parameters across locations and time.",
    url: "https://cdnbbsr.s3waas.gov.in/s3dcf6070a4ab7f3afbfd2809173e0824b/uploads/2024/11/20241105283514168.png",
  },
];

function ReferenceCard({ asset }: { asset: (typeof nicAssets)[number] }) {
  const [imageFailed, setImageFailed] = useState(false);
  return (
    <article className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex h-48 items-center justify-center bg-slate-50 p-3">
        {!imageFailed ? (
          <img
            src={asset.url}
            alt={asset.title + " — public reference from the NIC PRAYAS page"}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="max-h-full max-w-full object-contain"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <div className="max-w-xs text-center">
            <ImageIcon size={26} className="mx-auto text-slate-400" />
            <p className="mt-2 text-[12px] font-semibold text-slate-600">Image preview unavailable</p>
            <p className="mt-1 text-[10px] text-slate-500">Open the NIC-hosted original using the link below.</p>
          </div>
        )}
      </div>
      <div className="p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-semibold text-blue-800">{asset.type}</span>
          <a href={asset.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#367FC4] hover:underline">Open original <ExternalLink size={11} /></a>
        </div>
        <h3 className="mt-3 text-[14px] font-semibold text-[#14243A]">{asset.title}</h3>
        <p className="mt-1 text-[11px] leading-5 text-slate-500">{asset.description}</p>
      </div>
    </article>
  );
}


export function PrayasReferenceGalleryView() {
  return (
    <div className="space-y-5">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#367FC4]">Source library · public reference assets</p>
        <h1 className="mt-1 text-[27px] font-semibold tracking-tight text-[#14243A]">PRAYAS visual reference library</h1>
        <p className="mt-1 max-w-3xl text-[13px] leading-6 text-slate-500">
          Public images linked from the National Informatics Centre's PRAYAS project page. Use them to understand the original product journey and presentation language; the new dashboard components in this repository are independently built and editable.
        </p>
      </div>

      <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-[12px] leading-5 text-amber-950">
        <Info size={18} className="mt-0.5 shrink-0" />
        <div>
          <strong>Reference and access limitation</strong>
          <p className="mt-1">These are the public illustrations linked on the NIC PRAYAS project page. The full PRAYAS interactive portal at prayas.nic.in is a separate service and was not publicly readable through this build session. Authenticated charts, live tables and restricted data are not copied here. Use an authorized account or approved data export/API for those materials. The source images remain hosted by NIC; this page hotlinks them rather than republishing local copies.</p>
        </div>
      </div>


      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.25fr_0.75fr]">
        <article className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 px-4 py-3">
            <div className="flex items-center gap-2 text-[#14243A]"><FileText size={17} /><h2 className="text-[14px] font-semibold">Historical PRAYAS dashboard examples · April 2021</h2></div>
            <p className="mt-1 text-[11px] leading-5 text-slate-500">The NIC Informatics article contains a collage of scheme dashboards: a state map and grouped bars for Deen Dayal Upadhyaya Grameen Kaushalya Yojana, a Beti Bachao Beti Padhao sex-ratio KPI/map, and an MGNREGA dashboard.</p>
          </div>
          <iframe
            title="NIC Informatics PRAYAS article — historical dashboard examples"
            src="https://informatics.nic.in/uploads/pdfs/0647ac9d_23_26_eps_prayas_compressed.pdf#page=4&view=FitH"
            className="h-[460px] w-full bg-slate-100"
            loading="lazy"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-4 py-3 text-[11px]">
            <span className="text-slate-500">Historical reference only · figures and interface may have changed</span>
            <a href="https://informatics.nic.in/uploads/pdfs/0647ac9d_23_26_eps_prayas_compressed.pdf#page=4" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-[#367FC4] hover:underline">Open PDF page 4 <ExternalLink size={12} /></a>
          </div>
        </article>
        <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-[#14243A]"><Layers3 size={18} /><h2 className="text-[14px] font-semibold">Public portal snapshot</h2></div>
          <p className="mt-2 text-[11px] leading-5 text-slate-500">The publicly indexed PRAYAS homepage showed the following counters when checked on 29 December 2026. They are reference snapshots, not the synthetic counts in this prototype.</p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {[
              ["7", "Sectors"],
              ["61", "Ministries & departments"],
              ["197", "Schemes"],
              ["1,261", "Indicators"],
            ].map(([value, label]) => (
              <div key={label} className="rounded-lg bg-slate-50 p-3">
                <p className="text-[22px] font-semibold tracking-tight text-[#14243A]">{value}</p>
                <p className="mt-1 text-[10px] leading-4 text-slate-500">{label}</p>
              </div>
            ))}
          </div>
          <a href="https://prayas.nic.in/" target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-2 text-[12px] font-semibold text-[#367FC4] hover:underline">Open PRAYAS portal <ExternalLink size={13} /></a>
          <p className="mt-3 text-[10px] leading-5 text-slate-400">Homepage counters are time-sensitive and should be fetched from an authorized source before production use.</p>
        </article>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {nicAssets.map((asset) => <ReferenceCard key={asset.title} asset={asset} />)}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-[#14243A]"><FileText size={18} /><h2 className="text-[15px] font-semibold">NIC Informatics PRAYAS article</h2></div>
          <p className="mt-2 text-[12px] leading-5 text-slate-500">The 2021 article includes historical PRAYAS dashboard and workflow examples, including overview, scheme/KPI monitoring, maps, time-series, thematic and multi-dimensional dashboard descriptions. Its numbers are historical, not current portal counters.</p>
          <a href="https://informatics.nic.in/uploads/pdfs/0647ac9d_23_26_eps_prayas_compressed.pdf" target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-2 text-[12px] font-semibold text-[#367FC4] hover:underline">Open NIC Informatics PDF <ExternalLink size={13} /></a>
        </article>
        <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-[#14243A]"><Layers3 size={18} /><h2 className="text-[15px] font-semibold">Original PRAYAS sources</h2></div>
          <p className="mt-2 text-[12px] leading-5 text-slate-500">The official NIC project page documents aggregated anonymous KPI data, API-based transfer, data quality checks, LGD standardization, onboarding, analytics, visualization and Parichay authentication.</p>
          <a href="https://www.nic.gov.in/project/prayas/" target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-2 text-[12px] font-semibold text-[#367FC4] hover:underline">Open NIC PRAYAS page <ExternalLink size={13} /></a>
        </article>
      </div>

      <p className="text-[10px] leading-5 text-slate-500">Source assets are displayed for product research and traceability. Confirm applicable permissions and attribution requirements before bundling or rehosting them in a production deployment.</p>
    </div>
  );
}
