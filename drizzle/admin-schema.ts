/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import {
  boolean,
  index,
  int,
  json,
  mysqlTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";

export type AdminSettingValue = Record<string, unknown> | unknown[];

/** JSON-backed platform settings. Plans and call-script settings live here, not in UI fixtures. */
export const appSettings = mysqlTable(
  "app_settings",
  {
    key: varchar("key", { length: 120 }).primaryKey(),
    valueJSON: json("valueJSON").$type<AdminSettingValue>().notNull(),
    description: text("description"),
    updatedBy: int("updatedBy"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => ({
    updatedAtIdx: index("app_settings_updated_at_idx").on(table.updatedAt),
  })
);

/** Immutable-ish, auditable versions of approved deterministic call scripts. */
export const callScriptVersions = mysqlTable(
  "call_script_versions",
  {
    id: int("id").autoincrement().primaryKey(),
    language: varchar("language", { length: 8 }).notNull(),
    version: int("version").notNull(),
    status: varchar("status", { length: 16 }).default("draft").notNull(),
    scriptJSON: json("scriptJSON").$type<Record<string, unknown>>().notNull(),
    createdBy: int("createdBy"),
    approvedBy: int("approvedBy"),
    approvedAt: timestamp("approvedAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => ({
    languageVersionIdx: uniqueIndex(
      "call_script_versions_language_version_uq"
    ).on(table.language, table.version),
    statusIdx: index("call_script_versions_status_idx").on(table.status),
  })
);

/** Video metadata points at object storage URLs; binary media never belongs in this table. */
export const videos = mysqlTable(
  "videos",
  {
    id: varchar("id", { length: 64 }).primaryKey(),
    slug: varchar("slug", { length: 160 }).notNull(),
    title: varchar("title", { length: 240 }).notNull(),
    description: text("description"),
    mimeType: varchar("mimeType", { length: 80 }).notNull(),
    objectStorageURL: varchar("objectStorageURL", { length: 1024 }).notNull(),
    posterObjectStorageURL: varchar("posterObjectStorageURL", { length: 1024 }),
    durationSeconds: int("durationSeconds"),
    width: int("width"),
    height: int("height"),
    metadataJSON: json("metadataJSON").$type<Record<string, unknown>>(),
    published: boolean("published").default(false).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => ({
    slugUq: uniqueIndex("videos_slug_uq").on(table.slug),
    publishedIdx: index("videos_published_idx").on(table.published),
  })
);

export type AppSetting = typeof appSettings.$inferSelect;
export type CallScriptVersion = typeof callScriptVersions.$inferSelect;
export type Video = typeof videos.$inferSelect;
