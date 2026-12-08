/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */

export const CONSENT_LANGUAGES = ["en", "hi", "kn"] as const;
export type ConsentLanguage = (typeof CONSENT_LANGUAGES)[number];

export const CONSENT_SCOPES = [
  "calls",
  "recordings",
  "mood",
  "medicines",
  "healthNotes",
  "messages",
] as const;
export type ConsentScope = (typeof CONSENT_SCOPES)[number];

export const REPLY_CHANNELS = ["text", "keypad", "voice"] as const;
export type ReplyChannel = (typeof REPLY_CHANNELS)[number];

export type ConsentDecision = "granted" | "denied" | "unknown";
export type ConsentMap = Record<ConsentScope, boolean>;

export type ConsentEvidence = {
  prompt: ConsentScope;
  promptText: string;
  answer: string;
  decision: ConsentDecision;
  channel: ReplyChannel;
  answeredAt: string;
  sessionId: string;
  voiceEvidence?: {
    source: "server-transcription";
    endpoint: "/api/v1/simulator/voice";
    sessionId: string;
    prompt: ConsentScope;
    transcript: string;
    language: ConsentLanguage;
    transcribedAt: string;
    proof: string;
  };
};

export const emptyConsent = (): ConsentMap => ({
  calls: false,
  recordings: false,
  mood: false,
  medicines: false,
  healthNotes: false,
  messages: false,
});

const copy = {
  en: {
    languageName: "English",
    intro:
      "This is a local, in-person consent setup. No phone call is being placed.",
    yes: "Yes / 1",
    no: "No / 2",
    repeat:
      "I did not hear an unambiguous yes or no. Please say yes or no, or choose 1 or 2.",
    questions: {
      calls: "May Kaalaji place scheduled check-in calls to you?",
      recordings:
        "May Kaalaji record those calls? Recordings and transcripts are shared only according to your choices.",
      mood: "Do you agree that Kaalaji may share your mood updates with your care team by default?",
      medicines:
        "Do you agree that Kaalaji may share your medicine information with your care team by default?",
      healthNotes:
        "Do you agree that Kaalaji may share your health notes with your care team by default?",
      messages:
        "Do you agree that Kaalaji may share your messages with your care team by default?",
    },
  },
  hi: {
    languageName: "हिन्दी",
    intro:
      "यह आमने-सामने की स्थानीय सहमति प्रक्रिया है। कोई फ़ोन कॉल नहीं की जा रही है।",
    yes: "हाँ / 1",
    no: "नहीं / 2",
    repeat:
      "हाँ या नहीं साफ़ सुनाई नहीं दिया। कृपया हाँ या नहीं बोलें, या 1 या 2 चुनें।",
    questions: {
      calls: "क्या Kaalaji आपको तय समय पर चेक-इन कॉल कर सकता है?",
      recordings:
        "क्या Kaalaji उन कॉल को रिकॉर्ड कर सकता है? रिकॉर्डिंग और ट्रांसक्रिप्ट आपकी पसंद के अनुसार ही साझा होंगे।",
      mood: "क्या आप सहमत हैं कि Kaalaji आपके मूड के अपडेट आपकी देखभाल टीम के साथ डिफ़ॉल्ट रूप से साझा कर सकता है?",
      medicines:
        "क्या आप सहमत हैं कि Kaalaji आपकी दवाइयों की जानकारी आपकी देखभाल टीम के साथ डिफ़ॉल्ट रूप से साझा कर सकता है?",
      healthNotes:
        "क्या आप सहमत हैं कि Kaalaji आपके स्वास्थ्य नोट्स आपकी देखभाल टीम के साथ डिफ़ॉल्ट रूप से साझा कर सकता है?",
      messages:
        "क्या आप सहमत हैं कि Kaalaji आपके संदेश आपकी देखभाल टीम के साथ डिफ़ॉल्ट रूप से साझा कर सकता है?",
    },
  },
  kn: {
    languageName: "ಕನ್ನಡ",
    intro:
      "ಇದು ಸ್ಥಳೀಯವಾಗಿ, ಮುಖಾಮುಖಿಯಾಗಿ ಮಾಡುವ ಒಪ್ಪಿಗೆ ಪ್ರಕ್ರಿಯೆ. ಯಾವುದೇ ಫೋನ್ ಕರೆ ಮಾಡಲಾಗುವುದಿಲ್ಲ.",
    yes: "ಹೌದು / 1",
    no: "ಇಲ್ಲ / 2",
    repeat:
      "ಸ್ಪಷ್ಟವಾದ ಹೌದು ಅಥವಾ ಇಲ್ಲ ಕೇಳಿಸಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಹೌದು ಅಥವಾ ಇಲ್ಲ ಎಂದು ಹೇಳಿ, ಅಥವಾ 1 ಅಥವಾ 2 ಆಯ್ಕೆಮಾಡಿ.",
    questions: {
      calls: "Kaalaji ನಿಮಗೆ ನಿಗದಿತ ಚೆಕ್-ಇನ್ ಕರೆಗಳನ್ನು ಮಾಡಬಹುದೇ?",
      recordings:
        "ಆ ಕರೆಗಳನ್ನು Kaalaji ರೆಕಾರ್ಡ್ ಮಾಡಬಹುದೇ? ರೆಕಾರ್ಡಿಂಗ್ ಮತ್ತು ಲಿಪ್ಯಂತರಗಳು ನಿಮ್ಮ ಆಯ್ಕೆಯ ಪ್ರಕಾರ ಮಾತ್ರ ಹಂಚಿಕೊಳ್ಳಲಾಗುತ್ತವೆ.",
      mood: "ನಿಮ್ಮ ಮನಸ್ಥಿತಿಯ ಅಪ್‌ಡೇಟ್‌ಗಳನ್ನು ನಿಮ್ಮ ಆರೈಕೆ ತಂಡದೊಂದಿಗೆ ಡೀಫಾಲ್ಟ್ ಆಗಿ ಹಂಚಿಕೊಳ್ಳಲು Kaalajiಗೆ ಒಪ್ಪುತ್ತೀರಾ?",
      medicines:
        "ನಿಮ್ಮ ಔಷಧಿ ಮಾಹಿತಿಯನ್ನು ನಿಮ್ಮ ಆರೈಕೆ ತಂಡದೊಂದಿಗೆ ಡೀಫಾಲ್ಟ್ ಆಗಿ ಹಂಚಿಕೊಳ್ಳಲು Kaalajiಗೆ ಒಪ್ಪುತ್ತೀರಾ?",
      healthNotes:
        "ನಿಮ್ಮ ಆರೋಗ್ಯ ಟಿಪ್ಪಣಿಗಳನ್ನು ನಿಮ್ಮ ಆರೈಕೆ ತಂಡದೊಂದಿಗೆ ಡೀಫಾಲ್ಟ್ ಆಗಿ ಹಂಚಿಕೊಳ್ಳಲು Kaalajiಗೆ ಒಪ್ಪುತ್ತೀರಾ?",
      messages:
        "ನಿಮ್ಮ ಸಂದೇಶಗಳನ್ನು ನಿಮ್ಮ ಆರೈಕೆ ತಂಡದೊಂದಿಗೆ ಡೀಫಾಲ್ಟ್ ಆಗಿ ಹಂಚಿಕೊಳ್ಳಲು Kaalajiಗೆ ಒಪ್ಪುತ್ತೀರಾ?",
    },
  },
} as const;

export type ConsentCopy = (typeof copy)[ConsentLanguage];
export const consentCopy = copy;

function normalizeAnswer(value: string): string {
  return value
    .normalize("NFKC")
    .trim()
    .toLocaleLowerCase()
    .replace(/\p{P}+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Only exact, unambiguous words or keypad digits are decisions. Anything else
 * must repeat the current question rather than accidentally granting access.
 */
export function classifyConsentAnswer(
  value: string,
  _language: ConsentLanguage = "en"
): ConsentDecision {
  const answer = normalizeAnswer(value);
  if (["1", "yes", "yes i agree", "हाँ", "हां", "हाँ मैं सहमत हूँ", "हाँ मैं सहमत हूं", "हां मैं सहमत हूँ", "हां मैं सहमत हूं", "ಹೌದು", "ಹೌದು ನಾನು ಒಪ್ಪುತ್ತೇನೆ", "haan", "houdu"].includes(answer))
    return "granted";
  if (
    ["2", "no", "नहीं", "नही", "nahi", "nahin", "ಇಲ್ಲ", "illa"].includes(answer)
  )
    return "denied";
  return "unknown";
}

export function questionFor(
  language: ConsentLanguage,
  scope: ConsentScope
): string {
  return copy[language].questions[scope];
}

export function nextConsent(
  current: Partial<Record<string, boolean>> | null | undefined,
  scope: ConsentScope,
  decision: Exclude<ConsentDecision, "unknown">
): ConsentMap {
  const next = emptyConsent();
  for (const key of CONSENT_SCOPES) next[key] = current?.[key] === true;
  next[scope] = decision === "granted";
  // A call is never service-eligible without recording consent. A recording
  // denial therefore also closes the call gate, while preserving separate
  // evidence for both questions.
  if (scope === "recordings" && decision === "denied") next.calls = false;
  if (scope === "calls" && decision === "denied") next.calls = false;
  return next;
}

export function isConsentLanguage(value: unknown): value is ConsentLanguage {
  return (
    typeof value === "string" &&
    (CONSENT_LANGUAGES as readonly string[]).includes(value)
  );
}

export function isCoordinatorRole(value: string | null | undefined): boolean {
  return ["coordinator", "coordinator_lead", "coord", "lead"].includes(
    value ?? ""
  );
}
