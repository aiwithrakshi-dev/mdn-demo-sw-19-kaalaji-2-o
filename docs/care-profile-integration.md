<!-- Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
# Encrypted care profile review patch

This review patch is intentionally isolated under `/home/ubuntu/kaalaji-review/profile`. It does not modify the live checkout, database, schema, REST module, or Workspace.

## Replacement files

- `server/care.ts` keeps the existing onboarding and family-member route, adds `GET/PATCH /api/v1/care/seniors/:id/profile`, encrypts doctor contact and health notes with the existing AES-GCM helpers, and audits profile reads/updates through `activity` without sensitive text.
- `client/src/pages/CareSetup.tsx` adds doctor contact and family-written health notes to onboarding, validates `en|hi|kn`, validates real `HH:mm` values and ordered windows, and preserves the existing invite flow.
- `client/src/components/CareProfile.tsx` provides labelled, keyboard-friendly inputs with loading, retry, errors, read-only family sharing, and the existing `kaalaji-step-up` 428 event flow. It never calls `prompt()`.
- `server/care.profile.test.ts` covers validation and role policy.

The exact existing frontend attribution header is present in both replacement TSX files:

```ts
/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
```

## Workspace SeniorDetail integration

`Workspace.tsx` remains parent-owned. In the existing `SeniorDetailView` file, add the import:

```tsx
import CareProfile from "@/components/CareProfile";
```

Then render the component inside the existing senior detail layout, after the “Next controls” section (or another private-care section):

```tsx
<CareProfile
  seniorId={senior.id}
  userRole={state.user?.role ?? "family_member"}
/>
```

The component makes its own scoped request. The server remains authoritative, so this UI placement is not an authorization boundary. Do not mount it inside platform-admin or vendor views; the component also refuses those roles defensively.

## Access contract

- `platform_admin`, `admin`, and `vendor` receive no profile data and cannot update it.
- An assigned `coordinator`/`coord` (family coordinator or senior coordinator assignment) and `coordinator_lead`/`lead` can read the full decrypted profile and update it.
- `family_member` can only read when the senior’s current `consent.healthNotes` is true and can never update.
- `family_admin` can update the family profile after the DB-backed ten-minute session step-up. Reads remain subject to the parent’s current health-notes consent, matching the existing family-sharing model.
- Every successful profile GET creates an `activity` row with only `seniorId` and field names. PATCH creates an update audit row with changed field names; note/phone/address/doctor contents are never written to audit details.
- PATCH uses the existing `kj_session` cookie hash pattern and `sessions.stepUpUntil`; it returns 428 until the existing SensitiveAction dialog completes step-up. No large REST import or circular dependency is introduced.
- PATCH input is strict. Unknown keys are rejected. Empty values clear ciphertext columns. Language is strict `en|hi|kn`. Care windows accept only `00:00`–`23:59` and require end after start.
- Unexpected errors return a generic sanitized message and log server-side only; database/driver messages are not sent to clients.

## Apply later (not run for this review)

The guarded script defaults to a dry-run because this review must not change the live checkout:

```bash
/home/ubuntu/kaalaji-review/profile/apply-profile-care.sh
```

To apply deliberately to the project, use:

```bash
/home/ubuntu/kaalaji-review/profile/apply-profile-care.sh --apply
```

It copies only the replacement care route, onboarding page, new component, test, and this documentation. It does not run migrations or modify `drizzle`, `server/rest.ts`, `server/security.ts`, `client/src/lib/api.ts`, or `Workspace.tsx`.

## Isolated verification

The unit test is intended to run after overlaying the replacement into a temporary copy of the project, not against the live checkout:

```bash
pnpm exec vitest run server/care.profile.test.ts
pnpm exec tsc --noEmit
```

The review environment has not applied this patch to the live project, connected to a production DB, exercised a real session cookie, verified a real step-up exchange, or browser-tested the Workspace integration. Those remain integration checks for the parent-owned apply/review phase.
