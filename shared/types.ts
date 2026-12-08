/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import type {
  Alert,
  Booking,
  Checkin,
  Dose,
  Family,
  Medicine,
  Message,
  Need,
  Report,
  Senior,
  User,
  Vendor,
} from "../drizzle/schema";

export type * from "../drizzle/schema";
export * from "./_core/errors";

export type Consent = {
  calls: boolean;
  recordings: boolean;
  mood: boolean;
  medicines: boolean;
  messages: boolean;
  healthNotes: boolean;
};

export type StateUser = Pick<User, "id" | "name" | "email" | "appRole" | "familyId" | "timeZone"> & { role: string };
export type StateSenior = Pick<Senior, "id" | "familyId" | "name" | "age" | "area" | "language" | "callWindow" | "pausedUntil" | "coordinatorId"> & { consent: Consent; coordinator?: { id: string; name: string } | null };
export type StateMedicine = Pick<Medicine, "id" | "seniorId" | "name" | "strength" | "instructions" | "times" | "stock" | "critical">;
export type StateDose = Pick<Dose, "id" | "medicineId" | "status" | "scheduledAt">;
export type StateCheckin = Pick<Checkin, "id" | "seniorId" | "mood" | "moodReason" | "createdAt" | "transcript" | "message" | "sleep" | "food" | "needs">;
export type StateAlert = Pick<Alert, "id" | "seniorId" | "level" | "summary" | "status" | "createdAt" | "steps" | "resolution">;
export type StateNeed = Pick<Need, "id" | "seniorId" | "kind" | "details" | "status">;
export type StateVendor = Pick<Vendor, "id" | "name" | "kind" | "areas" | "verified" | "price">;
export type StateBooking = Pick<Booking, "id" | "seniorId" | "needId" | "vendorId" | "service" | "slot" | "status" | "price" | "note">;
export type StateReport = Pick<Report, "id" | "familyId" | "week" | "title" | "summary" | "answered" | "total" | "adherence" | "coordinatorNote">;
export type StateMessage = Pick<Message, "id" | "seniorId" | "body" | "direction" | "createdAt">;

export type KaalajiState = {
  user: StateUser | null;
  families: Array<Pick<Family, "id" | "name" | "coordinatorId">>;
  seniors: StateSenior[];
  medicines: StateMedicine[];
  doses: StateDose[];
  checkins: StateCheckin[];
  alerts: StateAlert[];
  needs: StateNeed[];
  vendors: StateVendor[];
  bookings: StateBooking[];
  reports: StateReport[];
  messages: StateMessage[];
  activity: Array<{ id: string; familyId: string | null; action: string; details: string | null; createdAt: Date }>;
  notifications: Array<{ id: string; alertId: string | null; title: string; body: string; readAt: Date | null; createdAt: Date }>;
};

export const REST_STATE_KEYS = ["user", "families", "seniors", "medicines", "doses", "checkins", "alerts", "needs", "vendors", "bookings", "reports", "messages", "activity", "notifications"] as const;
