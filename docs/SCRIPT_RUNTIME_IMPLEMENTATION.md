/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
# Approved script runtime implementation

## Scope and status

This change adds a database-backed, fail-closed loader for approved multilingual spoken call scripts. It is intentionally limited to:

- `server/approved-call-script.ts`
- `server/approved-call-script.test.ts`
- this document

`server/rest.ts`, `server/admin.ts`, `server/admin-schema.ts`, call jobs, UI, migrations, and publishing were not changed. The loader is therefore **implemented and unit-tested, but not fully runtime-integrated or accepted as the live call path yet**.

The existing `shared/callEngine.ts` remains the source of the deterministic fallback and the medical-question, red-flag, self-harm, and emergency refusal boundaries. The new loader does not call an LLM and does not provide medical advice, diagnosis, prescribing, dose changes, or treatment changes.

## Loader contract

`loadApprovedCallScript(language, seniorName, medicineNames, memberNames, options?)` returns a `CallScript`-compatible object with `steps` at the top level plus provenance:

```ts
{
  language,
  seniorName,
  familyNames,
  medicineNames,
  steps,                 // existing ScriptStep[] shape
  source: "approved" | "fallback",
  version: number | null,
  fallbackUsed: boolean,
  metadata: {
    source,
    status: "approved" | "fallback",
    language,
    version,
    id,
    approvedAt,
    fallbackUsed,
    fallbackReason,
    report: "approved_version_selected" | "fallback_used"
  }
}
```

The approved database query is restricted to the requested language and `status = "approved"`. With no explicit version, the highest approved integer version is selected. An exact `options.version` can be used for an intentional rollback; it must itself be approved. The row is never rewritten or mutated.

The only fallback condition is that no approved version exists for the requested language. The returned `metadata.fallbackUsed`, `metadata.fallbackReason`, `metadata.report`, and top-level `fallbackUsed` make that condition explicit for logs and monitoring. If an approved row exists but its JSON is malformed, contains an unknown placeholder, violates the script-step schema, or contains dangerous medical/change instructions, loading fails closed with `ApprovedScriptValidationError`; it does **not** silently fall back to a different script. If an exact requested version is absent, loading fails with `ApprovedScriptSelectionError` rather than selecting another version.

## Supported placeholders

Approved prompt and keypad-choice strings may use only these tokens:

- `{{seniorName}}` or `{{name}}`
- `{{medicineName}}` or `{{medicineNames}}`
- `{{memberName}}`, `{{memberNames}}`, `{{familyName}}`, `{{familyNames}}`, or `{{family}}`

For a `medicine-N` step, `{{medicineName}}` resolves to the corresponding supplied medicine. `{{medicineNames}}` resolves to the localized list. Family/member aliases resolve to the supplied member list with a language-appropriate final conjunction. Empty lists receive a safe localized generic such as “your medicine” or “your family”; unresolved template tokens are never spoken.

The validator requires a non-empty `steps` array, unique step keys, a non-empty prompt, exactly keypad keys `0`, `1`, `2`, and `3`, string values, and the same `ScriptStep` shape checked by `shared/callEngine.ts`. Empty choice strings remain valid because the existing deterministic engine uses them for non-keypad steps.

Every approved template must preserve the call-engine keys `greeting`, `mood`, `sleep`, `food`, `problems`, `needs`, `familymessage`, and `warmclose`. Medicine steps must be contiguous from `medicine-0`; an approved medicine template must use `{{medicineName}}`. At runtime that approved template is expanded once for every current medicine, so `medicine-0`, `medicine-1`, and so on cannot retain example or seed names. A zero-medicine approved seed is valid only for a senior with no current medicines. If current medicines exist but the approved row has no medicine template, the loader fails closed instead of speaking stale seed text. Scripts missing any mandatory non-medicine key also fail closed.

The validator rejects prompt-injection instructions, diagnosis/prescription/treatment language, and instructions to change, stop, start, skip, increase, decrease, double, or otherwise alter medicines or doses. It also validates the rendered result after database names and placeholders are interpolated. “As prescribed” observation questions remain allowed. Medical and emergency responses are still supplied by the fixed `callEngine` functions, not by arbitrary stored script text.

## Required `rest.ts` integration

The protected `scriptForSenior` function currently calls `getCallScript` directly. The exact adapter to apply in the main integration is:

```ts
import { loadApprovedCallScript } from "./approved-call-script";

async function scriptForSenior(
  senior: typeof seniors.$inferSelect,
  language?: string
) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const med = await db
    .select()
    .from(medicines)
    .where(eq(medicines.seniorId, senior.id));
  const members = await db
    .select()
    .from(users)
    .where(eq(users.familyId, senior.familyId));

  const loaded = await loadApprovedCallScript(
    language ?? senior.language,
    senior.name,
    med.map(m => m.name),
    members.map(m => m.name ?? "Family")
  );

  return {
    steps: loaded.steps,
    med,
    scriptSource: loaded.metadata.source,
    scriptVersion: loaded.metadata.version,
    scriptMetadata: loaded.metadata,
  };
}
```

This preserves the current consumers: simulator start, simulator reply, call finish, `toCallSnapshot`, `fromCallSnapshot`, `extractCheckin`, and all response mapping continue to receive `engine.steps` and `engine.med`. The `scriptMetadata` fields are additive and can be logged or returned to an internal audit surface.

The current call snapshot deliberately persists only `{steps, med}`. That is sufficient to keep spoken content immutable for an active call, but it does not persist the approved version number. If audit-grade provenance is required after a restart, add a nullable `scriptVersion`/`scriptSource` snapshot field and populate it at call creation in a separate approved migration; do not re-read a mutable live script for an active call.

Because this adapter is not applied in the protected `rest.ts` by this task, the running application still uses its prior `getCallScript`/legacy fallback behavior. Do not claim the production simulator or telephony runtime has switched to approved-version loading until this adapter is merged and exercised through start, reply, finish, and restart/snapshot tests.

## Admin approval and rollback recommendations

The current admin write route accepts broad JSON and the approval route changes status to `approved`. Before allowing a newly edited version to become active, wire `validateApprovedCallScript(body.scriptJSON, body.language)` into the draft/approval path. Keep the existing immutable version row model: create a new version for every change; never edit an already approved row in place. Approval should remain an explicit platform-admin action with the existing `status`, `approvedBy`, and `approvedAt` acknowledgement fields.

The existing bootstrap seed calls the deterministic engine with no medicines. That row must not be treated as a current-medicine template: either seed a new approved row containing a `medicine-0` prompt with `{{medicineName}}`, or accept the loader's deliberate fail-closed response for seniors who have medicines until an administrator approves such a template. Do not solve this by copying the seed's example medicine/name into a live call.

For rollback, do not downgrade or rewrite a row. Pass the known-good exact version through an explicit server-controlled option:

```ts
const loaded = await loadApprovedCallScript(
  language,
  senior.name,
  medicineNames,
  memberNames,
  { version: knownGoodVersion }
);
```

The loader will reject a draft, missing version, wrong-language version, or unsafe approved payload. After rollback, verify that the returned metadata reports `source: "approved"`, the requested version number, and `report: "approved_version_selected"`.

## Verification performed

The new test file covers:

- actual `ScriptStep` schema compatibility and rendered senior/medicine/member placeholders;
- English, Hindi, and Kannada placeholder rendering;
- unknown placeholder rejection;
- dangerous medical/change text rejection in prompts and choices;
- draft exclusion and latest-approved selection;
- exact approved rollback selection;
- fail-closed behavior for an invalid approved version;
- fallback only when no approved version exists, with explicit fallback metadata;
- failure when an exact requested version is unavailable.

Commands completed successfully:

```text
pnpm vitest run server/approved-call-script.test.ts
9 tests passed

pnpm check
TypeScript compilation passed
```

These are loader-level checks only. Full runtime acceptance remains pending the `rest.ts` adapter, call snapshot provenance decision, admin approval-path validation, and end-to-end start/reply/finish/restart verification.
