import type {
  AuditEventItem,
  DataSubmissionSummary,
  DemoUserOption,
  KPI,
  KPICompatibilityResult,
  PredictionResponse,
  Principal,
  RelationshipResponse,
  SaturationReport,
  Scheme,
} from "./types";

const API_BASE = "/api/v1";

export const DEMO_USERS: DemoUserOption[] = [
  { username: "admin", label: "Platform Admin (All Scopes)", role: "platform_admin" },
  { username: "central", label: "Central Analyst (National)", role: "central_analyst" },
  { username: "contrib_rj", label: "State Contributor — Rajasthan", role: "state_data_contributor" },
  { username: "analyst_rj", label: "State Analyst — Rajasthan", role: "state_analyst" },
  { username: "viewer_jpr", label: "District Viewer — Jaipur", role: "district_viewer" },
];

export async function loginDemoUser(
  username: string,
): Promise<{ access_token: string; principal: Principal }> {
  const res = await fetch(`${API_BASE}/auth/demo-token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username }),
  });
  if (!res.ok) {
    throw new Error(`Demo login failed (${res.status})`);
  }
  return (await res.json()) as { access_token: string; principal: Principal };
}

async function apiGet<T>(path: string, token?: string | null): Promise<T> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}${path}`, { headers });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`API ${res.status}: ${body}`);
  }
  return (await res.json()) as T;
}

export const api = {
  getSchemes: (token?: string | null) => apiGet<Scheme[]>("/schemes", token),
  getKPIs: (token?: string | null) => apiGet<KPI[]>("/kpis", token),
  getSaturation: (
    schemeId: string,
    period: string,
    stateCode?: string,
    thresholdPct?: number,
    token?: string | null,
  ) => {
    const params = new URLSearchParams({ scheme_id: schemeId, period });
    if (stateCode) params.set("state_code", stateCode);
    if (thresholdPct !== undefined) params.set("threshold_pct", String(thresholdPct));
    return apiGet<SaturationReport>(`/saturation?${params.toString()}`, token);
  },
  compareKPIs: (kpiA: string, kpiB: string, token?: string | null) =>
    apiGet<KPICompatibilityResult>(
      `/comparisons/kpis?kpi_a=${encodeURIComponent(kpiA)}&kpi_b=${encodeURIComponent(kpiB)}`,
      token,
    ),
  getRelationships: (token?: string | null) =>
    apiGet<RelationshipResponse>("/relationships", token),
  getPredictions: (
    schemeId: string,
    kpiId: string,
    lgdCode: string,
    horizon = 2,
    token?: string | null,
  ) =>
    apiGet<PredictionResponse>(
      `/predictions?scheme_id=${encodeURIComponent(schemeId)}&kpi_id=${encodeURIComponent(kpiId)}&lgd_code=${encodeURIComponent(lgdCode)}&horizon=${horizon}`,
      token,
    ),
  listSubmissions: (token: string) =>
    apiGet<DataSubmissionSummary[]>("/data-submissions", token),
  listAuditEvents: (token: string) =>
    apiGet<AuditEventItem[]>("/audit-events", token),
  createSubmission: async (
    payload: { source_id: string; dataset_version: string; rows: Record<string, unknown>[] },
    token: string,
  ) => {
    const res = await fetch(`${API_BASE}/data-submissions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`Submit failed (${res.status}): ${await res.text()}`);
    return res.json();
  },
  approveSubmission: async (submissionId: number, notes: string, token: string) => {
    const res = await fetch(`${API_BASE}/data-submissions/${submissionId}/approve`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ notes }),
    });
    if (!res.ok) throw new Error(`Approve failed (${res.status}): ${await res.text()}`);
    return res.json();
  },
};
