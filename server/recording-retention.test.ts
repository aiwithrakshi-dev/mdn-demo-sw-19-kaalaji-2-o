/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */

import { describe, expect, it, vi } from "vitest";
import {
  assertRecordingOwnership,
  assertRecordingRetrievable,
  deleteExpiredPrivateRecording,
  RECORDING_RETENTION_MS,
  runRecordingRetention,
  type RecordingRetentionCandidate,
} from "./recording-retention";

const NOW = new Date("2026-12-04T00:00:00.000Z");

function candidate(
  overrides: Partial<RecordingRetentionCandidate> = {}
): RecordingRetentionCandidate {
  return {
    recordingId: "recording-1",
    ownerId: "senior-1",
    storageKey: "private/recordings/recording-1.webm",
    recordedAt: new Date(NOW.getTime() - RECORDING_RETENTION_MS - 1),
    ...overrides,
  };
}

describe("recording retention", () => {
  it("revokes private retrieval for an expired recording without touching bytes", async () => {
    const revokePrivateRetrieval = vi.fn().mockResolvedValue(undefined);

    const result = await deleteExpiredPrivateRecording(
      candidate(),
      { revokePrivateRetrieval },
      { now: NOW, expectedOwnerId: "senior-1" }
    );

    expect(result.status).toBe("expired");
    expect(revokePrivateRetrieval).toHaveBeenCalledOnce();
    expect(revokePrivateRetrieval).toHaveBeenCalledWith(
      expect.objectContaining({
        recordingId: "recording-1",
        ownerId: "senior-1",
        storageKey: "private/recordings/recording-1.webm",
      })
    );
  });

  it("does not revoke a recording before the 30-day boundary", async () => {
    const revokePrivateRetrieval = vi.fn().mockResolvedValue(undefined);
    const result = await deleteExpiredPrivateRecording(
      candidate({
        recordedAt: new Date(NOW.getTime() - RECORDING_RETENTION_MS + 1),
      }),
      { revokePrivateRetrieval },
      { now: NOW }
    );

    expect(result.status).toBe("not_expired");
    expect(revokePrivateRetrieval).not.toHaveBeenCalled();
  });

  it("fails closed when the caller does not own the recording", async () => {
    const revokePrivateRetrieval = vi.fn().mockResolvedValue(undefined);

    await expect(
      deleteExpiredPrivateRecording(
        candidate(),
        { revokePrivateRetrieval },
        { now: NOW, expectedOwnerId: "different-owner" }
      )
    ).rejects.toMatchObject({ code: "OWNERSHIP_MISMATCH" });
    expect(revokePrivateRetrieval).not.toHaveBeenCalled();

    expect(() =>
      assertRecordingOwnership(candidate(), "different-owner")
    ).toThrow("Recording ownership could not be verified");
  });

  it("is idempotent for already-revoked records and dependency races", async () => {
    const revokePrivateRetrieval = vi
      .fn()
      .mockResolvedValue({ alreadyRevoked: true });
    const alreadyRevoked = await deleteExpiredPrivateRecording(
      candidate({ retrievalRevokedAt: new Date(NOW.getTime() - 1_000) }),
      { revokePrivateRetrieval },
      { now: NOW }
    );
    expect(alreadyRevoked.status).toBe("already_revoked");
    expect(revokePrivateRetrieval).not.toHaveBeenCalled();

    const raced = await deleteExpiredPrivateRecording(
      candidate({ recordingId: "recording-2" }),
      { revokePrivateRetrieval },
      { now: NOW }
    );
    expect(raced.status).toBe("already_revoked");
    expect(revokePrivateRetrieval).toHaveBeenCalledOnce();
  });

  it("blocks private retrieval after expiry or revocation", () => {
    expect(() => assertRecordingRetrievable(candidate(), NOW)).toThrow(
      "Recording retrieval has expired"
    );
    expect(() =>
      assertRecordingRetrievable(
        candidate({
          recordedAt: new Date(NOW.getTime() - 1_000),
          retrievalRevokedAt: new Date(NOW.getTime() - 500),
        }),
        NOW
      )
    ).toThrow();
  });

  it("runs one finite pass and propagates index or revocation errors", async () => {
    const revokePrivateRetrieval = vi.fn().mockResolvedValue(undefined);
    const listCandidates = vi.fn().mockResolvedValue([
      candidate(),
      candidate({
        recordingId: "recording-2",
        recordedAt: new Date(NOW.getTime() - RECORDING_RETENTION_MS + 1),
      }),
    ]);
    const pass = await runRecordingRetention(
      { listCandidates, revokePrivateRetrieval },
      { now: NOW }
    );
    expect(pass).toMatchObject({ scanned: 2, expired: 1, notExpired: 1 });
    expect(listCandidates).toHaveBeenCalledWith({
      recordedBefore: new Date(NOW.getTime() - RECORDING_RETENTION_MS),
    });

    const listError = new Error("index unavailable");
    await expect(
      runRecordingRetention(
        {
          listCandidates: vi.fn().mockRejectedValue(listError),
          revokePrivateRetrieval,
        },
        { now: NOW }
      )
    ).rejects.toBe(listError);

    const revokeError = new Error("index update unavailable");
    await expect(
      deleteExpiredPrivateRecording(candidate(), {
        revokePrivateRetrieval: vi.fn().mockRejectedValue(revokeError),
      })
    ).rejects.toBe(revokeError);
  });

  it("rejects malformed non-private keys before invoking dependencies", async () => {
    const revokePrivateRetrieval = vi.fn().mockResolvedValue(undefined);
    await expect(
      deleteExpiredPrivateRecording(
        candidate({ storageKey: "public/recordings/recording-1.webm" }),
        { revokePrivateRetrieval },
        { now: NOW }
      )
    ).rejects.toMatchObject({ code: "INVALID_STORAGE_KEY" });
    expect(revokePrivateRetrieval).not.toHaveBeenCalled();
  });
});
