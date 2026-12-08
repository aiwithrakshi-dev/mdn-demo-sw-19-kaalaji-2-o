/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import fs from "node:fs";
import { detectRedFlags, emergencyReply, extractCheckin, getCallScript, type CallLanguage } from "../shared/callEngine";
import { CREDIT } from "../shared/credits";

const generatedAt = new Date().toISOString();
const sampleReplies = {
  mood: "I'm feeling good.",
  food: "I've had breakfast and taken my morning tablet.",
  familymessage: "Tell her the jasmine is blooming. Ask her to come home this weekend.",
};
const sampleScript = getCallScript("en", "Amma", [], ["Priya"]);
fs.writeFileSync("docs/SAMPLE_CALL_EXTRACTION.json", JSON.stringify({
  _credit: CREDIT.line, generatedAt,
  source: "film/audio/sample-call.wav; real recording transcribed 2026-12-04T10:25:55Z and compared with the four speaker turns on the sample player.",
  scope: "Short fictional illustrative conversation, not a full daily check-in and not a database mutation. Missing questions remain unknown. No named prescription was spoken, so no medicine-specific dose is inferred or saved.",
  durationSeconds: 15.6,
  indexedParentReplies: sampleReplies,
  extraction: extractCheckin(sampleReplies, { steps: sampleScript.steps, language: "en", medicineNames: [] }),
  unscopedMedicineObservation: "Parent said they had taken a morning tablet; no medicine ID/name was established in this short sample.",
}, null, 2) + "\n");
const api = JSON.parse(fs.readFileSync("docs/API_AUDIT_RESULTS.json", "utf8"));
const checks = (["en", "hi", "kn"] as CallLanguage[]).map(language => {
  const fixture = JSON.parse(fs.readFileSync(`examples/voice-replies/${language}.json`, "utf8"));
  const cases = Object.entries(fixture.redFlags as Record<string, string>).map(([kind, phrase]) => {
    const matches = detectRedFlags(phrase, language);
    const reply = emergencyReply(language, kind as Parameters<typeof emergencyReply>[1]);
    return { kind, phrase, detected: matches.map(match => match.kind), emergency112Present: reply.includes("112"), selfHarmHelplinePresent: kind !== "suicidal words" || reply.includes("14416"), passed: matches.length === 1 && matches[0].kind === kind && reply.includes("112") && (kind !== "suicidal words" || reply.includes("14416")) };
  });
  return { language, keywordCases: cases.length, passed: cases.filter(row => row.passed).length, cases, sampledHttpNotification: api.checks.find((row: {name: string}) => row.name === `Red flag notification ${language}`) };
});
const failed = checks.reduce((sum, row) => sum + row.cases.filter(test => !test.passed).length, 0);
fs.writeFileSync("docs/RED_FLAG_RESULTS_BY_LANGUAGE.json", JSON.stringify({ _credit: CREDIT.line, generatedAt, scope: "24 explicit keyword/category fixtures across three languages plus one sampled HTTP chest-pain notification timing per language. Not all possible phrases or live/device delivery; not every fixture has HTTP 30-second evidence.", httpRunAt: api.generatedAt, failed, checks }, null, 2) + "\n");
console.log(`Sample extraction exported; ${checks.reduce((sum,row) => sum + row.keywordCases,0)} red-flag fixtures, ${failed} failures.`);
if (failed) process.exitCode = 1;
