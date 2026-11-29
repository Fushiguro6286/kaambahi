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
  हिसाब: "hisaab", सुनाओ: "sunao", सबूत: "saboot", सर्टिफिकेट: "certificate", प्रमाण: "praman",
  मेरा: "mera", मेरी: "meri", नाम: "naam", सेक्टर: "sector",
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
  "ek", "do", "teen|tin", "char|chaar", "paanch|panch|paach", "chhe|chhah|chah|chheh", "saat|sat",
  "aath|ath", "nau", "das", "gyarah|gyara|gyaarah", "barah|baarah", "terah", "chaudah|chauda",
  "pandrah|pandra|pandhra", "solah|sola", "satrah|satra", "atharah|athara|atharaa", "unnees|unnis",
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
  return s.replace(/[०-९]/g, (d) => String(DEVA_DIGITS.indexOf(d)));
}

export function tokenize(text: string): Token[] {
  const cleaned = devaDigitsToAscii(text)
    .replace(/(\d),(?=\d)/g, "$1") // 3,500 -> 3500
    .replace(/₹\s*/g, " ")
    .replace(/(\d)([^\d\s.,])/gu, "$1 $2") // 9घंटे / 700rs -> split
    .replace(/([^\d\s.,])(\d)/gu, "$1 $2");
  return cleaned
    .split(/[^\p{L}\p{M}\p{N}.]+/u)
    .map((t) => t.replace(/^\.+|\.+$/g, ""))
    .filter(Boolean)
    .map((raw) => ({ raw, norm: DEVA_WORDS[raw] ?? raw.toLowerCase() }));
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
    const value = (base + frac) * mult;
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

/** Indian digit grouping for speech and display: 3500 -> "3,500". */
export function formatINR(n: number): string {
  return n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
}
