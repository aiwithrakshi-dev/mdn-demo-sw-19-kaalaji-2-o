/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
export type PushDeliveryState =
  | "pending"
  | "sending"
  | "retryable_failure"
  | "accepted_by_provider"
  | "permanent_failure"
  | "missing_subscription"
  | "cancelled"
  | "unknown_outcome";

export type PushDeliveryOutcome = Exclude<PushDeliveryState, "pending">;

export type PushDeliveryAttempt = {
  attempt: number;
  outcome: PushDeliveryOutcome;
  attemptedAt: string;
  statusCode?: number;
  errorName?: string;
};

export type PushDeliveryEvidence = {
  state: PushDeliveryState;
  attempts: PushDeliveryAttempt[];
};

const STATES = new Set<PushDeliveryState>([
  "pending",
  "sending",
  "retryable_failure",
  "accepted_by_provider",
  "permanent_failure",
  "missing_subscription",
  "cancelled",
  "unknown_outcome",
]);
const OUTCOMES = new Set<PushDeliveryOutcome>([
  "sending",
  "retryable_failure",
  "accepted_by_provider",
  "permanent_failure",
  "missing_subscription",
  "cancelled",
  "unknown_outcome",
]);
const TERMINAL_STATES = new Set<PushDeliveryState>([
  "accepted_by_provider",
  "permanent_failure",
  "missing_subscription",
  "cancelled",
  "unknown_outcome",
]);

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function parseAttempt(value: unknown): PushDeliveryAttempt | null {
  const candidate = record(value);
  if (
    !candidate ||
    typeof candidate.attempt !== "number" ||
    !Number.isInteger(candidate.attempt) ||
    candidate.attempt < 1 ||
    typeof candidate.outcome !== "string" ||
    !OUTCOMES.has(candidate.outcome as PushDeliveryOutcome) ||
    typeof candidate.attemptedAt !== "string"
  ) {
    return null;
  }
  const parsed: PushDeliveryAttempt = {
    attempt: candidate.attempt,
    outcome: candidate.outcome as PushDeliveryOutcome,
    attemptedAt: candidate.attemptedAt,
  };
  if (
    typeof candidate.statusCode === "number" &&
    Number.isInteger(candidate.statusCode) &&
    candidate.statusCode >= 100 &&
    candidate.statusCode <= 599
  ) {
    parsed.statusCode = candidate.statusCode;
  }
  if (typeof candidate.errorName === "string")
    parsed.errorName = candidate.errorName.slice(0, 80);
  return parsed;
}

/** Read a bounded, privacy-safe evidence object from the generic jobs JSON payload. */
export function readPushDeliveryEvidence(value: unknown): PushDeliveryEvidence {
  const candidate = record(value);
  const state =
    typeof candidate?.state === "string" &&
    STATES.has(candidate.state as PushDeliveryState)
      ? (candidate.state as PushDeliveryState)
      : "pending";
  const attempts = Array.isArray(candidate?.attempts)
    ? candidate.attempts
        .map(parseAttempt)
        .filter((attempt): attempt is PushDeliveryAttempt => attempt !== null)
        .slice(-3)
    : [];
  return { state, attempts };
}

export function isTerminalPushDelivery(state: PushDeliveryState): boolean {
  return TERMINAL_STATES.has(state);
}

/**
 * Retry only explicit temporary HTTP rejections. A missing status means the
 * provider outcome is ambiguous, so it is retained as unknown instead of risking
 * a duplicate send after an accepted request whose response was lost.
 */
export function classifyPushFailure(
  statusCode?: number
): "retryable_failure" | "permanent_failure" | "unknown_outcome" {
  if (
    statusCode === 408 ||
    statusCode === 425 ||
    statusCode === 429 ||
    (typeof statusCode === "number" && statusCode >= 500 && statusCode <= 599)
  ) {
    return "retryable_failure";
  }
  if (statusCode === undefined) return "unknown_outcome";
  return "permanent_failure";
}

export function recordPushDeliveryOutcome(
  current: PushDeliveryEvidence,
  attempt: number,
  outcome: PushDeliveryOutcome,
  attemptedAt: string,
  statusCode?: number,
  errorName?: string
): PushDeliveryEvidence {
  const last = current.attempts.at(-1);
  const replacesSendingAttempt =
    last?.attempt === attempt && last.outcome === "sending";
  const entry: PushDeliveryAttempt = {
    attempt,
    outcome,
    attemptedAt: replacesSendingAttempt ? last.attemptedAt : attemptedAt,
    ...(statusCode === undefined ? {} : { statusCode }),
    ...(errorName === undefined ? {} : { errorName: errorName.slice(0, 80) }),
  };
  const attempts = replacesSendingAttempt
    ? [...current.attempts.slice(0, -1), entry]
    : [...current.attempts, entry];
  return { state: outcome, attempts: attempts.slice(-3) };
}
