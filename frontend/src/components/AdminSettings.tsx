import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import type { DatasetPermission } from "../lib/types";
import { useAuth } from "../context/AuthContext";

const DATASETS = [
  { key: "catalog", label: "Scheme & KPI catalog" },
  { key: "observations", label: "Observations & submissions" },
  { key: "analytics", label: "Comparisons & forecasts" },
  { key: "audit", label: "Audit log" },
];

const REGULAR_ROLES = [
  "central_analyst",
  "state_data_contributor",
  "state_analyst",
  "district_viewer",
];

export function AdminSettings() {
  const { principal, token } = useAuth();
  const queryClient = useQueryClient();
  const [selectedUserId, setSelectedUserId] = useState("");
  const [draft, setDraft] = useState<DatasetPermission[]>([]);
  const [form, setForm] = useState({
    username: "",
    full_name: "",
    role: "district_viewer",
    assigned_state_code: "",
    assigned_lgd_code: "",
  });
  const [message, setMessage] = useState<string | null>(null);

  const users = useQuery({
    queryKey: ["admin-users", principal?.user_id],
    queryFn: () => api.listAdminUsers(token!),
    enabled: Boolean(token && principal?.role === "platform_admin"),
  });
  const selectedUser = users.data?.find((user) => user.user_id === selectedUserId);
  const permissions = useQuery({
    queryKey: ["admin-permissions", selectedUserId],
    queryFn: () => api.listUserPermissions(selectedUserId, token!),
    enabled: Boolean(token && selectedUserId && selectedUser?.role !== "platform_admin"),
  });
  const audit = useQuery({
    queryKey: ["audit", principal?.user_id],
    queryFn: () => api.listAuditEvents(token!),
    enabled: Boolean(token && principal?.role === "platform_admin"),
  });

  useEffect(() => {
    if (!selectedUserId && users.data?.length) {
      const firstEditable = users.data.find((user) => user.role !== "platform_admin");
      if (firstEditable) setSelectedUserId(firstEditable.user_id);
    }
  }, [selectedUserId, users.data]);

  useEffect(() => {
    if (permissions.data) setDraft(permissions.data);
  }, [permissions.data]);

  const savePermissions = useMutation({
    mutationFn: () => api.saveUserPermissions(selectedUserId, draft, token!),
    onSuccess: (saved) => {
      setDraft(saved);
      setMessage("Permissions saved and recorded in the audit log.");
      queryClient.invalidateQueries({ queryKey: ["admin-permissions", selectedUserId] });
      queryClient.invalidateQueries({ queryKey: ["audit"] });
    },
    onError: (error: Error) => setMessage(error.message),
  });

  const createUser = useMutation({
    mutationFn: () =>
      api.createAdminUser(
        {
          ...form,
          assigned_state_code: form.assigned_state_code || undefined,
          assigned_lgd_code: form.assigned_lgd_code || undefined,
        },
        token!,
      ),
    onSuccess: (user) => {
      setMessage(`${user.username} created with read-only access.`);
      setForm({
        username: "",
        full_name: "",
        role: "district_viewer",
        assigned_state_code: "",
        assigned_lgd_code: "",
      });
      setSelectedUserId(user.user_id);
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      queryClient.invalidateQueries({ queryKey: ["audit"] });
    },
    onError: (error: Error) => setMessage(error.message),
  });

  if (principal?.role !== "platform_admin") {
    return (
      <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
        Admin access required.
      </div>
    );
  }

  const setPermission = (datasetKey: string, key: "can_read" | "can_edit" | "can_add", value: boolean) => {
    setDraft((current) =>
      current.map((permission) =>
        permission.dataset_key === datasetKey ? { ...permission, [key]: value } : permission,
      ),
    );
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">Authentication & authorization</h2>
        <p className="mt-1 text-xs text-slate-500">Signed in: {principal.full_name} · platform administrator</p>
      </div>

      {message && <div role="status" className="rounded-lg bg-indigo-50 p-3 text-sm text-indigo-800">{message}</div>}
      {users.error && <div role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{(users.error as Error).message}</div>}

      <section className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <form
          className="space-y-3 rounded-xl border border-slate-200 bg-white p-4"
          onSubmit={(event) => {
            event.preventDefault();
            setMessage(null);
            createUser.mutate();
          }}
        >
          <h3 className="font-semibold text-slate-900">Provision account</h3>
          <label className="grid gap-1 text-xs text-slate-600">
            Username
            <input required value={form.username} onChange={(event) => setForm({ ...form, username: event.target.value })} className="rounded border border-slate-300 px-3 py-2 text-sm" />
          </label>
          <label className="grid gap-1 text-xs text-slate-600">
            Full name
            <input required value={form.full_name} onChange={(event) => setForm({ ...form, full_name: event.target.value })} className="rounded border border-slate-300 px-3 py-2 text-sm" />
          </label>
          <label className="grid gap-1 text-xs text-slate-600">
            Role
            <select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })} className="rounded border border-slate-300 px-3 py-2 text-sm">
              {REGULAR_ROLES.map((role) => <option key={role} value={role}>{role.replaceAll("_", " ")}</option>)}
            </select>
          </label>
          {form.role.startsWith("state_") && (
            <label className="grid gap-1 text-xs text-slate-600">
              Assigned state code
              <input value={form.assigned_state_code} onChange={(event) => setForm({ ...form, assigned_state_code: event.target.value.toUpperCase() })} className="rounded border border-slate-300 px-3 py-2 text-sm" />
            </label>
          )}
          {form.role === "district_viewer" && (
            <label className="grid gap-1 text-xs text-slate-600">
              Assigned district LGD code
              <input value={form.assigned_lgd_code} onChange={(event) => setForm({ ...form, assigned_lgd_code: event.target.value })} className="rounded border border-slate-300 px-3 py-2 text-sm" />
            </label>
          )}
          <button disabled={createUser.isPending} className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
            Create read-only account
          </button>
        </form>

        <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h3 className="font-semibold text-slate-900">Dataset permissions</h3>
            <label className="grid gap-1 text-xs text-slate-600">
              Account
              <select value={selectedUserId} onChange={(event) => setSelectedUserId(event.target.value)} className="min-w-52 rounded border border-slate-300 px-3 py-2 text-sm">
                {(users.data ?? []).map((user) => (
                  <option key={user.user_id} value={user.user_id} disabled={user.role === "platform_admin"}>
                    {user.full_name} · {user.role}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {selectedUser?.role === "platform_admin" ? (
            <p className="text-sm text-slate-600">Administrator access is fixed and cannot be changed here.</p>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2 pr-3">Dataset</th>
                      <th className="px-2 py-2">Read</th>
                      <th className="px-2 py-2">Edit</th>
                      <th className="px-2 py-2">Add</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {DATASETS.map((dataset) => {
                      const permission = draft.find((item) => item.dataset_key === dataset.key);
                      return (
                        <tr key={dataset.key}>
                          <td className="py-2 pr-3 font-medium text-slate-800">{dataset.label}</td>
                          {(["can_read", "can_edit", "can_add"] as const).map((key) => (
                            <td key={key} className="px-2 py-2">
                              <input
                                type="checkbox"
                                aria-label={`${dataset.label} ${key.replace("can_", "")}`}
                                checked={permission?.[key] ?? false}
                                onChange={(event) => setPermission(dataset.key, key, event.target.checked)}
                              />
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <button
                onClick={() => { setMessage(null); savePermissions.mutate(); }}
                disabled={!selectedUserId || savePermissions.isPending || permissions.isLoading}
                className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                Save permissions
              </button>
            </>
          )}
        </section>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <h3 className="mb-3 font-semibold text-slate-900">Permission audit log</h3>
        {audit.error && <div role="alert" className="text-sm text-rose-700">{(audit.error as Error).message}</div>}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr><th className="py-2 pr-3">Time</th><th className="py-2 pr-3">Actor</th><th className="py-2 pr-3">Action</th><th className="py-2">User / resource</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(audit.data ?? []).map((event) => (
                <tr key={event.event_id}>
                  <td className="py-2 pr-3">{new Date(event.created_at).toLocaleString()}</td>
                  <td className="py-2 pr-3">{event.actor_id}</td>
                  <td className="py-2 pr-3">{event.action}</td>
                  <td className="py-2">{event.resource_type}#{event.resource_id ?? "—"}</td>
                </tr>
              ))}
              {!audit.isLoading && (audit.data?.length ?? 0) === 0 && (
                <tr><td colSpan={4} className="py-4 text-center text-slate-500">No audit events.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
