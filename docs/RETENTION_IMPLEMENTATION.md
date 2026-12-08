<!-- Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->

# Recording retention implementation

## Status and exact platform boundary

This change implements a finite, fail-closed **private retrieval-expiry** workflow for recordings older than 30 days. It does **not** claim that managed object bytes are physically deleted.

The local WebDev storage contract is explicit. The cited files are available at
`/home/ubuntu/skills/webdev/references/storage.md` and
`/home/ubuntu/skills/webdev/references/service-api.md`:

- `storage.md`, lines 5–12: runtime storage provides presigned `PUT` and signed `GET` endpoints.
- `storage.md`, lines 16–18: the runtime API has no listing or deletion operation; operator list/presign/delete are a separate config-plane surface requiring an owner-issued key with storage scopes.
- `storage.md`, lines 33–36: served keys are treated as immutable and physical retirement is performed through Dashboard → File Storage or the operator delete API.
- `storage.md`, lines 40–43 and 68–73: `private/<key>` must be served only after backend authorization with a short-lived signed URL, and a soft-delete may hide an application record but must not be presented as runtime physical removal.
- `service-api.md`, lines 32–44: runtime calls use `MANUS_API_URL` and `MANUS_API_KEY`; the service contract does not grant the separate operator surface.

Accordingly, there is no supported, safe runtime call that this project can use to delete a private object. No guessed `DELETE` endpoint, S3 credential, operator key, or destructive request was added.

## Files and callable API

`server/recording-retention.ts` contains no database or storage side effects by itself. The main agent can register it with application-owned dependencies:

- `deleteExpiredPrivateRecording(recording, dependencies, options)` is the one-record finite action. It validates the exact `private/` key namespace, checks optional owner scope, evaluates the 30-day boundary, and invokes only `revokePrivateRetrieval` for an expired record.
- `runRecordingRetention(dependencies, options)` is one finite pass. It asks the application index for candidates at or before the computed cutoff and processes them sequentially. It does not schedule itself, loop forever, read object bytes, or swallow errors.
- `assertRecordingRetrievable(recording, now)` is the required read-path guard. It throws after expiry or once retrieval has been revoked; call it before `storageGetSignedUrl(key, 300)` and return `Cache-Control: no-store` from the authenticated backend route.
- `assertRecordingOwnership(recording, ownerId)` is available for an authenticated per-owner read path.
- `recordingRetentionPolicy.physicalDeletionSupportedByRuntime` is deliberately `false` so an integration cannot mistake this implementation for physical deletion.

The dependency contract is intentionally narrow:

```ts
export type RecordingRetentionDependencies = {
  listCandidates(input: {
    recordedBefore: Date;
  }): Promise<ReadonlyArray<RecordingRetentionCandidate>>;
  revokePrivateRetrieval(
    input: PrivateRetrievalRevocation
  ): Promise<{ alreadyRevoked?: boolean } | void>;
};
```

The application implementation of `revokePrivateRetrieval` must be an atomic, idempotent update of its own recording index (for example, transition a nullable `retrievalRevokedAt` only when it is still null). A second pass or concurrent worker must produce `already_revoked` rather than reissuing a side effect. The callback must not fetch, stream, overwrite, or delete object bytes.

## Required main-agent integration

The current project schema has no recording table, recording storage-key column, or recording-retention index. The current simulator voice route is transient and does not persist raw audio. The main agent must therefore add the application-owned recording index in its permitted schema/voice/jobs work before wiring this module. At minimum, the index needs:

- an opaque recording ID;
- the owning senior/member ID and the authorization scope used by the download route;
- the exact immutable `private/...` object key;
- `recordedAt` (the retention clock starts here);
- nullable `retrievalRevokedAt` (or an equivalent application tombstone).

Registration should remain application-native, as required by
`/home/ubuntu/skills/webdev/guides/web.md` and
`/home/ubuntu/skills/automation-and-scheduling/SKILL.md`: invoke
`runRecordingRetention` from the existing finite worker/scheduled-work mechanism,
using a query restricted to `recordedAt <= now - 30 days`. Do not create a second
scheduler in this file. The caller must retain the returned counts and surface
dependency errors to the existing retry/alert path without logging keys,
transcripts, health data, or signed URLs.

For every authenticated private recording download:

1. Load the recording index row through the existing tenant/owner authorization boundary.
2. Call `assertRecordingOwnership` and `assertRecordingRetrievable`.
3. Call the existing `storageGetSignedUrl(record.storageKey, 300)` only after both checks pass.
4. Return the signed URL only to the authorized response, with `Cache-Control: no-store`; never put a `private/...` stable path in HTML or an unauthenticated JSON response.

Physical byte deletion, if required for final acceptance, must be separately enabled and verified through the documented operator/config-plane delete capability (Dashboard → File Storage or an owner-issued operator key with storage scopes). That action is outside this runtime module and must not be wired with `MANUS_API_KEY`.

## Tests and proof boundary

`server/recording-retention.test.ts` uses Vitest mocks only. It covers:

- expired recordings invoke retrieval revocation;
- not-yet-expired recordings do not invoke it;
- ownership mismatch fails closed;
- already-revoked records and dependency races are idempotent;
- expired/revoked records are blocked at retrieval;
- finite-pass counts and propagation of index/revocation errors;
- malformed public/traversal/non-private keys are rejected before a dependency call.

Run the isolated proof with:

```bash
pnpm vitest run server/recording-retention.test.ts
```

No real SQL, managed storage, signed URL, Dashboard delete, or production/private recording was used by these tests. Passing them proves only the pure workflow and dependency boundary. It does not prove that the application index is wired, that a production scheduler invokes the pass, or that managed object bytes were physically erased.
