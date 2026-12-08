<!--
  Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
  mydesignnexus
-->
# Film coverage map

**Scope:** this file maps what the product film will show or say. It is not a substitute for `docs/FEATURE_MATRIX.md`, the UI audit, or the feature execution audit. At preparation time that matrix does not exist in the workspace, so no row below is marked as production-verified.

| Product area / required row | Film scene | Visible evidence planned | Narration / on-screen coverage | Status |
|---|---|---|---|---|
| Consent-first daily check-in | 02 | `/phone/lakshmi` rings and parent answers | “with consent first”; “The phone simulator makes no real call.” | prepared; route capture pending |
| Kannada, Hindi or English calls | 02 | language choice / simulator context | “in Kannada, Hindi or English” | prepared; route capture pending |
| Voice, sample reply and keypad | 02 | simulator controls | “Answer by voice, a sample reply or keypad” | prepared; route capture pending |
| Check-in extraction: mood, medicines, needs | 03 | transcript, mood words, needs and family message | “Mood, medicines and needs, noted.” | prepared; route capture pending |
| Sleep, food and parent’s own words | 03 | check-in detail content | “Meals, sleep and a message for family stay connected.” | prepared; route capture pending |
| Medical safety boundary | 03 | calm boundary card | “Nothing diagnosed. Your doctor decides.” | prepared; audit wording pending |
| Medicine reminders and prescribed-record guardrail | 04 | DoseGrid, reminder and refill notice | “Kaalaji never changes it.” | prepared; route capture pending |
| Taken, missed or unsure dose state | 04 | dose-state cells | exact highlight text | prepared; route capture pending |
| Urgent alert and escalation chain | 05 | red-flag alert, chain, acknowledgement and resolution note | “Escalates until acknowledged” | prepared; route capture pending |
| Emergency disclaimer | 05 | safety line | “Not an emergency service: call one one two.” | prepared; official-number audit pending |
| Nurse, lab and driver requests | 06 | need-to-booking transition | “Nurses, labs and drivers, booked.” | prepared; route capture pending |
| Verified vendor and booking acceptance | 06 | provider verification and vendor state | “A coordinator proposes a visit, the vendor accepts…” | prepared; route capture pending |
| No online billing | 06 | direct-pay line | “Pay the provider directly. No online billing.” | prepared; route capture pending |
| Family Today and time-zone context | 07 | Today in Dubai time | “Their day, in your time zone.” | prepared; route capture pending |
| Parent-controlled privacy choices | 07 | PrivacyChoices / pause state | “Your parent decides what’s shared…” | prepared; route capture pending |
| Weekly report page and PDF | 08 | report sections and PDF affordance | “weekly report and PDF” | prepared; route capture pending |
| Coordinator queue / human oversight | 08 | coordinator queue | “A real coordinator watches over.” | prepared; route capture pending |
| Fictional demo framing | 08 | safe-to-explore note | exact narration clause | prepared; route capture pending |
| Contact and credit | 09 + persistent badge | exact WhatsApp pill, credit line, badge every frame | `CREDIT.line` and `CREDIT.contact.whatsapp` | prepared; OCR/frame audit pending |

## Honest gate

- **Prepared:** every Section 13 chapter, headline, three bullets, highlight, route slot, baseline narration line, and the intro `/app` clip slot (`clips/01-intro.recorded.mp4`) is represented. Word-level anchors are persisted for all nine WAVs.
- **Blocked:** the full feature-matrix gate cannot pass until the parent’s `docs/FEATURE_MATRIX.md` exists and each of its rows is mapped here; actual route capture is also still pending.
- **Not claimed:** no WER, perceptual sync, route behavior, backend persistence, OCR, loudness, or final render quality is claimed by this preparation artifact.
- **Fail condition for the renderer:** `render-film.mjs --render` exits before encoding if the measured timeline is not ready, a required route clip is missing, if any required WAV is missing, or if this file contains a `MISSING` row after the feature matrix is available.
