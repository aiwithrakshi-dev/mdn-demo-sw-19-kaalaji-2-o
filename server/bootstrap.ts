/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import path from "node:path";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { getDb } from "./db";
import { families } from "../drizzle/schema";
import { seedDemoData } from "../scripts/seed";
import { ensureApprovedCallScriptTemplates } from "./approved-call-script";

let migrated = false;
export async function migrateDatabase() {
  if (migrated) return true;
  if (!process.env.DATABASE_URL) return false;
  const db = await getDb();
  if (!db) return false;
  await migrate(db, {
    migrationsFolder: path.resolve(process.cwd(), "drizzle"),
  });
  // Add only safe, medicine-aware approved versions; never rewrite legacy rows.
  await ensureApprovedCallScriptTemplates(db);
  migrated = true;
  return true;
}

export async function seedIfEmpty() {
  const db = await getDb();
  if (!db) return false;
  const existing = await db.select({ id: families.id }).from(families).limit(1);
  if (existing.length > 0) return false;
  await seedDemoData();
  return true;
}
