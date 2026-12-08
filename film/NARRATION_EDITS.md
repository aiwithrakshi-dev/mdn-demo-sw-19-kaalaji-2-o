<!--
  Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
  Parent TTS owns all narration regeneration.
-->
# Proposed narration edits — parent TTS only

**Status: PROPOSAL ONLY.** These text changes are not applied to `audio/*.wav`, and no TTS was regenerated in this task. The parent must approve the wording, regenerate only the affected WAVs, rerun `transcribe_words.py`, and rerun `node film/render-film.mjs --prepare`.

The source now enforces the required 0.5-second inter-chapter gaps. With the existing measured WAVs and `atempo=1.08`, that produces a 131.704-second plan and remains **not ready**. The current out-of-range chapters are 05 (15.037s), 08 (16.222s), and 09/outro (14.519s); the existing 03 chapter is exactly 15.000s. The following shorter lines are exact proposed replacements, not silent cuts:

| Chapter | Current parent narration | Exact proposed replacement | Reason |
|---|---|---|---|
| 05 · alerts | “When something’s wrong, someone knows. A concern reaches family and coordinator. Urgent alerts escalate until acknowledged, with a person’s resolution note. Not an emergency service: call one one two.” | “When something’s wrong, someone knows. A concern reaches family and coordinator. Alerts escalate until acknowledged, with a person’s resolution note. Not an emergency service: call one one two.” | Remove the redundant “Urgent” while preserving escalation and the emergency boundary. |
| 08 · weekly report | “A calm summary every Sunday. Calls, medicines, care visits and coordinator notes together in a weekly report and PDF. A real coordinator watches over. Fictional families make the demo safe to explore.” | “A calm summary every Sunday. Calls, medicines, care visits and coordinator notes in one weekly report and PDF. A real coordinator watches over. Fictional families keep the demo safe to explore.” | Tighten two clauses so the measured chapter can return to the 11–15s range. |
| 09 · outro | “Far away. Never out of touch. Designed and developed by MyDesignNexus. Contact us on WhatsApp at plus nine one, eight eight six one, two four one nine eight four, to get started free today.” | “Far away. Never out of touch. WhatsApp plus nine one, eight eight six one, two four one nine eight four.” | Aim for the requested ~10s outro; the exact design credit and “Start Free Today” CTA remain visible on the master outro card. |

Do not shorten or retime the existing parent WAVs to force a pass. If the parent rejects any proposed wording, keep the film pending and record the replacement text here before new TTS is supplied. The final decision requires fresh measured durations and fresh `scribe_v2` anchors; no duration or sync pass is claimed by this proposal.
