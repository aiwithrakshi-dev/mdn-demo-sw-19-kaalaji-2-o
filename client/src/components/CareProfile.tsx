/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { useCallback, useEffect, useState } from "react";
import { AlertCircle, LockKeyhole, RefreshCw, Save } from "lucide-react";
import { careRequest } from "@/pages/CareSetup";
import "@/styles/workspace.css";

export type CareProfileData = {
  seniorId: string;
  phone: string | null;
  address: string | null;
  emergency: string | null;
  doctor: string | null;
  healthNotes: string | null;
};

type CareProfileProps = {
  seniorId: string;
  userRole?: string;
  onSaved?: (profile: CareProfileData) => void;
};

type ProfileResponse = {
  profile: CareProfileData | null;
  redacted?: boolean;
  savedFields?: string[];
};

const forbiddenRoles = new Set(["vendor", "admin", "platform_admin"]);
const editableRoles = new Set([
  "family_admin",
  "coordinator",
  "coord",
  "coordinator_lead",
  "lead",
]);

function canViewRole(role: string): boolean {
  return !forbiddenRoles.has(role);
}

function canEditRole(role: string): boolean {
  return editableRoles.has(role);
}

function displayValue(value: string | null): string {
  return value ?? "";
}

/**
 * Read and edit one scoped encrypted care profile. The request adapter is the
 * existing app JSON contract and dispatches `kaalaji-step-up`; SensitiveAction
 * owns the password dialog and retries the original PATCH after a 428.
 */
export default function CareProfile({
  seniorId,
  userRole = "family_member",
  onSaved,
}: CareProfileProps) {
  const role = userRole || "family_member";
  const allowedToView = canViewRole(role);
  const editable = canEditRole(role);
  const [profile, setProfile] = useState<CareProfileData | null>(null);
  const [loading, setLoading] = useState(allowedToView);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    if (!allowedToView || !seniorId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const response = await careRequest<{ profile: CareProfileData }>(
        `/api/v1/care/seniors/${encodeURIComponent(seniorId)}/profile`,
      );
      setProfile(response.profile);
    } catch (requestError) {
      setProfile(null);
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Care profile could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, [allowedToView, seniorId]);

  useEffect(() => {
    void load();
  }, [load]);

  const update = (
    key: keyof Omit<CareProfileData, "seniorId">,
    value: string,
  ) => {
    setProfile((current) => ({
      seniorId,
      phone: current?.phone ?? null,
      address: current?.address ?? null,
      emergency: current?.emergency ?? null,
      doctor: current?.doctor ?? null,
      healthNotes: current?.healthNotes ?? null,
      ...current,
      [key]: value,
    }));
    setNotice("");
    setError("");
  };

  const save = async () => {
    if (!editable || !profile) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await careRequest<ProfileResponse>(
        `/api/v1/care/seniors/${encodeURIComponent(seniorId)}/profile`,
        {
          method: "PATCH",
          body: JSON.stringify({
            phone: profile.phone ?? "",
            address: profile.address ?? "",
            emergency: profile.emergency ?? "",
            doctor: profile.doctor ?? "",
            healthNotes: profile.healthNotes ?? "",
          }),
        },
      );
      if (response.profile) {
        setProfile(response.profile);
        onSaved?.(response.profile);
      }
      setNotice(
        response.redacted
          ? "Saved. The current consent setting keeps the profile hidden from this family view."
          : "Care profile saved.",
      );
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Care profile could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  };

  if (!allowedToView) {
    return (
      <section
        className="ws-section"
        aria-labelledby="care-profile-restricted-title"
      >
        <article className="ws-notice" role="note">
          <LockKeyhole size={20} aria-hidden="true" />
          <div>
            <strong id="care-profile-restricted-title">
              Private care profile
            </strong>
            <p>
              This profile is not available to platform administrators or
              vendors.
            </p>
          </div>
        </article>
      </section>
    );
  }

  return (
    <section className="ws-section" aria-labelledby="care-profile-title">
      <div className="ws-section-title">
        <div>
          <div className="ws-eyebrow">Encrypted care details</div>
          <h2 id="care-profile-title">Care profile</h2>
        </div>
        <LockKeyhole size={22} aria-hidden="true" />
      </div>
      <article className="ws-card" aria-busy={loading || saving}>
        <p id="care-profile-description">
          Phone, address, emergency contacts, doctor contact and family-written
          health notes are encrypted at rest. Every profile read is recorded
          without the note text.
        </p>
        {error ? (
          <div className="ws-error" role="alert">
            <AlertCircle size={20} aria-hidden="true" />
            <div>
              <p>{error}</p>
              <button
                className="ws-button ws-button-secondary ws-button-small"
                type="button"
                onClick={() => void load()}
              >
                <RefreshCw size={16} aria-hidden="true" />
                Try again
              </button>
            </div>
          </div>
        ) : null}
        {loading ? (
          <p role="status" aria-live="polite">
            Loading private care details…
          </p>
        ) : null}
        {!loading && !error && profile ? (
          <div className="ws-form" aria-describedby="care-profile-description">
            <div className="ws-form-grid">
              <div className="ws-field">
                <label htmlFor="care-profile-phone">Phone</label>
                <input
                  id="care-profile-phone"
                  className="ws-input"
                  type="tel"
                  autoComplete="tel"
                  value={displayValue(profile.phone)}
                  onChange={(event) => update("phone", event.target.value)}
                  readOnly={!editable}
                />
              </div>
              <div className="ws-field">
                <label htmlFor="care-profile-address">Address</label>
                <input
                  id="care-profile-address"
                  className="ws-input"
                  autoComplete="street-address"
                  value={displayValue(profile.address)}
                  onChange={(event) => update("address", event.target.value)}
                  readOnly={!editable}
                />
              </div>
            </div>
            <div className="ws-field">
              <label htmlFor="care-profile-emergency">Emergency contacts</label>
              <textarea
                id="care-profile-emergency"
                className="ws-textarea"
                value={displayValue(profile.emergency)}
                onChange={(event) => update("emergency", event.target.value)}
                readOnly={!editable}
              />
            </div>
            <div className="ws-field">
              <label htmlFor="care-profile-doctor">Doctor contact</label>
              <textarea
                id="care-profile-doctor"
                className="ws-textarea"
                value={displayValue(profile.doctor)}
                onChange={(event) => update("doctor", event.target.value)}
                readOnly={!editable}
              />
            </div>
            <div className="ws-field">
              <label htmlFor="care-profile-health-notes">
                Family-written health notes
              </label>
              <textarea
                id="care-profile-health-notes"
                className="ws-textarea"
                value={displayValue(profile.healthNotes)}
                onChange={(event) => update("healthNotes", event.target.value)}
                readOnly={!editable}
                aria-describedby="care-profile-notes-help"
              />
              <small id="care-profile-notes-help">
                Use observations and context for the care team. This is not a
                diagnosis.
              </small>
            </div>
            {editable ? (
              <div className="ws-actions">
                <button
                  className="ws-button ws-button-primary"
                  type="button"
                  onClick={() => void save()}
                  disabled={saving}
                >
                  {saving ? "Saving…" : "Save care profile"}
                  <Save size={17} aria-hidden="true" />
                </button>
                <small>
                  Saving sensitive details may open the existing password
                  confirmation dialog for a ten-minute session.
                </small>
              </div>
            ) : (
              <p className="ws-eyebrow">Read-only family sharing</p>
            )}
          </div>
        ) : null}
      </article>
    </section>
  );
}
