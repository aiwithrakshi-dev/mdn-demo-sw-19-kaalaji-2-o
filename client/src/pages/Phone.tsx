/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import VoiceRecorder from "@/components/VoiceRecorder";

import { Credit, Logo, SafetyNotice } from "@/components/Brand";
import {
  api,
  queryKeys,
  type SimulatorState,
  type TranscriptLine,
} from "@/lib/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  RotateCcw,
  Send,
  Volume2,
} from "lucide-react";
import { FormEvent, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "@/styles/workspace.css";

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult:
    | ((event: {
        results: ArrayLike<ArrayLike<{ transcript: string }>>;
      }) => void)
    | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type SpeechWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
};
type ScriptItem = NonNullable<SimulatorState["script"]>[number];

function promptText(item: ScriptItem) {
  if (typeof item === "string") return item;
  if (!item) return "The next question will appear here.";
  return (
    item.question ??
    item.prompt ??
    item.text ??
    "The next question will appear here."
  );
}
function promptChoices(item: ScriptItem) {
  if (typeof item === "string" || !item || !("choices" in item)) return [];
  return item.choices ?? [];
}
function speechLanguage(language?: string) {
  const normalized = language?.toLowerCase() ?? "";
  return normalized === "kn" || normalized.includes("kann")
    ? "kn-IN"
    : normalized === "hi" ||
        normalized.includes("hindi") ||
        normalized.includes("देव")
      ? "hi-IN"
      : "en-IN";
}
function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "We could not complete that simulator step. Please try again.";
}
function redFlagFor(simulator?: SimulatorState) {
  const raw = simulator?.redFlag;
  if (raw === true)
    return { triggered: true, summary: simulator?.redFlagSummary };
  if (raw && typeof raw === "object" && raw.triggered !== false) return raw;
  if (simulator?.redFlagTriggered)
    return { triggered: true, summary: simulator.redFlagSummary };
  return null;
}

export default function Phone() {
  const location = useLocation().pathname;
  const setLocation = useNavigate();
  const slug = location.split("/").filter(Boolean).at(-1) ?? "";
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: queryKeys.simulator(slug),
    queryFn: () => api.simulator(slug),
    enabled: Boolean(slug),
    staleTime: 60_000,
  });
  const [language, setLanguage] = useState("kn");
  const [call, setCall] = useState<SimulatorState | null>(null);
  const [reply, setReply] = useState("");
  const [voiceListening, setVoiceListening] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [voiceError, setVoiceError] = useState("");

  useEffect(() => {
    const speechWindow = window as SpeechWindow;
    setVoiceSupported(
      Boolean(
        speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition
      )
    );
  }, []);

  const simulator = call ? { ...(query.data ?? {}), ...call } : query.data;
  const senior = simulator?.senior;
  const script = simulator?.script ?? [];
  const rawStep = Number(simulator?.step ?? 0);
  const step = Math.max(0, rawStep);
  const current = script[Math.min(step, Math.max(0, script.length - 1))];
  const prompt =
    typeof simulator?.text === "string" && simulator.text
      ? simulator.text
      : promptText(current);
  const choices = promptChoices(current);
  const transcript: TranscriptLine[] = simulator?.transcript ?? [];
  const callId = simulator?.callId;
  const finished =
    simulator?.status === "finished" || simulator?.status === "complete";
  const paused = simulator?.status === "paused";
  const redFlag = redFlagFor(simulator);
  const speechPlaybackSupported =
    typeof window !== "undefined" && "speechSynthesis" in window;

  const mergeCall = (
    result: SimulatorState,
    sentText?: string,
    forceFinished = false
  ) => {
    setCall(previous => {
      const merged = { ...(query.data ?? {}), ...(previous ?? {}), ...result };
      const returnedTranscript = result.transcript;
      if (sentText && !returnedTranscript?.length) {
        merged.transcript = [
          ...(previous?.transcript ?? query.data?.transcript ?? []),
          { speaker: senior?.name ?? "Parent", text: sentText },
        ];
      }
      if (forceFinished) {
        merged.status = "finished";
        merged.done = true;
      }
      return merged;
    });
  };

  const start = useMutation({
    mutationFn: () => api.simulatorStart(slug, language),
    onSuccess: result => mergeCall(result),
  });
  const finish = useMutation({
    mutationFn: () => {
      if (!callId)
        return Promise.reject(new Error("Start the simulator call first."));
      return api.simulatorFinish(slug, { callId });
    },
    onSuccess: result => {
      mergeCall(result, undefined, true);
      queryClient.invalidateQueries({ queryKey: queryKeys.state });
    },
  });
  const respond = useMutation({
    mutationFn: (text: string) => {
      if (!callId)
        return Promise.reject(new Error("Start the simulator call first."));
      return api.simulatorReply(slug, { callId, text });
    },
    onSuccess: (result, sentText) => {
      mergeCall(result, sentText);
      setReply("");
      const totalSteps = result.script?.length ?? script.length;
      const done =
        result.done === true ||
        (totalSteps > 0 &&
          typeof result.step === "number" &&
          result.step >= totalSteps);
      if (
        result.callId &&
        done &&
        result.status !== "finished" &&
        result.status !== "complete"
      )
        finish.mutate();
    },
  });

  const submitReply = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (reply.trim()) respond.mutate(reply.trim());
  };
  const listen = () => {
    const speechWindow = window as SpeechWindow;
    const Constructor =
      speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
    if (!Constructor) {
      setVoiceError(
        "This browser does not support speech input. You can type or use the keypad instead."
      );
      return;
    }
    if (voiceListening) return;
    setVoiceError("");
    const recognition = new Constructor();
    recognition.lang = speechLanguage(senior?.language);
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.onresult = event => {
      const spoken = event.results[0]?.[0]?.transcript ?? "";
      setReply(spoken);
      setVoiceListening(false);
    };
    recognition.onerror = () => {
      setVoiceError("We could not hear that. Try again, or type your reply.");
      setVoiceListening(false);
    };
    recognition.onend = () => setVoiceListening(false);
    setVoiceListening(true);
    recognition.start();
  };
  const readQuestion = () => {
    if (
      !("speechSynthesis" in window) ||
      typeof SpeechSynthesisUtterance === "undefined"
    )
      return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(prompt);
    utterance.lang = speechLanguage(senior?.language);
    window.speechSynthesis.speak(utterance);
  };

  const seniorName = senior?.name ?? "Demo senior";
  const mutationError = start.error ?? respond.error ?? finish.error;
  if (query.isLoading)
    return (
      <div className="phone-shell">
        <div className="phone-wrap">
          <div className="ws-skeleton">
            <div className="ws-skeleton-line short" />
            <div className="ws-skeleton-line large" />
          </div>
          <div className="phone-footer">
            <Credit />
          </div>
        </div>
      </div>
    );
  if (query.isError || !simulator)
    return (
      <div className="phone-shell">
        <div className="phone-wrap">
          <div className="ws-error" role="alert">
            <PhoneOff size={24} aria-hidden="true" />
            <h2>Simulator unavailable</h2>
            <p>
              {query.error instanceof Error
                ? query.error.message
                : "We could not find this senior’s simulator."}
            </p>
            <button
              className="ws-button ws-button-secondary"
              type="button"
              onClick={() => query.refetch()}
            >
              <RotateCcw size={17} aria-hidden="true" />
              Try again
            </button>
          </div>
          <div className="phone-footer">
            <Credit />
          </div>
        </div>
      </div>
    );

  return (
    <main className="phone-shell">
      <div className="phone-wrap">
        <header className="phone-header">
          <div>
            <Logo />
            <h1>Phone simulator</h1>
            <p>No real phone call is made.</p>
          </div>
          <button
            className="ws-button ws-button-secondary ws-button-small"
            type="button"
            onClick={() => setLocation("/")}
          >
            Exit simulator
          </button>
        </header>
        <section
          className="phone-frame"
          aria-label={`Phone simulator for ${seniorName}`}
        >
          <div className="phone-statusbar">
            <span>Kaalaji · simulated</span>
            <span>{senior?.language ?? "English"}</span>
          </div>
          <div className="phone-screen">
            {!callId && !finished ? (
              <div className="phone-ring">
                <span className="phone-ring-icon">
                  <PhoneCall size={30} aria-hidden="true" />
                </span>
                <h2>{seniorName}</h2>
                <p>Incoming Kaalaji check-in</p>
                <label htmlFor="call-language">Call language</label>
                <select
                  id="call-language"
                  className="ws-select"
                  value={language}
                  onChange={e => setLanguage(e.target.value)}
                >
                  <option value="kn">ಕನ್ನಡ</option>
                  <option value="hi">हिन्दी</option>
                  <option value="en">English</option>
                </select>
                <button
                  className="ws-button ws-button-primary"
                  type="button"
                  onClick={() => start.mutate()}
                  disabled={start.isPending}
                >
                  {start.isPending ? "Connecting…" : "Answer check-in"}
                </button>
                {start.error ? (
                  <div className="auth-error" role="alert">
                    {errorMessage(start.error)}
                  </div>
                ) : null}
              </div>
            ) : null}
            {mutationError && callId ? (
              <div className="ws-error" role="alert">
                <AlertTriangle size={24} aria-hidden="true" />
                <h2>That step did not save</h2>
                <p>{errorMessage(mutationError)}</p>
              </div>
            ) : null}
            {redFlag ? (
              <div className="ws-error" role="alert">
                <AlertTriangle size={24} aria-hidden="true" />
                <h2>Urgent: call {redFlag.emergencyNumber ?? "112"} now</h2>
                <p>
                  {redFlag.message ??
                    redFlag.summary ??
                    "A red flag was detected during this check-in. Kaalaji has stopped the usual questions and shared this with the care team."}
                </p>
                <strong>
                  Emergency number: {redFlag.emergencyNumber ?? "112"}
                </strong>
              </div>
            ) : null}
            {callId && !finished && !paused && !redFlag ? (
              <>
                <div className="phone-question">
                  <small>
                    {step >= script.length ? (
                      "Conversation complete"
                    ) : (
                      <>
                        Question {script.length ? step + 1 : 1}
                        {script.length ? ` of ${script.length}` : ""}
                      </>
                    )}
                  </small>
                  <p>
                    {step >= script.length
                      ? "The check-in is ready to save."
                      : prompt}
                  </p>
                  <span className="ws-card-meta">
                    <Volume2 size={16} aria-hidden="true" />
                    Browser voice fallback: read the approved question aloud on
                    this device.
                  </span>
                  <button
                    className="ws-button ws-button-secondary ws-button-small"
                    style={{ marginTop: 12 }}
                    type="button"
                    onClick={readQuestion}
                    disabled={!speechPlaybackSupported || step >= script.length}
                  >
                    <Volume2 size={16} aria-hidden="true" />
                    {speechPlaybackSupported
                      ? "Read question aloud"
                      : "Browser voice unavailable"}
                  </button>
                </div>
                <VoiceRecorder
                  language={
                    (["kn", "hi", "en"].includes(senior?.language ?? "")
                      ? senior?.language
                      : "en") as "kn" | "hi" | "en"
                  }
                  onTranscript={setReply}
                />
                <form className="phone-input-row" onSubmit={submitReply}>
                  <input
                    aria-label="Your spoken reply"
                    value={reply}
                    onChange={event => setReply(event.target.value)}
                    placeholder="Type what the parent says…"
                  />
                  <button
                    className="ws-button ws-button-primary"
                    type="submit"
                    disabled={!reply.trim() || respond.isPending}
                    aria-label="Send reply"
                  >
                    <Send size={18} aria-hidden="true" />
                  </button>
                </form>
                <div className="phone-controls">
                  <button
                    className="ws-button ws-button-secondary"
                    type="button"
                    onClick={listen}
                    disabled={!voiceSupported || voiceListening}
                  >
                    {voiceListening ? (
                      <>
                        <MicOff size={18} aria-hidden="true" />
                        Listening…
                      </>
                    ) : (
                      <>
                        <Mic size={18} aria-hidden="true" />
                        {voiceSupported ? "Speak reply" : "Voice unavailable"}
                      </>
                    )}
                  </button>
                  <button
                    className="ws-button ws-button-danger"
                    type="button"
                    onClick={() => finish.mutate()}
                    disabled={
                      finish.isPending ||
                      step < script.length ||
                      respond.isPending
                    }
                    title={
                      step < script.length
                        ? "Answer the remaining questions before saving this check-in."
                        : undefined
                    }
                  >
                    {finish.isPending ? (
                      "Finishing…"
                    ) : (
                      <>
                        <PhoneOff size={18} aria-hidden="true" />
                        Finish call
                      </>
                    )}
                  </button>
                </div>
                {!choices.length && !redFlag ? (
                  <button
                    className="ws-button ws-button-primary"
                    type="button"
                    disabled={respond.isPending}
                    onClick={() => respond.mutate("Continue")}
                  >
                    Continue
                  </button>
                ) : null}
                {choices.length ? (
                  <div>
                    <div className="ws-eyebrow">Keypad choices</div>
                    <div className="phone-keypad" style={{ marginTop: 8 }}>
                      {choices.map(choice => (
                        <button
                          className="phone-key"
                          type="button"
                          key={choice}
                          onClick={() => respond.mutate(choice)}
                          disabled={respond.isPending}
                        >
                          {choice}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
                {voiceError ? (
                  <div className="auth-error" role="alert">
                    {voiceError}
                  </div>
                ) : null}
              </>
            ) : null}
            {paused ? (
              <div className="phone-ring" role="status">
                <span className="phone-ring-icon">
                  <PhoneOff size={32} aria-hidden="true" />
                </span>
                <h2>Calls paused</h2>
                <p>{prompt}</p>
                <p>
                  No further check-in questions will be asked during this pause.
                </p>
              </div>
            ) : null}
            {finished ? (
              <div className="phone-ring">
                <span className="phone-ring-icon">
                  <CheckCircle2 size={32} aria-hidden="true" />
                </span>
                <h2>Check-in saved</h2>
                <p>
                  The response and transcript were sent through the same API
                  used by the family workspace.
                </p>
                <button
                  className="ws-button ws-button-primary"
                  type="button"
                  onClick={() => setLocation("/app")}
                >
                  View family workspace
                </button>
              </div>
            ) : null}
            {transcript.length ? (
              <div>
                <div className="ws-eyebrow">Conversation</div>
                <div className="phone-transcript">
                  {transcript.map((line, index) => (
                    <p key={`${line.speaker}-${index}`}>
                      <strong>{line.speaker}:</strong> {line.text}
                    </p>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </section>
        <div className="phone-disclaimer">
          <SafetyNotice />
        </div>
        <div className="phone-footer">
          <Credit />
        </div>
      </div>
    </main>
  );
}
