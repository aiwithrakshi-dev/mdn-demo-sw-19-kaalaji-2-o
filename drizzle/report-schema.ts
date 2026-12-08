/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */

import {
  int,
  json,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";
import type {
  MemberReportDocument,
  ReportPrivacyProjection,
} from "../shared/member-reports";

/** Recipient-scoped report content; reports remains the family-level compatibility record. */
export const reportRecipients = mysqlTable("report_recipients", {
  id: varchar("id", { length: 64 }).primaryKey(),
  reportId: varchar("reportId", { length: 64 }).notNull(),
  userId: int("userId").notNull(),
  familyId: varchar("familyId", { length: 64 }).notNull(),
  timeZone: varchar("timeZone", { length: 80 }).notNull(),
  weekStart: varchar("weekStart", { length: 10 }).notNull(),
  contentJson: json("contentJSON").$type<MemberReportDocument>().notNull(),
  privacySnapshot: json("privacySnapshot")
    .$type<Record<string, ReportPrivacyProjection>>()
    .notNull(),
  delivery: varchar("delivery", { length: 32 })
    .notNull()
    .default("in_app_ready"),
  pdfPath: varchar("pdfPath", { length: 255 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

/** Explicit simulated email outbox. Rows are metadata only; no provider is called. */
export const reportEmailOutbox = mysqlTable("report_email_outbox", {
  id: varchar("id", { length: 64 }).primaryKey(),
  reportRecipientId: varchar("reportRecipientId", { length: 64 }).notNull(),
  reportId: varchar("reportId", { length: 64 }).notNull(),
  userId: int("userId").notNull(),
  familyId: varchar("familyId", { length: 64 }).notNull(),
  weekStart: varchar("weekStart", { length: 10 }).notNull(),
  toEmail: varchar("toEmail", { length: 320 }),
  subject: varchar("subject", { length: 200 }).notNull(),
  body: text("body").notNull(),
  status: varchar("status", { length: 32 })
    .notNull()
    .default("simulated_not_sent"),
  metadata: json("metadata")
    .$type<{ simulated: true; channel: "email"; reason: string }>()
    .notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type ReportRecipient = typeof reportRecipients.$inferSelect;
export type InsertReportRecipient = typeof reportRecipients.$inferInsert;
export type ReportEmailOutbox = typeof reportEmailOutbox.$inferSelect;
export type InsertReportEmailOutbox = typeof reportEmailOutbox.$inferInsert;
