/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { useEffect, useState } from "react";

type Capability = "checking" | "available" | "unsupported";

type PushKeyResponse = { publicKey: string };
type PushStatus = "idle" | "working" | "subscribed" | "unsubscribed" | "error";

function urlBase64ToUint8Array(value: string): Uint8Array {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  return Uint8Array.from(raw, character => character.charCodeAt(0));
}

async function responseError(response: Response): Promise<Error> {
  try {
    const data = (await response.json()) as { error?: unknown };
    if (typeof data.error === "string" && data.error)
      return new Error(data.error);
    if (data.error && typeof data.error === "object" && "message" in data.error)
      return new Error(String(data.error.message));
  } catch {
    // Use the status below when the server did not return JSON.
  }
  return new Error(`Push request failed (${response.status})`);
}

async function ensureOk(response: Response): Promise<void> {
  if (!response.ok) throw await responseError(response);
}

async function readyRegistration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration();
  if (!existing) await navigator.serviceWorker.register("/sw.js");
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(
          "Notification setup did not finish. Reload this page and try again."
        )), 7000);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export default function PushSettings() {
  const [capability, setCapability] = useState<Capability>("checking");
  const [subscription, setSubscription] = useState<PushSubscription | null>(
    null
  );
  const [status, setStatus] = useState<PushStatus>("idle");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const supported =
      window.isSecureContext &&
      "Notification" in window &&
      "serviceWorker" in navigator &&
      "PushManager" in window;
    if (!supported) {
      setCapability("unsupported");
      return;
    }
    setCapability("available");
    let cancelled = false;
    void navigator.serviceWorker
      .getRegistration()
      .then(registration => registration?.pushManager.getSubscription() ?? null)
      .then(existing => {
        if (!cancelled && existing) {
          setSubscription(existing);
          setStatus("subscribed");
        }
      })
      .catch(() => {
        // A missing registration is reported when the user explicitly tries to enable push.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const enable = async () => {
    setStatus("working");
    setMessage("");
    try {
      if (capability !== "available")
        throw new Error("Push notifications are not supported here.");
      if (Notification.permission === "denied") {
        throw new Error(
          "Notifications are blocked in this browser. Allow them in site settings first."
        );
      }

      // Permission is requested only from this explicit user action.
      const permission = await Notification.requestPermission();
      if (permission !== "granted")
        throw new Error("Notification permission was not granted.");

      const keyResponse = await fetch("/api/v1/push/key", {
        credentials: "include",
        signal: AbortSignal.timeout(8000),
      });
      await ensureOk(keyResponse);
      const { publicKey } = (await keyResponse.json()) as PushKeyResponse;
      if (!publicKey)
        throw new Error("The server did not provide a push public key.");

      const registration = await readyRegistration();
      const nextSubscription =
        (await registration.pushManager.getSubscription()) ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(
            publicKey
          ) as BufferSource,
        }));
      const saveResponse = await fetch("/api/v1/push/subscriptions", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(nextSubscription.toJSON()),
        signal: AbortSignal.timeout(8000),
      });
      await ensureOk(saveResponse);
      setSubscription(nextSubscription);
      setStatus("subscribed");
      setMessage("Push notifications are enabled on this device.");
    } catch (error) {
      setStatus("error");
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not enable push notifications."
      );
    }
  };

  const unsubscribe = async () => {
    if (!subscription) return;
    setStatus("working");
    setMessage("");
    try {
      const response = await fetch("/api/v1/push/subscriptions", {
        method: "DELETE",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint: subscription.endpoint }),
      });
      await ensureOk(response);
      await subscription.unsubscribe();
      setSubscription(null);
      setStatus("unsubscribed");
      setMessage("Push notifications are disabled on this device.");
    } catch (error) {
      setStatus("error");
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not disable push notifications."
      );
    }
  };

  const sendTest = async () => {
    setStatus("working");
    setMessage("");
    try {
      const response = await fetch("/api/v1/push/test", {
        method: "POST",
        credentials: "include",
      });
      await ensureOk(response);
      setStatus("subscribed");
      setMessage(
        "The push provider accepted the test request. Delivery is not reported by this API."
      );
    } catch (error) {
      setStatus("error");
      setMessage(
        error instanceof Error
          ? error.message
          : "The push test could not be sent."
      );
    }
  };

  const capabilityMessage =
    capability === "checking"
      ? "Checking browser push support…"
      : capability === "unsupported"
        ? "Push notifications require HTTPS, a supported browser, and service-worker support."
        : subscription
          ? "This device is registered for Kaalaji push notifications."
          : "Enable notifications when you are ready; your browser will ask for permission.";

  return (
    <section className="ws-card" aria-labelledby="push-settings-title">
      <h2 id="push-settings-title">Push notifications</h2>
      <p>{capabilityMessage}</p>
      {message ? (
        <p
          className={status === "error" ? "auth-error" : "auth-success"}
          role={status === "error" ? "alert" : "status"}
        >
          {message}
        </p>
      ) : null}
      <div className="ws-actions">
        {!subscription ? (
          <button
            className="ws-button ws-button-primary"
            type="button"
            onClick={() => void enable()}
            disabled={capability !== "available" || status === "working"}
          >
            {status === "working" ? "Enabling…" : "Enable push notifications"}
          </button>
        ) : (
          <>
            <button
              className="ws-button ws-button-primary"
              type="button"
              onClick={() => void sendTest()}
              disabled={status === "working"}
            >
              {status === "working" ? "Sending…" : "Send test notification"}
            </button>
            <button
              className="ws-button"
              type="button"
              onClick={() => void unsubscribe()}
              disabled={status === "working"}
            >
              Unsubscribe this device
            </button>
          </>
        )}
      </div>
    </section>
  );
}
