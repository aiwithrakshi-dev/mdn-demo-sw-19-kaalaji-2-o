<!-- Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
# Simulator voice transcription

The simulator voice path is deliberately split into a public capture endpoint and a review-only browser component. The server sends audio to the managed platform speech service; it does not use an external speech provider key and never stores the recording or transcript.

## Server contract

`registerVoiceRoutes(app)` in `server/voice.ts` registers:

```text
POST /api/v1/simulator/voice
Content-Type: application/json
```

Request body:

```json
{
  "base64audio": "<base64 audio bytes>",
  "language": "en",
  "mimeType": "audio/webm"
}
```

`language` is one of `en`, `hi`, or `kn`. The accepted MIME types are `audio/webm`, `audio/wav`, `audio/ogg`, `audio/mpeg`, and `audio/mp4`; codec parameters are ignored when normalizing the type. The decoded recording must be non-empty and no larger than 5 MiB. The client recorder limits capture to 30 seconds.

Successful responses expose only the useful transcription fields:

```json
{
  "text": "I am feeling well today.",
  "duration": 3.4,
  "words": [{ "word": "I", "start": 0, "end": 0.12 }]
}
```

`duration` and `words` are omitted when the service does not return usable values. Service metadata such as model, task, language, and segments is not forwarded. Errors use the structured shape `{ "error": { "code": "...", "message": "..." } }`.

The endpoint has a finite in-memory IP limiter: 10 requests per 10 minutes, with expired entries cleaned on each request and a bounded map. This is intentionally a lightweight public simulator safeguard, not a distributed production quota.

The server uses `MANUS_API_URL` and `MANUS_API_KEY` at request time and calls:

```text
POST $MANUS_API_URL/v1/audio/transcriptions
Authorization: Bearer $MANUS_API_KEY
multipart fields: file, model=scribe_v2, language
```

The service request has a 20-second `AbortSignal.timeout`. Audio bytes, transcript text, service response bodies, credentials, and other secrets are never logged or returned in error messages.

The parent server should import and call `registerVoiceRoutes(app)` after its JSON body parser is installed. No change to the router or `Phone.tsx` is included here by design.

## Browser component

`client/src/components/VoiceRecorder.tsx` exports both the named and default `VoiceRecorder` component:

```tsx
<VoiceRecorder language="kn" onTranscript={text => setReply(text)} />
```

The component requests microphone permission only after the explicit **Record voice reply** button is pressed. It uses `MediaRecorder`, automatically stops at 30 seconds, posts the recording to the endpoint after Stop, and calls `onTranscript(text)` only after a successful transcription. It does not call the simulator reply endpoint or auto-send a reply; the parent can show the staged text in its editable reply field for review.

The UI reports permission, missing microphone, unsupported browser, upload, and transcription errors without exposing raw service output. It displays a privacy note, stops all media tracks after recording, clears timers and chunks, and disposes recorder resources on unmount. The existing browser speech-recognition fallback remains available separately in `Phone.tsx`.

## Verification

Static checks for the owned files:

```bash
pnpm exec prettier --check server/voice.ts client/src/components/VoiceRecorder.tsx docs/VOICE.md
pnpm exec tsc --noEmit
```

A real platform call can be made without printing the credential or transcript. The available fixture is `film/audio/sample-call.wav`; the verification should report only HTTP status and response-shape facts. The actual platform call is environment-dependent and should be run once when the managed runtime credentials are present.
