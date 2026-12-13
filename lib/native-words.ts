// Bengali, Marathi and Kannada words mapped onto the same canonical tokens the Hindi extractor already understands
// ("ghante", "tay", "advance", "haan", "sau", digits...). Speech engines return native script, so this is the bridge.
// Coverage is the words a worker says when logging a day; unknown words pass through untouched (names, sites).

const DIGIT_SETS = ["০১২৩৪৫৬৭৮৯", "೦೧೨೩೪೫೬೭೮೯", "०१२३४५६७८९"]; // Bengali, Kannada, Devanagari/Marathi
export function nativeDigitsToAscii(s: string): string {
  let out = s;
  for (const set of DIGIT_SETS) out = out.replace(new RegExp(`[${set}]`, "g"), (d) => String(set.indexOf(d)));
  return out;
}

/** Single native token -> canonical token. */
export const NATIVE_WORDS: Record<string, string> = {};
const add = (canon: string, words: string) => words.split(/\s+/).filter(Boolean).forEach((w) => (NATIVE_WORDS[w] = canon));

// ---------- Marathi (Devanagari) ----------
add("aaj", "आज"); add("kal", "काल"); add("parso", "परवा");
add("ghante", "तास तासांचे तासाचे"); add("tay", "ठरले ठरलं ठरलेले ठरली"); add("rate", "दर");
add("mazdoori", "मजुरी रोजंदारी"); add("advance", "ॲडव्हान्स अॅडव्हान्स ऍडव्हान्स अडव्हान्स आगाऊ");
add("mila", "मिळाले मिळाली मिळालं मिळाला"); add("saath", "सोबत"); add("sahi", "बरोबर");
add("haan", "होय हो"); add("nahi", "नाही नको"); add("galat", "चूक चुकीचे चुकीचं");
add("hisaab", "हिशेब हिशोब"); add("saboot", "पुरावा"); add("kitna", "किती"); add("din", "दिवस"); add("milao", "जुळवा");
add("pushti", "पुष्टी"); add("madad", "मदत"); add("ruko", "थांबा"); add("cancel", "रद्द");
add("saade", "साडे"); add("sava", "सव्वा"); add("paune", "पावणे"); add("dedh", "दीड"); add("dhai", "अडीच"); add("aadha", "अर्धा अर्धे");
const MR_NUM: Record<string, string> = {
  दोन: "2", पाच: "5", सहा: "6", नऊ: "9", दहा: "10", अकरा: "11", बारा: "12", तेरा: "13", चौदा: "14", पंधरा: "15", सोळा: "16", सतरा: "17", अठरा: "18",
  एकोणीस: "19", पस्तीस: "35", चाळीस: "40", पंचेचाळीस: "45", पन्नास: "50", पंचावन्न: "55", पासष्ट: "65", ऐंशी: "80", नव्वद: "90", शंभर: "100",
};
Object.assign(NATIVE_WORDS, MR_NUM);

// ---------- Kannada ----------
add("aaj", "ಇಂದು"); add("kal", "ನಿನ್ನೆ"); add("parso", "ಮೊನ್ನೆ");
add("ghante", "ಗಂಟೆ ಗಂಟೆಗಳು ಗಂಟೆಯ ಗಂಟೆಗೆ"); add("rate", "ದರ"); add("mazdoori", "ಕೂಲಿ ದಿನಗೂಲಿ");
add("advance", "ಮುಂಗಡ ಅಡ್ವಾನ್ಸ್ ಅಡ್ವಾನ್ಸ"); add("mila", "ಸಿಕ್ಕಿತು ಸಿಕ್ಕಿದೆ ಸಿಕ್ಕಿದ್ದು ಬಂತು ಬಂದಿದೆ");
add("kharchi", "ಖರ್ಚಿ"); add("saath", "ಜೊತೆ ಜೊತೆಗೆ"); add("site", "ಸೈಟ್ ಸೈಟಲ್ಲಿ ಸೈಟ್‌ನಲ್ಲಿ");
add("tay", "ನಿಗದಿ ನಿಗದಿಯಾಗಿತ್ತು ನಿಗದಿಯಾಗಿದೆ"); add("rupaye", "ರೂಪಾಯಿ ರೂಪಾಯಿಗಳು ರೂ");
add("haan", "ಹೌದು ಹೌದ"); add("nahi", "ಇಲ್ಲ ಬೇಡ"); add("sahi", "ಸರಿ"); add("galat", "ತಪ್ಪು");
add("hisaab", "ಲೆಕ್ಕ"); add("saboot", "ಪುರಾವೆ"); add("record", "ದಾಖಲೆ"); add("baaki", "ಬಾಕಿ"); add("kitna", "ಎಷ್ಟು");
add("din", "ದಿನ ದಿನಗಳು"); add("milao", "ತಾಳೆ"); add("madad", "ಸಹಾಯ"); add("ruko", "ನಿಲ್ಲಿಸಿ"); add("cancel", "ರದ್ದು");
add("aadha", "ಅರ್ಧ"); add("dedh", "ಒಂದೂವರೆ"); add("dhai", "ಎರಡೂವರೆ");
add("sau", "ನೂರು"); add("hazaar", "ಸಾವಿರ"); add("lakh", "ಲಕ್ಷ");
const KN_NUM: Record<string, string> = {
  ಒಂದು: "1", ಎರಡು: "2", ಮೂರು: "3", ನಾಲ್ಕು: "4", ಐದು: "5", ಆರು: "6", ಏಳು: "7", ಎಂಟು: "8", ಒಂಬತ್ತು: "9", ಹತ್ತು: "10",
  ಹನ್ನೊಂದು: "11", ಹನ್ನೆರಡು: "12", ಹದಿಮೂರು: "13", ಹದಿನಾಲ್ಕು: "14", ಹದಿನೈದು: "15", ಹದಿನಾರು: "16", ಹದಿನೇಳು: "17", ಹದಿನೆಂಟು: "18", ಹತ್ತೊಂಬತ್ತು: "19",
  ಇಪ್ಪತ್ತು: "20", ಇಪ್ಪತ್ತೈದು: "25", ಮೂವತ್ತು: "30", ಮೂವತ್ತೈದು: "35", ನಲವತ್ತು: "40", ನಲವತ್ತೈದು: "45", ಐವತ್ತು: "50", ಐವತ್ತೈದು: "55",
  ಅರವತ್ತು: "60", ಅರವತ್ತೈದು: "65", ಎಪ್ಪತ್ತು: "70", ಎಪ್ಪತ್ತೈದು: "75", ಎಂಬತ್ತು: "80", ತೊಂಬತ್ತು: "90",
};
Object.assign(NATIVE_WORDS, KN_NUM);

// ---------- Bengali ----------
add("aaj", "আজ"); add("kal", "কাল গতকাল"); add("parso", "পরশু");
add("ghante", "ঘণ্টা ঘন্টা ঘণ্টায় ঘন্টায় ঘণ্টার ঘন্টার"); add("rate", "রেট"); add("mazdoori", "মজুরি দৈনিক");
add("advance", "অগ্রিম অ্যাডভান্স এডভান্স অ্যাডভান্স"); add("mila", "পেয়েছি পেলাম পেয়েছি");
add("kharchi", "খরচি খরচ"); add("saath", "সাথে সঙ্গে"); add("site", "সাইট সাইটে"); add("rupaye", "টাকা");
add("haan", "হ্যাঁ হ্যা হাঁ"); add("nahi", "না"); add("sahi", "সঠিক"); add("theek", "ঠিক"); add("galat", "ভুল");
add("hisaab", "হিসাব হিসেব"); add("saboot", "প্রমাণ"); add("record", "রেকর্ড"); add("baaki", "বাকি"); add("kitna", "কত");
add("din", "দিন"); add("milao", "মেলাও মেলান"); add("confirm", "নিশ্চিত"); add("madad", "সাহায্য"); add("ruko", "থামো থামুন"); add("cancel", "বাতিল");
add("aadha", "আধা অর্ধেক"); add("saade", "সাড়ে"); add("dhai", "আড়াই"); add("dedh", "দেড়"); add("sava", "সোয়া");
add("hazaar", "হাজার"); add("lakh", "লাখ লক্ষ");
const BN_NUM: Record<string, string> = {
  এক: "1", দুই: "2", তিন: "3", চার: "4", পাঁচ: "5", ছয়: "6", সাত: "7", আট: "8", নয়: "9", দশ: "10", এগারো: "11", বারো: "12", তেরো: "13",
  চৌদ্দ: "14", পনেরো: "15", ষোলো: "16", সতেরো: "17", আঠারো: "18", উনিশ: "19", বিশ: "20", পঁচিশ: "25", ত্রিশ: "30", পঁয়ত্রিশ: "35",
  চল্লিশ: "40", পঁয়তাল্লিশ: "45", পঞ্চাশ: "50", পঞ্চান্ন: "55", ষাট: "60", পঁয়ষট্টি: "65", সত্তর: "70", পঁচাত্তর: "75", আশি: "80", নব্বই: "90",
  একশ: "100", একশো: "100",
};
Object.assign(NATIVE_WORDS, BN_NUM);

/**
 * Compound number words that must become several canonical tokens ("सातशे" -> "7 sau", "साडेपाचशे" -> "saade 5 sau"),
 * so the shared parser can add them up ("7 sau 50" = 750).
 */
const EXPAND: Record<string, string> = {};
const MR_HUNDREDS: Record<string, number> = { दोन: 2, तीन: 3, चार: 4, पाच: 5, सहा: 6, सात: 7, आठ: 8, नऊ: 9 };
for (const [w, v] of Object.entries(MR_HUNDREDS)) {
  EXPAND[`${w}शे`] = `${v} sau`;
  EXPAND[`साडे${w}शे`] = `saade ${v} sau`;
}
EXPAND["दीडशे"] = "dedh sau"; EXPAND["अडीचशे"] = "dhai sau";
const KN_HUNDREDS: Record<string, number> = { ಇನ್ನೂರು: 2, ಮುನ್ನೂರು: 3, ನಾನೂರು: 4, ಐನೂರು: 5, ಆರುನೂರು: 6, ಏಳುನೂರು: 7, ಎಂಟುನೂರು: 8, ಒಂಬೈನೂರು: 9 };
for (const [w, v] of Object.entries(KN_HUNDREDS)) {
  EXPAND[w] = `${v} sau`;
  EXPAND[w.replace(/ು$/, "ರ")] = `${v} sau`; // genitive: ಐನೂರ ಐವತ್ತು
}
const KN_HALF: Record<string, number> = { ಮೂರೂವರೆ: 3, ನಾಲ್ಕೂವರೆ: 4, ಐದೂವರೆ: 5, ಆರೂವರೆ: 6, ಏಳೂವರೆ: 7, ಎಂಟೂವರೆ: 8, ಒಂಬತ್ತೂವರೆ: 9, ಹತ್ತೂವರೆ: 10 };
for (const [w, v] of Object.entries(KN_HALF)) EXPAND[w] = `saade ${v}`;
const BN_HUNDREDS: Record<string, number> = { দুই: 2, দু: 2, তিন: 3, চার: 4, পাঁচ: 5, ছয়: 6, ছ: 6, সাত: 7, আট: 8, নয়: 9 };
for (const [w, v] of Object.entries(BN_HUNDREDS)) {
  for (const suf of ["শ", "শো"]) {
    EXPAND[`${w}${suf}`] = `${v} sau`;
    EXPAND[`সাড়ে${w}${suf}`] = `saade ${v} sau`;
  }
}
for (const suf of ["শ", "শো"]) {
  EXPAND[`আড়াই${suf}`] = "dhai sau";
  EXPAND[`দেড়${suf}`] = "dedh sau";
}

const keys = Object.keys(EXPAND).sort((a, b) => b.length - a.length);
const EXPAND_RE = keys.length ? new RegExp(`(?<![\\p{L}\\p{M}])(${keys.join("|")})(?![\\p{L}\\p{M}])`, "gu") : null;
export function expandNative(text: string): string {
  return EXPAND_RE ? text.replace(EXPAND_RE, (m) => ` ${EXPAND[m]} `) : text;
}
