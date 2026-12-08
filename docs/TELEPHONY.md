<!-- Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
# Telephony and messaging

**Current mode: fictional phone simulator only.** No PSTN call, SMS, WhatsApp or email is sent. The browser microphone recorder transcribes a deliberately recorded short clip through Manus `scribe_v2`; it is not a telephone connection. Browser read-aloud uses a device voice and is labelled as a fallback.

`POST /api/v1/calls` checks the signed-in user's tenant, parent call consent and pause. Its result is a simulator route, not an outbound call receipt. The public simulator is restricted to the fictional Lakshmi fixture; it is not a public route for arbitrary real senior IDs. New real onboarding records are not publicly callable.

## Required live adapter contract

A future Indian cloud-telephony implementation must expose start-call, play approved audio, receive reply/DTMF, keep an urgent line open and end-call operations. It must verify webhook signatures and timestamps, reject replayed provider events, and deduplicate by provider event ID in SQL. Calls must be created only after checking current consent, IST call window and pause. Never allow a provider callback to change prescriptions or choose medical advice.

The live adapter is not implemented or enabled in this build. Before activation, the owner must select an appropriate provider, provision approved caller identity and credentials through Manus protected secrets, configure lawful consent/recording terms and test sandbox webhooks. Do not paste credentials into chat, source code or README. No additional database or Redis is needed; durable work must continue using the managed SQL queue.

WhatsApp and SMS require independently authorized adapters and truthful delivery receipts. “Simulated SMS” records in an alert chain must not be relabelled “Delivered”. Push acceptance likewise does not prove a device displayed the notification.

## Emergency handling

The fixed script immediately gives **112**, stops normal questions and informs the family/coordinator through enabled channels. For self-harm words, it also gives Tele-MANAS **14416**. Kaalaji is not an emergency or medical service and cannot promise a dispatcher or responder arrived. Verified official references: https://112.gov.in/ and https://telemanas.mohfw.gov.in/telemanas-services .

The SQL escalation sequence schedules initial notification, additional family follow-up after five minutes and lead/neighbour-stage follow-up after ten. Acknowledgement cancels later stages logically when claimed. Actual neighbour contact delivery cannot be claimed until encrypted contacts and the live adapter are connected and tested. Resolution requires a person's note.

## Before live use

Complete all open items in `ACCEPTANCE.md`, including full contact/transcript encryption, consent projection tests, retention, webhook idempotency and provider-failure recovery. Run complete three-language voice/keypad tests and wall-clock emergency drills with fictional fixtures only. Keep the mydesignnexus credit in UI/export/email footers, never in the spoken parent call.
