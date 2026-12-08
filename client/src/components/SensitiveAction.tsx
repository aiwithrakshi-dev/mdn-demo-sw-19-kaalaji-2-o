/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import * as Dialog from "@radix-ui/react-dialog";
import { FormEvent, useEffect, useState } from "react";
import { LockKeyhole, X } from "lucide-react";
export type SensitiveRequest = {
  resolve: () => void;
  reject: (error: Error) => void;
};
export default function SensitiveAction() {
  const [request, setRequest] = useState<SensitiveRequest | null>(null);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const listener = (event: Event) => {
      setRequest((event as CustomEvent<SensitiveRequest>).detail);
      setPassword("");
      setError("");
    };
    window.addEventListener("kaalaji-step-up", listener);
    return () => window.removeEventListener("kaalaji-step-up", listener);
  }, []);
  const close = () => {
    request?.reject(new Error("Password confirmation was cancelled."));
    setRequest(null);
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/v1/auth/step-up", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await r.json();
      if (!r.ok)
        throw new Error(data.error?.message || "Password confirmation failed.");
      request?.resolve();
      setRequest(null);
      setPassword("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog.Root
      open={!!request}
      onOpenChange={open => {
        if (!open) close();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay step-up-overlay" />
        <Dialog.Content className="dialog-content step-up-content">
          <Dialog.Title>
            <LockKeyhole size={20} /> Confirm it’s you
          </Dialog.Title>
          <Dialog.Description>
            To protect your parent’s information, enter your password before
            changing care details or exporting a report. Confirmation lasts 10
            minutes.
          </Dialog.Description>
          <form onSubmit={submit}>
            <label className="step-up-label" htmlFor="step-up-password">
              Your password
            </label>
            <input
              className="step-up-input"
              id="step-up-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              autoFocus
            />
            {error && <p role="alert">{error}</p>}
            <div className="step-up-actions">
              <button className="button" type="button" onClick={close}>
                Cancel
              </button>
              <button className="button primary" disabled={busy || !password}>
                {busy ? "Confirming…" : "Confirm and continue"}
              </button>
            </div>
          </form>
          <Dialog.Close
            className="dialog-close"
            aria-label="Close password confirmation"
          >
            <X size={20} />
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
