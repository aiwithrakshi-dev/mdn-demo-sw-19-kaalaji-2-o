/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import {
  int,
  json,
  mysqlTable,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";
import type {
  ConsentEvidence,
  ConsentLanguage,
} from "../shared/consent-onboarding";

export type ConsentOnboardingStatus =
  | "in_progress"
  | "completed"
  | "paused"
  | "cancelled";

export const consentOnboardingSessions = mysqlTable(
  "consent_onboarding_sessions",
  {
    id: varchar("id", { length: 64 }).primaryKey(),
    seniorId: varchar("seniorId", { length: 64 }).notNull(),
    familyId: varchar("familyId", { length: 64 }).notNull(),
    coordinatorOpenId: varchar("coordinatorOpenId", { length: 128 }).notNull(),
    reason: varchar("reason", { length: 100 }).notNull(),
    language: varchar("language", { length: 8 })
      .$type<ConsentLanguage>()
      .notNull(),
    status: varchar("status", { length: 24 })
      .$type<ConsentOnboardingStatus>()
      .notNull(),
    step: int("step").notNull().default(0),
    answers: json("answers").$type<ConsentEvidence[]>().notNull(),
    startedAt: timestamp("startedAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
    completedAt: timestamp("completedAt"),
    pausedAt: timestamp("pausedAt"),
  }
);

export type ConsentOnboardingSession =
  typeof consentOnboardingSessions.$inferSelect;
export type InsertConsentOnboardingSession =
  typeof consentOnboardingSessions.$inferInsert;
