// Every spoken line in one place, each with an English subtitle. Short sentences; Hindi by default.
// Display text may hold digits; speak() runs toSpeech() so TTS only ever gets Hindi number words.
import { formatINR as n } from "./numbers";
import { daysAgo, type Fields, type NumericField } from "./extract";
import type { Hisaab } from "./hisaab";
import { wageWarning } from "./wage";

export type Lang = "hi" | "en";
export type Line = { hi: string; en: string };

const HI_MONTHS = ["जनवरी", "फरवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"];
const EN_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function dateWord(date: string, lang: Lang, now = new Date()): string {
  if (date === daysAgo(0, now)) return lang === "hi" ? "आज" : "Today";
  if (date === daysAgo(1, now)) return lang === "hi" ? "कल" : "Yesterday";
  if (date === daysAgo(2, now)) return lang === "hi" ? "परसों" : "Day before yesterday";
  return explicitDate(date, lang);
}

export function explicitDate(date: string, lang: Lang): string {
  const [, m, d] = date.split("-").map(Number);
  return lang === "hi" ? `${d} ${HI_MONTHS[m - 1]}` : `${d} ${EN_MONTHS[m - 1]}`;
}

/** "आज, 13 दिसंबर" — the explicit date is always said. */
export function dateLine(date: string, now = new Date()): Line {
  const hi = dateWord(date, "hi", now);
  const en = dateWord(date, "en", now);
  const ex = (l: Lang) => explicitDate(date, l);
  return hi === ex("hi") ? { hi, en } : { hi: `${hi}, ${ex("hi")}`, en: `${en}, ${ex("en")}` };
}

export const P = {
  askName: { hi: "आपका नाम बोलिए।", en: "Please say your name." },
  askTrade: { hi: "आप क्या काम करते हैं?", en: "What work do you do?" },
  askPin: { hi: "चार अंक का पिन दबाइए।", en: "Tap a four digit PIN." },
  welcome: (name: string) => ({ hi: `स्वागत है, ${name}। माइक दबाकर रखिए और बोलिए।`, en: `Welcome, ${name}. Hold the mic and speak.` }),
  speakNow: { hi: "माइक दबाकर रखिए और बोलिए — आज क्या काम किया?", en: "Hold the mic and speak — what work did you do today?" },
  filler: { hi: "अच्छा…", en: "Okay…" },
  notClear: { hi: "आवाज़ साफ़ नहीं आई, फ़ोन मुँह के पास रखकर बोलिए।", en: "Voice was not clear. Hold the phone near your mouth and speak." },
  micDenied: { hi: "माइक की इजाज़त नहीं मिली। बटन से भरिए।", en: "Microphone permission denied. Please use the buttons." },
  noSpeechApi: { hi: "इस ब्राउज़र में आवाज़ नहीं चलेगी — Chrome खोलिए।", en: "Voice does not work in this browser. Please open Chrome." },
  askRate: { hi: "कितने रुपये तय हुए थे?", en: "How many rupees were agreed?" },
  askHours: { hi: "कितने घंटे काम किया?", en: "How many hours did you work?" },
  sanity: (heard: number, suggestion: number) => ({ hi: `${n(heard)} कहा या ${n(suggestion)}?`, en: `Did you say ${n(heard)} or ${n(suggestion)}?` }),
  futureDate: { hi: "यह तारीख आगे की है। पक्का?", en: "That date is in the future. Are you sure?" },
  isItRight: { hi: "सही है?", en: "Is this right?" },
  askAgain: { hi: "हाँ या नहीं बोलिए।", en: "Please say yes or no." },
  whatIsWrong: { hi: "क्या गलत है?", en: "What is wrong?" },
  whichSlot: { hi: "एडवांस या रेट?", en: "Advance or rate?" },
  notUnderstood: { hi: "समझ नहीं आया। बटन से ठीक कीजिए।", en: "I did not understand. Please fix it with the buttons." },
  saved: { hi: "दर्ज हो गया।", en: "Saved." },
  savedIncomplete: { hi: "अधूरा दर्ज हुआ। बाद में पूरा कर लेना।", en: "Saved as incomplete. Complete it later." },
  savedUnparsed: { hi: "आपकी आवाज़ सँभाल ली है। बाद में भर लेना।", en: "Your voice note is kept. Fill it in later." },
  discarded: { hi: "ठीक है, छोड़ दिया।", en: "Okay, discarded." },
  saveFailed: { hi: "फ़ोन में जगह नहीं है। दर्ज नहीं हुआ।", en: "Phone storage is full. Not saved." },
  undone: { hi: "पिछली एंट्री हटा दी। रिकॉर्ड में निशान रहेगा।", en: "Last entry removed. The record keeps a trace." },
  nothingToUndo: { hi: "हटाने को कुछ नहीं है।", en: "Nothing to remove." },
  noEntriesWeek: { hi: "इस हफ्ते कोई काम दर्ज नहीं है।", en: "No work recorded this week." },
  help: {
    hi: "बोलिए: आज किसकी साइट, कितने घंटे, कितने तय। या पूछिए: कितना बाकी?",
    en: "Say: whose site today, how many hours, what rate. Or ask: how much is owed?",
  },
  notYet: { hi: "यह अभी तैयार नहीं है।", en: "This is not ready yet." },
  proofReady: (days: number) => ({ hi: `आपके ${days} दिन गिने गए। काम का रिकॉर्ड खोल रहे हैं।`, en: `${days} days count. Opening your Work Record.` }),
  proofNotReady: (days: number, needed: number) => ({
    hi: `आपके ${days} दिन गिने गए। ${needed} दिन और चाहिए।`,
    en: `${days} days count. ${needed} more days needed.`,
  }),
  balance: (who: string | null, amount: number) =>
    who
      ? { hi: `${who} पर ${n(amount)} बाकी है।`, en: `${who} owes you ${n(amount)}.` }
      : { hi: `कुल ${n(amount)} बाकी है।`, en: `${n(amount)} is owed in total.` },
  days: (days: number) => ({ hi: `इस महीने ${days} दिन काम दर्ज है।`, en: `${days} work days recorded this month.` }),
  demoLoaded: { hi: "डेमो डेटा लोड हो गया।", en: "Demo data loaded." },
  reconcileAsk: (employer: string) => ({ hi: `${employer} का हिसाब। ठेकेदार जी, माइक दबाकर बोलिए।`, en: `${employer}'s account. Contractor, hold the mic and speak.` }),
  nothingToReconcile: { hi: "मिलाने को कोई हिसाब नहीं है।", en: "There is no account to compare." },
  vaadaSaved: (when: Line, amount: number) => ({ hi: `वादा दर्ज: ${when.hi} ${n(amount)}।`, en: `Promise saved: ${when.en}, ${n(amount)}.` }),
  showUnion: { hi: "यूनियन साथी को दिखाएँ?", en: "Show this to a union saathi?" },
};

export type Slot = "date" | "employer" | "hours" | "rate" | "kharchi" | "advance" | "paid" | "coworkers" | "confirm";
export const SLOT_FIELD: Partial<Record<Slot, NumericField>> = {
  hours: "hours", rate: "agreed_rate_inr", kharchi: "kharchi_inr", advance: "advance_inr", paid: "paid_inr",
};
export interface Clip extends Line {
  slot: Slot;
}

/** Read-back as short clips, one per slot, about 20 words in all, ending with "सही है?". */
export function readBackClips(f: Fields, now = new Date(), only?: Slot[]): Clip[] {
  const c: Clip[] = [];
  const want = (s: Slot) => !only || only.includes(s);
  if (want("date")) c.push({ slot: "date", ...dateLine(f.date, now) });
  if (want("employer") && (f.employer_name || f.site)) c.push({ slot: "employer", hi: `${f.employer_name ?? f.site}`, en: `${f.employer_name ?? f.site}` });
  if (want("hours")) {
    if (f.day_fraction === 0.5) c.push({ slot: "hours", hi: "आधा दिन", en: "Half day" });
    else if (f.hours !== null) c.push({ slot: "hours", hi: `${n(f.hours)} घंटे`, en: `${n(f.hours)} hours` });
    if (f.overtime_hours) c.push({ slot: "hours", hi: `${n(f.overtime_hours)} घंटे ओवरटाइम`, en: `${n(f.overtime_hours)} hours overtime` });
  }
  if (want("rate") && f.agreed_rate_inr !== null) c.push({ slot: "rate", hi: `${n(f.agreed_rate_inr)} तय`, en: `₹${n(f.agreed_rate_inr)} agreed` });
  if (want("kharchi") && f.kharchi_inr) c.push({ slot: "kharchi", hi: `${n(f.kharchi_inr)} खर्ची`, en: `₹${n(f.kharchi_inr)} kharchi` });
  if (want("advance") && f.advance_inr) c.push({ slot: "advance", hi: `${n(f.advance_inr)} एडवांस`, en: `₹${n(f.advance_inr)} advance` });
  if (want("paid") && f.paid_inr) c.push({ slot: "paid", hi: `${n(f.paid_inr)} मिले`, en: `₹${n(f.paid_inr)} paid` });
  if (want("coworkers") && f.coworkers.length) c.push({ slot: "coworkers", hi: `${f.coworkers.join(", ")} साथ`, en: `With ${f.coworkers.join(", ")}` });
  c.push({ slot: "confirm", ...P.isItRight });
  return c;
}

/** One-string read-back for captions and logs. */
export function readBack(f: Fields, lang: Lang, now = new Date()): string {
  return readBackClips(f, now)
    .filter((c) => c.slot !== "confirm")
    .map((c) => c[lang])
    .join(lang === "hi" ? "। " : ". ") + (lang === "hi" ? "।" : ".");
}

/** "इस हफ्ते 5 दिन, खर्ची 2,000, कुल बाकी 8,850।" plus the minimum-wage flag (with its source rule). */
export function hisaabLine(h: Hisaab, lang: Lang): string {
  if (h.days === 0 && h.owed === 0) return P.noEntriesWeek[lang];
  const lines =
    lang === "hi"
      ? [`इस हफ्ते ${n(h.days)} दिन, खर्ची ${n(h.kharchi)}, कुल बाकी ${n(h.owed)}।`]
      : [`This week ${n(h.days)} days, kharchi ${n(h.kharchi)}, total owed ${n(h.owed)}.`];
  for (const emp of h.lowRateEmployers) lines.push(wageWarning(emp)[lang]);
  return lines.join(" ");
}
