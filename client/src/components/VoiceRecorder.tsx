/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, MicOff } from "lucide-react";
import type { ConsentEvidence, ConsentScope } from "@shared/consent-onboarding";

export type VoiceLanguage = "en" | "hi" | "kn";

type RecorderStatus = "idle" | "recording" | "transcribing";

export type VoiceRecorderProps = {
  onTranscript: (text: string, evidence?: ConsentEvidence["voiceEvidence"]) => void;
  language: VoiceLanguage;
  consentContext?: { sessionId: string; prompt: ConsentScope };
};

const MAX_DURATION_MS = 30_000;
const MAX_AUDIO_BYTES = 5 * 1024 * 1024;
const MAX_MIME_TYPES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/ogg;codecs=opus",
  "audio/ogg",
  "audio/mp4",
];

function baseMimeType(value: string) {
  return value.toLowerCase().split(";", 1)[0]?.trim() ?? "";
}

function chooseMimeType() {
  if (typeof MediaRecorder === "undefined") return "";
  return MAX_MIME_TYPES.find(type => MediaRecorder.isTypeSupported(type)) ?? "";
}

function bytesToBase64(bytes: Uint8Array) {
  let result = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const chunk = bytes.subarray(offset, offset + chunkSize);
    result += String.fromCharCode(...chunk);
  }
  return btoa(result);
}

function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "We could not transcribe that recording. Please try again.";
}

function serviceMessage(payload: unknown) {
  if (!payload || typeof payload !== "object") return "";
  const error = (payload as { error?: unknown }).error;
  if (!error || typeof error !== "object") return "";
  const message = (error as { message?: unknown }).message;
  return typeof message === "string" ? message : "";
}

/**
 * Records one short voice reply and stages the returned text for parent review.
 * It deliberately does not submit a simulator reply by itself.
 */
export default function VoiceRecorder({
  onTranscript,
  language,
  consentContext,
}: VoiceRecorderProps) {
  const [status, setStatus] = useState<RecorderStatus>("idle");
  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState("");
  const mountedRef = useRef(true);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const onTranscriptRef = useRef(onTranscript);

  useEffect(() => {
    onTranscriptRef.current = onTranscript;
  }, [onTranscript]);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const stopTracks = useCallback(() => {
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
  }, []);

  const setSafeStatus = useCallback((next: RecorderStatus) => {
    if (mountedRef.current) setStatus(next);
  }, []);

  const transcribe = useCallback(
    async (chunks: Blob[], recordedMimeType: string) => {
      try {
        const blob = new Blob(chunks, {
          type: baseMimeType(recordedMimeType) || "audio/webm",
        });
        if (!blob.size)
          throw new Error("No audio was captured. Please try again.");
        if (blob.size > MAX_AUDIO_BYTES)
          throw new Error(
            "That recording is larger than 5 MB. Please try again."
          );

        const bytes = new Uint8Array(await blob.arrayBuffer());
        const mimeType = baseMimeType(recordedMimeType || blob.type);
        if (!mimeType)
          throw new Error("This browser returned an unsupported audio format.");

        const response = await fetch("/api/v1/simulator/voice", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            base64audio: bytesToBase64(bytes),
            language,
            mimeType,
            ...(consentContext ? { consentContext } : {}),
          }),
        });
        const payload: unknown = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(
            serviceMessage(payload) ||
              "We could not transcribe that recording. Please try again."
          );
        }

        const text =
          payload &&
          typeof payload === "object" &&
          typeof (payload as { text?: unknown }).text === "string"
            ? (payload as { text: string }).text.trim()
            : "";
        if (!text)
          throw new Error("No spoken words were detected. Please try again.");

        if (mountedRef.current) {
          setTranscript(text);
          const evidence = (payload as { voiceEvidence?: ConsentEvidence["voiceEvidence"] }).voiceEvidence;
          onTranscriptRef.current(text, evidence);
        }
      } catch (caught) {
        if (mountedRef.current) setError(errorMessage(caught));
      } finally {
        if (mountedRef.current) setSafeStatus("idle");
      }
    },
    [language, consentContext?.sessionId, consentContext?.prompt, setSafeStatus]
  );

  const stopRecording = useCallback(() => {
    clearTimer();
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === "inactive") {
      stopTracks();
      return;
    }
    setSafeStatus("transcribing");
    try {
      recorder.stop();
    } catch {
      stopTracks();
      recorderRef.current = null;
      setSafeStatus("idle");
      if (mountedRef.current)
        setError("We could not finish that recording. Please try again.");
    }
    stopTracks();
  }, [clearTimer, setSafeStatus, stopTracks]);

  const startRecording = useCallback(async () => {
    if (status !== "idle") return;
    setError("");
    setTranscript("");

    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setError(
        "Voice recording is unavailable in this browser. You can type your reply instead."
      );
      return;
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === "NotAllowedError") {
        setError(
          "Microphone access was declined. Allow it in your browser, or type your reply instead."
        );
      } else if (
        caught instanceof DOMException &&
        caught.name === "NotFoundError"
      ) {
        setError("No microphone was found. You can type your reply instead.");
      } else {
        setError(
          "We could not access the microphone. You can type your reply instead."
        );
      }
      return;
    }

    if (!mountedRef.current) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }

    const preferredMimeType = chooseMimeType();
    let recorder: MediaRecorder;
    try {
      recorder = preferredMimeType
        ? new MediaRecorder(stream, { mimeType: preferredMimeType })
        : new MediaRecorder(stream);
    } catch {
      stream.getTracks().forEach(track => track.stop());
      setError(
        "This browser cannot record a supported audio format. You can type your reply instead."
      );
      return;
    }

    streamRef.current = stream;
    recorderRef.current = recorder;
    chunksRef.current = [];
    recorder.ondataavailable = event => {
      if (event.data.size) chunksRef.current.push(event.data);
    };
    recorder.onerror = () => {
      clearTimer();
      stopTracks();
      recorderRef.current = null;
      if (mountedRef.current) {
        setSafeStatus("idle");
        setError("Recording failed. Please try again, or type your reply.");
      }
    };
    recorder.onstop = () => {
      const chunks = chunksRef.current;
      chunksRef.current = [];
      recorderRef.current = null;
      void transcribe(chunks, recorder.mimeType || preferredMimeType);
    };

    try {
      recorder.start();
    } catch {
      stopTracks();
      recorderRef.current = null;
      setError("Recording could not start. You can type your reply instead.");
      return;
    }

    setStatus("recording");
    timerRef.current = window.setTimeout(stopRecording, MAX_DURATION_MS);
  }, [clearTimer, status, stopRecording, stopTracks, transcribe]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimer();
      const recorder = recorderRef.current;
      if (recorder && recorder.state !== "inactive") {
        recorder.ondataavailable = null;
        recorder.onerror = null;
        recorder.onstop = null;
        try {
          recorder.stop();
        } catch {
          // Disposal should remain best-effort and must never block unmount.
        }
      }
      recorderRef.current = null;
      chunksRef.current = [];
      stopTracks();
    };
  }, [clearTimer, stopTracks]);

  const recording = status === "recording";
  const transcribing = status === "transcribing";

  return (
    <div aria-label="Voice reply recorder">
      <button
        className="ws-button ws-button-secondary"
        type="button"
        onClick={recording ? stopRecording : startRecording}
        disabled={transcribing}
        aria-pressed={recording}
        aria-describedby="voice-recorder-privacy voice-recorder-status"
      >
        {recording ? (
          <>
            <MicOff size={18} aria-hidden="true" />
            Stop recording (30s max)
          </>
        ) : transcribing ? (
          "Transcribing…"
        ) : (
          <>
            <Mic size={18} aria-hidden="true" />
            Record voice reply
          </>
        )}
      </button>
      <p id="voice-recorder-privacy" className="ws-card-meta">
        Your microphone is used only for this recording. Audio is discarded
        after transcription.
      </p>
      <p id="voice-recorder-status" aria-live="polite">
        {recording ? "Recording locally. Stop when you are finished." : null}
        {transcribing ? " Preparing text for your review…" : null}
      </p>
      {transcript ? (
        <div className="ws-quote" aria-live="polite">
          <strong>Review before sending</strong>
          <p>{transcript}</p>
        </div>
      ) : null}
      {error ? (
        <div className="ws-error" role="alert">
          <p>{error}</p>
        </div>
      ) : null}
    </div>
  );
}

export { VoiceRecorder };
