/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import {
  boolean,
  int,
  json,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

/** Existing platform user table, extended additively for Kaalaji email auth. */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 128 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }).unique(),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: varchar("role", { length: 32 }).default("user").notNull(),
  appRole: varchar("appRole", { length: 32 })
    .default("family_member")
    .notNull(),
  familyId: varchar("familyId", { length: 64 }),
  passwordHash: text("passwordHash"),
  timeZone: varchar("timeZone", { length: 80 }).default("Asia/Kolkata"),
  language: varchar("language", { length: 16 }).default("en"),
  failedLogins: int("failedLogins").default(0).notNull(),
  lockedUntil: timestamp("lockedUntil"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export const families = mysqlTable("families", {
  id: varchar("id", { length: 64 }).primaryKey(),
  name: varchar("name", { length: 160 }).notNull(),
  coordinatorId: varchar("coordinatorId", { length: 64 }),
  plan: varchar("plan", { length: 40 }).default("demo").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const sessions = mysqlTable("sessions", {
  id: varchar("id", { length: 128 }).primaryKey(),
  userId: int("userId").notNull(),
  tokenHash: varchar("tokenHash", { length: 128 }).notNull().unique(),
  expiresAt: timestamp("expiresAt").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  lastSeenAt: timestamp("lastSeenAt").defaultNow().notNull(),
  stepUpUntil: timestamp("stepUpUntil"),
});

export const seniors = mysqlTable("seniors", {
  id: varchar("id", { length: 64 }).primaryKey(),
  familyId: varchar("familyId", { length: 64 }).notNull(),
  name: varchar("name", { length: 160 }).notNull(),
  age: int("age").notNull(),
  area: varchar("area", { length: 160 }).notNull(),
  language: varchar("language", { length: 16 }).default("en").notNull(),
  phoneCiphertext: text("phoneCiphertext"),
  callWindow: json("callWindow").$type<{ start: string; end: string }>(),
  pausedUntil: timestamp("pausedUntil"),
  consent: json("consent").$type<Record<string, boolean>>().notNull(),
  coordinatorId: varchar("coordinatorId", { length: 64 }),
  addressCiphertext: text("addressCiphertext"),
  healthNotesCiphertext: text("healthNotesCiphertext"),
  status: varchar("status", { length: 24 }).default("active").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const seniorConsents = mysqlTable("senior_consents", {
  id: varchar("id", { length: 64 }).primaryKey(),
  seniorId: varchar("seniorId", { length: 64 }).notNull(),
  scope: json("scope").$type<Record<string, boolean>>().notNull(),
  givenBy: varchar("givenBy", { length: 80 }).notNull(),
  evidence: varchar("evidence", { length: 255 }),
  givenAt: timestamp("givenAt").defaultNow().notNull(),
  withdrawnAt: timestamp("withdrawnAt"),
});

export const medicines = mysqlTable("medicines", {
  id: varchar("id", { length: 64 }).primaryKey(),
  seniorId: varchar("seniorId", { length: 64 }).notNull(),
  name: varchar("name", { length: 160 }).notNull(),
  strength: varchar("strength", { length: 80 }).notNull(),
  instructions: text("instructions").notNull(),
  times: json("times").$type<string[]>().notNull(),
  stock: int("stock").default(0).notNull(),
  critical: boolean("critical").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const doses = mysqlTable("doses", {
  id: varchar("id", { length: 64 }).primaryKey(),
  medicineId: varchar("medicineId", { length: 64 }).notNull(),
  status: varchar("status", { length: 16 }).notNull(),
  scheduledAt: timestamp("scheduledAt").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const calls = mysqlTable("calls", {
  id: varchar("id", { length: 64 }).primaryKey(),
  seniorId: varchar("seniorId", { length: 64 }).notNull(),
  language: varchar("language", { length: 8 }).default("en").notNull(),
  status: varchar("status", { length: 24 }).default("active").notNull(),
  scriptStep: int("scriptStep").default(0).notNull(),
  transcript: json("transcript")
    .$type<Array<{ speaker: string; text: string }>>()
    .notNull(),
  replies: json("replies").$type<string[]>().notNull(),
  /** Nullable for backwards-compatible reads of calls created before snapshots. */
  scriptSnapshot:
    json("scriptSnapshot").$type<
      Array<{ key: string; prompt: string; choices: Record<string, string> }>
    >(),
  medicineSnapshot:
    json("medicineSnapshot").$type<Array<{ id: string; name: string }>>(),
  redFlag: varchar("redFlag", { length: 80 }),
  startedAt: timestamp("startedAt").defaultNow().notNull(),
  endedAt: timestamp("endedAt"),
});

export const checkins = mysqlTable("checkins", {
  id: varchar("id", { length: 64 }).primaryKey(),
  seniorId: varchar("seniorId", { length: 64 }).notNull(),
  callId: varchar("callId", { length: 64 }),
  mood: varchar("mood", { length: 24 }).default("unknown").notNull(),
  moodReason: text("moodReason"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  transcript: json("transcript")
    .$type<Array<{ speaker: string; text: string }>>()
    .notNull(),
  message: text("message"),
  sleep: varchar("sleep", { length: 80 }),
  food: varchar("food", { length: 80 }),
  needs: json("needs").$type<string[]>().notNull(),
});

export const alerts = mysqlTable("alerts", {
  id: varchar("id", { length: 64 }).primaryKey(),
  seniorId: varchar("seniorId", { length: 64 }).notNull(),
  level: varchar("level", { length: 16 }).notNull(),
  summary: text("summary").notNull(),
  status: varchar("status", { length: 16 }).default("open").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  steps: json("steps")
    .$type<
      Array<{
        name: string;
        channel: string;
        sentAt: string;
        acknowledgedAt?: string;
      }>
    >()
    .notNull(),
  resolution: text("resolution"),
});

export const needs = mysqlTable("needs", {
  id: varchar("id", { length: 64 }).primaryKey(),
  seniorId: varchar("seniorId", { length: 64 }).notNull(),
  kind: varchar("kind", { length: 60 }).notNull(),
  details: text("details").notNull(),
  status: varchar("status", { length: 20 }).default("requested").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const vendors = mysqlTable("vendors", {
  id: varchar("id", { length: 64 }).primaryKey(),
  name: varchar("name", { length: 180 }).notNull(),
  kind: varchar("kind", { length: 40 }).notNull(),
  areas: json("areas").$type<string[]>().notNull(),
  verified: boolean("verified").default(false).notNull(),
  price: varchar("price", { length: 80 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const bookings = mysqlTable("bookings", {
  id: varchar("id", { length: 64 }).primaryKey(),
  seniorId: varchar("seniorId", { length: 64 }).notNull(),
  needId: varchar("needId", { length: 64 }).notNull(),
  vendorId: varchar("vendorId", { length: 64 }).notNull(),
  service: varchar("service", { length: 100 }).notNull(),
  slot: varchar("slot", { length: 100 }).notNull(),
  status: varchar("status", { length: 20 }).default("requested").notNull(),
  price: varchar("price", { length: 80 }).notNull(),
  note: text("note"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const reports = mysqlTable("reports", {
  id: varchar("id", { length: 64 }).primaryKey(),
  familyId: varchar("familyId", { length: 64 }).notNull(),
  week: varchar("week", { length: 20 }).notNull(),
  title: varchar("title", { length: 200 }).notNull(),
  summary: text("summary").notNull(),
  answered: int("answered").default(0).notNull(),
  total: int("total").default(0).notNull(),
  adherence: int("adherence").default(0).notNull(),
  coordinatorNote: text("coordinatorNote"),
  pdfPath: varchar("pdfPath", { length: 255 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const messages = mysqlTable("messages", {
  id: varchar("id", { length: 64 }).primaryKey(),
  seniorId: varchar("seniorId", { length: 64 }).notNull(),
  body: text("body").notNull(),
  direction: varchar("direction", { length: 24 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const activity = mysqlTable("activity", {
  id: varchar("id", { length: 64 }).primaryKey(),
  familyId: varchar("familyId", { length: 64 }),
  userId: int("userId"),
  action: varchar("action", { length: 120 }).notNull(),
  details: text("details"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const notifications = mysqlTable("notifications", {
  id: varchar("id", { length: 64 }).primaryKey(),
  userId: int("userId").notNull(),
  alertId: varchar("alertId", { length: 64 }),
  title: varchar("title", { length: 200 }).notNull(),
  body: text("body").notNull(),
  readAt: timestamp("readAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const invites = mysqlTable("invites", {
  id: varchar("id", { length: 64 }).primaryKey(),
  familyId: varchar("familyId", { length: 64 }).notNull(),
  email: varchar("email", { length: 320 }).notNull(),
  role: varchar("role", { length: 24 }).default("family_member").notNull(),
  tokenHash: varchar("tokenHash", { length: 128 }).notNull().unique(),
  expiresAt: timestamp("expiresAt").notNull(),
  usedAt: timestamp("usedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const passwordResets = mysqlTable("password_resets", {
  id: varchar("id", { length: 64 }).primaryKey(),
  userId: int("userId").notNull(),
  tokenHash: varchar("tokenHash", { length: 128 }).notNull().unique(),
  expiresAt: timestamp("expiresAt").notNull(),
  usedAt: timestamp("usedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const jobs = mysqlTable("jobs", {
  id: varchar("id", { length: 64 }).primaryKey(),
  kind: varchar("kind", { length: 60 }).notNull(),
  payload: json("payload").$type<Record<string, unknown>>().notNull(),
  status: varchar("status", { length: 20 }).default("queued").notNull(),
  attempts: int("attempts").default(0).notNull(),
  lockedAt: timestamp("lockedAt"),
  runAt: timestamp("runAt").defaultNow().notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type Family = typeof families.$inferSelect;
export type Senior = typeof seniors.$inferSelect;
export type Medicine = typeof medicines.$inferSelect;
export type Dose = typeof doses.$inferSelect;
export type Checkin = typeof checkins.$inferSelect;
export type Alert = typeof alerts.$inferSelect;
export type Need = typeof needs.$inferSelect;
export type Vendor = typeof vendors.$inferSelect;
export type Booking = typeof bookings.$inferSelect;
export type Report = typeof reports.$inferSelect;
export type Message = typeof messages.$inferSelect;
