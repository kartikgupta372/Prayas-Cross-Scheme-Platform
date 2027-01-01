import { Guide } from "./components/Guide";
import { ChartSpline } from "lucide-react";
import { lazy, Suspense, useEffect, useState } from "react";
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from "@tanstack/react-query";
import { Activity, ArrowRight, ChartNoAxesColumn, ChevronRight, CircleHelp, Compass, Database, FileCheck2, Landmark, LayoutDashboard, LogOut, MapPinned, Menu, Network, RefreshCw, Settings2, ShieldCheck, X } from "lucide-react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { api, apiGet } from "./lib/api";
import { HomeDashboard, ExplorerPage } from "./components/ExplorerPages";
import "./workspace.css";

const Trends = lazy(() => import("./components/Trends").then(m => ({ default: m.Trends })));
const Saturation = lazy(() => import("./components/Saturation").then(m => ({ default: m.Saturation })));
const GeoComparison = lazy(() => import("./components/GeoComparison").then(m => ({ default: m.GeoComparison })));
const DataQuality = lazy(() => import("./components/DataQuality").then(m => ({ default: m.DataQuality })));
const Onboarding = lazy(() => import("./components/Onboarding").then(m => ({ default: m.Onboarding })));
const ModelEvaluation = lazy(() => import("./components/ModelEvaluation").then(m => ({ default: m.ModelEvaluation })));
const AdminSettings = lazy(() => import("./components/AdminSettings").then(m => ({ default: m.AdminSettings })));
const GovernanceView = lazy(() => import("./components/GovernanceView").then(m => ({ default: m.GovernanceView })));
const BenchmarkPanel = lazy(() => import("./components/BenchmarkPanel").then(m => ({ default: m.BenchmarkPanel })));
const DistrictLab = lazy(() => import("./components/Intelligence").then(m => ({ default: m.DistrictLab })));
const Relationships = lazy(() => import("./components/Intelligence").then(m => ({ default: m.Relationships })));
const Catalog = lazy(() => import("./components/Intelligence").then(m => ({ default: m.Catalog })));

const client = new QueryClient({
  defaultOptions: { queries: {
    retry: (count, error) => count < 1 && !/^API 4[0-9]{2}/.test(error.message),
    staleTime: 30_000,
    refetchOnWindowFocus: "always",
  } },
});

const pages = {
  home: { title: "Home dashboard", icon: LayoutDashboard, group: "Workspace" },
  trends: { title: "Coverage trends", icon: ChartSpline, group: "Workspace" },
  saturation: { title: "Scheme saturation", icon: Activity, group: "Workspace" },
  schemes: { title: "Scheme explorer", icon: ChartNoAxesColumn, group: "Workspace" },
  states: { title: "State explorer", icon: MapPinned, group: "Workspace" },
  districts: { title: "District analysis", icon: Compass, group: "Analysis" },
  benchmarks: { title: "Benchmarks", icon: Activity, group: "Analysis" },
  evaluation: { title: "Model evaluation", icon: ChartNoAxesColumn, group: "Analysis" },
  comparison: { title: "Compare regions", icon: Compass, group: "Analysis" },
  relationships: { title: "Relationships", icon: Network, group: "Analysis" },
  quality: { title: "Data quality", icon: ShieldCheck, group: "Management" },
  catalog: { title: "Data catalog", icon: Database, group: "Management" },
  submissions: { title: "Data review", icon: FileCheck2, group: "Management" },
  onboarding: { title: "Register scheme", icon: Landmark, group: "Management" },
  settings: { title: "Access settings", icon: Settings2, group: "Management" },
};
type Page = keyof typeof pages;

function Brand() {
  return <span className="wordmark"><span className="mark"><ChartNoAxesColumn strokeWidth={3} /></span>PRAYAS</span>;
}

function Login() {
  const { signIn, error } = useAuth();
  const [selection, setAccount] = useState("");
  const [pending, setPending] = useState(false);
  const mode = useQuery({
    queryKey: ["auth-mode"], queryFn: api.getAuthMode, retry: false,
    staleTime: 0, refetchInterval: query => query.state.data?.demo_enabled ? false : 5000,
  });
  const enabled = mode.data?.demo_enabled && !mode.error;
  const accounts = useQuery({
    queryKey: ["auth-demo-accounts"],
    queryFn: api.getDemoAccounts,
    enabled: !!enabled,
    retry: false,
    staleTime: 0,
  });
  const choices = accounts.data ?? [];
  const account = choices.find(user => user.username === selection)?.username
    ?? choices.find(user => user.role === "district_viewer")?.username ?? choices[0]?.username ?? "";
  return <main className="welcome">
    <section className="poster">
      <Brand />
      <div className="poster-copy">
        <span className="poster-label"><Landmark size={16} /> Scheme intelligence</span>
        <h1>Scheme coverage<br/><em>by district.</em></h1>
        <p>Explore scheme coverage, compare district performance and track gaps to target.</p>
      </div>
      <svg className="contours" viewBox="0 0 900 520" preserveAspectRatio="none" aria-hidden="true">
        {Array.from({length: 56}, (_, i) => <path key={i}
          d={`M -30 ${190+i*6} C 230 ${-85+i*11}, 360 ${570-i*3}, 570 ${217+i*5} S 830 ${-40+i*11}, 970 ${85+i*7}`}
          stroke={i % 6 === 0 ? "#bff9ff" : "#5fe0cf"} strokeWidth={i % 6 === 0 ? 1.8 : 1} fill="none" />)}
      </svg>
      <div className="poster-foot">Cross-scheme analytics <span>India</span></div>
    </section>
    <section className="login-area">
      <div className="login-panel">
        <span className="login-symbol"><ShieldCheck size={26}/></span>
        <h2>Sign in to PRAYAS</h2>
        {mode.isLoading ? <p role="status">Checking service availability…</p> : enabled && accounts.isLoading ? <p role="status">Loading development accounts...</p>
          : enabled && (accounts.error || !choices.length) ? <div className="setup" role="alert">
            <p>{accounts.error ? "The account list is unavailable. Restart the demo and open the verified URL." : "No active seeded accounts are available in this local database."}</p>
            <button className="solid" onClick={() => void accounts.refetch()}>Retry account lookup</button>
          </div> : enabled ?
          <form onSubmit={async event => {
            event.preventDefault();
            setPending(true);
            try { await signIn(account); }
            catch { void mode.refetch(); void accounts.refetch(); }
            finally { setPending(false); }
          }}>
            <p>Choose a role to explore the synthetic dataset.</p>
            <label htmlFor="demo-user">Development account</label>
            <select id="demo-user" disabled={pending} value={account} onChange={e => setAccount(e.target.value)}>
              {choices.map(user => <option key={user.username} data-role={user.role} value={user.username}>{user.label}</option>)}
            </select>
            <button disabled={pending} className="solid">{pending ? "Signing in…" : "Development sign-in"} <ArrowRight size={18}/></button>
          </form>
          : mode.data?.institutional_enabled && !mode.error ?
          <p>Institutional access is configured for the API. Use your institution’s approved access client.</p> :
          <div className="setup" role="status">
            <p>{mode.error ? "The local API is unavailable or out of date." : "This API has demo sign-in disabled."}</p>
            <p>In the frontend folder, run <code>npm run demo</code> and open the Local address printed in that terminal.</p>
            <button className="solid" onClick={() => void mode.refetch()}><RefreshCw size={16}/> Check connection</button>
          </div>}
        {error && <p role="alert" className="text-destructive">{error}</p>}
        <footer><Database size={15}/> Synthetic data · Local pilot</footer>
      </div>
    </section>
  </main>;
}

function route(): Page {
  const key = window.location.hash.startsWith("#/") ? window.location.hash.slice(2).split("?")[0] : window.location.pathname.slice(1);
  return Object.hasOwn(pages, key) ? key as Page : "home";
}

function DashboardShell() {
  const { principal, signOut } = useAuth();
  const [page, setPage] = useState<Page>(route);
  const [open, setOpen] = useState(false);
  const [help, setHelp] = useState(false);
  const qc = useQueryClient();
  useEffect(() => {
    const change = () => { setPage(route()); setOpen(false); setHelp(false); window.scrollTo(0, 0); };
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); setHelp(false); }
    };
    window.addEventListener("hashchange", change);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("hashchange", change);
      window.removeEventListener("keydown", close);
    };
  }, []);
  const permissions = useQuery({
    queryKey: ["my-permissions", principal?.user_id],
    queryFn: () => apiGet<import("./lib/types").DatasetPermission[]>("/auth/permissions"),
    enabled: Boolean(principal),
  });
  if (!principal) return <Login />;
  const isAdmin = principal.role === "platform_admin";
  const canReview = isAdmin || principal.role.startsWith("state_");
  const scope = principal.assigned_lgd_code ? "District " + principal.assigned_lgd_code : principal.assigned_state_code ?? "National";
  function granted(id: Page) {
    if (isAdmin) return true;
    const needs: Partial<Record<Page, string[]>> = {
      home: ["analytics","catalog"], schemes: ["analytics","catalog"],
      states: ["analytics","catalog"], districts: ["analytics"], benchmarks: ["analytics"],
      trends: ["analytics","observations","catalog"], saturation: ["analytics","observations","catalog"],
      comparison: ["analytics","observations","catalog"], relationships: ["analytics"], evaluation: ["analytics","observations"],
      quality: ["observations","analytics"], catalog: ["catalog"],
    };
    if (id === "submissions") {
      return permissions.data?.some(grant =>
        grant.dataset_key === "observations" && (grant.can_read || grant.can_add)
      ) ?? false;
    }
    const required = needs[id] ?? [];
    return required.every(key => permissions.data?.some(grant => grant.dataset_key === key && grant.can_read));
  }
  if (!isAdmin && permissions.isLoading) return <main className="panel m-6" role="status">Checking dataset access...</main>;
  if (!isAdmin && permissions.error) return <main className="panel m-6">
    <p role="alert">Could not check your dataset permissions.</p>
    <button onClick={() => void permissions.refetch()}>Retry</button>
    <button className="ml-6" onClick={signOut}>Sign out</button>
  </main>;
  const visible = (Object.keys(pages) as Page[]).filter(id => granted(id) &&
    (!["settings","onboarding"].includes(id) || isAdmin) && (id !== "submissions" || canReview));
  return <div className="workspace">
    <a href="#content" onClick={e => { e.preventDefault(); document.getElementById("content")?.focus(); }} className="sr-only focus:not-sr-only">Skip to data</a>
    {open && <button aria-label="Dismiss navigation" className="veil" onClick={() => setOpen(false)} />}
    <aside className={open ? "rail expanded" : "rail"} aria-label="Workspace navigation">
      <div className="rail-head"><Brand/><button aria-label="Close menu" className="mobile-menu" onClick={() => setOpen(false)}><X/></button></div>
      <nav>
        {["Workspace", "Analysis", "Management"].map(group => <div key={group}>
          <h2>{group}</h2>
          {visible.filter(id => pages[id].group === group).map(id => {
            const { title, icon: Icon } = pages[id];
            return <a key={id} href={"#/" + id} aria-current={page === id ? "page" : undefined} onClick={() => setOpen(false)}>
              <Icon size={18}/>{title}
            </a>;
          })}
        </div>)}
      </nav>
      <div className="account">
        <div><b>{principal.full_name.slice(0, 1)}</b>
          <div><strong>{principal.full_name}</strong><small>{principal.role.replaceAll("_", " ")}</small></div>
        </div>
        <button onClick={() => { history.replaceState(null, "", "/"); setPage("home"); setOpen(false); signOut(); }}><LogOut size={16}/>Sign out</button>
      </div>
    </aside>
    <div className="desk">
      <header className="toolbar">
        <button className="mobile-menu" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)}><Menu size={21}/></button>
        <span className="crumb">{pages[page].group}<ChevronRight size={15}/></span>
        <strong>{pages[page].title}</strong>
        <div className="tools">
          <span className="scope">{scope}</span>
          <span className="sample">Synthetic data</span>
          <button aria-label="Refresh data" title="Refresh data" onClick={() => void qc.invalidateQueries()}><RefreshCw size={17}/></button>
          <button className="guide-action" title="How to use this page" aria-haspopup="dialog" aria-expanded={help} onClick={()=>setHelp(true)}><CircleHelp size={17}/>Guide</button>
        </div>
      </header>
      <main id="content" tabIndex={-1} className="workspace-page">
        {help && <Guide page={page} title={pages[page].title} close={()=>setHelp(false)}/>}
        <Suspense fallback={<p role="status">Loading workspace…</p>}>
          {!visible.includes(page) ? <p role="alert">Your role cannot access this page.</p> : <>
            {page === "home" && <HomeDashboard/>}
            {page === "schemes" && <ExplorerPage key="schemes" mode="scheme"/>}
            {page === "states" && <ExplorerPage key="states" mode="state"/>}
            {page === "districts" && <DistrictLab/>}
            {page === "benchmarks" && <BenchmarkPanel stateCode={principal.assigned_state_code ?? ""}/>}
            {page === "trends" && <Trends/>}
            {page === "saturation" && <Saturation/>}
            {page === "comparison" && <GeoComparison/>}
            {page === "relationships" && <Relationships/>}
            {page === "evaluation" && <ModelEvaluation/>}
            {page === "onboarding" && <Onboarding/>}
            {page === "quality" && <DataQuality/>}
            {page === "catalog" && <Catalog/>}
            {page === "submissions" && <GovernanceView/>}
            {page === "settings" && <AdminSettings/>}
          </>}
        </Suspense>
      </main>
    </div>
  </div>;
}

export default function App() {
  return <QueryClientProvider client={client}><AuthProvider><DashboardShell/></AuthProvider></QueryClientProvider>;
}
