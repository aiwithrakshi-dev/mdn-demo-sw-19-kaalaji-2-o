/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import {
  mysqlTable,
  varchar,
  int,
  json,
  timestamp,
} from "drizzle-orm/mysql-core";
import type { MemberSharing } from "../shared/privacy";
/** Current projection; each change also appends an immutable senior_consents event. */
export const seniorMemberSharing = mysqlTable("senior_member_sharing", {
  id: varchar("id", { length: 64 }).primaryKey(),
  familyId: varchar("familyId", { length: 64 }).notNull(),
  seniorId: varchar("seniorId", { length: 64 }).notNull(),
  userId: int("userId").notNull(),
  scope: json("scope").$type<MemberSharing>().notNull(),
  givenBy: varchar("givenBy", { length: 128 }).notNull(),
  evidence: varchar("evidence", { length: 255 }).notNull(),
  givenAt: timestamp("givenAt", { mode: "date" }).defaultNow().notNull(),
});
