/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { closeDb, getDb } from "../server/db";
import { alerts, bookings, checkins, doses, families, medicines, needs, reports, seniors, users, vendors } from "../drizzle/schema";

const PASSWORD = "Demo@12345";
const consent = { calls: true, recordings: true, mood: true, medicines: true, messages: true, healthNotes: false };
const dt = (days: number, hour = 9) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(hour, 0, 0, 0); return d; };

export async function seedDemoData() {
  const db = await getDb();
  if (!db) throw new Error("DATABASE_URL is not configured");
  const hash = await bcrypt.hash(PASSWORD, 12);
  await db.insert(families).values([
    { id: "family-rao", name: "Rao family", coordinatorId: "u-coordinator" },
    { id: "family-sharma", name: "Sharma family", coordinatorId: "u-coordinator-2" },
    { id: "family-gowda", name: "Gowda family", coordinatorId: "u-coordinator" },
  ]).onDuplicateKeyUpdate({ set: { updatedAt: new Date() } });

  const accounts = [
    ["u-priya", "priya@raofamily.demo", "Priya Rao", "family_admin", "family-rao", "Asia/Kolkata", "en"],
    ["u-arjun", "arjun@raofamily.demo", "Arjun Rao", "family_member", "family-rao", "Asia/Dubai", "en"],
    ["u-vikram", "vikram@sharmafamily.demo", "Vikram Sharma", "family_admin", "family-sharma", "America/Los_Angeles", "hi"],
    ["u-coordinator", "coordinator@kaalaji.demo", "Anita Coordinator", "coordinator", null, "Asia/Kolkata", "en"],
    ["u-lead", "lead@kaalaji.demo", "Meera Lead", "coordinator_lead", null, "Asia/Kolkata", "en"],
    ["u-vendor", "vendor@hassannurses.demo", "Hassan Home Nurses", "vendor", "vendor-hassan", "Asia/Kolkata", "en"],
    ["u-admin", "admin@kaalaji.demo", "Kaalaji Admin", "platform_admin", null, "Asia/Kolkata", "en"],
  ] as const;
  for (const [openId, email, name, appRole, familyId, timeZone, language] of accounts) {
    await db.insert(users).values({ openId, email, name, appRole, familyId, timeZone, language, passwordHash: hash, role: appRole === "platform_admin" ? "admin" : "user", loginMethod: "password" }).onDuplicateKeyUpdate({ set: { name, appRole, familyId, timeZone, language, passwordHash: hash } });
  }

  await db.insert(vendors).values([
    { id: "vendor-hassan", name: "Hassan Home Nurses", kind: "nurse", areas: ["Hassan"], verified: true, price: "₹700 / visit" },
    { id: "vendor-mysuru-labs", name: "Mysuru Path Labs", kind: "lab", areas: ["Mysuru"], verified: true, price: "₹450 / collection" },
    { id: "vendor-saferide", name: "SafeRide Drivers", kind: "driver", areas: ["Hassan", "Mysuru"], verified: true, price: "₹600 / trip" },
    { id: "vendor-physio", name: "Kaveri Physio Care", kind: "physio", areas: ["Mysuru"], verified: true, price: "₹900 / visit" },
    { id: "vendor-pending-1", name: "Care Nearby Applicant", kind: "caregiver", areas: ["Hassan"], verified: false, price: "₹500 / visit" },
    { id: "vendor-pending-2", name: "Quick Sample Applicant", kind: "lab", areas: ["Mysuru"], verified: false, price: "₹400 / collection" },
  ]).onDuplicateKeyUpdate({ set: { updatedAt: new Date() } });

  const seniorRows = [
    { id: "senior-lakshmi", familyId: "family-rao", name: "Lakshmi", age: 74, area: "Hassan", language: "kn", callWindow: { start: "09:00", end: "11:00" }, consent, coordinatorId: "u-coordinator" },
    { id: "senior-ramesh", familyId: "family-rao", name: "Ramesh", age: 78, area: "Hassan", language: "kn", callWindow: { start: "09:00", end: "11:00" }, consent, coordinatorId: "u-coordinator" },
    { id: "senior-kamala", familyId: "family-sharma", name: "Kamala", age: 69, area: "Mysuru", language: "hi", callWindow: { start: "18:00", end: "20:00" }, consent, coordinatorId: "u-coordinator-2", pausedUntil: dt(2) },
    { id: "senior-shivanna", familyId: "family-gowda", name: "Shivanna", age: 81, area: "Hassan", language: "kn", callWindow: { start: "09:00", end: "11:00" }, consent, coordinatorId: "u-coordinator" },
  ];
  for (const senior of seniorRows) await db.insert(seniors).values(senior).onDuplicateKeyUpdate({ set: { consent: senior.consent, callWindow: senior.callWindow, pausedUntil: senior.pausedUntil ?? null } });

  const meds = [
    ["med-lakshmi-bp", "senior-lakshmi", "Amlodipine", "5 mg", "Take after breakfast", ["09:00"], 18, true],
    ["med-lakshmi-vit", "senior-lakshmi", "Vitamin D3", "60K IU", "Once weekly", ["10:00"], 4, false],
    ["med-lakshmi-sugar", "senior-lakshmi", "Metformin", "500 mg", "With dinner", ["20:00"], 12, false],
    ["med-lakshmi-gas", "senior-lakshmi", "Pantoprazole", "40 mg", "Before breakfast", ["08:30"], 20, false],
    ["med-ramesh-heart", "senior-ramesh", "Atorvastatin", "10 mg", "At bedtime", ["21:00"], 24, true],
    ["med-ramesh-joint", "senior-ramesh", "Calcium", "500 mg", "After lunch", ["13:30"], 16, false],
    ["med-kamala-bp", "senior-kamala", "Losartan", "25 mg", "After breakfast", ["09:00"], 20, true],
    ["med-kamala-joint", "senior-kamala", "Calcium", "500 mg", "After lunch", ["13:30"], 17, false],
    ["med-shivanna-bp", "senior-shivanna", "Telmisartan", "40 mg", "After breakfast", ["09:00"], 22, true],
  ] as const;
  for (const [id, seniorId, name, strength, instructions, times, stock, critical] of meds) await db.insert(medicines).values({ id, seniorId, name, strength, instructions, times: [...times], stock, critical }).onDuplicateKeyUpdate({ set: { stock, critical, instructions } });

  const allMeds = await db.select().from(medicines);
  for (const med of allMeds) {
    for (let day = -59; day <= 0; day++) for (const time of (med.times ?? [])) {
      const [h, m] = time.split(":").map(Number); const scheduled = dt(day, h); scheduled.setMinutes(m);
      const id = `dose-${med.id}-${day + 60}-${h}${m}`;
      const status = med.id === "med-lakshmi-bp" && day >= -10 && day <= -7 ? "missed" : (day % 17 === 0 ? "unsure" : "taken");
      await db.insert(doses).values({ id, medicineId: med.id, status, scheduledAt: scheduled }).onDuplicateKeyUpdate({ set: { status } });
    }
  }

  for (const senior of seniorRows) for (let day = -59; day <= 0; day++) {
    const mood = senior.id === "senior-shivanna" && day >= -7 ? "low" : day % 9 === 0 ? "okay" : "good";
    const id = `checkin-${senior.id}-${day + 60}`;
    await db.insert(checkins).values({ id, seniorId: senior.id, mood, moodReason: mood === "low" ? "feeling lonely this week" : mood === "okay" ? "knee is paining a little" : "slept well", createdAt: dt(day, 9), transcript: [{ speaker: "assistant", text: `Namaste ${senior.name}, how are you feeling today?` }, { speaker: "senior", text: mood === "low" ? "I am feeling lonely" : "I am okay, thank you" }], message: day === 0 ? "Please call me this evening." : null, sleep: mood === "low" ? "restless" : "slept well", food: "ate breakfast", needs: day === 0 ? ["blood test"] : [] }).onDuplicateKeyUpdate({ set: { mood, moodReason: mood === "low" ? "feeling lonely this week" : "slept well" } });
  }

  await db.insert(alerts).values([
    { id: "alert-lakshmi-fall", seniorId: "senior-lakshmi", level: "urgent", summary: "Lakshmi said she fell and cannot get up. Call 112 now and contact a neighbour.", status: "resolved", steps: [{ name: "Anita Coordinator", channel: "in-app", sentAt: dt(-14, 11).toISOString(), acknowledgedAt: dt(-14, 11).toISOString() }, { name: "Priya Rao", channel: "simulated-sms", sentAt: dt(-14, 11).toISOString() }], resolution: "Coordinator called the neighbour; Lakshmi was safe and family followed up." },
    { id: "alert-lakshmi-doses", seniorId: "senior-lakshmi", level: "high", summary: "Four critical blood-pressure doses were missed during one episode.", status: "acknowledged", steps: [{ name: "Priya Rao", channel: "in-app", sentAt: dt(-6, 10).toISOString(), acknowledgedAt: dt(-6, 10).toISOString() }], resolution: null },
    { id: "alert-shivanna-mood", seniorId: "senior-shivanna", level: "watch", summary: "Low mood was heard on several check-ins this week; please check in gently.", status: "open", steps: [], resolution: null },
  ]).onDuplicateKeyUpdate({ set: { summary: sql`summary` } });
  await db.insert(needs).values([
    { id: "need-lakshmi-blood-test", seniorId: "senior-lakshmi", kind: "lab test", details: "Blood test home collection requested.", status: "booked" },
    { id: "need-kamala-physio", seniorId: "senior-kamala", kind: "physiotherapy", details: "Weekly physiotherapy visit.", status: "booked" },
    { id: "need-shivanna-nurse", seniorId: "senior-shivanna", kind: "nurse visit", details: "Please arrange a gentle home visit.", status: "requested" },
  ]).onDuplicateKeyUpdate({ set: { status: "requested" } });
  await db.insert(bookings).values([
    { id: "booking-lakshmi-lab", seniorId: "senior-lakshmi", needId: "need-lakshmi-blood-test", vendorId: "vendor-mysuru-labs", service: "Home blood collection", slot: "Tomorrow, 8:30 am", status: "accepted", price: "₹450 / collection", note: "Pay the provider directly." },
    { id: "booking-kamala-physio", seniorId: "senior-kamala", needId: "need-kamala-physio", vendorId: "vendor-physio", service: "Physiotherapy visit", slot: "Friday, 5:00 pm", status: "requested", price: "₹900 / visit", note: "Pay the provider directly." },
    { id: "booking-shivanna-nurse", seniorId: "senior-shivanna", needId: "need-shivanna-nurse", vendorId: "vendor-hassan", service: "Nurse home visit", slot: "Saturday, 10:00 am", status: "requested", price: "₹700 / visit", note: "Pay the provider directly." },
  ]).onDuplicateKeyUpdate({ set: { status: "requested" } });
  for (const familyId of ["family-rao", "family-sharma", "family-gowda"]) for (let week = 0; week < 9; week++) {
    const id = `report-${familyId}-${week}`;
    await db.insert(reports).values({ id, familyId, week: `week-${week + 1}`, title: "Your weekly care report", summary: "A calm summary of calls, medicines and messages, based only on what your parent has chosen to share.", answered: 6, total: 7, adherence: familyId === "family-rao" && week === 7 ? 74 : 92, coordinatorNote: "Keep the evening check-in gentle and unhurried." }).onDuplicateKeyUpdate({ set: { adherence: familyId === "family-rao" && week === 7 ? 74 : 92 } });
  }
  return { ok: true, accounts: accounts.map(([, email]) => email), families: 3 };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  seedDemoData().then(result => { console.log(JSON.stringify(result)); }).catch(error => { console.error(error); process.exitCode = 1; }).finally(() => closeDb());
}
