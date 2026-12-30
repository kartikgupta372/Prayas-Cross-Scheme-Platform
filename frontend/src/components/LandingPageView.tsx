import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Database,
  GitCompare,
  Layers3,
  MapPinned,
  Network,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { Link } from "@tanstack/react-router";

const capabilities = [
  {
    icon: BarChart3,
    title: "Monitor scheme performance",
    description:
      "Review key performance indicators through clear summaries, charts and scheme-level views. Keep reporting periods, units and definitions visible while exploring results.",
    tag: "Performance monitoring",
  },
  {
    icon: MapPinned,
    title: "Compare regions",
    description:
      "Move from a national overview to State/UT and district-level comparisons wherever the source data supports that level of detail.",
    tag: "Geographic analysis",
  },
  {
    icon: Layers3,
    title: "Explore schemes and indicators",
    description:
      "Understand scheme objectives, implementing ministries, target populations and KPI definitions in one searchable catalogue.",
    tag: "Scheme catalogue",
  },
  {
    icon: GitCompare,
    title: "Assess comparability",
    description:
      "Check whether two indicators use compatible units, beneficiary groups, denominators, geographies and reporting periods before comparing them.",
    tag: "Analytical safeguards",
  },
  {
    icon: Network,
    title: "Investigate scheme relationships",
    description:
      "Explore candidate connections between schemes with supporting metadata, evidence and limitations. Similarity is a starting point for review, not proof of impact.",
    tag: "Cross-scheme intelligence",
  },
  {
    icon: ClipboardCheck,
    title: "Review coverage and data quality",
    description:
      "Identify missing observations, denominator issues, unusual values and potential coverage gaps that need investigation before interpretation.",
    tag: "Data quality",
  },
];

const workflow = [
  {
    number: "01",
    title: "Bring together approved data",
    description:
      "Connect authorized scheme data feeds or approved exports, while retaining the source, reporting period and original identifiers.",
  },
  {
    number: "02",
    title: "Validate and standardize",
    description:
      "Check data quality and align KPI definitions, units, reporting periods and Local Government Directory geography codes.",
  },
  {
    number: "03",
    title: "Explore performance",
    description:
      "Use summaries, regional comparisons, tables and visualizations to understand what the available data is showing.",
  },
  {
    number: "04",
    title: "Review evidence before action",
    description:
      "Inspect methodology, assumptions and limitations. Keep observed values, transformed measures and model outputs clearly distinguished.",
  },
];

const principles = [
  {
    icon: Database,
    title: "Traceable information",
    description: "Show the source, period, geography, unit and definition behind each indicator.",
  },
  {
    icon: ShieldCheck,
    title: "Scoped access",
    description: "Design analytical views around authorized roles and geographic permissions.",
  },
  {
    icon: CheckCircle2,
    title: "Responsible interpretation",
    description: "Keep missing data distinct from zero and association distinct from causation.",
  },
];

export function LandingPageView() {
  return (
    <div className="space-y-12 pb-8">
      <section className="relative overflow-hidden rounded-2xl bg-[#14243A] text-white shadow-sm">
        <div className="pointer-events-none absolute -right-20 -top-28 h-80 w-80 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -right-8 -top-16 h-56 w-56 rounded-full border border-white/10" />
        <div className="grid gap-8 p-6 md:grid-cols-[1.15fr_0.85fr] md:p-9 xl:p-11">
          <div className="relative z-10 flex flex-col items-start justify-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.13em] text-amber-200">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
              Scheme monitoring &amp; analytical intelligence
            </span>
            <h1 className="mt-5 max-w-2xl text-[30px] font-semibold leading-[1.16] tracking-tight md:text-[40px]">
              Clearer insights into scheme performance.
            </h1>
            <p className="mt-4 max-w-2xl text-[13px] leading-7 text-slate-200 md:text-[14px]">
              PRAYAS Scheme Intelligence is an analytical workspace for exploring
              scheme indicators, understanding regional performance and examining
              data quality. Bring the available evidence into focus before making
              decisions.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-lg bg-[#E89B36] px-4 py-2.5 text-[12px] font-semibold text-[#14243A] transition hover:bg-amber-300"
              >
                Open analyst dashboard <ArrowRight size={15} />
              </Link>
              <Link
                to="/schemes"
                className="inline-flex items-center gap-2 rounded-lg border border-white/25 px-4 py-2.5 text-[12px] font-semibold text-white transition hover:bg-white/10"
              >
                Explore scheme catalogue
              </Link>
            </div>
            <p className="mt-5 max-w-xl text-[10px] leading-5 text-slate-400">
              An independent prototype based on publicly documented PRAYAS concepts.
              It is not an official NIC service or government portal.
            </p>
          </div>

          <div className="relative z-10 flex items-center">
            <div className="w-full rounded-xl border border-white/15 bg-white/[0.07] p-4 shadow-2xl backdrop-blur-sm md:p-5">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">Analyst workspace</p>
                  <h2 className="mt-1 text-[15px] font-semibold text-white">Performance at a glance</h2>
                </div>
                <span className="rounded-md border border-amber-200/30 bg-amber-200/10 px-2 py-1 text-[9px] font-semibold uppercase text-amber-200">Preview</span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5">
                {[
                  { label: "Scheme indicators", value: "Monitor", icon: BarChart3 },
                  { label: "Regional patterns", value: "Compare", icon: MapPinned },
                  { label: "Data quality", value: "Validate", icon: ClipboardCheck },
                  { label: "Scheme links", value: "Investigate", icon: Network },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.label} className="rounded-lg border border-white/10 bg-[#1B3554]/75 p-3">
                      <Icon size={16} className="text-amber-300" />
                      <p className="mt-3 text-[12px] font-semibold text-white">{item.value}</p>
                      <p className="mt-0.5 text-[10px] text-slate-400">{item.label}</p>
                    </div>
                  );
                })}
              </div>

              <div className="mt-3 rounded-lg border border-white/10 bg-[#1B3554]/75 p-3">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-semibold text-slate-200">From data to insight</p>
                  <TrendingUp size={15} className="text-emerald-300" />
                </div>
                <div className="mt-3 flex items-center gap-1.5">
                  {["Source", "Validate", "Analyze", "Review"].map((step, index) => (
                    <div key={step} className="flex min-w-0 flex-1 items-center gap-1.5">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-[9px] font-semibold text-amber-200">{index + 1}</span>
                      <span className="truncate text-[9px] text-slate-300">{step}</span>
                      {index < 3 && <span className="ml-auto h-px min-w-1 flex-1 bg-white/20" />}
                    </div>
                  ))}
                </div>
              </div>
              <p className="mt-3 text-[9px] leading-4 text-slate-400">
                Illustrative interface preview · demonstration data is labelled within the dashboard.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section>
        <div className="max-w-3xl">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#367FC4]">One analytical workspace</p>
          <h2 className="mt-2 text-[23px] font-semibold tracking-tight text-[#14243A] md:text-[27px]">
            From scheme-level monitoring to a wider view.
          </h2>
          <p className="mt-2 text-[13px] leading-6 text-slate-600">
            Scheme data becomes more useful when performance, geography, indicator
            definitions and data quality can be examined together. The workspace
            brings these views into a consistent analytical experience.
          </p>
        </div>
        <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {capabilities.map((item) => {
            const Icon = item.icon;
            return (
              <article key={item.title} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#EAF2FA] text-[#367FC4]">
                  <Icon size={18} />
                </div>
                <p className="mt-4 text-[14px] font-semibold text-[#14243A]">{item.title}</p>
                <p className="mt-2 text-[12px] leading-6 text-slate-600">{item.description}</p>
                <p className="mt-4 border-t border-slate-100 pt-3 text-[9px] font-bold uppercase tracking-[0.1em] text-slate-400">{item.tag}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
        <div className="max-w-3xl">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#367FC4]">How it works</p>
          <h2 className="mt-2 text-[23px] font-semibold tracking-tight text-[#14243A] md:text-[26px]">
            A consistent path from source data to informed review.
          </h2>
          <p className="mt-2 text-[12px] leading-6 text-slate-500">
            Each stage keeps data definitions and limitations visible, so analysts
            can understand both what a measure says and what it does not say.
          </p>
        </div>
        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
          {workflow.map((item, index) => (
            <div key={item.number} className="relative">
              <p className="text-[25px] font-semibold tracking-tight text-[#D6E3F0]">{item.number}</p>
              <h3 className="mt-2 text-[13px] font-semibold text-[#14243A]">{item.title}</h3>
              <p className="mt-2 text-[11px] leading-6 text-slate-600">{item.description}</p>
              {index < workflow.length - 1 && <div className="absolute right-0 top-3 hidden h-px w-8 translate-x-1/2 bg-slate-200 xl:block" />}
            </div>
          ))}
        </div>
      </section>

      <section>
        <div className="max-w-3xl">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#367FC4]">Designed for analytical trust</p>
          <h2 className="mt-2 text-[23px] font-semibold tracking-tight text-[#14243A] md:text-[26px]">
            Evidence first. Interpretation with care.
          </h2>
        </div>
        <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-3">
          {principles.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex gap-3 rounded-xl border border-slate-200 bg-white p-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[#14243A]"><Icon size={17} /></span>
                <div>
                  <h3 className="text-[13px] font-semibold text-[#14243A]">{item.title}</h3>
                  <p className="mt-1 text-[11px] leading-5 text-slate-500">{item.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="rounded-2xl border border-[#D8E5F2] bg-[#EAF2FA] p-5 md:flex md:items-center md:justify-between md:gap-6 md:p-7">
        <div className="max-w-2xl">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#367FC4]">Begin exploring</p>
          <h2 className="mt-2 text-[21px] font-semibold tracking-tight text-[#14243A]">Start with the indicators. Follow the evidence.</h2>
          <p className="mt-2 text-[12px] leading-6 text-slate-600">
            Open the analyst dashboard for a consolidated overview, or browse the
            scheme catalogue to understand the indicators and definitions behind it.
          </p>
        </div>
        <div className="mt-5 flex shrink-0 flex-wrap gap-2 md:mt-0">
          <Link to="/dashboard" className="inline-flex items-center gap-2 rounded-lg bg-[#14243A] px-4 py-2.5 text-[11px] font-semibold text-white transition hover:bg-[#1B3554]">
            Go to dashboard <ArrowRight size={14} />
          </Link>
          <Link to="/schemes" className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-[11px] font-semibold text-[#14243A] transition hover:bg-slate-50">
            Browse schemes <BookOpen size={14} />
          </Link>
        </div>
      </section>

      <footer className="border-t border-slate-200 pt-5">
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-[11px] font-semibold text-[#14243A]">PRAYAS Scheme Intelligence</p>
            <p className="mt-1 text-[10px] text-slate-500">Independent analytical prototype · Not an official NIC service</p>
          </div>
          <p className="max-w-2xl text-[10px] leading-5 text-slate-500 md:text-right">
            Demonstration views use synthetic sample data. Production use requires
            approved data sources, institutional authentication, access controls
            and authorization from the relevant system owner.
          </p>
        </div>
      </footer>
    </div>
  );
}
