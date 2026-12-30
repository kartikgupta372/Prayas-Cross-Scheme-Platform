import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../context/AuthContext";
import { authenticatedFetch } from "../lib/api";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

const fields = [
  ["scheme_id", "Scheme ID", "DEMO_WATER", 64],
  ["scheme_name", "Scheme name", "Synthetic water access", 255],
  ["ministry", "Ministry", "Demo water department", 255],
  ["sector", "Sector", "Water", 128],
  ["target_population", "Target population", "Eligible test households", 255],
  ["kpi_id", "KPI ID", "DEMO_WATER_PCT", 64],
  ["kpi_name", "Primary KPI name", "Water supply coverage", 255],
  ["numerator_definition", "Numerator", "Households receiving water", 500],
  ["denominator_definition", "Denominator", "Eligible households", 500],
  ["source_reference", "Synthetic source reference", "Demo survey", 255],
  ["dataset_version", "Dataset version", "v1.0", 64],
] as const;

type Draft = Record<string, string | number>;
interface Preview {
  preview_id: number;
  draft: Draft;
}

const label = "block min-w-0 space-y-1.5 text-sm font-medium";
const code = "[A-Z][A-Z0-9_\\-]{2,63}";

export function Onboarding() {
  const { token, principal } = useAuth();
  const cache = useQueryClient();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  if (!token || principal?.role !== "platform_admin") return null;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = preview
      ? { preview_id: preview.preview_id, confirmed: data.has("confirmed") }
      : { ...Object.fromEntries(data), saturation_threshold_pct: Number(data.get("saturation_threshold_pct")) };
    setPending(true);
    setError("");
    setMessage("");
    try {
      const response = await authenticatedFetch(
        `/api/v1/admin/onboarding/${preview ? "register" : "preview"}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify(payload),
        },
      );
      const result = await response.json();
      if (!response.ok) {
        const issue = result.detail;
        if (Array.isArray(issue)) {
          throw new Error(issue.map(item => item.msg).join(" "));
        }
        throw new Error(typeof issue === "string" ? issue : "Check the catalog fields.");
      }
      if (!preview) {
        setPreview(result);
        return;
      }
      setMessage(`Registered ${result.scheme_id} with primary KPI ${result.kpi_id}. Observations can now be staged for independent review.`);
      form.reset();
      setPreview(null);
      await cache.invalidateQueries();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Catalog request failed. Please retry.");
    } finally {
      setPending(false);
    }
  }

  return (
    <details open className="min-w-0 rounded-xl border bg-card p-4 text-card-foreground">
      <summary className="cursor-pointer rounded font-semibold focus-visible:outline-2 focus-visible:outline-ring">
        Register a synthetic scheme and KPI
      </summary>
      <form onSubmit={submit} className="mt-4 space-y-4" aria-busy={pending}>
        <p className="text-sm text-muted-foreground">
          District coverage · Quarterly · Numerator ÷ denominator × 100 · Higher is better
        </p>
        <fieldset hidden={!!preview} disabled={pending || !!preview}>
          <legend className="mb-3 text-sm">IDs start with a capital letter. Use 3–64 uppercase letters, digits, hyphens or underscores.</legend>
          <div className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {fields.map(([key, title, example, limit]) => {
              const isId = key === "scheme_id" || key === "kpi_id";
              const version = key === "dataset_version";
              return (
                <label className={label} key={key}>{title}
                  <Input name={key} placeholder={example} required maxLength={limit}
                    minLength={version ? 1 : 3}
                    pattern={isId ? code : version ? "[A-Za-z0-9][A-Za-z0-9._\\-]*" : undefined}
                  />
                </label>
              );
            })}
            <label className={label}>Beneficiary unit
              <select name="beneficiary_unit" required className="h-9 w-full rounded-lg border bg-background px-2">
                <option value="household">Household</option>
                <option value="person">Person</option>
                <option value="farmer_family">Farmer family</option>
              </select>
            </label>
            <label className={label}>Saturation threshold (%)
              <Input name="saturation_threshold_pct" type="number" required defaultValue={95} min="0.01" max="100" step="0.01" />
            </label>
          </div>
        </fieldset>
        {preview && (
          <>
            <h3 className="font-semibold">Synthetic catalog preview #{preview.preview_id}</h3>
            <dl className="grid gap-3 rounded-lg bg-muted p-3 text-sm sm:grid-cols-2">
              {[...fields, ["beneficiary_unit", "Beneficiary unit"], ["saturation_threshold_pct", "Threshold (%)"]].map(([name, title]) => (
                <div key={name} className="min-w-0">
                  <dt className="text-muted-foreground">{title}</dt>
                  <dd className="font-medium wrap-anywhere">{preview.draft[name]}</dd>
                </div>
              ))}
            </dl>
            <p className="text-sm">Preview valid for 15 minutes. Registration creates catalog metadata only.</p>
            <label className="flex items-start gap-2 text-sm">
              <input className="mt-1" name="confirmed" type="checkbox" required disabled={pending} />
              I have checked the definitions and confirm this entry is synthetic.
            </label>
          </>
        )}
        {message && <p role="status" className="text-sm wrap-anywhere">{message}</p>}
        {error && <p role="alert" className="text-sm text-destructive wrap-anywhere">{error}</p>}
        <div className="flex flex-wrap gap-2">
          {preview && <Button type="button" variant="outline" disabled={pending}
            onClick={() => { setPreview(null); setError(""); }}>Edit definitions</Button>}
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : preview ? "Confirm registration" : "Preview definitions"}
          </Button>
        </div>
      </form>
    </details>
  );
}
