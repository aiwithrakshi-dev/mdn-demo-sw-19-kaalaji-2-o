<!-- Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
# Care setup handoff

This slice is intentionally isolated so the parent integration can register it without changing the existing REST middleware or journal. The new server module is [`server/care.ts`](../server/care.ts), and it exports `registerCareRoutes(app)`. Register it after the existing REST middleware has attached `req.authUser`.

## Server routes

- `POST /api/v1/seniors` accepts `familyId`, `name`, `age`, `area`, `language`, `callwindow: { start, end }`, `phone`, `address`, and `emergcontacts`. It accepts only `family_admin`, `coordinator`, `coordinator_lead`, or `lead` users and checks the requested family against actual family assignments. Phone and address use the existing `encryptSensitive` helper. Emergency contacts are encrypted into `senior_care_profiles.emergencyCiphertext`; they are not added to the existing `seniors` table. A new senior is returned with every consent flag false and `requiresConsentRecord: true`.
- `GET /api/v1/care/members?familyId=...` returns only `{ name, email, relationship: "unknown", role }` for users in a family the authenticated user can actually see. Vendor and admin/platform-admin roles are denied. No phone, address, invite token, or care-profile fields are returned.
- The existing `POST /api/v1/auth/invite` remains the invite writer. `FamilyPeople` calls it with `{ email, role: "family_member" }` and labels the returned `demoLink` explicitly as **Demo invite link**.

Consent is deliberately not accepted by the create route. The current consent/audit REST endpoint remains the place where a coordinator records consent and its reason/evidence.

## Database addition

`drizzle/care-schema.ts` defines `senior_care_profiles` with `familyId`, `seniorId`, `emergencyCiphertext`, and `doctorCiphertext`. `drizzle/0004_care.sql` creates the table additively. The migration file does not update the Drizzle journal; the parent integration owns that journal change.

## Client components

`client/src/pages/CareSetup.tsx` exports:

- `ParentSetup({ familyId, onSaved })`: typed fields, client-side basic validation, server error display, and a success message that reminds the operator consent is still off.
- `FamilyPeople({ userRole, familyId })`: scoped member loading, minimal private rendering, and invite creation through the current auth endpoint.

`client/src/components/PrescriptionReview.tsx` exports a default `PrescriptionReview({ onConfirmed })`. It runs Tesseract in the browser for `eng+kan+hin`, shows progress, supports retry, exposes a readable line editor after success or failure, and calls `onConfirmed(lines)` only when the operator explicitly confirms. It never saves a medicine or autosaves OCR output.

## Runtime limitation

Tesseract's language data is fetched at runtime in the browser on first use. Offline model availability and download speed have not been validated in this checkout; the UI states this and provides retry/manual editing. PDF OCR is intentionally not attempted by this component because the browser path currently accepts image files only.
