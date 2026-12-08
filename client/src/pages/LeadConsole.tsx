/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, RefreshCw, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { Credit } from "@/components/Brand";
import "@/styles/workspace.css";

type CoordinatorData = {
  users: Array<{
    id: number;
    openId: string;
    name?: string | null;
    email?: string | null;
    appRole: string;
  }>;
  families: Array<{
    id: string;
    name: string;
    plan: string;
    coordinatorId?: string | null;
  }>;
  note: string;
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
    const message =
      typeof body.error === "string" ? body.error : body.error?.message;
    throw new Error(message || `Request failed (${response.status})`);
  }
  return body;
}

function MutationError({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <div className="ws-error" role="alert">
      <AlertCircle size={20} aria-hidden="true" />
      <p>
        {error instanceof Error
          ? error.message
          : "Assignments could not be saved. Please try again."}
      </p>
    </div>
  );
}

export default function LeadConsole() {
  const queryClient = useQueryClient();
  const [assignments, setAssignments] = useState<Record<string, string[]>>({});
  const query = useQuery({
    queryKey: ["lead-console", "coordinators"],
    queryFn: () => requestJSON<CoordinatorData>("/api/v1/admin/coordinators"),
    retry: false,
  });
  const data = query.data;
  useEffect(() => {
    if (!data) return;
    setAssignments(
      Object.fromEntries(
        data.users.map(user => [
          user.openId,
          data.families
            .filter(family => family.coordinatorId === user.openId)
            .map(family => family.id),
        ])
      )
    );
  }, [data]);
  const save = useMutation({
    mutationFn: ({
      openId,
      familyIds,
    }: {
      openId: string;
      familyIds: string[];
    }) =>
      requestJSON(
        `/api/v1/admin/coordinators/${encodeURIComponent(openId)}/families`,
        { method: "PATCH", body: JSON.stringify({ familyIds }) }
      ),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ["lead-console", "coordinators"],
      }),
  });

  return (
    <div>
      <header className="ws-page-head">
        <div>
          <div className="ws-eyebrow">Coordinator lead</div>
          <h1>Lead management</h1>
          <p>
            Review coordinator caseloads and route families to the right care
            team.
          </p>
        </div>
      </header>
      {query.isLoading ? (
        <div
          className="ws-skeleton"
          aria-busy="true"
          aria-label="Loading lead management"
        >
          <div className="ws-skeleton-line short" />
          <div className="ws-skeleton-line large" />
          <div className="ws-credit">
            <Credit />
          </div>
        </div>
      ) : query.isError || !data ? (
        <div className="ws-error" role="alert">
          <AlertCircle size={24} aria-hidden="true" />
          <h2>We couldn&apos;t load lead management</h2>
          <p>
            {query.error instanceof Error
              ? query.error.message
              : "Please try again."}
          </p>
          <button
            className="ws-button ws-button-secondary ws-button-small"
            type="button"
            onClick={() => void query.refetch()}
          >
            <RefreshCw size={16} aria-hidden="true" />
            Try again
          </button>
          <div className="ws-credit">
            <Credit />
          </div>
        </div>
      ) : (
        <>
          <div className="ws-notice">
            <ShieldCheck size={20} aria-hidden="true" />
            <p>{data.note}</p>
          </div>
          <MutationError error={save.error} />
          <section
            className="ws-section ws-grid ws-grid-2"
            aria-label="Coordinator assignments"
          >
            {data.users.length ? (
              data.users.map(user => (
                <article className="ws-card" key={user.openId}>
                  <div className="ws-card-head">
                    <div>
                      <h2>{user.name || user.openId}</h2>
                      <p>{user.email || "Email not listed"}</p>
                    </div>
                    <span className="ws-status">
                      {user.appRole.replaceAll("_", " ")}
                    </span>
                  </div>
                  <fieldset className="ws-field" style={{ marginTop: 16 }}>
                    <legend>Assigned families</legend>
                    {data.families.length ? (
                      data.families.map(family => (
                        <label className="ws-consent" key={family.id}>
                          <span>
                            {family.name} · {family.plan}
                          </span>
                          <input
                            type="checkbox"
                            checked={(assignments[user.openId] ?? []).includes(
                              family.id
                            )}
                            onChange={() => {
                              setAssignments(previous => {
                                const current = previous[user.openId] ?? [];
                                return {
                                  ...previous,
                                  [user.openId]: current.includes(family.id)
                                    ? current.filter(id => id !== family.id)
                                    : [...current, family.id],
                                };
                              });
                            }}
                          />
                        </label>
                      ))
                    ) : (
                      <span className="ws-eyebrow">No families available</span>
                    )}
                  </fieldset>
                  <div className="ws-actions">
                    <button
                      className="ws-button ws-button-primary ws-button-small"
                      type="button"
                      onClick={() =>
                        save.mutate({
                          openId: user.openId,
                          familyIds: assignments[user.openId] ?? [],
                        })
                      }
                      disabled={save.isPending}
                    >
                      {save.isPending ? "Saving…" : "Save assignments"}
                    </button>
                  </div>
                </article>
              ))
            ) : (
              <div className="ws-card">
                <div className="ws-empty">
                  <ShieldCheck size={24} aria-hidden="true" />
                  <h3>No coordinators found</h3>
                  <p>Coordinator accounts will appear here when provisioned.</p>
                </div>
              </div>
            )}
          </section>
          <div className="ws-credit">
            <Credit />
          </div>
        </>
      )}
    </div>
  );
}
