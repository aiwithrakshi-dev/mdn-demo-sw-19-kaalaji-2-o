<!-- Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
# Screen inventory

This inventory is derived from `client/src/App.tsx`, `client/src/pages/Workspace.tsx`, `Auth.tsx`, `Phone.tsx`, `AdminPanel.tsx`, `CareSetup.tsx`, and the configured routes in `scripts/ui-audit.py`. It records what the current application exposes, not a claim that every item has passed the required Section 15 audit.

## Coverage legend

- **Roles:** `public`, `family admin`, `family member`, `coordinator`, `coordinator lead`, `vendor`, `platform admin`.
- **States to exercise for every applicable item:** loading/skeleton, populated, empty, error/retry, long content, and permission-limited/403. Current source contains shared loading, empty, error, and forbidden components, but the capture job does not yet prove every state for every item.
- **Languages:** the deterministic call engine and phone simulator support English (`en`), Hindi (`hi`), and Kannada (`kn`). The application UI captures are primarily English; a complete UI-language matrix is not evidenced. Do not infer full page localization from the call-script language selector.
- **Audit status:** the original 546 captures (39 routes × seven widths × two themes) are complete. Twenty-eight targeted recaptures, including direct senior profiles, produce 560 merged route/theme/viewport records with zero current automated flags in that subset. All states/languages and manual review remain incomplete. Fifteen browser-flow checks cover three-language keypad calls at 390/1440 and medicine password/save/reload, not an exhaustive crawler.

## Public and authentication routes

| ID | Route / surface | Roles | Main controls and overlays | Required states |
|---|---|---|---|---|
| S-01 | `/` landing | public | hero CTA, sample-call dialog, product-film/transcript dialog, film anchor, contact/WhatsApp, safety notice, footer credit | loading media, populated, media unavailable, reduced motion, long content |
| S-02 | `/how-calls-work` | public | sample audio/player, transcript and recording explanation, safety/contact links | audio loading/error, populated, keyboard playback |
| S-03 | `/safety` | public | emergency disclaimer, 112 guidance, contact/footer | populated, narrow viewport, language limitation |
| S-04 | `/privacy` | public | privacy explanation and links | populated, long text, narrow viewport |
| S-05 | `/terms` | public | terms text and links | populated, long text, narrow viewport |
| S-06 | `/guides` | public | chapter/guide cards and film links | no clips, populated, unavailable media |
| S-07 | `/login` | public | email/password, show-password control, forgot link, seven demo-account chips, signup link | empty, invalid credentials, locked account, loading, error |
| S-08 | `/signup` | public | name/email/password form, login link | validation, duplicate email, loading, error, success |
| S-09 | `/forgot-password` | public | email form, demo reset link in demo mode | unknown email, success, error, loading |
| S-10 | `/reset-password/:token` and `/invite/:token` | public/token holder | password/name forms, success/error feedback | valid, expired/used token, invalid input, loading |
| S-11 | `/phone/:seniorSlug` | public fictional simulator | language select, answer, approved prompt playback, voice input fallback, typed reply, keypad choices, finish, transcript, red-flag panel | loading, unavailable/404, ringing, active call, finished, red flag, speech unsupported, save error |

## Family workspace routes

The family shell has Today, Alerts, Medicines, Needs, and Reports bottom navigation; the top bar includes parent selection when more than one parent is present, notifications, account/menu controls, safety notice, and credit.

| ID | Route / surface | Roles | Main controls and overlays | Required states |
|---|---|---|---|---|
| S-12 | `/app` Today | family admin/member | parent selector, message, ask-for-help, medicine link, alert link, timeline, booking link | loading, no parent, populated, open alerts, no bookings, long timeline, permission-redacted |
| S-13 | `/app/alerts` | family admin/member | alert cards, safety notice, acknowledge, resolution-note dialog | loading, no alerts, urgent/high/watch, acknowledgement pending/error, permission-redacted |
| S-14 | `/app/checkins` and any detail route | family admin/member | check-in history, transcript/mood/answers/recording affordances | loading, empty, populated, long history, recording not allowed |
| S-15 | `/app/medicines` | family admin/member; edit for family admin | medicine cards, seven-day DoseGrid, add/edit medicine dialogs, prescription review | loading, no medicines, populated, taken/missed/unsure, OCR unavailable, validation/error, permission-limited |
| S-16 | `/app/needs` | family admin/member | need form, provider list, booking form/dialog, direct-pay copy | loading, no needs/vendors, requested/accepted/completed/declined, invalid form, permission-limited |
| S-17 | `/app/reports` and report detail | family admin/member | weekly report cards, PDF/export affordance | loading, no report, populated, redacted content, PDF error |
| S-18 | `/app/messages` | family admin/member | message composer, parent/family message history | loading, empty, populated, send error, privacy-filtered |
| S-19 | `/app/family` | family admin/member | members, invites, privacy choices, parent selector | loading, no members, populated, invite validation/error, read-only member view |
| S-20 | `/app/settings` | family admin/member | time zone, language, notification/push settings, theme/account controls | loading, save success/error, unsupported push/device, permission-limited |
| S-21 | `/app/about` | family admin/member | product/about, safety, credit/contact/version | populated, narrow viewport, credit/contact verification |

## Coordinator workspace routes

The coordinator shell uses a collapsible sidebar for queues, families, calls, vendors, bookings, reports, activity, design system, about, and settings.

| ID | Route / surface | Roles | Main controls and overlays | Required states |
|---|---|---|---|---|
| S-22 | `/console` queues | coordinator/lead | urgent/high/watch queues, missed calls, needs, booking responses, notification navigation | loading, empty, populated, urgent chain, error, caseload-limited |
| S-23 | `/console/families` and family detail | coordinator/lead | family list, family selection, parent setup, member/invite, senior detail entry | loading, empty, long names, error, assigned-family limitation |
| S-24 | `/console/seniors/:id` direct route | coordinator/lead | encrypted profile editor, consent/privacy, call history, medicines, alerts, notes/tasks, Call now | direct route and profile visibility recaptured at seven widths/two themes; other state/manual checks remain open |
| S-25 | `/console/calls` | coordinator/lead | recent/live calls, simulator/Call now route, call status | loading, empty, populated, error, active/failed call |
| S-26 | `/console/vendors` and vendor detail | coordinator/lead | vendor list, verified/unverified status, service areas and prices | loading, empty, populated, long data, error |
| S-27 | `/console/bookings` | coordinator/lead | booking lifecycle, vendor response, slot/status updates | loading, empty, requested/accepted/declined/completed, validation/error |
| S-28 | `/console/reports` | coordinator/lead | report list and operational summaries | loading, empty, populated, error, scope-limited |
| S-29 | `/console/activity` | coordinator/lead | activity/audit entries | loading, empty, long content, privacy-redacted |
| S-30 | `/console/design-system` | coordinator/lead/admin as routed | token/component showcase, state examples | loading, populated, contrast/focus/reduced-motion states |
| S-31 | `/console/about` and `/console/settings` | coordinator/lead | about, account, settings, safety, credit | loading, save/error, permission-limited |

## Vendor and admin routes

| ID | Route / surface | Roles | Main controls and overlays | Required states |
|---|---|---|---|---|
| S-32 | `/vendor` requests | vendor | request list, accept/decline | loading, empty, populated, error, own-booking scope |
| S-33 | `/vendor/bookings` | vendor | accepted/upcoming/completed bookings, completion note | loading, empty, populated, missing-note validation, error |
| S-34 | `/vendor/profile` | vendor | vendor profile/service metadata | loading, populated, error, own-profile scope |
| S-35 | `/admin` overview | platform admin | family/coordinator/vendor/queue aggregates | loading, empty queue, populated, error, nonclinical boundary |
| S-36 | `/admin/plans` | platform admin | create/edit/delete plan forms; no billing | loading, empty, validation, save/delete error, populated |
| S-37 | `/admin/scripts` | platform admin | create/edit/approve English/Hindi/Kannada script JSON | loading, empty, invalid JSON, draft/approved, save/error |
| S-38 | `/admin/coordinators` | platform admin | assignment checkboxes and save | loading, empty, populated, save/error |
| S-39 | `/admin/watermark` | platform admin | credit/contact preview and persisted metadata | loading, populated, read-only boundary |
| S-40 | `/admin/system` | platform admin | queue status, integration mode, video metadata | loading, empty queue, simulated integrations, error |

## Dialogs, sheets, toasts, and cross-cutting states

| ID | Surface | Owner / trigger | Coverage |
|---|---|---|---|
| D-01 | Sample call dialog | landing CTA | source exists; audio loading/error and keyboard review remain to be audited |
| D-02 | Film/transcript dialog | landing CTA | source exists; final film media is not available |
| D-03 | Sensitive-action password dialog | sensitive medicine/privacy/export actions | source exists; all role/action paths are not fully browser-tested |
| D-04 | Alert resolution dialog | family/coordinator Alerts | source exists; requires non-empty resolution note |
| D-05 | Add medicine dialog | Medicines | source exists; OCR/review and edit flows are not fully browser-verified |
| D-06 | Edit medicine dialog | Medicines | browser password step-up, nested dialog, unchanged save/reload passed; all edit/error states and changed-value restart proof remain open |
| D-07 | Need-to-book dialog | Needs | source exists; full vendor lifecycle is only partially audited |
| D-08 | Parent setup form | Care setup / family detail | source exists; complete onboarding flow is not browser-proven |
| D-09 | Invite/member form | Family area | concurrent single-use HTTP consumption proved in security/profile audit; full browser form-state review remains open |
| D-10 | Mobile navigation menu/sidebar sheet | all authenticated shells | source exists; overlap/focus/manual review is incomplete |
| D-11 | Toast/error feedback | mutations and auth | shared patterns exist; exhaustive dead-control/crawler review is pending |

## Language and audit limitations

The phone simulator explicitly offers Kannada, Hindi, and English, with HTTP and browser keypad evidence for all three. The UI route matrix covers seven widths but is not a complete multilingual UI/state audit: it captures primarily English UI with a simulator language selector. Every loading/empty/error/long-content/permission state, dialog/menu action, screen-reader behavior, older-adult usability, 200% zoom/reflow and low-end Android review remains open. No per-screen score is assigned here.
