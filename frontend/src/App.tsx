import type { ReactNode } from "react";
import {
  Link,
  Outlet,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
  useRouterState,
} from "@tanstack/react-router";
import {
  BarChart3,
  BookOpen,
  GitCompare,
  Home,
  LayoutDashboard,
  Layers3,
  Network,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { DEMO_SCOPES } from "./lib/api";
import { BenchmarkView } from "./components/BenchmarkView";
import { RelationshipGraphView } from "./components/RelationshipGraphView";
import { CompatibilityView } from "./components/CompatibilityView";
import { GapAnalysisView } from "./components/GapAnalysisView";
import { PrayasDashboardView } from "./components/PrayasDashboardView";
import { LandingPageView } from "./components/LandingPageView";
import { SchemeExplorerView } from "./components/SchemeExplorerView";
import { PrayasReferenceGalleryView } from "./components/PrayasReferenceGalleryView";

const navLinkClass = "flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[12px] font-medium text-slate-300 transition hover:bg-white/10 hover:text-white [&.active]:bg-white/12 [&.active]:font-semibold [&.active]:text-white";

function NavLabel({ children }: { children: ReactNode }) {
  return <div className="mb-1 mt-5 px-3 text-[9px] font-bold uppercase tracking-[0.15em] text-slate-500">{children}</div>;
}

function WorkbenchShell() {
  const { scope, setScope, loading, error } = useAuth();
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  if (pathname === "/") return <LandingPageView />;

  return (
    <div className="flex min-h-screen bg-[#F1F5F9] text-[#334155]">
      <aside className="sticky top-0 flex h-screen w-[252px] shrink-0 flex-col bg-[#14243A] text-slate-100">
        <div className="border-b border-white/10 px-5 py-5">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E89B36] text-[14px] font-black text-[#14243A]">P</span>
            <div>
              <div className="text-[15px] font-bold tracking-wide text-white">PRAYAS</div>
              <div className="text-[8px] font-semibold uppercase tracking-[0.14em] text-slate-400">Scheme intelligence</div>
            </div>
          </div>
          <div className="mt-4 inline-flex rounded-full border border-amber-300/30 bg-amber-300/10 px-2.5 py-1 text-[9px] font-bold uppercase tracking-wide text-amber-200">
            Prototype · Synthetic data
          </div>
        </div>

        <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
          <NavLabel>PRAYAS Core</NavLabel>
          <Link to="/" className={navLinkClass}><Home size={16} className="text-[#E89B36]" /> Home</Link>
          <Link to="/dashboard" className={navLinkClass}><LayoutDashboard size={16} /> Analyst dashboard</Link>
          <Link to="/schemes" className={navLinkClass}><Layers3 size={16} /> Scheme explorer</Link>
          <Link to="/benchmarks" className={navLinkClass}><BarChart3 size={16} /> Comparative analysis</Link>
          <Link to="/visual-references" className={navLinkClass}><BookOpen size={16} /> Visual reference library</Link>

          <NavLabel>Cross-Scheme Intelligence</NavLabel>
          <Link to="/graph" className={navLinkClass}><Network size={16} className="text-[#367FC4]" /> Relationship graph</Link>
          <Link to="/compatibility" className={navLinkClass}><GitCompare size={16} className="text-[#23845D]" /> KPI compatibility</Link>
          <Link to="/gaps" className={navLinkClass}><SlidersHorizontal size={16} className="text-[#D7A52D]" /> Beneficiary gap analysis</Link>

          <NavLabel>Platform access</NavLabel>
          <div className="rounded-lg border border-white/10 bg-white/5 p-3">
            <div className="flex items-center gap-2 text-[11px] font-semibold text-amber-200"><ShieldCheck size={14} /> Demo role and scope</div>
            <p className="mt-1.5 text-[10px] leading-4 text-slate-400">The role switcher requests a scoped demo JWT from the backend. It is not production Parichay authentication.</p>
            <select
              aria-label="Switch demo role"
              value={DEMO_SCOPES.findIndex((item) => item.label === scope.label)}
              onChange={(event) => setScope(DEMO_SCOPES[Number(event.target.value)])}
              className="mt-3 w-full rounded-md border border-slate-600 bg-[#1B3554] px-2.5 py-2 text-[10px] text-white outline-none focus:border-amber-300"
            >
              {DEMO_SCOPES.map((item, index) => <option key={item.label} value={index}>{item.label}</option>)}
            </select>
          </div>
        </nav>

        <div className="border-t border-white/10 px-4 py-3">
          <p className="text-[9px] leading-4 text-slate-500">Independent prototype · not an official NIC service</p>
          <p className="text-[9px] text-slate-500">Builds on PRAYAS concepts and public documentation</p>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex min-h-[58px] items-center justify-between border-b border-slate-200 bg-white/95 px-5 backdrop-blur">
          <div className="flex items-center gap-2 text-[11px] text-slate-400">
            <span>PRAYAS Workbench</span>
            <span>/</span>
            <strong className="font-semibold text-[#14243A]">Analytics</strong>
          </div>
          <div className="flex items-center gap-3 text-[10px]">
            <span className="hidden rounded-full bg-amber-50 px-2.5 py-1 font-semibold text-amber-800 sm:inline-flex">SYNTHETIC DEMO</span>
            <span className="text-slate-500">{scope.label}</span>
          </div>
        </header>

        {loading && <div className="border-b border-blue-100 bg-blue-50 px-5 py-2 text-[11px] text-blue-800">Authenticating scoped demo session…</div>}
        {error && <div className="border-b border-rose-200 bg-rose-50 px-5 py-2 text-[11px] text-rose-800">Backend connection error: {error}. Start FastAPI on port 8000.</div>}

        <main className="mx-auto w-full max-w-[1600px] p-4 md:p-6 xl:p-7">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

const rootRoute = createRootRoute({ component: WorkbenchShell });

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: LandingPageView,
});
const dashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/dashboard",
  component: PrayasDashboardView,
});
const schemeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/schemes",
  component: SchemeExplorerView,
});
const referenceRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/visual-references",
  component: PrayasReferenceGalleryView,
});
const benchmarkRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/benchmarks",
  component: BenchmarkView,
});
const graphRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/graph",
  component: RelationshipGraphView,
});
const compatibilityRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/compatibility",
  component: CompatibilityView,
});
const gapsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/gaps",
  component: GapAnalysisView,
});

const routeTree = rootRoute.addChildren([
  indexRoute,
  dashboardRoute,
  schemeRoute,
  referenceRoute,
  benchmarkRoute,
  graphRoute,
  compatibilityRoute,
  gapsRoute,
]);
const router = createRouter({ routeTree });

export function App() {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  );
}
