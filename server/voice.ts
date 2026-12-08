/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import type { Express, Request, Response } from "express";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { getDb } from "./db";
import { families, seniors, type User } from "../drizzle/schema";
import { consentOnboardingSessions } from "../drizzle/consent-schema";
import { CONSENT_SCOPES, isCoordinatorRole } from "../shared/consent-onboarding";
import { issueConsentVoiceEvidence } from "./consent-voice-proof";

const MAX_AUDIO_BYTES = 5 * 1024 * 1024;
const REQUEST_WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 10;
const MAX_RATE_ENTRIES = 10_000;

const MIME_TYPES = {
  "audio/webm": "webm",
  "audio/wav": "wav",
  "audio/ogg": "ogg",
  "audio/mpeg": "mp3",
  "audio/mp4": "mp4",
} as const;

type VoiceMimeType = keyof typeof MIME_TYPES;
type VoiceLanguage = "en" | "hi" | "kn";

type RateEntry = {
  count: number;
  resetAt: number;
};

const requestsByIp = new Map<string, RateEntry>();

const voiceBodySchema = z.object({
  base64audio: z.string().trim().min(1),
  language: z.enum(["en", "hi", "kn"]),
  mimeType: z.string().trim().min(1),
  consentContext: z.object({ sessionId: z.string().uuid(), prompt: z.enum(CONSENT_SCOPES) }).strict().optional(),
});

const jsonError = (
  res: Response,
  status: number,
  code: string,
  message: string
) => res.status(status).json({ error: { code, message } });

function cleanupRateEntries(now: number) {
  for (const [ip, entry] of requestsByIp) {
    if (entry.resetAt <= now) requestsByIp.delete(ip);
  }
  while (requestsByIp.size >= MAX_RATE_ENTRIES) {
    const oldest = requestsByIp.keys().next().value as string | undefined;
    if (!oldest) break;
    requestsByIp.delete(oldest);
  }
}

function requestIp(req: Request) {
  return req.ip || req.socket.remoteAddress || "unknown";
}

function isRateLimited(ip: string, now = Date.now()) {
  cleanupRateEntries(now);
  const existing = requestsByIp.get(ip);
  if (!existing || existing.resetAt <= now) {
    requestsByIp.set(ip, { count: 1, resetAt: now + REQUEST_WINDOW_MS });
    return false;
  }
  existing.count += 1;
  return existing.count > MAX_REQUESTS_PER_WINDOW;
}

function normalizeMimeType(value: string): VoiceMimeType | null {
  const mimeType = value.toLowerCase().split(";", 1)[0]?.trim();
  return Object.prototype.hasOwnProperty.call(MIME_TYPES, mimeType)
    ? (mimeType as VoiceMimeType)
    : null;
}

function decodeBase64Audio(value: string): Buffer | null {
  const normalized = value.replace(/[\r\n\t ]/g, "");
  if (!normalized || normalized.length % 4 === 1) return null;
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(normalized)) return null;

  const padding = normalized.endsWith("==")
    ? 2
    : normalized.endsWith("=")
      ? 1
      : 0;
  const unpaddedLength = normalized.length - padding;
  if (unpaddedLength % 4 === 1) return null;

  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const decoded = Buffer.from(padded, "base64");
  if (!decoded.length || decoded.length > MAX_AUDIO_BYTES) return null;

  // Buffer.from is intentionally permissive; compare a canonical encoding so
  // malformed input cannot be silently accepted as a different audio payload.
  const canonical = decoded.toString("base64").replace(/=+$/, "");
  return canonical === normalized.replace(/=+$/, "") ? decoded : null;
}

function serviceErrorStatus(status: number) {
  if (status === 400 || status === 413) return 422;
  if (status === 429) return 503;
  if (status === 401 || status === 403 || status >= 500) return 502;
  return 502;
}

function serviceErrorCode(status: number) {
  if (status === 413) return "AUDIO_TOO_LARGE";
  if (status === 400) return "INVALID_AUDIO";
  if (status === 429) return "TRANSCRIPTION_BUSY";
  return "TRANSCRIPTION_SERVICE_ERROR";
}

function transcriptionResult(value: unknown) {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (record.error) return null;
  if (typeof record.text !== "string") return null;

  const result: {
    text: string;
    duration?: number;
    words?: Array<{ word: string; start?: number; end?: number }>;
  } = { text: record.text };

  if (typeof record.duration === "number" && Number.isFinite(record.duration)) {
    result.duration = record.duration;
  }

  if (Array.isArray(record.words)) {
    const words = record.words.flatMap(item => {
      if (!item || typeof item !== "object") return [];
      const word = item as Record<string, unknown>;
      if (typeof word.word !== "string") return [];
      const clean: { word: string; start?: number; end?: number } = {
        word: word.word,
      };
      if (typeof word.start === "number" && Number.isFinite(word.start))
        clean.start = word.start;
      if (typeof word.end === "number" && Number.isFinite(word.end))
        clean.end = word.end;
      return [clean];
    });
    if (words.length) result.words = words;
  }

  return result;
}

async function transcribeVoice(
  audio: Buffer,
  language: VoiceLanguage,
  mimeType: VoiceMimeType
) {
  const apiUrl = process.env.MANUS_API_URL?.trim();
  const apiKey = process.env.MANUS_API_KEY?.trim();
  if (!apiUrl || !apiKey) {
    return {
      status: 503,
      body: {
        error: {
          code: "TRANSCRIPTION_NOT_CONFIGURED",
          message: "Voice transcription is temporarily unavailable.",
        },
      },
    } as const;
  }

  const formData = new FormData();
  const blob = new Blob([new Uint8Array(audio)], { type: mimeType });
  formData.append("file", blob, `voice.${MIME_TYPES[mimeType]}`);
  formData.append("model", "scribe_v2");
  formData.append("language", language);

  let response: globalThis.Response;
  try {
    response = await fetch(
      `${apiUrl.replace(/\/+$/, "")}/v1/audio/transcriptions`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
        body: formData,
        signal: AbortSignal.timeout(20_000),
      }
    );
  } catch (error) {
    const timedOut =
      error instanceof DOMException && error.name === "TimeoutError";
    return {
      status: 504,
      body: {
        error: {
          code: timedOut
            ? "TRANSCRIPTION_TIMEOUT"
            : "TRANSCRIPTION_UNAVAILABLE",
          message: timedOut
            ? "Voice transcription took too long. Please try again."
            : "Voice transcription is temporarily unavailable.",
        },
      },
    } as const;
  }

  if (!response.ok) {
    // Read and discard the service body so the connection can be reused. The
    // service's text is never logged or returned to the browser.
    await response.text().catch(() => undefined);
    return {
      status: serviceErrorStatus(response.status),
      body: {
        error: {
          code: serviceErrorCode(response.status),
          message:
            response.status === 400 || response.status === 413
              ? "The recording could not be decoded. Please try again."
              : "Voice transcription is temporarily unavailable.",
        },
      },
    } as const;
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return {
      status: 502,
      body: {
        error: {
          code: "INVALID_TRANSCRIPTION_RESPONSE",
          message: "Voice transcription returned an invalid response.",
        },
      },
    } as const;
  }

  if (
    payload &&
    typeof payload === "object" &&
    (payload as Record<string, unknown>).error
  ) {
    return {
      status: 502,
      body: {
        error: {
          code: "TRANSCRIPTION_SERVICE_ERROR",
          message: "Voice transcription is temporarily unavailable.",
        },
      },
    } as const;
  }

  const result = transcriptionResult(payload);
  if (!result) {
    return {
      status: 502,
      body: {
        error: {
          code: "INVALID_TRANSCRIPTION_RESPONSE",
          message: "Voice transcription returned an invalid response.",
        },
      },
    } as const;
  }

  return { status: 200, body: result } as const;
}

/** Register the public simulator voice endpoint. */
export function registerVoiceRoutes(app: Express) {
  app.post("/api/v1/simulator/voice", async (req, res) => {
    if (isRateLimited(requestIp(req))) {
      return jsonError(
        res,
        429,
        "RATE_LIMITED",
        "Too many voice requests. Please wait and try again."
      );
    }

    const parsed = voiceBodySchema.safeParse(req.body);
    if (!parsed.success) {
      return jsonError(
        res,
        400,
        "INVALID_REQUEST",
        "Provide base64audio, a supported mimeType, and language (en, hi, or kn)."
      );
    }

    const mimeType = normalizeMimeType(parsed.data.mimeType);
    if (!mimeType) {
      return jsonError(
        res,
        415,
        "UNSUPPORTED_AUDIO_TYPE",
        "Use webm, wav, ogg, mpeg, or mp4 audio."
      );
    }

    const audio = decodeBase64Audio(parsed.data.base64audio);
    if (!audio) {
      return jsonError(
        res,
        413,
        "AUDIO_TOO_LARGE_OR_INVALID",
        "The recording must be valid base64 audio no larger than 5 MB."
      );
    }

    try {
      const context = parsed.data.consentContext;
      const user = (req as Request & { authUser?: User }).authUser;
      if (context) {
        if (!user) return jsonError(res, 401, "AUTH_REQUIRED", "Sign in to record consent evidence.");
        if (!isCoordinatorRole(user.appRole)) return jsonError(res, 403, "FORBIDDEN", "Only coordinators may record consent evidence.");
        const db = await getDb();
        if (!db) return jsonError(res, 503, "UNAVAILABLE", "Consent service unavailable.");
        const session = (await db.select().from(consentOnboardingSessions).where(eq(consentOnboardingSessions.id, context.sessionId)).limit(1))[0];
        if (!session || session.coordinatorOpenId !== user.openId) return jsonError(res, 404, "NOT_FOUND", "Consent session not found.");
        const senior = (await db.select().from(seniors).where(eq(seniors.id, session.seniorId)).limit(1))[0];
        const family = senior && (await db.select().from(families).where(eq(families.id, senior.familyId)).limit(1))[0];
        if (!senior || !family || (user.appRole !== "coordinator_lead" && family.coordinatorId !== user.openId)) return jsonError(res, 404, "NOT_FOUND", "Consent session not found.");
        if (session.status !== "in_progress" || CONSENT_SCOPES[session.step] !== context.prompt || session.language !== parsed.data.language) return jsonError(res, 409, "STALE_QUESTION", "Reply to the current consent question in its selected language.");
        if (senior.status !== "active" || (senior.pausedUntil && senior.pausedUntil > new Date())) return jsonError(res, 423, "PAUSED", "Consent onboarding is paused.");
        if (senior.consent?.recordings !== true) return jsonError(res, 403, "RECORDING_NOT_ALLOWED", "Recording consent must be granted before voice capture. Use text or keypad first.");
      }
      const result = await transcribeVoice(audio, parsed.data.language, mimeType);
      if (result.status === 200 && context && user) {
        const text = result.body.text.trim();
        if (!text || text.length > 300) return jsonError(res, 422, "INVALID_CONSENT_REPLY", "Please record a short yes or no answer.");
        const voiceEvidence = issueConsentVoiceEvidence({ userId: user.id, sessionId: context.sessionId, prompt: context.prompt, language: parsed.data.language, transcript: text });
        return res.json({ ...result.body, text, voiceEvidence });
      }
      return res.status(result.status).json(result.body);
    } catch {
      return jsonError(res, 503, "CONSENT_VOICE_UNAVAILABLE", "Voice evidence could not be prepared. Please try again.");
    }
  });
}

export const voiceLimits = {
  maxAudioBytes: MAX_AUDIO_BYTES,
  maxDurationSeconds: 30,
  rateWindowMs: REQUEST_WINDOW_MS,
  maxRequestsPerWindow: MAX_REQUESTS_PER_WINDOW,
};
