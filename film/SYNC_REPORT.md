<!--
  Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
  mydesignnexus
-->
# Film sync report

**Status: PENDING — spoken anchors prepared, picture/audio event verification not run.** Expected times below come from the real `scribe_v2` word timestamps scaled by the planned `atempo=1.08` and placed on the current measured timeline. They are not proof that a rendered visual event lands on time.

| Chapter | Beat | Expected event | Expected time | Actual first-word / event time | Offset | Status |
|---|---:|---|---:|---:|---:|---|
| 01-intro | 1 | logo and name hold | 00:00:00.407 | not measured | n/a | pending |
| 01-intro | 2 | headline and Today browser frame | 00:00:02.241 | not measured | n/a | pending |
| 01-intro | 3 | intro callout card | 00:00:08.074 | not measured | n/a | pending |
| 02-check-in | 1 | first two bullets | 00:00:12.963 | not measured | n/a | pending |
| 02-check-in | 2 | phone simulator clip rings | 00:00:17.852 | not measured | n/a | pending |
| 02-check-in | 3 | highlight card | 00:00:20.537 | not measured | n/a | pending |
| 03-understood | 1 | headline | 00:00:26.370 | not measured | n/a | pending |
| 03-understood | 2 | transcript and mood words | 00:00:30.148 | not measured | n/a | pending |
| 03-understood | 3 | needs and family message | 00:00:33.537 | not measured | n/a | pending |
| 03-understood | 4 | highlight card | 00:00:38.222 | not measured | n/a | pending |
| 04-medicines | 1 | DoseGrid entrance | 00:00:41.722 | not measured | n/a | pending |
| 04-medicines | 2 | dose states | 00:00:43.945 | not measured | n/a | pending |
| 04-medicines | 3 | prescription guardrail | 00:00:47.630 | not measured | n/a | pending |
| 04-medicines | 4 | highlight card | 00:00:52.482 | not measured | n/a | pending |
| 05-alerts | 1 | alert card entrance | 00:00:56.000 | not measured | n/a | pending |
| 05-alerts | 2 | chain starts | 00:00:59.130 | not measured | n/a | pending |
| 05-alerts | 3 | acknowledgement | 00:01:02.537 | not measured | n/a | pending |
| 05-alerts | 4 | safety line and highlight | 00:01:07.741 | not measured | n/a | pending |
| 06-help-at-home | 1 | need card | 00:01:11.630 | not measured | n/a | pending |
| 06-help-at-home | 2 | provider list | 00:01:15.352 | not measured | n/a | pending |
| 06-help-at-home | 3 | booking flip and vendor state | 00:01:18.371 | not measured | n/a | pending |
| 06-help-at-home | 4 | highlight card | 00:01:23.297 | not measured | n/a | pending |
| 07-family-app | 1 | Today card and time-zone pair | 00:01:27.019 | not measured | n/a | pending |
| 07-family-app | 2 | family app navigation | 00:01:29.482 | not measured | n/a | pending |
| 07-family-app | 3 | privacy choices | 00:01:33.019 | not measured | n/a | pending |
| 07-family-app | 4 | highlight card | 00:01:36.926 | not measured | n/a | pending |
| 08-weekly-report | 1 | report heading | 00:01:40.778 | not measured | n/a | pending |
| 08-weekly-report | 2 | report sections | 00:01:43.815 | not measured | n/a | pending |
| 08-weekly-report | 3 | coordinator queue | 00:01:51.426 | not measured | n/a | pending |
| 08-weekly-report | 4 | highlight card | 00:01:53.982 | not measured | n/a | pending |
| 09-outro | 1 | outro tagline | 00:01:57.574 | not measured | n/a | pending |
| 09-outro | 2 | credit line | 00:02:00.481 | not measured | n/a | pending |
| 09-outro | 3 | contact pill | 00:02:03.833 | not measured | n/a | pending |

## Concrete blockers before PASS

- `timeline.json` is `duration-out-of-range` at 131.704 seconds after enforcing the required 0.5-second gaps. Chapters 05, 08, and 09 also violate the requested chapter/outro ranges. See `NARRATION_EDITS.md` for exact parent-only text proposals.
- No route clips were captured, including the new real `/app` intro export (`clips/01-intro.recorded.mp4`), so no visual event can be measured.
- No final master exists; therefore guide clips, badge coverage, contact/credit OCR, final-mix transcription, WER, loudness, and perceptual sync are all pending.
- The parent must approve/regenerate any narration edits, rerun `transcribe_words.py`, and rerun `--prepare` before any authorized render.

## Required evidence before PASS

- Final master transcribed with word timestamps and compared with the approved narration.
- Chapter cuts compared with first narration words.
- Bullet, click, and highlight events compared with their spoken anchors above.
- WER under 5%, chapter cut offsets within ±200 ms, bullets/clicks within ±250 ms, highlights within ±300 ms.
- Badge sampled at one frame per second; contact number and `mydesignnexus.in` OCR-confirmed on the final outro and guide-outro sections.
- Loudness, true peak, and final fade measured from the encoded master.
