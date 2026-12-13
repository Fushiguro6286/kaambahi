// Spoken prompts and read-back words in Bengali, Marathi and Kannada.
// Keys missing here fall back to Hindi, so a half-translated screen still works. Native-speaker review is wanted before real use.
import { formatINR as n } from "./numbers";
import type { Locale } from "./i18n";

type Entry = string | ((...a: any[]) => string);
type Table = Record<string, Entry>;

export const TR_P: Record<Exclude<Locale, "hi">, Table> = {
  bn: {
    askName: "আপনার নাম বলুন।",
    askTrade: "আপনি কী কাজ করেন?",
    askPin: "চার সংখ্যার পিন চাপুন।",
    welcome: (name: string) => `স্বাগতম, ${name}। মাইক চেপে ধরে বলুন।`,
    speakNow: "মাইক চেপে ধরে বলুন — আজ কী কাজ করলেন?",
    filler: "আচ্ছা…",
    notClear: "আওয়াজ পরিষ্কার আসেনি। ফোন মুখের কাছে ধরে বলুন।",
    micDenied: "মাইকের অনুমতি পাওয়া যায়নি। বোতাম দিয়ে ভরুন।",
    noSpeechApi: "এই ব্রাউজারে ভয়েস চলবে না — Chrome খুলুন।",
    askRate: "কত টাকা ঠিক হয়েছিল?",
    askHours: "কত ঘণ্টা কাজ করলেন?",
    sanity: (heard: number, s: number) => `${n(heard)} বলেছেন নাকি ${n(s)}?`,
    futureDate: "এই তারিখ ভবিষ্যতের। নিশ্চিত?",
    isItRight: "ঠিক আছে?",
    askAgain: "হ্যাঁ বা না বলুন।",
    whatIsWrong: "কী ভুল?",
    whichSlot: "অগ্রিম নাকি রেট?",
    notUnderstood: "বুঝতে পারিনি। বোতাম দিয়ে ঠিক করুন।",
    saved: "লেখা হয়েছে।",
    savedIncomplete: "অসম্পূর্ণ লেখা হয়েছে। পরে পূরণ করবেন।",
    savedUnparsed: "আপনার ভয়েস রাখা হয়েছে। পরে ভরে নেবেন।",
    discarded: "ঠিক আছে, বাদ দিলাম।",
    saveFailed: "ফোনে জায়গা নেই। লেখা হয়নি।",
    undone: "আগের এন্ট্রি সরানো হয়েছে। রেকর্ডে চিহ্ন থাকবে।",
    nothingToUndo: "সরানোর মতো কিছু নেই।",
    noEntriesWeek: "এই সপ্তাহে কোনো কাজ লেখা নেই।",
    help: "বলুন: আজ কার সাইটে, কত ঘণ্টা, কত রেট। বা জিজ্ঞেস করুন: কত বাকি?",
    notYet: "এটা এখনও তৈরি নয়।",
    proofReady: (d: number) => `আপনার ${d} দিন গণনা হয়েছে। কাজের রেকর্ড খুলছি।`,
    proofNotReady: (d: number, need: number) => `আপনার ${d} দিন গণনা হয়েছে। আরও ${need} দিন লাগবে।`,
    balance: (who: string | null, a: number) => (who ? `${who}-এর কাছে ${n(a)} বাকি আছে।` : `মোট ${n(a)} বাকি আছে।`),
    days: (d: number) => `এই মাসে ${d} দিনের কাজ লেখা আছে।`,
    demoLoaded: "ডেমো ডেটা লোড হয়েছে।",
    consent1: "শুরুর আগে, আপনার ডেটা সম্পর্কে।",
    consent2: "আপনার হিসাব আর আপনার কণ্ঠ এই ফোনেই থাকে।",
    consent3: "সময়ের সিলমোহরের জন্য প্রতিটি এন্ট্রির শুধু একটি কোড সার্ভারে যায়, নাম বা টাকা নয়।",
    consent4: "বলা কথা লিখতে Chrome আপনার কণ্ঠ Google-কে পাঠায়।",
    consent5: "অ্যাপে কী (key) সেট করা থাকলে কণ্ঠ Sarvam-এ আর লেখা OpenAI বা ElevenLabs-এ যায়।",
    consent6: "সব মুছুন চাপলে সব সঙ্গে সঙ্গে লুকিয়ে যায়। তিরিশ দিন ইউনিয়নের কোড দিয়ে ফেরত আনা যায়, তারপর চিরতরে মুছে যায়।",
    consent7: "ঠিক থাকলে সবুজ বোতাম চাপুন।",
  },
  mr: {
    askName: "तुमचे नाव सांगा.",
    askTrade: "तुम्ही कोणते काम करता?",
    askPin: "चार अंकी पिन दाबा.",
    welcome: (name: string) => `स्वागत आहे, ${name}. माइक दाबून धरा आणि बोला.`,
    speakNow: "माइक दाबून धरा आणि बोला — आज कोणते काम केले?",
    filler: "बरं…",
    notClear: "आवाज स्पष्ट आला नाही. फोन तोंडाजवळ धरून बोला.",
    micDenied: "माइकची परवानगी मिळाली नाही. बटणांनी भरा.",
    noSpeechApi: "या ब्राउझरमध्ये आवाज चालणार नाही — Chrome उघडा.",
    askRate: "किती रुपये ठरले होते?",
    askHours: "किती तास काम केले?",
    sanity: (heard: number, s: number) => `${n(heard)} म्हणालात की ${n(s)}?`,
    futureDate: "ही तारीख भविष्यातील आहे. नक्की?",
    isItRight: "बरोबर आहे का?",
    askAgain: "होय किंवा नाही म्हणा.",
    whatIsWrong: "काय चुकले?",
    whichSlot: "ॲडव्हान्स की दर?",
    notUnderstood: "समजले नाही. बटणांनी दुरुस्त करा.",
    saved: "नोंदवले गेले.",
    savedIncomplete: "अपूर्ण नोंदवले. नंतर पूर्ण करा.",
    savedUnparsed: "तुमचा आवाज जपून ठेवला आहे. नंतर भरा.",
    discarded: "ठीक आहे, सोडून दिले.",
    saveFailed: "फोनमध्ये जागा नाही. नोंदवले गेले नाही.",
    undone: "मागील नोंद काढली. रेकॉर्डमध्ये खूण राहील.",
    nothingToUndo: "काढण्यासारखे काही नाही.",
    noEntriesWeek: "या आठवड्यात कोणतेही काम नोंदवलेले नाही.",
    help: "बोला: आज कोणाच्या साइटवर, किती तास, कोणता दर. किंवा विचारा: किती बाकी?",
    notYet: "हे अजून तयार नाही.",
    proofReady: (d: number) => `तुमचे ${d} दिवस गणले गेले. कामाचा रेकॉर्ड उघडत आहे.`,
    proofNotReady: (d: number, need: number) => `तुमचे ${d} दिवस गणले गेले. आणखी ${need} दिवस हवेत.`,
    balance: (who: string | null, a: number) => (who ? `${who} यांच्याकडून ${n(a)} बाकी आहे.` : `एकूण ${n(a)} बाकी आहे.`),
    days: (d: number) => `या महिन्यात ${d} दिवसांचे काम नोंदवले आहे.`,
    demoLoaded: "डेमो डेटा लोड झाला.",
    consent1: "सुरू करण्यापूर्वी, तुमच्या डेटाबद्दल.",
    consent2: "तुमचा हिशेब आणि तुमचा आवाज याच फोनवर राहतात.",
    consent3: "वेळेच्या शिक्क्यासाठी प्रत्येक नोंदीचा फक्त एक कोड सर्व्हरवर जातो, नाव किंवा पैसे नाही.",
    consent4: "बोललेले लिहिण्यासाठी Chrome तुमचा आवाज Google ला पाठवते.",
    consent5: "अॅपमध्ये की (key) लावलेल्या असल्यास आवाज Sarvam ला आणि मजकूर OpenAI किंवा ElevenLabs ला जातो.",
    consent6: "सर्व पुसा दाबल्यावर सर्व लगेच लपते. तीस दिवस युनियनच्या कोडने परत आणता येते, नंतर कायमचे पुसले जाते.",
    consent7: "ठीक असेल तर हिरवे बटण दाबा.",
  },
  kn: {
    askName: "ನಿಮ್ಮ ಹೆಸರು ಹೇಳಿ.",
    askTrade: "ನೀವು ಯಾವ ಕೆಲಸ ಮಾಡುತ್ತೀರಿ?",
    askPin: "ನಾಲ್ಕು ಅಂಕಿಯ ಪಿನ್ ಒತ್ತಿ.",
    welcome: (name: string) => `ಸ್ವಾಗತ, ${name}. ಮೈಕ್ ಒತ್ತಿ ಹಿಡಿದು ಮಾತನಾಡಿ.`,
    speakNow: "ಮೈಕ್ ಒತ್ತಿ ಹಿಡಿದು ಮಾತನಾಡಿ — ಇಂದು ಯಾವ ಕೆಲಸ ಮಾಡಿದಿರಿ?",
    filler: "ಸರಿ…",
    notClear: "ಧ್ವನಿ ಸ್ಪಷ್ಟವಾಗಿ ಬಂದಿಲ್ಲ. ಫೋನನ್ನು ಬಾಯಿಯ ಹತ್ತಿರ ಹಿಡಿದು ಮಾತನಾಡಿ.",
    micDenied: "ಮೈಕ್ ಅನುಮತಿ ಸಿಕ್ಕಿಲ್ಲ. ಬಟನ್‌ಗಳಿಂದ ತುಂಬಿ.",
    noSpeechApi: "ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಧ್ವನಿ ಕೆಲಸ ಮಾಡುವುದಿಲ್ಲ — Chrome ತೆರೆಯಿರಿ.",
    askRate: "ಎಷ್ಟು ರೂಪಾಯಿ ನಿಗದಿಯಾಗಿತ್ತು?",
    askHours: "ಎಷ್ಟು ಗಂಟೆ ಕೆಲಸ ಮಾಡಿದಿರಿ?",
    sanity: (heard: number, s: number) => `${n(heard)} ಎಂದಿರಾ ಅಥವಾ ${n(s)}?`,
    futureDate: "ಈ ದಿನಾಂಕ ಭವಿಷ್ಯದ್ದು. ಖಚಿತವೇ?",
    isItRight: "ಸರಿಯೇ?",
    askAgain: "ಹೌದು ಅಥವಾ ಇಲ್ಲ ಎನ್ನಿ.",
    whatIsWrong: "ಏನು ತಪ್ಪು?",
    whichSlot: "ಮುಂಗಡ ಅಥವಾ ದರ?",
    notUnderstood: "ಅರ್ಥವಾಗಲಿಲ್ಲ. ಬಟನ್‌ಗಳಿಂದ ಸರಿಪಡಿಸಿ.",
    saved: "ದಾಖಲಾಯಿತು.",
    savedIncomplete: "ಅಪೂರ್ಣವಾಗಿ ದಾಖಲಾಯಿತು. ನಂತರ ಪೂರ್ಣಗೊಳಿಸಿ.",
    savedUnparsed: "ನಿಮ್ಮ ಧ್ವನಿಯನ್ನು ಉಳಿಸಲಾಗಿದೆ. ನಂತರ ತುಂಬಿ.",
    discarded: "ಸರಿ, ಬಿಟ್ಟುಬಿಟ್ಟೆ.",
    saveFailed: "ಫೋನ್‌ನಲ್ಲಿ ಜಾಗವಿಲ್ಲ. ದಾಖಲಾಗಿಲ್ಲ.",
    undone: "ಹಿಂದಿನ ನಮೂದನ್ನು ತೆಗೆದಿದೆ. ದಾಖಲೆಯಲ್ಲಿ ಗುರುತು ಇರುತ್ತದೆ.",
    nothingToUndo: "ತೆಗೆಯಲು ಏನೂ ಇಲ್ಲ.",
    noEntriesWeek: "ಈ ವಾರ ಯಾವುದೇ ಕೆಲಸ ದಾಖಲಾಗಿಲ್ಲ.",
    help: "ಹೇಳಿ: ಇಂದು ಯಾರ ಸೈಟ್, ಎಷ್ಟು ಗಂಟೆ, ಯಾವ ದರ. ಅಥವಾ ಕೇಳಿ: ಎಷ್ಟು ಬಾಕಿ?",
    notYet: "ಇದು ಇನ್ನೂ ಸಿದ್ಧವಾಗಿಲ್ಲ.",
    proofReady: (d: number) => `ನಿಮ್ಮ ${d} ದಿನ ಲೆಕ್ಕಕ್ಕೆ ಬಂದಿವೆ. ಕೆಲಸದ ದಾಖಲೆ ತೆರೆಯುತ್ತಿದೆ.`,
    proofNotReady: (d: number, need: number) => `ನಿಮ್ಮ ${d} ದಿನ ಲೆಕ್ಕಕ್ಕೆ ಬಂದಿವೆ. ಇನ್ನೂ ${need} ದಿನ ಬೇಕು.`,
    balance: (who: string | null, a: number) => (who ? `${who} ಅವರಿಂದ ${n(a)} ಬಾಕಿ ಇದೆ.` : `ಒಟ್ಟು ${n(a)} ಬಾಕಿ ಇದೆ.`),
    days: (d: number) => `ಈ ತಿಂಗಳು ${d} ದಿನದ ಕೆಲಸ ದಾಖಲಾಗಿದೆ.`,
    demoLoaded: "ಡೆಮೊ ಡೇಟಾ ಲೋಡ್ ಆಯಿತು.",
    consent1: "ಪ್ರಾರಂಭಿಸುವ ಮೊದಲು, ನಿಮ್ಮ ಡೇಟಾ ಬಗ್ಗೆ.",
    consent2: "ನಿಮ್ಮ ಲೆಕ್ಕ ಮತ್ತು ನಿಮ್ಮ ಧ್ವನಿ ಇದೇ ಫೋನ್‌ನಲ್ಲಿ ಇರುತ್ತವೆ.",
    consent3: "ಸಮಯದ ಮುದ್ರೆಗಾಗಿ ಪ್ರತಿ ನಮೂದಿನ ಒಂದು ಕೋಡ್ ಮಾತ್ರ ಸರ್ವರ್‌ಗೆ ಹೋಗುತ್ತದೆ, ಹೆಸರು ಅಥವಾ ಹಣ ಅಲ್ಲ.",
    consent4: "ಮಾತನ್ನು ಬರೆಯಲು Chrome ನಿಮ್ಮ ಧ್ವನಿಯನ್ನು Google ಗೆ ಕಳುಹಿಸುತ್ತದೆ.",
    consent5: "ಆ್ಯಪ್‌ನಲ್ಲಿ ಕೀ ಇದ್ದರೆ ಧ್ವನಿ Sarvam ಗೆ ಮತ್ತು ಪಠ್ಯ OpenAI ಅಥವಾ ElevenLabs ಗೆ ಹೋಗುತ್ತದೆ.",
    consent6: "ಎಲ್ಲಾ ಅಳಿಸಿ ಒತ್ತಿದರೆ ಎಲ್ಲವೂ ತಕ್ಷಣ ಅಡಗುತ್ತದೆ. ಮೂವತ್ತು ದಿನ ಯೂನಿಯನ್ ಕೋಡ್‌ನಿಂದ ಮರಳಿ ತರಬಹುದು, ನಂತರ ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಲ್ಪಡುತ್ತದೆ.",
    consent7: "ಸರಿಯಿದ್ದರೆ ಹಸಿರು ಬಟನ್ ಒತ್ತಿ.",
  },
};

/** Read-back words per locale. The "hi" row reproduces the original Hindi lines exactly. */
export interface Vocab {
  today: string; yesterday: string; dayBefore: string;
  hours: (v: string) => string; halfDay: string; overtime: (v: string) => string;
  agreed: (v: string) => string; kharchi: (v: string) => string; advance: (v: string) => string; paid: (v: string) => string;
  withNames: (names: string) => string;
  week: (days: string, kharchi: string, owed: string) => string;
  stop: string; // sentence end for read-back joins
}
export const VOC: Record<Locale, Vocab> = {
  hi: {
    today: "आज", yesterday: "कल", dayBefore: "परसों",
    hours: (v) => `${v} घंटे`, halfDay: "आधा दिन", overtime: (v) => `${v} घंटे ओवरटाइम`,
    agreed: (v) => `${v} तय`, kharchi: (v) => `${v} खर्ची`, advance: (v) => `${v} एडवांस`, paid: (v) => `${v} मिले`,
    withNames: (x) => `${x} साथ`,
    week: (d, k, o) => `इस हफ्ते ${d} दिन, खर्ची ${k}, कुल बाकी ${o}।`, stop: "। ",
  },
  bn: {
    today: "আজ", yesterday: "গতকাল", dayBefore: "পরশু",
    hours: (v) => `${v} ঘণ্টা`, halfDay: "আধা দিন", overtime: (v) => `${v} ঘণ্টা ওভারটাইম`,
    agreed: (v) => `${v} ঠিক হয়েছে`, kharchi: (v) => `${v} খরচি`, advance: (v) => `${v} অগ্রিম`, paid: (v) => `${v} পেয়েছি`,
    withNames: (x) => `${x} সাথে`,
    week: (d, k, o) => `এই সপ্তাহে ${d} দিন, খরচি ${k}, মোট বাকি ${o}।`, stop: "। ",
  },
  mr: {
    today: "आज", yesterday: "काल", dayBefore: "परवा",
    hours: (v) => `${v} तास`, halfDay: "अर्धा दिवस", overtime: (v) => `${v} तास ओव्हरटाइम`,
    agreed: (v) => `${v} ठरले`, kharchi: (v) => `${v} खर्ची`, advance: (v) => `${v} ॲडव्हान्स`, paid: (v) => `${v} मिळाले`,
    withNames: (x) => `${x} सोबत`,
    week: (d, k, o) => `या आठवड्यात ${d} दिवस, खर्ची ${k}, एकूण बाकी ${o}.`, stop: ". ",
  },
  kn: {
    today: "ಇಂದು", yesterday: "ನಿನ್ನೆ", dayBefore: "ಮೊನ್ನೆ",
    hours: (v) => `${v} ಗಂಟೆ`, halfDay: "ಅರ್ಧ ದಿನ", overtime: (v) => `${v} ಗಂಟೆ ಓವರ್‌ಟೈಮ್`,
    agreed: (v) => `${v} ನಿಗದಿ`, kharchi: (v) => `${v} ಖರ್ಚಿ`, advance: (v) => `${v} ಮುಂಗಡ`, paid: (v) => `${v} ಸಿಕ್ಕಿದೆ`,
    withNames: (x) => `${x} ಜೊತೆ`,
    week: (d, k, o) => `ಈ ವಾರ ${d} ದಿನ, ಖರ್ಚಿ ${k}, ಒಟ್ಟು ಬಾಕಿ ${o}.`, stop: ". ",
  },
};

/** Wrap the Hindi base table so every access answers in the active locale (Hindi when a key is untranslated). */
export function localize<T extends Record<string, unknown>>(base: T, getLocale: () => Locale): T {
  return new Proxy(base, {
    get(target, key: string) {
      const b = target[key];
      const loc = getLocale();
      if (loc === "hi") return b;
      const t = TR_P[loc][key];
      if (t === undefined) return b;
      if (typeof b === "function" && typeof t === "function") {
        return (...a: unknown[]) => ({ ...(b as (...x: unknown[]) => object)(...a), hi: t(...a) });
      }
      if (b && typeof b === "object" && typeof t === "string") return { ...(b as object), hi: t };
      return b;
    },
  });
}
