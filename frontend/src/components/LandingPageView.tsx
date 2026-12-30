import {
  Activity,
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Database,
  GitCompare,
  Layers3,
  MapPinned,
  Network,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { Link } from "@tanstack/react-router";

const capabilities = [
  {
    icon: BarChart3,
    title: "Understand scheme performance",
    description:
      "Explore scheme indicators, achievement trends and reporting-period changes with definitions and units kept in view.",
    label: "PRAYAS core",
    tone: "lavender",
  },
  {
    icon: MapPinned,
    title: "Compare regions with context",
    description:
      "Move from national and State/UT views to district-level patterns wherever the source data supports that granularity.",
    label: "Geographic analysis",
    tone: "peach",
  },
  {
    icon: Layers3,
    title: "Explore schemes and KPIs",
    description:
      "Find scheme objectives, ministries, target populations, eligibility summaries and indicator definitions in one place.",
    label: "Scheme discovery",
    tone: "mint",
  },
  {
    icon: GitCompare,
    title: "Check before comparing",
    description:
      "Assess units, denominators, beneficiary groups, geography and time periods before making numerical comparisons.",
    label: "KPI compatibility",
    tone: "lavender",
  },
  {
    icon: Network,
    title: "Investigate scheme relationships",
    description:
      "Explore candidate connections between schemes and inspect their matched indicators, evidence and analytical limitations.",
    label: "Cross-scheme intelligence",
    tone: "peach",
  },
  {
    icon: ClipboardCheck,
    title: "Find gaps and data issues",
    description:
      "Review potential coverage gaps, missing observations, unusual values and records that need administrative validation.",
    label: "Gap & quality analysis",
    tone: "mint",
  },
];

const workflow = [
  {
    number: "01",
    title: "Connect approved data",
    text: "Bring together authorized scheme data, source metadata, reporting periods and geographic identifiers.",
  },
  {
    number: "02",
    title: "Validate the indicators",
    text: "Check completeness, units, denominators, eligibility definitions and geographic consistency.",
  },
  {
    number: "03",
    title: "Explore and compare",
    text: "Review scheme performance, compare compatible indicators and investigate regional variation.",
  },
  {
    number: "04",
    title: "Review the evidence",
    text: "Understand assumptions, context and model limitations before using an insight for further action.",
  },
];

const trustPoints = [
  {
    icon: Database,
    title: "Traceable by design",
    text: "Every metric should carry its source, period, geography, unit and definition.",
  },
  {
    icon: ShieldCheck,
    title: "Access with boundaries",
    text: "Views and data operations are designed around authorized roles and geographic scope.",
  },
  {
    icon: CheckCircle2,
    title: "Careful interpretation",
    text: "Missing data is not zero. Similarity is not impact. Correlation is not causation.",
  },
];

function MiniBar({ height, label }: { height: string; label: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-end gap-2">
      <div className="flex h-24 w-full items-end rounded-t-md bg-[#F0ECFB] px-1.5">
        <div className="w-full rounded-t-sm bg-gradient-to-t from-[#491BCE] to-[#9D80F2]" style={{ height }} />
      </div>
      <span className="text-[9px] text-slate-400">{label}</span>
    </div>
  );
}

function DashboardPreview() {
  return (
    <div className="relative mx-auto w-full max-w-[570px]">
      <div className="absolute -right-5 -top-6 h-32 w-32 rounded-full bg-[#C9B5FC]/60 blur-2xl" />
      <div className="absolute -bottom-7 -left-6 h-32 w-32 rounded-full bg-[#EAC8AC]/60 blur-2xl" />
      <div className="relative overflow-hidden rounded-[22px] border border-white/80 bg-white p-3 shadow-[0_30px_80px_rgba(49,31,92,0.16)] sm:p-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#14243A] text-[12px] font-black text-white">P</div>
            <div>
              <p className="text-[11px] font-bold text-[#16151C]">Scheme overview</p>
              <p className="text-[9px] text-slate-400">Analyst workspace preview</p>
            </div>
          </div>
          <span className="rounded-full bg-[#F3EFFD] px-2.5 py-1 text-[9px] font-semibold text-[#491BCE]">Illustrative UI</span>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[12px] font-semibold text-[#16151C]">Regional performance</p>
            <p className="mt-0.5 text-[9px] text-slate-400">Compare reported indicators by geography</p>
          </div>
          <div className="flex gap-1.5">
            <span className="rounded-md border border-slate-200 px-2 py-1 text-[8px] text-slate-500">State / UT</span>
            <span className="rounded-md border border-slate-200 px-2 py-1 text-[8px] text-slate-500">Period</span>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          {[
            { label: "Scheme KPIs", value: "Overview", tint: "bg-[#F0ECFB]", color: "text-[#491BCE]" },
            { label: "Regional view", value: "Compare", tint: "bg-[#FFF1E8]", color: "text-[#A85D2C]" },
            { label: "Data quality", value: "Review", tint: "bg-[#EAF6F0]", color: "text-[#23845D]" },
          ].map((item) => (
            <div key={item.label} className="rounded-xl border border-slate-100 p-2.5 sm:p-3">
              <span className={"inline-block rounded-md px-1.5 py-1 text-[8px] font-semibold " + item.tint + " " + item.color}>{item.label}</span>
              <p className="mt-2 text-[11px] font-bold text-[#16151C] sm:text-[12px]">{item.value}</p>
              <p className="mt-0.5 text-[8px] text-slate-400">Explore details</p>
            </div>
          ))}
        </div>

        <div className="mt-3 grid grid-cols-[1.2fr_0.8fr] gap-2">
          <div className="rounded-xl border border-slate-100 p-3">
            <div className="flex items-center justify-between">
              <p className="text-[9px] font-semibold text-[#16151C]">Indicator trend</p>
              <TrendingUp size={13} className="text-[#491BCE]" />
            </div>
            <div className="mt-3 flex h-28 items-end gap-2">
              <MiniBar height="38%" label="Q1" />
              <MiniBar height="55%" label="Q2" />
              <MiniBar height="49%" label="Q3" />
              <MiniBar height="72%" label="Q4" />
              <MiniBar height="86%" label="Q5" />
            </div>
            <p className="mt-1 text-[8px] text-slate-400">Illustrative trend shape · no official values</p>
          </div>
          <div className="rounded-xl border border-slate-100 p-3">
            <p className="text-[9px] font-semibold text-[#16151C]">Analysis checks</p>
            <div className="mt-3 space-y-3">
              {[
                { name: "Unit match", color: "bg-emerald-500", width: "w-full" },
                { name: "Geography", color: "bg-emerald-500", width: "w-full" },
                { name: "Denominator", color: "bg-amber-500", width: "w-2/3" },
              ].map((item) => (
                <div key={item.name}>
                  <div className="mb-1 flex justify-between text-[8px] text-slate-500"><span>{item.name}</span><span>{item.width === "w-2/3" ? "Review" : "Checked"}</span></div>
                  <div className="h-1.5 rounded-full bg-slate-100"><div className={"h-1.5 rounded-full " + item.color + " " + item.width} /></div>
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-lg bg-[#F6F3FE] p-2">
              <p className="text-[8px] font-semibold text-[#491BCE]">Analyst note</p>
              <p className="mt-1 text-[8px] leading-4 text-slate-500">Review KPI definitions before comparison.</p>
            </div>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between rounded-lg bg-[#F8F7FB] px-3 py-2">
          <span className="text-[8px] text-slate-500">Source · Geography · Period · Definition</span>
          <span className="inline-flex items-center gap-1 text-[8px] font-semibold text-[#491BCE]"><CheckCircle2 size={10} /> Traceable view</span>
        </div>
      </div>
      <div className="relative ml-auto mt-3 flex w-fit items-center gap-2 rounded-xl border border-white bg-white/90 px-3 py-2 shadow-lg">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#F0ECFB] text-[#491BCE]"><Network size={14} /></span>
        <div>
          <p className="text-[9px] font-semibold text-[#16151C]">Cross-scheme intelligence</p>
          <p className="text-[8px] text-slate-400">Relationship evidence · gap analysis</p>
        </div>
      </div>
    </div>
  );
}

export function LandingPageView() {
  return (
    <div className="min-h-screen bg-[#FCFBFE] text-[#17151D]">
      <header className="sticky top-0 z-30 border-b border-[#EAE6F2] bg-[#FCFBFE]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-4 px-5 py-3.5 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#14243A] text-[14px] font-black text-white shadow-sm">P</span>
            <span>
              <span className="block text-[14px] font-bold tracking-tight text-[#17151D]">PRAYAS</span>
              <span className="block text-[8px] font-semibold uppercase tracking-[0.13em] text-slate-400">Scheme intelligence</span>
            </span>
          </Link>
          <nav className="hidden items-center gap-7 md:flex">
            <a href="#platform" className="text-[11px] font-medium text-slate-600 transition hover:text-[#491BCE]">Platform</a>
            <a href="#capabilities" className="text-[11px] font-medium text-slate-600 transition hover:text-[#491BCE]">Capabilities</a>
            <a href="#workflow" className="text-[11px] font-medium text-slate-600 transition hover:text-[#491BCE]">How it works</a>
            <Link to="/visual-references" className="text-[11px] font-medium text-slate-600 transition hover:text-[#491BCE]">Resources</Link>
          </nav>
          <Link to="/dashboard" className="inline-flex items-center gap-2 rounded-full bg-[#491BCE] px-4 py-2.5 text-[10px] font-semibold text-white shadow-sm transition hover:bg-[#3813AD] sm:text-[11px]">
            Open workspace <ArrowRight size={13} />
          </Link>
        </div>
      </header>

      <main>
        <section id="platform" className="overflow-hidden bg-[#ECE8F9]">
          <div className="mx-auto grid max-w-[1240px] items-center gap-9 px-5 py-12 md:py-16 lg:grid-cols-[0.94fr_1.06fr] lg:px-8 lg:py-20">
            <div className="relative z-10">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#C9B5FC] bg-white/60 px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.13em] text-[#491BCE]">
                <Sparkles size={12} /> PRAYAS-aligned analytics platform
              </span>
              <h1 className="mt-6 max-w-[620px] text-[36px] font-semibold leading-[1.08] tracking-[-0.045em] text-[#111016] sm:text-[44px] lg:text-[54px]">
                See the bigger picture behind every scheme.
              </h1>
              <p className="mt-5 max-w-[520px] text-[13px] leading-7 text-[#5B5668] sm:text-[14px]">
                Bring scheme indicators, regional performance and data-quality
                signals into one analytical workspace. Explore what the numbers
                show, understand how measures relate and review the evidence
                behind every insight.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link to="/dashboard" className="inline-flex items-center gap-2 rounded-full bg-[#491BCE] px-5 py-3 text-[11px] font-semibold text-white shadow-md shadow-[#491BCE]/15 transition hover:-translate-y-0.5 hover:bg-[#3813AD]">
                  Explore analyst workspace <ArrowRight size={14} />
                </Link>
                <a href="#capabilities" className="inline-flex items-center gap-2 rounded-full border border-[#B9A9E7] bg-white/55 px-5 py-3 text-[11px] font-semibold text-[#2A2634] transition hover:bg-white">
                  Discover the platform <ChevronDown size={14} />
                </a>
              </div>
              <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-[10px] text-[#6D6878]">
                <span className="inline-flex items-center gap-1.5"><CheckCircle2 size={12} className="text-[#23845D]" /> KPI-aware comparisons</span>
                <span className="inline-flex items-center gap-1.5"><CheckCircle2 size={12} className="text-[#23845D]" /> Geographic analysis</span>
                <span className="inline-flex items-center gap-1.5"><CheckCircle2 size={12} className="text-[#23845D]" /> Explainable insights</span>
              </div>
            </div>
            <DashboardPreview />
          </div>
        </section>

        <section className="border-b border-[#EEEAF5] bg-white">
          <div className="mx-auto grid max-w-[1240px] gap-4 px-5 py-5 sm:grid-cols-3 lg:px-8">
            {[
              { icon: Layers3, title: "Scheme-level monitoring", text: "Read indicators in their scheme context." },
              { icon: MapPinned, title: "Regional comparison", text: "Explore performance across available geographies." },
              { icon: Network, title: "Cross-scheme analysis", text: "Investigate connections with supporting evidence." },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="flex items-center gap-3 border-[#EEEAF5] px-1 sm:border-r sm:last:border-r-0 sm:px-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F0ECFB] text-[#491BCE]"><Icon size={18} /></span>
                  <div>
                    <p className="text-[11px] font-semibold text-[#211D2A]">{item.title}</p>
                    <p className="mt-0.5 text-[10px] text-slate-500">{item.text}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section id="capabilities" className="mx-auto max-w-[1240px] px-5 py-16 lg:px-8 lg:py-20">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-[#491BCE]">One connected workspace</p>
              <h2 className="mt-3 text-[27px] font-semibold leading-tight tracking-[-0.035em] text-[#17151D] sm:text-[34px]">
                From monitoring individual schemes to understanding how they connect.
              </h2>
            </div>
            <p className="max-w-[340px] text-[12px] leading-6 text-slate-500">
              Designed for analysts who need to move from a headline KPI to its
              definition, geography, time period and supporting evidence.
            </p>
          </div>

          <div className="mt-9 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {capabilities.map((item, index) => {
              const Icon = item.icon;
              const toneClass =
                item.tone === "lavender"
                  ? "bg-[#F0ECFB] text-[#491BCE]"
                  : item.tone === "peach"
                    ? "bg-[#FFF0E7] text-[#A75E35]"
                    : "bg-[#EAF6F0] text-[#23845D]";
              return (
                <article key={item.title} className="group rounded-2xl border border-[#EAE6F0] bg-white p-5 transition duration-200 hover:-translate-y-1 hover:border-[#D4C6F5] hover:shadow-[0_16px_40px_rgba(42,25,87,0.07)]">
                  <div className="flex items-center justify-between">
                    <span className={"flex h-10 w-10 items-center justify-center rounded-xl " + toneClass}><Icon size={19} /></span>
                    <span className="text-[10px] font-semibold text-slate-300">0{index + 1}</span>
                  </div>
                  <h3 className="mt-5 text-[14px] font-semibold text-[#17151D]">{item.title}</h3>
                  <p className="mt-2 min-h-[72px] text-[11px] leading-6 text-slate-500">{item.description}</p>
                  <p className="mt-4 border-t border-slate-100 pt-3 text-[9px] font-bold uppercase tracking-[0.11em] text-[#8B839D]">{item.label}</p>
                </article>
              );
            })}
          </div>
        </section>

        <section className="bg-[#F5F2FC]">
          <div className="mx-auto grid max-w-[1240px] items-center gap-9 px-5 py-16 lg:grid-cols-[0.9fr_1.1fr] lg:px-8 lg:py-20">
            <div>
              <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-[#491BCE]">Cross-scheme intelligence</p>
              <h2 className="mt-3 text-[28px] font-semibold leading-tight tracking-[-0.035em] text-[#17151D] sm:text-[34px]">
                Connections worth investigating. Evidence worth inspecting.
              </h2>
              <p className="mt-4 text-[12px] leading-7 text-slate-600">
                The relationship explorer is designed to identify candidate
                connections between schemes by examining objectives, beneficiary
                groups, eligibility rules and KPI definitions. Analysts can inspect
                why a connection was suggested before comparing any values.
              </p>
              <div className="mt-5 space-y-2.5 text-[11px] text-slate-600">
                <p className="flex items-start gap-2"><CheckCircle2 size={14} className="mt-0.5 text-[#23845D]" /> Compare only indicators that pass compatibility checks.</p>
                <p className="flex items-start gap-2"><CheckCircle2 size={14} className="mt-0.5 text-[#23845D]" /> Inspect matched KPIs, eligibility and geographic alignment.</p>
                <p className="flex items-start gap-2"><CheckCircle2 size={14} className="mt-0.5 text-[#23845D]" /> Separate candidate similarity from statistical and causal evidence.</p>
              </div>
              <Link to="/graph" className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#17151D] px-5 py-3 text-[11px] font-semibold text-white transition hover:bg-[#352F43]">
                Explore relationship graph <ArrowRight size={14} />
              </Link>
            </div>

            <div className="rounded-[22px] border border-white bg-white p-5 shadow-[0_22px_60px_rgba(42,25,87,0.08)] sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div>
                  <p className="text-[12px] font-semibold text-[#17151D]">Scheme relationship preview</p>
                  <p className="mt-1 text-[9px] text-slate-400">Illustrative connection types · synthetic example</p>
                </div>
                <span className="rounded-full bg-[#F0ECFB] px-2.5 py-1 text-[9px] font-semibold text-[#491BCE]">Graph concept</span>
              </div>
              <div className="relative mx-auto mt-5 grid max-w-[440px] grid-cols-2 gap-x-10 gap-y-7">
                <div className="col-span-2 mx-auto w-[72%] rounded-xl border border-[#DDD1FA] bg-[#F7F4FE] p-3 text-center">
                  <span className="text-[9px] font-bold uppercase tracking-wide text-[#491BCE]">Scheme A</span>
                  <p className="mt-1 text-[12px] font-semibold text-[#17151D]">Household welfare</p>
                  <p className="mt-0.5 text-[9px] text-slate-500">Example scheme node</p>
                </div>
                <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 440 210" preserveAspectRatio="none" aria-hidden="true">
                  <path d="M220 60 C220 90 100 90 100 145" fill="none" stroke="#D84A5B" strokeWidth="3" />
                  <path d="M220 60 C220 90 340 90 340 145" fill="none" stroke="#367FC4" strokeWidth="3" />
                  <path d="M220 60 C220 110 220 110 220 185" fill="none" stroke="#D7A52D" strokeWidth="3" strokeDasharray="5 5" />
                </svg>
                <div className="relative rounded-xl border border-slate-200 bg-white p-3 text-center">
                  <span className="text-[9px] font-bold uppercase tracking-wide text-slate-400">Scheme B</span>
                  <p className="mt-1 text-[11px] font-semibold text-[#17151D]">Financial access</p>
                  <p className="mt-0.5 text-[9px] text-slate-500">Candidate relation</p>
                </div>
                <div className="relative rounded-xl border border-slate-200 bg-white p-3 text-center">
                  <span className="text-[9px] font-bold uppercase tracking-wide text-slate-400">Scheme C</span>
                  <p className="mt-1 text-[11px] font-semibold text-[#17151D]">Rural infrastructure</p>
                  <p className="mt-0.5 text-[9px] text-slate-500">Candidate relation</p>
                </div>
                <div className="col-span-2 mx-auto w-[56%] rounded-xl border border-slate-200 bg-white p-3 text-center">
                  <span className="text-[9px] font-bold uppercase tracking-wide text-slate-400">Scheme D</span>
                  <p className="mt-1 text-[11px] font-semibold text-[#17151D]">Livelihood support</p>
                  <p className="mt-0.5 text-[9px] text-slate-500">Edge-case candidate</p>
                </div>
              </div>
              <div className="mt-6 flex flex-wrap justify-center gap-x-5 gap-y-2 border-t border-slate-100 pt-4 text-[9px] font-medium text-slate-500">
                <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#D84A5B]" /> Highly comparable</span>
                <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#367FC4]" /> Partially comparable</span>
                <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#D7A52D]" /> Edge case</span>
              </div>
              <p className="mt-3 text-center text-[8px] leading-4 text-slate-400">No line means no supported candidate connection. The illustration does not represent an actual government finding.</p>
            </div>
          </div>
        </section>

        <section id="workflow" className="mx-auto max-w-[1240px] px-5 py-16 lg:px-8 lg:py-20">
          <div className="max-w-2xl">
            <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-[#491BCE]">A transparent workflow</p>
            <h2 className="mt-3 text-[27px] font-semibold leading-tight tracking-[-0.035em] text-[#17151D] sm:text-[34px]">
              From source data to an insight an analyst can review.
            </h2>
            <p className="mt-3 text-[12px] leading-6 text-slate-500">
              A structured process helps preserve meaning as information moves
              from source systems into comparisons, visualizations and model outputs.
            </p>
          </div>
          <div className="mt-9 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {workflow.map((step, index) => (
              <article key={step.number} className="rounded-2xl border border-[#EAE6F0] bg-white p-5">
                <div className="flex items-center justify-between">
                  <span className="text-[27px] font-semibold tracking-tight text-[#D5C9F2]">{step.number}</span>
                  {index === 0 ? <Database size={16} className="text-[#491BCE]" /> : index === 1 ? <ClipboardCheck size={16} className="text-[#491BCE]" /> : index === 2 ? <BarChart3 size={16} className="text-[#491BCE]" /> : <ShieldCheck size={16} className="text-[#491BCE]" />}
                </div>
                <h3 className="mt-5 text-[13px] font-semibold text-[#17151D]">{step.title}</h3>
                <p className="mt-2 text-[11px] leading-6 text-slate-500">{step.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="bg-white">
          <div className="mx-auto max-w-[1240px] px-5 py-14 lg:px-8 lg:py-16">
            <div className="max-w-2xl">
              <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-[#491BCE]">Built around analytical trust</p>
              <h2 className="mt-3 text-[26px] font-semibold tracking-[-0.035em] text-[#17151D] sm:text-[32px]">Better decisions begin with better questions.</h2>
            </div>
            <div className="mt-7 grid grid-cols-1 gap-3 md:grid-cols-3">
              {trustPoints.map((item) => {
                const Icon = item.icon;
                return (
                  <article key={item.title} className="flex gap-3 rounded-2xl border border-[#EAE6F0] bg-[#FCFBFE] p-4">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F0ECFB] text-[#491BCE]"><Icon size={18} /></span>
                    <div><h3 className="text-[12px] font-semibold text-[#17151D]">{item.title}</h3><p className="mt-1 text-[11px] leading-5 text-slate-500">{item.text}</p></div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section className="bg-[#ECE8F9] px-5 py-14 lg:px-8 lg:py-16">
          <div className="mx-auto flex max-w-[1240px] flex-col justify-between gap-6 rounded-[22px] border border-white/80 bg-white/65 p-6 md:flex-row md:items-center md:p-9">
            <div className="max-w-2xl">
              <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-[#491BCE]">Start exploring</p>
              <h2 className="mt-2 text-[25px] font-semibold leading-tight tracking-[-0.035em] text-[#17151D] sm:text-[31px]">Bring the indicators into focus.</h2>
              <p className="mt-2 text-[12px] leading-6 text-slate-600">Open the analyst workspace to review scheme information, regional benchmarks, compatibility checks and coverage analysis.</p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <Link to="/dashboard" className="inline-flex items-center gap-2 rounded-full bg-[#491BCE] px-5 py-3 text-[11px] font-semibold text-white transition hover:bg-[#3813AD]">Open analyst workspace <ArrowRight size={14} /></Link>
              <Link to="/schemes" className="inline-flex items-center gap-2 rounded-full border border-[#D9D1EB] bg-white px-5 py-3 text-[11px] font-semibold text-[#211D2A] transition hover:bg-[#F8F6FD]">Browse schemes <BookOpen size={14} /></Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#EAE6F2] bg-[#FCFBFE]">
        <div className="mx-auto flex max-w-[1240px] flex-col gap-4 px-5 py-6 md:flex-row md:items-center md:justify-between lg:px-8">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#14243A] text-[12px] font-black text-white">P</span>
            <div><p className="text-[11px] font-bold text-[#17151D]">PRAYAS Scheme Intelligence</p><p className="text-[9px] text-slate-400">Independent analytical prototype</p></div>
          </div>
          <div className="max-w-2xl text-[9px] leading-5 text-slate-500 md:text-right">
            Not an official NIC or Government of India service. Production use requires approved PRAYAS data access,
            institutional authentication, security review and authorization from the relevant system owner.
          </div>
        </div>
      </footer>
    </div>
  );
}
