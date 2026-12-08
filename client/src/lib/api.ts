/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */

export type Role =
  | "family"
  | "member"
  | "coordinator"
  | "lead"
  | "vendor"
  | "admin"
  | string;

export interface KaalajiUser {
  id?: string;
  name: string;
  email: string;
  role: Role;
  familyId?: string;
  timeZone?: string;
  language?: string;
}

export interface Family {
  id: string;
  name: string;
  coordinatorId?: string;
}

export interface Senior {
  id: string;
  familyId: string;
  name: string;
  age?: number;
  area?: string;
  language?: string;
  callWindow?: string | { start?: string; end?: string };
  pausedUntil?: string | null;
  consent?: Record<string, boolean>;
  coordinator?: string | { id?: string; name?: string } | null;
  slug?: string;
}

export interface Medicine {
  id: string;
  seniorId: string;
  name: string;
  strength?: string;
  instructions?: string;
  times: string[];
  stock?: number;
  critical?: boolean;
}

export interface Dose {
  id: string;
  medicineId: string;
  status: "taken" | "missed" | "unsure" | string;
  scheduledAt?: string;
}

export interface TranscriptLine {
  speaker: string;
  text: string;
}

export interface Checkin {
  id: string;
  seniorId: string;
  mood?: string;
  moodReason?: string;
  createdAt?: string;
  transcript?: TranscriptLine[];
  message?: string;
  sleep?: string;
  food?: string;
  needs?: string[] | string;
}

export interface AlertStep {
  name: string;
  channel?: string;
  sentAt?: string;
  acknowledgedAt?: string | null;
}

export interface Alert {
  id: string;
  seniorId: string;
  level: "urgent" | "high" | "watch" | string;
  summary: string;
  status: "open" | "acknowledged" | "resolved" | string;
  createdAt?: string;
  steps?: AlertStep[];
  resolution?: string;
}

export interface Need {
  id: string;
  seniorId: string;
  kind: string;
  details?: string;
  status?: string;
}

export interface Vendor {
  id: string;
  name: string;
  kind?: string;
  areas?: string[] | string;
  verified?: boolean;
  price?: number | string;
}

export interface Booking {
  id: string;
  seniorId: string;
  needId?: string;
  vendorId?: string;
  service?: string;
  slot?: string;
  status?: string;
  price?: number | string;
  note?: string;
}

export interface Report {
  id: string;
  familyId?: string;
  week?: string;
  title?: string;
  summary?: string;
  answered?: number;
  total?: number;
  adherence?: number;
  coordinatorNote?: string;
  timeZone?: string;
  content?: MemberReportDocument | null;
}

export interface MemberReportDocument {
  version: number;
  weekStart: string;
  generatedAt: string;
  seniors: MemberSeniorReportContent[];
}

export interface MemberSeniorReportContent {
  seniorId: string;
  seniorLabel: string;
  checkins: { answered: number; total: number; denominator: "checkins" | "calls" } | null;
  moodWords: { day: string; mood: string; words: string[] }[] | null;
  medsDoses: {
    medicineId: string;
    name: string;
    doseCounts: { scheduled: number; taken: number; missed: number; unsure: number; adherencePercent: number };
  }[] | null;
  alertsResolution: { summary: string; status: string; resolution: string | null }[] | null;
  bookings: { service: string; status: string; slot: string }[] | null;
  messages: { body: string }[] | null;
  coordinatorNote: string | null;
}

export interface Message {
  id: string;
  seniorId: string;
  body: string;
  direction?: string;
  createdAt?: string;
}

export interface ActivityItem {
  id?: string;
  text?: string;
  action?: string;
  createdAt?: string;
  level?: string;
  seniorId?: string;
}

export interface NotificationItem {
  id?: string;
  title?: string;
  body?: string;
  read?: boolean;
  createdAt?: string;
}

export interface WorkspaceState {
  user?: KaalajiUser | null;
  families: Family[];
  seniors: Senior[];
  medicines: Medicine[];
  doses: Dose[];
  checkins: Checkin[];
  alerts: Alert[];
  needs: Need[];
  vendors: Vendor[];
  bookings: Booking[];
  reports: Report[];
  messages: Message[];
  activity: ActivityItem[];
  notifications: NotificationItem[];
}

export interface AuthResult {
  user?: KaalajiUser;
  role?: Role;
  redirect?: string;
  message?: string;
}

export interface SimulatorState {
  senior?: Senior;
  script?: Array<
    | string
    | {
        id?: string;
        question?: string;
        prompt?: string;
        text?: string;
        choices?: string[];
      }
  >;
  medicines?: Medicine[];
  callId?: string;
  transcript?: TranscriptLine[];
  step?: number;
  status?: string;
  text?: string;
  done?: boolean;
  alertId?: string;
  redFlag?:
    | boolean
    | {
        triggered?: boolean;
        summary?: string;
        level?: string;
        emergencyNumber?: string;
        message?: string;
      };
  redFlagTriggered?: boolean;
  redFlagSummary?: string;
  [key: string]: unknown;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

const API_ROOT = "/api/v1";

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type"))
    headers.set("Content-Type", "application/json");
  const response = await fetch(`${API_ROOT}${path}`, {
    ...init,
    headers,
    credentials: "include",
  });
  const raw = await response.text();
  let payload: unknown = null;
  try {
    payload = raw ? JSON.parse(raw) : null;
  } catch {
    payload = raw;
  }
  if (!response.ok) {
    const errorPayload = payload as {
      message?: unknown;
      error?: unknown;
    } | null;
    const nestedError = errorPayload?.error;
    const messageValue =
      errorPayload?.message ??
      (typeof nestedError === "object" && nestedError !== null
        ? (nestedError as { message?: unknown }).message
        : nestedError);
    const message =
      typeof messageValue === "string" && messageValue.trim()
        ? messageValue
        : typeof payload === "string" && payload.trim()
          ? payload
          : `Request failed (${response.status})`;
    if (response.status === 428) {
      await new Promise<void>((resolve, reject) =>
        window.dispatchEvent(
          new CustomEvent("kaalaji-step-up", { detail: { resolve, reject } })
        )
      );
      return request<T>(path, init);
    }
    throw new ApiError(message, response.status);
  }
  return payload as T;
}

const json = (method: string, body?: unknown): RequestInit => ({
  method,
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
});

export function normalizeState(
  payload: WorkspaceState | { state?: WorkspaceState }
): WorkspaceState {
  const state =
    "state" in payload && payload.state
      ? payload.state
      : (payload as WorkspaceState);
  return {
    user: state.user ?? null,
    families: Array.isArray(state.families) ? state.families : [],
    seniors: Array.isArray(state.seniors) ? state.seniors : [],
    medicines: Array.isArray(state.medicines) ? state.medicines : [],
    doses: Array.isArray(state.doses) ? state.doses : [],
    checkins: Array.isArray(state.checkins) ? state.checkins : [],
    alerts: Array.isArray(state.alerts) ? state.alerts : [],
    needs: Array.isArray(state.needs) ? state.needs : [],
    vendors: Array.isArray(state.vendors) ? state.vendors : [],
    bookings: Array.isArray(state.bookings) ? state.bookings : [],
    reports: Array.isArray(state.reports) ? state.reports : [],
    messages: Array.isArray(state.messages) ? state.messages : [],
    activity: Array.isArray(state.activity) ? state.activity : [],
    notifications: Array.isArray(state.notifications)
      ? state.notifications
      : [],
  };
}

export const api = {
  memberSharing: (seniorId: string) => request<{ seniorId: string; globalConsent: Record<string, boolean>; members: Array<{ userId: number; name: string | null; scope: Record<string, boolean> | null; effectiveScope: Record<string, boolean>; givenAt: string | null }> }>(`/seniors/${encodeURIComponent(seniorId)}/sharing`),
  saveMemberSharing: (seniorId: string, userId: number, body: { scope: Record<string, boolean>; reason: string; evidence: string }) => request(`/seniors/${encodeURIComponent(seniorId)}/sharing/${userId}`, json("PUT", body)),
  state: () =>
    request<WorkspaceState | { state?: WorkspaceState }>("/state").then(
      normalizeState
    ),
  me: () =>
    request<{ user: KaalajiUser }>("/auth/me").then(result => result.user),
  login: (body: { email: string; password: string }) =>
    request<AuthResult>("/auth/login", json("POST", body)),
  logout: () => request<{ ok: boolean }>("/auth/logout", json("POST")),
  signup: (body: { name: string; email: string; password: string }) =>
    request<AuthResult>("/auth/signup", json("POST", body)),
  forgotPassword: (email: string) =>
    request<{ message?: string; demoLink?: string }>(
      "/auth/forgot-password",
      json("POST", { email })
    ),
  resetPassword: (token: string, password: string) =>
    request<AuthResult>(
      "/auth/reset-password",
      json("POST", { token, password })
    ),
  invite: (token: string, body: { name: string; password: string }) =>
    request<AuthResult>("/auth/invite", json("POST", { token, ...body })),
  addMedicine: (body: Omit<Medicine, "id">) =>
    request<Medicine>("/medicines", json("POST", body)),
  updateMedicine: (id: string, body: Partial<Medicine>) =>
    request<Medicine>(
      `/medicines/${encodeURIComponent(id)}`,
      json("PATCH", body)
    ),
  logDose: (body: { medicineId: string; status: string }) =>
    request<Dose>("/doses", json("POST", body)),
  acknowledgeAlert: (id: string) =>
    request<Alert>(
      `/alerts/${encodeURIComponent(id)}/acknowledge`,
      json("POST")
    ),
  resolveAlert: (id: string, note: string) =>
    request<Alert>(
      `/alerts/${encodeURIComponent(id)}/resolve`,
      json("POST", { note })
    ),
  addNeed: (body: { seniorId: string; kind: string; details: string }) =>
    request<Need>("/needs", json("POST", body)),
  addBooking: (body: { needId: string; vendorId: string; slot: string }) =>
    request<Booking>("/bookings", json("POST", body)),
  updateBooking: (id: string, body: { status?: string; note?: string }) =>
    request<Booking>(
      `/bookings/${encodeURIComponent(id)}`,
      json("PATCH", body)
    ),
  sendMessage: (body: { seniorId: string; body: string }) =>
    request<Message>("/messages", json("POST", body)),
  updateSenior: (id: string, body: Partial<Senior>) =>
    request<Senior>(`/seniors/${encodeURIComponent(id)}`, json("PATCH", body)),
  updateSettings: (body: { timeZone?: string; language?: string }) =>
    request<KaalajiUser>("/auth/settings", json("PATCH", body)),
  resetDemo: () =>
    request<{ ok: boolean; message?: string }>("/demo/reset", json("POST")),
  downloadReport: async (id: string) => {
    const url = `${API_ROOT}/reports/${encodeURIComponent(id)}/pdf`;
    let r = await fetch(url, { credentials: "include" });
    if (r.status === 428) {
      await new Promise<void>((resolve, reject) =>
        window.dispatchEvent(
          new CustomEvent("kaalaji-step-up", { detail: { resolve, reject } })
        )
      );
      r = await fetch(url, { credentials: "include" });
    }
    if (!r.ok) throw new ApiError("Report could not be downloaded.", r.status);
    const blob = await r.blob();
    const href = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = href;
    a.download = "kaalaji-weekly-report.pdf";
    a.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  },
  reportPdf: (id: string) =>
    `${API_ROOT}/reports/${encodeURIComponent(id)}/pdf`,
  startCall: (body: { seniorId: string }) =>
    request<{
      link?: string;
      slug?: string;
      simulator?: string;
      [key: string]: unknown;
    }>("/calls", json("POST", body)),
  simulator: (slug: string) =>
    request<SimulatorState>(`/simulator/${encodeURIComponent(slug)}`),
  simulatorStart: (slug: string, language?: string) =>
    request<SimulatorState>(
      `/simulator/${encodeURIComponent(slug)}/start`,
      json("POST", { language })
    ),
  simulatorReply: (slug: string, body: { callId: string; text: string }) =>
    request<SimulatorState>(
      `/simulator/${encodeURIComponent(slug)}/reply`,
      json("POST", body)
    ),
  simulatorFinish: (slug: string, body: { callId: string }) =>
    request<SimulatorState>(
      `/simulator/${encodeURIComponent(slug)}/finish`,
      json("POST", body)
    ),
};

export const queryKeys = {
  state: ["kaalaji", "state"] as const,
  simulator: (slug: string) => ["kaalaji", "simulator", slug] as const,
};
