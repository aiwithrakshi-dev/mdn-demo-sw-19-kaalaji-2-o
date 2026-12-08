/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { describe, expect, it } from "vitest";
import {
  CONSENT_SCOPES,
  classifyConsentAnswer,
  emptyConsent,
  nextConsent,
  questionFor,
} from "./consent-onboarding";

describe("consent onboarding contract", () => {
  it("requires an exact yes/1 or no/2 decision", () => {
    expect(classifyConsentAnswer("yes", "en")).toBe("granted");
    expect(classifyConsentAnswer("1", "en")).toBe("granted");
    expect(classifyConsentAnswer("हाँ", "hi")).toBe("granted");
    expect(classifyConsentAnswer("हाँ।", "hi")).toBe("granted");
    expect(classifyConsentAnswer("हाँ, मैं सहमत हूँ।", "hi")).toBe("granted");
    expect(classifyConsentAnswer("ಹೌದು", "kn")).toBe("granted");
    expect(classifyConsentAnswer("ಹೌದು.", "kn")).toBe("granted");
    expect(classifyConsentAnswer("ಹೌದು, ನಾನು ಒಪ್ಪುತ್ತೇನೆ.", "kn")).toBe("granted");
    expect(classifyConsentAnswer("no", "en")).toBe("denied");
    expect(classifyConsentAnswer("2", "en")).toBe("denied");
    expect(classifyConsentAnswer("नहीं", "hi")).toBe("denied");
    expect(classifyConsentAnswer("नहीं।", "hi")).toBe("denied");
    expect(classifyConsentAnswer("ಇಲ್ಲ", "kn")).toBe("denied");
    expect(classifyConsentAnswer("yes please", "en")).toBe("unknown");
    expect(classifyConsentAnswer("maybe", "en")).toBe("unknown");
    expect(classifyConsentAnswer("ok", "en")).toBe("unknown");
    expect(classifyConsentAnswer("Ha!", "hi")).toBe("unknown");
    expect(classifyConsentAnswer("yes but no", "en")).toBe("unknown");
  });

  it("keeps all six choices independent and closes the call gate on recording denial", () => {
    expect(CONSENT_SCOPES).toEqual([
      "calls",
      "recordings",
      "mood",
      "medicines",
      "healthNotes",
      "messages",
    ]);
    const initial = emptyConsent();
    const calls = nextConsent(initial, "calls", "granted");
    const recordingsDenied = nextConsent(calls, "recordings", "denied");
    expect(calls.calls).toBe(true);
    expect(calls.recordings).toBe(false);
    expect(recordingsDenied.recordings).toBe(false);
    expect(recordingsDenied.calls).toBe(false);
    expect(recordingsDenied.mood).toBe(false);
  });

  it("provides localized prompts for each supported language", () => {
    for (const language of ["en", "hi", "kn"] as const) {
      for (const scope of CONSENT_SCOPES) {
        expect(questionFor(language, scope)).toBeTruthy();
      }
    }
  });
});
