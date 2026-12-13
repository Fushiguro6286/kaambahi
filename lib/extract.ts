// Rule-based extractor for spoken work notes (no-key mode).
import { findNumbers, tokenize, type NumberSpan, type Token } from "./numbers";
import { MAX_HOURS, SANITY_RATE_MULTIPLE } from "./config";
import { STATE_WAGE } from "./wage";

export interface Fields {
  date: string; // YYYY-MM-DD
  employer_name: string | null;
  site: string | null;
  hours: number | null;
  agreed_rate_inr: number | null;
  advance_inr: number | null;
  paid_inr: number | null;
  coworkers: string[];
}

export type NumericField = "hours" | "agreed_rate_inr" | "advance_inr" | "paid_inr";
const NUMERIC_FIELDS: NumericField[] = ["hours", "agreed_rate_inr", "advance_inr", "paid_inr"];

export interface ExtractContext {
  now?: Date;
  knownNames?: string[]; // confirmed employers + co-workers from past entries
  siteFor?: (employer: string) => string | null; // last known site for an employer
}

// ---------- dates ----------
export function isoDate(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

export function daysAgo(n: number, now = new Date()): string {
  const d = new Date(now);
  d.setDate(d.getDate() - n);
  return isoDate(d);
}

const DATE_WORDS: Record<string, number> = { aaj: 0, today: 0, kal: 1, yesterday: 1, parso: 2, parson: 2, parsoon: 2 };

function findDate(tokens: Token[], now: Date): string | null {
  for (const t of tokens) if (DATE_WORDS[t.norm] !== undefined) return daysAgo(DATE_WORDS[t.norm], now);
  return null;
}

// ---------- keyword classification of numbers ----------
const HOURS_KW = new Set(["ghante", "ghanta", "ghanton", "ghante", "hour", "hours", "hrs", "hr", "ganta", "gante"]);
const ADVANCE_KW = new Set(["advance", "adwans", "advans", "edvance", "agrim", "pehle", "pahle", "peshgi"]);
const RATE_KW = new Set(["tay", "tey", "tai", "taya", "rate", "dihadi", "dihaadi", "mazdoori", "majdoori", "mazduri", "fix", "fixed", "rozana", "roz"]);
const PAID_KW = new Set(["mila", "mile", "mili", "diye", "diya", "di", "payment", "paid", "pement", "bhugtan"]);
const MONEY_KW = new Set(["rupaye", "rupay", "rupee", "rupees", "rs", "rupya", "rupiya"]);

type Category = NumericField;
const PRIORITY: Category[] = ["hours", "advance_inr", "agreed_rate_inr", "paid_inr"];

function categoryOf(norm: string): Category | null {
  if (HOURS_KW.has(norm)) return "hours";
  if (ADVANCE_KW.has(norm)) return "advance_inr";
  if (RATE_KW.has(norm)) return "agreed_rate_inr";
  if (PAID_KW.has(norm)) return "paid_inr";
  return null;
}

/** Assign every keyword to its nearest number (keywords usually follow the number in Hindi). */
function classifyNumbers(tokens: Token[], spans: NumberSpan[]): { span: NumberSpan; cat: Category | null; money: boolean }[] {
  const cats = spans.map(() => new Set<Category>());
  const money = spans.map(() => false);
  tokens.forEach((t, k) => {
    const isMoney = MONEY_KW.has(t.norm);
    const cat = categoryOf(t.norm);
    if (!cat && !isMoney) return;
    let best = -1;
    let bestDist = Infinity;
    spans.forEach((s, idx) => {
      const dist = k >= s.end ? k - (s.end - 1) : k < s.start ? s.start - k + 0.5 : Infinity;
      if (dist < bestDist) {
        bestDist = dist;
        best = idx;
      }
    });
    if (best < 0 || bestDist > 4) return;
    if (cat) cats[best].add(cat);
    if (isMoney) money[best] = true;
  });
  return spans.map((span, i) => ({ span, cat: PRIORITY.find((c) => cats[i].has(c)) ?? null, money: money[i] }));
}

// ---------- names ----------
const STOP = new Set([
  "aaj", "kal", "parso", "parson", "main", "mai", "maine", "mein", "me", "hum", "humne", "ne", "ko", "se", "pe", "par",
  "aur", "or", "and", "tha", "the", "thi", "thaa", "kaam", "kam", "kiya", "kiye", "kari", "kia", "ki", "ke", "ka", "ji",
  "site", "sait", "yahan", "yaha", "ghar", "bhi", "saath", "sath", "hua", "hue", "hai", "hain", "wala", "wali", "wale",
  "is", "us", "din", "today", "mera", "meri", "mere", "naam", "haan", "nahi", "sahi", "theek", "liye", "aaya", "aaye",
  "tak", "sector", "ek", "do", "ab", "fir", "phir", "bhai", "log", "sab", "the", "was", "were", "with", "at", "i",
  ...HOURS_KW, ...ADVANCE_KW, ...RATE_KW, ...PAID_KW, ...MONEY_KW,
]);

function isNameToken(t: Token | undefined): boolean {
  if (!t) return false;
  if (STOP.has(t.norm) || /\d/.test(t.norm)) return false;
  if (t.norm !== t.raw.toLowerCase()) return false; // a mapped vocabulary word, not a name
  return /\p{L}/u.test(t.raw) && t.raw.length >= 2;
}

function titleCase(s: string): string {
  return /^[a-z]/.test(s) ? s[0].toUpperCase() + s.slice(1) : s;
}

const DEVA_V: Record<string, string> = { अ: "a", आ: "aa", इ: "i", ई: "ee", उ: "u", ऊ: "oo", ऋ: "ri", ए: "e", ऐ: "ai", ओ: "o", औ: "au" };
const DEVA_M: Record<string, string> = { "ा": "aa", "ि": "i", "ी": "ee", "ु": "u", "ू": "oo", "ृ": "ri", "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ं": "n", "ँ": "n", "ः": "h" };
const DEVA_C: Record<string, string> = {
  क: "k", ख: "kh", ग: "g", घ: "gh", ङ: "n", च: "ch", छ: "chh", ज: "j", झ: "jh", ञ: "n", ट: "t", ठ: "th", ड: "d", ढ: "dh",
  ण: "n", त: "t", थ: "th", द: "d", ध: "dh", न: "n", प: "p", फ: "ph", ब: "b", भ: "bh", म: "m", य: "y", र: "r", ल: "l",
  व: "v", श: "sh", ष: "sh", स: "s", ह: "h",
};

/** Rough Devanagari -> Roman transliteration (for fuzzy name matching only). */
export function transliterate(word: string): string {
  const chars = [...word.replace(/़/g, "")]; // drop nukta
  let out = "";
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    if (DEVA_C[c]) {
      out += DEVA_C[c];
      const next = chars[i + 1];
      if (next && DEVA_M[next] && !"ंँः".includes(next)) {
        out += DEVA_M[next];
        i++;
      } else if (next === "्") i++;
      else if (next && (DEVA_C[next] || "ंँ".includes(next))) out += "a"; // inherent vowel, dropped at word end
    } else out += DEVA_V[c] ?? DEVA_M[c] ?? c;
  }
  return out;
}

/** Spelling-insensitive key: "Rathore", "Rathod"~, "राठौर" -> "rator". */
export function phoneticKey(name: string): string {
  return transliterate(name.toLowerCase())
    .replace(/\s+(ji|जी)$/u, "")
    .replace(/[^a-z]/g, "")
    .replace(/aa/g, "a").replace(/ee|ii/g, "i").replace(/oo|uu/g, "u")
    .replace(/au|ou/g, "o").replace(/ai/g, "e").replace(/w/g, "v").replace(/z/g, "j").replace(/ph/g, "f")
    .replace(/([kgcjtdpbs])h/g, "$1")
    .replace(/(.)\1+/g, "$1")
    .replace(/e$/, "");
}

function levenshtein(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return row[b.length];
}

/** Fuzzy-match a heard name against names from past confirmed entries. */
export function matchKnownName(name: string, known: string[]): string | null {
  const key = phoneticKey(name.replace(/\s+(ji|जी)$/iu, ""));
  if (key.length < 2) return null;
  let best: string | null = null;
  let bestDist = Infinity;
  for (const k of known) {
    const kk = phoneticKey(k.replace(/\s+(ji|जी)$/iu, ""));
    if (!kk || kk[0] !== key[0]) continue;
    const d = levenshtein(key, kk);
    const allowed = Math.max(key.length, kk.length) <= 5 ? 1 : 2;
    if (d <= allowed && d < bestDist) {
      best = k;
      bestDist = d;
    }
  }
  return best;
}

function findEmployer(tokens: Token[]): string | null {
  for (let i = 1; i < tokens.length; i++) {
    const n = tokens[i].norm;
    const prev = tokens[i - 1].norm;
    const isSite = (n === "site" || n === "sait" || n === "saait") && (prev === "ki" || prev === "ke");
    const isPlace = (n === "yahan" || n === "yaha" || n === "ghar") && prev === "ke";
    if (!isSite && !isPlace) continue;
    let j = i - 2;
    let ji: Token | null = null;
    if (tokens[j]?.norm === "ji") ji = tokens[j--];
    const parts: string[] = [];
    while (parts.length < 2 && isNameToken(tokens[j])) parts.unshift(titleCase(tokens[j--].raw));
    if (parts.length) return parts.join(" ") + (ji ? ` ${ji.raw === "जी" ? "जी" : "ji"}` : "");
  }
  return null;
}

function findCoworkers(tokens: Token[]): string[] {
  const names: string[] = [];
  for (let i = 1; i < tokens.length; i++) {
    const n = tokens[i].norm;
    const after = tokens[i + 1]?.norm;
    const after2 = tokens[i + 2]?.norm;
    const wasThere = (w?: string) => w === "tha" || w === "the" || w === "thi" || w === "thaa" || w === "aaya" || w === "aaye";
    if (!((n === "bhi" || n === "saath" || n === "sath") && (wasThere(after) || (after === "mein" && wasThere(after2))))) continue;
    const found: string[] = [];
    let j = i - 1;
    while (j >= 0 && found.length < 4) {
      const t = tokens[j];
      if (["aur", "or", "and", "ji"].includes(t.norm)) {
        j--;
        continue;
      }
      if (!isNameToken(t)) break;
      found.unshift(titleCase(t.raw));
      j--;
    }
    names.push(...found);
  }
  return [...new Set(names)];
}

function findSectorSite(tokens: Token[]): { site: string; index: number } | null {
  for (let i = 0; i < tokens.length - 1; i++) {
    if (tokens[i].norm === "sector" && /^\d+$/.test(tokens[i + 1].norm)) return { site: `Sector ${tokens[i + 1].norm}`, index: i + 1 };
  }
  return null;
}

function normaliseName(name: string, known: string[]): string {
  return matchKnownName(name, known) ?? name;
}

// ---------- main extractor ----------
export function extract(text: string, ctx: ExtractContext = {}): Fields {
  const now = ctx.now ?? new Date();
  const known = ctx.knownNames ?? [];
  const tokens = tokenize(text);
  const sector = findSectorSite(tokens);
  const spans = findNumbers(tokens).filter((s) => !sector || s.start !== sector.index);

  const fields: Fields = {
    date: findDate(tokens, now) ?? isoDate(now),
    employer_name: null,
    site: sector?.site ?? null,
    hours: null,
    agreed_rate_inr: null,
    advance_inr: null,
    paid_inr: null,
    coworkers: [],
  };

  const leftovers: { value: number; money: boolean }[] = [];
  for (const { span, cat, money } of classifyNumbers(tokens, spans)) {
    if (cat && fields[cat] === null) fields[cat] = span.value;
    else if (!cat) leftovers.push({ value: span.value, money });
  }
  // "700 rupaye" or a lone big number with no keyword is most likely the day's rate.
  if (fields.agreed_rate_inr === null) {
    const guess = leftovers.find((l) => l.money) ?? leftovers.find((l) => l.value >= 100);
    if (guess) fields.agreed_rate_inr = guess.value;
  }

  const employer = findEmployer(tokens);
  if (employer) {
    fields.employer_name = normaliseName(employer, known);
    if (!fields.site && ctx.siteFor) fields.site = ctx.siteFor(fields.employer_name);
  }
  fields.coworkers = findCoworkers(tokens).map((n) => normaliseName(n, known));
  return fields;
}

// ---------- confirmation answers, intents, corrections ----------
const YES = new Set(["haan", "ha", "han", "haa", "haanji", "sahi", "theek", "thik", "yes", "yeah", "ok", "okay", "bilkul", "correct", "right", "हम्म"]);
const NO = new Set(["nahi", "nahin", "nai", "na", "galat", "no", "nope", "wrong", "mat"]);
const CANCEL = new Set(["ruko", "cancel", "chhodo", "chodo", "chhod", "rehne", "rahne", "band", "stop"]);

export type Answer = "yes" | "no" | "cancel";

export function classifyAnswer(text: string): Answer | null {
  const norms = tokenize(text).map((t) => t.norm);
  if (norms.some((n) => CANCEL.has(n))) return "cancel";
  if (norms.some((n) => NO.has(n))) return "no";
  if (norms.some((n) => YES.has(n))) return "yes";
  return null;
}

export type Intent = "hisaab" | "proof" | "entry";

export function detectIntent(text: string): Intent {
  const norms = tokenize(text).map((t) => t.norm);
  if (norms.some((n) => ["hisaab", "hisab", "hisaap", "account"].includes(n))) return "hisaab";
  if (norms.some((n) => ["saboot", "sabut", "saboot", "certificate", "praman", "proof", "praman-patra"].includes(n))) return "proof";
  return "entry";
}

/**
 * Parse a correction like "700 nahi 750", "ghante 8", "nahi, 750", "Sharma ji ki site".
 * Returns only the fields that change, or null if nothing usable was heard.
 */
export function parseCorrection(text: string, current: Fields, ctx: ExtractContext = {}): Partial<Fields> | null {
  const tokens = tokenize(text);
  const spans = findNumbers(tokens);
  const update: Partial<Fields> = {};

  // "A nahi B": replace whichever field currently holds A.
  if (spans.length >= 2) {
    const [a, b] = spans;
    const between = tokens.slice(a.end, b.start).map((t) => t.norm);
    if (between.some((n) => NO.has(n))) {
      const field = NUMERIC_FIELDS.find((f) => current[f] === a.value);
      if (field) return { [field]: b.value };
      return { [b.value <= MAX_HOURS ? "hours" : "agreed_rate_inr"]: b.value };
    }
  }

  const leftovers: number[] = [];
  for (const { span, cat } of classifyNumbers(tokens, spans)) {
    if (cat) update[cat] = span.value;
    else leftovers.push(span.value);
  }
  if (!Object.keys(update).length && leftovers.length) {
    const n = leftovers[leftovers.length - 1];
    update[n <= MAX_HOURS && current.hours !== n ? "hours" : "agreed_rate_inr"] = n;
  }

  const date = findDate(tokens, ctx.now ?? new Date());
  if (date && date !== current.date) update.date = date;
  const employer = findEmployer(tokens);
  if (employer) update.employer_name = normaliseName(employer, ctx.knownNames ?? []);
  const coworkers = findCoworkers(tokens);
  if (coworkers.length) update.coworkers = coworkers.map((n) => normaliseName(n, ctx.knownNames ?? []));

  return Object.keys(update).length ? update : null;
}

export interface SanityIssue {
  field: NumericField;
  heard: number;
  suggestion: number;
}

/** "7,000 kaha ya 700?" — catch a misheard extra zero before read-back. */
export function sanityCheck(f: Fields, usualRate: number | null): SanityIssue | null {
  if (f.hours !== null && f.hours > MAX_HOURS) {
    const s = f.hours >= 10 ? Math.round(f.hours / 10) : MAX_HOURS;
    return { field: "hours", heard: f.hours, suggestion: s };
  }
  const limit = SANITY_RATE_MULTIPLE * (usualRate ?? STATE_WAGE.rupees_per_day);
  for (const field of ["agreed_rate_inr", "advance_inr", "paid_inr"] as const) {
    const v = f[field];
    if (v !== null && v > limit) return { field, heard: v, suggestion: Math.round(v / 10) };
  }
  return null;
}

/** Reply in English only if the user clearly spoke English; Hindi otherwise. */
export function detectLang(text: string): "hi" | "en" {
  if (/[ऀ-ॿ]/.test(text)) return "hi";
  const norms = tokenize(text).map((t) => t.norm);
  const en = ["i", "worked", "today", "yesterday", "hours", "was", "were", "with", "got", "paid", "agreed", "yes", "correct", "the", "at", "for"];
  const hi = ["aaj", "kal", "ki", "ke", "mila", "tay", "ghante", "haan", "nahi", "bhi", "tha", "the", "kiya", "hai", "sahi"];
  const enScore = norms.filter((n) => en.includes(n)).length;
  const hiScore = norms.filter((n) => hi.includes(n)).length;
  return enScore >= 2 && enScore > hiScore ? "en" : "hi";
}
