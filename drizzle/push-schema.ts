/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import {
  index,
  int,
  json,
  mysqlTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";

/** One generated VAPID key pair per installation. The private key is never serialized by the API. */
export const pushSettings = mysqlTable("push_settings", {
  id: varchar("id", { length: 32 }).primaryKey(),
  vapidPublicKey: varchar("vapidPublicKey", { length: 512 }).notNull(),
  vapidPrivateKey: varchar("vapidPrivateKey", { length: 512 }).notNull(),
  subject: varchar("subject", { length: 320 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

/** Browser subscriptions are private rows scoped to the owning authenticated user. */
export const pushSubscriptions = mysqlTable(
  "push_subscriptions",
  {
    id: varchar("id", { length: 64 }).primaryKey(),
    userId: int("userId").notNull(),
    endpoint: varchar("endpoint", { length: 2048 }).notNull(),
    endpointHash: varchar("endpointHash", { length: 64 }).notNull(),
    subscriptionJSON: json("subscriptionJSON")
      .$type<{
        endpoint: string;
        expirationTime?: number | null;
        keys: { p256dh: string; auth: string };
      }>()
      .notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => ({
    endpointHashUq: uniqueIndex("push_subscriptions_endpoint_hash_uq").on(
      table.endpointHash
    ),
    userIdx: index("push_subscriptions_user_idx").on(table.userId),
  })
);

export type PushSetting = typeof pushSettings.$inferSelect;
export type PushSubscription = typeof pushSubscriptions.$inferSelect;
export type InsertPushSubscription = typeof pushSubscriptions.$inferInsert;
