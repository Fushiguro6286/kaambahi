// Every spoken line in one place. Short sentences (< 12 words), Hindi default, English if the user spoke English.
import { formatINR as n } from "./numbers";
import { daysAgo, type Fields } from "./extract";
import type { Hisaab } from "./hisaab";

export type Lang = "hi" | "en";

const HI_MONTHS = ["जनवरी", "फरवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"];
const EN_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function dateWord(date: string, lang: Lang, now = new Date()): string {
  if (date === daysAgo(0, now)) return lang === "hi" ? "आज" : "Today";
  if (date === daysAgo(1, now)) return lang === "hi" ? "कल" : "Yesterday";
  if (date === daysAgo(2, now)) return lang === "hi" ? "परसों" : "Day before yesterday";
  const [, m, d] = date.split("-").map(Number);
  return lang === "hi" ? `${d} ${HI_MONTHS[m - 1]}` : `${d} ${EN_MONTHS[m - 1]}`;
}

export const P = {
  askName: { hi: "आपका नाम बोलिए।", en: "Please say your name." },
  askTrade: { hi: "आप क्या काम करते हैं?", en: "What work do you do?" },
  askPin: { hi: "चार अंक का पिन दबाइए।", en: "Tap a four digit PIN." },
  welcome: (name: string) => ({ hi: `स्वागत है, ${name}। माइक दबाकर बोलिए।`, en: `Welcome, ${name}. Tap the mic and speak.` }),
  speakNow: { hi: "बोलिए, आज क्या काम किया?", en: "Speak. What work did you do today?" },
  notClear: { hi: "आवाज़ साफ़ नहीं आई। फ़ोन मुँह के पास रखकर दोबारा बोलिए।", en: "I could not hear clearly. Hold the phone close and try again." },
  tapMode: { hi: "कोई बात नहीं, बटन दबाकर भर दीजिए।", en: "No problem, fill it in by tapping." },
  micDenied: { hi: "माइक की इजाज़त नहीं मिली। बटन से भरिए।", en: "Microphone permission denied. Please use the buttons." },
  noSpeechApi: { hi: "इस ब्राउज़र में आवाज़ नहीं चलेगी — Chrome खोलिए।", en: "Voice does not work in this browser. Please open Chrome." },
  askRate: { hi: "कितने रुपये तय हुए थे?", en: "How many rupees were agreed?" },
  askHours: { hi: "कितने घंटे काम किया?", en: "How many hours did you work?" },
  sanity: (heard: number, suggestion: number) => ({ hi: `${n(heard)} कहा या ${n(suggestion)}?`, en: `Did you say ${n(heard)} or ${n(suggestion)}?` }),
  isItRight: { hi: "सही है?", en: "Is this correct?" },
  askAgain: { hi: "हाँ या नहीं बोलिए।", en: "Please say yes or no." },
  whatIsWrong: { hi: "क्या गलत है?", en: "What is wrong?" },
  notUnderstood: { hi: "समझ नहीं आया। बटन से ठीक कीजिए।", en: "I did not understand. Please fix it with the buttons." },
  saved: { hi: "दर्ज हो गया।", en: "Saved." },
  savedIncomplete: { hi: "अधूरा दर्ज हुआ। बाद में पूरा कर लेना।", en: "Saved as incomplete. Please complete it later." },
  discarded: { hi: "ठीक है, छोड़ दिया।", en: "Okay, discarded." },
  saveFailed: { hi: "फ़ोन में जगह नहीं है। दर्ज नहीं हुआ।", en: "Phone storage is full. Not saved." },
  noEntriesWeek: { hi: "इस हफ्ते कोई काम दर्ज नहीं है।", en: "No work recorded this week." },
  proofReady: (days: number) => ({ hi: `आपके ${days} दिन दर्ज हैं। सर्टिफिकेट तैयार है।`, en: `You have ${days} days recorded. Your certificate is ready.` }),
  proofNotReady: (days: number, needed: number) => ({
    hi: `आपके ${days} दिन दर्ज हैं। ${needed} दिन और चाहिए।`,
    en: `You have ${days} days recorded. ${needed} more days needed.`,
  }),
  demoLoaded: { hi: "डेमो डेटा लोड हो गया।", en: "Demo data loaded." },
};

/** "आज, Rathore ji की साइट। 9 घंटे, 700 रुपये तय। 200 एडवांस। Ramesh साथ थे। सही है?" */
export function readBack(f: Fields, lang: Lang, now = new Date()): string {
  const parts: string[] = [];
  const when = dateWord(f.date, lang, now);
  if (lang === "hi") {
    parts.push(f.employer_name ? `${when}, ${f.employer_name} की साइट।` : `${when}।`);
    const work = [f.hours !== null ? `${n(f.hours)} घंटे` : "", f.agreed_rate_inr !== null ? `${n(f.agreed_rate_inr)} रुपये तय` : ""].filter(Boolean);
    if (work.length) parts.push(work.join(", ") + "।");
    if (f.advance_inr) parts.push(`${n(f.advance_inr)} एडवांस।`);
    if (f.paid_inr) parts.push(`${n(f.paid_inr)} मिले।`);
    if (f.coworkers.length) parts.push(`${f.coworkers.join(" और ")} साथ थे।`);
  } else {
    parts.push(f.employer_name ? `${when}, ${f.employer_name}'s site.` : `${when}.`);
    const work = [f.hours !== null ? `${n(f.hours)} hours` : "", f.agreed_rate_inr !== null ? `${n(f.agreed_rate_inr)} rupees agreed` : ""].filter(Boolean);
    if (work.length) parts.push(work.join(", ") + ".");
    if (f.advance_inr) parts.push(`${n(f.advance_inr)} advance.`);
    if (f.paid_inr) parts.push(`${n(f.paid_inr)} paid.`);
    if (f.coworkers.length) parts.push(`${f.coworkers.join(" and ")} were with you.`);
  }
  return parts.join(" ");
}

/** "इस हफ्ते 5 दिन काम किया। 3,500 बनता है, 2,200 मिला। 1,300 बाकी है।" */
export function hisaabLine(h: Hisaab, lang: Lang): string {
  if (h.days === 0) return P.noEntriesWeek[lang];
  const lines =
    lang === "hi"
      ? [`इस हफ्ते ${h.days} दिन काम किया।`, `${n(h.earned)} बनता है, ${n(h.received)} मिला।`, `${n(h.owed)} बाकी है।`]
      : [`This week you worked ${h.days} days.`, `You earned ${n(h.earned)}, received ${n(h.received)}.`, `${n(h.owed)} is still owed.`];
  for (const emp of h.lowRateEmployers)
    lines.push(lang === "hi" ? `${emp} का रेट न्यूनतम मज़दूरी से कम है।` : `${emp}'s rate is below minimum wage.`);
  return lines.join(" ");
}
