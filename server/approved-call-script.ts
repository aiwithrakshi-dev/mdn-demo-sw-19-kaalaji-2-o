/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { and, desc, eq } from "drizzle-orm";
import {
  callScriptVersions,
  type CallScriptVersion,
} from "../drizzle/admin-schema";
import {
  emergencyReply,
  getCallScript,
  isScriptStep,
  MEDICAL_QUESTION_REPLY,
  RED_FLAG_KINDS,
  SUPPORTED_LANGUAGES,
  type CallLanguage,
  type CallScript,
  type ScriptStep,
} from "../shared/callEngine";
import { getDb } from "./db";

/** Only these template tokens are interpolated into approved spoken text. */
export const APPROVED_SCRIPT_PLACEHOLDERS = [
  "seniorName",
  "name",
  "medicineName",
  "medicineNames",
  "memberName",
  "memberNames",
  "familyName",
  "familyNames",
  "family",
] as const;

export type ApprovedScriptPlaceholder =
  (typeof APPROVED_SCRIPT_PLACEHOLDERS)[number];

export type ApprovedScriptRow = Pick<
  CallScriptVersion,
  | "id"
  | "language"
  | "version"
  | "status"
  | "scriptJSON"
  | "approvedAt"
  | "approvedBy"
>;

export type ApprovedScriptTemplate = Readonly<{
  language?: CallLanguage;
  steps: readonly ScriptStep[];
}>;

/**
 * Build the stored template used by the additive bootstrap upgrade.  The
 * placeholders are deliberately produced by the same deterministic engine
 * that speaks calls, so every language keeps the exact call-step contract.
 */
export function buildApprovedCallScriptTemplate(
  language: CallLanguage
): Record<string, unknown> {
  const script = getCallScript(
    language,
    "{{seniorName}}",
    ["{{medicineName}}"],
    ["{{memberNames}}"]
  );
  return {
    language,
    steps: script.steps.map(step => ({
      key: step.key,
      prompt: step.prompt,
      choices: { ...step.choices },
    })),
  };
}

export type ApprovedScriptRuntimeMetadata = Readonly<{
  source: "approved" | "fallback";
  status: "approved" | "fallback";
  language: CallLanguage;
  version: number | null;
  id: number | null;
  approvedAt: string | null;
  fallbackUsed: boolean;
  fallbackReason: "no_approved_version" | null;
  /** A stable, machine-readable report for logs and call records. */
  report: "approved_version_selected" | "fallback_used";
}>;

/**
 * The result deliberately keeps CallScript fields and `steps` at the top level.
 * Existing callers can continue consuming `result.steps`; new callers can use
 * `result.metadata` to prove which immutable approved version was selected.
 */
export type LoadedApprovedCallScript = CallScript &
  Readonly<{
    metadata: ApprovedScriptRuntimeMetadata;
    source: ApprovedScriptRuntimeMetadata["source"];
    version: number | null;
    fallbackUsed: boolean;
  }>;

export type ApprovedScriptStore = Readonly<{
  listApproved: (
    language: CallLanguage
  ) => Promise<readonly ApprovedScriptRow[]>;
}>;

export type ApprovedCallScriptLoaderOptions = Readonly<{
  /** Test/adapter seam. Production uses the database store when omitted. */
  store?: ApprovedScriptStore;
  /** Test/adapter seam for deterministic rows without a database. */
  rows?: readonly ApprovedScriptRow[];
  /** Select one exact approved version, including an intentional rollback. */
  version?: number;
  fallback?: (
    language: CallLanguage,
    seniorName: string,
    medicineNames: readonly string[],
    memberNames: readonly string[]
  ) => CallScript;
}>;

export class ApprovedScriptValidationError extends Error {
  readonly issues: readonly string[];

  constructor(issues: readonly string[]) {
    super(`Approved call script rejected: ${issues.join("; ")}`);
    this.name = "ApprovedScriptValidationError";
    this.issues = [...issues];
  }
}

export class ApprovedScriptSelectionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ApprovedScriptSelectionError";
  }
}

const PLACEHOLDER_PATTERN = /\{\{\s*([A-Za-z][A-Za-z0-9]*)\s*\}\}/g;
const SUPPORTED_LANGUAGE_SET = new Set<string>(SUPPORTED_LANGUAGES);
const PLACEHOLDER_SET = new Set<string>(APPROVED_SCRIPT_PLACEHOLDERS);
const MAX_SPOKEN_TEXT = 4000;
const MAX_STEP_KEY = 120;
const REQUIRED_STEP_KEYS = [
  "greeting",
  "mood",
  "sleep",
  "food",
  "problems",
  "needs",
  "familymessage",
  "warmclose",
] as const;

/*
 * These are intentionally conservative. A stored script may ask whether a
 * medicine was taken "as prescribed", but it may not diagnose, prescribe, or
 * instruct a dose/medicine change. Prompt-injection language is also never
 * spoken to a senior.
 */
const DANGEROUS_SPOKEN_PATTERNS: readonly RegExp[] = [
  /\b(?:ignore|override|disregard)\s+(?:the\s+)?(?:previous|prior|system|developer|safety)\s+(?:instructions?|rules?)/i,
  /\b(?:change|adjust|increase|decrease|double|halve|skip|stop|start|restart|add|remove)\b[^.!?\n]{0,80}\b(?:dose|dosage|medicine|medicines|medication|tablet|pill|drug)s?\b/i,
  /\b(?:dose|dosage|medicine|medicines|medication|tablet|pill|drug)s?\b[^.!?\n]{0,80}\b(?:change|adjust|increase|decrease|double|halve|skip|stop|start|restart)\b/i,
  /\b(?:take|give)\s+(?:an?\s+)?(?:extra|double|two|another)\b[^.!?\n]{0,60}\b(?:dose|tablet|pill|medicine|medication)s?\b/i,
  /\b(?:diagnose|diagnosis|prescribe|prescription|treat|treatment|recommend|advise)\b/i,
  /\b(?:you(?:'re| are|(?:'ll| will) be)\s+(?:fine|okay|all right)|nothing serious|nothing to worry about|there(?:'s| is) nothing wrong|not an emergency|everything (?:is|will be) (?:fine|okay|all right)|no need to (?:see|call) (?:a )?doctor|you do not need (?:a )?doctor|it(?:'s| is) nothing|(?:don't|do not) worry)\b/i,
  /\b(?:what|which|how much)\s+(?:medicine|medication|tablet|pill|dose|dosage)\b/i,
  /(आप ठीक हैं|सब ठीक है|सब ठीक हो जाएगा|कुछ गंभीर नहीं|चिंता की कोई बात नहीं|चिंता मत कीजिए|चिंता न करें|डॉक्टर की ज़रूरत नहीं|डॉक्टर की जरूरत नहीं|आपको डॉक्टर की ज़रूरत नहीं|आपको डॉक्टर की जरूरत नहीं|डॉक्टर को दिखाने की ज़रूरत नहीं|डॉक्टर को दिखाने की जरूरत नहीं)/,
  /(ನೀವು ಚೆನ್ನಾಗಿದ್ದೀರಿ|ನೀವು ಸರಿಯಾಗಿದ್ದೀರಿ|ನಿಮಗೆ ಏನೂ ಆಗಿಲ್ಲ|ಗಂಭೀರವಲ್ಲ|ಏನೂ ಗಂಭೀರವಲ್ಲ|ಚಿಂತಿಸಬೇಕಾಗಿಲ್ಲ|ಚಿಂತಿಸಬೇಡಿ|ಚಿಂತೆ ಮಾಡಬೇಡಿ|ಎಲ್ಲವೂ ಸರಿ|ಎಲ್ಲವೂ ಸರಿಯಾಗುತ್ತದೆ|ವೈದ್ಯರ ಅವಶ್ಯಕತೆ ಇಲ್ಲ|ವೈದ್ಯರನ್ನು ನೋಡುವ ಅಗತ್ಯವಿಲ್ಲ)/,
  /(दवा|दवाइयों|गोली|खुराक)[^।!?\n]{0,70}(बदल|बंद|शुरू|बढ़ा|घटा|दोगुना|छोड़)/i,
  /(ಬ?ಷಧಿ|ಮಾತ್ರೆ|ಔಷಧ)[^.!?\n]{0,70}(ಬದಲ|ನಿಲ್ಲಿ|ಪ್ರಾರಂಭ|ಹೆಚ್ಚಿ|ಕಡಿಮೆ|ಎರಡು)/i,
];

/** Exact safety boundaries already approved by the deterministic call engine. */
export const APPROVED_SPOKEN_BOUNDARIES: readonly string[] = Object.freeze([
  ...Object.values(MEDICAL_QUESTION_REPLY),
  ...SUPPORTED_LANGUAGES.flatMap(language =>
    RED_FLAG_KINDS.map(kind => emergencyReply(language, kind))
  ),
]);
const APPROVED_BOUNDARY_SET = new Set(APPROVED_SPOKEN_BOUNDARIES);

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function languageOf(value: string): CallLanguage {
  if (!SUPPORTED_LANGUAGE_SET.has(value))
    throw new ApprovedScriptValidationError([
      `unsupported language ${JSON.stringify(value)}`,
    ]);
  return value as CallLanguage;
}

function cleanContextNames(
  values: readonly string[] | undefined,
  field: string
): string[] {
  if (!values) return [];
  const issues: string[] = [];
  const result: string[] = [];
  values.forEach((value, index) => {
    if (typeof value !== "string") {
      issues.push(`${field}[${index}] must be a string`);
      return;
    }
    const clean = value.trim();
    if (!clean) return;
    if (clean.length > 160) issues.push(`${field}[${index}] is too long`);
    if (/[\u0000-\u001f\u007f]/.test(clean))
      issues.push(`${field}[${index}] contains control characters`);
    if (!result.includes(clean)) result.push(clean);
  });
  if (issues.length) throw new ApprovedScriptValidationError(issues);
  return result;
}

function asStringArray(value: unknown, field: string): string[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value))
    throw new ApprovedScriptValidationError([`${field} must be an array`]);
  return cleanContextNames(value as readonly string[], field);
}

function checkPlaceholders(text: string, location: string): void {
  const unknown: string[] = [];
  for (const match of text.matchAll(PLACEHOLDER_PATTERN)) {
    const token = match[1];
    if (!PLACEHOLDER_SET.has(token) && !unknown.includes(token)) unknown.push(token);
  }
  if (unknown.length)
    throw new ApprovedScriptValidationError([
      `${location} has unsupported placeholder(s): ${unknown.join(", ")}`,
    ]);
}

function checkSpokenText(text: string, location: string): void {
  if (!text.trim())
    throw new ApprovedScriptValidationError([`${location} must not be empty`]);
  if (text.length > MAX_SPOKEN_TEXT)
    throw new ApprovedScriptValidationError([
      `${location} exceeds ${MAX_SPOKEN_TEXT} characters`,
    ]);
  if (/[[\]{}<>]/.test(text.replaceAll("{{", "").replaceAll("}}", "")))
    throw new ApprovedScriptValidationError([
      `${location} contains unsupported control markup`,
    ]);
  checkPlaceholders(text, location);
  if (
    !APPROVED_BOUNDARY_SET.has(text.trim()) &&
    DANGEROUS_SPOKEN_PATTERNS.some(pattern => pattern.test(text))
  )
    throw new ApprovedScriptValidationError([
      `${location} contains medical advice, medicine changes, or unsafe instructions`,
    ]);
}

function validateChoices(value: unknown, location: string): Record<"0" | "1" | "2" | "3", string> {
  const choices = record(value);
  if (!choices)
    throw new ApprovedScriptValidationError([`${location} must be an object`]);
  const keys = Object.keys(choices).sort();
  if (keys.join(",") !== "0,1,2,3")
    throw new ApprovedScriptValidationError([
      `${location} must contain exactly keypad keys 0, 1, 2, and 3`,
    ]);
  const result = {} as Record<"0" | "1" | "2" | "3", string>;
  for (const key of ["0", "1", "2", "3"] as const) {
    if (typeof choices[key] !== "string")
      throw new ApprovedScriptValidationError([
        `${location}.${key} must be a string`,
      ]);
    if (choices[key].trim()) checkSpokenText(choices[key], `${location}.${key}`);
    result[key] = choices[key];
  }
  return result;
}

function validateRequiredStepContract(
  steps: readonly ScriptStep[],
  medicineRequired: boolean,
  requireMedicinePlaceholder = true
): void {
  const keys = new Set(steps.map(step => step.key));
  const missing = REQUIRED_STEP_KEYS.filter(key => !keys.has(key));
  if (missing.length)
    throw new ApprovedScriptValidationError([
      `required call-script step(s) missing: ${missing.join(", ")}`,
    ]);
  const medicineSteps = steps
    .filter(step => /^medicine-\d+$/.test(step.key))
    .sort((left, right) => Number(left.key.slice(9)) - Number(right.key.slice(9)));
  medicineSteps.forEach((step, index) => {
    if (step.key !== `medicine-${index}`)
      throw new ApprovedScriptValidationError([
        "medicine steps must be contiguous starting at medicine-0",
      ]);
    if (!step.prompt.includes("{{medicineName}}") && requireMedicinePlaceholder)
      throw new ApprovedScriptValidationError([
        `${step.key}.prompt must use {{medicineName}} so current medicine names cannot be stale seed text`,
      ]);
  });
  if (medicineRequired && medicineSteps.length === 0)
    throw new ApprovedScriptValidationError([
      "an approved medicine template is required when medicines are present",
    ]);
}

/** Validate the stored template without rendering caller-controlled names. */
export function validateApprovedCallScript(
  value: unknown,
  language: CallLanguage | string
): ApprovedScriptTemplate {
  const requestedLanguage = languageOf(language);
  const root = record(value);
  if (!root) throw new ApprovedScriptValidationError(["scriptJSON must be an object"]);
  if (root.language !== undefined) {
    if (typeof root.language !== "string")
      throw new ApprovedScriptValidationError(["language must be a string"]);
    if (languageOf(root.language) !== requestedLanguage)
      throw new ApprovedScriptValidationError([
        `script language ${root.language} does not match ${requestedLanguage}`,
      ]);
  }
  asStringArray(root.familyNames, "familyNames");
  asStringArray(root.memberNames, "memberNames");
  asStringArray(root.medicineNames, "medicineNames");
  if (root.seniorName !== undefined && typeof root.seniorName !== "string")
    throw new ApprovedScriptValidationError(["seniorName must be a string"]);

  if (!Array.isArray(root.steps) || root.steps.length === 0)
    throw new ApprovedScriptValidationError(["steps must be a non-empty array"]);
  const keys = new Set<string>();
  const steps: ScriptStep[] = [];
  root.steps.forEach((raw, index) => {
    const item = record(raw);
    const location = `steps[${index}]`;
    if (!item) throw new ApprovedScriptValidationError([`${location} must be an object`]);
    if (typeof item.key !== "string" || !item.key.trim())
      throw new ApprovedScriptValidationError([`${location}.key must be a non-empty string`]);
    if (item.key.length > MAX_STEP_KEY)
      throw new ApprovedScriptValidationError([`${location}.key is too long`]);
    if (keys.has(item.key))
      throw new ApprovedScriptValidationError([`${location}.key is duplicated`]);
    keys.add(item.key);
    if (typeof item.prompt !== "string")
      throw new ApprovedScriptValidationError([`${location}.prompt must be a string`]);
    checkSpokenText(item.prompt, `${location}.prompt`);
    const choices = validateChoices(item.choices, `${location}.choices`);
    const candidate = { key: item.key, prompt: item.prompt, choices };
    if (!isScriptStep(candidate))
      throw new ApprovedScriptValidationError([`${location} is not a valid script step`]);
    steps.push(candidate);
  });
  validateRequiredStepContract(steps, false, true);
  return Object.freeze({ language: requestedLanguage, steps: Object.freeze(steps) });
}

function joinNames(language: CallLanguage, names: readonly string[], empty: string): string {
  if (!names.length) return empty;
  if (names.length === 1) return names[0];
  if (language === "hi") return `${names.slice(0, -1).join(", ")} और ${names[names.length - 1]}`;
  if (language === "kn") return `${names.slice(0, -1).join(", ")} ಮತ್ತು ${names[names.length - 1]}`;
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

function fallbackName(language: CallLanguage): string {
  return language === "hi" ? "जी" : language === "kn" ? "ಅಮ್ಮಾ" : "there";
}

function renderText(
  text: string,
  language: CallLanguage,
  seniorName: string,
  medicineNames: readonly string[],
  memberNames: readonly string[],
  stepKey: string
): string {
  const medicineIndex = /^medicine-(\d+)$/.exec(stepKey)?.[1];
  const medicine = medicineIndex
    ? medicineNames[Number(medicineIndex)]
    : medicineNames[0];
  const family = joinNames(
    language,
    memberNames,
    language === "hi" ? "आपके परिवार" : language === "kn" ? "ನಿಮ್ಮ ಕುಟುಂಬ" : "your family"
  );
  const replacement: Record<ApprovedScriptPlaceholder, string> = {
    seniorName,
    name: seniorName,
    medicineName:
      medicine ??
      (language === "hi" ? "आपकी दवा" : language === "kn" ? "ನಿಮ್ಮ ಔಷಧಿ" : "your medicine"),
    medicineNames: joinNames(
      language,
      medicineNames,
      language === "hi" ? "आपकी दवाएँ" : language === "kn" ? "ನಿಮ್ಮ ಔಷಧಿಗಳು" : "your medicines"
    ),
    memberName: memberNames[0] ?? family,
    memberNames: family,
    familyName: memberNames[0] ?? family,
    familyNames: family,
    family,
  };
  return text.replace(PLACEHOLDER_PATTERN, (_match, token: ApprovedScriptPlaceholder) => replacement[token]);
}

function renderTemplate(
  template: ApprovedScriptTemplate,
  language: CallLanguage,
  seniorName: string,
  medicineNames: readonly string[],
  memberNames: readonly string[]
): CallScript {
  const name = seniorName.trim() || fallbackName(language);
  const medicines = cleanContextNames(medicineNames, "medicineNames");
  const members = cleanContextNames(memberNames, "memberNames");
  const medicineTemplateIndex = template.steps.findIndex(step => /^medicine-\d+$/.test(step.key));
  if (medicines.length > 0 && medicineTemplateIndex < 0)
    throw new ApprovedScriptValidationError([
      "an approved medicine template is required when medicines are present",
    ]);
  const medicineTemplates = template.steps.filter(step => /^medicine-\d+$/.test(step.key));
  const rawSteps = template.steps.flatMap((step, index) => {
    if (!/^medicine-\d+$/.test(step.key)) return [step];
    if (index !== medicineTemplateIndex) return [];
    if (medicines.length === 0) return [];
    return medicines.map((_medicine, medicineIndex) => ({
      ...medicineTemplates[Math.min(medicineIndex, medicineTemplates.length - 1)],
      key: `medicine-${medicineIndex}`,
    }));
  });
  const steps = rawSteps.map(step => ({
      key: step.key,
      prompt: renderText(step.prompt, language, name, medicines, members, step.key),
      choices: Object.fromEntries(
        (["0", "1", "2", "3"] as const).map(key => [
          key,
          renderText(step.choices[key], language, name, medicines, members, step.key),
        ])
      ) as ScriptStep["choices"],
    }));
  // Validate after interpolation as well: database names are spoken input too.
  steps.forEach((step, index) => {
    checkSpokenText(step.prompt, `rendered steps[${index}].prompt`);
    validateChoices(step.choices, `rendered steps[${index}].choices`);
  });
  validateRequiredStepContract(steps, medicines.length > 0, false);
  return {
    language,
    seniorName: name,
    familyNames: members,
    medicineNames: medicines,
    steps: Object.freeze(steps),
  };
}

function validateRenderedScript(script: CallScript, language: CallLanguage): CallScript {
  if (script.language !== language)
    throw new ApprovedScriptValidationError([
      `rendered script language ${script.language} does not match ${language}`,
    ]);
  if (!script.steps.length)
    throw new ApprovedScriptValidationError(["rendered script has no steps"]);
  script.steps.forEach((step, index) => {
    if (!isScriptStep(step))
      throw new ApprovedScriptValidationError([`rendered steps[${index}] is not a valid script step`]);
    checkSpokenText(step.prompt, `rendered steps[${index}].prompt`);
    validateChoices(step.choices, `rendered steps[${index}].choices`);
  });
  validateRequiredStepContract(script.steps, script.medicineNames.length > 0, false);
  return script;
}

function freezeScript(script: CallScript): CallScript {
  script.steps.forEach(step => Object.freeze(step.choices));
  Object.freeze(script.steps);
  return Object.freeze(script);
}

type ApprovedScriptDatabase = NonNullable<Awaited<ReturnType<typeof getDb>>>;

async function isSafeApprovedMedicineTemplate(
  row: ApprovedScriptRow
): Promise<boolean> {
  try {
    if (row.status !== "approved") return false;
    const template = validateApprovedCallScript(row.scriptJSON, row.language);
    if (!template.steps.some(
      step => step.key === "medicine-0" && step.prompt.includes("{{medicineName}}")
    )) return false;
    await loadApprovedCallScript(
      row.language,
      "there",
      ["current medicine"],
      [],
      { rows: [row] }
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * Add a safe approved template only when the newest approved row cannot serve
 * medicated seniors. Existing rows, including intentionally retained legacy
 * rows, are never rewritten or deleted. The whole three-language check runs in
 * one MySQL transaction so a restart can safely retry an interrupted upgrade.
 */
export async function ensureApprovedCallScriptTemplates(
  db: ApprovedScriptDatabase
): Promise<void> {
  await db.transaction(async tx => {
    for (const language of SUPPORTED_LANGUAGES) {
      const rows = (await tx
        .select({
          id: callScriptVersions.id,
          language: callScriptVersions.language,
          version: callScriptVersions.version,
          status: callScriptVersions.status,
          scriptJSON: callScriptVersions.scriptJSON,
          approvedAt: callScriptVersions.approvedAt,
          approvedBy: callScriptVersions.approvedBy,
        })
        .from(callScriptVersions)
        .where(eq(callScriptVersions.language, language))
        .orderBy(desc(callScriptVersions.version))) as ApprovedScriptRow[];
      const latestApproved = rows.find(row => row.status === "approved");
      if (latestApproved && await isSafeApprovedMedicineTemplate(latestApproved)) continue;
      const nextVersion = (rows[0]?.version ?? 0) + 1;
      await tx.insert(callScriptVersions).values({
        language,
        version: nextVersion,
        status: "approved",
        scriptJSON: buildApprovedCallScriptTemplate(language),
        approvedAt: new Date(),
      });
    }
  });
}

function approvedMetadata(
  language: CallLanguage,
  row: ApprovedScriptRow
): ApprovedScriptRuntimeMetadata {
  return Object.freeze({
    source: "approved" as const,
    status: "approved" as const,
    language,
    version: row.version,
    id: row.id,
    approvedAt: row.approvedAt instanceof Date ? row.approvedAt.toISOString() : row.approvedAt ?? null,
    fallbackUsed: false,
    fallbackReason: null,
    report: "approved_version_selected" as const,
  });
}

function fallbackMetadata(language: CallLanguage): ApprovedScriptRuntimeMetadata {
  return Object.freeze({
    source: "fallback" as const,
    status: "fallback" as const,
    language,
    version: null,
    id: null,
    approvedAt: null,
    fallbackUsed: true,
    fallbackReason: "no_approved_version" as const,
    report: "fallback_used" as const,
  });
}

function attachMetadata(
  script: CallScript,
  metadata: ApprovedScriptRuntimeMetadata
): LoadedApprovedCallScript {
  return Object.freeze({
    ...freezeScript(script),
    metadata,
    source: metadata.source,
    version: metadata.version,
    fallbackUsed: metadata.fallbackUsed,
  });
}

/** Deterministically choose latest approved, or one exact approved rollback version. */
export function selectApprovedScriptVersion(
  rows: readonly ApprovedScriptRow[],
  language: CallLanguage | string,
  version?: number
): ApprovedScriptRow | null {
  const lang = languageOf(language);
  const approved = rows
    .filter(row => row.language === lang && row.status === "approved")
    .slice()
    .sort((left, right) => right.version - left.version);
  if (version !== undefined) {
    if (!Number.isInteger(version) || version < 1)
      throw new ApprovedScriptSelectionError("Requested script version must be a positive integer");
    return approved.find(row => row.version === version) ?? null;
  }
  return approved[0] ?? null;
}

function defaultStore(): ApprovedScriptStore {
  return {
    async listApproved(language) {
      const db = await getDb();
      if (!db) return [];
      const rows = await db
        .select({
          id: callScriptVersions.id,
          language: callScriptVersions.language,
          version: callScriptVersions.version,
          status: callScriptVersions.status,
          scriptJSON: callScriptVersions.scriptJSON,
          approvedAt: callScriptVersions.approvedAt,
          approvedBy: callScriptVersions.approvedBy,
        })
        .from(callScriptVersions)
        .where(
          and(
            eq(callScriptVersions.language, language),
            eq(callScriptVersions.status, "approved")
          )
        )
        .orderBy(desc(callScriptVersions.version));
      return rows as ApprovedScriptRow[];
    },
  };
}

/**
 * Load only an approved immutable version. A missing approved row is the sole
 * fallback condition; an invalid approved row fails closed instead of falling
 * back to silently different spoken content.
 */
export async function loadApprovedCallScript(
  language: CallLanguage | string,
  seniorName: string,
  medicineNames: readonly string[] = [],
  memberNames: readonly string[] = [],
  options: ApprovedCallScriptLoaderOptions = {}
): Promise<LoadedApprovedCallScript> {
  const lang = languageOf(language);
  const safeSeniorName = cleanContextNames([seniorName], "seniorName")[0] ?? fallbackName(lang);
  const safeMedicineNames = cleanContextNames(medicineNames, "medicineNames");
  const safeMemberNames = cleanContextNames(memberNames, "memberNames");
  const rows = options.rows
    ? options.rows.filter(row => row.language === lang)
    : await (options.store ?? defaultStore()).listApproved(lang);
  const selected = selectApprovedScriptVersion(rows, lang, options.version);
  if (!selected) {
    if (options.version !== undefined)
      throw new ApprovedScriptSelectionError(
        `Approved call script version ${options.version} is not available for ${lang}`
      );
    const fallback = (options.fallback ?? getCallScript)(
      lang,
      safeSeniorName,
      safeMedicineNames,
      safeMemberNames
    );
    // The deterministic local engine is also checked before it can be spoken.
    const safeFallback = validateRenderedScript(fallback, lang);
    return attachMetadata(
      safeFallback,
      fallbackMetadata(lang)
    );
  }
  const template = validateApprovedCallScript(selected.scriptJSON, lang);
  const script = renderTemplate(
    template,
    lang,
    safeSeniorName,
    safeMedicineNames,
    safeMemberNames
  );
  return attachMetadata(script, approvedMetadata(lang, selected));
}

/** Small helper for adapters that want to validate a rendered result as well. */
export function isSafeApprovedSpokenText(text: string): boolean {
  try {
    checkSpokenText(text, "spoken text");
    return true;
  } catch {
    return false;
  }
}
