import type {
  BenchmarkResponse,
  CompatibilityResult,
  DemoUserScope,
  GapRow,
  RelationshipEdge,
  Scheme,
} from "./types";

const API_BASE = "/api/v1";

export const DEMO_SCOPES: DemoUserScope[] = [
  { role: "central_analyst", label: "Central Analyst (All India)" },
  { role: "state_analyst", label: "State Analyst — Rajasthan (08)", state_code: "08" },
  { role: "state_analyst", label: "State Analyst — Madhya Pradesh (23)", state_code: "23" },
  {
    role: "district_viewer",
    label: "District Viewer — Jaipur (DT-0801)",
    state_code: "08",
    lgd_code: "DT-0801",
  },
  { role: "platform_admin", label: "Platform Admin (All Scopes)" },
];

export async function fetchDemoToken(scope: DemoUserScope): Promise<string> {
  const res = await fetch(`${API_BASE}/auth/demo-token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      role: scope.role,
      state_code: scope.state_code ?? null,
      lgd_code: scope.lgd_code ?? null,
    }),
  });
  if (!res.ok) {
    throw new Error(`Auth failed (${res.status})`);
  }
  const data = (await res.json()) as { access_token: string };
  return data.access_token;
}

async function apiGet<T>(path: string, token: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`API ${res.status}: ${body}`);
  }
  return (await res.json()) as T;
}

export const api = {
  getSchemes: (token: string) => apiGet<Scheme[]>("/schemes", token),
  getRelationships: (token: string) => apiGet<RelationshipEdge[]>("/relationships", token),
  getCompatibility: (token: string, kpiA: string, kpiB: string) =>
    apiGet<CompatibilityResult>(
      `/compatibility?kpi_a_id=${encodeURIComponent(kpiA)}&kpi_b_id=${encodeURIComponent(kpiB)}`,
      token,
    ),
  getGaps: (token: string, schemeId?: string) =>
    apiGet<GapRow[]>(
      schemeId ? `/gaps?scheme_id=${encodeURIComponent(schemeId)}` : "/gaps",
      token,
    ),
  getBenchmarks: (token: string, nationalTarget?: number, weights?: Record<string, number>) => {
    const params = new URLSearchParams();
    if (nationalTarget !== undefined) {
      params.set("national_target", String(nationalTarget));
    }
    if (weights && Object.keys(weights).length > 0) {
      const encoded = Object.entries(weights)
        .filter(([, v]) => v > 0)
        .map(([k, v]) => `${k}:${v}`)
        .join(",");
      if (encoded) params.set("weights", encoded);
    }
    const qs = params.toString();
    return apiGet<BenchmarkResponse>(qs ? `/benchmarks?${qs}` : "/benchmarks", token);
  },
};

