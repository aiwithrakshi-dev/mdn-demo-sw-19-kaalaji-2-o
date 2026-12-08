/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */

import { Logo, Credit, SafetyNotice } from "@/components/Brand";
import { api, type AuthResult } from "@/lib/api";
import {
  ArrowRight,
  Eye,
  EyeOff,
  HeartHandshake,
  ShieldCheck,
} from "lucide-react";
import { FormEvent, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import "@/styles/workspace.css";

const DEMO_ACCOUNTS = [
  { email: "priya@raofamily.demo", label: "Priya · family" },
  { email: "arjun@raofamily.demo", label: "Arjun · family" },
  { email: "vikram@sharmafamily.demo", label: "Vikram · family" },
  { email: "coordinator@kaalaji.demo", label: "Coordinator" },
  { email: "lead@kaalaji.demo", label: "Lead" },
  { email: "vendor@hassannurses.demo", label: "Vendor" },
  { email: "admin@kaalaji.demo", label: "Admin" },
];
const DEMO_PASSWORD = "Demo@12345";

type AuthMode = "login" | "signup" | "forgot" | "reset" | "invite";

function modeForPath(path: string): AuthMode {
  if (path.startsWith("/signup")) return "signup";
  if (path.startsWith("/forgot-password")) return "forgot";
  if (path.startsWith("/reset-password")) return "reset";
  if (path.startsWith("/invite")) return "invite";
  return "login";
}

function redirectFor(result: AuthResult) {
  const role = result.user?.role ?? result.role;
  if (result.redirect) return result.redirect;
  if (role === "vendor") return "/vendor";
  if (role === "admin" || role === "platform_admin") return "/admin";
  if (role === "coordinator" || role === "lead" || role === "coordinator_lead")
    return "/console";
  return "/app";
}

function passwordHint(password: string) {
  if (!password) return "Use at least 10 characters, including a letter and a number.";
  if (password.length < 10) return "Use at least 10 characters.";
  if (!/[a-z]/i.test(password) || !/\d/.test(password)) return "Include a letter and a number.";
  return "Good — keep it private and memorable.";
}

export default function Auth() {
  const location = useLocation().pathname;
  const setLocation = useNavigate();
  const mode = modeForPath(location);
  const token = useMemo(
    () => location.split("/").filter(Boolean).at(-1) ?? "",
    [location]
  );
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [demoLink, setDemoLink] = useState<string>();
  const [busy, setBusy] = useState(false);

  const title =
    mode === "login"
      ? "Welcome back"
      : mode === "signup"
        ? "Create your account"
        : mode === "forgot"
          ? "Find your way back"
          : mode === "reset"
            ? "Choose a new password"
            : "Accept your invite";
  const description =
    mode === "login"
      ? "A calm place to know how your family is doing."
      : mode === "signup"
        ? "Start with the essentials. You can add family details when you are ready."
        : mode === "forgot"
          ? "Enter your email and we will show the next step for your reset."
          : mode === "reset"
            ? "Your new password will protect your family workspace."
            : "Set up your access to the Kaalaji workspace.";

  const clearFeedback = () => {
    setError("");
    setSuccess("");
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearFeedback();
    setBusy(true);
    try {
      if (mode === "login") {
        const result = await api.login({ email: email.trim(), password });
        setLocation(redirectFor(result));
      } else if (mode === "signup") {
        const result = await api.signup({
          name: name.trim(),
          email: email.trim(),
          password,
        });
        setLocation(redirectFor(result));
      } else if (mode === "forgot") {
        const result = await api.forgotPassword(email.trim());
        setDemoLink(result.demoLink);
        setSuccess(
          result.message ??
            "If that email is registered, reset instructions are on their way."
        );
      } else if (mode === "reset") {
        await api.resetPassword(token, password);
        setSuccess("Your password is updated. You can log in now.");
        setTimeout(() => setLocation("/login"), 600);
      } else {
        await api.invite(token, { name: name.trim(), password });
        setSuccess("Your invite is accepted. You can log in now.");
        setTimeout(() => setLocation("/login"), 600);
      }
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setBusy(false);
    }
  };

  const selectDemo = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword(DEMO_PASSWORD);
    setLocation("/login");
    clearFeedback();
  };

  return (
    <main className="auth-shell">
      <section className="auth-aside" aria-label="About Kaalaji">
        <div>
          <Logo />
          <h1>Know they&apos;re okay, every day.</h1>
          <p>
            Kaalaji brings check-ins, medicine reminders and human
            follow-through together for families living across distance.
          </p>
          <div className="auth-proof">
            <div className="auth-proof-item">
              <HeartHandshake size={20} aria-hidden="true" />
              <span>Your parent decides what is shared.</span>
            </div>
            <div className="auth-proof-item">
              <ShieldCheck size={20} aria-hidden="true" />
              <span>Not an emergency service. For urgent help, call 112.</span>
            </div>
          </div>
        </div>
        <div>
          <SafetyNotice />
          <div className="auth-footer">
            <Credit />
          </div>
        </div>
      </section>

      <section className="auth-panel" aria-labelledby="auth-title">
        <Logo small />
        <h2 id="auth-title">{title}</h2>
        <p>{description}</p>

        {error ? (
          <div className="auth-error" role="alert">
            {error}
          </div>
        ) : null}
        {success ? (
          <div className="auth-success" role="status">
            {success}
            {demoLink ? (
              <p>
                <Link to={demoLink}>Open demo password reset link</Link>
              </p>
            ) : null}
          </div>
        ) : null}

        <form className="auth-form" onSubmit={submit} noValidate>
          {mode === "signup" || mode === "invite" ? (
            <div className="auth-field">
              <label htmlFor="auth-name">Your name</label>
              <input
                id="auth-name"
                className="auth-input"
                autoComplete="name"
                value={name}
                onChange={event => setName(event.target.value)}
                required
              />
            </div>
          ) : null}

          {mode !== "reset" && mode !== "invite" ? (
            <div className="auth-field">
              <label htmlFor="auth-email">Email address</label>
              <input
                id="auth-email"
                className="auth-input"
                type="email"
                inputMode="email"
                autoComplete="email"
                value={email}
                onChange={event => setEmail(event.target.value)}
                required
              />
            </div>
          ) : null}

          {mode !== "forgot" ? (
            <div className="auth-field">
              <label htmlFor="auth-password">
                {mode === "reset" ? "New password" : "Password"}
              </label>
              <div className="auth-password">
                <input
                  id="auth-password"
                  className="auth-input"
                  type={showPassword ? "text" : "password"}
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  value={password}
                  onChange={event => setPassword(event.target.value)}
                  minLength={mode === "login" ? 1 : 10}
                  required
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword(value => !value)}
                >
                  {showPassword ? (
                    <EyeOff size={20} aria-hidden="true" />
                  ) : (
                    <Eye size={20} aria-hidden="true" />
                  )}
                </button>
              </div>
              {mode === "signup" || mode === "reset" || mode === "invite" ? (
                <small>{passwordHint(password)}</small>
              ) : null}
            </div>
          ) : null}

          {mode === "login" ? (
            <div className="auth-inline">
              <span />
              <button
                className="auth-link"
                type="button"
                onClick={() => {
                  clearFeedback();
                  setLocation("/forgot-password");
                }}
              >
                Forgot your password?
              </button>
            </div>
          ) : null}

          <button
            className="ws-button ws-button-primary auth-submit"
            type="submit"
            disabled={busy}
          >
            {busy
              ? "Working…"
              : mode === "login"
                ? "Log in"
                : mode === "signup"
                  ? "Create account"
                  : mode === "forgot"
                    ? "Send reset instructions"
                    : mode === "reset"
                      ? "Save new password"
                      : "Accept invite"}
            {!busy && <ArrowRight size={18} aria-hidden="true" />}
          </button>
        </form>

        {mode === "login" ? (
          <div className="auth-demo">
            <span className="auth-demo-title">
              Try a demo account · password Demo@12345
            </span>
            <div className="auth-demo-chips">
              {DEMO_ACCOUNTS.map(account => (
                <button
                  className="auth-chip"
                  type="button"
                  key={account.email}
                  onClick={() => selectDemo(account.email)}
                >
                  {account.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <p className="auth-switch">
          {mode === "login" ? (
            <>
              New to Kaalaji?{" "}
              <button
                className="auth-link"
                type="button"
                onClick={() => {
                  clearFeedback();
                  setLocation("/signup");
                }}
              >
                Create an account
              </button>
            </>
          ) : mode === "signup" ? (
            <>
              Already have an account?{" "}
              <button
                className="auth-link"
                type="button"
                onClick={() => {
                  clearFeedback();
                  setLocation("/login");
                }}
              >
                Log in
              </button>
            </>
          ) : (
            <button
              className="auth-link"
              type="button"
              onClick={() => {
                clearFeedback();
                setLocation("/login");
              }}
            >
              Back to log in
            </button>
          )}
        </p>
        <div className="auth-footer">
          <Credit />
        </div>
      </section>
    </main>
  );
}
