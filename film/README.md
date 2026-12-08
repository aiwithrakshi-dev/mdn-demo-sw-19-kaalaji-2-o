<!--
  Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
  mydesignnexus
-->
# Kaalaji product film workspace

This workspace contains the React/GSAP film scene, exact baseline script, storyboard reading-hold references, and a deferred Playwright/FFmpeg renderer. It intentionally does not render until the parent confirms the Section 15/16 audits and supplies all nine measured narration WAVs.

## Voice inputs required from the parent

Place the nine exact Manus `en-in-storyteller-1`, `en-IN`, warm/calm WAVs here:

```text
film/audio/01.wav  intro
film/audio/02.wav  daily check-in
film/audio/03.wav  understood
film/audio/04.wav  medicines
film/audio/05.wav  alerts
film/audio/06.wav  help at home
film/audio/07.wav  family app
film/audio/08.wav  weekly report
film/audio/09.wav  contact outro
```

The text is copied from `client/src/lib/media.ts` into `script.json`; do not regenerate or paraphrase the speech in this pipeline. The parent owns voice generation. `render-film.mjs --prepare` measures each WAV with `ffprobe`, applies the parent-approved mild `atempo=1.08`, inserts the required 0.5-second inter-chapter gaps, and writes the actual `timeline.json`. It warns and remains non-ready when a measured post-speed chapter is outside the requested 11–15 seconds or the whole film exceeds 130 seconds instead of applying a harsher stretch. The current measured plan is 253 scribe_v2 words and 131.704 seconds; exact parent-only alternatives are recorded in `NARRATION_EDITS.md`.

## Preparation and rendering

From the repository root:

```bash
node film/render-film.mjs --prepare
# only after audits, all WAVs, and the backend are ready:
node film/render-film.mjs --render --base-url http://127.0.0.1:3000
```

`--prepare` builds the browser bundle and updates the measured timeline only; it does not capture the app, render frames, synthesize the music bed, or encode video. `--render`:

1. verifies all nine WAVs and measures them;
2. records the `/app` intro plus each feature route in headed Chromium under Xvfb with Playwright `recordVideo` as the documented fallback when x11grab is unavailable;
3. writes the route/action log to `.generated/recorder-log.json`;
4. serves the film page locally and seeks the paused GSAP master timeline at 30 fps;
5. reuses identical PNGs during deterministic hold ranges while seeking every embedded real clip frame;
6. synthesizes an owned soft-pad music bed under `film/audio/`;
7. mixes to −16.5 LUFS integrated with true peak at or below −1.5 dBTP, with a final 1.5-second fade;
8. encodes 1080p MP4, 720p MP4, 1080p WebM, poster, captions, chapters, transcript, and per-chapter guide clips extracted from the final master with a real three-second narrated outro section.

No placeholder screenshot is accepted as a chapter clip. If the app route or an expected anchor is unavailable, clip recording fails rather than silently substituting a still.

## Current limitations

At preparation time, all nine parent WAVs are present and word-timestamp JSON is prepared, but the backend/UI audit is not declared complete. `timeline.json` is intentionally `duration-out-of-range` at 131.704 seconds after enforcing 0.5-second gaps, so the film has not been rendered. No route clip, final master, WER, perceptual-sync, loudness, or badge/OCR result is claimed.
