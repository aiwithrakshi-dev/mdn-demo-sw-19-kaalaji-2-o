/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { describe, expect, it } from "vitest";
import {
  classifyPushFailure,
  isTerminalPushDelivery,
  readPushDeliveryEvidence,
  recordPushDeliveryOutcome,
} from "./push-delivery";

describe("durable push delivery evidence", () => {
  it("retries explicit transient provider responses and stops on permanent ones", () => {
    expect(classifyPushFailure(408)).toBe("retryable_failure");
    expect(classifyPushFailure(429)).toBe("retryable_failure");
    expect(classifyPushFailure(503)).toBe("retryable_failure");
    expect(classifyPushFailure(410)).toBe("permanent_failure");
    expect(classifyPushFailure(403)).toBe("permanent_failure");
  });

  it("records a retryable attempt and a later accepted attempt separately", () => {
    const started = recordPushDeliveryOutcome(
      { state: "pending", attempts: [] },
      1,
      "sending",
      "2026-12-07T10:00:00.000Z"
    );
    const rejected = recordPushDeliveryOutcome(
      started,
      1,
      "retryable_failure",
      "2026-12-07T10:00:01.000Z",
      503,
      "PushServiceError"
    );
    const retryStarted = recordPushDeliveryOutcome(
      rejected,
      2,
      "sending",
      "2026-12-07T10:15:00.000Z"
    );
    const accepted = recordPushDeliveryOutcome(
      retryStarted,
      2,
      "accepted_by_provider",
      "2026-12-07T10:15:01.000Z"
    );
    expect(accepted).toEqual({
      state: "accepted_by_provider",
      attempts: [
        {
          attempt: 1,
          outcome: "retryable_failure",
          attemptedAt: "2026-12-07T10:00:00.000Z",
          statusCode: 503,
          errorName: "PushServiceError",
        },
        {
          attempt: 2,
          outcome: "accepted_by_provider",
          attemptedAt: "2026-12-07T10:15:00.000Z",
        },
      ],
    });
    expect(isTerminalPushDelivery(accepted.state)).toBe(true);
  });

  it("treats a transport exception without a response as ambiguous, not an automatic retry", () => {
    expect(classifyPushFailure()).toBe("unknown_outcome");
    const ambiguous = recordPushDeliveryOutcome(
      {
        state: "sending",
        attempts: [
          {
            attempt: 1,
            outcome: "sending",
            attemptedAt: "2026-12-07T10:00:00.000Z",
          },
        ],
      },
      1,
      "unknown_outcome",
      "2026-12-07T10:00:02.000Z",
      undefined,
      "Error"
    );
    expect(ambiguous.state).toBe("unknown_outcome");
    expect(ambiguous.attempts).toHaveLength(1);
    expect(isTerminalPushDelivery(ambiguous.state)).toBe(true);
  });

  it("keeps accepted provider state terminal and sanitizes malformed stored evidence", () => {
    const evidence = readPushDeliveryEvidence({
      state: "accepted_by_provider",
      attempts: [
        {
          attempt: 1,
          outcome: "accepted_by_provider",
          attemptedAt: "2026-12-07T10:00:00.000Z",
          endpoint: "https://private.example/token",
        },
        { attempt: 0, outcome: "sending", attemptedAt: "bad" },
      ],
    });
    expect(evidence).toEqual({
      state: "accepted_by_provider",
      attempts: [
        {
          attempt: 1,
          outcome: "accepted_by_provider",
          attemptedAt: "2026-12-07T10:00:00.000Z",
        },
      ],
    });
    expect(isTerminalPushDelivery(evidence.state)).toBe(true);
  });
});
