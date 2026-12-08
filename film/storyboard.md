<!--
  Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
  mydesignnexus
-->
# Kaalaji product film storyboard

**Status:** prepared; picture render intentionally deferred until the parent confirms Section 15/16 audits and all nine measured WAVs. The reading-hold preview sheets are deterministic SVG layout references, not captured app footage.

**Format:** 1920×1080, 30 fps, light Evening verandah scenes for intro and chapters, dark outro, hard chapter cuts. Left column carries the message; the right browser frame carries the real route clip. The badge is present in every scene. The outro has no chapter counter, per Section 13.2. PNG reading-hold previews are provided for the intro, a representative chapter, and the outro; SVG previews cover all nine layouts.

PNG review set: [intro reading hold](storyboard/preview-intro.png), [alerts chapter reading hold](storyboard/preview-chapter.png), and [dark outro reading hold](storyboard/preview-outro.png). These are layout previews only, not app captures.

| Scene | Reading hold | Picture and action | Audio anchor | Preview |
|---|---:|---|---|---|
| 01 / 08 · intro | 04.0s | Kaalaji logo, “Know they're okay, every day.”, three chips, and the actual recorded `/app` route in the browser frame; intro callout appears over the lower-left of the frame. | `audio/01.wav`; GSAP intro callout follows the persisted spoken anchor for “Care, across the distance.” | ![Intro reading hold](storyboard/01-intro.svg) |
| 02 / 08 · daily check-in | final 3.0s | Phone simulator route clip; bullets enter one at a time; highlight says “In Kannada, Hindi or English”. | `audio/02.wav`; cut on first word. | ![Daily check-in reading hold](storyboard/02-check-in.svg) |
| 03 / 08 · understood | final 3.0s | Check-in route clip with transcript, mood words, medicines and needs. | `audio/03.wav`; highlight says “Nothing diagnosed”. | ![Understood reading hold](storyboard/03-understood.svg) |
| 04 / 08 · medicines | final 3.0s | DoseGrid, reminder and refill notice in the real medicines route clip. | `audio/04.wav`; highlight says “Taken, missed or unsure, logged”. | ![Medicines reading hold](storyboard/04-medicines.svg) |
| 05 / 08 · alerts | final 3.0s | Red-flag card, escalation chain and acknowledgement in the real alerts route clip. No loop or flash on Urgent state. | `audio/05.wav`; safety line remains calm and explicit. | ![Alerts reading hold](storyboard/05-alerts.svg) |
| 06 / 08 · help at home | final 3.0s | Need flips into a booking; verified provider and vendor acceptance are visible in the real route clip. | `audio/06.wav`; no billing claim beyond “Pay the provider directly”. | ![Help at home reading hold](storyboard/06-help-at-home.svg) |
| 07 / 08 · family app | final 3.0s | Today in Dubai time, privacy choices, and pause state in the real family route clip. | `audio/07.wav`; parent-controlled sharing is the final card. | ![Family app reading hold](storyboard/07-family-app.svg) |
| 08 / 08 · weekly report | final 3.0s | Weekly report then coordinator queue in the real app clip. Fictional demo framing stays visible. | `audio/08.wav`; highlight follows the coordinator line. | ![Weekly report reading hold](storyboard/08-weekly-report.svg) |
| 09 / 08 · outro | full hold | Dark contact card: “Far away. / Never out of touch.”, exact WhatsApp line, exact credit line. | `audio/09.wav`; voice and music fade over final 1.5s. | ![Outro reading hold](storyboard/09-outro.svg) |

## Review alternatives to consider after parent review

1. Keep the current direct chapter cuts, or use a restrained six-frame crossfade only if the measured voice gaps feel abrupt.
2. Keep the intro callout over the browser frame, or move it 24 px lower if the final `/app` clip has a high-salience card there.
3. Keep the full contact pill on the dark outro; guide clips now append the actual three-second outro section from the final master, including its badge and narration.

## Deferred review notes

- These previews prove layout intent only. They do not prove route readiness, actual clip coverage, WER, perceptual sync, or final loudness.
- The parent must approve any exact text in `NARRATION_EDITS.md`, regenerate affected WAVs, rerun `transcribe_words.py`, and rerun `node film/render-film.mjs --prepare` before picture capture.

## Ending approved — 4 December 2026

The user approved the specified “Far away. Never out of touch.” ending. Retain the dark contact outro, two-line tagline, WhatsApp pill and full mydesignnexus credit. This approval selects the ending; it does not waive Sections 15–16 or authorize an unfinished publication.
