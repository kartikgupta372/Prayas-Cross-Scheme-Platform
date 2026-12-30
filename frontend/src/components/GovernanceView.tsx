import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../context/AuthContext";
import { api, apiGet } from "../lib/api";
import type { DataSubmissionSummary, DatasetPermission } from "../lib/types";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

interface CheckedRow {
  row_index: number;
  status: string;
  canonical: Record<string, string | number | null>;
  flags: string[];
  errors: string[];
}

interface Preview extends DataSubmissionSummary {
  rows: CheckedRow[];
  review_notes: string | null;
  reviewed_at: string | null;
}

const field = "block min-w-0 space-y-1 text-sm font-medium";
const card = "min-w-0 space-y-4 rounded-xl border bg-card p-4 text-card-foreground shadow-sm";
const notesStyle = "block w-full rounded-lg border bg-background p-3 text-sm focus-visible:outline-2 focus-visible:outline-ring";
const displayStatus = (value: string) => value.toLowerCase().replaceAll("_", " ");
const sample = JSON.stringify([
  { scheme: "MGNREGA", kpi: "HH_COVERAGE_PCT", district_code: "0812", period: "2026-Q1", actual: 9500, eligible: 10000 },
  { scheme: "MGNREGA", kpi: "HH_COVERAGE_PCT", district_code: "0825", period: "2026-Q1", value: null },
], null, 2);

function RowPreview({ rows }: { rows: CheckedRow[] }) {
  return (
    <ol className="max-h-96 space-y-2 overflow-auto" aria-label="Validated rows">
      {rows.map((row) => {
        const c = row.canonical;
        return (
          <li key={row.row_index} className="space-y-1 rounded-lg border bg-muted/40 p-3 text-sm wrap-anywhere">
            <div className="flex flex-wrap justify-between gap-2 font-medium">
              <span>Row {row.row_index + 1} · LGD {c.geography_lgd_code ?? "missing"}</span>
              <span className="capitalize">{displayStatus(row.status)}</span>
            </div>
            <p>{c.scheme_id ?? "Missing scheme"} · {c.kpi_id ?? "Missing KPI"} · {c.period ?? "Missing period"}</p>
            <p className="tabular-nums">Value {c.value ?? "—"} · Actual {c.numerator_value ?? "—"} · Eligible {c.denominator_value ?? "—"}</p>
            {[...row.errors, ...row.flags].map((reason) => (
              <p className="font-medium text-amber-800 dark:text-amber-300" key={reason}>{displayStatus(reason)}</p>
            ))}
          </li>
        );
      })}
    </ol>
  );
}

function StageBatch({ token, onStaged }: { token: string; onStaged: (id: number) => void }) {
  const [source, setSource] = useState("");
  const [version, setVersion] = useState("");
  const [payload, setPayload] = useState("");
  const stage = useMutation({
    mutationFn: async () => {
      let rows: unknown;
      try {
        rows = JSON.parse(payload);
      } catch {
        throw new Error("Enter rows as a JSON array. Load the example to see the format.");
      }
      if (!Array.isArray(rows) || !rows.length || rows.some(row => !row || typeof row !== "object" || Array.isArray(row))) {
        throw new Error("Enter at least one row as a JSON object in an array.");
      }
      return api.createSubmission({ source_id: source.trim(), dataset_version: version.trim(), rows }, token);
    },
    onSuccess: (result) => {
      setPayload("");
      onStaged(result.submission_id);
    },
  });
  return (
    <form className={card} onSubmit={event => { event.preventDefault(); stage.mutate(); }}>
      <h2 className="font-semibold">Stage observations</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={field}>Source ID
          <Input required maxLength={128} placeholder="Field survey" value={source} onChange={e => setSource(e.target.value)} />
        </label>
        <label className={field}>Dataset version
          <Input required maxLength={64} placeholder="v1.0" value={version} onChange={e => setVersion(e.target.value)} />
        </label>
      </div>
      <label className={field}>District rows (JSON array)
        <textarea required className={notesStyle + " font-mono"} rows={6} value={payload}
          placeholder="Paste survey rows or load the synthetic example" onChange={e => setPayload(e.target.value)} />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={stage.isPending || !source.trim() || !version.trim() || !payload.trim()}>
          {stage.isPending ? "Validating…" : "Validate and stage"}
        </Button>
        <Button type="button" variant="outline" disabled={!!payload.trim() || stage.isPending}
          onClick={() => { setPayload(sample); setSource("SYNTHETIC_SAMPLE"); setVersion("v1"); }}>
          Load sample rows
        </Button>
      </div>
      {stage.error && <p role="alert" className="text-sm text-destructive wrap-anywhere">{stage.error.message}</p>}
      {stage.data && <p role="status" className="text-sm">Batch #{stage.data.submission_id} staged for independent review.
        {" "}{stage.data.validation_summary.valid_row_count} valid · {stage.data.validation_summary.flagged_row_count} flagged · {stage.data.validation_summary.rejected_row_count} excluded
      </p>}
    </form>
  );
}

function BatchReview({ id, userId, token, canEdit }: { id: number; userId: string; token: string; canEdit: boolean }) {
  const cache = useQueryClient();
  const [notes, setNotes] = useState("");
  const preview = useQuery({
    queryKey: ["submission", userId, id],
    queryFn: () => apiGet<Preview>(`/data-submissions/${id}`, token),
    retry: false,
  });
  const decision = useMutation({
    mutationFn: (approve: boolean) => approve
      ? api.approveSubmission(id, notes.trim(), token)
      : api.rejectSubmission(id, notes.trim(), token),
    onSuccess: () => cache.invalidateQueries(),
    onError: () => cache.invalidateQueries({ queryKey: ["submission", userId, id] }),
  });
  if (preview.error) return <p role="alert">Unable to open this batch. Refresh the queue.</p>;
  const batch = preview.data;
  if (!batch) return <p role="status">Loading review…</p>;
  const eligible = batch.valid_row_count + batch.flagged_row_count;
  const own = batch.submitted_by === userId;
  return (
    <section className={card} aria-label="Batch details">
      <h2 className="font-semibold">Review #{id} · {batch.source_id} · {batch.dataset_version}</h2>
      <p className="text-sm">Submitted by {batch.submitted_by} · {new Date(batch.created_at).toLocaleString()}</p>
      <RowPreview rows={batch.rows} />
      {batch.status !== "PENDING_REVIEW" ? (
        <div role="status" className="rounded-lg bg-muted p-3 text-sm">
          <strong className="capitalize">{displayStatus(batch.status)}</strong> by {batch.reviewed_by}
          {batch.reviewed_at && <> · {new Date(batch.reviewed_at).toLocaleString()}</>}
          <p className="mt-1 whitespace-pre-wrap wrap-anywhere">{batch.review_notes}</p>
        </div>
      ) : own ? <p className="text-sm">A different reviewer must decide on your batch.</p> : canEdit && (
        <>
          <p className="text-sm">Approval publishes {eligible} rows including {batch.flagged_row_count} flagged. {batch.rejected_row_count} rejected rows stay excluded.</p>
          <label className={field}>Decision notes (required)
            <textarea className={notesStyle} rows={3} maxLength={1000} value={notes} onChange={event => setNotes(event.target.value)} />
          </label>
          <div className="flex flex-wrap gap-3">
            <Button disabled={!notes.trim() || !eligible || decision.isPending} onClick={() => decision.mutate(true)}>Approve and publish</Button>
            <Button variant="destructive" disabled={!notes.trim() || decision.isPending} onClick={() => decision.mutate(false)}>Reject batch</Button>
          </div>
          {decision.error && <p role="alert" className="text-sm text-destructive wrap-anywhere">{decision.error.message}</p>}
        </>
      )}
    </section>
  );
}

export function GovernanceView() {
  const { principal, token } = useAuth();
  const cache = useQueryClient();
  const [selected, setSelected] = useState<number | null>(null);
  const userId = principal?.user_id;
  const permissions = useQuery({
    queryKey: ["my-permissions", userId],
    queryFn: () => apiGet<DatasetPermission[]>("/auth/permissions", token),
    enabled: Boolean(token),
    retry: false,
  });
  const observations = permissions.data?.find(grant => grant.dataset_key === "observations");
  const queue = useQuery({
    queryKey: ["submissions", userId],
    queryFn: () => api.listSubmissions(token!),
    enabled: Boolean(token && observations?.can_read),
    retry: false,
  });
  const audit = useQuery({
    queryKey: ["submission-audit", userId],
    queryFn: () => api.listAuditEvents(token!),
    enabled: Boolean(token && permissions.data?.some(grant => grant.dataset_key === "audit" && grant.can_read)),
    retry: false,
  });
  if (!token || !principal) return null;
  if (permissions.isError) return <p role="alert">Could not load account permissions.</p>;
  if (!permissions.data) return <p role="status">Checking access…</p>;
  const batches = queue.data ?? [];
  const active = selected ?? batches[0]?.submission_id;
  const pending = batches.filter(batch => batch.status === "PENDING_REVIEW").length;
  return (
    <div className="min-w-0 space-y-5 text-foreground">
      {observations?.can_add && <StageBatch key={principal.user_id} token={token} onStaged={id => {
        setSelected(id);
        void cache.invalidateQueries({ queryKey: ["submissions"] });
        void cache.invalidateQueries({ queryKey: ["submission-audit"] });
      }} />}
      {!observations?.can_read ? <p role="status">Observation read access is required to view submissions.</p> : (
        <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(16rem,2fr)_minmax(0,3fr)]">
          <section className={card} aria-label="Submission queue">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">Review queue · {pending} pending</h2>
              <Button variant="outline" onClick={() => void cache.invalidateQueries({queryKey: ["submissions"]})}>Refresh</Button>
            </div>
            {queue.isPending && <p role="status">Loading submissions…</p>}
            {queue.error && <p role="alert">Unable to load submissions.</p>}
            {queue.isSuccess && !batches.length && <p className="text-sm text-muted-foreground">No submissions in your scope.</p>}
            <div className="max-h-96 space-y-2 overflow-y-auto">
              {batches.map(batch => (
                <button key={batch.submission_id} type="button" aria-pressed={active === batch.submission_id}
                  onClick={() => setSelected(batch.submission_id)}
                  className="block w-full space-y-1 rounded-lg border p-3 text-left text-sm wrap-anywhere hover:bg-muted aria-pressed:border-primary aria-pressed:bg-secondary">
                  <strong>#{batch.submission_id} · {batch.source_id} · {batch.dataset_version}</strong>
                  <p className="capitalize">{displayStatus(batch.status)}</p>
                  <p>{batch.valid_row_count} valid · {batch.flagged_row_count} flagged · {batch.rejected_row_count} excluded</p>
                </button>
              ))}
            </div>
          </section>
          {active && queue.isSuccess && <BatchReview key={active} id={active} userId={principal.user_id} token={token} canEdit={Boolean(observations.can_edit)} />}
        </div>
      )}
      {audit.error && <p role="alert">Unable to load audit history.</p>}
      {audit.data && <section className={card}>
        <h2 className="font-semibold">Recent submission activity</h2>
        {!audit.data.some(event => event.resource_type === "data_submission") && (
          <p className="text-sm text-muted-foreground">No submission activity among recent audit events.</p>
        )}
        <ul className="divide-y">
          {audit.data.filter(event => event.resource_type === "data_submission").slice(0, 12).map(event => (
            <li className="flex flex-wrap justify-between gap-x-3 py-2 text-sm" key={event.event_id}>
              <span>#{event.resource_id} · {displayStatus(event.action.replace("DATA_SUBMISSION_", ""))} · {event.actor_id}</span>
              <time dateTime={event.created_at}>{new Date(event.created_at).toLocaleString()}</time>
            </li>
          ))}
        </ul>
      </section>}
    </div>
  );
}
