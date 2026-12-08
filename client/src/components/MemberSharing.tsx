/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, queryKeys } from "@/lib/api";
import { sharingKeys } from "@shared/privacy";
const labels = {
  mood: "Mood",
  medicines: "Medicines",
  healthNotes: "Health notes",
  messages: "Messages",
  recordings: "Recordings and full transcript",
};
export default function MemberSharing({
  seniorId,
  editable = false,
}: {
  seniorId: string;
  editable?: boolean;
}) {
  const client = useQueryClient();
  const queryKey = ["member-sharing", seniorId];
  const query = useQuery({
    queryKey,
    queryFn: () => api.memberSharing(seniorId),
  });
  const [memberId, setMemberId] = useState<number | null>(null);
  const [scope, setScope] = useState<Record<string, boolean>>({});
  const [reason, setReason] = useState("");
  const [evidence, setEvidence] = useState("");
  const [saved, setSaved] = useState(false);
  const selected =
    query.data?.members.find(row => row.userId === memberId) ??
    query.data?.members[0];
  const selectedPolicy = JSON.stringify(selected?.scope ?? selected?.effectiveScope ?? {});
  useEffect(() => {
    setScope(selected?.scope ?? selected?.effectiveScope ?? {});
    setSaved(false);
  }, [selected?.userId, selected?.givenAt, seniorId, selectedPolicy]);
  const save = useMutation({
    mutationFn: () => {
      if (!selected) throw new Error("Choose a family member.");
      return api.saveMemberSharing(seniorId, selected.userId, {
        scope,
        reason: reason.trim(),
        evidence: evidence.trim(),
      });
    },
    onSuccess: async () => {
      setSaved(true);
      await client.invalidateQueries({ queryKey });
      await client.invalidateQueries({ queryKey: queryKeys.state });
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSaved(false);
    save.mutate();
  };
  return (
    <section className="ws-card" aria-label="Member-specific parent sharing">
      <div className="ws-card-head">
        <h2>What each member can see</h2>
        <span className="ws-eyebrow">
          {editable
            ? "Record the parent's choices"
            : "Your sharing permissions"}
        </span>
      </div>
      <p>
        Your parent decides. A member-specific choice can limit sharing; it
        cannot override a choice your parent has withdrawn for everyone.
      </p>
      {query.isPending ? (
        <p role="status">Loading current sharing choices…</p>
      ) : query.isError ? (
        <div role="alert">
          <p>Sharing choices could not be loaded.</p>
          <button
            type="button"
            className="ws-button ws-button-secondary"
            onClick={() => query.refetch()}
          >
            Try again
          </button>
        </div>
      ) : !selected ? (
        <p>
          No family members are available yet. Invite a member from family
          onboarding.
        </p>
      ) : (
        <>
          {editable && query.data!.members.length > 1 ? (
            <div className="ws-field">
              <label htmlFor={`sharing-member-${seniorId}`}>
                Family member
              </label>
              <select
                id={`sharing-member-${seniorId}`}
                className="ws-input"
                value={selected.userId}
                onChange={event => {
                  setMemberId(Number(event.target.value));
                  setReason("");
                  setEvidence("");
                }}
              >
                {query.data!.members.map(member => (
                  <option key={member.userId} value={member.userId}>
                    {member.name ?? "Family member"}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <h3>{selected.name ?? "Family member"}</h3>
          )}
          <form className="ws-form" onSubmit={submit}>
            <div className="ws-consent-grid">
              {sharingKeys.map(key => (
                <label className="ws-consent" key={key}>
                  <span>{labels[key]}</span>
                  {editable ? (
                    <input
                      type="checkbox"
                      checked={Boolean(
                        scope[key] && query.data!.globalConsent[key]
                      )}
                      disabled={!query.data!.globalConsent[key]}
                      onChange={event => {
                        setScope(current => ({
                          ...current,
                          [key]: event.target.checked,
                        }));
                        setSaved(false);
                      }}
                      aria-describedby={
                        !query.data!.globalConsent[key]
                          ? `sharing-limit-${seniorId}`
                          : undefined
                      }
                    />
                  ) : (
                    <span>
                      {selected.effectiveScope[key]
                        ? "Shared with you"
                        : "Your parent has chosen not to share this"}
                    </span>
                  )}
                </label>
              ))}
            </div>
            {editable ? (
              <>
                <p id={`sharing-limit-${seniorId}`}>
                  Unavailable choices have been withdrawn for everyone. Update
                  the parent's global consent only after recording their new
                  instruction.
                </p>
                <div className="ws-field">
                  <label htmlFor={`sharing-reason-${seniorId}`}>
                    Reason from the parent
                  </label>
                  <input
                    id={`sharing-reason-${seniorId}`}
                    className="ws-input"
                    required
                    minLength={3}
                    maxLength={70}
                    value={reason}
                    onChange={event => setReason(event.target.value)}
                  />
                </div>
                <div className="ws-field">
                  <label htmlFor={`sharing-evidence-${seniorId}`}>
                    Call reference or consent evidence
                  </label>
                  <input
                    id={`sharing-evidence-${seniorId}`}
                    className="ws-input"
                    required
                    minLength={3}
                    maxLength={160}
                    value={evidence}
                    onChange={event => setEvidence(event.target.value)}
                  />
                </div>
                {save.isError ? <p role="alert">{save.error.message}</p> : null}
                <button
                  className="ws-button ws-button-primary"
                  type="submit"
                  disabled={save.isPending}
                >
                  {save.isPending ? "Saving…" : "Save member sharing"}
                </button>
                {saved ? (
                  <p role="status">
                    The parent's member-specific choices were saved.
                  </p>
                ) : null}
              </>
            ) : null}
          </form>
        </>
      )}
    </section>
  );
}
