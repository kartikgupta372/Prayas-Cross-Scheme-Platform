import {
  Link,
  Outlet,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { BarChart3, GitCompare, Network, ShieldCheck, SlidersHorizontal } from "lucide-react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { DEMO_SCOPES } from "./lib/api";
import { BenchmarkView } from "./components/BenchmarkView";
import { RelationshipGraphView } from "./components/RelationshipGraphView";
import { CompatibilityView } from "./components/CompatibilityView";
import { GapAnalysisView } from "./components/GapAnalysisView";

function WorkbenchShell() {
  const { scope, setScope, loading, error } = useAuth();

  return (
    <div className="flex min-h-screen bg-[#F1F5F9] text-[#334155]">
      {/* Sidebar */}
      <aside className="w-64 shrink-0 bg-[#14243A] text-slate-100">
        <div className="border-b border-[#1B3554] px-5 py-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#E89B36]">
            Synthetic Prototype
          </div>
          <h1 className="mt-0.5 text-base font-bold text-white">PRAYAS Scheme Intelligence</h1>
        </div>

        <nav className="space-y-1 p-3 text-sm">
          <div className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Cross-Scheme Intelligence
          </div>
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-md px-3 py-2 text-slate-200 hover:bg-[#1B3554] [&.active]:bg-[#1B3554] [&.active]:font-semibold [&.active]:text-white"
          >
            <BarChart3 className="h-4 w-4 text-[#E89B36]" />
            Benchmarks &amp; Peer Gaps
          </Link>
          <Link
            to="/graph"
            className="flex items-center gap-2.5 rounded-md px-3 py-2 text-slate-200 hover:bg-[#1B3554] [&.active]:bg-[#1B3554] [&.active]:font-semibold [&.active]:text-white"
          >
            <Network className="h-4 w-4 text-[#367FC4]" />
            2D Relationship Graph
          </Link>
          <Link
            to="/compatibility"
            className="flex items-center gap-2.5 rounded-md px-3 py-2 text-slate-200 hover:bg-[#1B3554] [&.active]:bg-[#1B3554] [&.active]:font-semibold [&.active]:text-white"
          >
            <GitCompare className="h-4 w-4 text-[#23845D]" />
            KPI Compatibility Gate
          </Link>
          <Link
            to="/gaps"
            className="flex items-center gap-2.5 rounded-md px-3 py-2 text-slate-200 hover:bg-[#1B3554] [&.active]:bg-[#1B3554] [&.active]:font-semibold [&.active]:text-white"
          >
            <SlidersHorizontal className="h-4 w-4 text-[#D7A52D]" />
            Beneficiary Gap Analysis
          </Link>
        </nav>

        {/* Dev-only Role Switcher */}
        <div className="mt-6 border-t border-[#1B3554] p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
            <ShieldCheck className="h-4 w-4" />
            Dev Role Switcher (JWT)
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            Server-enforced RBAC &amp; LGD scope. Parichay SSO deferred to production.
          </p>
          <select
            value={DEMO_SCOPES.findIndex((s) => s.label === scope.label)}
            onChange={(e) => setScope(DEMO_SCOPES[Number(e.target.value)])}
            className="mt-2 w-full rounded border border-slate-600 bg-[#1B3554] px-2 py-1.5 text-xs text-white"
          >
            {DEMO_SCOPES.map((s, idx) => (
              <option key={s.label} value={idx}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-6">
        {loading && (
          <div className="mb-4 rounded border border-slate-200 bg-white p-3 text-xs text-slate-500">
            Authenticating scoped JWT session...
          </div>
        )}
        {error && (
          <div className="mb-4 rounded border border-rose-200 bg-rose-50 p-3 text-xs text-[#C83D4D]">
            Backend connection error ({error}). Ensure FastAPI is running on port 8000.
          </div>
        )}
        <Outlet />
      </main>
    </div>
  );
}

const rootRoute = createRootRoute({ component: WorkbenchShell });

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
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

const routeTree = rootRoute.addChildren([indexRoute, graphRoute, compatibilityRoute, gapsRoute]);
const router = createRouter({ routeTree });

export function App() {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  );
}

