<!-- Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->

# Delivery outcomes

## Implementation continuation — explicitly authorized 4 December 2026

- [ ] Persist member-specific sharing choices with coordinator/parent evidence and enforce current choices in state, care profiles, notifications and report exports.
- [ ] Add and verify consent/pause-aware booking reminder calls, approved-script runtime snapshots, and managed recording expiry/deletion without claiming unsupported physical deletion.
- [ ] Complete multilingual first-call voice consent, cached question audio, authenticated new-parent simulator and member-timezone report delivery.
- [ ] Re-run affected integration/UI/security checks, then remaining full acceptance; render the real film only after Sections 15/16 pass. Keep publication and strict release checks unchanged.

- [ ] The website follows the Evening verandah palette, Figtree typography, readable care states, light/dark mode, responsive controls and reduced motion.
- [ ] All seven email/password demo accounts sign in, roles scope data on the server, and lockout/session hashes work.
- [ ] Three fictional families, 60-day histories, medicines, needs, alerts, verified vendors, bookings and weekly reports are persisted in Manus MySQL, not client arrays.
- [ ] Parent consent and pauses are respected. Member-visible fields follow current sharing choices. Sensitive contacts are encrypted.
- [ ] Phone simulator clearly states no real calls are made. Approved Kannada, Hindi and English scripts support fixtures, keypad and speech where available. Red flags stop the call, show 112 and notify family/coordinator in demo channels.
- [ ] Medicines are entered exactly as prescribed; taken/missed/unsure logging, critical missed-dose escalation and refill reminders never change prescriptions.
- [ ] Needs become bookings accepted/completed by the scoped vendor, with pay-provider-directly wording and no checkout.
- [ ] Family Today, history, alerts, medicines, bookings, reports, messages and settings use the REST API; operational portals show scoped queues and data.
- [ ] Weekly reports have readable pages and credited PDF exports; Sunday time-zone generation is durable.
- [ ] The public hero is immediately followed by a playable 100–130s narrated film with chapter controls, captions, transcript, persistent watermark and contact outro.
- [ ] Credits are visible and linked on every page, all handwritten source has the credit header, and bundles retain banners.
- [ ] Type checks, domain tests, UI screenshots and role/persistence checks are run, findings documented honestly and confirmed issues fixed.
- [x] A read-only validation agent traces implementation connections before handoff; required but unfinished production clauses remain open and are reported. Evidence: docs/FINAL_REVIEW.md (bounded no-release verdict).

## Verified slices — not a substitute for full acceptance

- API 67/0; care 18/0; security/profile 32/0; browser keypad/step-up flows 15/0; AUTH/demo route proof 22/0; member privacy 37/0; serial call lifecycle 13/0; safety/call/booking HTTP proof 37/0; AER-04 injected-sender managed-MySQL proof 16/0 (no provider/device/process restart); post-AER-04 full Vitest 168 passed/1 skipped; post-High-repair full Vitest 192 passed/1 skipped; lead-role real HTTP 61/0 with owned cleanup; refreshed navigation/lead quick UI 182/0 across 60 captures (two widths/two themes). All are bounded slices, not full acceptance.
- Five non-empty contact/profile fields verified as persisted ciphertext with authenticated AES-GCM round trips; one clearly fictional consent-disabled fixture retained.
- Finite real-MySQL queue proof passed. Controlled restart retained sampled IDs and completed one harmless no-family queue job; scheduled parent calls and devices remain unproven.
- Original UI 546 captures plus targeted route rechecks produce 560 merged records with zero current automated flags in that subset. Separate public-contact checks address UI-M01; complete Section 15 remains open.
- Application compile, design lint, source/bundle credit guards pass. The full release credit guard and pre-film render gate correctly remain blocked by unfinished acceptance/film evidence.

## Exact final acceptance clauses (source Section 20)

- [ ] All seven demo accounts sign in; a sixth wrong password locks the account; coordinators see only their families; the vendor sees only their bookings; Arjun sees only what Lakshmi allowed.
- [ ] Consent and privacy choices are captured by voice and respected everywhere; "don't call tomorrow" pauses calls exactly.
- [ ] Full check-ins work in Kannada, Hindi and English through the phone simulator by voice and keypad; mood, doses, needs and messages appear on Today in each member's time zone.
- [ ] Every red-flag fixture raises an Urgent alert within 30 seconds; the call gives the emergency script; the chain escalates until acknowledged; the alert closes only with a resolution note.
- [ ] A medical question gets the approved refusal; no spoken line falls outside the script and acknowledgements.
- [ ] Medicine reminders, logging, missed-critical-dose alerts and refill reminders work; nothing about a medicine is ever changed by the system.
- [ ] A need becomes a booking with a verified vendor, is accepted and completed in the vendor portal, with reminder calls to the parent.
- [ ] Weekly reports arrive on Sunday evening in each member's time zone, as page and PDF, with only allowed content.
- [ ] **Product film:** 100 to 130 seconds in the Section 13 layouts; Manus voiceover in sync (`film/SYNC_REPORT.md` all passing, every feature in `film/coverage.md`); sound within limits; the badge on every frame; directly after the landing introduction with poster, captions, chapters and transcript; clips on `/guides`; no sound autoplay or layout shift.
- [ ] **Credits and contact:** `check:credits` passes; the full credit and the WhatsApp contact show on Kaalaji's public pages and in the app; PDFs carry the small credit; nothing is spoken on calls.
- [ ] `docs/UI_AUDIT_REPORT.md`: the layout checks pass at all seven viewports in both themes, every screen scores at least 9 on every line, and no Critical, High or Medium finding is open.
- [ ] `docs/FEATURE_AUDIT_REPORT.md`: every feature matrix row passes, the crawler finds no dead controls or errors, and data and schedules survive a server restart.
- [ ] `lint:design`, the style guide and visual regression pass; reduced motion is respected; 3D only on the allowed screens with fallbacks; performance targets met; all tests pass; zero serious or critical axe violations.
- [ ] The repository contains no Supabase, payment, analytics or third-party database code or dependency, and no secret in any file.

## Required film details

| Property            | Requirement                                                                                                      |
| ------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Size and rate       | 1920 × 1080, 30 fps (plus a 1280 × 720 version)                                                                  |
| Length              | 100 to 130 seconds                                                                                               |
| Structure           | Introduction, seven feature chapters numbered "02 / 08" to "08 / 08", then a contact outro                       |
| Chapter length      | 11 to 15 seconds, cut on the first word of the chapter's narration                                               |
| Narration           | Generated by Manus, about 140 words a minute, about 250 to 300 words in total                                    |
| Sound               | Voice over a soft royalty-free music bed, mixed continuously from first frame to the fade-out                    |
| Persistent elements | Logo and product name top left, chapter counter top right, the "mydesignnexus" badge bottom right on every frame |

### 13.2 Layouts (pixel positions at 1920 × 1080; build them as React scenes in `film/`)

**Introduction (01, about 12 seconds):** like the reference, the introduction and chapters use the light theme and the outro uses the dark theme. Light `--bg` background with two large soft circles (pale sage cut off at the top right, pale sand at the bottom left). Left column from x 110: logo tile (60 px, the house with a lit window) and "Kaalaji" in Figtree 44 px bold; an uppercase eyebrow pill ("CARE FOR PARENTS WHO LIVE ALONE"); a 68 px Figtree bold headline, at most four lines ("Know they're okay, every day."); a 30 px subline in `--ink-2`; outlined chips ("A daily call in their language", "Alerts that reach someone", "Your parent decides what's shared"). Right: a BrowserFrame (about 860 × 620, radius 16, `shadow-2`, window dots, URL pill "kaalaji.app/app") showing the Today card in Dubai time. At about 4 seconds a `--primary` callout card pops in over the frame's lower left corner ("Amma is well today" / "Checked in at 9:42 am IST").

**Feature chapter (02 to 08):** same background without circles. Logo tile (40 px) and name at x 80, y 44; counter pill "03 / 08" top right. Left column x 80 to 620: eyebrow pill; a 50 px Figtree bold headline, at most three lines; three 26 px bullets with 28 px filled `--primary` check circles, each at most two lines; at y 840 a highlight card (525 × 110, white, 2 px `--primary` border, 8 px accent bar inside the left edge, 26 px bold `--primary` title, 20 px subline). Right: a BrowserFrame from x 660, y 132 to x 1840, y 940, URL pill showing the real route, playing the chapter's screen clip.

**Contact outro (about 10 seconds):** full-bleed dark `--bg` (`#111412`) with two large, slightly lighter circles. Centred: white logo tile (76 px) and "Kaalaji" in white Figtree 60 px bold; the two-line tagline "Far away. / Never out of touch." (52 px, white, bold); a 26 px line "Hassan · Mysuru · Bengaluru · Dubai · the US | Kannada, Hindi and English"; a white pill (about 980 × 78): "WhatsApp Contact: +91 8861 241984 · Start Free Today" in `#3E6B57` Figtree 30 px bold; below it "Design & developed by mydesignnexus — https://www.mydesignnexus.in/" in 24 px bold light sage.

**Badge:** 192 × 52, radius 8, 24 px from the bottom and right edges, deep sage `#1C3328`, "mydesignnexus" in white 20 px bold over "mydesignnexus.in" in 14 px, on every frame (semi-transparent white outline on the outro).

### 13.3 Chapters

| #   | Eyebrow        | Headline                              | Highlight card                    | Screen clip (real route)                                   |
| --- | -------------- | ------------------------------------- | --------------------------------- | ---------------------------------------------------------- |
| 02  | DAILY CHECK-IN | A friendly call every day             | In Kannada, Hindi or English      | The phone simulator: the call rings and the parent answers |
| 03  | UNDERSTOOD     | Mood, medicines and needs, noted      | Nothing diagnosed                 | The check-in with transcript, mood words and needs         |
| 04  | MEDICINES      | Reminders at the right time           | Taken, missed or unsure, logged   | The DoseGrid, a reminder and a refill notice               |
| 05  | ALERTS         | When something's wrong, someone knows | Escalates until acknowledged      | A red flag, the chain and the acknowledgement              |
| 06  | HELP AT HOME   | Nurses, labs and drivers, booked      | Verified local providers          | A need becoming a booking the vendor accepts               |
| 07  | FAMILY APP     | Their day, in your time zone          | Your parent decides what's shared | Today in Dubai time and the PrivacyChoices                 |
| 08  | WEEKLY REPORT  | A calm summary every Sunday           | A real coordinator watches over   | The weekly report, then the coordinator's queues           |

Write three bullets per chapter from the real features in Sections 3 to 12 (each under 60 characters). Every feature in the feature matrix (Section 16) must appear in a headline, bullet, highlight or narration line; record this in `film/coverage.md`, and fail the build if any row is missing.

### 13.4 Narration (generated by Manus)

- Write `film/script.json`: per chapter, its on-screen text and narration beats, each beat one sentence tied to one on-screen event (the cut, a bullet, a click in the clip, the highlight card).
- The first line: "Welcome to Kaalaji. A friendly call to your parents every day, so you know they're okay, wherever you are." Then the value line, two or three sentences per chapter, a credit line ("Designed and developed by MyDesignNexus.") and the close: "Contact us on WhatsApp at plus nine one, eight eight six one, two four one nine eight four, to get started free today."
- Speak only what is on screen, in the order it appears; plain, warm, confident Indian-English; no claims the product cannot back up, and no medical claims.
- Generate the speech with **Manus's own voice output (text to speech)**, one WAV per beat at 48 kHz, with correct pronunciation of Kaalaji ("kaa-la-jee"), Hassan, Mysuru and Amma. Only if Manus voice output is unavailable, use a bundled offline Piper voice; never an API key, never a real person's voice. Note the voice and settings in `film/README.md`.

### 13.5 Timing: audio first, then picture

1. Measure each beat's duration and word timestamps (Manus speech to text, or bundled offline whisper.cpp) into `film/timeline.json`; leave 0.5 to 1.2 seconds between chapters.
2. Build one paused GSAP master timeline from `timeline.json`: the chapter cut lands on its first word; the headline rises in over 0.4 seconds; each bullet fades and slides in (12 px) as its phrase begins; the highlight card appears with the chapter's final clause; the browser frame eases from 0.98 to 1.0 scale over the chapter; cuts between chapters are hard cuts (or a 6-frame crossfade); the intro callout card pops in with its sentence; the outro holds until the audio has faded.
3. Record each chapter's screen clip from the real app and seeded workspace (headed Chromium under Xvfb at 1440 × 934, the frame's aspect ratio, captured with ffmpeg `x11grab` at 30 fps; Playwright `recordVideo` only as a noted fallback), driven by the same timeline so each click lands on the word that names it; frozen clock, cursor dot with click ripples, no demo banner; log each action's time, route and anchor text.

### 13.6 Render and mix

- Render frame by frame: open the film page in headless Chromium at 1920 × 1080, seek the master timeline and each embedded clip (`currentTime`, wait for `seeked`) for every frame at 30 fps, capture, and pipe the frames to ffmpeg.
- Music: a calm royalty-free bed the project owns (generated by Manus if it can make music, otherwise a soft pad synthesised in code), continuous, 10 to 12 dB under the voice while speaking and never louder than the voice.
- Master to −16 to −17 LUFS integrated with true peak at or below −1.5 dBTP; fade the voice and music out over the last 1.5 seconds.

| File                                                              | Format                                                                                            |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `kaalaji-product-film-1080p.mp4`, `-720p.mp4`                     | H.264 High, CRF 20, yuv420p, AAC 160 kbps at 48 kHz, `+faststart`; 1080p under 40 MB              |
| `kaalaji-product-film-1080p.webm`                                 | VP9 with Opus                                                                                     |
| `clips/<chapter>.mp4`                                             | Each chapter on its own with a 3-second mini outro (contact pill and credit), for `/guides`       |
| `poster.webp`, `captions.en.vtt`, `chapters.vtt`, `transcript.md` | Poster from the intro once the callout card is visible; text from the script and measured timings |

MP4 metadata on every file: `title`, `artist` ("mydesignnexus") and `comment` ("Design & developed by mydesignnexus — https://www.mydesignnexus.in/").

### 13.7 Sync and quality check (must pass before publishing)

1. Transcribe the final mix with word timestamps and compare with `script.json`, the timeline and the recorder log: word error rate under 5 %; chapter cuts within ±200 ms of their first word; bullets and clicks within ±250 ms of their words; highlight cards within ±300 ms; the counter matching the chapter.
2. Sample one frame per second: the badge is present on every sample; OCR finds "+91 8861 241984" and "mydesignnexus.in" on the outro and the right headline on each chapter.
3. Sound: loudness and true peak within target; no clipping; no silence over 1.4 seconds before the final fade; music at least 10 dB under speech.
4. Watch and listen to the whole film with Manus's video understanding and confirm, chapter by chapter, that what is said is what is shown, in the same order, and that text is readable at 720p.
5. Write `film/SYNC_REPORT.md` (one row per beat: expected, actual, offset, status) and `film/QA.md`; fix and re-render until every row passes. Re-run `npm run film` whenever the interface changes.

### 13.8 On the landing page, directly after the introduction

- A section `id="film"` headed "See Kaalaji in 2 minutes" (duration from the metadata) with a reserved 16:9 frame (max width 1120 px, radius 16, `shadow-2`), the poster and a large play button in the lit window.
- `<video controls playsinline preload="none">` with WebM then MP4 sources (720p below 768 px), English captions on by default and chapters; loads only when played; never autoplays with sound.
- Chapter chips that seek, "Read the transcript", "Voiceover generated with AI", and a "Questions? Chat on WhatsApp" button (Section 14.3).
- `/guides` shows the chapter clips; each landing feature section links to its clip. Store everything in Manus file storage with metadata in `videos`, served with range requests and immutable caching; `VideoObject` JSON-LD for each video; the hero, never the film, is the LCP element.

---
