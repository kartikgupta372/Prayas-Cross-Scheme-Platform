import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, DEMO_USERS, loginDemoUser } from "../lib/api";
import type { Principal } from "../lib/types";

const SAMPLE_JSON = JSON.stringify(
  [
    {
      scheme: "MGNREGA",
      kpi: "HH_COVERAGE_PCT",
      district_code: "0812",
      fy: "2026-Q1",
      actual: "9600",
      eligible: "10000",
      custom_note: "verified field batch",
    },
    {
      scheme_id: "MGNREGA",
      kpi_id: "HH_COVERAGE_PCT",
      lgd_code: "0825",
      period: "2026-Q1",
      value: "N/A",
    },
  ],
  null,
  2,
);

export function GovernanceView() {
  const qc = useQueryClient();
  const [selectedUser, setSelectedUser] = useState("admin");
  const [token, setToken] = useState<string | null>(null);
  const [principal, setPrincipal] = useState<Principal | null>(null);
  const [sourceId, setSourceId] = useState("FIELD_UPLOAD");
  const [datasetVersion, setDatasetVersion] = useState("v2.0");
  const [jsonText, setJsonText] = useState(SAMPLE_JSON);
  const [message, setMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleLogin = async (username: string) => {
    setErrorMsg(null);
    setMessage(null);
    try {
      const res = await loginDemoUser(username);
      setToken(res.access_token);
      setPrincipal(res.principal);
      setSelectedUser(username);
      setMessage(`Signed in as ${res.principal.full_name} (${res.principal.role})`);
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  };

  const submissionsQuery = useQuery({
    queryKey: ["submissions", token],
    queryFn: () => api.listSubmissions(token!),
    enabled: Boolean(token),
  });

  const auditQuery = useQuery({
    queryKey: ["audit", token],
    queryFn: () => api.listAuditEvents(token!),
    enabled: Boolean(token),
  });

  const submitMutation = useMutation({
    mutationFn: async () => {
      if (!token) throw new Error("Sign in first.");
      const parsed = JSON.parse(jsonText) as Record<string, unknown>[];
      if (!Array.isArray(parsed)) throw new Error("Payload must be a JSON array of row objects.");
      return api.createSubmission(
        { source_id: sourceId, dataset_version: datasetVersion, rows: parsed },
        token,
      );
    },
    onSuccess: (res) => {
      setErrorMsg(null);
      const s = res.validation_summary;
      setMessage(
        `Submission #${res.submission_id} staged: ${s.valid_row_count} valid, ${s.flagged_row_count} flagged, ${s.rejected_row_count} rejected.`,
      );
      qc.invalidateQueries({ queryKey: ["submissions"] });
      qc.invalidateQueries({ queryKey: ["audit"] });
    },
    onError: (err) => setErrorMsg((err as Error).message),
  });

  const approveMutation = useMutation({
    mutationFn: async (submissionId: number) => {
      if (!token) throw new Error("Sign in first.");
      return api.approveSubmission(submissionId, "Approved via Governance UI", token);
    },
    onSuccess: (res) => {
      setErrorMsg(null);
      setMessage(
        `Submission #${res.submission_id} published (${res.published_observations} observation(s)).`,
      );
      qc.invalidateQueries({ queryKey: ["submissions"] });
      qc.invalidateQueries({ queryKey: ["audit"] });
      qc.invalidateQueries({ queryKey: ["saturation"] });
    },
    onError: (err) => setErrorMsg((err as Error).message),
  });

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-800">
              Demo Role Switcher (Server-Enforced RBAC Simulation)
            </h3>
            <p className="text-xs text-slate-500">
              Issues a signed JWT from FastAPI. Try submitting or approving as District Viewer to see server-side 403 enforcement.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={selectedUser}
              onChange={(e) => setSelectedUser(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            >
              {DEMO_USERS.map((u) => (
                <option key={u.username} value={u.username}>
                  {u.label}
                </option>
              ))}
            </select>
            <button
              onClick={() => handleLogin(selectedUser)}
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
            >
              {principal ? "Switch Role" : "Sign In"}
            </button>
          </div>
        </div>
        {principal && (
          <div className="mt-3 rounded-lg bg-indigo-50 px-3 py-2 text-xs text-indigo-800">
            Active session: <strong>{principal.full_name}</strong> | role:{" "}
            <code className="font-mono">{principal.role}</code>
            {principal.assigned_state_code ? ` | state: ${principal.assigned_state_code}` : ""}
            {principal.assigned_lgd_code ? ` | district: ${principal.assigned_lgd_code}` : ""}
          </div>
        )}
        {message && (
          <div className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            {message}
          </div>
        )}
        {errorMsg && (
          <div className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-800">
            {errorMsg}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <h3 className="mb-3 text-sm font-semibold text-slate-800">
          Flexible Zero-Preassumption Data Ingestion (JSON)
        </h3>
        <div className="mb-3 flex flex-wrap gap-3">
          <input
            value={sourceId}
            onChange={(e) => setSourceId(e.target.value)}
            placeholder="Source ID"
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
          <input
            value={datasetVersion}
            onChange={(e) => setDatasetVersion(e.target.value)}
            placeholder="Dataset Version"
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
          <button
            onClick={() => submitMutation.mutate()}
            disabled={!token || submitMutation.isPending}
            className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            Validate &amp; Stage Submission
          </button>
        </div>
        <textarea
          value={jsonText}
          onChange={(e) => setJsonText(e.target.value)}
          rows={9}
          className="w-full rounded-lg border border-slate-300 bg-slate-50 p-3 font-mono text-xs text-slate-800"
        />
      </div>

      {token && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h3 className="mb-3 text-sm font-semibold text-slate-800">
              Staging &amp; Approval Queue
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2 pr-2">#</th>
                    <th className="py-2 pr-2">Source / Ver</th>
                    <th className="py-2 pr-2">V / F / R</th>
                    <th className="py-2 pr-2">Status</th>
                    <th className="py-2">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(submissionsQuery.data ?? []).map((s) => (
                    <tr key={s.submission_id}>
                      <td className="py-2 pr-2 font-mono">{s.submission_id}</td>
                      <td className="py-2 pr-2">
                        {s.source_id} ({s.dataset_version})
                      </td>
                      <td className="py-2 pr-2">
                        {s.valid_row_count}/{s.flagged_row_count}/{s.rejected_row_count}
                      </td>
                      <td className="py-2 pr-2 font-medium">{s.status}</td>
                      <td className="py-2">
                        {s.status === "PENDING_REVIEW" ? (
                          <button
                            onClick={() => approveMutation.mutate(s.submission_id)}
                            className="rounded bg-indigo-600 px-2 py-1 text-white hover:bg-indigo-700"
                          >
                            Approve
                          </button>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h3 className="mb-3 text-sm font-semibold text-slate-800">
              Append-Only Audit Log
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2 pr-2">Actor</th>
                    <th className="py-2 pr-2">Action</th>
                    <th className="py-2">Resource</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(auditQuery.data ?? []).slice(0, 15).map((e) => (
                    <tr key={e.event_id}>
                      <td className="py-2 pr-2 font-mono">
                        {e.actor_id} ({e.actor_role})
                      </td>
                      <td className="py-2 pr-2 font-medium text-indigo-700">{e.action}</td>
                      <td className="py-2 text-slate-600">
                        {e.resource_type}#{e.resource_id ?? "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

