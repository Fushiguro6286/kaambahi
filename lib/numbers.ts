// Hindi / Hinglish / Devanagari tokenizer and number parser.
// Speech engines return a mix of Roman Hinglish, Devanagari words and digits,
// so every token keeps its original text (raw) and a canonical Roman form (norm).

export interface Token {
  raw: string;
  norm: string;
}

export interface NumberSpan {
  value: number;
  start: number; // token index (inclusive)
  end: number; // token index (exclusive)
}

import { expandNative, nativeDigitsToAscii, NATIVE_WORDS } from "./native-words";
const DEVA_DIGITS = "०१२३४५६७८९";

// Devanagari words -> canonical Roman tokens (numbers map straight to digits).
const DEVA_WORDS: Record<string, string> = {
  आज: "aaj", कल: "kal", परसों: "parso", परसो: "parso",
  जी: "ji", की: "ki", के: "ke", का: "ka", साइट: "site", साईट: "site",
  पे: "pe", पर: "pe", में: "mein", मे: "mein", यहां: "yahan", यहाँ: "yahan", यहा: "yahan", घर: "ghar",
  घंटे: "ghante", घंटा: "ghanta", घण्टे: "ghante", घंटों: "ghante", घंटो: "ghante", तक: "tak",
  तय: "tay", रेट: "rate", दिहाड़ी: "dihadi", दिहाडी: "dihadi", मजदूरी: "mazdoori", मज़दूरी: "mazdoori",
  एडवांस: "advance", एडवान्स: "advance", अग्रिम: "agrim", पहले: "pehle",
  मिला: "mila", मिले: "mile", मिली: "mili", दिए: "diye", दिये: "diye", दिया: "diya", पेमेंट: "payment",
  रुपये: "rupaye", रुपए: "rupaye", रुपया: "rupaye", रूपये: "rupaye", रूपए: "rupaye",
  भी: "bhi", था: "tha", थे: "the", थी: "thi", साथ: "saath", और: "aur",
  काम: "kaam", किया: "kiya", हुआ: "hua", हुए: "hue", है: "hai", मैंने: "maine", मैं: "main", ने: "ne",
  हां: "haan", हाँ: "haan", हा: "haan", नहीं: "nahi", नही: "nahi", ना: "na", सही: "sahi", ठीक: "theek",
  गलत: "galat", ग़लत: "galat", रुको: "ruko", छोड़ो: "chhodo", छोडो: "chhodo", कैंसल: "cancel",
  हिसाब: "hisaab", सुनाओ: "sunao", सबूत: "saboot", शिकायत: "shikayat", सर्टिफिकेट: "certificate", प्रमाण: "praman",
  मेरा: "mera", मेरी: "meri", नाम: "naam", सेक्टर: "sector",
  खर्ची: "kharchi", खर्चा: "kharchi", खरची: "kharchi", ओवरटाइम: "overtime", आधा: "aadha", आधे: "aadha", दिन: "din",
  ठेकेदार: "thekedar", थेकेदार: "thekedar", ठेकेदारी: "thekedar", मुकादम: "mukadam", थ्रू: "through", ज़रिए: "zariye", जरिए: "zariye",
  तारीख: "tareekh", तारीख़: "tareekh", पिछले: "pichhle", पिछला: "pichhla", पिछली: "pichhla",
  सोमवार: "somvar", मंगलवार: "mangalvar", बुधवार: "budhvar", गुरुवार: "guruvar", बृहस्पतिवार: "guruvar", शुक्रवार: "shukravar",
  शनिवार: "shanivar", रविवार: "ravivar", इतवार: "ravivar",
  जनवरी: "january", फरवरी: "february", फ़रवरी: "february", मार्च: "march", अप्रैल: "april", मई: "may", जून: "june", जुलाई: "july",
  अगस्त: "august", सितंबर: "september", सितम्बर: "september", अक्टूबर: "october", नवंबर: "november", नवम्बर: "november",
  दिसंबर: "december", दिसम्बर: "december",
  बाकी: "baaki", बाक़ी: "baaki", कितना: "kitna", कितने: "kitne", महीने: "mahine", महीना: "mahine", हफ्ते: "hafte", हफ़्ते: "hafte",
  मिलाओ: "milao", बनाओ: "banao", रिकॉर्ड: "record", रिकार्ड: "record", हटाओ: "hatao", मिटाओ: "mitao", पुष्टि: "pushti",
  कन्फर्म: "confirm", करवाओ: "karwao", कराओ: "karwao", मदद: "madad", बदलो: "badlo", खाता: "khata",
  रुपिया: "rupaye", रुपैया: "rupaye", दुई: "2", छव: "6", उनीस: "19",
  सौ: "sau", हज़ार: "hazaar", हजार: "hazaar", लाख: "lakh",
  साढ़े: "saade", साढे: "saade", ढाई: "dhai", डेढ़: "dedh", डेढ: "dedh", सवा: "sava", पौने: "paune",
  एक: "1", दो: "2", तीन: "3", चार: "4", पांच: "5", पाँच: "5", छह: "6", छः: "6", छे: "6", सात: "7",
  आठ: "8", नौ: "9", दस: "10", ग्यारह: "11", बारह: "12", तेरह: "13", चौदह: "14", पंद्रह: "15",
  पन्द्रह: "15", सोलह: "16", सत्रह: "17", अठारह: "18", उन्नीस: "19", बीस: "20", पच्चीस: "25",
  तीस: "30", पैंतीस: "35", चालीस: "40", पैंतालीस: "45", पचास: "50", साठ: "60", सत्तर: "70",
  पचहत्तर: "75", अस्सी: "80", नब्बे: "90",
};

// Roman Hindi number words 1..99 (main spellings + common variants).
const UNITS: Record<string, number> = {};
[
  "ek|ik", "do|dui|duii", "teen|tin", "char|chaar", "paanch|panch|paach", "chhe|chhah|chah|chheh|chhav|chhau", "saat|sat",
  "aath|ath", "nau", "das", "gyarah|gyara|gyaarah", "barah|baarah", "terah", "chaudah|chauda",
  "pandrah|pandra|pandhra", "solah|sola", "satrah|satra", "atharah|athara|atharaa", "unnees|unnis|unees|unis|unnish",
  "bees|bis", "ikkees|ikkis", "baees|bais|baais", "teis|teyis", "chaubees|chaubis", "pachchees|pachis|pachees|pacchis",
  "chhabbees|chhabbis", "sattaees|sattais", "atthaees|atthais", "untees|untis", "tees|tis", "iktees|iktis",
  "battees|battis", "taintees|taintis", "chauntees|chauntis", "paintees|paintis", "chhattees|chattis",
  "saintees|saintis", "adtees|artees", "untaalees|untalis", "chaalees|chalis|chalees", "iktaalees|iktalis",
  "bayaalees|bayalis", "taintaalees|taintalis", "chauvaalees|chaualis", "paintaalees|paintalis",
  "chhiyaalees|chhiyalis", "saintaalees|saintalis", "adtaalees|artalis", "unchaas|unchas",
  "pachaas|pachas|pachaas", "ikyaavan|ikyavan", "baavan|bavan", "tirpan|tirepan", "chauvan|chauwan",
  "pachpan", "chhappan", "sattaavan|sattavan", "atthaavan|atthavan", "unsath|unsaath", "saath",
  "iksath", "baasath|basath", "tirsath", "chausath|chaunsath", "painsath", "chhiyasath", "sadsath|sarsath",
  "adsath|arsath", "unhattar", "sattar|sattarr", "ikhattar", "bahattar", "tihattar", "chauhattar",
  "pachhattar|pachattar|pachahattar", "chhihattar", "sathattar|satattar", "athhattar|athattar", "unaasi|unasi",
  "assi|asi", "ikyaasi|ikyasi", "bayaasi|bayasi", "tiraasi|tirasi", "chauraasi|chaurasi", "pachaasi|pachasi",
  "chhiyaasi|chhiyasi", "sattaasi|sattasi", "atthaasi|atthasi", "navaasi|nawasi", "nabbe|nabbe|nabbey",
  "ikyaanave|ikyanve", "baanave|banve", "tiraanave|tiranve", "chauraanave|chauranve", "pachaanave|pachanve",
  "chhiyaanave|chhiyanve", "sattaanave|sattanve", "atthaanave|atthanve", "ninyaanave|ninyanve",
].forEach((spellings, i) => spellings.split("|").forEach((w) => (UNITS[w] = i + 1)));

const MULTIPLIERS: Record<string, number> = {
  sau: 100, so: 100, hundred: 100,
  hazaar: 1000, hazar: 1000, hajar: 1000, hajaar: 1000, thousand: 1000,
  lakh: 100000, lac: 100000,
};
const FRACTIONS: Record<string, number> = {
  saade: 0.5, sade: 0.5, saadhe: 0.5, sadhe: 0.5, sava: 0.25, sawa: 0.25, paune: -0.25, pone: -0.25,
};
const SPECIAL: Record<string, number> = { dhai: 2.5, dhaai: 2.5, adhai: 2.5, dedh: 1.5, derh: 1.5, dedth: 1.5 };
// Words that only count as numbers when a multiplier / unit follows (saath = "60" or "with").
const AMBIGUOUS = new Set(["saath", "so", "do"]);
const UNIT_WORDS = new Set(["rupaye", "rupay", "rupee", "rupees", "rs", "ghante", "ghanta", "hazaar", "sau"]);

export function devaDigitsToAscii(s: string): string {
  return nativeDigitsToAscii(s.replace(/[०-९]/g, (d) => String(DEVA_DIGITS.indexOf(d))));
}

export function tokenize(text: string): Token[] {
  const cleaned = expandNative(devaDigitsToAscii(text))
    .replace(/(\d),(?=\d)/g, "$1") // 3,500 -> 3500
    .replace(/₹\s*/g, " ")
    .replace(/(\d)([^\d\s.,])/gu, "$1 $2") // 9घंटे / 700rs -> split
    .replace(/([^\d\s.,])(\d)/gu, "$1 $2");
  return cleaned
    .split(/[^\p{L}\p{M}\p{N}.]+/u)
    .map((t) => t.replace(/^\.+|\.+$/g, ""))
    .filter(Boolean)
    .map((raw) => ({ raw, norm: DEVA_WORDS[raw] ?? NATIVE_WORDS[raw] ?? raw.toLowerCase() }));
}

function isDigits(s: string): boolean {
  return /^\d+(\.\d+)?$/.test(s);
}

/** Value of a single "small number" token, or null. */
function smallValue(tok: string | undefined, next: string | undefined): number | null {
  if (!tok) return null;
  if (isDigits(tok)) return parseFloat(tok);
  if (SPECIAL[tok] !== undefined) return SPECIAL[tok];
  if (UNITS[tok] !== undefined) {
    if (AMBIGUOUS.has(tok) && !(next && (UNIT_WORDS.has(next) || MULTIPLIERS[next] !== undefined))) return null;
    return UNITS[tok];
  }
  return null;
}

/** Parse the longest number phrase starting at token i. */
export function parseNumberAt(norms: string[], i: number): { value: number; end: number } | null {
  let j = i;
  let total = 0;
  let any = false;
  let prevMult = Infinity;
  while (j < norms.length) {
    const groupStart = j;
    let frac = 0;
    if (FRACTIONS[norms[j]] !== undefined) frac = FRACTIONS[norms[j++]];
    let base = smallValue(norms[j], norms[j + 1]);
    if (base === null) {
      // bare multiplier: "sau rupaye", "sava sau", "hazaar"
      if (MULTIPLIERS[norms[j]] !== undefined && norms[j] !== "so") base = 1;
      else {
        j = groupStart;
        break;
      }
    } else j++;
    let mult = 1;
    if (MULTIPLIERS[norms[j]] !== undefined) mult = MULTIPLIERS[norms[j++]];
    // "साढ़े 700" (ASR writes the hundreds as digits): the fraction applies to the leading place, 700 + 50.
    const place = mult === 1 && frac !== 0 && base >= 100 ? 10 ** Math.floor(Math.log10(base)) : 1;
    const value = place > 1 ? base + frac * place : (base + frac) * mult;
    // compound groups must shrink: "do hazaar paanch sau pachaas" but not "700 200"
    if (any && !(prevMult > mult && value < prevMult)) {
      j = groupStart;
      break;
    }
    total += value;
    any = true;
    prevMult = mult;
    if (mult === 1) break; // a plain unit ends the phrase
  }
  return any ? { value: Math.round(total * 100) / 100, end: j } : null;
}

export function findNumbers(tokens: Token[]): NumberSpan[] {
  const norms = tokens.map((t) => t.norm);
  const spans: NumberSpan[] = [];
  let i = 0;
  while (i < norms.length) {
    const hit = parseNumberAt(norms, i);
    if (hit && hit.end > i) {
      spans.push({ value: hit.value, start: i, end: hit.end });
      i = hit.end;
    } else i++;
  }
  return spans;
}

/** First number found in free text, e.g. "saade saat sau" -> 750. */
export function parseHindiNumber(text: string): number | null {
  const spans = findNumbers(tokenize(text));
  return spans.length ? spans[0].value : null;
}

// ---------- numbers as Hindi words, for speech (TTS never gets digits or ₹) ----------
const HI_1_99 = (
  "एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस " +
  "इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस " +
  "इकतालीस बयालीस तैंतालीस चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ " +
  "इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उनासी अस्सी " +
  "इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे"
).split(" ");

// Every Devanagari number word 1..99 is also understood (Chrome hi-IN often writes "तेईस", "अड़तालीस").
HI_1_99.forEach((w, i) => (DEVA_WORDS[w] ??= String(i + 1)));

function wholeWords(n: number): string {
  if (n === 0) return "शून्य";
  const parts: string[] = [];
  const lakh = Math.floor(n / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const hundred = Math.floor((n % 1000) / 100);
  const rest = n % 100;
  if (lakh) parts.push(`${wholeWords(lakh)} लाख`);
  if (thousand) parts.push(`${HI_1_99[thousand - 1]} हज़ार`);
  if (hundred) parts.push(`${HI_1_99[hundred - 1]} सौ`);
  if (rest) parts.push(HI_1_99[rest - 1]);
  return parts.join(" ");
}

/** 550 -> "साढ़े पाँच सौ", 250 -> "ढाई सौ", 8850 -> "आठ हज़ार आठ सौ पचास", 8.5 -> "साढ़े आठ". */
export function hindiWords(n: number): string {
  const whole = Math.floor(n);
  const frac = Math.round((n - whole) * 100) / 100;
  if (frac === 0.5) {
    if (whole === 1) return "डेढ़";
    if (whole === 2) return "ढाई";
    return `साढ़े ${wholeWords(whole)}`;
  }
  if (frac === 0.25 && whole > 0) return `सवा ${wholeWords(whole)}`;
  if (frac === 0.75) return `पौने ${wholeWords(whole + 1)}`;
  if (frac !== 0) return `${wholeWords(whole)} दशमलव ${wholeWords(Math.round(frac * 10))}`;
  // round hundreds / thousands read the natural way
  // only when this is the largest unit that fits: 8,850 is "आठ हज़ार आठ सौ पचास", not "साढ़े अट्ठासी सौ"
  for (const [unit, word, below] of [[100000, "लाख", 1e7], [1000, "हज़ार", 100000], [100, "सौ", 1000]] as const) {
    if (whole >= unit && whole < below && whole % unit !== 0 && (whole * 2) % unit === 0) {
      const q = whole / unit;
      if (q === 1.5) return `डेढ़ ${word}`;
      if (q === 2.5) return `ढाई ${word}`;
      return `साढ़े ${wholeWords(Math.floor(q))} ${word}`;
    }
  }
  return wholeWords(whole);
}

/** Make any line safe for TTS: digits become Hindi words, ₹ is dropped. */
export function toSpeech(text: string): string {
  return text
    .replace(/₹\s*/g, "")
    .replace(/\d[\d,]*(\.\d+)?/g, (m) => hindiWords(Number(m.replace(/,/g, ""))))
    .replace(/\s+/g, " ")
    .trim();
}

/** Indian digit grouping for speech and display: 3500 -> "3,500". */
export function formatINR(n: number): string {
  return n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
}
