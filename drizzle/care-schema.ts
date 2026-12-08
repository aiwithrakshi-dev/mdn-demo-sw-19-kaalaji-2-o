/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

/** Sensitive care-only fields kept separate from the base senior record. */
export const seniorCareProfiles = mysqlTable("senior_care_profiles", {
  id: varchar("id", { length: 64 }).primaryKey(),
  familyId: varchar("familyId", { length: 64 }).notNull(),
  seniorId: varchar("seniorId", { length: 64 }).notNull(),
  emergencyCiphertext: text("emergencyCiphertext"),
  doctorCiphertext: text("doctorCiphertext"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type SeniorCareProfile = typeof seniorCareProfiles.$inferSelect;
export type InsertSeniorCareProfile = typeof seniorCareProfiles.$inferInsert;
