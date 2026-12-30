import type {
  AuditEventItem,
  AdminUser,
  DataSubmissionSummary,
  DatasetPermission,
  DemoUserOption,
  Geography,
  KPI,
  KPICompatibilityResult,
  PredictionResponse,
  Principal,
  RelationshipResponse,
  SaturationReport,
  Scheme,
} from "./types";

const API_BASE = "/api/v1";
let accessToken: string | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export async function loginDemoUser(
  username: string,
): Promise<{ access_token: string; expires_in: number; principal: Principal }> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/auth/demo-token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username }),
      cache: "no-store",
    });
  } catch {
    throw new Error("Cannot reach the local API. Start the demo with npm run demo from frontend.");
  }
  if (!res.ok) {
    const failure = await res.json().catch(() => null);
    if (res.status === 403 && /disabled/i.test(failure?.detail ?? "")) {
      throw new Error("Demo sign-in is disabled. For local sample data, run npm run demo in frontend and open the new Local URL.");
    }
    if (res.status === 403) throw new Error("This demo account is unavailable.");
    if (res.status >= 500) throw new Error("The API is unavailable. Check the backend terminal and retry.");
    throw new Error(`Demo login failed (${res.status})`);
  }
  return (await res.json()) as { access_token: string; expires_in: number; principal: Principal };
}

export async function authenticatedFetch(url: string, options: RequestInit): Promise<Response> {
  const authorization = new Headers(options.headers).get("Authorization");
  const response = await fetch(url, { ...options, cache: "no-store" });
  if (accessToken && authorization === `Bearer ${accessToken}` && response.status === 401) {
    window.dispatchEvent(new Event("prayas:session-expired"));
  }
  return response;
}

export async function apiGet<T>(path: string, token?: string | null): Promise<T> {
  const headers: Record<string, string> = {};
  const activeToken = token === undefined ? accessToken : token;
  if (activeToken) headers.Authorization = `Bearer ${activeToken}`;
  const res = await authenticatedFetch(`${API_BASE}${path}`, { headers });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`API ${res.status}: ${body}`);
  }
  return (await res.json()) as T;
}

export const api = {
  getDemoAccounts: () => apiGet<DemoUserOption[]>("/auth/demo-accounts", null),
  getAuthMode: () => apiGet<{demo_enabled: boolean; institutional_enabled: boolean}>("/auth/mode", null),
  rejectSubmission: async (id: number, notes: string, token: string) => {
    const res = await authenticatedFetch(`${API_BASE}/data-submissions/${id}/reject`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ notes }),
    });
    if (!res.ok) throw new Error(`Review failed (${res.status}): ${await res.text()}`);
    return res.json();
  },
  getCurrentPrincipal: (token: string) =>
    apiGet<Principal>("/auth/me", token),
  getSchemes: (token?: string | null) => apiGet<Scheme[]>("/schemes", token),
  getKPIs: (token?: string | null) => apiGet<KPI[]>("/kpis", token),
  getGeographies: (level?: string, stateCode?: string, token?: string | null) => {
    const params = new URLSearchParams();
    if (level) params.set("level", level);
    if (stateCode) params.set("state_code", stateCode);
    return apiGet<Geography[]>(`/geographies?${params.toString()}`, token);
  },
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
  listAdminUsers: (token: string) =>
    apiGet<AdminUser[]>("/admin/users", token),
  listUserPermissions: (userId: string, token: string) =>
    apiGet<DatasetPermission[]>(`/admin/users/${encodeURIComponent(userId)}/permissions`, token),
  saveUserPermissions: async (
    userId: string,
    grants: DatasetPermission[],
    token: string,
  ): Promise<DatasetPermission[]> => {
    const res = await authenticatedFetch(
      `${API_BASE}/admin/users/${encodeURIComponent(userId)}/permissions`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(grants),
      },
    );
    if (!res.ok) throw new Error(`Permission update failed (${res.status}): ${await res.text()}`);
    return res.json();
  },
  createAdminUser: async (
    user: {
      username: string;
      full_name: string;
      role: string;
      assigned_state_code?: string;
      assigned_lgd_code?: string;
    },
    token: string,
  ): Promise<AdminUser> => {
    const res = await authenticatedFetch(`${API_BASE}/admin/users`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(user),
    });
    if (!res.ok) throw new Error(`User creation failed (${res.status}): ${await res.text()}`);
    return res.json();
  },
  createSubmission: async (
    payload: { source_id: string; dataset_version: string; rows: Record<string, unknown>[] },
    token: string,
  ) => {
    const res = await authenticatedFetch(`${API_BASE}/data-submissions`, {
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
    const res = await authenticatedFetch(`${API_BASE}/data-submissions/${submissionId}/approve`, {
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
