/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { ConsentEvidence, ConsentLanguage, ConsentScope } from "../shared/consent-onboarding";

type Binding = { userId: number; sessionId: string; prompt: ConsentScope; language: ConsentLanguage; transcript: string };
export const CONSENT_VOICE_PROOF_TTL_MS = 5 * 60_000;
function signingKey() {
  const source = process.env.KAALAJI_MASTER_KEY || process.env.MASTER_KEY || process.env.MANUS_JWT_SECRET || process.env.MANUS_API_KEY;
  if (!source && process.env.NODE_ENV !== "test") throw new Error("Managed signing secret unavailable");
  return createHmac("sha256", source || "test-only-consent-proof-key").update("kaalaji:consent-transcription:v1").digest();
}
function digest(binding: Binding) {
  return createHash("sha256").update(JSON.stringify([binding.userId, binding.sessionId, binding.prompt, binding.language, binding.transcript.trim()])).digest("hex");
}
function signature(encoded: string) { return createHmac("sha256", signingKey()).update(encoded).digest(); }
export function issueConsentVoiceEvidence(binding: Binding, timestamp = Date.now()): NonNullable<ConsentEvidence["voiceEvidence"]> {
  const transcribedAt = new Date(timestamp).toISOString();
  const encoded = Buffer.from(JSON.stringify({ v: 1, digest: digest(binding), transcribedAt, expiresAt: timestamp + CONSENT_VOICE_PROOF_TTL_MS })).toString("base64url");
  return { source: "server-transcription", endpoint: "/api/v1/simulator/voice", sessionId: binding.sessionId, prompt: binding.prompt, transcript: binding.transcript.trim(), language: binding.language, transcribedAt, proof: `${encoded}.${signature(encoded).toString("base64url")}` };
}
export function verifyConsentVoiceEvidence(evidence: NonNullable<ConsentEvidence["voiceEvidence"]>, binding: Binding, timestamp = Date.now()): boolean {
  try {
    if (!evidence.proof || evidence.proof.length > 2048) return false;
    const parts = evidence.proof.split(".");
    if (parts.length !== 2) return false;
    const expected = signature(parts[0]);
    const supplied = Buffer.from(parts[1], "base64url");
    if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return false;
    const payload = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
    const issuedAt = Date.parse(payload.transcribedAt);
    return payload.v === 1 && payload.digest === digest(binding) && Number.isFinite(issuedAt) && issuedAt <= timestamp + 5000 && payload.expiresAt === issuedAt + CONSENT_VOICE_PROOF_TTL_MS && payload.expiresAt > timestamp && evidence.transcribedAt === payload.transcribedAt && evidence.sessionId === binding.sessionId && evidence.prompt === binding.prompt && evidence.language === binding.language && evidence.transcript.trim() === binding.transcript.trim();
  } catch { return false; }
}
