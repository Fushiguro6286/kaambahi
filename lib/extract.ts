// Rule-based extractor for spoken work notes (Hindi / Hinglish with Bhojpuri words; Roman or Devanagari).
import { findNumbers, tokenize, type NumberSpan, type Token } from "./numbers";
import { MAX_HOURS, SANITY_RATE_MULTIPLE } from "./config";
import { STATE_WAGE } from "./wage";

export interface Fields {
  date: string; // YYYY-MM-DD (IST, the worker's own day)
  employer_name: string | null;
  site: string | null;
  hours: number | null;
  agreed_rate_inr: number | null;
  advance_inr: number | null;
  paid_inr: number | null;
  coworkers: string[];
  // added later; optional so entries saved by older versions still load
  day_fraction?: number; // 1 or 0.5 ("aadha din")
  overtime_hours?: number | null;
  kharchi_inr?: number | null;
  mukadam?: string | null;
}

export type NumericField = "hours" | "overtime_hours" | "agreed_rate_inr" | "advance_inr" | "kharchi_inr" | "paid_inr";
export const NUMERIC_FIELDS: NumericField[] = ["hours", "overtime_hours", "agreed_rate_inr", "advance_inr", "kharchi_inr", "paid_inr"];
export const MONEY_FIELDS: NumericField[] = ["agreed_rate_inr", "advance_inr", "kharchi_inr", "paid_inr"];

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
export const WEEKDAYS: Record<string, number> = {
  ravivar: 0, itwar: 0, itvaar: 0, sunday: 0, somvar: 1, somwar: 1, monday: 1, mangalvar: 2, mangalwar: 2, tuesday: 2,
  budhvar: 3, budhwar: 3, wednesday: 3, guruvar: 4, guruwar: 4, brihaspativar: 4, thursday: 4,
  shukravar: 5, shukrawar: 5, friday: 5, shanivar: 6, shaniwar: 6, saturday: 6,
};
export const MONTHS: Record<string, number> = {};
["january|jan", "february|feb", "march|mar", "april|apr", "may", "june|jun", "july|jul", "august|aug", "september|sep|sept",
  "october|oct", "november|nov", "december|dec|disambar"].forEach((m, i) => m.split("|").forEach((w) => (MONTHS[w] = i)));
export const DATE_UNIT = new Set(["tareekh", "tarikh", "tarik", "taarikh", "date"]);

/** Future talk ("kal aaunga", "de dunga") is a promise, not a log. */
const FUTURE = /(unga|ungi|oonga|oongi|enge|egi|ega|ूंगा|ूँगा|ूंगी|ेंगे|ेगा|ेगी)$/u;
export const isFutureTalk = (tokens: Token[]) => tokens.some((t) => FUTURE.test(t.norm) && t.norm.length > 4);

interface DateHit {
  date: string;
  future: boolean;
  used: Set<number>; // token indexes that belong to the date (not money / hours)
}

/** Most recent date (today or earlier) with this day-of-month and optional month. */
export function explicitDate(day: number, month: number | null, now: Date): string | null {
  if (day < 1 || day > 31) return null;
  const d = new Date(now.getFullYear(), month ?? now.getMonth(), day);
  if (d.getDate() !== day) return null;
  if (d > now) month === null ? d.setMonth(d.getMonth() - 1) : d.setFullYear(d.getFullYear() - 1);
  return isoDate(d);
}

export function findDate(tokens: Token[], now: Date): DateHit | null {
  for (let i = 0; i < tokens.length; i++) {
    const n = tokens[i].norm;
    const next = tokens[i + 1]?.norm;
    // "13 tareekh", "13 December", "१३ दिसंबर"
    if (/^\d{1,2}$/.test(n) && next && (DATE_UNIT.has(next) || MONTHS[next] !== undefined)) {
      const date = explicitDate(Number(n), MONTHS[next] ?? null, now);
      if (date) return { date, future: false, used: new Set([i, i + 1]) };
    }
    // "December 13"
    if (MONTHS[n] !== undefined && next && /^\d{1,2}$/.test(next)) {
      const date = explicitDate(Number(next), MONTHS[n], now);
      if (date) return { date, future: false, used: new Set([i, i + 1]) };
    }
    // "pichhle somvar", "somvar ko"
    if (WEEKDAYS[n] !== undefined) {
      const back = (now.getDay() - WEEKDAYS[n] + 7) % 7;
      const last = tokens[i - 1]?.norm;
      const ago = back === 0 && (last === "pichhle" || last === "pichhla" || last === "last") ? 7 : back;
      return { date: daysAgo(ago, now), future: false, used: new Set([i]) };
    }
  }
  for (let i = 0; i < tokens.length; i++) {
    const ago = DATE_WORDS[tokens[i].norm];
    if (ago === undefined) continue;
    // "kal" is tomorrow when the verb is future: "kal aaunga".
    if (tokens[i].norm === "kal" && isFutureTalk(tokens)) return { date: daysAgo(-1, now), future: true, used: new Set([i]) };
    return { date: daysAgo(ago, now), future: false, used: new Set([i]) };
  }
  return null;
}

// ---------- keyword classification of numbers ----------
const HOURS_KW = new Set(["ghante", "ghanta", "ghanton", "hour", "hours", "hrs", "hr", "ganta", "gante"]);
const OVERTIME_KW = new Set(["overtime", "ot", "ovartime", "extra"]);
const ADVANCE_KW = new Set(["advance", "adwans", "advans", "edvance", "agrim", "pehle", "pahle", "peshgi"]);
const KHARCHI_KW = new Set(["kharchi", "kharcha", "kharchee", "kharchii", "khurchi", "kharch"]);
const RATE_KW = new Set(["tay", "tey", "tai", "taya", "rate", "dihadi", "dihaadi", "mazdoori", "majdoori", "mazduri", "fix", "fixed", "rozana", "roz"]);
const PAID_KW = new Set(["mila", "mile", "mili", "diye", "diya", "di", "payment", "paid", "pement", "bhugtan"]);
const MONEY_KW = new Set(["rupaye", "rupay", "rupee", "rupees", "rs", "rupya", "rupiya", "rupaiya"]);

const PRIORITY: NumericField[] = ["overtime_hours", "hours", "advance_inr", "kharchi_inr", "agreed_rate_inr", "paid_inr"];

function categoryOf(norm: string): NumericField | null {
  if (OVERTIME_KW.has(norm)) return "overtime_hours";
  if (HOURS_KW.has(norm)) return "hours";
  if (ADVANCE_KW.has(norm)) return "advance_inr";
  if (KHARCHI_KW.has(norm)) return "kharchi_inr";
  if (RATE_KW.has(norm)) return "agreed_rate_inr";
  if (PAID_KW.has(norm)) return "paid_inr";
  return null;
}

interface CueGroup {
  start: number;
  end: number; // inclusive
  cats: NumericField[];
  money: boolean;
}

/** Contiguous cue words that belong together: "rupaye" with anything, "ghante overtime", "advance mila". */
function cueGroups(tokens: Token[]): CueGroup[] {
  const groups: CueGroup[] = [];
  tokens.forEach((t, k) => {
    const cat = categoryOf(t.norm);
    const money = MONEY_KW.has(t.norm);
    if (!cat && !money) return;
    const last = groups[groups.length - 1];
    const chains =
      last && last.end === k - 1 &&
      (money || last.money || PAID_KW.has(t.norm) || (cat === "overtime_hours" && last.cats.includes("hours")));
    if (chains) {
      last.end = k;
      if (cat) last.cats.push(cat);
      last.money ||= money;
    } else groups.push({ start: k, end: k, cats: cat ? [cat] : [], money });
  });
  return groups;
}

/**
 * Give every cue group one number. Adjacent numbers win; with numbers on both sides the speaker's own habit in this
 * sentence decides ("rate 600, kharchi 200" is prefix; "700 tay, 200 advance" is postfix, the Hindi default).
 */
export function classifyNumbers(tokens: Token[], spans: NumberSpan[]): { span: NumberSpan; cat: NumericField | null; money: boolean }[] {
  const groups = cueGroups(tokens);
  const spanEndingAt = (k: number) => spans.findIndex((s) => s.end - 1 === k);
  const spanStartingAt = (k: number) => spans.findIndex((s) => s.start === k);
  let prefix = 0;
  let postfix = 0;
  for (const g of groups) {
    if (g.cats.length === 1 && g.cats[0] === "hours") continue; // "8 ghante" says nothing about the speaker's habit
    const before = spanEndingAt(g.start - 1) >= 0;
    const after = spanStartingAt(g.end + 1) >= 0;
    if (before && !after) postfix++;
    if (after && !before) prefix++;
  }
  const prefixStyle = prefix > postfix;

  const cats = spans.map(() => new Set<NumericField>());
  const money = spans.map(() => false);
  for (const g of groups) {
    const before = spanEndingAt(g.start - 1);
    const after = spanStartingAt(g.end + 1);
    let best = before >= 0 && after >= 0 ? (prefixStyle ? after : before) : before >= 0 ? before : after;
    if (best < 0) {
      let bestDist = Infinity;
      spans.forEach((s, idx) => {
        const isAfter = s.start > g.end;
        const dist = isAfter ? s.start - g.end + (prefixStyle ? 0 : 0.5) : s.end > g.start ? Infinity : g.start - (s.end - 1) + (prefixStyle ? 0.5 : 0);
        if (dist < bestDist) {
          bestDist = dist;
          best = idx;
        }
      });
      if (bestDist > 4) best = -1;
    }
    if (best < 0) continue;
    g.cats.forEach((c) => cats[best].add(c));
    if (g.money) money[best] = true;
  }
  return spans.map((span, i) => ({ span, cat: PRIORITY.find((c) => cats[i].has(c)) ?? null, money: money[i] }));
}

// ---------- names ----------
const STOP = new Set([
  "aaj", "kal", "parso", "parson", "main", "mai", "maine", "mein", "me", "hum", "humne", "ne", "ko", "se", "pe", "par",
  "aur", "or", "and", "tha", "the", "thi", "thaa", "kaam", "kam", "kiya", "kiye", "kari", "kia", "ki", "ke", "ka", "ji",
  "site", "sait", "yahan", "yaha", "ghar", "bhi", "saath", "sath", "hua", "hue", "hai", "hain", "wala", "wali", "wale",
  "is", "us", "din", "today", "mera", "meri", "mere", "naam", "haan", "nahi", "sahi", "theek", "liye", "aaya", "aaye",
  "tak", "sector", "ek", "do", "ab", "fir", "phir", "bhai", "log", "sab", "was", "were", "with", "at", "i",
  "thekedar", "mukadam", "through", "zariye", "dwara", "aadha", "half", "day", "pichhle", "pichhla", "last",
  ...HOURS_KW, ...OVERTIME_KW, ...ADVANCE_KW, ...KHARCHI_KW, ...RATE_KW, ...PAID_KW, ...MONEY_KW, ...DATE_UNIT,
  ...Object.keys(WEEKDAYS), ...Object.keys(MONTHS),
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

export function jaroWinkler(a: string, b: string): number {
  if (a === b) return 1;
  if (!a.length || !b.length) return 0;
  const window = Math.max(0, Math.floor(Math.max(a.length, b.length) / 2) - 1);
  const aHit = new Array<boolean>(a.length).fill(false);
  const bHit = new Array<boolean>(b.length).fill(false);
  let matches = 0;
  for (let i = 0; i < a.length; i++) {
    for (let j = Math.max(0, i - window); j < Math.min(b.length, i + window + 1); j++) {
      if (bHit[j] || a[i] !== b[j]) continue;
      aHit[i] = bHit[j] = true;
      matches++;
      break;
    }
  }
  if (!matches) return 0;
  let t = 0;
  for (let i = 0, j = 0; i < a.length; i++) {
    if (!aHit[i]) continue;
    while (!bHit[j]) j++;
    if (a[i] !== b[j++]) t++;
  }
  const jaro = (matches / a.length + matches / b.length + (matches - t / 2) / matches) / 3;
  let prefix = 0;
  while (prefix < 4 && a[prefix] === b[prefix]) prefix++;
  return jaro + prefix * 0.1 * (1 - jaro);
}

export const NAME_MATCH = 0.88;

/** Fuzzy-match a heard name against names from past confirmed entries (Jaro-Winkler >= 0.88 on a phonetic key). */
export function matchKnownName(name: string, known: string[]): string | null {
  const key = phoneticKey(name.replace(/\s+(ji|जी)$/iu, ""));
  if (key.length < 2) return null;
  let best: string | null = null;
  let bestScore = NAME_MATCH;
  for (const k of known) {
    const kk = phoneticKey(k.replace(/\s+(ji|जी)$/iu, ""));
    if (!kk || Math.min(kk.length, key.length) / Math.max(kk.length, key.length) < 0.7) continue; // "Ram" is not "Ramesh"
    const score = jaroWinkler(key, kk);
    if (score >= bestScore) {
      best = k;
      bestScore = score;
    }
  }
  return best;
}

/** Up to two name tokens going left from j, plus a trailing "ji". */
function nameBefore(tokens: Token[], j: number): string | null {
  let ji: Token | null = null;
  if (tokens[j]?.norm === "ji") ji = tokens[j--];
  const parts: string[] = [];
  while (parts.length < 2 && isNameToken(tokens[j])) parts.unshift(titleCase(tokens[j--].raw));
  return parts.length ? parts.join(" ") + (ji ? ` ${ji.raw === "जी" ? "जी" : "ji"}` : "") : null;
}

function findEmployer(tokens: Token[]): string | null {
  for (let i = 0; i < tokens.length; i++) {
    const n = tokens[i].norm;
    // "thekedar Rathore (ji)"
    if (n === "thekedar" || n === "malik" || n === "maalik") {
      const parts: string[] = [];
      let j = i + 1;
      while (parts.length < 2 && isNameToken(tokens[j])) parts.push(titleCase(tokens[j++].raw));
      if (parts.length) return parts.join(" ") + (tokens[j]?.norm === "ji" ? ` ${tokens[j].raw === "जी" ? "जी" : "ji"}` : "");
    }
    if (i === 0) continue;
    const prev = tokens[i - 1].norm;
    const isSite = (n === "site" || n === "sait" || n === "saait") && (prev === "ki" || prev === "ke");
    const isPlace = (n === "yahan" || n === "yaha" || n === "ghar") && prev === "ke";
    if (!isSite && !isPlace) continue;
    const name = nameBefore(tokens, i - 2);
    if (name) return name;
  }
  return null;
}

/** "Pappu ke through", "Pappu ke zariye", "mukadam Pappu". */
function findMukadam(tokens: Token[]): string | null {
  for (let i = 0; i < tokens.length; i++) {
    const n = tokens[i].norm;
    if ((n === "through" || n === "zariye" || n === "dwara") && tokens[i - 1]?.norm === "ke") {
      const name = nameBefore(tokens, i - 2);
      if (name) return name;
    }
    if (n === "mukadam" && isNameToken(tokens[i + 1])) return titleCase(tokens[i + 1].raw);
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

const isHalfDay = (tokens: Token[]) =>
  tokens.some((t, i) => (t.norm === "aadha" || t.norm === "half") && ["din", "day", "dihadi"].includes(tokens[i + 1]?.norm ?? ""));

function normaliseName(name: string, known: string[]): string {
  return matchKnownName(name, known) ?? name;
}

/** Number spans that are not part of a date or a sector name. */
function moneySpans(tokens: Token[], skip: Set<number>): NumberSpan[] {
  return findNumbers(tokens).filter((s) => ![...Array(s.end - s.start).keys()].some((k) => skip.has(s.start + k)));
}

// ---------- main extractor ----------
export function extract(text: string, ctx: ExtractContext = {}): Fields {
  const now = ctx.now ?? new Date();
  const known = ctx.knownNames ?? [];
  const tokens = tokenize(text);
  const sector = findSectorSite(tokens);
  const date = findDate(tokens, now);
  const skip = new Set(date?.used ?? []);
  if (sector) skip.add(sector.index);
  const spans = moneySpans(tokens, skip);

  const fields: Fields = {
    date: date?.date ?? isoDate(now),
    employer_name: null,
    site: sector?.site ?? null,
    hours: null,
    agreed_rate_inr: null,
    advance_inr: null,
    paid_inr: null,
    coworkers: [],
    day_fraction: isHalfDay(tokens) ? 0.5 : 1,
    overtime_hours: null,
    kharchi_inr: null,
    mukadam: null,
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
  const mukadam = findMukadam(tokens);
  if (mukadam) fields.mukadam = normaliseName(mukadam, known);
  fields.coworkers = findCoworkers(tokens).map((n) => normaliseName(n, known));
  return fields;
}

/** True when nothing at all was understood (no number, no name). Two of these in a row save the audio as UNPARSED. */
export function isEmptyExtraction(f: Fields): boolean {
  return NUMERIC_FIELDS.every((k) => f[k] === null || f[k] === undefined) && !f.employer_name && !f.coworkers.length && f.day_fraction !== 0.5;
}

// ---------- confirmation answers, corrections ----------
const YES = new Set(["haan", "ha", "han", "haa", "haanji", "sahi", "theek", "thik", "yes", "yeah", "ok", "okay", "bilkul", "correct", "right", "हम्म", "hyan", "hya"]);
const NO = new Set(["nahi", "nahin", "nai", "na", "galat", "no", "nope", "wrong", "mat"]);
const CANCEL = new Set(["ruko", "cancel", "chhodo", "chodo", "chhod", "rehne", "rahne", "band", "stop"]);
const FILLER = new Set(["tha", "thi", "the", "hai", "ji", "rupaye", "nahi", "na", "haan", "arre", "are", "bas", "to", "toh"]);

export type Answer = "yes" | "no" | "cancel";

export function classifyAnswer(text: string): Answer | null {
  const norms = tokenize(text).map((t) => t.norm);
  if (norms.some((n) => CANCEL.has(n))) return "cancel";
  if (norms.some((n) => NO.has(n))) return "no";
  if (norms.some((n) => YES.has(n))) return "yes";
  return null;
}

/** "teen sau tha", "nahi, 300": a single number with no field cue. Returns the number, else null. */
export function bareNumber(text: string): number | null {
  const tokens = tokenize(text);
  const spans = findNumbers(tokens);
  if (spans.length !== 1) return null;
  const covered = new Set<number>();
  for (let k = spans[0].start; k < spans[0].end; k++) covered.add(k);
  return tokens.every((t, i) => covered.has(i) || FILLER.has(t.norm)) ? spans[0].value : null;
}

/**
 * Parse a correction like "700 nahi 750", "ghante 8", "nahi, 750", "Sharma ji ki site".
 * defaultSlot: the read-back clip that was playing when the worker pressed the mic; a bare number goes there.
 * Returns only the fields that change, or null if nothing usable was heard.
 */
export function parseCorrection(text: string, current: Fields, ctx: ExtractContext = {}, defaultSlot?: NumericField | null): Partial<Fields> | null {
  const tokens = tokenize(text);
  const date = findDate(tokens, ctx.now ?? new Date());
  const spans = moneySpans(tokens, new Set(date?.used ?? []));
  const update: Partial<Fields> = {};

  // "A nahi B": replace whichever field currently holds A.
  if (spans.length >= 2) {
    const [a, b] = spans;
    const between = tokens.slice(a.end, b.start).map((t) => t.norm);
    if (between.some((n) => NO.has(n))) {
      const field = NUMERIC_FIELDS.find((f) => current[f] === a.value) ?? defaultSlot;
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
    update[defaultSlot ?? (n <= MAX_HOURS && current.hours !== n ? "hours" : "agreed_rate_inr")] = n;
  }

  if (date && date.date !== current.date) update.date = date.date;
  if (isHalfDay(tokens)) update.day_fraction = 0.5;
  const employer = findEmployer(tokens);
  if (employer) update.employer_name = normaliseName(employer, ctx.knownNames ?? []);
  const coworkers = findCoworkers(tokens);
  if (coworkers.length) update.coworkers = coworkers.map((n) => normaliseName(n, ctx.knownNames ?? []));

  return Object.keys(update).length ? update : null;
}

export interface SanityIssue {
  field: NumericField | "date";
  heard: number;
  suggestion: number;
}

/** "7,000 kaha ya 700?" — catch a misheard extra zero, too many hours or a future date before read-back. */
export function sanityCheck(f: Fields, usualRate: number | null, now = new Date()): SanityIssue | null {
  if (f.date > isoDate(now)) return { field: "date", heard: 0, suggestion: 0 };
  if (f.hours !== null && f.hours > MAX_HOURS) {
    const s = f.hours >= 10 ? Math.round(f.hours / 10) : MAX_HOURS;
    return { field: "hours", heard: f.hours, suggestion: s };
  }
  const limit = SANITY_RATE_MULTIPLE * (usualRate ?? STATE_WAGE.rupees_per_day);
  for (const field of MONEY_FIELDS) {
    const v = f[field];
    if (v !== null && v !== undefined && v > limit) return { field, heard: v, suggestion: Math.round(v / 10) };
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
