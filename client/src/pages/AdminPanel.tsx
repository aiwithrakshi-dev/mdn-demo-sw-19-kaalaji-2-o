/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { CREDIT } from "@shared/credits";
import { Credit } from "@/components/Brand";
import "@/styles/workspace.css";

type Plan = {
  id: string;
  label: string;
  description: string;
  billing: "none";
  active: boolean;
  familyLimit: number | null;
};
type ScriptRow = {
  id: number;
  language: string;
  version: number;
  status: string;
  scriptJSON: Record<string, unknown>;
  approvedAt?: string | null;
};
type SummaryData = {
  families: number;
  coordinators: number;
  vendors: number;
  queue: {
    total: number;
    byStatus: Record<string, number>;
    byKind: Record<string, number>;
  };
};
type SystemData = {
  queue: SummaryData["queue"];
  integrations: Array<{
    key: string;
    label: string;
    status: string;
    mode: string;
    detail: string;
  }>;
  mediaMetadata: { videoRecords: number };
};
type WatermarkData = {
  credit: typeof CREDIT;
  settings: Record<string, unknown>;
};
type AdminData =
  | { plans: Plan[]; scripts: ScriptRow[] }
  | SummaryData
  | SystemData
  | WatermarkData;

const SECTION_COPY: Record<
  string,
  { title: string; description: string; endpoint: string }
> = {
  summary: {
    title: "Overview",
    description:
      "A steady view of platform operations and supported demo work.",
    endpoint: "/api/v1/admin/summary",
  },
  plans: {
    title: "Plans",
    description:
      "Manage persisted plan settings. The demo plan has no billing or checkout.",
    endpoint: "/api/v1/admin/plans",
  },
  scripts: {
    title: "Call scripts",
    description:
      "Review and approve deterministic call-script versions; no medical content is generated dynamically.",
    endpoint: "/api/v1/admin/scripts",
  },
  system: {
    title: "System",
    description:
      "Real queue aggregates and explicit simulated integration status.",
    endpoint: "/api/v1/admin/system",
  },
  watermark: {
    title: "Watermark",
    description:
      "Preview the shared required credit and read its persisted metadata.",
    endpoint: "/api/v1/admin/watermark",
  },
};

async function requestJSON<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    ...init,
  });
  const body = (await response.json().catch(() => ({}))) as {
    error?: { message?: string } | string;
  } & T;
  if (!response.ok) {
    const error =
      typeof body.error === "string" ? body.error : body.error?.message;
    throw new Error(error || `Request failed (${response.status})`);
  }
  return body;
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="ws-empty">
      <ShieldCheck size={24} aria-hidden="true" />
      <h3>{title}</h3>
      <p>{body}</p>
    </div>
  );
}
function ErrorState({
  message,
  retry,
}: {
  message: string;
  retry: () => void;
}) {
  return (
    <div className="ws-error" role="alert">
      <AlertCircle size={24} aria-hidden="true" />
      <h2>We couldn&apos;t load this view</h2>
      <p>{message}</p>
      <button
        className="ws-button ws-button-secondary ws-button-small"
        type="button"
        onClick={retry}
      >
        <RefreshCw size={16} aria-hidden="true" />
        Try again
      </button>
      <div className="ws-credit">
        <Credit />
      </div>
    </div>
  );
}
function MutationError({ errors }: { errors: unknown[] }) {
  const error = errors.find(Boolean);
  if (!error) return null;
  return (
    <div className="ws-error" role="alert">
      <AlertCircle size={20} aria-hidden="true" />
      <p>
        {error instanceof Error
          ? error.message
          : "That change could not be saved. Please try again."}
      </p>
    </div>
  );
}
function LoadingState() {
  return (
    <div
      className="ws-skeleton"
      aria-busy="true"
      aria-label="Loading admin view"
    >
      <div className="ws-skeleton-line short" />
      <div className="ws-skeleton-line large" />
      <div className="ws-grid ws-grid-2">
        <div className="ws-skeleton-line large" />
        <div className="ws-skeleton-line large" />
      </div>
      <div className="ws-credit">
        <Credit />
      </div>
    </div>
  );
}
function Status({ value }: { value: string }) {
  const normalized = value.toLowerCase();
  const tone =
    normalized.includes("approved") ||
    normalized.includes("active") ||
    normalized.includes("connected")
      ? "ws-status-good"
      : normalized.includes("simulated") || normalized.includes("draft")
        ? "ws-status-info"
        : "";
  return (
    <span className={`ws-status ${tone}`}>{value.replaceAll("_", " ")}</span>
  );
}
function PageHead({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <header className="ws-page-head">
      <div>
        <div className="ws-eyebrow">Platform admin</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
    </header>
  );
}

function SummaryView({ data }: { data: SummaryData }) {
  return (
    <>
      <section className="ws-grid ws-grid-3">
        <div className="ws-card ws-stat">
          <span className="ws-stat-label">Families</span>
          <strong className="ws-stat-value">{data.families}</strong>
        </div>
        <div className="ws-card ws-stat">
          <span className="ws-stat-label">Coordinators</span>
          <strong className="ws-stat-value">{data.coordinators}</strong>
        </div>
        <div className="ws-card ws-stat">
          <span className="ws-stat-label">Vendors</span>
          <strong className="ws-stat-value">{data.vendors}</strong>
        </div>
      </section>
      <section className="ws-section ws-grid ws-grid-2">
        <article className="ws-card">
          <div className="ws-section-title">
            <h2>Queue jobs</h2>
            <Status value={`${data.queue.total} total`} />
          </div>
          {data.queue.total ? (
            <div className="ws-list" style={{ marginTop: 18 }}>
              {Object.entries(data.queue.byStatus).map(([status, count]) => (
                <div className="ws-list-item" key={status}>
                  <div className="ws-list-copy">
                    <strong>{status.replaceAll("_", " ")}</strong>
                    <span>Persisted queue jobs</span>
                  </div>
                  <span className="ws-eyebrow">{count}</span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="No queue jobs"
              body="The persisted job queue is currently empty."
            />
          )}
        </article>
        <article className="ws-card">
          <h2>Platform boundary</h2>
          <p>
            Admin controls cover plans, approved scripts, required credits and
            system visibility. Vendor checks and family routing belong to the
            coordinator lead console.
          </p>
          <div className="ws-credit">
            <Credit />
          </div>
        </article>
      </section>
    </>
  );
}

function PlansView({ data }: { data: { plans: Plan[] } }) {
  const queryClient = useQueryClient();
  const [newPlan, setNewPlan] = useState<Plan>({
    id: "",
    label: "",
    description: "",
    billing: "none",
    active: true,
    familyLimit: null,
  });
  const [drafts, setDrafts] = useState<Record<string, Plan>>({});
  useEffect(
    () =>
      setDrafts(Object.fromEntries(data.plans.map(plan => [plan.id, plan]))),
    [data.plans]
  );
  const save = useMutation({
    mutationFn: (plan: Plan) =>
      requestJSON(`/api/v1/admin/plans/${encodeURIComponent(plan.id)}`, {
        method: "PATCH",
        body: JSON.stringify(plan),
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["admin", "plans"] }),
  });
  const create = useMutation({
    mutationFn: (plan: Plan) =>
      requestJSON("/api/v1/admin/plans", {
        method: "POST",
        body: JSON.stringify(plan),
      }),
    onSuccess: () => {
      setNewPlan({
        id: "",
        label: "",
        description: "",
        billing: "none",
        active: true,
        familyLimit: null,
      });
      queryClient.invalidateQueries({ queryKey: ["admin", "plans"] });
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) =>
      requestJSON(`/api/v1/admin/plans/${encodeURIComponent(id)}`, {
        method: "DELETE",
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["admin", "plans"] }),
  });
  const submitNew = (event: FormEvent) => {
    event.preventDefault();
    if (newPlan.id.trim() && newPlan.label.trim())
      create.mutate({
        ...newPlan,
        id: newPlan.id.trim(),
        label: newPlan.label.trim(),
      });
  };
  return (
    <>
      <MutationError errors={[create.error, save.error, remove.error]} />
      <article className="ws-card">
        <div className="ws-section-title">
          <div>
            <h2>Add a plan</h2>
            <p>Stored in app settings and available to the platform API.</p>
          </div>
        </div>
        <form
          className="ws-form"
          style={{ marginTop: 18 }}
          onSubmit={submitNew}
        >
          <div className="ws-form-grid">
            <div className="ws-field">
              <label htmlFor="new-plan-id">Plan identifier</label>
              <input
                id="new-plan-id"
                className="ws-input"
                value={newPlan.id}
                onChange={event =>
                  setNewPlan({ ...newPlan, id: event.target.value })
                }
                placeholder="community"
                required
              />
            </div>
            <div className="ws-field">
              <label htmlFor="new-plan-label">Label</label>
              <input
                id="new-plan-label"
                className="ws-input"
                value={newPlan.label}
                onChange={event =>
                  setNewPlan({ ...newPlan, label: event.target.value })
                }
                placeholder="Community plan"
                required
              />
            </div>
          </div>
          <div className="ws-field">
            <label htmlFor="new-plan-description">Description</label>
            <textarea
              id="new-plan-description"
              className="ws-textarea"
              value={newPlan.description}
              onChange={event =>
                setNewPlan({ ...newPlan, description: event.target.value })
              }
              required
            />
          </div>
          <button
            className="ws-button ws-button-primary ws-button-small"
            type="submit"
            disabled={create.isPending}
          >
            {create.isPending ? "Saving…" : "Create plan"}
          </button>
        </form>
      </article>
      <section className="ws-section">
        {data.plans.length ? (
          data.plans.map(plan => {
            const draft = drafts[plan.id] ?? plan;
            return (
              <article className="ws-card" key={plan.id}>
                <div className="ws-card-head">
                  <div>
                    <h2>{plan.label}</h2>
                    <p>{plan.id} · No billing</p>
                  </div>
                  <Status value={plan.active ? "active" : "inactive"} />
                </div>
                <form
                  className="ws-form"
                  style={{ marginTop: 18 }}
                  onSubmit={event => {
                    event.preventDefault();
                    save.mutate(draft);
                  }}
                >
                  <div className="ws-field">
                    <label htmlFor={`plan-label-${plan.id}`}>Label</label>
                    <input
                      id={`plan-label-${plan.id}`}
                      className="ws-input"
                      value={draft.label}
                      onChange={event =>
                        setDrafts({
                          ...drafts,
                          [plan.id]: { ...draft, label: event.target.value },
                        })
                      }
                    />
                  </div>
                  <div className="ws-field">
                    <label htmlFor={`plan-description-${plan.id}`}>
                      Description
                    </label>
                    <textarea
                      id={`plan-description-${plan.id}`}
                      className="ws-textarea"
                      value={draft.description}
                      onChange={event =>
                        setDrafts({
                          ...drafts,
                          [plan.id]: {
                            ...draft,
                            description: event.target.value,
                          },
                        })
                      }
                    />
                  </div>
                  <div className="ws-actions">
                    <button
                      className="ws-button ws-button-primary ws-button-small"
                      type="submit"
                      disabled={save.isPending}
                    >
                      {save.isPending ? "Saving…" : "Save changes"}
                    </button>
                    <button
                      className="ws-button ws-button-secondary ws-button-small"
                      type="button"
                      onClick={() => remove.mutate(plan.id)}
                      disabled={remove.isPending}
                    >
                      Delete plan
                    </button>
                  </div>
                </form>
              </article>
            );
          })
        ) : (
          <div className="ws-card">
            <EmptyState
              title="No plans saved"
              body="Create the first persisted plan to make it available to the platform API."
            />
          </div>
        )}
      </section>
    </>
  );
}

function ScriptsView({ data }: { data: { scripts: ScriptRow[] } }) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<Record<number, string>>({});
  const [newLanguage, setNewLanguage] = useState<"en" | "hi" | "kn">("en");
  const [newJSON, setNewJSON] = useState("{}");
  const save = useMutation({
    mutationFn: ({
      id,
      scriptJSON,
    }: {
      id: number;
      scriptJSON: Record<string, unknown>;
    }) =>
      requestJSON(`/api/v1/admin/scripts/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ scriptJSON }),
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["admin", "scripts"] }),
  });
  const create = useMutation({
    mutationFn: (body: {
      language: string;
      scriptJSON: Record<string, unknown>;
    }) =>
      requestJSON("/api/v1/admin/scripts", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      setNewJSON("{}");
      queryClient.invalidateQueries({ queryKey: ["admin", "scripts"] });
    },
  });
  const approve = useMutation({
    mutationFn: (id: number) =>
      requestJSON(`/api/v1/admin/scripts/${id}/approve`, {
        method: "POST",
        body: "{}",
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["admin", "scripts"] }),
  });
  const parseJSON = (text: string) => {
    try {
      const value = JSON.parse(text) as unknown;
      if (!value || typeof value !== "object" || Array.isArray(value))
        throw new Error("Script JSON must be an object");
      return value as Record<string, unknown>;
    } catch (error) {
      window.alert(
        error instanceof Error ? error.message : "Invalid script JSON"
      );
      return null;
    }
  };
  return (
    <>
      <MutationError errors={[create.error, save.error, approve.error]} />
      <article className="ws-card">
        <div className="ws-section-title">
          <div>
            <h2>Save a new version</h2>
            <p>
              Use approved, deterministic script content only. Medical advice is
              not generated here.
            </p>
          </div>
        </div>
        <form
          className="ws-form"
          style={{ marginTop: 18 }}
          onSubmit={event => {
            event.preventDefault();
            const scriptJSON = parseJSON(newJSON);
            if (scriptJSON)
              create.mutate({ language: newLanguage, scriptJSON });
          }}
        >
          <div className="ws-field">
            <label htmlFor="script-language">Language</label>
            <select
              id="script-language"
              className="ws-select"
              value={newLanguage}
              onChange={event =>
                setNewLanguage(event.target.value as "en" | "hi" | "kn")
              }
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी</option>
              <option value="kn">ಕನ್ನಡ</option>
            </select>
          </div>
          <div className="ws-field">
            <label htmlFor="new-script-json">Script JSON</label>
            <textarea
              id="new-script-json"
              className="ws-textarea"
              value={newJSON}
              onChange={event => setNewJSON(event.target.value)}
              spellCheck={false}
              required
            />
          </div>
          <button
            className="ws-button ws-button-primary ws-button-small"
            type="submit"
            disabled={create.isPending}
          >
            {create.isPending ? "Saving…" : "Save draft version"}
          </button>
        </form>
      </article>
      <section className="ws-section">
        {data.scripts.length ? (
          data.scripts.map(script => {
            const value =
              editing[script.id] ?? JSON.stringify(script.scriptJSON, null, 2);
            return (
              <article className="ws-card" key={script.id}>
                <div className="ws-card-head">
                  <div>
                    <h2>
                      {script.language.toUpperCase()} version {script.version}
                    </h2>
                    <p>
                      Stored version {script.id} · Approved scripts are
                      selectable by the call engine.
                    </p>
                  </div>
                  <Status value={script.status} />
                </div>
                <form
                  className="ws-form"
                  style={{ marginTop: 18 }}
                  onSubmit={event => {
                    event.preventDefault();
                    const scriptJSON = parseJSON(value);
                    if (scriptJSON && script.status === "draft")
                      save.mutate({ id: script.id, scriptJSON });
                  }}
                >
                  <div className="ws-field">
                    <label htmlFor={`script-${script.id}`}>Script JSON</label>
                    <textarea
                      id={`script-${script.id}`}
                      className="ws-textarea"
                      value={value}
                      readOnly={script.status !== "draft"}
                      aria-describedby={
                        script.status !== "draft"
                          ? `script-lock-${script.id}`
                          : undefined
                      }
                      onChange={event =>
                        setEditing({
                          ...editing,
                          [script.id]: event.target.value,
                        })
                      }
                      spellCheck={false}
                    />
                  </div>
                  <div className="ws-actions">
                    {script.status === "draft" ? (
                      <button
                        className="ws-button ws-button-primary ws-button-small"
                        type="submit"
                        disabled={save.isPending}
                      >
                        {save.isPending ? "Saving…" : "Save version"}
                      </button>
                    ) : (
                      <button
                        className="ws-button ws-button-secondary ws-button-small"
                        type="button"
                        onClick={() => {
                          setNewLanguage(
                            script.language === "hi" || script.language === "kn"
                              ? script.language
                              : "en"
                          );
                          setNewJSON(
                            JSON.stringify(script.scriptJSON, null, 2)
                          );
                        }}
                      >
                        Copy to new draft form
                      </button>
                    )}
                    {script.status === "draft" ? (
                      <button
                        className="ws-button ws-button-secondary ws-button-small"
                        type="button"
                        onClick={() => approve.mutate(script.id)}
                        disabled={approve.isPending}
                      >
                        {approve.isPending ? "Approving…" : "Approve version"}
                      </button>
                    ) : (
                      <span
                        id={`script-lock-${script.id}`}
                        className="ws-card-meta"
                      >
                        <CheckCircle2 size={16} aria-hidden="true" />
                        Approved versions are immutable. Copy to create a new
                        version.
                      </span>
                    )}
                  </div>
                </form>
              </article>
            );
          })
        ) : (
          <div className="ws-card">
            <EmptyState
              title="No script versions"
              body="A deterministic seed version will appear after admin initialization."
            />
          </div>
        )}
      </section>
    </>
  );
}

function SystemView({ data }: { data: SystemData }) {
  return (
    <>
      <section className="ws-grid ws-grid-3">
        <div className="ws-card ws-stat">
          <span className="ws-stat-label">Queue jobs</span>
          <strong className="ws-stat-value">{data.queue.total}</strong>
        </div>
        <div className="ws-card ws-stat">
          <span className="ws-stat-label">Video metadata records</span>
          <strong className="ws-stat-value">
            {data.mediaMetadata.videoRecords}
          </strong>
        </div>
        <div className="ws-card ws-stat">
          <span className="ws-stat-label">Integrations</span>
          <strong className="ws-stat-value">{data.integrations.length}</strong>
        </div>
      </section>
      <section className="ws-section ws-grid ws-grid-2">
        <article className="ws-card">
          <h2>Queue by status</h2>
          {data.queue.total ? (
            <div className="ws-list" style={{ marginTop: 18 }}>
              {Object.entries(data.queue.byStatus).map(([key, value]) => (
                <div className="ws-list-item" key={key}>
                  <div className="ws-list-copy">
                    <strong>{key.replaceAll("_", " ")}</strong>
                    <span>Persisted jobs</span>
                  </div>
                  <span className="ws-eyebrow">{value}</span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="No queue work"
              body="The real persisted queue has no jobs right now."
            />
          )}
        </article>
        <article className="ws-card">
          <h2>Integrations</h2>
          <div className="ws-list" style={{ marginTop: 18 }}>
            {data.integrations.map(integration => (
              <div className="ws-list-item" key={integration.key}>
                <div className="ws-list-copy">
                  <strong>{integration.label}</strong>
                  <span>{integration.detail}</span>
                </div>
                <Status value={integration.mode} />
              </div>
            ))}
          </div>
        </article>
      </section>
    </>
  );
}

function WatermarkView({ data }: { data: WatermarkData }) {
  return (
    <section className="ws-grid ws-grid-2">
      <article className="ws-card">
        <div className="ws-card-head">
          <div>
            <h2>Required credit preview</h2>
            <p>
              Shared by the app credit component and kept persistent across
              admin reads.
            </p>
          </div>
          <ShieldCheck size={24} aria-hidden="true" />
        </div>
        <div className="ws-credit" style={{ marginTop: 16 }}>
          <Credit />
        </div>
        <div className="ws-quote" style={{ marginTop: 18 }}>
          <p>{data.credit.line}</p>
          <small>
            {data.credit.contact.label}: {data.credit.contact.whatsapp}
          </small>
        </div>
      </article>
      <article className="ws-card">
        <h2>Persisted metadata</h2>
        <div className="ws-list" style={{ marginTop: 18 }}>
          {Object.entries(data.settings)
            .filter(([key]) => key !== "contact")
            .map(([key, value]) => (
              <div className="ws-list-item" key={key}>
                <div className="ws-list-copy">
                  <strong>{key}</strong>
                  <span>
                    {typeof value === "string" ||
                    typeof value === "number" ||
                    typeof value === "boolean"
                      ? String(value)
                      : JSON.stringify(value)}
                  </span>
                </div>
              </div>
            ))}
        </div>
        <p>
          The required credit is read-only here; this view does not alter it.
        </p>
      </article>
    </section>
  );
}

export default function AdminPanel({ location }: { location: string }) {
  const section =
    location.split("/").filter(Boolean).at(-1) === "admin"
      ? "summary"
      : (location.split("/").filter(Boolean).at(-1) ?? "summary");
  const copy = SECTION_COPY[section] ?? SECTION_COPY.summary;
  const query = useQuery({
    queryKey: ["admin", section],
    queryFn: () => requestJSON<AdminData>(copy.endpoint),
    retry: false,
  });
  const data = query.data;
  const content = useMemo(() => {
    if (!data) return null;
    if (section === "summary")
      return <SummaryView data={data as SummaryData} />;
    if (section === "plans")
      return <PlansView data={data as { plans: Plan[] }} />;
    if (section === "scripts")
      return <ScriptsView data={data as { scripts: ScriptRow[] }} />;
    if (section === "system") return <SystemView data={data as SystemData} />;
    if (section === "watermark")
      return <WatermarkView data={data as WatermarkData} />;
    return <SummaryView data={data as SummaryData} />;
  }, [data, section]);
  return (
    <div>
      <PageHead title={copy.title} description={copy.description} />
      {query.isLoading ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorState
          message={
            query.error instanceof Error
              ? query.error.message
              : "Please try again."
          }
          retry={() => void query.refetch()}
        />
      ) : (
        content
      )}
    </div>
  );
}
