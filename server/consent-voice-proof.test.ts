/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { describe, expect, it } from "vitest";
import { issueConsentVoiceEvidence, verifyConsentVoiceEvidence, CONSENT_VOICE_PROOF_TTL_MS } from "./consent-voice-proof";
const binding = { userId: 27, sessionId: "fictional-session", prompt: "mood" as const, language: "en" as const, transcript: "yes" };
const timestamp = Date.parse("2026-12-04T11:00:00Z");
describe("server-issued consent transcription proof", () => {
  it("accepts exact matching evidence only within the short validity window", () => {
    const evidence = issueConsentVoiceEvidence(binding, timestamp);
    expect(verifyConsentVoiceEvidence(evidence, binding, timestamp + 1000)).toBe(true);
    expect(verifyConsentVoiceEvidence(evidence, binding, timestamp + CONSENT_VOICE_PROOF_TTL_MS)).toBe(false);
  });
  it("binds the signed transcript to coordinator, session, prompt and language", () => {
    const evidence = issueConsentVoiceEvidence(binding, timestamp);
    for (const change of [{ userId: 28 }, { sessionId: "another-session" }, { prompt: "medicines" as const }, { language: "kn" as const }, { transcript: "no" }]) {
      expect(verifyConsentVoiceEvidence(evidence, { ...binding, ...change }, timestamp)).toBe(false);
    }
  });
  it("rejects browser-generated flags, missing proofs, and modified signatures", () => {
    const evidence = issueConsentVoiceEvidence(binding, timestamp);
    expect(verifyConsentVoiceEvidence({ ...evidence, proof: "" }, binding, timestamp)).toBe(false);
    expect(verifyConsentVoiceEvidence({ ...evidence, proof: evidence.proof + "x" }, binding, timestamp)).toBe(false);
    expect(verifyConsentVoiceEvidence({ ...evidence, proof: "unsigned.payload" }, binding, timestamp)).toBe(false);
  });
  it("rejects changed evidence fields and future issued timestamps", () => {
    const evidence = issueConsentVoiceEvidence(binding, timestamp);
    expect(verifyConsentVoiceEvidence({ ...evidence, transcript: "no" }, binding, timestamp)).toBe(false);
    expect(verifyConsentVoiceEvidence({ ...evidence, transcribedAt: new Date(timestamp + 1000).toISOString() }, binding, timestamp)).toBe(false);
    expect(verifyConsentVoiceEvidence(issueConsentVoiceEvidence(binding, timestamp + 60_000), binding, timestamp)).toBe(false);
  });
});
