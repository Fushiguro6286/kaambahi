// Interface language. Hindi is the base; Bengali, Marathi and Kannada are added on top.
// The rest of the app keeps its {hi, en} shape: while a locale is active, the "hi" field simply holds that locale's text.
import { useSyncExternalStore } from "react";

export type Locale = "hi" | "bn" | "mr" | "kn";
export const LOCALES: { code: Locale; native: string; en: string; bcp: string }[] = [
  { code: "hi", native: "हिन्दी", en: "Hindi", bcp: "hi-IN" },
  { code: "bn", native: "বাংলা", en: "Bengali", bcp: "bn-IN" },
  { code: "mr", native: "मराठी", en: "Marathi", bcp: "mr-IN" },
  { code: "kn", native: "ಕನ್ನಡ", en: "Kannada", bcp: "kn-IN" },
];
export const LANG_KEY = "kaambahi.lang.v1";

let current: Locale = "hi";
let loaded = false;
const listeners = new Set<() => void>();

const valid = (v: unknown): v is Locale => v === "hi" || v === "bn" || v === "mr" || v === "kn";

export function getLocale(): Locale {
  if (!loaded && typeof window !== "undefined") {
    loaded = true;
    try {
      const v = window.localStorage.getItem(LANG_KEY);
      if (valid(v)) current = v;
      const q = new URLSearchParams(window.location.search).get("lang"); // shareable: /?lang=kn
      if (valid(q)) {
        current = q;
        window.localStorage.setItem(LANG_KEY, q);
      }
    } catch {
      /* storage blocked: stay on Hindi */
    }
    if (typeof document !== "undefined") document.documentElement.lang = current;
  }
  return current;
}
export function setLocale(l: Locale): void {
  current = l;
  loaded = true;
  try {
    window.localStorage.setItem(LANG_KEY, l);
  } catch {
    /* ignore */
  }
  if (typeof document !== "undefined") document.documentElement.lang = l;
  listeners.forEach((f) => f());
}
const subscribe = (f: () => void) => (listeners.add(f), () => void listeners.delete(f));
/** [locale, setLocale]. Server render is always Hindi; the client switches after hydration. */
export function useLocale(): [Locale, (l: Locale) => void] {
  const l = useSyncExternalStore(subscribe, getLocale, () => "hi" as Locale);
  return [l, setLocale];
}
export const bcpOf = (l: Locale) => LOCALES.find((x) => x.code === l)!.bcp;

type Row = Record<Locale, string>;
const r = (hi: string, bn: string, mr: string, kn: string): Row => ({ hi, bn, mr, kn });

/** Interface strings. {n} is replaced by a number. */
export const UI = {
  tagline: r("आपकी आवाज़ ही आपकी पर्ची", "আপনার কণ্ঠই আপনার রসিদ", "तुमचा आवाजच तुमची पावती", "ನಿಮ್ಮ ಧ್ವನಿಯೇ ನಿಮ್ಮ ರಸೀದಿ"),
  notKhata: r("खाता नहीं — सबूत", "খাতা নয় — প্রমাণ", "खाते नाही — पुरावा", "ಖಾತೆ ಅಲ್ಲ — ಪುರಾವೆ"),
  hello: r("नमस्ते", "নমস্কার", "नमस्कार", "ನಮಸ್ಕಾರ"),
  switchAcct: r("खाता बदलें", "অ্যাকাউন্ট বদলান", "खाते बदला", "ಖಾತೆ ಬದಲಿಸಿ"),
  today: r("आज", "আজ", "आज", "ಇಂದು"),
  nothingToday: r("आज का काम अभी दर्ज नहीं. ऊपर दबाकर बोलिए।", "আজকের কাজ এখনও লেখা হয়নি। ওপরে চেপে বলুন।", "आजचे काम अजून नोंदवलेले नाही. वर दाबून बोला.", "ಇಂದಿನ ಕೆಲಸ ಇನ್ನೂ ದಾಖಲಾಗಿಲ್ಲ. ಮೇಲೆ ಒತ್ತಿ ಮಾತನಾಡಿ."),
  tileHisaab: r("हिसाब सुनाओ", "হিসাব শোনান", "हिशेब ऐकवा", "ಲೆಕ್ಕ ಕೇಳಿಸಿ"),
  tileRecord: r("मेरा सबूत", "আমার প্রমাণ", "माझा पुरावा", "ನನ್ನ ಪುರಾವೆ"),
  tileSettle: r("हिसाब मिलाओ", "হিসাব মেলান", "हिशेब जुळवा", "ಲೆಕ್ಕ ತಾಳೆ ಮಾಡಿ"),
  tileComplaint: r("शिकायत की तैयारी", "অভিযোগের প্রস্তুতি", "तक्रारीची तयारी", "ದೂರಿನ ತಯಾರಿ"),
  ledger: r("खाता", "খাতা", "खाते", "ಖಾತೆ"),
  tapFill: r("बटन से भरें", "বোতাম দিয়ে ভরুন", "बटणाने भरा", "ಬಟನ್‌ನಿಂದ ತುಂಬಿ"),
  proofTitle: r("सबूत की तैयारी", "প্রমাণের প্রস্তুতি", "पुराव्याची तयारी", "ಪುರಾವೆಯ ಸಿದ್ಧತೆ"),
  proofReady: r("सबूत तैयार है", "প্রমাণ তৈরি", "पुरावा तयार आहे", "ಪುರಾವೆ ಸಿದ್ಧ"),
  proofNeed: r("{n} दिन और", "আরও {n} দিন", "आणखी {n} दिवस", "ಇನ್ನೂ {n} ದಿನ"),
  ringDays: r("/ {n} दिन", "/ {n} দিন", "/ {n} दिवस", "/ {n} ದಿನ"),
  viewRecord: r("काम का रिकॉर्ड देखें", "কাজের রেকর্ড দেখুন", "कामाचा रेकॉर्ड पहा", "ಕೆಲಸದ ದಾಖಲೆ ನೋಡಿ"),
  holdTalk: r("दबाकर रखिए और बोलिए", "চেপে ধরে বলুন", "दाबून धरा आणि बोला", "ಒತ್ತಿ ಹಿಡಿದು ಮಾತನಾಡಿ"),
  release: r("छोड़िए तो रुकेगा", "ছাড়লে থামবে", "सोडल्यावर थांबेल", "ಬಿಟ್ಟರೆ ನಿಲ್ಲುತ್ತದೆ"),
  interrupt: r("बीच में बोलने के लिए दबाइए", "মাঝপথে বলতে চাপুন", "मध्येच बोलण्यासाठी दाबा", "ಮಧ್ಯದಲ್ಲಿ ಮಾತನಾಡಲು ಒತ್ತಿ"),
  tapSpeak: r("बोलने के लिए दबाएँ", "বলতে চাপুন", "बोलण्यासाठी दाबा", "ಮಾತನಾಡಲು ಒತ್ತಿ"),
  tapStop: r("रोकने के लिए दबाएँ", "থামাতে চাপুন", "थांबवण्यासाठी दाबा", "ನಿಲ್ಲಿಸಲು ಒತ್ತಿ"),
  navSpeak: r("बोलिए", "বলুন", "बोला", "ಮಾತನಾಡಿ"),
  navRecord: r("सबूत", "প্রমাণ", "पुरावा", "ಪುರಾವೆ"),
  // ledger
  home: r("घर", "বাড়ি", "मुख्य", "ಮುಖಪುಟ"),
  days: r("दिन", "দিন", "दिवस", "ದಿನ"),
  earned: r("कमाई", "আয়", "कमाई", "ಗಳಿಕೆ"),
  received: r("मिला", "পেয়েছি", "मिळाले", "ಸಿಕ್ಕಿದ್ದು"),
  owed: r("बाकी", "বাকি", "बाकी", "ಬಾಕಿ"),
  lgPaid: r("पूरा मिला", "সম্পূর্ণ পেয়েছি", "पूर्ण मिळाले", "ಪೂರ್ತಿ ಸಿಕ್ಕಿದೆ"),
  lgOwed: r("बाकी है", "বাকি আছে", "बाकी आहे", "ಬಾಕಿ ಇದೆ"),
  lgIncomplete: r("अधूरा", "অসম্পূর্ণ", "अपूर्ण", "ಅಪೂರ್ಣ"),
  lgNone: r("दर्ज नहीं", "লেখা নেই", "नोंद नाही", "ದಾಖಲಾಗಿಲ್ಲ"),
  lgTampered: r("बदला गया", "বদলানো হয়েছে", "बदलले गेले", "ಬದಲಾಯಿಸಲಾಗಿದೆ"),
  noEntries: r("अभी कोई एंट्री नहीं।", "এখনও কোনো এন্ট্রি নেই।", "अजून एकही नोंद नाही.", "ಇನ್ನೂ ಯಾವುದೇ ನಮೂದಿಲ್ಲ."),
  speakToAdd: r("बोलकर जोड़िए", "বলে যোগ করুন", "बोलून जोडा", "ಮಾತನಾಡಿ ಸೇರಿಸಿ"),
  // slots
  sDate: r("तारीख", "তারিখ", "तारीख", "ದಿನಾಂಕ"),
  sEmployer: r("मालिक", "মালিক", "मालक", "ಮಾಲೀಕ"),
  sSite: r("साइट", "সাইট", "साइट", "ಸೈಟ್"),
  sHours: r("घंटे", "ঘণ্টা", "तास", "ಗಂಟೆ"),
  sRate: r("रेट", "রেট", "दर", "ದರ"),
  sKharchi: r("खर्ची", "খরচি", "खर्ची", "ಖರ್ಚಿ"),
  sAdvance: r("एडवांस", "অগ্রিম", "ॲडव्हान्स", "ಮುಂಗಡ"),
  sPaid: r("मिला", "পেয়েছি", "मिळाले", "ಸಿಕ್ಕಿದೆ"),
  sCoworkers: r("साथी", "সাথী", "सोबती", "ಜೊತೆಗಾರರು"),
  halfDay: r("आधा दिन", "আধা দিন", "अर्धा दिवस", "ಅರ್ಧ ದಿನ"),
  // onboarding
  promiseA: r("एक वाक्य रोज़ बोलिए,", "রোজ একটি বাক্য বলুন,", "रोज एक वाक्य बोला,", "ದಿನಕ್ಕೆ ಒಂದು ವಾಕ್ಯ ಹೇಳಿ,"),
  promiseB: r("सबूत अपने आप बनेगा।", "প্রমাণ নিজেই তৈরি হবে।", "पुरावा आपोआप तयार होईल.", "ಪುರಾವೆ ತಾನಾಗಿ ಸಿದ್ಧವಾಗುತ್ತದೆ."),
  step1: r("बोलिए", "বলুন", "बोला", "ಮಾತನಾಡಿ"),
  step2: r("सुनिए", "শুনুন", "ऐका", "ಕೇಳಿ"),
  step3: r("सबूत", "প্রমাণ", "पुरावा", "ಪುರಾವೆ"),
  start: r("शुरू करें", "শুরু করুন", "सुरू करा", "ಪ್ರಾರಂಭಿಸಿ"),
  agree: r("ठीक है, आगे", "ঠিক আছে, এগিয়ে চলুন", "ठीक आहे, पुढे", "ಸರಿ, ಮುಂದೆ"),
  next: r("आगे", "পরের ধাপ", "पुढे", "ಮುಂದೆ"),
  finish: r("पूरा", "সম্পূর্ণ", "पूर्ण", "ಮುಗಿಯಿತು"),
  namePh: r("नाम", "নাম", "नाव", "ಹೆಸರು"),
  tradePh: r("काम", "কাজ", "काम", "ಕೆಲಸ"),
  pinLabel: r("4 अंक का पिन", "৪ সংখ্যার পিন", "४ अंकी पिन", "4 ಅಂಕಿಯ ಪಿನ್"),
  // accounts
  login: r("लॉग इन", "লগ ইন", "लॉग इन", "ಲಾಗಿನ್"),
  signup: r("साइन अप", "সাইন আপ", "साइन अप", "ಸೈನ್ ಅಪ್"),
  logout: r("लॉग आउट", "লগ আউট", "लॉग आउट", "ಲಾಗೌಟ್"),
  welcomeBack: r("वापसी पर स्वागत", "আবার স্বাগতম", "पुन्हा स्वागत", "ಮತ್ತೆ ಸ್ವಾಗತ"),
  chooseAccount: r("अपना खाता चुनिए", "আপনার অ্যাকাউন্ট বেছে নিন", "तुमचे खाते निवडा", "ನಿಮ್ಮ ಖಾತೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ"),
  enterPin: r("पिन डालिए", "পিন দিন", "पिन टाका", "ಪಿನ್ ನಮೂದಿಸಿ"),
  wrongPin: r("गलत पिन", "ভুল পিন", "चुकीचा पिन", "ತಪ್ಪು ಪಿನ್"),
  newAccount: r("नया खाता बनाइए", "নতুন অ্যাকাউন্ট খুলুন", "नवीन खाते उघडा", "ಹೊಸ ಖಾತೆ ತೆರೆಯಿರಿ"),
  fullName: r("पूरा नाम", "পুরো নাম", "पूर्ण नाव", "ಪೂರ್ಣ ಹೆಸರು"),
  createPin: r("4 अंक का पिन बनाइए", "৪ সংখ্যার পিন তৈরি করুন", "४ अंकी पिन तयार करा", "4 ಅಂಕಿಯ ಪಿನ್ ರಚಿಸಿ"),
  confirmPin: r("पिन दोबारा डालिए", "পিন আবার দিন", "पिन पुन्हा टाका", "ಪಿನ್ ಮತ್ತೆ ನಮೂದಿಸಿ"),
  pinMismatch: r("दोनों पिन अलग हैं", "দুটি পিন মিলছে না", "दोन्ही पिन जुळत नाहीत", "ಎರಡೂ ಪಿನ್ ಹೊಂದಿಕೆಯಾಗುತ್ತಿಲ್ಲ"),
  createAccount: r("खाता बनाइए", "অ্যাকাউন্ট তৈরি করুন", "खाते तयार करा", "ಖಾತೆ ರಚಿಸಿ"),
  accountsHere: r("इस फ़ोन पर खाते", "এই ফোনের অ্যাকাউন্ট", "या फोनवरील खाती", "ಈ ಫೋನ್‌ನ ಖಾತೆಗಳು"),
  deviceNote: r("आपका डेटा इसी फ़ोन पर रहता है, हर खाते का अलग।", "আপনার ডেটা এই ফোনেই থাকে, প্রতিটি অ্যাকাউন্টের আলাদা।", "तुमचा डेटा याच फोनवर राहतो, प्रत्येक खात्याचा वेगळा.", "ನಿಮ್ಮ ಡೇಟಾ ಇದೇ ಫೋನ್‌ನಲ್ಲಿ ಇರುತ್ತದೆ, ಪ್ರತಿ ಖಾತೆಗೂ ಬೇರೆ."),
  haveAccount: r("पहले से खाता है", "আগে থেকেই অ্যাকাউন্ট আছে", "आधीच खाते आहे", "ಈಗಾಗಲೇ ಖಾತೆ ಇದೆ"),
  saved: r("दर्ज", "লেখা হলো", "नोंदवले", "ದಾಖಲಾಯಿತು"),
  week: r("पिछले 7 दिन", "গত ৭ দিন", "गेले 7 दिवस", "ಕಳೆದ 7 ದಿನ"),
  language: r("भाषा", "ভাষা", "भाषा", "ಭಾಷೆ"),
  tooMany: r("बहुत गलत कोशिशें। {n} सेकंड रुकिए।", "অনেকবার ভুল। {n} সেকেন্ড অপেক্ষা করুন।", "खूप चुकीचे प्रयत्न. {n} सेकंद थांबा.", "ತುಂಬಾ ತಪ್ಪು ಪ್ರಯತ್ನಗಳು. {n} ಸೆಕೆಂಡ್ ಕಾಯಿರಿ."),
  triesLeft: r("{n} कोशिशें बाकी", "আর {n}টি চেষ্টা বাকি", "{n} प्रयत्न बाकी", "ಇನ್ನೂ {n} ಪ್ರಯತ್ನ ಬಾಕಿ"),
  nameTaken: r("यह नाम इस फ़ोन पर पहले से है", "এই নামে এই ফোনে আগেই অ্যাকাউন্ট আছে", "हे नाव या फोनवर आधीच आहे", "ಈ ಹೆಸರು ಈ ಫೋನ್‌ನಲ್ಲಿ ಈಗಾಗಲೇ ಇದೆ"),
  nameShort: r("पूरा नाम लिखिए", "পুরো নাম লিখুন", "पूर्ण नाव लिहा", "ಪೂರ್ಣ ಹೆಸರು ಬರೆಯಿರಿ"),
  tradeQ: r("आप क्या काम करते हैं?", "আপনি কী কাজ করেন?", "तुम्ही कोणते काम करता?", "ನೀವು ಯಾವ ಕೆಲಸ ಮಾಡುತ್ತೀರಿ?"),
  back: r("पीछे", "পিছনে", "मागे", "ಹಿಂದೆ"),
  welcomeNew: r("अपना खाता बनाइए, डेटा सिर्फ़ आपका", "নিজের অ্যাকাউন্ট খুলুন, ডেটা শুধু আপনার", "स्वतःचे खाते उघडा, डेटा फक्त तुमचा", "ನಿಮ್ಮ ಖಾತೆ ತೆರೆಯಿರಿ, ಡೇಟಾ ನಿಮ್ಮದೇ"),
} as const;
export type UIKey = keyof typeof UI;

export const MONTHS: Record<Locale, string[]> = {
  hi: ["जनवरी", "फरवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"],
  bn: ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"],
  mr: ["जानेवारी", "फेब्रुवारी", "मार्च", "एप्रिल", "मे", "जून", "जुलै", "ऑगस्ट", "सप्टेंबर", "ऑक्टोबर", "नोव्हेंबर", "डिसेंबर"],
  kn: ["ಜನವರಿ", "ಫೆಬ್ರವರಿ", "ಮಾರ್ಚ್", "ಏಪ್ರಿಲ್", "ಮೇ", "ಜೂನ್", "ಜುಲೈ", "ಆಗಸ್ಟ್", "ಸೆಪ್ಟೆಂಬರ್", "ಅಕ್ಟೋಬರ್", "ನವೆಂಬರ್", "ಡಿಸೆಂಬರ್"],
};
/** Monday first. */
export const WEEKDAYS: Record<Locale, string[]> = {
  hi: ["सो", "मं", "बु", "गु", "शु", "श", "र"],
  bn: ["সো", "মং", "বু", "বৃ", "শু", "শ", "র"],
  mr: ["सो", "मं", "बु", "गु", "शु", "श", "र"],
  kn: ["ಸೋ", "ಮಂ", "ಬು", "ಗು", "ಶು", "ಶ", "ಭಾ"],
};

/** Translate a UI key for a locale (pure, usable outside React). */
export function tr(key: UIKey, locale: Locale, vars?: Record<string, string | number>): string {
  let s: string = UI[key][locale] ?? UI[key].hi;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
  return s;
}
/** React helper: `const t = useT(); t("tileHisaab")`. */
export function useT() {
  const [locale] = useLocale();
  return (key: UIKey, vars?: Record<string, string | number>) => tr(key, locale, vars);
}
