// Copy for the /welcome website. English is the default; visitors can switch to Hindi, Bengali, Marathi or Kannada.
// Kept apart from the app's language so a Hindi-speaking reader of the site is not forced into an English-first page.
import { useSyncExternalStore } from "react";
import type { Locale } from "./i18n";

export type SiteLang = "en" | Locale;
export const SITE_LANGS: { code: SiteLang; native: string }[] = [
  { code: "en", native: "English" },
  { code: "hi", native: "हिन्दी" },
  { code: "bn", native: "বাংলা" },
  { code: "mr", native: "मराठी" },
  { code: "kn", native: "ಕನ್ನಡ" },
];
const KEY = "kaambahi.site-lang.v1";
let current: SiteLang = "en";
let loaded = false;
const listeners = new Set<() => void>();
const valid = (v: unknown): v is SiteLang => SITE_LANGS.some((l) => l.code === v);

export function getSiteLang(): SiteLang {
  if (!loaded && typeof window !== "undefined") {
    loaded = true;
    try {
      const q = new URLSearchParams(window.location.search).get("lang");
      const v = valid(q) ? q : window.localStorage.getItem(KEY);
      if (valid(v)) current = v;
    } catch {
      /* stay English */
    }
    document.documentElement.lang = current;
  }
  return current;
}
export function setSiteLang(l: SiteLang): void {
  current = l;
  loaded = true;
  try {
    window.localStorage.setItem(KEY, l);
  } catch {
    /* ignore */
  }
  document.documentElement.lang = l;
  listeners.forEach((f) => f());
}
const subscribe = (f: () => void) => (listeners.add(f), () => void listeners.delete(f));
export function useSiteLang(): [SiteLang, (l: SiteLang) => void] {
  return [useSyncExternalStore(subscribe, getSiteLang, () => "en" as SiteLang), setSiteLang];
}

type Row = Record<SiteLang, string>;
const r = (en: string, hi: string, bn: string, mr: string, kn: string): Row => ({ en, hi, bn, mr, kn });

export const LAND = {
  navProblem: r("Problem", "समस्या", "সমস্যা", "समस्या", "ಸಮಸ್ಯೆ"),
  navHow: r("How it works", "कैसे चलता है", "কীভাবে কাজ করে", "कसे चालते", "ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ"),
  navFeatures: r("Features", "खूबियाँ", "বৈশিষ্ট্য", "वैशिष्ट्ये", "ವೈಶಿಷ್ಟ್ಯಗಳು"),
  navLanguages: r("Languages", "भाषाएँ", "ভাষা", "भाषा", "ಭಾಷೆಗಳು"),
  navGet: r("Get the app", "ऐप पाइए", "অ্যাপ নিন", "अॅप मिळवा", "ಆ್ಯಪ್ ಪಡೆಯಿರಿ"),
  openApp: r("Open the app", "ऐप खोलिए", "অ্যাপ খুলুন", "अॅप उघडा", "ಆ್ಯಪ್ ತೆರೆಯಿರಿ"),
  tryDemo: r("Try it with demo data", "डेमो डेटा के साथ आज़माइए", "ডেমো ডেটা দিয়ে দেখুন", "डेमो डेटासह पहा", "ಡೆಮೊ ಡೇಟಾದೊಂದಿಗೆ ನೋಡಿ"),
  heroTitle: r("आपकी आवाज़ ही आपकी पर्ची।", "आपकी आवाज़ ही आपकी पर्ची।", "আপনার কণ্ঠই আপনার রসিদ।", "तुमचा आवाजच तुमची पावती.", "ನಿಮ್ಮ ಧ್ವನಿಯೇ ನಿಮ್ಮ ರಸೀದಿ."),
  heroSub: r("Your voice is your payslip.", "Your voice is your payslip.", "Your voice is your payslip.", "Your voice is your payslip.", "Your voice is your payslip."),
  heroP: r(
    "A daily-wage worker speaks one sentence each evening. KaamBahi reads it back, signs and timestamps it, and builds a QR-verifiable Work Record that a union or employer can check. No forms. No typing. No literacy needed.",
    "रोज़ शाम एक वाक्य बोलिए। कामबही उसे सुनाकर पक्का करता है, हस्ताक्षर और समय की मुहर लगाता है, और QR से जाँचा जा सकने वाला काम का रिकॉर्ड बनाता है, जिसे यूनियन या मालिक जाँच सकते हैं। न फ़ॉर्म, न टाइपिंग, न पढ़ना-लिखना ज़रूरी।",
    "প্রতি সন্ধ্যায় একটি বাক্য বলুন। কামবহী তা শুনিয়ে নিশ্চিত করে, সই ও সময়ের সিল দেয়, আর QR দিয়ে যাচাই করা যায় এমন কাজের রেকর্ড বানায়, যা ইউনিয়ন বা মালিক যাচাই করতে পারেন। কোনো ফর্ম নেই, টাইপিং নেই, লেখাপড়া জানা লাগে না।",
    "रोज संध्याकाळी एक वाक्य बोला. कामबही ते ऐकवून पक्के करते, सही आणि वेळेचा शिक्का लावते, आणि QR ने तपासता येणारा कामाचा रेकॉर्ड बनवते, जो युनियन किंवा मालक तपासू शकतात. फॉर्म नाही, टायपिंग नाही, लिहिता-वाचता येणे गरजेचे नाही.",
    "ಪ್ರತಿ ಸಂಜೆ ಒಂದು ವಾಕ್ಯ ಹೇಳಿ. ಕಾಮಬಹಿ ಅದನ್ನು ಕೇಳಿಸಿ ಖಚಿತಪಡಿಸುತ್ತದೆ, ಸಹಿ ಮತ್ತು ಸಮಯದ ಮುದ್ರೆ ಹಾಕುತ್ತದೆ, ಮತ್ತು QR ಮೂಲಕ ಪರಿಶೀಲಿಸಬಹುದಾದ ಕೆಲಸದ ದಾಖಲೆ ತಯಾರಿಸುತ್ತದೆ; ಯೂನಿಯನ್ ಅಥವಾ ಮಾಲೀಕರು ಅದನ್ನು ಪರಿಶೀಲಿಸಬಹುದು. ಫಾರ್ಮ್ ಇಲ್ಲ, ಟೈಪಿಂಗ್ ಇಲ್ಲ, ಓದು-ಬರಹ ಬೇಕಿಲ್ಲ.",
  ),
  problemT: r(
    "Workers are paid in cash on a promise. Nothing proves the days.",
    "मज़दूरों को नकद और ज़बानी वादे पर पैसे मिलते हैं। दिनों का कोई सबूत नहीं।",
    "শ্রমিকরা নগদে, মুখের কথায় মজুরি পান। দিনগুলোর কোনো প্রমাণ থাকে না।",
    "कामगारांना रोखीने आणि तोंडी शब्दावर मजुरी मिळते. दिवसांचा कोणताही पुरावा नसतो.",
    "ಕಾರ್ಮಿಕರಿಗೆ ನಗದು ಮತ್ತು ಮಾತಿನ ಮೇಲೆ ಕೂಲಿ ಸಿಗುತ್ತದೆ. ದಿನಗಳಿಗೆ ಯಾವುದೇ ಪುರಾವೆ ಇರುವುದಿಲ್ಲ.",
  ),
  howT: r("Three steps. About ten seconds a day.", "तीन कदम। रोज़ करीब दस सेकंड।", "তিনটি ধাপ। দিনে প্রায় দশ সেকেন্ড।", "तीन पायऱ्या. रोज सुमारे दहा सेकंद.", "ಮೂರು ಹಂತ. ದಿನಕ್ಕೆ ಸುಮಾರು ಹತ್ತು ಸೆಕೆಂಡ್."),
  s1T: r("Speak", "बोलिए", "বলুন", "बोला", "ಮಾತನಾಡಿ"),
  s2T: r("Confirm", "सुनिए", "শুনুন", "ऐका", "ಕೇಳಿ"),
  s3T: r("Prove", "सबूत", "প্রমাণ", "पुरावा", "ಪುರಾವೆ"),
  s1: r(
    "Hold the orb and say your day: site, hours, rate, advance, who else was there.",
    "ऑर्ब को दबाकर अपना दिन बोलिए: साइट, घंटे, रेट, एडवांस, और कौन साथ था।",
    "অর্ব চেপে ধরে আপনার দিনের কথা বলুন: সাইট, ঘণ্টা, রেট, অগ্রিম, আর কে সঙ্গে ছিল।",
    "ऑर्ब दाबून आपला दिवस सांगा: साइट, तास, दर, ॲडव्हान्स आणि सोबत कोण होते.",
    "ಆರ್ಬ್ ಒತ್ತಿ ಹಿಡಿದು ನಿಮ್ಮ ದಿನದ ಬಗ್ಗೆ ಹೇಳಿ: ಸೈಟ್, ಗಂಟೆ, ದರ, ಮುಂಗಡ, ಜೊತೆಗೆ ಯಾರಿದ್ದರು.",
  ),
  s2: r(
    "KaamBahi reads it back in short clips. Correct it by voice, then say “yes”. It is signed and timestamped.",
    "कामबही छोटे टुकड़ों में सुनाता है। आवाज़ से सुधारिए, फिर “हाँ” बोलिए। यह हस्ताक्षर और समय की मुहर के साथ दर्ज होता है।",
    "কামবহী ছোট ছোট অংশে শুনিয়ে দেয়। কথায় ঠিক করুন, তারপর “হ্যাঁ” বলুন। সই ও সময়ের সিলসহ লেখা হয়।",
    "कामबही लहान तुकड्यांत ऐकवते. आवाजाने दुरुस्त करा, मग “होय” म्हणा. सही आणि वेळेच्या शिक्क्यासह नोंद होते.",
    "ಕಾಮಬಹಿ ಚಿಕ್ಕ ಭಾಗಗಳಲ್ಲಿ ಕೇಳಿಸುತ್ತದೆ. ಧ್ವನಿಯಿಂದ ಸರಿಪಡಿಸಿ, ನಂತರ “ಹೌದು” ಎನ್ನಿ. ಸಹಿ ಮತ್ತು ಸಮಯದ ಮುದ್ರೆಯೊಂದಿಗೆ ದಾಖಲಾಗುತ್ತದೆ.",
  ),
  s3: r(
    "After enough days, share a Work Record with a QR. A union signer reviews it and signs it.",
    "काफ़ी दिन होने पर QR वाला काम का रिकॉर्ड साझा कीजिए। यूनियन साथी उसे जाँचकर हस्ताक्षर करता है।",
    "যথেষ্ট দিন হলে QR-যুক্ত কাজের রেকর্ড শেয়ার করুন। ইউনিয়নের সাথী যাচাই করে সই করেন।",
    "पुरेसे दिवस झाल्यावर QR असलेला कामाचा रेकॉर्ड शेअर करा. युनियन साथी तो तपासून सही करतो.",
    "ಸಾಕಷ್ಟು ದಿನಗಳಾದ ಮೇಲೆ QR ಇರುವ ಕೆಲಸದ ದಾಖಲೆಯನ್ನು ಹಂಚಿಕೊಳ್ಳಿ. ಯೂನಿಯನ್ ಸಾಥಿ ಪರಿಶೀಲಿಸಿ ಸಹಿ ಮಾಡುತ್ತಾರೆ.",
  ),
  langT: r("Speak in your own language.", "अपनी भाषा में बोलिए।", "নিজের ভাষায় বলুন।", "आपल्या भाषेत बोला.", "ನಿಮ್ಮ ಭಾಷೆಯಲ್ಲೇ ಮಾತನಾಡಿ."),
  langP: r(
    "The app, the microphone and the read-back work in Hindi, Bengali, Marathi and Kannada. Spoken replies need a voice for that language in your browser, or the optional Sarvam key. Otherwise the reply shows on screen.",
    "ऐप, माइक और सुनाना हिन्दी, बांग्ला, मराठी और कन्नड़ में चलते हैं। बोलकर जवाब के लिए ब्राउज़र में उस भाषा की आवाज़ चाहिए, या वैकल्पिक Sarvam कुंजी। नहीं तो जवाब स्क्रीन पर दिखता है।",
    "অ্যাপ, মাইক ও পড়ে শোনানো হিন্দি, বাংলা, মারাঠি ও কন্নড়ে কাজ করে। কথায় উত্তর শুনতে ব্রাউজারে সেই ভাষার ভয়েস লাগে, বা ঐচ্ছিক Sarvam কী। না থাকলে উত্তর পর্দায় দেখা যায়।",
    "अॅप, माइक आणि वाचून दाखवणे हिंदी, बंगाली, मराठी आणि कन्नडमध्ये चालते. बोलून उत्तरासाठी ब्राउझरमध्ये त्या भाषेचा आवाज हवा, किंवा पर्यायी Sarvam की. नाहीतर उत्तर स्क्रीनवर दिसते.",
    "ಆ್ಯಪ್, ಮೈಕ್ ಮತ್ತು ಓದಿ ಹೇಳುವುದು ಹಿಂದಿ, ಬಂಗಾಳಿ, ಮರಾಠಿ ಮತ್ತು ಕನ್ನಡದಲ್ಲಿ ಕೆಲಸ ಮಾಡುತ್ತವೆ. ಮಾತಿನ ಉತ್ತರಕ್ಕೆ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಆ ಭಾಷೆಯ ಧ್ವನಿ ಬೇಕು, ಅಥವಾ ಐಚ್ಛಿಕ Sarvam ಕೀ. ಇಲ್ಲದಿದ್ದರೆ ಉತ್ತರ ಪರದೆಯಲ್ಲಿ ಕಾಣುತ್ತದೆ.",
  ),
  youSay: r("You say", "आप बोलते हैं", "আপনি বলেন", "तुम्ही बोलता", "ನೀವು ಹೇಳುತ್ತೀರಿ"),
  appHears: r("KaamBahi understands", "कामबही समझता है", "কামবহী বোঝে", "कामबही समजते", "ಕಾಮಬಹಿ ಅರ್ಥಮಾಡಿಕೊಳ್ಳುತ್ತದೆ"),
  appReads: r("KaamBahi reads back", "कामबही सुनाता है", "কামবহী শোনায়", "कामबही वाचून दाखवते", "ಕಾಮಬಹಿ ಓದಿ ಹೇಳುತ್ತದೆ"),
  getT: r("Open it on your phone. No app store needed.", "अपने फ़ोन पर खोलिए। ऐप स्टोर की ज़रूरत नहीं।", "আপনার ফোনে খুলুন। অ্যাপ স্টোর লাগবে না।", "तुमच्या फोनवर उघडा. अॅप स्टोरची गरज नाही.", "ನಿಮ್ಮ ಫೋನ್‌ನಲ್ಲಿ ತೆರೆಯಿರಿ. ಆ್ಯಪ್ ಸ್ಟೋರ್ ಬೇಕಿಲ್ಲ."),
  scan: r("Scan to open", "स्कैन करके खोलिए", "স্ক্যান করে খুলুন", "स्कॅन करून उघडा", "ಸ್ಕ್ಯಾನ್ ಮಾಡಿ ತೆರೆಯಿರಿ"),
  accountsT: r("Your own account. Your data stays on your phone.", "आपका अपना खाता। डेटा आपके फ़ोन पर ही रहता है।", "আপনার নিজের অ্যাকাউন্ট। ডেটা আপনার ফোনেই থাকে।", "तुमचे स्वतःचे खाते. डेटा तुमच्या फोनवरच राहतो.", "ನಿಮ್ಮದೇ ಖಾತೆ. ಡೇಟಾ ನಿಮ್ಮ ಫೋನ್‌ನಲ್ಲೇ ಇರುತ್ತದೆ."),
  accountsP: r(
    "Sign up with a name and a four-digit PIN. Several people can share one phone, each with a separate account and their own entries. Five wrong PINs lock the login for 30 seconds.",
    "नाम और चार अंक के पिन से साइन अप कीजिए। एक फ़ोन पर कई लोग अपने-अपने अलग खाते और अलग हिसाब रख सकते हैं। पाँच गलत पिन पर 30 सेकंड के लिए लॉग इन रुक जाता है।",
    "নাম ও চার সংখ্যার পিন দিয়ে সাইন আপ করুন। এক ফোনে কয়েকজন আলাদা অ্যাকাউন্ট ও আলাদা হিসাব রাখতে পারেন। পাঁচবার ভুল পিন দিলে ৩০ সেকেন্ড লগ ইন বন্ধ থাকে।",
    "नाव आणि चार अंकी पिनने साइन अप करा. एका फोनवर अनेक जण स्वतंत्र खाती आणि स्वतंत्र हिशेब ठेवू शकतात. पाच चुकीचे पिन झाल्यास ३० सेकंद लॉग इन थांबते.",
    "ಹೆಸರು ಮತ್ತು ನಾಲ್ಕು ಅಂಕಿಯ ಪಿನ್‌ನೊಂದಿಗೆ ಸೈನ್ ಅಪ್ ಮಾಡಿ. ಒಂದು ಫೋನ್‌ನಲ್ಲಿ ಹಲವರು ಬೇರೆ ಬೇರೆ ಖಾತೆ ಮತ್ತು ಲೆಕ್ಕ ಇಟ್ಟುಕೊಳ್ಳಬಹುದು. ಐದು ತಪ್ಪು ಪಿನ್‌ಗೆ 30 ಸೆಕೆಂಡ್ ಲಾಗಿನ್ ನಿಲ್ಲುತ್ತದೆ.",
  ),
} as const;
export type LandKey = keyof typeof LAND;
export const landText = (k: LandKey, l: SiteLang) => LAND[k][l] ?? LAND[k].en;

/** Showcase sentences. The extraction shown for each (8.5 hours, ₹550, ₹250) is asserted in tests/native-lang.test.ts. */
export const SAMPLES: Record<Locale, { say: string; read: string; chips: string[] }> = {
  hi: { say: "आज Rathore ji की site पर साढ़े आठ घंटे, साढ़े पाँच सौ तय, ढाई सौ advance।", read: "8.5 घंटे। 550 तय। 250 एडवांस। सही है?", chips: ["8.5 घंटे", "₹550", "₹250 एडवांस"] },
  bn: { say: "আজ রাঠোর সাইটে সাড়ে আট ঘণ্টা, সাড়ে পাঁচশো রেট, আড়াইশো অগ্রিম।", read: "8.5 ঘণ্টা। 550 ঠিক হয়েছে। 250 অগ্রিম। ঠিক আছে?", chips: ["8.5 ঘণ্টা", "₹550", "₹250 অগ্রিম"] },
  mr: { say: "आज राठोड साइटवर साडे आठ तास, साडेपाचशे दर, अडीचशे ॲडव्हान्स.", read: "8.5 तास. 550 ठरले. 250 ॲडव्हान्स. बरोबर आहे का?", chips: ["8.5 तास", "₹550", "₹250 ॲडव्हान्स"] },
  kn: { say: "ಇಂದು ರಾಠೋಡ್ ಸೈಟ್ ಎಂಟೂವರೆ ಗಂಟೆ, ಐನೂರು ಐವತ್ತು ದರ, ಇನ್ನೂರು ಐವತ್ತು ಮುಂಗಡ.", read: "8.5 ಗಂಟೆ. 550 ನಿಗದಿ. 250 ಮುಂಗಡ. ಸರಿಯೇ?", chips: ["8.5 ಗಂಟೆ", "₹550", "₹250 ಮುಂಗಡ"] },
};
