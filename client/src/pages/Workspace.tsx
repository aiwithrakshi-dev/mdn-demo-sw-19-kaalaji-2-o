/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import CareProfile from "@/components/CareProfile";
import PushSettings from "@/components/PushSettings";
import MemberSharing from "@/components/MemberSharing";
import ConsentOnboarding from "@/components/ConsentOnboarding";

import { Credit, Logo, SafetyNotice, WhatsAppButton } from "@/components/Brand";
import PrescriptionReview from "@/components/PrescriptionReview";
import { FamilyPeople, ParentSetup } from "@/pages/CareSetup";
import AdminPanel from "@/pages/AdminPanel";
import LeadConsole from "@/pages/LeadConsole";
import { APP_NAME, CREDIT } from "@shared/credits";
import {
  api,
  queryKeys,
  type Alert,
  type Booking,
  type Checkin,
  type Family,
  type Medicine,
  type Need,
  type Senior,
  type WorkspaceState,
} from "@/lib/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Bell,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock3,
  FileDown,
  Heart,
  Home,
  Info,
  Leaf,
  LogOut,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Moon,
  Phone,
  Pill,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Sun,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  FamilyAccountMenu,
  DemoWorkspaceBanner,
} from "@/components/FamilyAccountMenu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import "@/styles/workspace.css";

const FAMILY_NAV = [
  { label: "Today", path: "/app", icon: Home },
  { label: "Alerts", path: "/app/alerts", icon: Bell },
  { label: "Medicines", path: "/app/medicines", icon: Pill },
  { label: "Needs", path: "/app/needs", icon: ClipboardList },
  { label: "Reports", path: "/app/reports", icon: BookOpen },
] as const;
const CONSOLE_NAV = [
  { label: "Queues", path: "/console", icon: Bell },
  { label: "Families", path: "/console/families", icon: Users },
  { label: "Calls", path: "/console/calls", icon: Phone },
  { label: "Vendors", path: "/console/vendors", icon: Stethoscope },
  { label: "Bookings", path: "/console/bookings", icon: CalendarDays },
  { label: "Reports", path: "/console/reports", icon: BookOpen },
  { label: "Activity", path: "/console/activity", icon: Activity },
  { label: "Design system", path: "/console/design-system", icon: Sparkles },
  { label: "About", path: "/console/about", icon: Info },
] as const;
const VENDOR_NAV = [
  { label: "Requests", path: "/vendor", icon: ClipboardList },
  { label: "Bookings", path: "/vendor/bookings", icon: CalendarDays },
  { label: "Profile", path: "/vendor/profile", icon: UserRound },
] as const;
const ADMIN_NAV = [
  { label: "Overview", path: "/admin", icon: Home },
  { label: "Plans", path: "/admin/plans", icon: ClipboardList },
  { label: "Scripts", path: "/admin/scripts", icon: MessageCircle },
  { label: "Watermark", path: "/admin/watermark", icon: ShieldCheck },
  { label: "System", path: "/admin/system", icon: Settings },
] as const;
const LEAD_NAV_ITEM = {
  label: "Lead management",
  path: "/console/lead",
  icon: Users,
} as const;

const IST_TIME_ZONE = "Asia/Kolkata";
function formatDate(value?: string, timeZone?: string) {
  if (!value) return "No date yet";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const zone = timeZone || IST_TIME_ZONE;
  const local = new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: zone,
  }).format(date);
  if (zone === IST_TIME_ZONE) return `${local} IST`;
  const ist = new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: IST_TIME_ZONE,
  }).format(date);
  return `${local} · IST ${ist}`;
}
function formatTime(value?: string, timeZone?: string) {
  if (!value) return "Time not set";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const zone = timeZone || IST_TIME_ZONE;
  const local = new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
    timeZone: zone,
  }).format(date);
  if (zone === IST_TIME_ZONE) return `${local} IST`;
  const ist = new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: IST_TIME_ZONE,
  }).format(date);
  return `${local} · IST ${ist}`;
}
function relative(value?: string) {
  return formatDate(value);
}
function languageLabel(language?: string) {
  const normalized = (language ?? "").toLowerCase();
  if (
    normalized === "kn" ||
    normalized.includes("kannada") ||
    normalized.includes("kann")
  )
    return "ಕನ್ನಡ (Kannada)";
  if (normalized === "hi" || normalized.includes("hindi"))
    return "हिन्दी (Hindi)";
  if (normalized === "en" || normalized.includes("english")) return "English";
  return language ?? "Preferred language not set";
}
function areaLabel(area?: string) {
  const normalized = (area ?? "").toLowerCase();
  if (normalized === "hassan") return "ಹಾಸನ";
  if (normalized === "mysore" || normalized === "mysuru") return "ಮೈಸೂರು";
  return area ?? "Your parent";
}
function initials(name?: string) {
  return (name ?? "K")
    .split(" ")
    .map(part => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}
function slugFor(senior?: Senior) {
  return senior?.slug ?? senior?.id ?? "";
}
function coordinatorName(senior?: Senior) {
  if (!senior?.coordinator) return "Assigned care team";
  return typeof senior.coordinator === "string"
    ? senior.coordinator
    : (senior.coordinator.name ?? "Assigned care team");
}
function toneFor(value?: string) {
  const normalized = (value ?? "").toLowerCase();
  if (normalized.includes("urgent")) return "ws-status-urgent";
  if (normalized.includes("high")) return "ws-status-high";
  if (normalized.includes("watch") || normalized.includes("miss"))
    return "ws-status-watch";
  if (
    normalized.includes("good") ||
    normalized.includes("taken") ||
    normalized.includes("complete") ||
    normalized.includes("accept")
  )
    return "ws-status-good";
  if (normalized.includes("info") || normalized.includes("request"))
    return "ws-status-info";
  return "";
}
function statusText(value?: string) {
  return (value ?? "Open")
    .replaceAll("_", " ")
    .replace(/\b\w/g, char => char.toUpperCase());
}
function familySeniorsFor(state: WorkspaceState, userFamilyId?: string) {
  return state.seniors.filter(
    senior => !userFamilyId || senior.familyId === userFamilyId
  );
}
function seniorFor(
  state: WorkspaceState,
  userFamilyId?: string,
  selectedId?: string
) {
  const seniors = familySeniorsFor(state, userFamilyId);
  return (
    seniors.find(senior => senior.id === selectedId) ?? seniors[1] ?? seniors[0]
  );
}
function familyFor(state: WorkspaceState, familyId?: string) {
  return (
    state.families.find(family => family.id === familyId) ?? state.families[0]
  );
}
function roleLabel(role?: string) {
  if (role === "lead" || role === "coordinator_lead") return "Coordinator lead";
  if (role === "platform_admin" || role === "admin") return "Platform admin";
  if (role === "family_admin") return "Family admin";
  if (role === "platformadmin") return "Platform admin";
  if (role === "family_member" || role === "member" || !role)
    return "Family member";
  return statusText(role);
}

function navForRole(role?: string) {
  if (role === "vendor") return VENDOR_NAV;
  if (role === "admin" || role === "platform_admin" || role === "platformadmin")
    return ADMIN_NAV;
  if (role === "lead" || role === "coordinator_lead")
    return [...CONSOLE_NAV, LEAD_NAV_ITEM];
  if (role === "coordinator" || role === "lead" || role === "coordinator_lead")
    return CONSOLE_NAV;
  return FAMILY_NAV;
}
function activePath(current: string, path: string) {
  return current === path || (path !== "/app" && current.startsWith(path));
}
function roleScope(role?: string) {
  if (role === "vendor") return "vendor";
  if (role === "admin" || role === "platform_admin" || role === "platformadmin")
    return "admin";
  if (role === "coordinator" || role === "lead" || role === "coordinator_lead")
    return "console";
  return "family";
}
function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}
function MutationError({ error }: { error: unknown }) {
  return error ? (
    <div className="ws-error" role="alert">
      <AlertCircle size={20} aria-hidden="true" />
      <p>
        {errorMessage(
          error,
          "That change could not be saved. Please try again."
        )}
      </p>
    </div>
  ) : null;
}
function ForbiddenView({ requested }: { requested: string }) {
  return (
    <div className="workspace-shell">
      <main className="ws-main">
        <div className="ws-error" role="alert">
          <ShieldCheck size={24} aria-hidden="true" />
          <h1>403 · Not available for this role</h1>
          <p>
            This {requested} workspace is restricted to the assigned care role.
            Use the navigation from your own workspace instead.
          </p>
          <Link
            className="ws-button ws-button-secondary ws-button-small"
            to="/app"
          >
            Go to family workspace
          </Link>
          <div className="ws-credit">
            <Credit />
          </div>
        </div>
      </main>
    </div>
  );
}
function ParentSelector({
  seniors,
  selectedId,
  onChange,
}: {
  seniors: Senior[];
  selectedId?: string;
  onChange: (id: string) => void;
}) {
  if (seniors.length < 2) return null;
  return (
    <div className="ws-parent-selector">
      <label htmlFor="family-parent">Viewing parent</label>
      <select
        id="family-parent"
        className="ws-select"
        value={selectedId ?? seniors[0].id}
        onChange={event => onChange(event.target.value)}
      >
        {seniors.map(parent => (
          <option value={parent.id} key={parent.id}>
            {parent.name}
          </option>
        ))}
      </select>
    </div>
  );
}

function LoadingState() {
  return (
    <div className="ws-skeleton" aria-busy="true" aria-label="Loading Kaalaji">
      <div className="ws-skeleton-line short" />
      <div className="ws-skeleton-line large" />
      <div className="ws-grid ws-grid-2">
        <div className="ws-skeleton-line large" />
        <div className="ws-skeleton-line large" />
      </div>
      <div className="ws-credit">
        <Credit />
      </div>
    </div>
  );
}
function EmptyState({
  title,
  body,
  action,
  onAction,
}: {
  title: string;
  body: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <div className="ws-empty">
      <Leaf size={24} aria-hidden="true" />
      <h3>{title}</h3>
      <p>{body}</p>
      {action && onAction ? (
        <button
          className="ws-button ws-button-secondary ws-button-small"
          type="button"
          onClick={onAction}
        >
          {action}
          <ArrowRight size={16} aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
function ErrorState({
  message,
  retry,
}: {
  message: string;
  retry: () => void;
}) {
  return (
    <div className="ws-error" role="alert">
      <AlertCircle size={24} aria-hidden="true" />
      <h2>We couldn&apos;t load this view</h2>
      <p>{message}</p>
      <button
        className="ws-button ws-button-secondary ws-button-small"
        type="button"
        onClick={retry}
      >
        <RefreshCw size={16} aria-hidden="true" />
        Try again
      </button>
      <div className="ws-credit">
        <Credit />
      </div>
    </div>
  );
}
function Status({ value }: { value?: string }) {
  return (
    <span className={`ws-status ${toneFor(value)}`}>{statusText(value)}</span>
  );
}
function Mood({ mood, reason }: { mood?: string; reason?: string }) {
  const normalized = (mood ?? "").toLowerCase();
  const Icon = normalized.includes("low")
    ? Moon
    : normalized.includes("okay")
      ? Clock3
      : Sun;
  return (
    <span className={`ws-mood ws-mood-${normalized || "good"}`}>
      <Icon size={17} aria-hidden="true" />
      Mood: {statusText(mood ?? "Not recorded")}
      {reason ? ` · “${reason}”` : ""}
    </span>
  );
}
function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="ws-page-head">
      <div>
        <h1>{title}</h1>
        {description ? <p>{description}</p> : null}
      </div>
      {actions ? <div className="ws-page-head-actions">{actions}</div> : null}
    </div>
  );
}
function NavLink({
  item,
  current,
  onNavigate,
}: {
  item: { label: string; path: string; icon: typeof Home };
  current: string;
  onNavigate?: () => void;
}) {
  const Icon = item.icon;
  return (
    <Link
      className="ws-nav-link"
      data-active={activePath(current, item.path)}
      to={item.path}
      onClick={() => onNavigate?.()}
    >
      <Icon size={19} aria-hidden="true" />
      <span>{item.label}</span>
    </Link>
  );
}

function Shell({
  state,
  location,
  setLocation,
  familySelector,
  children,
}: {
  state: WorkspaceState;
  location: string;
  setLocation: (path: string) => void;
  familySelector?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const nav = navForRole(state.user?.role);
  const isFamily = roleScope(state.user?.role) === "family";
  const user = state.user;
  return (
    <div className="workspace-shell">
      <div className="ws-layout">
        <aside className="ws-sidebar" aria-label="Primary navigation">
          <div className="ws-brand">
            <Logo small />
            <div className="ws-brand-copy">
              <strong>Kaalaji</strong>
              <span>{isFamily ? "Family care" : roleLabel(user?.role)}</span>
            </div>
          </div>
          <div className="ws-nav">
            <span className="ws-nav-label">Workspace</span>
            {nav.map(item => (
              <NavLink item={item} current={location} key={item.path} />
            ))}
          </div>
          <div className="ws-sidebar-footer">
            <SafetyNotice />
            <div className="ws-user-chip">
              <div className="ws-avatar" aria-hidden="true">
                {initials(user?.name)}
              </div>
              <div className="ws-user-text">
                <strong>{user?.name ?? "Kaalaji user"}</strong>
                <span>{user?.email ?? "Connected workspace"}</span>
              </div>
            </div>
            <div className="ws-credit">
              <Credit />
            </div>
          </div>
        </aside>
        <section className="ws-content">
          <header className="ws-topbar" data-family={isFamily}>
            <div className="ws-mobile-brand">
              <Logo small />
              <strong>{user?.name ?? "Kaalaji"}</strong>
            </div>
            <div className="ws-topbar-title">
              <p className="ws-eyebrow">
                {isFamily ? "Your family workspace" : roleLabel(user?.role)}
              </p>
              <p className="ws-shell-title">
                {isFamily
                  ? "Care, across the distance"
                  : "A steady view of what needs care"}
              </p>
            </div>
            {familySelector ? (
              <div className="ws-topbar-family-selector">{familySelector}</div>
            ) : null}
            <div className="ws-top-actions">
              <button
                className="ws-menu-button"
                type="button"
                aria-label="Open navigation"
                aria-expanded={mobileOpen}
                onClick={() => setMobileOpen(value => !value)}
              >
                <Menu size={21} aria-hidden="true" />
              </button>
              <button
                className="ws-icon-button"
                type="button"
                aria-label="Open notifications"
                onClick={() =>
                  setLocation(isFamily ? "/app/alerts" : "/console")
                }
              >
                <Bell size={19} aria-hidden="true" />
              </button>
              {isFamily ? (
                <FamilyAccountMenu
                  name={user?.name}
                  currentPath={location}
                  onNavigate={setLocation}
                  onLogout={async () => {
                    await api.logout();
                    setLocation("/login");
                  }}
                />
              ) : (
                <div className="ws-avatar" aria-label={user?.name ?? "Account"}>
                  {initials(user?.name)}
                </div>
              )}
            </div>
          </header>
          {mobileOpen ? (
            <div className="ws-card ws-mobile-menu">
              <div className="ws-nav">
                {nav.map(item => (
                  <NavLink
                    item={item}
                    current={location}
                    onNavigate={() => setMobileOpen(false)}
                    key={item.path}
                  />
                ))}
              </div>
              <button
                className="ws-button ws-button-quiet"
                type="button"
                onClick={() => api.logout().then(() => setLocation("/login"))}
              >
                <LogOut size={17} aria-hidden="true" />
                Log out
              </button>
            </div>
          ) : null}
          <main className={`ws-main ${isFamily ? "ws-family-main" : ""}`}>
            <DemoWorkspaceBanner email={user?.email} />
            {children}
            <div className="ws-mobile-footer">
              <SafetyNotice />
              <Credit compact />
            </div>
          </main>
        </section>
      </div>
      {isFamily ? (
        <nav className="ws-mobile-nav" aria-label="Family navigation">
          {FAMILY_NAV.map(item => (
            <NavLink item={item} current={location} key={item.path} />
          ))}
        </nav>
      ) : null}
    </div>
  );
}

function TodayView({
  state,
  senior,
  setLocation,
}: {
  state: WorkspaceState;
  senior?: Senior;
  setLocation: (path: string) => void;
}) {
  const checkin = state.checkins
    .filter(item => item.seniorId === senior?.id)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0];
  const medicines = state.medicines.filter(
    item => item.seniorId === senior?.id
  );
  const medicineIds = new Set(medicines.map(item => item.id));
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const doses = state.doses.filter(
    item =>
      medicineIds.has(item.medicineId) &&
      (!item.scheduledAt ||
        new Date(item.scheduledAt).getTime() >= sevenDaysAgo)
  );
  const alerts = state.alerts.filter(
    item => item.seniorId === senior?.id && item.status !== "resolved"
  );
  const bookings = state.bookings.filter(item => item.seniorId === senior?.id);
  const taken = doses.filter(item => item.status === "taken").length;
  const total = Math.max(
    doses.length,
    medicines.reduce(
      (count, medicine) => count + (medicine.times?.length ?? 0) * 7,
      0
    )
  );
  const timeline: Array<{ title: string; detail: string; time?: string }> = [];
  if (checkin)
    timeline.push({
      title: "Daily check-in",
      detail: `${statusText(checkin.mood ?? "Okay")} mood${checkin.message ? ` · ${checkin.message}` : ""}`,
      time: checkin.createdAt,
    });
  medicines.slice(0, 3).forEach(medicine =>
    timeline.push({
      title: medicine.name,
      detail: medicine.instructions ?? "Reminder scheduled",
      time: medicine.times?.[0],
    })
  );
  if (!senior)
    return (
      <EmptyState
        title="Your family is getting ready"
        body="A parent profile will appear here once your coordinator connects the family."
      />
    );
  return (
    <>
      <PageHeader
        title={`Today with ${senior.name}`}
        description={`${areaLabel(senior.area)} · ${languageLabel(senior.language)}`}
        actions={
          <>
            <button
              className="ws-button ws-button-secondary ws-button-small"
              type="button"
              onClick={() => setLocation("/app/messages")}
            >
              <MessageCircle size={16} aria-hidden="true" />
              Message
            </button>
            <button
              className="ws-button ws-button-primary ws-button-small"
              type="button"
              onClick={() => setLocation("/app/needs")}
            >
              <Plus size={16} aria-hidden="true" />
              Ask for help
            </button>
          </>
        }
      />
      {alerts.length ? (
        <div className="ws-notice">
          <AlertTriangle size={20} color="var(--ws-high)" aria-hidden="true" />
          <p>
            <strong>
              {alerts.length} care update{alerts.length === 1 ? "" : "s"} need a
              look.
            </strong>{" "}
            Your coordinator is following up.{" "}
            <button
              className="auth-link"
              type="button"
              onClick={() => setLocation("/app/alerts")}
            >
              Review alerts
            </button>
          </p>
        </div>
      ) : null}
      <section className="ws-section">
        <article className="ws-card ws-hero-card">
          <div className="ws-hero-top">
            <div>
              <div className="ws-eyebrow">
                {checkin
                  ? `Checked in ${formatDate(checkin.createdAt, state.user?.timeZone)} at ${formatTime(checkin.createdAt, state.user?.timeZone)}`
                  : "Today's care window"}
              </div>
              <h2>
                {checkin
                  ? `${senior.name} is feeling ${checkin.mood ?? "okay"} today.`
                  : `${senior.name} has a gentle check-in ahead.`}
              </h2>
              <div className="ws-hero-detail">
                <span>
                  <strong>
                    {senior.callWindow ? "Care window" : "Coordinator"}:
                  </strong>{" "}
                  {typeof senior.callWindow === "string"
                    ? senior.callWindow
                    : senior.callWindow
                      ? `${senior.callWindow.start ?? ""}–${senior.callWindow.end ?? ""}`
                      : coordinatorName(senior)}
                </span>
                {checkin ? (
                  <Mood mood={checkin.mood} reason={checkin.moodReason} />
                ) : (
                  <span>We&apos;ll keep you posted.</span>
                )}
              </div>
            </div>
            <div
              className="ws-window"
              role="img"
              aria-label={checkin ? "Check-in complete" : "Check-in pending"}
            >
              <Home aria-hidden="true" />
            </div>
          </div>
        </article>
      </section>
      <section className="ws-section ws-grid ws-grid-2">
        <article className="ws-card">
          <div className="ws-card-head">
            <div>
              <h3>Medicines</h3>
              <p>
                {taken} of {total || "the day's"} doses logged this week
              </p>
            </div>
            <Pill size={22} color="var(--ws-primary)" aria-hidden="true" />
          </div>
          <div className="ws-metric-bar" style={{ marginTop: 18 }}>
            <span
              style={{
                width: `${total ? Math.min(100, Math.round((taken / total) * 100)) : 0}%`,
              }}
            />
          </div>
          <div className="ws-actions">
            <button
              className="ws-button ws-button-secondary ws-button-small"
              type="button"
              onClick={() => setLocation("/app/medicines")}
            >
              See medicines
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>
        </article>
        <article className="ws-card">
          <div className="ws-card-head">
            <div>
              <h3>Message from home</h3>
              <p>
                {checkin?.message
                  ? "Shared in today's check-in"
                  : "Nothing new to share"}
              </p>
            </div>
            <MessageCircle
              size={22}
              color="var(--ws-primary)"
              aria-hidden="true"
            />
          </div>
          {checkin?.message ? (
            <div className="ws-quote" style={{ marginTop: 16 }}>
              <p>“{checkin.message}”</p>
              <small>From {senior.name}</small>
            </div>
          ) : (
            <EmptyState
              title="A quiet day is okay"
              body="Messages from the next check-in will appear here."
            />
          )}
        </article>
      </section>
      <section className="ws-section ws-grid ws-grid-2">
        <article className="ws-card">
          <div className="ws-section-title">
            <h2>Care timeline</h2>
            <span className="ws-eyebrow">Today</span>
          </div>
          {timeline.length ? (
            <div className="ws-timeline" style={{ marginTop: 18 }}>
              {timeline.map((item, index) => (
                <div
                  className="ws-timeline-item"
                  key={`${item.title}-${index}`}
                >
                  <span className="ws-timeline-dot" />
                  <div className="ws-timeline-copy">
                    <strong>{item.title}</strong>
                    <p>{item.detail}</p>
                    <span className="ws-timeline-time">
                      {item.time
                        ? formatTime(item.time, state.user?.timeZone)
                        : "Scheduled"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="Your timeline will grow here"
              body="Check-ins, reminders and bookings will be shown in order."
            />
          )}
        </article>
        <article className="ws-card">
          <div className="ws-section-title">
            <h2>Bookings</h2>
            <button
              className="ws-button ws-button-quiet ws-button-small"
              type="button"
              onClick={() => setLocation("/app/needs")}
            >
              Manage
            </button>
          </div>
          {bookings.length ? (
            <ul className="ws-list" style={{ marginTop: 16 }}>
              {bookings.slice(0, 3).map(booking => (
                <li className="ws-list-item" key={booking.id}>
                  <div className="ws-list-copy">
                    <strong>{booking.service ?? "Care visit"}</strong>
                    <span>{booking.slot ?? "Slot to be confirmed"}</span>
                  </div>
                  <Status value={booking.status} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              title="No visits booked"
              body="Request a nurse, lab collection, driver or another local service when you need one."
              action="Request help"
              onAction={() => setLocation("/app/needs")}
            />
          )}
        </article>
      </section>
    </>
  );
}

function AlertsView({
  state,
  senior,
}: {
  state: WorkspaceState;
  senior?: Senior;
}) {
  const client = useQueryClient();
  const [resolveId, setResolveId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<unknown>(null);
  const alerts = state.alerts.filter(
    item => !senior || item.seniorId === senior.id
  );
  const acknowledge = useMutation({
    mutationFn: api.acknowledgeAlert,
    onSuccess: () => {
      client.invalidateQueries({ queryKey: queryKeys.state });
      setError(null);
    },
    onError: setError,
  });
  const resolve = useMutation({
    mutationFn: ({ id, note: resolution }: { id: string; note: string }) =>
      api.resolveAlert(id, resolution),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: queryKeys.state });
      setResolveId(null);
      setNote("");
      setError(null);
    },
    onError: setError,
  });
  const selected = alerts.find(alert => alert.id === resolveId);
  return (
    <>
      <PageHeader
        title="Alerts"
        description="Updates that need a person, with the next step visible."
      />
      {error ? <MutationError error={error} /> : null}
      {alerts.length ? (
        <div className="ws-section">
          {alerts.map(alert => (
            <article className="ws-card" key={alert.id}>
              {alert.level === "urgent" ? <SafetyNotice /> : null}
              <div className="ws-card-head">
                <div>
                  <div className="ws-card-meta">
                    <Status value={alert.level} />
                    <span>
                      {formatDate(alert.createdAt, state.user?.timeZone)}
                    </span>
                  </div>
                  <h3 style={{ marginTop: 9 }}>{alert.summary}</h3>
                  <p>
                    {senior?.name ??
                      state.seniors.find(item => item.id === alert.seniorId)
                        ?.name ??
                      "Family member"}
                  </p>
                </div>
                <AlertTriangle
                  size={23}
                  color={
                    alert.level === "urgent"
                      ? "var(--ws-urgent)"
                      : "var(--ws-high)"
                  }
                  aria-hidden="true"
                />
              </div>
              {alert.steps?.length ? (
                <div className="ws-alert-chain">
                  {alert.steps.map((step, index) => (
                    <div
                      className="ws-chain-step"
                      key={`${step.name}-${index}`}
                    >
                      <span>{index + 1}</span>
                      <strong>{step.name}</strong>
                      <small>
                        {step.acknowledgedAt
                          ? `Acknowledged ${formatTime(step.acknowledgedAt, state.user?.timeZone)}`
                          : (step.channel ?? "Notified")}
                      </small>
                    </div>
                  ))}
                </div>
              ) : null}
              <div className="ws-actions">
                {alert.status === "open" ? (
                  <button
                    className="ws-button ws-button-secondary ws-button-small"
                    type="button"
                    disabled={acknowledge.isPending}
                    onClick={() => acknowledge.mutate(alert.id)}
                  >
                    {acknowledge.isPending ? "Acknowledging…" : "Acknowledge"}
                  </button>
                ) : null}
                {alert.status !== "resolved" ? (
                  <button
                    className="ws-button ws-button-primary ws-button-small"
                    type="button"
                    onClick={() => setResolveId(alert.id)}
                  >
                    Add resolution note
                  </button>
                ) : (
                  <Status value="resolved" />
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="ws-card">
          <EmptyState
            title="No open alerts"
            body="You are all caught up. If anything needs attention, it will appear here with a clear next step."
          />
        </div>
      )}
      <Dialog
        open={Boolean(selected)}
        onOpenChange={open => {
          if (!open) setResolveId(null);
        }}
      >
        <DialogContent className="ws-dialog-content">
          <DialogHeader>
            <DialogTitle className="ws-dialog-title">
              Resolve this alert
            </DialogTitle>
            <DialogDescription className="ws-dialog-description">
              A short note keeps the care history clear for the family and
              coordinator.
            </DialogDescription>
          </DialogHeader>
          <div className="ws-form">
            <div className="ws-field">
              <label htmlFor="resolution-note">Resolution note</label>
              <textarea
                id="resolution-note"
                className="ws-textarea"
                value={note}
                onChange={event => setNote(event.target.value)}
                placeholder="What happened next?"
              />
            </div>
          </div>
          <DialogFooter>
            <button
              className="ws-button ws-button-secondary"
              type="button"
              onClick={() => setResolveId(null)}
            >
              Keep open
            </button>
            <button
              className="ws-button ws-button-primary"
              type="button"
              disabled={!note.trim() || resolve.isPending}
              onClick={() =>
                selected &&
                resolve.mutate({ id: selected.id, note: note.trim() })
              }
            >
              {resolve.isPending ? "Saving…" : "Resolve alert"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function doseDateKey(value?: string) {
  return value ? new Date(value).toISOString().slice(0, 10) : "";
}
function DoseGrid({
  medicines,
  doses,
  timeZone,
}: {
  medicines: Medicine[];
  doses: WorkspaceState["doses"];
  timeZone?: string;
}) {
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() - (6 - index));
    return date;
  });
  const dayLabel = (date: Date) =>
    new Intl.DateTimeFormat(undefined, {
      weekday: "short",
      day: "numeric",
      timeZone: timeZone || IST_TIME_ZONE,
    }).format(date);
  return (
    <section
      className="ws-card ws-dose-card"
      tabIndex={0}
      aria-label="Scrollable medicine dose history"
    >
      <div className="ws-section-title">
        <div>
          <h2>Last 7 days</h2>
          <p>Each dose is shown in words, not just colour.</p>
        </div>
        <Pill size={21} color="var(--ws-primary)" aria-hidden="true" />
      </div>
      <div
        className="ws-dose-grid"
        role="table"
        aria-label="Medicine doses for the last seven days"
      >
        <div className="ws-dose-row ws-dose-header" role="row">
          <span role="columnheader">Medicine</span>
          {days.map(day => (
            <span role="columnheader" key={day.toISOString()}>
              {dayLabel(day)}
            </span>
          ))}
        </div>
        {medicines.map(medicine => (
          <div className="ws-dose-row" role="row" key={medicine.id}>
            <strong role="rowheader">{medicine.name}</strong>
            {days.map(day => {
              const key = doseDateKey(day.toISOString());
              const dose = doses
                .filter(
                  item =>
                    item.medicineId === medicine.id &&
                    doseDateKey(item.scheduledAt) === key
                )
                .sort((a, b) =>
                  String(b.scheduledAt ?? b.id).localeCompare(
                    String(a.scheduledAt ?? a.id)
                  )
                )
                .at(0);
              const word =
                dose?.status === "taken"
                  ? "Taken"
                  : dose?.status === "missed"
                    ? "Missed"
                    : dose?.status === "unsure"
                      ? "Unsure"
                      : "Not logged";
              return (
                <span
                  className={`ws-dose-cell ${dose ? `ws-dose-${dose.status}` : "ws-dose-empty"}`}
                  key={`${medicine.id}-${key}`}
                >
                  {word}
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}
function MedicinesView({
  state,
  senior,
  role = "family",
}: {
  state: WorkspaceState;
  senior?: Senior;
  role?: string;
}) {
  const client = useQueryClient();
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<Medicine | null>(null);
  const [error, setError] = useState<unknown>(null);
  const medicines = state.medicines.filter(
    item => !senior || item.seniorId === senior.id
  );
  const medicineIds = new Set(medicines.map(medicine => medicine.id));
  const doses = state.doses.filter(dose => medicineIds.has(dose.medicineId));
  const medicineShared =
    !["family", "family_admin", "family_member", "member"].includes(role) ||
    senior?.consent?.medicines === true;
  const canEditPrescription =
    !["member", "family_member"].includes(role) && medicineShared;
  const addMedicine = useMutation({
    mutationFn: api.addMedicine,
    onSuccess: () => {
      client.invalidateQueries({ queryKey: queryKeys.state });
      setAddOpen(false);
      setError(null);
    },
    onError: setError,
  });
  const updateMedicine = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<Medicine> }) =>
      api.updateMedicine(id, body),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: queryKeys.state });
      setEditing(null);
      setError(null);
    },
    onError: setError,
  });
  const logDose = useMutation({
    mutationFn: api.logDose,
    onSuccess: () => {
      client.invalidateQueries({ queryKey: queryKeys.state });
      setError(null);
    },
    onError: setError,
  });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!senior || !canEditPrescription) return;
    const data = new FormData(event.currentTarget);
    addMedicine.mutate({
      seniorId: senior.id,
      name: String(data.get("name") ?? "").trim(),
      strength: String(data.get("strength") ?? "").trim(),
      instructions: String(data.get("instructions") ?? "").trim(),
      times: String(data.get("times") ?? "")
        .split(",")
        .map(value => value.trim())
        .filter(Boolean),
      stock: Number(data.get("stock") ?? 0),
      critical: data.get("critical") === "on",
    });
  };
  const submitEdit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editing || !canEditPrescription) return;
    const data = new FormData(event.currentTarget);
    updateMedicine.mutate({
      id: editing.id,
      body: {
        name: String(data.get("name") ?? "").trim(),
        strength: String(data.get("strength") ?? "").trim(),
        instructions: String(data.get("instructions") ?? "").trim(),
        times: String(data.get("times") ?? "")
          .split(",")
          .map(value => value.trim())
          .filter(Boolean),
        stock: Number(data.get("stock") ?? 0),
        critical: data.get("critical") === "on",
      },
    });
  };
  return (
    <>
      <PageHeader
        title="Medicines"
        description="Kaalaji reminds; your doctor decides. Nothing is changed without you."
        actions={
          canEditPrescription ? (
            <button
              className="ws-button ws-button-primary ws-button-small"
              type="button"
              onClick={() => setAddOpen(true)}
              disabled={!senior}
            >
              <Plus size={17} aria-hidden="true" />
              Add medicine
            </button>
          ) : undefined
        }
      />
      {error ? <MutationError error={error} /> : null}
      {!medicineShared && senior ? (
        <p className="ws-card-meta" role="note">
          Your parent has chosen not to share medicine information with you.
          Your coordinator can help.
        </p>
      ) : null}
      {medicines.length ? (
        <>
          <DoseGrid
            medicines={medicines}
            doses={doses}
            timeZone={state.user?.timeZone}
          />
          <div className="ws-section">
            {medicines.map(medicine => {
              const medicineDoses = doses.filter(
                dose => dose.medicineId === medicine.id
              );
              const latest = medicineDoses[medicineDoses.length - 1];
              return (
                <article className="ws-card" key={medicine.id}>
                  <div className="ws-card-head">
                    <div>
                      <h3>
                        {medicine.name}
                        {medicine.critical ? " · Critical" : ""}
                      </h3>
                      <p>
                        {[medicine.strength, medicine.instructions]
                          .filter(Boolean)
                          .join(" · ") ||
                          "Follow the prescription instructions."}
                      </p>
                    </div>
                    <Pill
                      size={23}
                      color="var(--ws-primary)"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="ws-card-meta">
                    <span>
                      {medicine.times?.length
                        ? `Reminder ${medicine.times.join(" · ")}`
                        : "Time not set"}
                    </span>
                    {typeof medicine.stock === "number" ? (
                      <span>{medicine.stock} left</span>
                    ) : null}
                    {latest ? <Status value={latest.status} /> : null}
                  </div>
                  <div
                    className="ws-actions"
                    hidden={state.user?.role === "family_member"}
                  >
                    <button
                      className="ws-button ws-button-primary ws-button-small"
                      type="button"
                      disabled={logDose.isPending}
                      onClick={() =>
                        logDose.mutate({
                          medicineId: medicine.id,
                          status: "taken",
                        })
                      }
                    >
                      <Check size={17} aria-hidden="true" />
                      Log taken
                    </button>
                    <button
                      className="ws-button ws-button-secondary ws-button-small"
                      type="button"
                      disabled={logDose.isPending}
                      onClick={() =>
                        logDose.mutate({
                          medicineId: medicine.id,
                          status: "unsure",
                        })
                      }
                    >
                      Not sure
                    </button>
                    <button
                      className="ws-button ws-button-secondary ws-button-small"
                      type="button"
                      disabled={logDose.isPending}
                      onClick={() =>
                        logDose.mutate({
                          medicineId: medicine.id,
                          status: "missed",
                        })
                      }
                    >
                      Missed
                    </button>
                    {canEditPrescription ? (
                      <button
                        className="ws-button ws-button-quiet ws-button-small"
                        type="button"
                        onClick={() => setEditing(medicine)}
                      >
                        Edit prescription
                      </button>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        </>
      ) : (
        <div className="ws-card">
          <EmptyState
            title="No medicines added yet"
            body="Add the medicine exactly as it appears on the prescription. Kaalaji will only remind and record."
            action={
              canEditPrescription && senior
                ? "Add the first medicine"
                : undefined
            }
            onAction={() => setAddOpen(true)}
          />
        </div>
      )}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="ws-dialog-content">
          <DialogHeader>
            <DialogTitle className="ws-dialog-title">
              Add a medicine
            </DialogTitle>
            <DialogDescription className="ws-dialog-description">
              Enter it as written on the prescription. You can edit it later.
            </DialogDescription>
          </DialogHeader>
          <form className="ws-form" onSubmit={submit}>
            <div className="ws-field">
              <label htmlFor="medicine-name">Medicine name</label>
              <input
                id="medicine-name"
                name="name"
                className="ws-input"
                required
              />
            </div>
            <div className="ws-form-grid">
              <div className="ws-field">
                <label htmlFor="medicine-strength">Strength</label>
                <input
                  id="medicine-strength"
                  name="strength"
                  className="ws-input"
                  placeholder="e.g. 5 mg"
                  required
                />
              </div>
              <div className="ws-field">
                <label htmlFor="medicine-stock">Stock left</label>
                <input
                  id="medicine-stock"
                  name="stock"
                  className="ws-input"
                  type="number"
                  min="0"
                  inputMode="numeric"
                />
              </div>
            </div>
            <div className="ws-field">
              <label htmlFor="medicine-times">Reminder times</label>
              <input
                id="medicine-times"
                name="times"
                className="ws-input"
                placeholder="e.g. 08:00, 20:00"
              />
              <small>Separate more than one time with commas.</small>
            </div>
            <div className="ws-field">
              <label htmlFor="medicine-instructions">Instructions</label>
              <textarea
                id="medicine-instructions"
                name="instructions"
                className="ws-textarea"
                placeholder="As written on the prescription"
                required
              />
            </div>
            <label className="ws-consent">
              <span>Mark as critical medicine</span>
              <input name="critical" type="checkbox" />
            </label>
            <DialogFooter>
              <button
                className="ws-button ws-button-secondary"
                type="button"
                onClick={() => setAddOpen(false)}
              >
                Cancel
              </button>
              <button
                className="ws-button ws-button-primary"
                type="submit"
                disabled={addMedicine.isPending}
              >
                {addMedicine.isPending ? "Saving…" : "Save medicine"}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog
        open={Boolean(editing)}
        onOpenChange={open => {
          if (!open) setEditing(null);
        }}
      >
        <DialogContent className="ws-dialog-content">
          <DialogHeader>
            <DialogTitle className="ws-dialog-title">
              Edit prescription details
            </DialogTitle>
            <DialogDescription className="ws-dialog-description">
              Change reminder details only when the written prescription has
              changed.
            </DialogDescription>
          </DialogHeader>
          {editing ? (
            <form className="ws-form" onSubmit={submitEdit}>
              <div className="ws-field">
                <label htmlFor="edit-medicine-name">Medicine name</label>
                <input
                  id="edit-medicine-name"
                  name="name"
                  className="ws-input"
                  defaultValue={editing.name}
                  required
                />
              </div>
              <div className="ws-form-grid">
                <div className="ws-field">
                  <label htmlFor="edit-medicine-strength">Strength</label>
                  <input
                    id="edit-medicine-strength"
                    name="strength"
                    className="ws-input"
                    defaultValue={editing.strength ?? ""}
                    required
                  />
                </div>
                <div className="ws-field">
                  <label htmlFor="edit-medicine-stock">Stock left</label>
                  <input
                    id="edit-medicine-stock"
                    name="stock"
                    className="ws-input"
                    type="number"
                    min="0"
                    defaultValue={editing.stock ?? 0}
                  />
                </div>
              </div>
              <div className="ws-field">
                <label htmlFor="edit-medicine-times">Reminder times</label>
                <input
                  id="edit-medicine-times"
                  name="times"
                  className="ws-input"
                  defaultValue={editing.times.join(", ")}
                />
              </div>
              <div className="ws-field">
                <label htmlFor="edit-medicine-instructions">Instructions</label>
                <textarea
                  id="edit-medicine-instructions"
                  name="instructions"
                  className="ws-textarea"
                  defaultValue={editing.instructions ?? ""}
                  required
                />
              </div>
              <label className="ws-consent">
                <span>Critical medicine</span>
                <input
                  name="critical"
                  type="checkbox"
                  defaultChecked={editing.critical}
                />
              </label>
              <DialogFooter>
                <button
                  className="ws-button ws-button-secondary"
                  type="button"
                  onClick={() => setEditing(null)}
                >
                  Cancel
                </button>
                <button
                  className="ws-button ws-button-primary"
                  type="submit"
                  disabled={updateMedicine.isPending}
                >
                  {updateMedicine.isPending ? "Saving…" : "Save changes"}
                </button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

function NeedsView({
  state,
  senior,
}: {
  state: WorkspaceState;
  senior?: Senior;
}) {
  const client = useQueryClient();
  const [bookNeed, setBookNeed] = useState<Need | null>(null);
  const [error, setError] = useState<unknown>(null);
  const needs = state.needs.filter(
    item => !senior || item.seniorId === senior.id
  );
  const vendors = state.vendors.filter(vendor => vendor.verified);
  const bookings = state.bookings.filter(
    item => !senior || item.seniorId === senior.id
  );
  const addNeed = useMutation({
    mutationFn: api.addNeed,
    onSuccess: () => {
      client.invalidateQueries({ queryKey: queryKeys.state });
      setError(null);
    },
    onError: setError,
  });
  const addBooking = useMutation({
    mutationFn: api.addBooking,
    onSuccess: () => {
      client.invalidateQueries({ queryKey: queryKeys.state });
      setBookNeed(null);
      setError(null);
    },
    onError: setError,
  });
  const submitNeed = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!senior) return;
    const data = new FormData(event.currentTarget);
    addNeed.mutate({
      seniorId: senior.id,
      kind: String(data.get("kind") ?? "").trim(),
      details: String(data.get("details") ?? "").trim(),
    });
    event.currentTarget.reset();
  };
  const submitBooking = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!bookNeed) return;
    const data = new FormData(event.currentTarget);
    addBooking.mutate({
      needId: bookNeed.id,
      vendorId: String(data.get("vendorId") ?? ""),
      slot: String(data.get("slot") ?? ""),
    });
  };
  return (
    <>
      <PageHeader
        title="Needs & bookings"
        description="Ask for practical help from verified local providers. Pay the provider directly."
      />
      {error ? <MutationError error={error} /> : null}
      <section className="ws-section">
        <article className="ws-card">
          <div className="ws-card-head">
            <div>
              <h2>Request help</h2>
              <p>Tell us what would make today easier.</p>
            </div>
            <Heart size={22} color="var(--ws-primary)" aria-hidden="true" />
          </div>
          <form
            className="ws-inline-form"
            style={{ marginTop: 18 }}
            onSubmit={submitNeed}
          >
            <div className="ws-field">
              <label htmlFor="need-kind">What do you need?</label>
              <input
                id="need-kind"
                name="kind"
                className="ws-input"
                required
                placeholder="Lab test, nurse visit, driver…"
              />
            </div>
            <div className="ws-field">
              <label htmlFor="need-details">A little more detail</label>
              <input
                id="need-details"
                name="details"
                className="ws-input"
                required
                placeholder="What should the coordinator know?"
              />
            </div>
            <button
              className="ws-button ws-button-primary"
              type="submit"
              disabled={!senior || addNeed.isPending}
            >
              {addNeed.isPending ? "Sending…" : "Send request"}
            </button>
          </form>
        </article>
      </section>
      <section className="ws-section ws-grid ws-grid-2">
        <article className="ws-card">
          <div className="ws-section-title">
            <h2>Your requests</h2>
            <span className="ws-eyebrow">{needs.length}</span>
          </div>
          {needs.length ? (
            <ul className="ws-list" style={{ marginTop: 16 }}>
              {needs.map(need => (
                <li className="ws-list-item" key={need.id}>
                  <div className="ws-list-copy">
                    <strong>{need.kind}</strong>
                    <span>{need.details ?? "No extra detail"}</span>
                  </div>
                  <div className="ws-list-actions">
                    <Status value={need.status ?? "open"} />
                    {need.status !== "booked" ? (
                      <button
                        className="ws-button ws-button-secondary ws-button-small"
                        type="button"
                        onClick={() => setBookNeed(need)}
                        disabled={!vendors.length}
                      >
                        Book help
                      </button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              title="No requests yet"
              body="Your requests and the coordinator’s updates will stay together here."
            />
          )}
        </article>
        <article className="ws-card">
          <div className="ws-section-title">
            <h2>Bookings</h2>
            <CalendarDays
              size={21}
              color="var(--ws-primary)"
              aria-hidden="true"
            />
          </div>
          {bookings.length ? (
            <ul className="ws-list" style={{ marginTop: 16 }}>
              {bookings.map(booking => (
                <li className="ws-list-item" key={booking.id}>
                  <div className="ws-list-copy">
                    <strong>{booking.service ?? "Care visit"}</strong>
                    <span>
                      {booking.slot ?? "Slot to be confirmed"}
                      {booking.note ? ` · ${booking.note}` : ""}
                    </span>
                  </div>
                  <Status value={booking.status} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              title="No bookings yet"
              body="Once a verified provider is matched, your visit and slot will appear here."
            />
          )}
        </article>
      </section>
      <Dialog
        open={Boolean(bookNeed)}
        onOpenChange={open => {
          if (!open) setBookNeed(null);
        }}
      >
        <DialogContent className="ws-dialog-content">
          <DialogHeader>
            <DialogTitle className="ws-dialog-title">
              Book help for {bookNeed?.kind}
            </DialogTitle>
            <DialogDescription className="ws-dialog-description">
              Choose a verified provider and suggest a time. The provider will
              confirm the visit.
            </DialogDescription>
          </DialogHeader>
          <form className="ws-form" onSubmit={submitBooking}>
            <div className="ws-field">
              <label htmlFor="vendor">Verified provider</label>
              <select
                id="vendor"
                name="vendorId"
                className="ws-select"
                required
              >
                <option value="">Choose a provider</option>
                {vendors.map(vendor => (
                  <option value={vendor.id} key={vendor.id}>
                    {vendor.name}
                    {vendor.price ? ` · ₹${vendor.price}` : ""}
                  </option>
                ))}
              </select>
            </div>
            <div className="ws-field">
              <label htmlFor="slot">Preferred slot</label>
              <input
                id="slot"
                name="slot"
                className="ws-input"
                type="datetime-local"
                required
              />
            </div>
            <p className="ws-eyebrow">
              Prices are shown for clarity. Pay the provider directly.
            </p>
            <DialogFooter>
              <button
                className="ws-button ws-button-secondary"
                type="button"
                onClick={() => setBookNeed(null)}
              >
                Cancel
              </button>
              <button
                className="ws-button ws-button-primary"
                type="submit"
                disabled={addBooking.isPending}
              >
                {addBooking.isPending ? "Requesting…" : "Request booking"}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

function ReportDetailView({
  state,
  reportId,
  setLocation,
}: {
  state: WorkspaceState;
  reportId?: string;
  setLocation: (path: string) => void;
}) {
  const report = state.reports.find(item => item.id === reportId);
  if (!report)
    return (
      <>
        <PageHeader
          title="Report not found"
          description="That report is not available in this family workspace."
          actions={
            <button
              className="ws-button ws-button-secondary ws-button-small"
              type="button"
              onClick={() => setLocation("/app/reports")}
            >
              Back to reports
            </button>
          }
        />
        <div className="ws-card">
          <EmptyState
            title="No matching report"
            body="Choose a report from the weekly reports list."
          />
        </div>
      </>
    );
  return (
    <>
      <PageHeader
        title={report.title ?? "Family care report"}
        description={`Week of ${report.week ?? "this week"}`}
        actions={
          <button
            className="ws-button ws-button-secondary ws-button-small"
            type="button"
            onClick={() => setLocation("/app/reports")}
          >
            Back to reports
          </button>
        }
      />
      <article className="ws-card">
        <p>
          {report.summary ??
            "Your care coordinator has prepared a new summary."}
        </p>
        {!report.content ? (
          <div className="ws-grid ws-grid-3" style={{ marginTop: 18 }}>
            <div className="ws-stat">
              <span className="ws-stat-label">Check-ins</span>
              <strong className="ws-stat-value">
                {report.answered ?? 0}
                <small style={{ fontSize: 18, color: "var(--ws-ink-2)" }}>
                  {" "}
                  / {report.total ?? 0}
                </small>
              </strong>
            </div>
            <div className="ws-stat">
              <span className="ws-stat-label">Medicine adherence</span>
              <strong className="ws-stat-value">
                {typeof report.adherence === "number"
                  ? `${report.adherence}%`
                  : "—"}
              </strong>
            </div>
            <div className="ws-stat">
              <span className="ws-stat-label">Report date</span>
              <strong style={{ fontSize: 17 }}>
                {formatDate(report.week, state.user?.timeZone)}
              </strong>
            </div>
          </div>
        ) : null}
        {report.coordinatorNote ? (
          <div className="ws-quote" style={{ marginTop: 18 }}>
            <p>{report.coordinatorNote}</p>
            <small>From your coordinator</small>
          </div>
        ) : null}
        {report.content ? (
          <div className="ws-section" style={{ marginTop: 24 }}>
            <p className="ws-card-meta">
              Generated for your time zone:{" "}
              {report.timeZone ?? state.user?.timeZone ?? IST_TIME_ZONE}
            </p>
            {report.content.seniors.map(seniorContent => (
              <section
                className="ws-card"
                key={seniorContent.seniorId}
                aria-labelledby={`report-senior-${seniorContent.seniorId}`}
              >
                <h2 id={`report-senior-${seniorContent.seniorId}`}>
                  {seniorContent.seniorLabel}
                </h2>
                <div className="ws-grid ws-grid-3" style={{ marginTop: 16 }}>
                  <div className="ws-stat">
                    <span className="ws-stat-label">Check-ins</span>
                    <strong className="ws-stat-value">
                      {seniorContent.checkins
                        ? `${seniorContent.checkins.answered} / ${seniorContent.checkins.total}`
                        : "Not shared"}
                    </strong>
                  </div>
                  <div className="ws-stat">
                    <span className="ws-stat-label">Mood</span>
                    <strong className="ws-stat-value">
                      {seniorContent.moodWords
                        ? `${seniorContent.moodWords.length} days`
                        : "Not shared"}
                    </strong>
                  </div>
                  <div className="ws-stat">
                    <span className="ws-stat-label">Medicines</span>
                    <strong className="ws-stat-value">
                      {seniorContent.medsDoses
                        ? `${seniorContent.medsDoses.length} listed`
                        : "Not shared"}
                    </strong>
                  </div>
                </div>
                <div className="ws-section" style={{ marginTop: 16 }}>
                  {seniorContent.moodWords ? (
                    <p>
                      <strong>Mood words:</strong>{" "}
                      {seniorContent.moodWords
                        .flatMap(item => item.words)
                        .join(", ") || "No words recorded"}
                    </p>
                  ) : (
                    <p>Amma has chosen not to share mood details.</p>
                  )}
                  {seniorContent.medsDoses ? (
                    <p>
                      <strong>Dose summary:</strong>{" "}
                      {seniorContent.medsDoses
                        .map(
                          item =>
                            `${item.name}: ${item.doseCounts.taken} taken of ${item.doseCounts.scheduled}`
                        )
                        .join(" · ") || "No doses recorded"}
                    </p>
                  ) : (
                    <p>Amma has chosen not to share medicine details.</p>
                  )}
                  {seniorContent.alertsResolution ? (
                    <p>
                      <strong>Care updates:</strong>{" "}
                      {seniorContent.alertsResolution.length} recorded;{" "}
                      {
                        seniorContent.alertsResolution.filter(
                          item =>
                            item.status === "resolved" ||
                            item.status === "closed"
                        ).length
                      }{" "}
                      resolved.
                    </p>
                  ) : (
                    <p>Amma has chosen not to share care-update details.</p>
                  )}
                  {seniorContent.bookings ? (
                    <p>
                      <strong>Bookings:</strong>{" "}
                      {seniorContent.bookings.length || "No"} this week.
                    </p>
                  ) : (
                    <p>Amma has chosen not to share booking details.</p>
                  )}
                  {seniorContent.messages ? (
                    <p>
                      <strong>Messages:</strong>{" "}
                      {seniorContent.messages.length || "No"} from your parent.
                    </p>
                  ) : (
                    <p>Amma has chosen not to share messages.</p>
                  )}
                </div>
              </section>
            ))}
          </div>
        ) : null}
        <div className="ws-actions">
          <button
            className="ws-button ws-button-primary ws-button-small"
            onClick={() =>
              api
                .downloadReport(report.id)
                .catch(error =>
                  window.alert(
                    errorMessage(error, "Report could not be downloaded.")
                  )
                )
            }
          >
            <FileDown size={17} aria-hidden="true" />
            Download PDF
          </button>
        </div>
      </article>
    </>
  );
}

function ReportsView({
  state,
  senior,
  setLocation,
}: {
  state: WorkspaceState;
  senior?: Senior;
  setLocation: (path: string) => void;
}) {
  const familyId = senior?.familyId ?? state.user?.familyId;
  const reports = state.reports.filter(
    report => !familyId || !report.familyId || report.familyId === familyId
  );
  return (
    <>
      <PageHeader
        title="Weekly reports"
        description="A calm summary in your time zone, using only what your parent chose to share."
      />
      {reports.length ? (
        <div className="ws-section">
          {reports.map(report => (
            <article className="ws-card" key={report.id}>
              <div className="ws-card-head">
                <div>
                  <div className="ws-eyebrow">
                    Week of {report.week ?? "This week"}
                  </div>
                  <h3>{report.title ?? "Family care report"}</h3>
                  <p>
                    {report.summary ??
                      "Your care coordinator has prepared a new summary."}
                  </p>
                </div>
                <BookOpen
                  size={22}
                  color="var(--ws-primary)"
                  aria-hidden="true"
                />
              </div>
              <div className="ws-grid ws-grid-3" style={{ marginTop: 18 }}>
                <div className="ws-stat">
                  <span className="ws-stat-label">Check-ins</span>
                  <strong className="ws-stat-value">
                    {report.answered ?? 0}
                    <small style={{ fontSize: 18, color: "var(--ws-ink-2)" }}>
                      {" "}
                      / {report.total ?? 0}
                    </small>
                  </strong>
                </div>
                <div className="ws-stat">
                  <span className="ws-stat-label">Medicine adherence</span>
                  <strong className="ws-stat-value">
                    {typeof report.adherence === "number"
                      ? `${report.adherence}%`
                      : "—"}
                  </strong>
                </div>
                <div className="ws-stat">
                  <span className="ws-stat-label">Report date</span>
                  <strong style={{ fontSize: 17 }}>
                    {formatDate(report.week, state.user?.timeZone)}
                  </strong>
                </div>
              </div>
              {report.coordinatorNote ? (
                <div className="ws-quote" style={{ marginTop: 18 }}>
                  <p>{report.coordinatorNote}</p>
                  <small>From your coordinator</small>
                </div>
              ) : null}
              <div className="ws-actions">
                <button
                  className="ws-button ws-button-primary ws-button-small"
                  type="button"
                  onClick={() => setLocation(`/app/reports/${report.id}`)}
                >
                  Open report
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
                <button
                  className="ws-button ws-button-secondary ws-button-small"
                  onClick={() =>
                    api
                      .downloadReport(report.id)
                      .catch(error =>
                        window.alert(
                          errorMessage(error, "Report could not be downloaded.")
                        )
                      )
                  }
                >
                  <FileDown size={17} aria-hidden="true" />
                  Download PDF
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="ws-card">
          <EmptyState
            title="Your first report is on its way"
            body="Weekly summaries appear after there is enough care activity to report honestly."
          />
        </div>
      )}
    </>
  );
}

function CheckinsView({
  state,
  senior,
  detailId,
  setLocation,
}: {
  state: WorkspaceState;
  senior?: Senior;
  detailId?: string;
  setLocation: (path: string) => void;
}) {
  const checkins = state.checkins
    .filter(item => !senior || item.seniorId === senior.id)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const selected = checkins.find(checkin => checkin.id === detailId);
  if (selected)
    return (
      <>
        <PageHeader
          title="Check-in details"
          description={formatDate(selected.createdAt, state.user?.timeZone)}
          actions={
            <button
              className="ws-button ws-button-secondary ws-button-small"
              type="button"
              onClick={() => setLocation("/app/checkins")}
            >
              Back to check-ins
            </button>
          }
        />
        <article className="ws-card">
          <div className="ws-card-meta">
            <Mood mood={selected.mood} reason={selected.moodReason} />
            <span>{formatTime(selected.createdAt, state.user?.timeZone)}</span>
          </div>
          <div className="ws-grid ws-grid-2" style={{ marginTop: 20 }}>
            <div>
              <h3>How the day is going</h3>
              <ul className="ws-list" style={{ marginTop: 12 }}>
                <li className="ws-list-item">
                  <div className="ws-list-copy">
                    <strong>Sleep</strong>
                    <span>{selected.sleep ?? "Not shared"}</span>
                  </div>
                </li>
                <li className="ws-list-item">
                  <div className="ws-list-copy">
                    <strong>Food</strong>
                    <span>{selected.food ?? "Not shared"}</span>
                  </div>
                </li>
                <li className="ws-list-item">
                  <div className="ws-list-copy">
                    <strong>Message</strong>
                    <span>{selected.message ?? "No message"}</span>
                  </div>
                </li>
              </ul>
            </div>
            <div>
              <h3>Conversation</h3>
              {selected.transcript?.length ? (
                <div className="ws-transcript">
                  {selected.transcript.map((line, index) => (
                    <div
                      className="ws-transcript-line"
                      data-speaker={line.speaker.toLowerCase()}
                      key={`${line.speaker}-${index}`}
                    >
                      <strong>{statusText(line.speaker)}</strong>
                      <p>{line.text}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="No transcript shared"
                  body="Your parent has not shared a transcript for this check-in."
                />
              )}
            </div>
          </div>
        </article>
      </>
    );
  return (
    <>
      <PageHeader
        title="Check-in history"
        description="Conversations are shown according to your parent's sharing choices."
      />
      {checkins.length ? (
        <div className="ws-section">
          {checkins.map(checkin => (
            <button
              className="ws-card"
              style={{ textAlign: "left" }}
              type="button"
              key={checkin.id}
              onClick={() => setLocation(`/app/checkins/${checkin.id}`)}
            >
              <div className="ws-card-head">
                <div>
                  <div className="ws-eyebrow">
                    {formatDate(checkin.createdAt, state.user?.timeZone)} ·{" "}
                    {formatTime(checkin.createdAt, state.user?.timeZone)}
                  </div>
                  <h3>
                    <Mood mood={checkin.mood} />
                  </h3>
                  <p>
                    {checkin.message ??
                      checkin.moodReason ??
                      "Check-in completed."}
                  </p>
                </div>
                <ChevronRight size={20} aria-hidden="true" />
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="ws-card">
          <EmptyState
            title="No check-ins yet"
            body="When the next check-in is complete, its shared summary will appear here."
          />
        </div>
      )}
    </>
  );
}

function MessagesView({
  state,
  senior,
}: {
  state: WorkspaceState;
  senior?: Senior;
}) {
  const client = useQueryClient();
  const [body, setBody] = useState("");
  const [error, setError] = useState<unknown>(null);
  const messages = state.messages.filter(
    item => !senior || item.seniorId === senior.id
  );
  const send = useMutation({
    mutationFn: api.sendMessage,
    onSuccess: () => {
      client.invalidateQueries({ queryKey: queryKeys.state });
      setBody("");
      setError(null);
    },
    onError: setError,
  });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (senior && body.trim())
      send.mutate({ seniorId: senior.id, body: body.trim() });
  };
  return (
    <>
      <PageHeader
        title="Messages"
        description="Write a note for the next check-in. It will be read out to your parent."
      />
      {error ? <MutationError error={error} /> : null}
      <article className="ws-card">
        <form className="ws-form" onSubmit={submit}>
          <div className="ws-field">
            <label htmlFor="message-body">Your message</label>
            <textarea
              id="message-body"
              className="ws-textarea"
              value={body}
              onChange={event => setBody(event.target.value)}
              placeholder={`Write something warm for ${senior?.name ?? "your parent"}…`}
              required
            />
          </div>
          <div className="ws-actions">
            <button
              className="ws-button ws-button-primary"
              type="submit"
              disabled={!senior || !body.trim() || send.isPending}
            >
              {send.isPending ? "Sending…" : "Send on the next call"}
            </button>
          </div>
        </form>
      </article>
      <section className="ws-section">
        <div className="ws-section-title">
          <h2>Conversation history</h2>
          <span className="ws-eyebrow">
            {messages.length} message{messages.length === 1 ? "" : "s"}
          </span>
        </div>
        {messages.length ? (
          <ul className="ws-list ws-card" style={{ padding: "4px 20px" }}>
            {messages.map(message => (
              <li className="ws-list-item" key={message.id}>
                <div className="ws-list-copy">
                  <strong>{message.body}</strong>
                  <span>
                    {message.direction === "from senior"
                      ? `From ${senior?.name ?? "parent"}`
                      : "To parent"}{" "}
                    · {relative(message.createdAt)}
                  </span>
                </div>
                <MessageCircle
                  size={18}
                  color="var(--ws-primary)"
                  aria-hidden="true"
                />
              </li>
            ))}
          </ul>
        ) : (
          <div className="ws-card">
            <EmptyState
              title="No messages yet"
              body="A short note can make the next check-in feel close, even from far away."
            />
          </div>
        )}
      </section>
    </>
  );
}

function FamilySetupView({ state }: { state: WorkspaceState }) {
  const familyId = state.user?.familyId ?? state.families[0]?.id ?? "";
  const [lines, setLines] = useState<string[]>([]);
  return (
    <>
      <PageHeader
        title="Family onboarding"
        description="Add a parent, invite family members and review prescription lines locally before deciding what to save."
      />
      <ParentSetup familyId={familyId} />
      <FamilyPeople
        userRole={state.user?.role ?? "family"}
        familyId={familyId}
      />
      <PrescriptionReview onConfirmed={setLines} />
      {lines.length ? (
        <div className="ws-notice" role="status">
          <CheckCircle2 size={19} aria-hidden="true" />
          <p>
            {lines.length} prescription line{lines.length === 1 ? "" : "s"}{" "}
            reviewed. Nothing is saved until you enter it in Medicines.
          </p>
        </div>
      ) : null}
    </>
  );
}
function SeniorDetailView({
  state,
  senior,
  setLocation,
}: {
  state: WorkspaceState;
  senior?: Senior;
  setLocation: (path: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  if (!senior)
    return (
      <div className="ws-card">
        <EmptyState
          title="Senior not found"
          body="This senior is not in the assigned family state."
        />
      </div>
    );
  const medicines = state.medicines.filter(item => item.seniorId === senior.id);
  const alerts = state.alerts.filter(
    item => item.seniorId === senior.id && item.status !== "resolved"
  );
  const checkin = state.checkins
    .filter(item => item.seniorId === senior.id)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0];
  const call = async () => {
    setBusy(true);
    try {
      const result = await api.startCall({ seniorId: senior.id });
      const target = result.simulator ?? result.slug ?? slugFor(senior);
      setLocation(
        `/phone/${target.split("/").filter(Boolean).at(-1) ?? slugFor(senior)}`
      );
    } catch (callError) {
      setError(callError);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <PageHeader
        title={senior.name}
        description={`${areaLabel(senior.area)} · ${languageLabel(senior.language)}`}
        actions={
          <>
            <button
              className="ws-button ws-button-secondary ws-button-small"
              type="button"
              onClick={() => setLocation("/console/families")}
            >
              Back to families
            </button>
            <button
              className="ws-button ws-button-primary ws-button-small"
              type="button"
              onClick={() => void call()}
              disabled={busy}
            >
              <Phone size={16} aria-hidden="true" />
              {busy ? "Opening…" : "Call in simulator"}
            </button>
          </>
        }
      />
      {error ? <MutationError error={error} /> : null}
      <section className="ws-grid ws-grid-3">
        <div className="ws-card ws-stat">
          <span className="ws-stat-label">Open alerts</span>
          <strong className="ws-stat-value">{alerts.length}</strong>
        </div>
        <div className="ws-card ws-stat">
          <span className="ws-stat-label">Medicines</span>
          <strong className="ws-stat-value">{medicines.length}</strong>
        </div>
        <div className="ws-card ws-stat">
          <span className="ws-stat-label">Latest check-in</span>
          <strong className="ws-stat-value" style={{ fontSize: 17 }}>
            {checkin
              ? formatDate(checkin.createdAt, state.user?.timeZone)
              : "Not yet"}
          </strong>
        </div>
      </section>
      <section className="ws-section ws-grid ws-grid-2">
        <article className="ws-card">
          <h2>Care state</h2>
          <p>
            {checkin
              ? `${statusText(checkin.mood ?? "okay")} mood${checkin.message ? ` · ${checkin.message}` : ""}`
              : "No check-in has been recorded yet."}
          </p>
        </article>
        <article className="ws-card">
          <h2>Next controls</h2>
          <div className="ws-actions">
            <button
              className="ws-button ws-button-secondary ws-button-small"
              type="button"
              onClick={() =>
                setLocation(
                  `/console/families/${senior.familyId}/seniors/${senior.id}/privacy`
                )
              }
            >
              Review privacy
            </button>
            <button
              className="ws-button ws-button-secondary ws-button-small"
              type="button"
              onClick={() =>
                setLocation(
                  `/console/families/${senior.familyId}/seniors/${senior.id}/medicines`
                )
              }
            >
              Review medicines
            </button>
          </div>
        </article>
      </section>
      <CareProfile
        seniorId={senior.id}
        userRole={state.user?.role ?? "family_member"}
      />
      <MemberSharing
        seniorId={senior.id}
        editable={["coordinator", "coordinator_lead", "lead"].includes(
          state.user?.role ?? ""
        )}
      />
      <ConsentOnboarding
        key={senior.id}
        seniorId={senior.id}
        seniorName={senior.name}
        language={senior.language}
        userRole={state.user?.role}
      />
    </>
  );
}
function FamilyDetailView({
  state,
  familyId,
  setLocation,
}: {
  state: WorkspaceState;
  familyId?: string;
  setLocation: (path: string) => void;
}) {
  const family = familyFor(state, familyId);
  const seniors = state.seniors.filter(item => item.familyId === family?.id);
  if (!family)
    return (
      <div className="ws-card">
        <EmptyState
          title="Family not found"
          body="That family is not in the assigned caseload."
        />
      </div>
    );
  return (
    <>
      <PageHeader
        title={family.name}
        description="Family context, onboarding and direct senior controls."
        actions={
          <button
            className="ws-button ws-button-secondary ws-button-small"
            type="button"
            onClick={() => setLocation("/console/families")}
          >
            Back to families
          </button>
        }
      />
      <section className="ws-grid ws-grid-2">
        {seniors.length ? (
          seniors.map(item => (
            <article className="ws-card" key={item.id}>
              <div className="ws-card-head">
                <div>
                  <h2>{item.name}</h2>
                  <p>
                    {areaLabel(item.area)} · {languageLabel(item.language)}
                  </p>
                </div>
                <Users size={22} color="var(--ws-primary)" aria-hidden="true" />
              </div>
              <div className="ws-actions">
                <button
                  className="ws-button ws-button-primary ws-button-small"
                  type="button"
                  onClick={() =>
                    setLocation(
                      `/console/families/${family.id}/seniors/${item.id}`
                    )
                  }
                >
                  Open senior
                </button>
                <button
                  className="ws-button ws-button-secondary ws-button-small"
                  type="button"
                  onClick={() =>
                    setLocation(
                      `/console/families/${family.id}/seniors/${item.id}/privacy`
                    )
                  }
                >
                  Privacy
                </button>
              </div>
            </article>
          ))
        ) : (
          <div className="ws-card">
            <EmptyState
              title="No senior profile yet"
              body="Use onboarding to add the first parent profile for this family."
            />
          </div>
        )}
      </section>
      <section className="ws-section">
        <div className="ws-actions">
          <button
            className="ws-button ws-button-primary"
            type="button"
            onClick={() => setLocation(`/console/families/${family.id}/setup`)}
          >
            Open family onboarding
          </button>
        </div>
        <FamilyPeople
          userRole={state.user?.role ?? "coordinator"}
          familyId={family.id}
        />
      </section>
    </>
  );
}

function FamilyView({
  state,
  senior,
  location,
  setLocation,
  role,
}: {
  state: WorkspaceState;
  senior?: Senior;
  location: string;
  setLocation: (path: string) => void;
  role?: string;
}) {
  if (location === "/app/alerts")
    return <AlertsView state={state} senior={senior} />;
  if (location === "/app/medicines")
    return <MedicinesView state={state} senior={senior} role={role} />;
  if (location === "/app/needs")
    return <NeedsView state={state} senior={senior} />;
  if (location === "/app/setup") return <FamilySetupView state={state} />;
  if (location === "/app/reports")
    return (
      <ReportsView state={state} senior={senior} setLocation={setLocation} />
    );
  if (location.startsWith("/app/reports/"))
    return (
      <ReportDetailView
        state={state}
        reportId={location.split("/").at(-1)}
        setLocation={setLocation}
      />
    );
  if (location === "/app/checkins" || location.startsWith("/app/checkins/"))
    return (
      <CheckinsView
        state={state}
        senior={senior}
        detailId={
          location.split("/").at(-1) === "checkins"
            ? undefined
            : location.split("/").at(-1)
        }
        setLocation={setLocation}
      />
    );
  if (location === "/app/messages")
    return <MessagesView state={state} senior={senior} />;
  if (location === "/app/family")
    return (
      <FamilyPrivacy
        state={state}
        senior={senior}
        editable={false}
        setLocation={setLocation}
      />
    );
  if (location === "/app/settings") return <SettingsView state={state} />;
  if (location === "/app/about") return <AboutView />;
  if (location === "/app" || location === "/app/")
    return (
      <TodayView state={state} senior={senior} setLocation={setLocation} />
    );
  return (
    <section className="ws-card">
      <PageHeader
        title="Family page not found"
        description="This page is not part of your family workspace."
      />
      <Link className="ws-button ws-button-primary" to="/app">
        Back to Today
      </Link>
    </section>
  );
}

function FamilyPrivacy({
  state,
  senior,
  editable,
  setLocation,
}: {
  state: WorkspaceState;
  senior?: Senior;
  editable: boolean;
  setLocation?: (path: string) => void;
}) {
  const client = useQueryClient();
  const [pausedUntil, setPausedUntil] = useState(senior?.pausedUntil ?? "");
  const [consent, setConsent] = useState<Record<string, boolean>>(
    senior?.consent ?? {}
  );
  const [reason, setReason] = useState("");
  const [evidence, setEvidence] = useState("");
  const [error, setError] = useState<unknown>(null);
  const update = useMutation({
    mutationFn: (body: Partial<Senior>) =>
      senior ? api.updateSenior(senior.id, body) : Promise.resolve(null),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: queryKeys.state });
      setError(null);
    },
    onError: setError,
  });
  useEffect(() => {
    setPausedUntil(senior?.pausedUntil ?? "");
    setConsent(senior?.consent ?? {});
    setReason("");
    setEvidence("");
  }, [senior?.id]);
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    update.mutate({
      pausedUntil: pausedUntil || null,
      consent,
      consentReason: reason.trim(),
      consentEvidence: evidence.trim(),
    } as Partial<Senior>);
  };
  const choices = Object.keys({
    ...(senior?.consent ?? {}),
    calls: true,
    recordings: true,
    mood: true,
    medicines: true,
    messages: true,
    healthNotes: true,
  });
  return (
    <>
      <PageHeader
        title="Family privacy"
        description="Your parent decides what is shared. A choice not shared is shown plainly, never guessed."
        actions={
          setLocation ? (
            <button
              className="ws-button ws-button-secondary ws-button-small"
              type="button"
              onClick={() => setLocation("/app/setup")}
            >
              Open family onboarding
            </button>
          ) : undefined
        }
      />
      {senior ? (
        <article className="ws-card">
          <div className="ws-card-head">
            <div>
              <h2>{senior.name}</h2>
              <p>
                {areaLabel(senior.area)} · {languageLabel(senior.language)}
              </p>
            </div>
            <ShieldCheck
              size={24}
              color="var(--ws-primary)"
              aria-hidden="true"
            />
          </div>
          <div className="ws-section">
            <div className="ws-section-title">
              <h2>Sharing choices</h2>
              <span className="ws-eyebrow">
                {editable ? "Coordinator edit" : "Read only"}
              </span>
            </div>
            {editable ? (
              <form className="ws-form" onSubmit={save}>
                {error ? <MutationError error={error} /> : null}
                <div className="ws-consent-grid">
                  {choices.map(key => (
                    <label className="ws-consent" key={key}>
                      <span>{statusText(key)}</span>
                      <input
                        type="checkbox"
                        checked={Boolean(consent[key])}
                        onChange={event =>
                          setConsent(current => ({
                            ...current,
                            [key]: event.target.checked,
                          }))
                        }
                      />
                    </label>
                  ))}
                </div>
                <div className="ws-field">
                  <label htmlFor="pause-until">
                    Pause calls until (optional)
                  </label>
                  <input
                    id="pause-until"
                    className="ws-input"
                    type="datetime-local"
                    value={pausedUntil}
                    onChange={event => setPausedUntil(event.target.value)}
                  />
                </div>
                <div className="ws-field">
                  <label htmlFor="consent-reason">
                    Reason for consent change
                  </label>
                  <input
                    id="consent-reason"
                    className="ws-input"
                    value={reason}
                    onChange={event => setReason(event.target.value)}
                    required
                  />
                </div>
                <div className="ws-field">
                  <label htmlFor="consent-evidence">Evidence or source</label>
                  <textarea
                    id="consent-evidence"
                    className="ws-textarea"
                    value={evidence}
                    onChange={event => setEvidence(event.target.value)}
                    required
                  />
                </div>
                <button
                  className="ws-button ws-button-primary"
                  type="submit"
                  disabled={update.isPending}
                >
                  {update.isPending ? "Saving…" : "Save privacy choices"}
                </button>
              </form>
            ) : (
              <div className="ws-consent-grid">
                {choices.map(key => (
                  <div className="ws-consent" key={key}>
                    <span>{statusText(key)}</span>
                    {senior.consent?.[key] ? (
                      <Status value="shared" />
                    ) : (
                      <span className="ws-eyebrow">Not shared</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
          {senior.pausedUntil ? (
            <div className="ws-notice" style={{ marginTop: 18 }}>
              <Clock3 size={19} aria-hidden="true" />
              <p>
                Calls are paused until{" "}
                {formatDate(senior.pausedUntil, state.user?.timeZone)}. Your
                coordinator can still help if you reach out.
              </p>
            </div>
          ) : null}
        </article>
      ) : (
        <div className="ws-card">
          <EmptyState
            title="No parent profile yet"
            body="Privacy choices will appear when a senior is added to this family."
          />
        </div>
      )}
      {senior ? (
        <MemberSharing seniorId={senior.id} editable={editable} />
      ) : null}
    </>
  );
}

function SettingsView({ state }: { state: WorkspaceState }) {
  const client = useQueryClient();
  const [timeZone, setTimeZone] = useState(
    state.user?.timeZone ?? "Asia/Kolkata"
  );
  const [language, setLanguage] = useState(state.user?.language ?? "English");
  const [message, setMessage] = useState("");
  const settings = useMutation({
    mutationFn: api.updateSettings,
    onSuccess: () => {
      client.invalidateQueries({ queryKey: queryKeys.state });
      setMessage("Settings saved.");
    },
  });
  return (
    <>
      <PushSettings />
      <PageHeader
        title="Settings"
        description="Keep your time zone and language clear so updates arrive when they are useful."
      />
      {message ? (
        <div className="ws-notice" role="status">
          <CheckCircle2 size={19} aria-hidden="true" />
          <p>{message}</p>
        </div>
      ) : null}
      <section className="ws-section">
        <article className="ws-card">
          <div className="ws-section-title">
            <h2>Preferences</h2>
            <Settings size={21} color="var(--ws-primary)" aria-hidden="true" />
          </div>
          <form
            className="ws-form"
            style={{ marginTop: 18 }}
            onSubmit={event => {
              event.preventDefault();
              settings.mutate({ timeZone, language });
            }}
          >
            <div className="ws-field">
              <label htmlFor="timezone">Your time zone</label>
              <select
                id="timezone"
                className="ws-select"
                value={timeZone}
                onChange={event => setTimeZone(event.target.value)}
              >
                <option>Asia/Kolkata</option>
                <option>Asia/Dubai</option>
                <option>America/Los_Angeles</option>
                <option>America/New_York</option>
                <option>Europe/London</option>
              </select>
              <small>We show IST beside your local time when it helps.</small>
            </div>
            <div className="ws-field">
              <label htmlFor="language">Your preferred language</label>
              <select
                id="language"
                className="ws-select"
                value={language}
                onChange={event => setLanguage(event.target.value)}
              >
                <option>English</option>
                <option>ಕನ್ನಡ</option>
                <option>हिन्दी</option>
              </select>
            </div>
            <button
              className="ws-button ws-button-primary"
              type="submit"
              disabled={settings.isPending}
            >
              {settings.isPending ? "Saving…" : "Save preferences"}
            </button>
          </form>
        </article>
        <article className="ws-card">
          <h2>Fictional demonstration</h2>
          <p>
            This workspace uses fictional families. Only a platform
            administrator can restore all demonstration records.
          </p>
        </article>
      </section>
    </>
  );
}

function QueueView({
  state,
  setLocation,
}: {
  state: WorkspaceState;
  setLocation: (path: string) => void;
}) {
  const openAlerts = state.alerts.filter(alert => alert.status !== "resolved");
  const openNeeds = state.needs.filter(need => need.status !== "completed");
  const pendingBookings = state.bookings.filter(booking =>
    ["requested", "pending"].includes(booking.status ?? "")
  );
  return (
    <>
      <PageHeader
        title="Queues"
        description="Start with the moments that need a human response."
        actions={
          <button
            className="ws-button ws-button-secondary ws-button-small"
            type="button"
            onClick={() => setLocation("/console/calls")}
          >
            <Phone size={16} aria-hidden="true" />
            Open simulator
          </button>
        }
      />
      <section className="ws-grid ws-grid-3">
        <div className="ws-card ws-stat">
          <span className="ws-stat-label">Open alerts</span>
          <strong className="ws-stat-value">{openAlerts.length}</strong>
          <span className="ws-stat-note">Urgent, high and watch</span>
        </div>
        <div className="ws-card ws-stat">
          <span className="ws-stat-label">Needs awaiting care</span>
          <strong className="ws-stat-value">{openNeeds.length}</strong>
          <span className="ws-stat-note">Across your families</span>
        </div>
        <div className="ws-card ws-stat">
          <span className="ws-stat-label">Booking responses</span>
          <strong className="ws-stat-value">{pendingBookings.length}</strong>
          <span className="ws-stat-note">Providers to follow up</span>
        </div>
      </section>
      <section className="ws-section ws-queue-grid">
        <article className="ws-card">
          <div className="ws-section-title">
            <h2>Alert queue</h2>
            <span className="ws-eyebrow">Urgency first</span>
          </div>
          {openAlerts.length ? (
            <ul className="ws-list" style={{ marginTop: 18 }}>
              {openAlerts
                .sort((a, b) =>
                  a.level === "urgent" ? -1 : b.level === "urgent" ? 1 : 0
                )
                .map(alert => (
                  <li className="ws-list-item" key={alert.id}>
                    <div className="ws-list-copy">
                      <strong>{alert.summary}</strong>
                      <span>
                        {state.seniors.find(
                          senior => senior.id === alert.seniorId
                        )?.name ?? "Senior"}{" "}
                        · {relative(alert.createdAt)}
                      </span>
                    </div>
                    <div className="ws-list-actions">
                      <Status value={alert.level} />
                      <button
                        className="ws-button ws-button-secondary ws-button-small"
                        type="button"
                        onClick={() => setLocation("/console/families")}
                      >
                        Open
                      </button>
                    </div>
                  </li>
                ))}
            </ul>
          ) : (
            <EmptyState
              title="No alerts waiting"
              body="The queue is clear. Keep an eye on check-ins and needs as they come in."
            />
          )}
        </article>
        <article className="ws-card">
          <div className="ws-section-title">
            <h2>Needs to place</h2>
            <span className="ws-eyebrow">Next actions</span>
          </div>
          {openNeeds.length ? (
            <ul className="ws-list" style={{ marginTop: 18 }}>
              {openNeeds.slice(0, 6).map(need => (
                <li className="ws-list-item" key={need.id}>
                  <div className="ws-list-copy">
                    <strong>{need.kind}</strong>
                    <span>{need.details ?? "No extra detail"}</span>
                  </div>
                  <Status value={need.status} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              title="No needs waiting"
              body="New requests will appear here with the senior and requested service."
            />
          )}
        </article>
      </section>
    </>
  );
}

function FamiliesView({
  state,
  setLocation,
}: {
  state: WorkspaceState;
  setLocation: (path: string) => void;
}) {
  return (
    <>
      <PageHeader
        title="Families"
        description="A focused view of the people and care context assigned to your team."
      />
      <div className="ws-table-wrap">
        <table className="ws-table">
          <thead>
            <tr>
              <th>Family</th>
              <th>Senior</th>
              <th>Area</th>
              <th>Open alerts</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {state.families.length ? (
              state.families.map(family => {
                const familySeniors = state.seniors.filter(
                  senior => senior.familyId === family.id
                );
                const familyAlerts = state.alerts.filter(
                  alert =>
                    familySeniors.some(
                      senior => senior.id === alert.seniorId
                    ) && alert.status !== "resolved"
                );
                return (
                  <tr key={family.id}>
                    <td>
                      <strong>{family.name}</strong>
                    </td>
                    <td>
                      {familySeniors.map(senior => senior.name).join(", ") ||
                        "No senior yet"}
                    </td>
                    <td>{areaLabel(familySeniors[0]?.area)}</td>
                    <td>
                      {familyAlerts.length ? (
                        <Status value={`${familyAlerts.length} open`} />
                      ) : (
                        <Status value="all well" />
                      )}
                    </td>
                    <td>
                      <button
                        className="ws-button ws-button-secondary ws-button-small"
                        type="button"
                        onClick={() =>
                          setLocation(`/console/families/${family.id}`)
                        }
                      >
                        View family
                      </button>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={5}>
                  <EmptyState
                    title="No families assigned"
                    body="Assigned families will appear here once the caseload is ready."
                  />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}

function CallsView({
  state,
  setLocation,
}: {
  state: WorkspaceState;
  setLocation: (path: string) => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const callNow = async (senior: Senior) => {
    setBusy(senior.id);
    try {
      const result = await api.startCall({ seniorId: senior.id });
      setError(null);
      const simulatorPath = result.simulator ?? result.slug ?? slugFor(senior);
      const simulatorSlug =
        simulatorPath.split("/").filter(Boolean).at(-1) ?? slugFor(senior);
      setLocation(`/phone/${simulatorSlug}`);
    } catch (callError) {
      setError(callError);
    } finally {
      setBusy(null);
    }
  };
  return (
    <>
      <PageHeader
        title="Calls"
        description="Use the simulator to rehearse the same care script. No real phone call is made."
      />
      {error ? <MutationError error={error} /> : null}
      <div className="ws-notice">
        <Phone size={20} color="var(--ws-info)" aria-hidden="true" />
        <p>
          <strong>Simulator only.</strong> Choose a senior to open the typed,
          voice or keypad call experience.
        </p>
      </div>
      <section className="ws-section">
        <div className="ws-grid ws-grid-2">
          {state.seniors.length ? (
            state.seniors.map(senior => (
              <article className="ws-card" key={senior.id}>
                <div className="ws-card-head">
                  <div>
                    <h3>{senior.name}</h3>
                    <p>
                      {areaLabel(senior.area)} ·{" "}
                      {languageLabel(senior.language)}
                    </p>
                  </div>
                  <Phone
                    size={22}
                    color="var(--ws-primary)"
                    aria-hidden="true"
                  />
                </div>
                <div className="ws-card-meta">
                  <span>
                    {senior.callWindow
                      ? typeof senior.callWindow === "string"
                        ? senior.callWindow
                        : `${senior.callWindow.start ?? ""}–${senior.callWindow.end ?? ""}`
                      : "Call window not set"}
                  </span>
                  <Status value={senior.pausedUntil ? "paused" : "ready"} />
                </div>
                <div className="ws-actions">
                  <button
                    className="ws-button ws-button-primary ws-button-small"
                    type="button"
                    disabled={busy === senior.id}
                    onClick={() => callNow(senior)}
                  >
                    {busy === senior.id ? "Opening…" : "Call now in simulator"}
                  </button>
                </div>
              </article>
            ))
          ) : (
            <div className="ws-card">
              <EmptyState
                title="No seniors yet"
                body="Add a family before opening a simulator call."
              />
            </div>
          )}
        </div>
      </section>
    </>
  );
}

function BookingsView({
  state,
  vendorMode = false,
  vendorId,
}: {
  state: WorkspaceState;
  vendorMode?: boolean;
  vendorId?: string;
}) {
  const client = useQueryClient();
  const [error, setError] = useState<unknown>(null);
  const [completionNotes, setCompletionNotes] = useState<
    Record<string, string>
  >({});
  const bookings = state.bookings.filter(
    booking => !vendorMode || Boolean(vendorId && booking.vendorId === vendorId)
  );
  const update = useMutation({
    mutationFn: ({
      id,
      status,
      note,
    }: {
      id: string;
      status: string;
      note?: string;
    }) => api.updateBooking(id, { status, note }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: queryKeys.state });
      setError(null);
    },
    onError: setError,
  });
  return (
    <>
      <PageHeader
        title={vendorMode ? "Your bookings" : "Bookings"}
        description={
          vendorMode
            ? "Respond to requests and leave a clear completion note."
            : "Track every requested, accepted and completed visit."
        }
      />
      {error ? <MutationError error={error} /> : null}
      {bookings.length ? (
        <div className="ws-section">
          {bookings.map(booking => {
            const senior = state.seniors.find(
              item => item.id === booking.seniorId
            );
            const vendor = state.vendors.find(
              item => item.id === booking.vendorId
            );
            return (
              <article className="ws-card" key={booking.id}>
                <div className="ws-card-head">
                  <div>
                    <h3>{booking.service ?? "Care visit"}</h3>
                    <p>
                      {senior?.name ?? "Senior"} ·{" "}
                      {vendor?.name ?? "Provider to be assigned"}
                    </p>
                  </div>
                  <Status value={booking.status} />
                </div>
                <div className="ws-card-meta">
                  <span>
                    <CalendarDays size={15} aria-hidden="true" />
                    {booking.slot ?? "Slot to be confirmed"}
                  </span>
                  {booking.price ? (
                    <span>₹{booking.price} · Pay provider directly</span>
                  ) : null}
                </div>
                <div className="ws-actions">
                  {vendorMode && booking.status === "requested" ? (
                    <>
                      <button
                        className="ws-button ws-button-primary ws-button-small"
                        type="button"
                        disabled={update.isPending}
                        onClick={() =>
                          update.mutate({ id: booking.id, status: "accepted" })
                        }
                      >
                        Accept booking
                      </button>
                      <button
                        className="ws-button ws-button-secondary ws-button-small"
                        type="button"
                        disabled={update.isPending}
                        onClick={() =>
                          update.mutate({ id: booking.id, status: "declined" })
                        }
                      >
                        Decline
                      </button>
                    </>
                  ) : null}
                  {vendorMode && booking.status === "accepted" ? (
                    <div className="ws-field">
                      <label htmlFor={`visit-note-${booking.id}`}>
                        Visit completion note
                      </label>
                      <textarea
                        id={`visit-note-${booking.id}`}
                        className="ws-input"
                        rows={3}
                        maxLength={2000}
                        value={completionNotes[booking.id] ?? ""}
                        onChange={event =>
                          setCompletionNotes(previous => ({
                            ...previous,
                            [booking.id]: event.target.value,
                          }))
                        }
                        aria-describedby={`visit-note-help-${booking.id}`}
                      />
                      <p
                        id={`visit-note-help-${booking.id}`}
                        className="ws-card-meta"
                      >
                        Required: briefly describe the completed visit. Do not
                        enter clinical results or medical advice.
                      </p>
                      <button
                        className="ws-button ws-button-primary ws-button-small"
                        type="button"
                        disabled={
                          update.isPending ||
                          !completionNotes[booking.id]?.trim()
                        }
                        onClick={() =>
                          update.mutate({
                            id: booking.id,
                            status: "completed",
                            note: completionNotes[booking.id].trim(),
                          })
                        }
                      >
                        {update.isPending ? "Saving…" : "Mark completed"}
                      </button>
                    </div>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="ws-card">
          <EmptyState
            title="No bookings yet"
            body="Requests and provider responses will appear here when care is needed."
          />
        </div>
      )}
    </>
  );
}

function VendorsView({ state }: { state: WorkspaceState }) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<unknown>(null);
  const canVerify = ["coordinator_lead", "lead"].includes(
    state.user?.role ?? ""
  );
  const verification = useMutation({
    mutationFn: async ({ id, verified }: { id: string; verified: boolean }) => {
      const response = await fetch(
        `/api/v1/admin/vendors/${encodeURIComponent(id)}/verify`,
        {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ verified }),
        }
      );
      const body = (await response.json().catch(() => ({}))) as {
        error?: { message?: string } | string;
      };
      if (!response.ok) {
        const message =
          typeof body.error === "string" ? body.error : body.error?.message;
        throw new Error(message || `Request failed (${response.status})`);
      }
      return body;
    },
    onSuccess: () => {
      setError(null);
      queryClient.invalidateQueries({ queryKey: queryKeys.state });
    },
    onError: setError,
  });
  return (
    <>
      <PageHeader
        title="Vendors"
        description={
          canVerify
            ? "Review local providers and verify them before matching services to family needs."
            : "Review provider services and verification status. Verification is managed by a coordinator lead."
        }
      />
      {error ? <MutationError error={error} /> : null}
      <div className="ws-grid ws-grid-2">
        {state.vendors.length ? (
          state.vendors.map(vendor => (
            <article className="ws-card" key={vendor.id}>
              <div className="ws-card-head">
                <div>
                  <h3>{vendor.name}</h3>
                  <p>{vendor.kind ?? "Local care provider"}</p>
                </div>
                {vendor.verified ? (
                  <Status value="verified" />
                ) : (
                  <Status value="pending" />
                )}
              </div>
              <div className="ws-card-meta">
                <span>
                  <MapPin size={15} aria-hidden="true" />
                  {Array.isArray(vendor.areas)
                    ? vendor.areas.join(", ")
                    : (vendor.areas ?? "Areas not listed")}
                </span>
                {vendor.price ? <span>From ₹{vendor.price}</span> : null}
              </div>
              {canVerify ? (
                <div className="ws-actions">
                  <button
                    className={`ws-button ${vendor.verified ? "ws-button-secondary" : "ws-button-primary"} ws-button-small`}
                    type="button"
                    disabled={verification.isPending}
                    onClick={() =>
                      verification.mutate({
                        id: vendor.id,
                        verified: !vendor.verified,
                      })
                    }
                  >
                    {verification.isPending
                      ? "Updating verification…"
                      : vendor.verified
                        ? "Unverify vendor"
                        : "Verify vendor"}
                  </button>
                </div>
              ) : null}
            </article>
          ))
        ) : (
          <div className="ws-card">
            <EmptyState
              title="No vendors yet"
              body="Verified providers will show here once they are added."
            />
          </div>
        )}
      </div>
    </>
  );
}

function ReportsConsoleView({
  state,
  setLocation,
}: {
  state: WorkspaceState;
  setLocation: (path: string) => void;
}) {
  return (
    <>
      <PageHeader
        title="Reports"
        description="Weekly family summaries generated from the care record."
      />
      <div className="ws-table-wrap">
        <table className="ws-table">
          <thead>
            <tr>
              <th>Report</th>
              <th>Family</th>
              <th>Answered</th>
              <th>Adherence</th>
              <th>PDF</th>
            </tr>
          </thead>
          <tbody>
            {state.reports.length ? (
              state.reports.map(report => (
                <tr key={report.id}>
                  <td>
                    <strong>{report.title ?? "Weekly report"}</strong>
                    <br />
                    <span className="ws-eyebrow">
                      {report.week ?? "Week not set"}
                    </span>
                  </td>
                  <td>{familyFor(state, report.familyId)?.name ?? "Family"}</td>
                  <td>
                    {report.answered ?? 0} / {report.total ?? 0}
                  </td>
                  <td>
                    {typeof report.adherence === "number"
                      ? `${report.adherence}%`
                      : "—"}
                  </td>
                  <td>
                    <div className="ws-actions">
                      <button
                        className="ws-button ws-button-quiet ws-button-small"
                        type="button"
                        onClick={() =>
                          setLocation(`/console/reports/${report.id}`)
                        }
                      >
                        Open
                      </button>
                      <button
                        className="ws-button ws-button-secondary ws-button-small"
                        onClick={() =>
                          api
                            .downloadReport(report.id)
                            .catch(error =>
                              window.alert(
                                errorMessage(
                                  error,
                                  "Report could not be downloaded."
                                )
                              )
                            )
                        }
                      >
                        <FileDown size={16} aria-hidden="true" />
                        PDF
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={5}>
                  <EmptyState
                    title="No reports yet"
                    body="Reports will appear after a weekly care cycle is available."
                  />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
function ActivityView({ state }: { state: WorkspaceState }) {
  return (
    <>
      <PageHeader
        title="Activity"
        description="A chronological record of care-team updates."
      />
      {state.activity.length ? (
        <article className="ws-card">
          <div className="ws-timeline">
            {state.activity.map((item, index) => (
              <div
                className="ws-timeline-item"
                key={item.id ?? `${item.createdAt}-${index}`}
              >
                <span className="ws-timeline-dot" />
                <div className="ws-timeline-copy">
                  <strong>{item.text ?? item.action ?? "Care update"}</strong>
                  <p>
                    {item.level
                      ? statusText(item.level)
                      : "Recorded in workspace"}
                  </p>
                  <span className="ws-timeline-time">
                    {relative(item.createdAt)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </article>
      ) : (
        <div className="ws-card">
          <EmptyState
            title="No activity yet"
            body="The timeline will become useful as your team handles care work."
          />
        </div>
      )}
    </>
  );
}
function DesignSystemView() {
  return (
    <>
      <PageHeader
        title="Design system"
        description="Evening verandah tokens keep care work warm, legible and steady."
      />
      <div className="ws-grid ws-grid-2">
        <article className="ws-card">
          <h2>Care states</h2>
          <p>
            Every alert and mood uses a word, an icon and calm contrast. Urgent
            alerts do not flash or loop.
          </p>
          <div className="ws-card-meta">
            <Status value="urgent" />
            <Status value="high" />
            <Status value="watch" />
            <Status value="all well" />
          </div>
        </article>
        <article className="ws-card">
          <h2>Motion</h2>
          <p>
            Entrances use short transform and opacity transitions. Reduced
            motion removes non-essential movement.
          </p>
          <div className="ws-card-meta">
            <span>100 ms response</span>
            <span>300 ms card enter</span>
          </div>
        </article>
        <article className="ws-card">
          <h2>Typography</h2>
          <p style={{ fontSize: 17 }}>
            Large, warm body copy stays readable for parents and family members
            across time zones.
          </p>
        </article>
        <article className="ws-card">
          <h2>Credits</h2>
          <Credit />
          <div style={{ marginTop: 14 }}>
            <WhatsAppButton />
          </div>
        </article>
      </div>
    </>
  );
}
function AboutView() {
  return (
    <>
      <PageHeader
        title={`About ${APP_NAME}`}
        description="Care, concern, and a human thread between homes."
      />
      <article className="ws-card">
        <h2>A calm layer for family care</h2>
        <p>
          Kaalaji combines a friendly check-in, medicine reminders, escalation
          and practical local help. It never diagnoses, changes a medicine or
          replaces emergency services.
        </p>
        <div className="ws-section">
          <SafetyNotice />
          <div className="ws-list">
            <div className="ws-list-item">
              <div className="ws-list-copy">
                <strong>Version</strong>
                <span>{import.meta.env.VITE_APP_VERSION ?? "1.0.0"}</span>
              </div>
            </div>
            <div className="ws-list-item">
              <div className="ws-list-copy">
                <strong>Credits</strong>
                <span>{CREDIT.line}</span>
              </div>
            </div>
            <div className="ws-list-item">
              <div className="ws-list-copy">
                <strong>Contact</strong>
                <span>
                  {CREDIT.contact.label}: {CREDIT.contact.whatsapp}
                </span>
              </div>
              <a
                className="ws-button ws-button-secondary ws-button-small"
                href={CREDIT.contact.link}
                target="_blank"
                rel="noopener noreferrer"
              >
                Contact
              </a>
            </div>
          </div>
          <Credit />
        </div>
      </article>
    </>
  );
}
function AdminView({ location }: { state: WorkspaceState; location: string }) {
  return <AdminPanel location={location} />;
}

function ConsoleView({
  state,
  location,
  setLocation,
}: {
  state: WorkspaceState;
  location: string;
  setLocation: (path: string) => void;
}) {
  if (location === "/console/lead") {
    if (!["coordinator_lead", "lead"].includes(state.user?.role ?? ""))
      return (
        <div className="ws-error" role="alert">
          <ShieldCheck size={24} aria-hidden="true" />
          <h1>403 · Lead management is restricted</h1>
          <p>
            Coordinator assignments can only be changed by a coordinator lead.
          </p>
          <button
            className="ws-button ws-button-secondary ws-button-small"
            type="button"
            onClick={() => setLocation("/console")}
          >
            Return to queues
          </button>
          <div className="ws-credit">
            <Credit />
          </div>
        </div>
      );
    return <LeadConsole />;
  }
  if (location === "/console" || location === "/console/")
    return <QueueView state={state} setLocation={setLocation} />;
  if (location.startsWith("/console/seniors/")) {
    const seniorId = location.split("/").filter(Boolean)[2];
    return (
      <SeniorDetailView
        state={state}
        senior={state.seniors.find(item => item.id === seniorId)}
        setLocation={setLocation}
      />
    );
  }
  if (location.startsWith("/console/families/")) {
    const parts = location.split("/").filter(Boolean);
    const familyId = parts[2];
    const seniorId = parts[4];
    const senior = state.seniors.find(
      item => item.id === seniorId && item.familyId === familyId
    );
    if (parts[3] === "setup")
      return (
        <FamilySetupView
          state={{
            ...state,
            user: state.user ? { ...state.user, familyId } : state.user,
          }}
        />
      );
    if (senior && parts[5] === "privacy")
      return <FamilyPrivacy state={state} senior={senior} editable />;
    if (senior && parts[5] === "medicines")
      return (
        <MedicinesView state={state} senior={senior} role={state.user?.role} />
      );
    if (senior)
      return (
        <SeniorDetailView
          state={state}
          senior={senior}
          setLocation={setLocation}
        />
      );
    return (
      <FamilyDetailView
        state={state}
        familyId={familyId}
        setLocation={setLocation}
      />
    );
  }
  if (location === "/console/families")
    return <FamiliesView state={state} setLocation={setLocation} />;
  if (location === "/console/calls")
    return <CallsView state={state} setLocation={setLocation} />;
  if (location === "/console/vendors") return <VendorsView state={state} />;
  if (location === "/console/bookings") return <BookingsView state={state} />;
  if (location === "/console/reports")
    return <ReportsConsoleView state={state} setLocation={setLocation} />;
  if (location.startsWith("/console/reports/"))
    return (
      <ReportDetailView
        state={state}
        reportId={location.split("/").at(-1)}
        setLocation={setLocation}
      />
    );
  if (location === "/console/activity") return <ActivityView state={state} />;
  if (location === "/console/design-system") return <DesignSystemView />;
  if (location === "/console/about") return <AboutView />;
  return <QueueView state={state} setLocation={setLocation} />;
}

function VendorProfileView({
  vendor,
}: {
  vendor?: WorkspaceState["vendors"][number];
}) {
  return (
    <>
      <PageHeader
        title="Your vendor profile"
        description="This is the provider identity connected to your vendor account."
      />
      {vendor ? (
        <article className="ws-card">
          <div className="ws-card-head">
            <div>
              <h2>{vendor.name}</h2>
              <p>{vendor.kind ?? "Local care provider"}</p>
            </div>
            {vendor.verified ? (
              <Status value="verified" />
            ) : (
              <Status value="pending" />
            )}
          </div>
          <div className="ws-card-meta">
            <span>
              <MapPin size={15} aria-hidden="true" />
              {Array.isArray(vendor.areas)
                ? vendor.areas.join(", ")
                : (vendor.areas ?? "Areas not listed")}
            </span>
            {vendor.price ? <span>From ₹{vendor.price}</span> : null}
          </div>
        </article>
      ) : (
        <div className="ws-card">
          <EmptyState
            title="Vendor profile not found"
            body="Your account is not linked to a provider profile yet."
          />
        </div>
      )}
    </>
  );
}
function VendorView({
  state,
  location,
}: {
  state: WorkspaceState;
  location: string;
}) {
  const ownVendor =
    state.vendors.find(vendor => vendor.id === state.user?.familyId) ??
    state.vendors.find(vendor => vendor.name === state.user?.name);
  if (
    location === "/vendor" ||
    location === "/vendor/" ||
    location === "/vendor/bookings"
  )
    return <BookingsView state={state} vendorMode vendorId={ownVendor?.id} />;
  if (location === "/vendor/profile")
    return <VendorProfileView vendor={ownVendor} />;
  return <VendorProfileView vendor={ownVendor} />;
}

export default function Workspace() {
  const location = useLocation().pathname;
  const setLocation = useNavigate();
  const query = useQuery({
    queryKey: queryKeys.state,
    queryFn: api.state,
    staleTime: 20_000,
  });
  const state = query.data;
  const [selectedSeniorId, setSelectedSeniorId] = useState<string>();
  const familySeniors = state
    ? familySeniorsFor(state, state.user?.familyId)
    : [];
  useEffect(() => {
    if (
      !selectedSeniorId ||
      !familySeniors.some(item => item.id === selectedSeniorId)
    )
      setSelectedSeniorId(familySeniors[0]?.id);
  }, [selectedSeniorId, state?.user?.familyId, state?.seniors]);
  if (query.isLoading)
    return (
      <div className="workspace-shell">
        <main className="ws-main">
          <LoadingState />
        </main>
      </div>
    );
  if (query.isError || !state)
    return (
      <div className="workspace-shell">
        <main className="ws-main">
          <ErrorState
            message={
              query.error instanceof Error
                ? query.error.message
                : "Please try again."
            }
            retry={() => query.refetch()}
          />
        </main>
      </div>
    );
  const scope = roleScope(state.user?.role);
  const isAdmin = location.startsWith("/admin");
  const isVendor = location.startsWith("/vendor");
  const isConsole = location.startsWith("/console");
  const requestedScope = isAdmin
    ? "admin"
    : isVendor
      ? "vendor"
      : isConsole
        ? "coordinator console"
        : "family";
  const allowed =
    (isAdmin && scope === "admin") ||
    (isVendor && scope === "vendor") ||
    (isConsole && scope === "console") ||
    (!isAdmin && !isVendor && !isConsole && scope === "family");
  if (!allowed) return <ForbiddenView requested={requestedScope} />;
  const senior = seniorFor(state, state.user?.familyId, selectedSeniorId);
  const familySelector =
    scope === "family" ? (
      <ParentSelector
        seniors={familySeniors}
        selectedId={senior?.id}
        onChange={setSelectedSeniorId}
      />
    ) : undefined;
  return (
    <Shell
      state={state}
      location={location}
      setLocation={setLocation}
      familySelector={familySelector}
    >
      {isAdmin ? (
        <AdminView state={state} location={location} />
      ) : isVendor ? (
        <VendorView state={state} location={location} />
      ) : isConsole ? (
        <ConsoleView
          state={state}
          location={location}
          setLocation={setLocation}
        />
      ) : (
        <FamilyView
          state={state}
          senior={senior}
          location={location}
          setLocation={setLocation}
          role={state.user?.role}
        />
      )}
    </Shell>
  );
}
