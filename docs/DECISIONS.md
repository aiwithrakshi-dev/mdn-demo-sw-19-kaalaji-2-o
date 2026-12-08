<!-- Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->

# Decisions

The user's prescribed design supersedes third-party skill recommendations where they conflict (e.g. real photos, alternate palettes, random layout dealers). Requested skills were cloned to /home/ubuntu/design-skills; the personal Skills UI is not available for bulk import here. They are read as local guidance, not claimed as personally installed.

The managed starter uses MySQL, React 19 and Tailwind 4. The MySQL dialect is retained; no external database or queue. Custom email/password sessions use kj_session; HTTPS Preview needs SameSite=None; Secure rather than Lax because it is embedded across origins. Local HTTP handling remains separate.

Verified on 4 December 2026: emergency assistance 112, from https://112.gov.in/; Tele MANAS 14416, from https://telemanas.mohfw.gov.in/telemanas-services. Kaalaji never acts as an emergency responder or medical adviser.

A generated, fictional miniature two-homes illustration serves as the lightweight marketing poster. No real elderly people or invented testimonials. Live external delivery is disabled and clearly labelled simulated.

The requested two-homes motif is also implemented in React Three Fiber as simple original geometry. `--roof` is a semantic terracotta material token for the verandah roof, separate from alert colours; `--window` is the lit-window accent. A WebP captured from the real scene provides a no-WebGL, reduced-motion, Save-Data and ≤4 GB memory fallback. The larger Three runtime bundle is lazy, but the exact 200 KB budget remains unverified until the production bundle check. No continuous render loop is used.

The Vite starter's browser debug/replay collector was removed to avoid recording clinical replies. Platform site analytics was disabled; the platform badge setting remains a separate platform feature, and no assertion is made that all platform/CDN telemetry is disabled.

The earlier five-failed-login lockout wins over the final checklist's “sixth wrong password” wording because Section 1 says non-negotiable constraints win and Section 10 explicitly gives five. The account is locked on the fifth failed attempt and therefore also refuses the sixth during that fifteen-minute window. Do not weaken it to six silently.

The 4 December HTTP run recorded 67 passing checks. Sampled emergency responses included committed notifications in 3.481s (English), 3.337s (Hindi) and 3.651s (Kannada). A separate 18-check care flow covers real fictional need/booking/vendor completion and sequential invite/reset replay. Neither is a claim about every phrase, device delivery or a server restart.

The marketing scene now uses the React Three Fiber root API with an explicit primitive catalogue instead of Canvas's full THREE namespace registration. This keeps the same original geometry, demand rendering, DPR clamp and fallback while allowing tree shaking. The production lazy module measures 189.53 KB gzip, below the requested 200 KB; initial JS is 185.23 KB gzip. Full Core Web Vitals/Lighthouse budgets still need measurement. Contact-shadow removal preceded this change; the scene currently uses ordinary directional shadows, not a separate drei contact-shadow pass.

Browser push setup explicitly registers the public-only service worker if it is missing, rather than waiting indefinitely for a production-only registration in development. Readiness has a seven-second timeout and key/save requests have eight-second timeouts. Permission is requested only after the person's explicit enable action. Provider acceptance is labelled as such; actual device display is not claimed.

### 4 December 2026 — approved ending and queue integration

The user explicitly selected “Far away. Never out of touch.” for the dark film outro. Preserve the exact specified credit and spoken WhatsApp close. The film remains gated on the Section 15–16 acceptance audits.

The finite real-MySQL queue test found that duplicate-key errors arrive inside Drizzle's `cause`, not at the top level. Queue deduplication now inspects the bounded cause chain; dedicated regression tests cover direct, wrapped and unrelated errors. The test also now uses MySQL timestamp-second precision and reads the actual second retry time instead of assuming a constant backoff. The completed finite run proved enqueue deduplication, concurrent locked claims, stale-lock recovery, terminal retry failure and acknowledged escalation cancellation, then removed only its uniquely identified temporary rows. It did not send a device push or reset demo data.

### 4 December 2026 — focused security and public contact refinement

The focused integration audit records 32 passed / 0 failed. Concurrent call finish effects use deterministic primary keys and no-op upserts; row locking alone had not prevented duplicated check-ins in the earlier real run. The same audit proves reset/invite atomic single-use behavior and profile permission/step-up/save paths. The 55-test unit run includes three AES-GCM tests; one optional database test is skipped.

The previous all-empty encryption check was insufficient evidence. A finite onboarding integration created one explicitly fictional audit parent (ID in ENCRYPTED_FIELDS_RESULTS.json) with every consent false. It read five non-empty encrypted fields from MySQL and verified authenticated decryption in memory, reporting booleans only. The fixture is retained and cannot receive calls. This does not claim transcript or recording encryption.

For UI-M01, the 56 px raised public WhatsApp control moves to a dedicated sticky header row. The reserved row is intentional: a bottom-right viewport overlay cannot satisfy the stricter instruction never to cover content on a narrow phone. The shared header adds it to public informational routes, never to care workspaces or the phone simulator. Visual/geometry rechecks are required before closing the finding.

### 4 December 2026 — current member privacy and consent provenance

Member-sharing policy is a restriction layered over the parent's global consent: a member grant never overrides a global withdrawal. Family administrators are members for privacy purposes too. Known-ID medicine edits and dose writes are refused when the acting family administrator cannot currently view medicines; coordinators retain their scoped care role. Adding medicines before sharing consent therefore requires the coordinator until the parent permits that member. Clearing a pause returns `null`, not the previous timestamp.

Consent setup uses the specification's permitted coordinator-visit path, with a required 10–100 character reason, independent yes/no decisions in English, Hindi or Kannada, durable session evidence, and append-only consent events. It never places an outbound call. A new parent's initial call/recording permission must be recorded by text/keypad before microphone capture is enabled; this is not claimed as a fully voice-only first-call flow. Once recording permission exists, real server transcription may supply voice sharing choices. The server issues a five-minute HMAC proof bound to the coordinator, session, prompt, language and exact transcript; browser-created voice flags are not accepted as provenance.

Recorded service calls require both call and recording permission. An ordinary active-call reply stops after withdrawal or pause. A red flag received at that boundary still receives immediate safety handling, but its new raw reply is not appended to the transcript after permission has closed. This safety exception must not be mistaken for permission to continue the ordinary script.

### 7 December 2026 — finalization, opaque alert references, and booking transitions

An active check-in must not be finalized from a partial transcript: the API now rejects finish until the stored script step reaches the immutable per-call script length, and the phone control reflects that state. Finish rechecks the current family coordinator under transaction locks before either returning an existing check-in or deriving new rows. This closes the reviewed early-finish/red-flag race for the tested transaction order; it does not prove every reassignment interleaving or all Section 16 flows.

Family-visible alert and notification identifiers use stable, type-separated opaque hashes. They are not bearer tokens: acknowledge/resolve still perform current-family authorization and resolve references server-side. This preserves accessible urgent acknowledgement while avoiding descriptive IDs such as critical-dose categories in restricted JSON. The bounded HTTP regression verifies actual serialized identifiers and a family-admin acknowledgement.

Provider booking state changes are enforced by actor, ownership and prior state at the transactional boundary; vendor completion requires a provider-entered nonempty note. Family API mutations are denied. The new 37/0 safety receipt demonstrates this slice, not complete reminder, reschedule, cancellation, coordinator completion or UI acceptance.

### 7 December 2026 — durable per-subscription push evidence (AER-04)

The existing managed-MySQL `jobs` table stores stable per-subscription push work, created transactionally with in-app notifications; no external queue or schema migration is needed. Successful provider acceptance is persisted independently per subscription and is never called device delivery. Explicit 408/425/429/5xx responses are retryable under the bounded three-attempt policy; permanent rejection, a missing subscription, or an acknowledged alert terminates pending work. Owned stale subscriptions are removed on 404/410.

An exception without a provider status or a recovered in-flight `sending` state is recorded as `unknown_outcome`, terminal for automated retry, to avoid blind duplicate sends after an ambiguous acceptance. This favors honest, durable failure evidence over claiming exactly-once external delivery. The SQL-only `PUSH_DELIVERY_MYSQL_RESULTS.json` receipt is **16/0**, with cleanup complete and an injected sender; it does not prove HTTP, a real provider/device, a process restart, wall-clock delivery, or Sections 15/16 acceptance.

### 7 December 2026 — readiness and bounded schedule recovery

A DB-backed application must not advertise readiness when configuration/bootstrap is missing. Production now fails before worker/listener startup; nonproduction may expose liveness while explicitly not-ready and worker-free. Readiness is a read-only DB probe, not a guarantee of every feature or provider identity.

Missed-minute recovery is limited to an intended occurrence at most 15 minutes old, including an IST midnight crossing, with stable IDs and current eligibility at dispatch. Older/future reminders are not silently dispatched, and a changed or deleted medicine schedule cancels stale work. This is a bounded coordinator-friendly recovery policy, not a medicine change or permission to call outside the parent's window/pause/consent. Prescription start/end and doctor/confirmation provenance still need their own model and evidence.

### 7 December 2026 — lead permissions and discoverable family pages

The Section 3.2 permission table takes precedence over the legacy placement of assignment controls under platform admin. Assignment mutation and vendor verification are lead-only on the server and reachable in the lead console; platform admin retains nonclinical plans/scripts/system/watermark functions. Family secondary destinations use a focus-managed account sheet while retaining the specified five-item phone care bar. About has an explicit destination; unknown family paths must not silently render Today. None of these source corrections constitutes Sections 15/16 acceptance without the required execution/UI evidence.
