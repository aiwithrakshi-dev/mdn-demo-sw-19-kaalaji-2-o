/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { useEffect, useState, type FormEvent } from "react";
import VoiceRecorder from "@/components/VoiceRecorder";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/api";
import {
  CONSENT_SCOPES,
  consentCopy,
  isConsentLanguage,
  isCoordinatorRole,
  questionFor,
  type ConsentEvidence,
  type ConsentLanguage,
  type ConsentMap,
  type ConsentScope,
} from "@shared/consent-onboarding";

const API_ROOT = "/api/v1";

type ConsentOnboardingProps = {
  seniorId: string;
  seniorName?: string;
  language?: string;
  /** Pass the authenticated appRole; non-coordinators render nothing. */
  userRole?: string;
  onComplete?: (consent: ConsentMap) => void;
};

type SessionPayload = {
  sessionId: string;
  seniorId: string;
  language: ConsentLanguage;
  mode: "local_in_person_simulator";
  serviceCallStarted: false;
  recordingAllowed: boolean;
  status: "in_progress" | "completed" | "paused" | "cancelled";
  step: number;
  totalSteps: number;
  attempts: number;
  answerAccepted: boolean | null;
  decision: "granted" | "denied" | "unknown" | null;
  evidence: ConsentEvidence | null;
  consent: ConsentMap;
  promptKey: ConsentScope | null;
  prompt: string | null;
  choices: {
    yes: string;
    no: string;
    yesLabel: string;
    noLabel: string;
  } | null;
  repeatMessage: string;
};

function languageOf(value: string | undefined): ConsentLanguage {
  return isConsentLanguage(value) ? value : "en";
}

function messageFromPayload(payload: unknown, fallback: string) {
  if (!payload || typeof payload !== "object") return fallback;
  const error = (payload as { error?: unknown }).error;
  if (typeof error === "string" && error.trim()) return error;
  if (error && typeof error === "object") {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message;
  }
  return fallback;
}

/** A small local equivalent of api.ts's request helper, including step-up retry. */
async function consentRequest<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type"))
    headers.set("Content-Type", "application/json");
  const response = await fetch(`${API_ROOT}${path}`, {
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
  if (!response.ok) {
    if (response.status === 428) {
      await new Promise<void>((resolve, reject) =>
        window.dispatchEvent(
          new CustomEvent("kaalaji-step-up", { detail: { resolve, reject } })
        )
      );
      return consentRequest<T>(path, init);
    }
    throw new Error(
      messageFromPayload(payload, `Request failed (${response.status})`)
    );
  }
  return payload as T;
}

function json(method: string, body: unknown): RequestInit {
  return { method, body: JSON.stringify(body) };
}

function scopeLabel(scope: ConsentScope, language: ConsentLanguage) {
  const labels: Record<ConsentLanguage, Record<ConsentScope, string>> = {
    en: {
      calls: "Check-in calls",
      recordings: "Recordings and transcripts",
      mood: "Mood updates",
      medicines: "Medicine information",
      healthNotes: "Health notes",
      messages: "Messages",
    },
    hi: {
      calls: "चेक-इन कॉल",
      recordings: "रिकॉर्डिंग और ट्रांसक्रिप्ट",
      mood: "मूड अपडेट",
      medicines: "दवाइयों की जानकारी",
      healthNotes: "स्वास्थ्य नोट्स",
      messages: "संदेश",
    },
    kn: {
      calls: "ಚೆಕ್-ಇನ್ ಕರೆಗಳು",
      recordings: "ರೆಕಾರ್ಡಿಂಗ್ ಮತ್ತು ಲಿಪ್ಯಂತರಗಳು",
      mood: "ಮನಸ್ಥಿತಿ ಅಪ್‌ಡೇಟ್‌ಗಳು",
      medicines: "ಔಷಧಿ ಮಾಹಿತಿ",
      healthNotes: "ಆರೋಗ್ಯ ಟಿಪ್ಪಣಿಗಳು",
      messages: "ಸಂದೇಶಗಳು",
    },
  };
  return labels[language][scope];
}

export default function ConsentOnboarding({
  seniorId,
  seniorName = "Senior",
  language: initialLanguage,
  userRole,
  onComplete,
}: ConsentOnboardingProps) {
  const queryClient = useQueryClient();
  const [language, setLanguage] = useState<ConsentLanguage>(
    languageOf(initialLanguage)
  );
  const [session, setSession] = useState<SessionPayload | null>(null);
  const [reply, setReply] = useState("");
  const [reason, setReason] = useState("");
  const [replyChannel, setReplyChannel] = useState<"text" | "voice">("text");
  const [voiceEvidence, setVoiceEvidence] =
    useState<ConsentEvidence["voiceEvidence"]>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setLanguage(languageOf(initialLanguage));
  }, [initialLanguage]);

  if (!isCoordinatorRole(userRole)) return null;

  const copy = consentCopy[language];
  const finished = session?.status === "completed";
  const currentScope = session?.promptKey ?? null;

  const start = async () => {
    setBusy(true);
    setError("");
    try {
      const result = await consentRequest<SessionPayload>(
        `/seniors/${encodeURIComponent(seniorId)}/consent-onboarding/start`,
        json("POST", { language, reason: reason.trim() })
      );
      setSession(result);
      setReply("");
      setVoiceEvidence(undefined);
      setReplyChannel("text");
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Onboarding could not start."
      );
    } finally {
      setBusy(false);
    }
  };

  const submitReply = async (
    answer: string,
    channel: "text" | "keypad" | "voice"
  ) => {
    if (!session?.promptKey || !answer.trim() || busy) return;
    if (channel === "voice" && !voiceEvidence) {
      setError(
        "Please wait for the server transcription before sending voice evidence."
      );
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await consentRequest<SessionPayload>(
        `/consent-onboarding/${encodeURIComponent(session.sessionId)}/reply`,
        json("POST", {
          prompt: session.promptKey,
          answer: answer.trim(),
          channel,
          ...(channel === "voice" && voiceEvidence ? { voiceEvidence } : {}),
        })
      );
      setSession(result);
      setReply("");
      setVoiceEvidence(undefined);
      setReplyChannel("text");
      if (result.answerAccepted !== false && result.decision !== "unknown") {
        void queryClient.invalidateQueries({ queryKey: queryKeys.state });
        void queryClient.invalidateQueries({ queryKey: ["member-sharing", seniorId] });
      }
      if (result.status === "completed") onComplete?.(result.consent);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "That answer could not be saved."
      );
    } finally {
      setBusy(false);
    }
  };

  const submitText = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submitReply(reply, replyChannel);
  };

  const onVoiceTranscript = (text: string, evidence?: ConsentEvidence["voiceEvidence"]) => {
    if (!session?.promptKey || !session.sessionId) return;
    if (!evidence?.proof || evidence.sessionId !== session.sessionId || evidence.prompt !== session.promptKey) {
      setError("The server could not verify this voice reply. Record it again or use text/keypad.");
      return;
    }
    setReply(text);
    setReplyChannel("voice");
    setVoiceEvidence(evidence);
    setError("");
  };

  const changeReply = (value: string) => {
    setReply(value);
    setReplyChannel("text");
    setVoiceEvidence(undefined);
  };

  return (
    <section
      className="ws-card"
      aria-label={`Consent onboarding for ${seniorName}`}
    >
      <div className="ws-card-head">
        <div>
          <h2>Consent onboarding</h2>
          <p className="ws-card-meta">{seniorName} · coordinator only</p>
        </div>
        <span className="ws-eyebrow">Local simulator</span>
      </div>
      <p>{copy.intro}</p>
      <p className="ws-card-meta">
        No call is placed during this setup. Recording controls stay hidden
        until recording consent is granted.
      </p>

      {!session ? (
        <div className="ws-form">
          <div className="ws-field">
            <label htmlFor={`consent-language-${seniorId}`}>
              Onboarding language
            </label>
            <select
              id={`consent-language-${seniorId}`}
              className="ws-input"
              value={language}
              onChange={event => setLanguage(languageOf(event.target.value))}
              disabled={busy}
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी</option>
              <option value="kn">ಕನ್ನಡ</option>
            </select>
          </div>
          <div className="ws-field">
            <label htmlFor={`consent-reason-${seniorId}`}>Reason for recording choices on the parent's behalf</label>
            <input id={`consent-reason-${seniorId}`} className="ws-input" value={reason} minLength={10} maxLength={100} onChange={event => setReason(event.target.value)} disabled={busy} aria-describedby={`consent-reason-help-${seniorId}`} />
            <p id={`consent-reason-help-${seniorId}`} className="ws-card-meta">Use 10–100 characters. Record the parent's choices, not your own.</p>
          </div>
          <button
            className="ws-button ws-button-primary"
            type="button"
            onClick={() => void start()}
            disabled={busy || reason.trim().length < 10}
          >
            {busy ? "Starting…" : "Start local consent setup"}
          </button>
        </div>
      ) : (
        <div aria-busy={busy}>
          <div className="ws-card-meta" role="status" aria-live="polite">
            {finished
              ? "Consent choices saved. No service call was placed."
              : `Question ${Math.min(session.step + 1, session.totalSteps)} of ${session.totalSteps}`}
          </div>

          {!finished && currentScope && session.prompt ? (
            <div className="ws-form" style={{ marginTop: 16 }}>
              <div className="ws-quote" aria-live="polite">
                <strong>{scopeLabel(currentScope, session.language)}</strong>
                <p>{session.prompt}</p>
              </div>
              <div
                className="ws-card-meta"
                id={`consent-answer-help-${session.sessionId}`}
              >
                {copy.repeat}
              </div>
              <div className="phone-keypad" aria-label="Consent keypad">
                <button
                  className="phone-key"
                  type="button"
                  onClick={() => void submitReply("1", "keypad")}
                  disabled={busy}
                >
                  {copy.yes}
                </button>
                <button
                  className="phone-key"
                  type="button"
                  onClick={() => void submitReply("2", "keypad")}
                  disabled={busy}
                >
                  {copy.no}
                </button>
              </div>
              <form className="phone-input-row" onSubmit={submitText}>
                <label
                  className="sr-only"
                  htmlFor={`consent-answer-${session.sessionId}`}
                >
                  Type the senior&apos;s exact answer
                </label>
                <input
                  id={`consent-answer-${session.sessionId}`}
                  className="ws-input"
                  value={reply}
                  onChange={event => changeReply(event.target.value)}
                  aria-describedby={`consent-answer-help-${session.sessionId}`}
                  placeholder="Type yes or no"
                  autoComplete="off"
                  disabled={busy}
                />
                <button
                  className="ws-button ws-button-primary"
                  type="submit"
                  disabled={busy || !reply.trim()}
                >
                  {busy ? "Saving…" : "Send answer"}
                </button>
              </form>

              {session.recordingAllowed && currentScope !== "recordings" ? (
                <VoiceRecorder
                  key={`${session.sessionId}-${currentScope}`}
                  language={session.language}
                  onTranscript={onVoiceTranscript}
                  consentContext={{ sessionId: session.sessionId, prompt: currentScope }}
                />
              ) : (
                <p className="ws-card-meta" role="note">
                  Voice capture is unavailable until the senior has explicitly
                  agreed to recordings.
                </p>
              )}
              {voiceEvidence && replyChannel === "voice" ? (
                <p className="ws-card-meta" role="status" aria-live="polite">
                  Server-transcribed voice reply ready. Review it above before
                  sending.
                </p>
              ) : null}
            </div>
          ) : null}

          {finished ? (
            <div className="ws-consent-grid" aria-label="Saved consent choices">
              {CONSENT_SCOPES.map(scope => (
                <div className="ws-consent" key={scope}>
                  <span>{scopeLabel(scope, session.language)}</span>
                  <strong>{session.consent[scope] ? copy.yes : copy.no}</strong>
                </div>
              ))}
            </div>
          ) : null}
          {session.decision === "unknown" ? (
            <p className="ws-card-meta" role="status" aria-live="assertive">
              {session.repeatMessage}
            </p>
          ) : null}
        </div>
      )}
      {error ? (
        <p className="ws-error" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}

export { ConsentOnboarding };
