/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  BookOpen,
  Info,
  LogOut,
  MessageCircle,
  Settings,
  UserRound,
  Users,
} from "lucide-react";
import { Credit } from "@/components/Brand";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const ACCOUNT_LINKS = [
  { label: "Check-ins", path: "/app/checkins", icon: BookOpen },
  { label: "Messages", path: "/app/messages", icon: MessageCircle },
  { label: "Family and privacy", path: "/app/family", icon: Users },
  { label: "Settings", path: "/app/settings", icon: Settings },
  { label: "About Kaalaji", path: "/app/about", icon: Info },
] as const;

export function FamilyAccountMenu({
  name,
  currentPath,
  onNavigate,
  onLogout,
}: {
  name?: string;
  currentPath: string;
  onNavigate: (path: string) => void;
  onLogout: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function logout() {
    setError(null);
    setLoggingOut(true);
    try {
      await onLogout();
      setOpen(false);
    } catch {
      setError("We couldn't log you out. Please try again.");
    } finally {
      setLoggingOut(false);
    }
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          className="ws-icon-button"
          type="button"
          aria-label="Open family account menu"
        >
          <UserRound size={19} aria-hidden="true" />
        </button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Your family account</DialogTitle>
          <DialogDescription>
            {name ? `${name}, ` : ""}choose a page or manage your account.
          </DialogDescription>
        </DialogHeader>
        <nav className="ws-nav" aria-label="Family account navigation">
          {ACCOUNT_LINKS.map(({ label, path, icon: Icon }) => (
            <Link
              key={path}
              to={path}
              className="ws-nav-link"
              aria-current={
                currentPath === path || currentPath.startsWith(`${path}/`)
                  ? "page"
                  : undefined
              }
              onClick={event => {
                event.preventDefault();
                setOpen(false);
                onNavigate(path);
              }}
            >
              <Icon size={19} aria-hidden="true" />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
        {error ? <p role="alert">{error}</p> : null}
        <button
          className="ws-button ws-button-secondary"
          type="button"
          disabled={loggingOut}
          onClick={() => void logout()}
        >
          <LogOut size={17} aria-hidden="true" />
          {loggingOut ? "Logging out…" : "Log out"}
        </button>
        <Credit compact />
      </DialogContent>
    </Dialog>
  );
}

export function DemoWorkspaceBanner({ email }: { email?: string }) {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed || !email?.toLowerCase().endsWith(".demo")) return null;
  return (
    <section className="ws-demo-banner" aria-label="Demo workspace">
      <p>
        Demo workspace. Phone calls and messages are simulated; no real call is
        made.
      </p>
      <button
        className="ws-button ws-button-quiet"
        type="button"
        aria-label="Dismiss demo workspace notice"
        onClick={() => setDismissed(true)}
      >
        Dismiss
      </button>
    </section>
  );
}
