/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { FormEvent, useCallback, useEffect, useState } from "react";
import { AlertCircle, Check, Copy, Mail, Plus, UserRound } from "lucide-react";
import "@/styles/workspace.css";

export type CareSenior = {
  id: string;
  familyId: string;
  name: string;
  age: number;
  area: string;
  language: "en" | "hi" | "kn";
  callWindow?: { start: string; end: string };
  consent?: Record<string, boolean>;
  requiresConsentRecord?: boolean;
};

type ParentSetupProps = {
  familyId: string;
  onSaved?: (senior: CareSenior) => void | Promise<void>;
};

type ParentForm = {
  name: string;
  age: string;
  area: string;
  language: "en" | "hi" | "kn";
  callWindowStart: string;
  callWindowEnd: string;
  phone: string;
  address: string;
  emergcontacts: string;
  doctor: string;
  healthNotes: string;
};

type Member = {
  name: string;
  email: string;
  relationship: string;
  role: string;
};

type RequestError = Error & { status?: number };

type StepUpRequest = {
  resolve: () => void;
  reject: (error: Error) => void;
};

const initialForm: ParentForm = {
  name: "",
  age: "",
  area: "",
  language: "en",
  callWindowStart: "09:00",
  callWindowEnd: "11:00",
  phone: "",
  address: "",
  emergcontacts: "",
  doctor: "",
  healthNotes: "",
};

const validTime = (value: string) => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);

/**
 * Uses the same JSON/error contract as client/src/lib/api.ts and emits the
 * existing step-up event, so SensitiveAction can satisfy a 428 without a
 * prompt or a second password UI.
 */
export async function careRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type"))
    headers.set("Content-Type", "application/json");
  const response = await fetch(path, {
    ...init,
    headers,
    credentials: "include",
  });
  const raw = await response.text();
  let payload: unknown = null;
  try {
    payload = raw ? JSON.parse(raw) : null;
  } catch {
    payload = raw;
  }
  if (response.status === 428) {
    await new Promise<void>((resolve, reject) => {
      window.dispatchEvent(
        new CustomEvent<StepUpRequest>("kaalaji-step-up", {
          detail: { resolve, reject },
        }),
      );
    });
    return careRequest<T>(path, init);
  }
  if (!response.ok) {
    const body = payload as
      | { error?: string | { message?: string }; message?: string }
      | string
      | null;
    const value =
      typeof body === "object" && body !== null
        ? (body.error ?? body.message)
        : body;
    const message =
      typeof value === "object" && value !== null
        ? (value.message ?? "Request failed")
        : typeof value === "string" && value.trim()
          ? value
          : "Request failed";
    const error = new Error(message) as RequestError;
    error.status = response.status;
    throw error;
  }
  return payload as T;
}

function fieldError(form: ParentForm): string | null {
  if (form.name.trim().length < 2) return "Add the parent’s name.";
  const age = Number(form.age);
  if (!Number.isInteger(age) || age < 0 || age > 130)
    return "Enter an age between 0 and 130.";
  if (!form.area.trim()) return "Add the parent’s area.";
  if (!validTime(form.callWindowStart) || !validTime(form.callWindowEnd)) {
    return "Use a valid care window time between 00:00 and 23:59.";
  }
  if (form.callWindowStart >= form.callWindowEnd)
    return "The care window end must be after its start.";
  return null;
}

/** Create a parent profile. Consent intentionally remains false until a coordinator records it. */
export function ParentSetup({ familyId, onSaved }: ParentSetupProps) {
  const [form, setForm] = useState<ParentForm>(initialForm);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<CareSenior | null>(null);
  const [saving, setSaving] = useState(false);

  const update = <K extends keyof ParentForm>(key: K, value: ParentForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setError("");
    setSaved(null);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationError = fieldError(form);
    if (validationError) {
      setError(validationError);
      return;
    }
    setSaving(true);
    setError("");
    setSaved(null);
    try {
      const response = await careRequest<{ senior: CareSenior }>(
        "/api/v1/seniors",
        {
          method: "POST",
          body: JSON.stringify({
            familyId,
            name: form.name.trim(),
            age: Number(form.age),
            area: form.area.trim(),
            language: form.language,
            callwindow: {
              start: form.callWindowStart,
              end: form.callWindowEnd,
            },
            phone: form.phone.trim(),
            address: form.address.trim(),
            emergcontacts: form.emergcontacts.trim(),
            doctor: form.doctor.trim(),
            healthNotes: form.healthNotes.trim(),
          }),
        },
      );
      setSaved(response.senior);
      setForm(initialForm);
      await onSaved?.(response.senior);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Parent profile could not be created.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="ws-section" aria-labelledby="parent-setup-title">
      <div className="ws-page-head">
        <div>
          <div className="ws-eyebrow">Family setup</div>
          <h1 id="parent-setup-title">Add a parent</h1>
          <p>
            Keep the first profile simple. A coordinator records consent before
            shared care details are enabled.
          </p>
        </div>
      </div>
      <article className="ws-card">
        <form className="ws-form" onSubmit={submit} noValidate>
          {error ? (
            <div className="ws-error" role="alert">
              <AlertCircle size={20} aria-hidden="true" />
              <p>{error}</p>
            </div>
          ) : null}
          {saved ? (
            <div className="ws-notice" role="status">
              <Check size={20} aria-hidden="true" />
              <p>
                <strong>{saved.name} was added.</strong> Consent is still off
                until a coordinator records it.
              </p>
            </div>
          ) : null}
          <div className="ws-form-grid">
            <div className="ws-field">
              <label htmlFor="care-parent-name">Name</label>
              <input
                id="care-parent-name"
                className="ws-input"
                value={form.name}
                onChange={(event) => update("name", event.target.value)}
                autoComplete="name"
                required
              />
            </div>
            <div className="ws-field">
              <label htmlFor="care-parent-age">Age</label>
              <input
                id="care-parent-age"
                className="ws-input"
                value={form.age}
                onChange={(event) => update("age", event.target.value)}
                type="number"
                min="0"
                max="130"
                inputMode="numeric"
                required
              />
            </div>
          </div>
          <div className="ws-form-grid">
            <div className="ws-field">
              <label htmlFor="care-parent-area">Area</label>
              <input
                id="care-parent-area"
                className="ws-input"
                value={form.area}
                onChange={(event) => update("area", event.target.value)}
                placeholder="Hassan"
                required
              />
            </div>
            <div className="ws-field">
              <label htmlFor="care-parent-language">Preferred language</label>
              <select
                id="care-parent-language"
                className="ws-select"
                value={form.language}
                onChange={(event) =>
                  update(
                    "language",
                    event.target.value as ParentForm["language"],
                  )
                }
              >
                <option value="en">English</option>
                <option value="kn">ಕನ್ನಡ (Kannada)</option>
                <option value="hi">हिन्दी (Hindi)</option>
              </select>
            </div>
          </div>
          <div className="ws-field">
            <span className="ws-field-label" id="care-window-label">
              Care call window
            </span>
            <div className="ws-form-grid" aria-labelledby="care-window-label">
              <div className="ws-field">
                <label htmlFor="care-window-start">Starts</label>
                <input
                  id="care-window-start"
                  className="ws-input"
                  value={form.callWindowStart}
                  onChange={(event) =>
                    update("callWindowStart", event.target.value)
                  }
                  type="time"
                  required
                />
              </div>
              <div className="ws-field">
                <label htmlFor="care-window-end">Ends</label>
                <input
                  id="care-window-end"
                  className="ws-input"
                  value={form.callWindowEnd}
                  onChange={(event) =>
                    update("callWindowEnd", event.target.value)
                  }
                  type="time"
                  required
                />
              </div>
            </div>
            <small>
              Local time for a future coordinator-led call. Nothing starts from
              this form.
            </small>
          </div>
          <div className="ws-form-grid">
            <div className="ws-field">
              <label htmlFor="care-parent-phone">Phone</label>
              <input
                id="care-parent-phone"
                className="ws-input"
                value={form.phone}
                onChange={(event) => update("phone", event.target.value)}
                type="tel"
                autoComplete="tel"
              />
            </div>
            <div className="ws-field">
              <label htmlFor="care-parent-address">Address</label>
              <input
                id="care-parent-address"
                className="ws-input"
                value={form.address}
                onChange={(event) => update("address", event.target.value)}
                autoComplete="street-address"
              />
            </div>
          </div>
          <div className="ws-field">
            <label htmlFor="care-parent-emergency">Emergency contacts</label>
            <textarea
              id="care-parent-emergency"
              className="ws-textarea"
              value={form.emergcontacts}
              onChange={(event) => update("emergcontacts", event.target.value)}
              placeholder="Name, relationship, phone"
            />
            <small>Stored separately from the general parent profile.</small>
          </div>
          <div className="ws-form-grid">
            <div className="ws-field">
              <label htmlFor="care-parent-doctor">Doctor contact</label>
              <textarea
                id="care-parent-doctor"
                className="ws-textarea"
                value={form.doctor}
                onChange={(event) => update("doctor", event.target.value)}
                placeholder="Name, clinic, phone"
              />
              <small>
                Encrypted at rest and shown only to an allowed care role.
              </small>
            </div>
            <div className="ws-field">
              <label htmlFor="care-parent-health-notes">
                Family-written health notes
              </label>
              <textarea
                id="care-parent-health-notes"
                className="ws-textarea"
                value={form.healthNotes}
                onChange={(event) => update("healthNotes", event.target.value)}
                aria-describedby="care-parent-health-notes-help"
                placeholder="Important context for the care team"
              />
              <small id="care-parent-health-notes-help">
                Write observations, not a diagnosis. These notes remain private
                until the parent’s health-notes consent is current.
              </small>
            </div>
          </div>
          <div className="ws-actions">
            <button
              className="ws-button ws-button-primary"
              type="submit"
              disabled={saving || !familyId}
            >
              <Plus size={17} aria-hidden="true" />
              {saving ? "Adding parent…" : "Add parent"}
            </button>
          </div>
        </form>
      </article>
    </section>
  );
}

export type FamilyPeopleProps = { userRole: string; familyId: string };

/** Minimal, family-scoped member list plus the existing invite flow. */
export function FamilyPeople({ userRole, familyId }: FamilyPeopleProps) {
  const [members, setMembers] = useState<Member[]>([]);
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [inviting, setInviting] = useState(false);
  const [demoLink, setDemoLink] = useState("");
  const [copied, setCopied] = useState(false);
  const canView = !["vendor", "admin", "platform_admin"].includes(userRole);

  const loadMembers = useCallback(async () => {
    if (!canView || !familyId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const response = await careRequest<{ members: Member[] }>(
        `/api/v1/care/members?familyId=${encodeURIComponent(familyId)}`,
      );
      setMembers(response.members);
      setError("");
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "People could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, [canView, familyId]);

  useEffect(() => {
    void loadMembers();
  }, [loadMembers]);

  const invite = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!email.trim()) return;
    setInviting(true);
    setError("");
    setDemoLink("");
    setCopied(false);
    try {
      const response = await careRequest<{ demoLink?: string }>(
        "/api/v1/auth/invite",
        {
          method: "POST",
          body: JSON.stringify({
            email: email.trim().toLowerCase(),
            role: "family_member",
          }),
        },
      );
      setDemoLink(response.demoLink ?? "");
      setEmail("");
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Invite could not be created.",
      );
    } finally {
      setInviting(false);
    }
  };

  const copyDemoLink = async () => {
    if (!demoLink || !navigator.clipboard) return;
    await navigator.clipboard.writeText(
      new URL(demoLink, window.location.origin).toString(),
    );
    setCopied(true);
  };

  if (!canView)
    return (
      <div className="ws-notice" role="note">
        <AlertCircle size={20} aria-hidden="true" />
        <p>People details are not available for this role.</p>
      </div>
    );

  return (
    <section className="ws-section" aria-labelledby="family-people-title">
      <div className="ws-section-title">
        <div>
          <div className="ws-eyebrow">Private family view</div>
          <h2 id="family-people-title">People in this family</h2>
        </div>
        <UserRound size={22} aria-hidden="true" />
      </div>
      <article className="ws-card">
        {error ? (
          <div className="ws-error" role="alert">
            <AlertCircle size={20} aria-hidden="true" />
            <p>{error}</p>
            <button
              className="ws-button ws-button-quiet ws-button-small"
              type="button"
              onClick={() => void loadMembers()}
            >
              Try again
            </button>
          </div>
        ) : null}
        {loading ? (
          <p role="status" aria-live="polite">
            Loading people…
          </p>
        ) : members.length ? (
          <ul className="ws-list">
            {members.map((member) => (
              <li
                className="ws-list-item"
                key={`${member.email}-${member.role}`}
              >
                <div className="ws-list-copy">
                  <strong>{member.name}</strong>
                  <span>
                    {member.email} · {member.relationship} · {member.role}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p>No family members are connected yet.</p>
        )}
        <div className="ws-divider" />
        <form className="ws-inline-form" onSubmit={invite}>
          <div className="ws-field">
            <label htmlFor="family-person-email">Invite by email</label>
            <input
              id="family-person-email"
              className="ws-input"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="relative@example.com"
              required
            />
          </div>
          <button
            className="ws-button ws-button-secondary"
            type="submit"
            disabled={inviting}
          >
            <Mail size={17} aria-hidden="true" />
            {inviting ? "Creating invite…" : "Invite family member"}
          </button>
        </form>
        {demoLink ? (
          <div className="ws-notice" role="status">
            <div>
              <strong>Demo invite link</strong>
              <p>{demoLink}</p>
            </div>
            <button
              className="ws-button ws-button-quiet ws-button-small"
              type="button"
              onClick={() => void copyDemoLink()}
            >
              <Copy size={16} aria-hidden="true" />
              {copied ? "Copied" : "Copy link"}
            </button>
          </div>
        ) : null}
      </article>
    </section>
  );
}

export default ParentSetup;
