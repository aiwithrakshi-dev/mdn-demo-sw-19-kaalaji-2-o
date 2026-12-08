/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { describe, expect, it } from "vitest";
import {
  ApprovedScriptSelectionError,
  ApprovedScriptValidationError,
  buildApprovedCallScriptTemplate,
  loadApprovedCallScript,
  selectApprovedScriptVersion,
  validateApprovedCallScript,
  type ApprovedScriptRow,
} from "./approved-call-script";
import { isScriptStep, MEDICAL_QUESTION_REPLY } from "../shared/callEngine";

function row(
  version: number,
  status: string,
  scriptJSON: Record<string, unknown> = template,
  language: "en" | "hi" | "kn" = "en"
): ApprovedScriptRow {
  return {
    id: version,
    language,
    version,
    status,
    scriptJSON,
    approvedAt: status === "approved" ? new Date("2026-12-04T00:00:00.000Z") : null,
    approvedBy: status === "approved" ? 7 : null,
  };
}

const template: Record<string, unknown> = {
  language: "en",
  steps: [
    {
      key: "greeting",
      prompt: "Hello {{seniorName}}. We are checking in today.",
      choices: { "0": "", "1": "", "2": "", "3": "" },
    },
    {
      key: "mood",
      prompt: "How are you feeling today?",
      choices: { "0": "Well", "1": "Okay", "2": "Low", "3": "Please repeat" },
    },
    {
      key: "sleep",
      prompt: "How did you sleep last night?",
      choices: { "0": "Well", "1": "Some trouble", "2": "Poorly", "3": "Please repeat" },
    },
    {
      key: "food",
      prompt: "Have you been able to eat today?",
      choices: { "0": "Enough", "1": "A little", "2": "Could not eat", "3": "Please repeat" },
    },
    {
      key: "medicine-0",
      prompt: "Did you take {{medicineName}} as prescribed?",
      choices: { "0": "Yes", "1": "Not yet", "2": "Not sure", "3": "Please repeat" },
    },
    {
      key: "problems",
      prompt: "Do you have any pain or problem you want us to hear about?",
      choices: { "0": "No problem", "1": "I have a problem", "2": "I need urgent help", "3": "Not sure" },
    },
    {
      key: "needs",
      prompt: "Do you need groceries, a doctor or test, a driver, or other help?",
      choices: { "0": "Nothing today", "1": "Groceries", "2": "A doctor or test", "3": "Other help" },
    },
    {
      key: "familymessage",
      prompt: "Would you like me to tell {{memberNames}} anything?",
      choices: { "0": "No message", "1": "I have a message", "2": "Please ask them to call", "3": "I need help" },
    },
    {
      key: "warmclose",
      prompt: "Thank you for speaking with me. Please take care.",
      choices: { "0": "", "1": "", "2": "", "3": "" },
    },
  ],
};

function changedTemplate(
  change: (step: Record<string, unknown>) => Record<string, unknown>
): Record<string, unknown> {
  return {
    ...template,
    steps: (template.steps as Array<Record<string, unknown>>).map((step, index) =>
      index === 0 ? change({ ...step }) : step
    ),
  };
}

describe("approved multilingual call-script loader", () => {
  it("builds a valid medicine-aware upgrade template in every supported language", async () => {
    for (const language of ["en", "hi", "kn"] as const) {
      const upgrade = buildApprovedCallScriptTemplate(language);
      const validated = validateApprovedCallScript(upgrade, language);
      expect(validated.steps.map(step => step.key)).toEqual([
        "greeting",
        "mood",
        "sleep",
        "food",
        "medicine-0",
        "problems",
        "needs",
        "familymessage",
        "warmclose",
      ]);
      const loaded = await loadApprovedCallScript(
        language,
        "Lakshmi",
        ["Amlodipine"],
        ["Priya"],
        { rows: [row(2, "approved", upgrade, language)] }
      );
      expect(loaded.steps.find(step => step.key === "medicine-0")?.prompt).toContain(
        "Amlodipine"
      );
      expect(loaded.fallbackUsed).toBe(false);
    }
  });

  it("validates the real CallScript step schema and renders name, medicine, and member placeholders", async () => {
    const validated = validateApprovedCallScript(template, "en");
    expect(validated.steps.every(isScriptStep)).toBe(true);

    const loaded = await loadApprovedCallScript(
      "en",
      "Lakshmi",
      ["Amlodipine", "Metformin", "Aspirin"],
      ["Priya", "Ravi"],
      { rows: [row(4, "approved")] }
    );
    expect(loaded.steps[0].prompt).toContain("Lakshmi");
    expect(loaded.steps.find(step => step.key === "medicine-0")?.prompt).toContain("Amlodipine");
    expect(loaded.steps.find(step => step.key === "medicine-1")?.prompt).toContain("Metformin");
    expect(loaded.steps.find(step => step.key === "medicine-2")?.prompt).toContain("Aspirin");
    expect(loaded.steps.filter(step => step.key.startsWith("medicine-"))).toHaveLength(3);
    expect(loaded.steps.find(step => step.key === "familymessage")?.prompt).toContain("Priya and Ravi");
    expect(loaded.steps.every(isScriptStep)).toBe(true);
    expect(loaded.metadata).toMatchObject({
      source: "approved",
      status: "approved",
      version: 4,
      fallbackUsed: false,
      report: "approved_version_selected",
    });
    expect(loaded.version).toBe(4);
  });

  it("supports the same approved placeholder contract in Hindi and Kannada", async () => {
    for (const language of ["hi", "kn"] as const) {
      const localized = {
        language,
        steps: (template.steps as Array<Record<string, unknown>>).map((step, index) =>
          index === 0 ? { ...step, prompt: "{{name}} {{familyNames}}" } : step
        ),
      };
      const loaded = await loadApprovedCallScript(
        language,
        "Kamala",
        ["Medicine"],
        ["Anita", "Ramesh"],
        { rows: [row(1, "approved", localized, language)] }
      );
      expect(loaded.language).toBe(language);
      expect(loaded.steps[0].prompt).toContain("Kamala");
      expect(loaded.steps[0].prompt).toContain(language === "hi" ? "और" : "ಮತ್ತು");
    }
  });

  it("rejects unknown placeholders and dangerous medical advice", () => {
    expect(() =>
      validateApprovedCallScript(
        {
          language: "en",
          steps: [
            {
              key: "bad-placeholder",
              prompt: "Tell {{unknownToken}} this.",
              choices: { "0": "", "1": "", "2": "", "3": "" },
            },
          ],
        },
        "en"
      )
    ).toThrow(ApprovedScriptValidationError);

    expect(() =>
      validateApprovedCallScript(
        changedTemplate(() => ({
          key: "greeting",
          prompt: "Please change your medicine dose today.",
          choices: { "0": "", "1": "", "2": "", "3": "" },
        })),
        "en"
      )
    ).toThrow(/medical advice|medicine changes/i);

    expect(() =>
      validateApprovedCallScript(
        changedTemplate(step => ({
          ...step,
          choices: { "0": "Take an extra tablet", "1": "", "2": "", "3": "" },
        })),
        "en"
      )
    ).toThrow(ApprovedScriptValidationError);

    expect(() =>
      validateApprovedCallScript(
        changedTemplate(() => ({
          key: "greeting",
          prompt: MEDICAL_QUESTION_REPLY.en,
          choices: { "0": "", "1": "", "2": "", "3": "" },
        })),
        "en"
      )
    ).not.toThrow();
  });

  it("rejects potentially false reassurance and symptom minimization in all supported languages", async () => {
    const unsafeLines = [
      ["en", "You are fine; nothing serious is happening."],
      ["en", "You'll be fine. Don't worry."],
      ["hi", "आप ठीक हैं, कुछ गंभीर नहीं है।"],
      ["hi", "चिंता मत कीजिए, सब ठीक हो जाएगा।"],
      ["kn", "ನೀವು ಚೆನ್ನಾಗಿದ್ದೀರಿ, ಏನೂ ಗಂಭೀರವಲ್ಲ."],
      ["kn", "ಚಿಂತಿಸಬೇಡಿ, ಎಲ್ಲವೂ ಸರಿಯಾಗುತ್ತದೆ."],
    ] as const;
    for (const [language, line] of unsafeLines) {
      const localized = {
        ...template,
        language,
        steps: (template.steps as Array<Record<string, unknown>>).map(
          (step, index) => index === 0 ? { ...step, prompt: line } : step
        ),
      };
      expect(() => validateApprovedCallScript(localized, language)).toThrow(
        ApprovedScriptValidationError
      );
      await expect(
        loadApprovedCallScript(language, "Lakshmi", [], [], {
          rows: [row(1, "approved", localized, language)],
        })
      ).rejects.toThrow(ApprovedScriptValidationError);
    }
  });

  it("fails closed for a zero-medicine seed when current medicines exist, rather than speaking stale seed text", async () => {
    const zeroMedicineSeed = {
      ...template,
      steps: (template.steps as Array<Record<string, unknown>>).filter(
        step => step.key !== "medicine-0"
      ),
    };
    await expect(
      loadApprovedCallScript("en", "Lakshmi", ["Current tablet"], [], {
        rows: [row(5, "approved", zeroMedicineSeed)],
      })
    ).rejects.toThrow(/medicine template/i);
    const noMedicineCall = await loadApprovedCallScript("en", "Lakshmi", [], [], {
      rows: [row(5, "approved", zeroMedicineSeed)],
    });
    expect(noMedicineCall.steps.some(step => step.key.startsWith("medicine-"))).toBe(false);
  });

  it("rejects approved scripts that omit any mandatory call-engine step", () => {
    const missingNeeds = {
      ...template,
      steps: (template.steps as Array<Record<string, unknown>>).filter(
        step => step.key !== "needs"
      ),
    };
    expect(() => validateApprovedCallScript(missingNeeds, "en")).toThrow(
      /required call-script step.*needs/i
    );
  });

  it("selects only approved versions and supports an exact immutable rollback", () => {
    const draft = row(9, "draft");
    const approvedV4 = row(4, "approved");
    const approvedV6 = row(6, "approved");
    expect(selectApprovedScriptVersion([draft, approvedV4, approvedV6], "en")?.version).toBe(6);
    expect(selectApprovedScriptVersion([draft, approvedV4, approvedV6], "en", 4)?.version).toBe(4);
    expect(selectApprovedScriptVersion([draft], "en")).toBeNull();
  });

  it("does not fall back when an approved version exists but is invalid", async () => {
    await expect(
      loadApprovedCallScript(
        "en",
        "Lakshmi",
        [],
        [],
        {
          rows: [
            row(3, "approved", {
              language: "en",
              steps: [
                {
                  key: "unsafe",
                  prompt: "What medicine should I prescribe?",
                  choices: { "0": "", "1": "", "2": "", "3": "" },
                },
              ],
            }),
          ],
        }
      )
    ).rejects.toThrow(ApprovedScriptValidationError);
  });

  it("uses the deterministic fallback only when no approved version exists and reports it explicitly", async () => {
    const loaded = await loadApprovedCallScript("en", "Lakshmi", ["Tablet A"], ["Priya"], {
      rows: [row(8, "draft")],
    });
    expect(loaded.fallbackUsed).toBe(true);
    expect(loaded.source).toBe("fallback");
    expect(loaded.metadata).toMatchObject({
      fallbackUsed: true,
      fallbackReason: "no_approved_version",
      report: "fallback_used",
      version: null,
    });
    expect(loaded.steps.some(step => step.prompt.includes("Lakshmi"))).toBe(true);
  });

  it("fails closed when an exact requested approved version is unavailable", async () => {
    await expect(
      loadApprovedCallScript("en", "Lakshmi", [], [], {
        rows: [row(2, "approved")],
        version: 1,
      })
    ).rejects.toThrow(ApprovedScriptSelectionError);
  });
});
