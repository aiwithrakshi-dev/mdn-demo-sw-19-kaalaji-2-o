/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import fs from "node:fs";
import { eq } from "drizzle-orm";
import { getDb, closeDb } from "../server/db";
import { seniors } from "../drizzle/schema";
import { seniorCareProfiles } from "../drizzle/care-schema";
import { decryptSensitive } from "../server/security";

async function main() {
  if (process.env.ENCRYPTION_AUDIT_CONFIRM !== "true") throw new Error("Opt in with ENCRYPTION_AUDIT_CONFIRM=true. Creates one fictional parent with all consent false; never resets or deletes data.");
  const base = "http://127.0.0.1:3000/api/v1";
  const login = await fetch(base + "/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "priya@raofamily.demo", password: "Demo@12345" }) });
  if (!login.ok) throw new Error("Fictional audit login failed");
  const cookie = login.headers.get("set-cookie")?.split(";")[0];
  if (!cookie) throw new Error("Session cookie missing");
  const expected = {
    phone: "Fictional number: not dialable",
    address: "Fictional encryption audit home; not a real address",
    emergency: "Fictional neighbour, no real contact details",
    doctor: "Fictional doctor; no clinical advice",
    healthNotes: "Fictional observation only · ಕನ್ನಡ · हिन्दी · not a diagnosis",
  };
  const created = await fetch(base + "/seniors", { method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie }, body: JSON.stringify({ familyId: "family-rao", name: "Fictional encryption audit " + Date.now(), age: 74, area: "Hassan (fictional audit)", language: "kn", callwindow: { start: "09:00", end: "09:15" }, phone: expected.phone, address: expected.address, emergcontacts: expected.emergency, doctor: expected.doctor, healthNotes: expected.healthNotes }) });
  if (created.status !== 201) throw new Error("Fictional encrypted profile creation failed: HTTP " + created.status);
  const body = await created.json() as { senior: { id: string } };
  const db = await getDb();
  if (!db) throw new Error("Managed database unavailable");
  const senior = (await db.select().from(seniors).where(eq(seniors.id, body.senior.id)))[0];
  const care = (await db.select().from(seniorCareProfiles).where(eq(seniorCareProfiles.seniorId, body.senior.id)))[0];
  const encrypted = { phone: senior.phoneCiphertext, address: senior.addressCiphertext, emergency: care.emergencyCiphertext, doctor: care.doctorCiphertext, healthNotes: senior.healthNotesCiphertext };
  const checks = (Object.keys(expected) as Array<keyof typeof expected>).map(field => ({ field, populated: Boolean(encrypted[field]), ciphertextNotPlaintext: encrypted[field] !== expected[field], authenticatedRoundTrip: decryptSensitive(encrypted[field]) === expected[field] }));
  const callsDisabled = senior.consent?.calls === false && senior.consent?.recordings === false;
  const passed = callsDisabled && checks.every(row => row.populated && row.ciphertextNotPlaintext && row.authenticatedRoundTrip);
  fs.writeFileSync("docs/ENCRYPTED_FIELDS_RESULTS.json", JSON.stringify({ generatedAt: new Date().toISOString(), scope: "Created one clearly fictional audit parent via the authenticated onboarding API; read all five persisted fields through Drizzle and verified AES-GCM round-trip in memory. No clinical content or ciphertext printed. Fixture retained for audit evidence, all consent false; no call or external delivery.", fixtureId: body.senior.id, callsDisabled, passed, checks }, null, 2) + "\n");
  console.log("Five-field persisted encryption proof:", passed ? "PASS" : "FAIL");
  if (!passed) process.exitCode = 1;
}
main().catch(error => { console.error(error instanceof Error ? error.message : "Encryption audit failed"); process.exitCode = 1; }).finally(() => closeDb());
