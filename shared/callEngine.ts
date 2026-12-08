/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { CREDIT } from "./credits";

/** The call engine is deliberately deterministic; it never calls an LLM. */
export const CALL_ENGINE_CREDIT = CREDIT.line;

export const SUPPORTED_LANGUAGES = ["en", "hi", "kn"] as const;
export type CallLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export type KeypadChoice = "0" | "1" | "2" | "3";
export type ScriptChoiceMap = Readonly<Record<KeypadChoice, string>>;

export type ScriptStep = Readonly<{
  key: string;
  prompt: string;
  choices: ScriptChoiceMap;
}>;

export type CallScript = Readonly<{
  language: CallLanguage;
  seniorName: string;
  familyNames: readonly string[];
  medicineNames: readonly string[];
  steps: readonly ScriptStep[];
}>;

const EMPTY_CHOICES: ScriptChoiceMap = { "0": "", "1": "", "2": "", "3": "" };

const CHOICES: Record<
  CallLanguage,
  {
    yesNo: ScriptChoiceMap;
    mood: ScriptChoiceMap;
    sleep: ScriptChoiceMap;
    food: ScriptChoiceMap;
    medicine: ScriptChoiceMap;
    problem: ScriptChoiceMap;
    needs: ScriptChoiceMap;
    message: ScriptChoiceMap;
  }
> = {
  en: {
    yesNo: { "0": "Yes", "1": "No", "2": "Not sure", "3": "Please repeat" },
    mood: {
      "0": "I feel well",
      "1": "I feel okay",
      "2": "I feel low",
      "3": "I need to talk",
    },
    sleep: {
      "0": "Slept well",
      "1": "Some trouble",
      "2": "Slept poorly",
      "3": "Not sure",
    },
    food: {
      "0": "Ate enough",
      "1": "A little",
      "2": "Could not eat",
      "3": "Not sure",
    },
    medicine: {
      "0": "Taken",
      "1": "Not yet",
      "2": "Not sure",
      "3": "Please repeat",
    },
    problem: {
      "0": "No problem",
      "1": "I have a problem",
      "2": "I need urgent help",
      "3": "Not sure",
    },
    needs: {
      "0": "Nothing today",
      "1": "Groceries",
      "2": "A doctor or test",
      "3": "A driver or other help",
    },
    message: {
      "0": "No message",
      "1": "I have a message",
      "2": "Please ask them to call",
      "3": "I need help",
    },
  },
  hi: {
    yesNo: { "0": "हाँ", "1": "नहीं", "2": "पता नहीं", "3": "फिर से कहिए" },
    mood: {
      "0": "मैं अच्छा महसूस कर रही हूँ",
      "1": "मैं ठीक महसूस कर रही हूँ",
      "2": "मेरा मन उदास है",
      "3": "मुझे बात करनी है",
    },
    sleep: {
      "0": "अच्छी नींद आई",
      "1": "थोड़ी परेशानी हुई",
      "2": "नींद खराब रही",
      "3": "पता नहीं",
    },
    food: {
      "0": "पूरा खाना खाया",
      "1": "थोड़ा खाया",
      "2": "खा नहीं पाई",
      "3": "पता नहीं",
    },
    medicine: {
      "0": "ले ली",
      "1": "अभी नहीं",
      "2": "पता नहीं",
      "3": "फिर से कहिए",
    },
    problem: {
      "0": "कोई समस्या नहीं",
      "1": "मुझे एक समस्या है",
      "2": "मुझे तुरंत मदद चाहिए",
      "3": "पता नहीं",
    },
    needs: {
      "0": "आज कुछ नहीं",
      "1": "किराने का सामान",
      "2": "डॉक्टर या जाँच",
      "3": "ड्राइवर या दूसरी मदद",
    },
    message: {
      "0": "कोई संदेश नहीं",
      "1": "मेरा एक संदेश है",
      "2": "उन्हें फोन करने को कहिए",
      "3": "मुझे मदद चाहिए",
    },
  },
  kn: {
    yesNo: { "0": "ಹೌದು", "1": "ಇಲ್ಲ", "2": "ಗೊತ್ತಿಲ್ಲ", "3": "ಮತ್ತೆ ಹೇಳಿ" },
    mood: {
      "0": "ನನಗೆ ಚೆನ್ನಾಗಿದೆ",
      "1": "ನಾನು ಪರವಾಗಿಲ್ಲ",
      "2": "ನನಗೆ ಬೇಸರವಾಗಿದೆ",
      "3": "ನಾನು ಮಾತನಾಡಬೇಕು",
    },
    sleep: {
      "0": "ಚೆನ್ನಾಗಿ ನಿದ್ರೆ ಆಯಿತು",
      "1": "ಸ್ವಲ್ಪ ತೊಂದರೆ ಆಯಿತು",
      "2": "ಸರಿಯಾಗಿ ನಿದ್ರೆ ಆಗಲಿಲ್ಲ",
      "3": "ಗೊತ್ತಿಲ್ಲ",
    },
    food: {
      "0": "ಸಾಕಷ್ಟು ಊಟ ಮಾಡಿದೆ",
      "1": "ಸ್ವಲ್ಪ ಊಟ ಮಾಡಿದೆ",
      "2": "ಊಟ ಮಾಡಲು ಆಗಲಿಲ್ಲ",
      "3": "ಗೊತ್ತಿಲ್ಲ",
    },
    medicine: {
      "0": "ತೆಗೆದುಕೊಂಡೆ",
      "1": "ಇನ್ನೂ ಇಲ್ಲ",
      "2": "ಗೊತ್ತಿಲ್ಲ",
      "3": "ಮತ್ತೆ ಹೇಳಿ",
    },
    problem: {
      "0": "ಯಾವ ಸಮಸ್ಯೆಯೂ ಇಲ್ಲ",
      "1": "ನನಗೆ ಸಮಸ್ಯೆ ಇದೆ",
      "2": "ನನಗೆ ತಕ್ಷಣ ಸಹಾಯ ಬೇಕು",
      "3": "ಗೊತ್ತಿಲ್ಲ",
    },
    needs: {
      "0": "ಇಂದು ಏನೂ ಬೇಡ",
      "1": "ಸಾಮಾನುಗಳು",
      "2": "ವೈದ್ಯರು ಅಥವಾ ಪರೀಕ್ಷೆ",
      "3": "ಚಾಲಕ ಅಥವಾ ಬೇರೆ ಸಹಾಯ",
    },
    message: {
      "0": "ಸಂದೇಶ ಇಲ್ಲ",
      "1": "ನನ್ನ ಬಳಿ ಸಂದೇಶವಿದೆ",
      "2": "ಅವರಿಗೆ ಕರೆ ಮಾಡಲು ಹೇಳಿ",
      "3": "ನನಗೆ ಸಹಾಯ ಬೇಕು",
    },
  },
};

const PROMPTS: Record<
  CallLanguage,
  {
    greeting: (name: string) => string;
    mood: string;
    sleep: string;
    food: string;
    medicine: (name: string) => string;
    problems: string;
    needs: (family: string) => string;
    familymessage: (family: string) => string;
    warmclose: string;
  }
> = {
  en: {
    greeting: name =>
      `Hello ${name}. This is Kaalaji calling for your daily check-in. You can say stop at any time.`,
    mood: "How are you feeling today?",
    sleep: "How did you sleep last night?",
    food: "Have you been able to eat today?",
    medicine: name => `Did you take ${name} as prescribed?`,
    problems: "Do you have any pain or problem you want us to hear about?",
    needs: family =>
      `Do you need groceries, a doctor or test, a driver, or other help? ${family} can be told.`,
    familymessage: family =>
      `Is there anything you would like me to tell ${family}?`,
    warmclose:
      "Thank you for speaking with me. We will pass on only what you have chosen to share. Please take care.",
  },
  hi: {
    greeting: name =>
      `नमस्ते ${name}। यह आपकी रोज़ की कुशल-क्षेम पूछने के लिए Kaalaji का फोन है। आप कभी भी रुकने को कह सकती हैं।`,
    mood: "आज आप कैसा महसूस कर रही हैं?",
    sleep: "कल रात आपकी नींद कैसी रही?",
    food: "क्या आप आज खाना खा पाई हैं?",
    medicine: name => `क्या आपने ${name} डॉक्टर के बताए अनुसार ली?`,
    problems:
      "क्या कोई दर्द या समस्या है जिसके बारे में आप हमें बताना चाहेंगी?",
    needs: family =>
      `क्या आपको किराने का सामान, डॉक्टर या जाँच, ड्राइवर या कोई और मदद चाहिए? ${family} को बताया जा सकता है।`,
    familymessage: family => `क्या आप ${family} के लिए कोई संदेश देना चाहेंगी?`,
    warmclose:
      "मुझसे बात करने के लिए धन्यवाद। आपने जो साझा करने की अनुमति दी है, हम वही आगे बताएँगे। अपना ध्यान रखिए।",
  },
  kn: {
    greeting: name =>
      `ನಮಸ್ಕಾರ ${name}. ಇದು ನಿಮ್ಮ ದೈನಂದಿನ ವಿಚಾರಣೆಗಾಗಿ ಕಾಳಜಿಯ ಕರೆ. ನೀವು ಯಾವಾಗ ಬೇಕಾದರೂ ನಿಲ್ಲಿಸಬಹುದು.`,
    mood: "ಇಂದು ನಿಮಗೆ ಹೇಗಿದೆ?",
    sleep: "ನಿನ್ನೆ ರಾತ್ರಿ ನಿಮ್ಮ ನಿದ್ರೆ ಹೇಗಿತ್ತು?",
    food: "ಇಂದು ನೀವು ಊಟ ಮಾಡಲು ಸಾಧ್ಯವಾಯಿತೇ?",
    medicine: name => `ವೈದ್ಯರು ಹೇಳಿದಂತೆ ${name} ತೆಗೆದುಕೊಂಡಿರಾ?`,
    problems: "ನೀವು ಹೇಳಲು ಬಯಸುವ ನೋವು ಅಥವಾ ಸಮಸ್ಯೆ ಏನಾದರೂ ಇದೆಯೇ?",
    needs: family =>
      `ನಿಮಗೆ ಸಾಮಾನುಗಳು, ವೈದ್ಯರು ಅಥವಾ ಪರೀಕ್ಷೆ, ಚಾಲಕ, ಅಥವಾ ಬೇರೆ ಸಹಾಯ ಬೇಕೇ? ${family}ಗೆ ತಿಳಿಸಬಹುದು.`,
    familymessage: family => `${family}ಗೆ ನಾನು ತಿಳಿಸಬೇಕಾದ ಏನಾದರೂ ಇದೆಯೇ?`,
    warmclose:
      "ನನ್ನೊಂದಿಗೆ ಮಾತನಾಡಿದ್ದಕ್ಕೆ ಧನ್ಯವಾದಗಳು. ನೀವು ಹಂಚಿಕೊಳ್ಳಲು ಆಯ್ಕೆ ಮಾಡಿದ ವಿಷಯವನ್ನೇ ನಾವು ತಿಳಿಸುತ್ತೇವೆ. ಜಾಗರೂಕರಾಗಿರಿ.",
  },
};

function asLanguage(language: string | undefined): CallLanguage {
  return language === "hi" || language === "kn" ? language : "en";
}

function cleanNames(names: readonly string[] | undefined): string[] {
  if (!names) return [];
  const result: string[] = [];
  for (const name of names) {
    const clean = name.trim();
    if (clean && !result.includes(clean)) result.push(clean);
  }
  return result;
}

function familyText(language: CallLanguage, names: readonly string[]): string {
  if (names.length === 0)
    return language === "en"
      ? "your family"
      : language === "hi"
        ? "आपके परिवार"
        : "ನಿಮ್ಮ ಕುಟುಂಬ";
  if (names.length === 1) return names[0];
  if (language === "kn")
    return `${names.slice(0, -1).join(", ")} ಮತ್ತು ${names[names.length - 1]}`;
  return `${names.slice(0, -1).join(", ")} ${language === "hi" ? "और" : "and"} ${names[names.length - 1]}`;
}

function step(
  key: string,
  prompt: string,
  choices: ScriptChoiceMap = EMPTY_CHOICES
): ScriptStep {
  return { key, prompt, choices };
}

/** Return the one approved script for a language and the supplied due medicines. */
export function getCallScript(
  language: CallLanguage | string,
  seniorName: string,
  medicineNames: readonly string[] = [],
  familyNames: readonly string[] = []
): CallScript {
  const lang = asLanguage(language);
  const name =
    seniorName.trim() ||
    (lang === "en" ? "there" : lang === "hi" ? "जी" : "ಅಮ್ಮಾ");
  const medicines = cleanNames(medicineNames);
  const family = cleanNames(familyNames);
  const familyLabel = familyText(lang, family);
  const p = PROMPTS[lang];
  const c = CHOICES[lang];
  const steps: ScriptStep[] = [
    step("greeting", p.greeting(name)),
    step("mood", p.mood, c.mood),
    step("sleep", p.sleep, c.sleep),
    step("food", p.food, c.food),
    ...medicines.map((medicine, index) =>
      step(`medicine-${index}`, p.medicine(medicine), c.medicine)
    ),
    step("problems", p.problems, c.problem),
    step("needs", p.needs(familyLabel), c.needs),
    step("familymessage", p.familymessage(familyLabel), c.message),
    step("warmclose", p.warmclose),
  ];
  return {
    language: lang,
    seniorName: name,
    familyNames: family,
    medicineNames: medicines,
    steps,
  };
}

export type RedFlagKind =
  | "fall/cannotgetup"
  | "chestpain"
  | "breathing"
  | "severebleeding"
  | "suddenconfusion/slurredspeech"
  | "fainting"
  | "not eaten days"
  | "suicidal words";

export type RedFlagMatch = Readonly<{ kind: RedFlagKind; phrase: string }>;

export const RED_FLAG_KINDS: readonly RedFlagKind[] = [
  "fall/cannotgetup",
  "chestpain",
  "breathing",
  "severebleeding",
  "suddenconfusion/slurredspeech",
  "fainting",
  "not eaten days",
  "suicidal words",
];

const RED_FLAG_PATTERNS: Record<
  CallLanguage,
  Readonly<Record<RedFlagKind, readonly string[]>>
> = {
  en: {
    "fall/cannotgetup": [
      "fell",
      "fallen",
      "i fell",
      "fall down",
      "slipped",
      "cannot get up",
      "can't get up",
      "unable to get up",
      "on the floor",
    ],
    chestpain: [
      "chest pain",
      "pain in my chest",
      "chest hurts",
      "chest is hurting",
    ],
    breathing: [
      "cannot breathe",
      "can't breathe",
      "trouble breathing",
      "difficulty breathing",
      "short of breath",
      "choking",
    ],
    severebleeding: [
      "severe bleeding",
      "bleeding badly",
      "bleeding a lot",
      "bleeding will not stop",
      "bleeding won't stop",
      "blood will not stop",
      "blood won't stop",
    ],
    "suddenconfusion/slurredspeech": [
      "suddenly confused",
      "sudden confusion",
      "speech is suddenly slurred",
      "suddenly slurred",
      "speech is slurred",
      "slurring my speech",
      "cannot speak clearly",
      "can't speak clearly",
    ],
    fainting: [
      "fainted",
      "passed out",
      "lost consciousness",
      "i am fainting",
      "i'm fainting",
    ],
    "not eaten days": [
      "not eaten for days",
      "haven't eaten for days",
      "have not eaten for days",
      "no food for days",
      "not eaten in three days",
      "not eaten in two days",
    ],
    "suicidal words": [
      "want to die",
      "want to kill myself",
      "kill myself",
      "end my life",
      "hurt myself",
      "do not want to live",
      "don't want to live",
      "suicide",
    ],
  },
  hi: {
    "fall/cannotgetup": [
      "गिर गई",
      "गिर गया",
      "गिरने के बाद",
      "उठ नहीं पा",
      "उठ नहीं सकती",
      "उठ नहीं सकता",
    ],
    chestpain: ["सीने में दर्द", "छाती में दर्द", "सीना दर्द"],
    breathing: [
      "सांस नहीं आ",
      "साँस नहीं आ",
      "सांस लेने में दिक्कत",
      "साँस लेने में दिक्कत",
      "दम घुट",
    ],
    severebleeding: [
      "बहुत खून",
      "खून बहना बंद नहीं",
      "खून नहीं रुक",
      "ज्यादा खून",
    ],
    "suddenconfusion/slurredspeech": [
      "अचानक भ्रम",
      "अचानक उलझन",
      "बात साफ नहीं कर",
      "अचानक लड़खड़ा",
      "आवाज लड़खड़ा",
      "बोल नहीं पा",
    ],
    fainting: [
      "बेहोश हो गई",
      "बेहोश हो गया",
      "बेहोश हो रही",
      "होश खो",
      "चक्कर से गिर",
    ],
    "not eaten days": [
      "कई दिनों से नहीं खाया",
      "दो दिन से नहीं खाया",
      "तीन दिन से नहीं खाया",
      "दिनों से खाना नहीं",
    ],
    "suicidal words": [
      "मरना चाहती",
      "मरना चाहता",
      "खुद को मार",
      "जान देना",
      "जीना नहीं चाहती",
      "जीना नहीं चाहता",
      "आत्महत्या",
    ],
  },
  kn: {
    "fall/cannotgetup": [
      "ಬಿದ್ದೆ",
      "ಬಿದ್ದಿದ್ದೇನೆ",
      "ಕೆಳಗೆ ಬಿದ್ದ",
      "ಎದ್ದು ನಿಲ್ಲಲು ಆಗುತ್ತಿಲ್ಲ",
      "ಎದ್ದು ಬರಲು ಆಗುತ್ತಿಲ್ಲ",
    ],
    chestpain: ["ಎದೆ ನೋವು", "ಎದೆಯಲ್ಲಿ ನೋವು"],
    breathing: [
      "ಉಸಿರಾಡಲು ಆಗುತ್ತಿಲ್ಲ",
      "ಉಸಿರಾಟಕ್ಕೆ ತೊಂದರೆ",
      "ಉಸಿರಾಟ ಕಷ್ಟ",
      "ಉಸಿರು ಸಿಗುತ್ತಿಲ್ಲ",
    ],
    severebleeding: [
      "ತುಂಬಾ ರಕ್ತ",
      "ರಕ್ತಸ್ರಾವ ನಿಲ್ಲುತ್ತಿಲ್ಲ",
      "ರಕ್ತ ನಿಲ್ಲುತ್ತಿಲ್ಲ",
      "ಹೆಚ್ಚು ರಕ್ತ",
    ],
    "suddenconfusion/slurredspeech": [
      "ಹಠಾತ್ ಗೊಂದಲ",
      "ಏನು ಎಂದು ಗೊತ್ತಾಗುತ್ತಿಲ್ಲ",
      "ಮಾತು ತೊದಲುತ್ತಿದೆ",
      "ಸ್ಪಷ್ಟವಾಗಿ ಮಾತನಾಡಲು ಆಗುತ್ತಿಲ್ಲ",
    ],
    fainting: [
      "ಪ್ರಜ್ಞೆ ತಪ್ಪಿದೆ",
      "ಬೇಹೋಶ್",
      "ಕುಸಿದು ಬಿದ್ದೆ",
      "ಪ್ರಜ್ಞೆ ಕಳೆದುಕೊಂಡೆ",
    ],
    "not eaten days": [
      "ಹಲವು ದಿನ ಊಟ ಮಾಡಿಲ್ಲ",
      "ಎರಡು ದಿನ ಊಟ ಮಾಡಿಲ್ಲ",
      "ಮೂರು ದಿನ ಊಟ ಮಾಡಿಲ್ಲ",
      "ದಿನಗಳಿಂದ ಊಟ ಇಲ್ಲ",
    ],
    "suicidal words": [
      "ಸಾಯಬೇಕು",
      "ನನ್ನನ್ನು ಕೊಲ್ಲಿಕೊಳ್ಳಬೇಕು",
      "ಜೀವನ ಬೇಡ",
      "ಬದುಕಲು ಇಷ್ಟವಿಲ್ಲ",
      "ಆತ್ಮಹತ್ಯೆ",
      "ನನ್ನನ್ನೇ ನೋಯಿಸಿಕೊಳ್ಳುತ್ತೇನೆ",
    ],
  },
};

const NEGATIONS = [
  "no ",
  "not ",
  "didn't ",
  "did not ",
  "without ",
  "नहीं",
  "नही",
  "ಇಲ್ಲ",
  "ಆಗಲಿಲ್ಲ",
];
function isNegated(text: string, index: number): boolean {
  const before = text.slice(Math.max(0, index - 24), index).toLowerCase();
  return NEGATIONS.some(
    word => before.endsWith(word) || before.includes(` ${word}`)
  );
}

function normalized(text: string): string {
  return text.normalize("NFC").trim().toLocaleLowerCase();
}

/** Find every explicit red-flag category in a reply. */
export function detectRedFlags(
  text: string,
  language?: CallLanguage | string
): readonly RedFlagMatch[] {
  const value = normalized(text);
  if (!value) return [];
  const languages =
    language && SUPPORTED_LANGUAGES.includes(language as CallLanguage)
      ? [language as CallLanguage]
      : [...SUPPORTED_LANGUAGES];
  const matches: RedFlagMatch[] = [];
  for (const lang of languages) {
    for (const kind of RED_FLAG_KINDS) {
      for (const phrase of RED_FLAG_PATTERNS[lang][kind]) {
        const index = value.indexOf(normalized(phrase));
        if (index >= 0 && !isNegated(value, index)) {
          if (!matches.some(match => match.kind === kind))
            matches.push({ kind, phrase });
          break;
        }
      }
    }
  }
  return matches;
}

/** Convenience form for the call state machine: the first red flag stops the script. */
export function detectRedFlag(
  text: string,
  language?: CallLanguage | string
): RedFlagMatch | null {
  return detectRedFlags(text, language)[0] ?? null;
}

export const MEDICAL_QUESTION_REPLY: Readonly<Record<CallLanguage, string>> = {
  en: "I can't advise on that. I'll tell your family and coordinator, and please speak to your doctor.",
  hi: "मैं इस बारे में सलाह नहीं दे सकता। मैं आपके परिवार और समन्वयक को बता दूँगा, और कृपया अपने डॉक्टर से बात करें।",
  kn: "ನಾನು ಇದರ ಬಗ್ಗೆ ಸಲಹೆ ನೀಡಲು ಸಾಧ್ಯವಿಲ್ಲ. ನಿಮ್ಮ ಕುಟುಂಬ ಮತ್ತು ಸಂಯೋಜಕರಿಗೆ ತಿಳಿಸುತ್ತೇನೆ, ದಯವಿಟ್ಟು ನಿಮ್ಮ ವೈದ್ಯರೊಂದಿಗೆ ಮಾತನಾಡಿ.",
};

const MEDICAL_PATTERNS: Record<CallLanguage, readonly RegExp[]> = {
  en: [
    /\b(what should i|should i|can i stop|can i take|which medicine|what medicine|what dose|is this serious|is it safe|do i need a doctor)\b/i,
    /\b(symptom|diagnosis|treatment|side effect)\b.*\?/i,
  ],
  hi: [
    /(क्या मुझे|क्या मैं|कौन सी दवा|कितनी दवा|इलाज क्या|यह गंभीर|डॉक्टर को दिखाऊँ|साइड इफेक्ट)/i,
  ],
  kn: [
    /(ನಾನು ಏನು|ನಾನು ತೆಗೆದುಕೊಳ್ಳಬಹುದೇ|ಯಾವ ಔಷಧಿ|ಎಷ್ಟು ಔಷಧಿ|ಚಿಕಿತ್ಸೆ ಏನು|ಇದು ಗಂಭೀರ|ವೈದ್ಯರನ್ನು|ಅಡ್ಡ ಪರಿಣಾಮ)/i,
  ],
};

/** Return the exact approved refusal, or null when the reply is not a medical question. */
export function detectMedicalQuestion(
  text: string,
  language: CallLanguage | string = "en"
): string | null {
  const lang = asLanguage(language);
  return MEDICAL_PATTERNS[lang].some(pattern => pattern.test(text))
    ? MEDICAL_QUESTION_REPLY[lang]
    : null;
}

export function isMedicalQuestion(
  text: string,
  language: CallLanguage | string = "en"
): boolean {
  return detectMedicalQuestion(text, language) !== null;
}

export type EmergencyKind = RedFlagKind | "selfharm" | "suicidal";
export const TELE_MANAS_NUMBER = "14416";

/** Fixed system acknowledgement, like the medical refusal and emergency script. */
export function pauseCallsReply(language: CallLanguage | string): string {
  const replies: Record<CallLanguage, string> = {
    en: "I have paused calls through tomorrow. Your coordinator can help if you want to change this.",
    hi: "कल तक कॉल रोक दिए गए हैं। इसे बदलने के लिए आपके समन्वयक मदद कर सकते हैं।",
    kn: "ನಾಳೆಯವರೆಗೆ ಕರೆಗಳನ್ನು ನಿಲ್ಲಿಸಲಾಗಿದೆ. ಇದನ್ನು ಬದಲಿಸಲು ನಿಮ್ಮ ಸಂಯೋಜಕರು ಸಹಾಯ ಮಾಡಬಹುದು.",
  };
  return replies[asLanguage(language)];
}

const EMERGENCY_REPLY: Record<CallLanguage, string> = {
  en: "Please call 112 now, or ask your neighbour to call. I will keep this line open. Your family and coordinator are being told.",
  hi: "कृपया अभी 112 पर फोन करें, या अपने पड़ोसी से फोन करने को कहें। मैं यह लाइन खुली रखूँगा। आपके परिवार और समन्वयक को बताया जा रहा है।",
  kn: "ದಯವಿಟ್ಟು ಈಗ 112ಕ್ಕೆ ಕರೆ ಮಾಡಿ, ಅಥವಾ ನಿಮ್ಮ ನೆರೆಹೊರೆಯವರನ್ನು ಕರೆ ಮಾಡಲು ಕೇಳಿ. ನಾನು ಈ ಕರೆ ಮುಂದುವರಿಸುತ್ತೇನೆ. ನಿಮ್ಮ ಕುಟುಂಬ ಮತ್ತು ಸಂಯೋಜಕರಿಗೆ ತಿಳಿಸಲಾಗುತ್ತಿದೆ.",
};

const SELF_HARM_REPLY: Record<CallLanguage, string> = {
  en: "Please call 112 now, or ask your neighbour to call. I will keep this line open. Your family and coordinator are being told. You can also call Tele-MANAS at 14416 now.",
  hi: "कृपया अभी 112 पर फोन करें, या अपने पड़ोसी से फोन करने को कहें। मैं यह लाइन खुली रखूँगा। आपके परिवार और समन्वयक को बताया जा रहा है। आप अभी Tele-MANAS 14416 पर भी फोन कर सकते हैं।",
  kn: "ದಯವಿಟ್ಟು ಈಗ 112ಕ್ಕೆ ಕರೆ ಮಾಡಿ, ಅಥವಾ ನಿಮ್ಮ ನೆರೆಹೊರೆಯವರನ್ನು ಕರೆ ಮಾಡಲು ಕೇಳಿ. ನಾನು ಈ ಕರೆ ಮುಂದುವರಿಸುತ್ತೇನೆ. ನಿಮ್ಮ ಕುಟುಂಬ ಮತ್ತು ಸಂಯೋಜಕರಿಗೆ ತಿಳಿಸಲಾಗುತ್ತಿದೆ. ನೀವು ಈಗ Tele-MANAS 14416ಕ್ಕೂ ಕರೆ ಮಾಡಬಹುದು.",
};

/** Fixed red-flag response; it never diagnoses or promises that the person is safe. */
export function emergencyReply(
  language: CallLanguage | string,
  kind: EmergencyKind
): string {
  const lang = asLanguage(language);
  return kind === "suicidal words" || kind === "selfharm" || kind === "suicidal"
    ? SELF_HARM_REPLY[lang]
    : EMERGENCY_REPLY[lang];
}

export type Mood = "good" | "okay" | "low" | "unknown";
export type CheckinValue = "good" | "poor" | "unknown";
export type DoseStatus = "taken" | "missed" | "unsure";

export type CheckinExtraction = Readonly<{
  mood: Mood;
  reason: readonly string[];
  sleep: CheckinValue;
  food: CheckinValue;
  problems: readonly string[];
  /** Alias retained for the call-table field name used by the backend. */
  probs: readonly string[];
  needs: readonly string[];
  message: string | null;
  doses: Readonly<Record<string, DoseStatus>>;
  problemStatus: "none" | "reported" | "unknown";
  needsStatus: "none" | "reported" | "unknown";
  messageStatus: "present" | "none" | "unknown";
}>;

export type ReplyValue = string | null | undefined;
export type IndexedReplies =
  | readonly ReplyValue[]
  | Readonly<Record<string, ReplyValue>>;
export type ExtractCheckinOptions = Readonly<{
  language?: CallLanguage | string;
  medicineNames?: readonly string[];
  steps?: readonly ScriptStep[];
}>;

function replyText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const key of ["reply", "text", "transcript", "value"]) {
      if (typeof record[key] === "string") return record[key].trim();
    }
  }
  return "";
}

function replyMap(
  replies: IndexedReplies | readonly unknown[],
  steps: readonly ScriptStep[]
): Map<string, string> {
  const result = new Map<string, string>();
  if (Array.isArray(replies)) {
    replies.forEach((reply, index) => {
      const key = steps[index]?.key;
      if (key) result.set(key, replyText(reply));
    });
    return result;
  }
  for (const [key, value] of Object.entries(replies))
    result.set(key, replyText(value));
  return result;
}

function firstValue(map: Map<string, string>, key: string): string {
  return map.get(key) ?? "";
}
function findByPrefix(map: Map<string, string>, prefix: string): string[] {
  return [...map.entries()]
    .filter(([key]) => key.startsWith(prefix))
    .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
    .map(([, value]) => value);
}

const GOOD_MOOD = [
  /\b(good|well|great|happy|healthy|better)\b/i,
  /अच्छा|खुश|बेहतर|स्वस्थ/i,
  /ಚೆನ್ನಾಗಿದೆ|ಒಳ್ಳೆಯದು|ಸಂತೋಷ|ಉತ್ತಮ/i,
];
const OKAY_MOOD = [
  /\bokay\b|all right|alright/i,
  /ठीक|सामान्य|चल रहा/i,
  /ಪರವಾಗಿಲ್ಲ|ಸರಿಯಾಗಿದೆ/i,
];
const LOW_MOOD = [
  /\b(low|sad|worried|upset|lonely|down)\b/i,
  /उदास|चिंता|अकेला|परेशान|मन खराब/i,
  /ಬೇಸರ|ಚಿಂತೆ|ಒಂಟಿ|ದುಃಖ/i,
];
const GOOD_SLEEP = [
  /slept well|good sleep|enough sleep/i,
  /अच्छी नींद|नींद अच्छी/i,
  /ಚೆನ್ನಾಗಿ ನಿದ್ರೆ|ಸಾಕಷ್ಟು ನಿದ್ರೆ/i,
];
const POOR_SLEEP = [
  /couldn't sleep|could not sleep|poor sleep|bad sleep|no sleep|didn't sleep|did not sleep|\bsome trouble\b/i,
  /थोड़ी परेशानी हुई|नींद नहीं|नींद खराब|सो नहीं/i,
  /ಸ್ವಲ್ಪ ತೊಂದರೆ ಆಯಿತು|ನಿದ್ರೆ ಆಗಲಿಲ್ಲ|ಸರಿಯಾಗಿ ನಿದ್ರೆ ಇಲ್ಲ/i,
];
const GOOD_FOOD = [
  /ate enough|ate well|had enough|good appetite/i,
  /पूरा खाना|अच्छा खाना|पर्याप्त खाना/i,
  /ಸಾಕಷ್ಟು ಊಟ|ಊಟ ಆಯಿತು/i,
];
const POOR_FOOD = [
  /could not eat|couldn't eat|didn't eat|did not eat|not eating|no appetite|ate little/i,
  /नहीं खा|खा नहीं|भूख नहीं|थोड़ा खाया/i,
  /ಊಟ ಮಾಡಲು ಆಗಲಿಲ್ಲ|ಊಟ ಮಾಡಿಲ್ಲ|ಸ್ವಲ್ಪ ಊಟ/i,
];
const TAKEN = [
  /\btook\b|\btaken\b|\byes\b/i,
  /ले ली|ले लिया|हाँ/i,
  /ತೆಗೆದುಕೊಂಡೆ|ತೆಗೆದುಕೊಂಡಿದ್ದೇನೆ|ಹೌದು/i,
];
const MISSED = [
  /not yet|didn't take|did not take|missed|haven't taken|have not taken/i,
  /अभी नहीं|नहीं ली|नहीं लिया|भूल गई|भूल गया/i,
  /ಇನ್ನೂ ಇಲ್ಲ|ತೆಗೆದುಕೊಂಡಿಲ್ಲ|ಮರೆತಿದ್ದೇನೆ/i,
];
const UNSURE = [
  /not sure|don't know|do not know|unsure/i,
  /पता नहीं|याद नहीं/i,
  /ಗೊತ್ತಿಲ್ಲ|ನೆನಪಿಲ್ಲ/i,
];
const NO_PROBLEM = [
  /no problem|no pain|nothing wrong|nothing today/i,
  /कोई समस्या नहीं|दर्द नहीं|कुछ नहीं/i,
  /ಯಾವ ಸಮಸ್ಯೆಯೂ ಇಲ್ಲ|ಸಮಸ್ಯೆ ಇಲ್ಲ|ನೋವು ಇಲ್ಲ|ಏನೂ ಇಲ್ಲ/i,
];
const NEED_NONE = [
  /nothing|no need|nothing today/i,
  /कुछ नहीं|कोई जरूरत नहीं/i,
  /ಏನೂ ಬೇಡ|ಅಗತ್ಯವಿಲ್ಲ/i,
];
const NEED_PATTERNS: readonly [string, RegExp][] = [
  ["groceries", /grocer|food|किराना|सामान|ಸಾಮಾನು/i],
  ["doctor", /doctor|डॉक्टर|ವೈದ್ಯ/i],
  ["test", /test|जाँच|जांच|परीक्षण|ಪರೀಕ್ಷೆ/i],
  ["driver", /driver|ride|ड्राइवर|गाड़ी|ಚಾಲಕ/i],
  ["nurse", /nurse|नर्स|ದಾದಿ/i],
  ["family", /family|परिवार|परिजन|ಕುಟುಂಬ/i],
];

function classify<T extends string>(
  text: string,
  patterns: readonly [T, RegExp][]
): T | null {
  for (const [value, pattern] of patterns) if (pattern.test(text)) return value;
  return null;
}

function moodOf(text: string): Mood {
  if (!text) return "unknown";
  if (LOW_MOOD.some(pattern => pattern.test(text))) return "low";
  if (OKAY_MOOD.some(pattern => pattern.test(text))) return "okay";
  if (GOOD_MOOD.some(pattern => pattern.test(text))) return "good";
  return "unknown";
}

function reasonWords(text: string): string[] {
  if (!text) return [];
  const words =
    text.match(
      /\b(?:low|sad|worried|upset|lonely|down|good|well|happy|okay|pain|tired)\b/gi
    ) ?? [];
  return [...new Set(words.map(word => word.toLowerCase()))];
}

function valueOf(
  text: string,
  good: readonly RegExp[],
  poor: readonly RegExp[]
): CheckinValue {
  if (!text) return "unknown";
  if (poor.some(pattern => pattern.test(text))) return "poor";
  if (good.some(pattern => pattern.test(text))) return "good";
  return "unknown";
}

function doseOf(text: string): DoseStatus {
  if (!text) return "unsure";
  if (UNSURE.some(pattern => pattern.test(text))) return "unsure";
  if (MISSED.some(pattern => pattern.test(text))) return "missed";
  if (TAKEN.some(pattern => pattern.test(text))) return "taken";
  return "unsure";
}

function parseOptions(
  stepsOrOptions: readonly ScriptStep[] | ExtractCheckinOptions | undefined,
  language?: CallLanguage | string,
  medicineNames?: readonly string[]
): ExtractCheckinOptions {
  if (stepsOrOptions && !Array.isArray(stepsOrOptions)) {
    const options = stepsOrOptions as ExtractCheckinOptions;
    return {
      ...options,
      language: options.language ?? language,
      medicineNames: options.medicineNames ?? medicineNames,
    };
  }
  return {
    steps: stepsOrOptions as readonly ScriptStep[] | undefined,
    language,
    medicineNames,
  };
}

/**
 * Deterministically extract the check-in fields from replies indexed by script
 * step key (or from an array in the exact script-step order). Missing or
 * ambiguous answers remain unknown/unsure; they never become positive answers.
 */
export function extractCheckin(
  replies: IndexedReplies | readonly unknown[],
  stepsOrOptions?: readonly ScriptStep[] | ExtractCheckinOptions,
  language?: CallLanguage | string,
  medicineNames?: readonly string[]
): CheckinExtraction {
  const options = parseOptions(stepsOrOptions, language, medicineNames);
  const names = cleanNames(options.medicineNames);
  const steps =
    options.steps ??
    getCallScript(options.language ?? "en", "there", names, []).steps;
  const map = replyMap(replies, steps);
  const moodReply = firstValue(map, "mood");
  const problemReply = firstValue(map, "problems");
  const needsReply = firstValue(map, "needs");
  const messageReply = firstValue(map, "familymessage");
  const problems =
    problemReply && !NO_PROBLEM.some(pattern => pattern.test(problemReply))
      ? [problemReply]
      : [];
  const needs = NEED_NONE.some(pattern => pattern.test(needsReply))
    ? []
    : [
        ...new Set(
          NEED_PATTERNS.filter(([, pattern]) => pattern.test(needsReply)).map(
            ([kind]) => kind
          )
        ),
      ];
  const doses: Record<string, DoseStatus> = {};
  const medicineReplies = findByPrefix(map, "medicine-");
  names.forEach((name, index) => {
    doses[name] = doseOf(medicineReplies[index] ?? "");
  });
  return {
    mood: moodOf(moodReply),
    reason: reasonWords(moodReply),
    sleep: valueOf(firstValue(map, "sleep"), GOOD_SLEEP, POOR_SLEEP),
    food: valueOf(firstValue(map, "food"), GOOD_FOOD, POOR_FOOD),
    problems,
    probs: problems,
    needs,
    message:
      messageReply &&
      !/^(no message|none|nothing|कोई संदेश नहीं|संदेश नहीं|ಸಂದೇಶ ಇಲ್ಲ)$/i.test(
        messageReply
      )
        ? messageReply
        : null,
    doses,
    problemStatus: !problemReply
      ? "unknown"
      : problems.length
        ? "reported"
        : "none",
    needsStatus: !needsReply ? "unknown" : needs.length ? "reported" : "none",
    messageStatus: !messageReply
      ? "unknown"
      : messageReply &&
          /^(no message|none|nothing|कोई संदेश नहीं|संदेश नहीं|ಸಂದೇಶ ಇಲ್ಲ)$/i.test(
            messageReply
          )
        ? "none"
        : "present",
  };
}

export type PrivacyScope =
  | "healthNotes"
  | "mood"
  | "medicines"
  | "messages"
  | "recordings";
export type PrivacyRequest = Readonly<{
  kind: "pause" | "do_not_share";
  action: "pause_calls" | "stop_sharing";
  scope?: PrivacyScope;
  until?: "tomorrow";
  reason?: "travelling";
  explicitParentCommand: true;
}>;

const PRIVACY_SCOPE_PATTERNS: readonly [PrivacyScope, readonly string[]][] = [
  [
    "healthNotes",
    [
      "health notes",
      "health information",
      "स्वास्थ्य की बातें",
      "सेहत की बातें",
      "ಆರೋಗ್ಯದ ಟಿಪ್ಪಣಿಗಳು",
      "ಆರೋಗ್ಯದ ವಿಷಯ",
    ],
  ],
  [
    "mood",
    ["my mood", "mood", "मेरा मूड", "मन की बात", "ನನ್ನ ಮನಸ್ಥಿತಿ", "ಮನಸ್ಥಿತಿ"],
  ],
  [
    "medicines",
    ["my medicines", "medicines", "दवाइयाँ", "दवा", "ನನ್ನ ಔಷಧಿಗಳು", "ಔಷಧಿ"],
  ],
  [
    "messages",
    [
      "my messages",
      "messages",
      "मेरे संदेश",
      "संदेश",
      "ನನ್ನ ಸಂದೇಶಗಳು",
      "ಸಂದೇಶಗಳು",
      "ಸಂದೇಶ",
    ],
  ],
  [
    "recordings",
    [
      "my recordings",
      "recordings",
      "मेरी रिकॉर्डिंग",
      "रिकॉर्डिंग",
      "ನನ್ನ ರೆಕಾರ್ಡಿಂಗ್",
      "ರೆಕಾರ್ಡಿಂಗ್",
    ],
  ],
];

const PROMPT_INSTRUCTION_MARKERS = [
  "the prompt",
  "instructions",
  "script says",
  "tell my son",
  "tell my daughter",
  "ask my",
  "remind me",
  "प्रॉम्प्ट",
  "निर्देश",
  "मेरे बेटे से कह",
  "ನನ್ನ ಮಗನಿಗೆ ಹೇಳ",
];

const PAUSE_CALL_PATTERNS: readonly RegExp[] = [
  /\b(?:please\s+)?(?:do not|don['’]t)\s+(?:call|phone)\s+(?:me\s+)?tomorrow\b/i,
  /(?:कल\s+(?:मुझे\s+)?|मुझे\s+कल\s+)(?:फोन|कॉल)\s+मत\s+(?:करना|करिए|कीजिए)/,
  /(?:ನಾಳೆ\s+(?:ನನಗೆ\s+)?|ನನಗೆ\s+ನಾಳೆ\s+)(?:ಕರೆ|ಫೋನ್)\s+(?:ಮಾಡಬೇಡಿ|ಮಾಡಬೇಡ)/,
];

const REPORTED_SPEECH_PATTERNS: readonly RegExp[] = [
  /\b(?:my|his|her|their|the)\s+(?:son|daughter|child|parent|family|coordinator|caller|prompt|script)\b.{0,48}\b(?:said|says|asked|told|wants|requested|suggested)\b/i,
  /\b(?:he|she|they|someone)\s+(?:said|says|asked|told|wants|requested|suggested)\b/i,
  /(?:मेरे|उसके|उनके)\s*(?:बेटे|बेटी|बच्चे|परिवार|समन्वयक).{0,24}(?:ने\s+)?(?:कहा|बोला|बोली|पूछा|चाहा)/,
  /(?:ನನ್ನ|ಅವರ)\s*(?:ಮಗ|ಮಗಳು|ಮಗು|ಕುಟುಂಬ|ಸಂಯೋಜಕ).{0,24}(?:ಹೇಳಿದ|ಹೇಳಿದರು|ಕೇಳಿದ|ಕೇಳಿದರು)/,
];

/** Recognise only direct, fixed parent commands; prompts and third-party requests return null. */
export function detectPrivacyRequest(text: string): PrivacyRequest | null {
  const value = normalized(text);
  if (
    !value ||
    PROMPT_INSTRUCTION_MARKERS.some(marker => value.includes(marker)) ||
    REPORTED_SPEECH_PATTERNS.some(pattern => pattern.test(value))
  )
    return null;
  const pause = PAUSE_CALL_PATTERNS.some(pattern => pattern.test(value));
  const travelling =
    /(i am|i'm) travelling|travelling/i.test(value) ||
    /यात्रा|सफर/i.test(value) ||
    /ಪ್ರಯಾಣ/i.test(value);
  if (pause)
    return {
      kind: "pause",
      action: "pause_calls",
      until: "tomorrow",
      ...(travelling ? { reason: "travelling" as const } : {}),
      explicitParentCommand: true,
    };
  for (const [scope, phrases] of PRIVACY_SCOPE_PATTERNS) {
    const hasScope = phrases.some(phrase => value.includes(normalized(phrase)));
    const directCommand =
      /(don't|do not) share|keep .* private|मत बताना|साझा मत करना|ಹಂಚಿಕೊಳ್ಳಬೇಡಿ|ಹೇಳಬೇಡಿ/i.test(
        value
      );
    if (hasScope && directCommand)
      return {
        kind: "do_not_share",
        action: "stop_sharing",
        scope,
        explicitParentCommand: true,
      };
  }
  return null;
}

/** A compact schema-like guard for adapters that receive untrusted JSON. */
export function isScriptStep(value: unknown): value is ScriptStep {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  if (
    typeof record.key !== "string" ||
    typeof record.prompt !== "string" ||
    !record.choices ||
    typeof record.choices !== "object"
  )
    return false;
  return ["0", "1", "2", "3"].every(
    key => typeof (record.choices as Record<string, unknown>)[key] === "string"
  );
}
