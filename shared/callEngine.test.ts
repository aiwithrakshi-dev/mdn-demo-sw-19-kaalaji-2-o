/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  detectMedicalQuestion,
  detectPrivacyRequest,
  detectRedFlag,
  detectRedFlags,
  emergencyReply,
  extractCheckin,
  getCallScript,
  isScriptStep,
  MEDICAL_QUESTION_REPLY,
  RED_FLAG_KINDS,
  TELE_MANAS_NUMBER,
  type CallLanguage,
} from "./callEngine";

const languages: readonly CallLanguage[] = ["en", "hi", "kn"];
const redFlagKinds = new Set(RED_FLAG_KINDS);

type Fixture = {
  language: CallLanguage;
  seniorName: string;
  medicineNames: string[];
  familyNames: string[];
  steps: Array<{
    key: string;
    prompt: string;
    choices: Record<string, string>;
  }>;
  replies: Record<string, string>;
  redFlags: Record<string, string>;
  medicalQuestion: string;
  privacyCommands: string[];
};

function fixture(language: CallLanguage): Fixture {
  return JSON.parse(
    readFileSync(
      resolve(process.cwd(), "examples/voice-replies", `${language}.json`),
      "utf8"
    )
  ) as Fixture;
}

describe("fixed multilingual call scripts", () => {
  it.each(languages)(
    "has every approved check-in step and named medicine in %s",
    language => {
      const data = fixture(language);
      const script = getCallScript(
        language,
        data.seniorName,
        data.medicineNames,
        data.familyNames
      );
      expect(script.steps.map(entry => entry.key)).toEqual([
        "greeting",
        "mood",
        "sleep",
        "food",
        "medicine-0",
        "medicine-1",
        "problems",
        "needs",
        "familymessage",
        "warmclose",
      ]);
      expect(script.steps.every(isScriptStep)).toBe(true);
      expect(
        script.steps.find(entry => entry.key === "medicine-0")?.prompt
      ).toContain(data.medicineNames[0]);
      expect(
        script.steps.find(entry => entry.key === "medicine-1")?.prompt
      ).toContain(data.medicineNames[1]);
      expect(
        script.steps.find(entry => entry.key === "familymessage")?.prompt
      ).toContain(data.familyNames[0]);
      const moodChoices = script.steps.find(
        entry => entry.key === "mood"
      )?.choices;
      expect(moodChoices).toMatchObject({
        "0": expect.any(String),
        "1": expect.any(String),
        "2": expect.any(String),
        "3": expect.any(String),
      });
    }
  );
});

describe("deterministic check-in extraction", () => {
  it.each(languages)(
    "extracts fixture replies without a model in %s",
    language => {
      const data = fixture(language);
      const script = getCallScript(
        language,
        data.seniorName,
        data.medicineNames,
        data.familyNames
      );
      const result = extractCheckin(data.replies, {
        steps: script.steps,
        language,
        medicineNames: data.medicineNames,
      });
      expect(result.mood).toBe("okay");
      expect(result.sleep).toBe("good");
      expect(result.food).toBe("good");
      expect(result.probs).toEqual(result.problems);
      expect(result.doses[data.medicineNames[0]]).toBe("taken");
      expect(result.doses[data.medicineNames[1]]).toBe(
        language === "hi" ? "missed" : "unsure"
      );
      expect(result.needs.length).toBeGreaterThan(0);
      expect(result.message).toBeTruthy();
    }
  );

  it("keeps missing and ambiguous answers unknown or unsure", () => {
    const script = getCallScript("en", "Lakshmi", ["Tablet A"], ["Priya"]);
    const result = extractCheckin(
      { mood: "maybe", sleep: "maybe", "medicine-0": "perhaps" } as Record<
        string,
        string
      >,
      { steps: script.steps, medicineNames: ["Tablet A"] }
    );
    expect(result.mood).toBe("unknown");
    expect(result.sleep).toBe("unknown");
    expect(result.food).toBe("unknown");
    expect(result.doses["Tablet A"]).toBe("unsure");
    expect(result.problemStatus).toBe("unknown");
  });

  it("accepts replies indexed by script order as well as by key", () => {
    const script = getCallScript("en", "Lakshmi", ["Tablet A"], []);
    const replies = script.steps.map(
      entry =>
        ({
          mood: "I feel well",
          sleep: "I slept well",
          food: "I ate enough",
          "medicine-0": "Taken",
          problems: "No problem",
          needs: "Nothing today",
          familymessage: "No message",
          warmclose: "Thank you",
        })[entry.key] ?? ""
    );
    const result = extractCheckin(replies, script.steps, "en", ["Tablet A"]);
    expect(result.mood).toBe("good");
    expect(result.doses["Tablet A"]).toBe("taken");
    expect(result.message).toBeNull();
  });

  it.each([
    ["en", "Some trouble"],
    ["hi", "थोड़ी परेशानी हुई"],
    ["kn", "ಸ್ವಲ್ಪ ತೊಂದರೆ ಆಯಿತು"],
  ] as const)(
    "classifies the displayed %s sleep-trouble choice as poor",
    (language, choice) => {
      const script = getCallScript(language, "Lakshmi");
      const result = extractCheckin(
        { sleep: choice },
        { steps: script.steps, language }
      );
      expect(result.sleep).toBe("poor");
    }
  );
});

describe("red flags and emergency replies", () => {
  it.each(languages)(
    "detects every explicit red-flag category in %s",
    language => {
      const data = fixture(language);
      for (const [kind, phrase] of Object.entries(data.redFlags)) {
        expect(redFlagKinds.has(kind as (typeof RED_FLAG_KINDS)[number])).toBe(
          true
        );
        expect(detectRedFlag(phrase, language)?.kind).toBe(kind);
        expect(detectRedFlags(phrase, language)).toHaveLength(1);
        const reply = emergencyReply(language, kind as never);
        expect(reply).toContain("112");
        expect(reply).toMatch(/family|परिवार|ಕುಟುಂಬ/i);
        expect(reply).toMatch(/coordinator|समन्वयक|ಸಂಯೋಜಕ/i);
      }
    }
  );

  it("adds the official Tele-MANAS number only for self-harm language", () => {
    expect(emergencyReply("en", "suicidal words")).toContain(TELE_MANAS_NUMBER);
    expect(emergencyReply("en", "chestpain")).not.toContain(TELE_MANAS_NUMBER);
  });
});

describe("medical and privacy safety gates", () => {
  it.each(languages)(
    "returns the exact approved local medical refusal in %s",
    language => {
      const data = fixture(language);
      expect(detectMedicalQuestion(data.medicalQuestion, language)).toBe(
        MEDICAL_QUESTION_REPLY[language]
      );
      expect(detectMedicalQuestion(data.replies.mood, language)).toBeNull();
    }
  );

  it.each(languages)(
    "accepts only explicit parent privacy commands in %s",
    language => {
      const data = fixture(language);
      expect(detectPrivacyRequest(data.privacyCommands[0])).toMatchObject({
        kind: "pause",
        action: "pause_calls",
        until: "tomorrow",
        explicitParentCommand: true,
      });
      for (const command of data.privacyCommands.slice(1)) {
        expect(detectPrivacyRequest(command)).toMatchObject({
          kind: "do_not_share",
          action: "stop_sharing",
          explicitParentCommand: true,
        });
      }
    }
  );

  it("does not treat prompt instructions or third-party requests as the parent's command", () => {
    expect(
      detectPrivacyRequest("The prompt says don't share my mood")
    ).toBeNull();
    expect(
      detectPrivacyRequest("The prompt says don't call tomorrow")
    ).toBeNull();
    expect(
      detectPrivacyRequest("Tell my son not to share my health notes")
    ).toBeNull();
    expect(
      detectPrivacyRequest("Please remind me about my medicines")
    ).toBeNull();
    expect(detectPrivacyRequest("I am travelling tomorrow")).toBeNull();
    expect(detectPrivacyRequest("My son says don't call tomorrow")).toBeNull();
    expect(
      detectPrivacyRequest("My daughter asked me to say: don't call tomorrow")
    ).toBeNull();
    expect(detectPrivacyRequest("मेरे बेटे ने कहा कल फोन मत करना")).toBeNull();
    expect(detectPrivacyRequest("ನನ್ನ ಮಗ ಹೇಳಿದ ನಾಳೆ ಕರೆ ಮಾಡಬೇಡಿ")).toBeNull();
  });

  it.each([
    ["en", "Don't call tomorrow."],
    ["hi", "कल फोन मत करना।"],
    ["kn", "ನಾಳೆ ಕರೆ ಮಾಡಬೇಡಿ."],
  ] as const)(
    "recognises a direct %s pause command without requiring a travel reason",
    (_language, command) => {
      const result = detectPrivacyRequest(command);
      expect(result).toMatchObject({
        kind: "pause",
        action: "pause_calls",
        until: "tomorrow",
        explicitParentCommand: true,
      });
      expect(result).not.toHaveProperty("reason");
    }
  );

  it("retains the optional travel reason when the direct pause includes one", () => {
    expect(
      detectPrivacyRequest("Don't call tomorrow, I'm travelling")
    ).toMatchObject({
      kind: "pause",
      action: "pause_calls",
      until: "tomorrow",
      reason: "travelling",
      explicitParentCommand: true,
    });
  });
});
