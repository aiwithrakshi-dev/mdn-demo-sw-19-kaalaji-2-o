<!-- Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
# Web push

This slice uses the installed `web-push` package and generates its VAPID key pair on the server. The first request to `GET /api/v1/push/key` after migration creates the singleton row in `push_settings`; the private key remains server-only and is never returned. Existing rows are reused across restarts. Set `VAPID_SUBJECT` to a contact URI in production, or the safe development default is used.

## Integration

The parent server should mount `registerPushRoutes(app, { authMiddleware, getUser })` after its normal JSON parser and authentication setup. `authMiddleware` is the parent-owned middleware; `getUser(req)` is called by the push module for every protected operation. `sendUserPush(userId, payload)` sends real provider requests to the user’s currently registered subscriptions.

Run migration `drizzle/0006_push.sql` before serving push routes. This module deliberately performs no database work at import time. The migration journal is intentionally not edited by this slice; the parent owns journal/index integration.

## API

- `GET /api/v1/push/key` is public and returns only `{ "publicKey": "..." }`.
- `POST /api/v1/push/subscriptions` requires authentication and stores the validated browser subscription under the authenticated user ID.
- `DELETE /api/v1/push/subscriptions` requires authentication and accepts `{ "endpoint": "..." }`; deletion is constrained by both the authenticated user ID and endpoint hash.
- `POST /api/v1/push/test` requires authentication and sends a genuine test notification to that account’s subscriptions. A successful response means the provider accepted the request, not that the notification was delivered. Missing subscriptions and provider rejection are returned as honest errors.

Endpoints must be HTTPS and must be exactly on `fcm.googleapis.com`, `updates.push.services.mozilla.com`, or `web.push.apple.com`. Userinfo, explicit ports, IP literals, private addresses, and other domains are rejected before persistence or delivery. Subscription payloads are stored as JSON alongside a SHA-256 endpoint lookup hash; no endpoint is accepted from an arbitrary internal host.

## Client

`client/src/components/PushSettings.tsx` does not prompt on render. The user must click **Enable push notifications**, after which it requests permission, waits for the existing `/sw.js` registration, subscribes using the server public key, and persists the subscription. It offers per-device unsubscribe and an explicit provider test. The existing public service worker push handler remains unchanged.
