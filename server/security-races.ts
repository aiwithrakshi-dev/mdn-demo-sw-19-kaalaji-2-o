/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import type { ScriptChoiceMap, ScriptStep } from "../shared/callEngine";

export type CallMedicineSnapshot = { id: string; name: string };
export type CallScriptStepSnapshot = {
  key: string;
  prompt: string;
  choices: ScriptChoiceMap;
};
export type CallSnapshotEngine = {
  steps: CallScriptStepSnapshot[];
  med: CallMedicineSnapshot[];
};

/** Keep only deterministic call inputs; never re-read mutable medicine/script data for a call. */
export function toCallSnapshot(engine: {
  steps: readonly ScriptStep[];
  med: readonly CallMedicineSnapshot[];
}): CallSnapshotEngine {
  return {
    steps: engine.steps.map(step => ({
      key: step.key,
      prompt: step.prompt,
      choices: { ...step.choices },
    })),
    med: engine.med.map(medicine => ({
      id: medicine.id,
      name: medicine.name,
    })),
  };
}

/** Return null for legacy rows so callers can retain their existing fallback behavior. */
export function fromCallSnapshot(call: {
  scriptSnapshot?: unknown;
  medicineSnapshot?: unknown;
}): CallSnapshotEngine | null {
  if (
    !Array.isArray(call.scriptSnapshot) ||
    !Array.isArray(call.medicineSnapshot)
  )
    return null;
  if (
    !call.scriptSnapshot.every(
      step =>
        !!step &&
        typeof step === "object" &&
        typeof (step as { key?: unknown }).key === "string" &&
        typeof (step as { prompt?: unknown }).prompt === "string" &&
        !!(step as { choices?: unknown }).choices &&
        typeof (step as { choices?: unknown }).choices === "object"
    ) ||
    !call.medicineSnapshot.every(
      medicine =>
        !!medicine &&
        typeof medicine === "object" &&
        typeof (medicine as { id?: unknown }).id === "string" &&
        typeof (medicine as { name?: unknown }).name === "string"
    )
  )
    return null;
  return {
    steps: (call.scriptSnapshot as CallScriptStepSnapshot[]).map(step => ({
      key: step.key,
      prompt: step.prompt,
      choices: { ...step.choices },
    })),
    med: (call.medicineSnapshot as CallMedicineSnapshot[]).map(medicine => ({
      id: medicine.id,
      name: medicine.name,
    })),
  };
}

/** Drizzle/mysql2 exposes affectedRows for UPDATE statements. */
export function claimAffectedOne(result: unknown): boolean {
  if (Array.isArray(result)) {
    const header = result[0];
    return Boolean(
      header &&
        typeof header === "object" &&
        (header as { affectedRows?: unknown }).affectedRows === 1
    );
  }
  return Boolean(
    result &&
      typeof result === "object" &&
      (result as { affectedRows?: unknown }).affectedRows === 1
  );
}
