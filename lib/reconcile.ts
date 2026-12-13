// "Hisaab milao": what the contractor says, compared with the worker's own ledger. Rules only, no audio kept.
import { classifyNumbers, DATE_UNIT, daysAgo, explicitDate as dayOfMonth, isoDate, MONTHS, WEEKDAYS } from "./extract";
import { findNumbers, formatINR as n, tokenize, type Token } from "./numbers";
import { balances, workEntries, type Entry } from "./ledger";
import { BAND_LABEL, bandOf, type Band } from "./bands";
import { explicitDate, type Line } from "./phrases";

export type Stance = "agree" | "partial" | "deny" | "refuse" | "unclear";

export interface Claim {
  days: number | null;
  half_days: number | null;
  rate: number | null;
  paid_total: number | null;
  kharchi_total: number | null;
  advance_total: number | null;
  kharchi_cut: boolean; // "kharchi kaata" with no amount: they count the kharchi the ledger has
  disputed_dates: string[]; // "9 tareekh ko nahi aaya"
  promise_date: string | null;
  promise_text: Line | null; // "शुक्रवार तक", "दिवाली के बाद"
  stance: Stance;
}

const NEG = new Set(["nahi", "nahin", "nai", "na"]);
const DAY_WORDS = new Set(["din", "days", "day", "dihadi", "dihaadi"]);
const HALF = new Set(["aadha", "aadhe", "half"]);
const PROMISE = /(unga|ungi|oonga|oongi|enge|ega|egi|ूंगा|ूँगा|ूंगी|ेंगे|ेगा|ेगी)$/u;
const AGLE = new Set(["agle", "agla", "next", "अगले", "अगला"]);
const WEEK = new Set(["hafte", "hafta", "week"]);
const MONTH = new Set(["mahine", "mahina", "month"]);
const KAATA = new Set(["kaata", "kata", "kaati", "kaate", "kati", "kaat", "काटा", "काटी", "काटे"]);
const AFTER = new Set(["baad", "bad", "बाद"]);
const FESTIVALS: Record<string, Line> = {
  diwali: { hi: "दिवाली", en: "Diwali" }, deewali: { hi: "दिवाली", en: "Diwali" }, divali: { hi: "दिवाली", en: "Diwali" },
  दिवाली: { hi: "दिवाली", en: "Diwali" }, दीवाली: { hi: "दिवाली", en: "Diwali" },
  holi: { hi: "होली", en: "Holi" }, होली: { hi: "होली", en: "Holi" },
  chhath: { hi: "छठ", en: "Chhath" }, छठ: { hi: "छठ", en: "Chhath" },
  eid: { hi: "ईद", en: "Eid" }, ईद: { hi: "ईद", en: "Eid" },
};
const HI_WEEKDAY = ["रविवार", "सोमवार", "मंगलवार", "बुधवार", "गुरुवार", "शुक्रवार", "शनिवार"];
const EN_WEEKDAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const has = (norms: string[], words: string[] | Set<string>) => norms.some((w) => (words instanceof Set ? words.has(w) : words.includes(w)));

/** Dates said as "9 tareekh", "9 aur 10 tareekh", "9 December": token indexes and ISO dates. */
function saidDates(tokens: Token[], now: Date): { idx: number[]; date: string }[] {
  const out: { idx: number[]; date: string }[] = [];
  tokens.forEach((t, i) => {
    if (!DATE_UNIT.has(t.norm) && MONTHS[t.norm] === undefined) return;
    const month = MONTHS[t.norm] ?? null;
    for (let j = i - 1; j >= 0; j--) {
      const w = tokens[j].norm;
      if (w === "aur" || w === "or" || w === "and") continue;
      if (!/^\d{1,2}$/.test(w)) break;
      const date = dayOfMonth(Number(w), month, now);
      if (date) out.push({ idx: [j, i], date });
    }
  });
  return out;
}

/** The next date on this day of the month (today or later). */
function nextDayOfMonth(day: number, now: Date): string | null {
  if (day < 1 || day > 31) return null;
  const d = new Date(now.getFullYear(), now.getMonth(), day);
  if (d.getDate() !== day) return null;
  if (isoDate(d) < isoDate(now)) d.setMonth(d.getMonth() + 1);
  return d.getDate() === day ? isoDate(d) : null;
}

function findPromise(tokens: Token[], norms: string[], now: Date, dates: { idx: number[]; date: string }[]): { date: string | null; text: Line } | null {
  const verb = norms.findIndex((w, i) => w.length >= 4 && PROMISE.test(w) && !NEG.has(norms[i - 1] ?? ""));
  if (verb < 0) return null;
  for (let i = 0; i < norms.length; i++) {
    const w = norms[i];
    if (WEEKDAYS[w] !== undefined) {
      const ahead = (WEEKDAYS[w] - now.getDay() + 7) % 7 || 7;
      return { date: daysAgo(-ahead, now), text: { hi: `${HI_WEEKDAY[WEEKDAYS[w]]} तक`, en: `by ${EN_WEEKDAY[WEEKDAYS[w]]}` } };
    }
    if (AGLE.has(w) && WEEK.has(norms[i + 1] ?? "")) return { date: daysAgo(-7, now), text: { hi: "अगले हफ्ते", en: "next week" } };
    if (AGLE.has(w) && MONTH.has(norms[i + 1] ?? "")) return { date: null, text: { hi: "अगले महीने", en: "next month" } };
    if (FESTIVALS[w] && has(norms.slice(i + 1, i + 4), AFTER)) return { date: null, text: { hi: `${FESTIVALS[w].hi} के बाद`, en: `after ${FESTIVALS[w].en}` } };
    if (w === "kal") return { date: daysAgo(-1, now), text: { hi: "कल तक", en: "by tomorrow" } };
    if (w === "parso" || w === "parson") return { date: daysAgo(-2, now), text: { hi: "परसों तक", en: "in two days" } };
    if (/^\d{1,2}$/.test(w) && DATE_UNIT.has(norms[i + 1] ?? "") && !dates.some((d) => d.idx.includes(i) && isDisputed(norms, d.idx))) {
      const date = nextDayOfMonth(Number(w), now);
      if (date) return { date, text: { hi: `${w} तारीख तक`, en: `by the ${w}th` } };
    }
  }
  return { date: null, text: { hi: "बाद में", en: "later" } };
}

/** "9 tareekh ko nahi aaya": a "nahi" close after (or just before) the date. */
const isDisputed = (norms: string[], idx: number[]) =>
  has(norms.slice(Math.max(0, idx[0] - 2), idx[idx.length - 1] + 5), NEG) && !norms.slice(idx[idx.length - 1] + 1, idx[idx.length - 1] + 5).some((w) => PROMISE.test(w));

export function extractClaim(text: string, now = new Date()): Claim {
  const tokens = tokenize(text);
  const norms = tokens.map((t) => t.norm);
  const dates = saidDates(tokens, now);
  const dateIdx = new Set(dates.flatMap((d) => d.idx));

  const claim: Claim = {
    days: null, half_days: null, rate: null, paid_total: null, kharchi_total: null, advance_total: null,
    kharchi_cut: false, disputed_dates: [], promise_date: null, promise_text: null, stance: "unclear",
  };

  const spans = findNumbers(tokens).filter((s) => !dateIdx.has(s.start));
  const money = spans.filter((s) => {
    const next = norms[s.end];
    if (HALF.has(next ?? "") && DAY_WORDS.has(norms[s.end + 1] ?? "")) return void (claim.half_days = (claim.half_days ?? 0) + s.value);
    if (DAY_WORDS.has(next ?? "")) return void (claim.days = (claim.days ?? 0) + s.value);
    return true;
  });
  // "kharchi kaata" with no number just before it says kharchi was deducted; it is not a cue for some other number.
  const cut = new Set(norms.flatMap((w, i) => (/^kharch/.test(w) && KAATA.has(norms[i + 1] ?? "") && !spans.some((s) => s.end === i) ? [i] : [])));
  const cueTokens = tokens.map((t, i) => (cut.has(i) ? { ...t, norm: "_" } : t));
  const leftovers: number[] = [];
  for (const { span, cat } of classifyNumbers(cueTokens, money)) {
    if (cat === "agreed_rate_inr") claim.rate ??= span.value;
    else if (cat === "kharchi_inr") claim.kharchi_total ??= span.value;
    else if (cat === "advance_inr") claim.advance_total ??= span.value;
    else if (cat === "paid_inr") claim.paid_total ??= span.value;
    else if (span.value >= 100) leftovers.push(span.value);
  }
  // "6,000" on its own, with no cue, is what they say they gave.
  if (claim.paid_total === null && leftovers.length) claim.paid_total = leftovers[0];
  claim.kharchi_cut = cut.size > 0 && claim.kharchi_total === null;

  claim.disputed_dates = dates.filter((d) => isDisputed(norms, d.idx)).map((d) => d.date);
  const promise = findPromise(tokens, norms, now, dates);
  if (promise) {
    claim.promise_date = promise.date;
    claim.promise_text = promise.text;
  }

  const said = claim.days !== null || claim.half_days !== null || claim.rate !== null || claim.paid_total !== null ||
    claim.kharchi_total !== null || claim.advance_total !== null || claim.disputed_dates.length > 0;
  const deny = has(norms, ["kaun", "कौन", "jhooth", "jhoot", "झूठ"]) ||
    (has(norms, NEG) && has(norms, ["jaanta", "janta", "pehchanta", "pehchaanta", "जानता", "पहचानता"])) ||
    (has(norms, NEG) && has(norms, ["baaki"]) && has(norms, ["koi", "kuch", "कोई", "कुछ"]));
  const refuse = (has(norms, NEG) && has(norms, ["paise", "paisa", "paisaa", "पैसे", "पैसा"])) ||
    norms.some((w, i) => NEG.has(w) && PROMISE.test(norms[i + 1] ?? ""));
  claim.stance = deny ? "deny" : refuse && !promise ? "refuse" : said ? "partial" : promise || has(norms, ["haan", "theek", "sahi"]) ? "agree" : "unclear";
  return claim;
}

// ---------- comparison with the ledger ----------
export interface Side {
  days: number | null;
  rate: number | null;
  received: number | null;
  baaki: number | null;
}

export interface CompareRow {
  label: Line;
  mine: number | null;
  theirs: number | null;
  diff: number | null; // mine - theirs (for "received": theirs - mine)
  money: boolean;
}

export interface Disputed {
  date: string;
  band: Band | null; // null: not in my ledger either
  saathi: string[];
}

export interface Comparison {
  employer: string;
  mine: Required<{ [K in keyof Side]: number }>;
  theirs: Side;
  rows: CompareRow[];
  sameDay: number;
  saathi: { name: string; days: number }[];
  disputed: Disputed[];
  agrees: boolean;
  speech: Line[]; // two lines at most
}

const mode = (xs: number[]) => {
  const c = new Map<number, number>();
  xs.forEach((x) => c.set(x, (c.get(x) ?? 0) + 1));
  return [...c.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
};

export function compareClaim(claim: Claim, entries: Entry[], employer: string): Comparison {
  const b = balances(entries).find((x) => x.employer === employer) ?? { employer, days: 0, earned: 0, kharchi: 0, advance: 0, paid: 0, baaki: 0 };
  const mineEntries = workEntries(entries).filter((e) => e.employer_name === employer);
  const myRate = mode(mineEntries.map((e) => e.agreed_rate_inr).filter((r): r is number => r !== null)) ?? 0;
  const mine = { days: b.days, rate: myRate, received: b.kharchi + b.advance + b.paid, baaki: b.baaki };

  const claimDays = claim.days === null && claim.half_days === null ? null : (claim.days ?? 0) + 0.5 * (claim.half_days ?? 0);
  // Whatever they did not mention, they did not dispute: it stays as the ledger has it.
  const perDay = claim.rate ?? (b.days ? b.earned / b.days : 0);
  const earned = claimDays === null && claim.rate === null ? b.earned : Math.round((claimDays ?? b.days) * perDay);
  const lump = claim.paid_total !== null && claim.kharchi_total === null && claim.advance_total === null;
  // shortcut: a lone "6,000 diye" is read as everything they handed over; upgrade when the LLM fills the claim.
  const received = lump
    ? claim.paid_total! + (claim.kharchi_cut ? b.kharchi : 0)
    : (claim.kharchi_total ?? b.kharchi) + (claim.advance_total ?? b.advance) + (claim.paid_total ?? b.paid);
  const saidMoney = claim.paid_total !== null || claim.kharchi_total !== null || claim.advance_total !== null;
  const changed = claimDays !== null || claim.rate !== null || saidMoney;
  const theirs: Side = { days: claimDays, rate: claim.rate, received: saidMoney ? received : null, baaki: changed ? earned - received : null };

  const diff = (a: number, t: number | null) => (t === null ? null : a - t);
  const rows: CompareRow[] = [
    { label: { hi: "दिन", en: "Days" }, mine: mine.days, theirs: theirs.days, diff: diff(mine.days, theirs.days), money: false },
    { label: { hi: "रेट", en: "Rate" }, mine: mine.rate, theirs: theirs.rate, diff: diff(mine.rate, theirs.rate), money: true },
    { label: { hi: "मिला", en: "Received" }, mine: mine.received, theirs: theirs.received, diff: theirs.received === null ? null : theirs.received - mine.received, money: true },
    { label: { hi: "बाकी", en: "Owed" }, mine: mine.baaki, theirs: theirs.baaki, diff: diff(mine.baaki, theirs.baaki), money: true },
  ];

  const band = (e: Entry) => bandOf(e.date, e.receipt?.server_time);
  const yes = (e: Entry) => (e.corroborations ?? []).filter((c) => c.answer === "yes" && !c.reciprocal).map((c) => c.by);
  const sameDay = new Set(mineEntries.filter((e) => band(e) === "same_day").map((e) => e.date)).size;
  const bySaathi = new Map<string, Set<string>>();
  mineEntries.forEach((e) => yes(e).forEach((name) => bySaathi.set(name, (bySaathi.get(name) ?? new Set()).add(e.date))));
  const saathi = [...bySaathi.entries()].map(([name, d]) => ({ name, days: d.size })).sort((a, b2) => b2.days - a.days);

  const disputed: Disputed[] = claim.disputed_dates.map((date) => {
    const hit = mineEntries.filter((e) => e.date === date);
    if (!hit.length) return { date, band: null, saathi: [] };
    const best = hit.map(band).sort((x, y) => rank[y] - rank[x])[0];
    return { date, band: best, saathi: [...new Set(hit.flatMap(yes))] };
  });

  const agrees = rows.every((r) => !r.diff) && disputed.every((d) => d.band === null) && (claim.stance === "agree" || claim.stance === "partial");
  return { employer, mine, theirs, rows, sameDay, saathi, disputed, agrees, speech: speech(claim, mine, theirs, sameDay, saathi, disputed, agrees) };
}

/** "उसी दिन दर्ज", "देर से दर्ज", "बाद में लिखा", "रसीद बाकी" */
export const bandWords = (b: Band) => (b === "same_day" || b === "late" ? `${BAND_LABEL[b].hi} दर्ज` : BAND_LABEL[b].hi);

const rank: Record<Band, number> = { same_day: 3, late: 2, backfilled: 1, pending: 0 };

function speech(
  claim: Claim, mine: Comparison["mine"], theirs: Side, sameDay: number, saathi: Comparison["saathi"], disputed: Disputed[], agrees: boolean,
): Line[] {
  const top = saathi[0];
  const evidence: Line = {
    hi: `${n(sameDay)} दिन उसी दिन दर्ज${top ? `, ${n(top.days)} दिन ${top.name} ने पुष्टि की` : ""}।`,
    en: `${n(sameDay)} days recorded the same day${top ? `, ${n(top.days)} days confirmed by ${top.name}` : ""}.`,
  };
  const d = disputed.find((x) => x.band) ?? disputed[0];
  const second: Line = !d
    ? evidence
    : d.band
      ? {
          hi: `${explicitDate(d.date, "hi")} आपके रिकॉर्ड में है — ${bandWords(d.band)}${d.saathi.length ? `, ${d.saathi.join(", ")} ने पुष्टि की` : ""}।`,
          en: `${explicitDate(d.date, "en")} is in your record — ${BAND_LABEL[d.band].en}${d.saathi.length ? `, confirmed by ${d.saathi.join(", ")}` : ""}.`,
        }
      : { hi: `${explicitDate(d.date, "hi")} आपके रिकॉर्ड में भी नहीं है।`, en: `${explicitDate(d.date, "en")} is not in your record either.` };

  if (claim.stance === "deny") return [{ hi: "वे हिसाब नहीं मान रहे।", en: "They do not accept the account." }, evidence];
  if (claim.stance === "refuse")
    return [{ hi: `वे कह रहे पैसे नहीं हैं। आपके ${n(mine.baaki)} बाकी हैं।`, en: `They say they have no money. ${n(mine.baaki)} is owed to you.` }, evidence];
  const owedGap = theirs.baaki === null ? 0 : Math.abs(mine.baaki - theirs.baaki);
  if (theirs.days !== null && theirs.days !== mine.days) {
    const gap = Math.abs(mine.days - theirs.days);
    return [
      {
        hi: `आपके ${n(mine.days)} दिन दर्ज हैं, वे ${n(theirs.days)} बोल रहे — ${n(gap)} दिन${owedGap ? ` और ${n(owedGap)} रुपये` : ""} का फ़र्क।`,
        en: `You have ${n(mine.days)} days recorded, they say ${n(theirs.days)} — ${n(gap)} days${owedGap ? ` and ${n(owedGap)} rupees` : ""} apart.`,
      },
      second,
    ];
  }
  if (owedGap)
    return [
      { hi: `आपके हिसाब से ${n(mine.baaki)} बाकी, वे ${n(theirs.baaki!)} बोल रहे — ${n(owedGap)} का फ़र्क।`, en: `Your record says ${n(mine.baaki)} owed, they say ${n(theirs.baaki!)} — ${n(owedGap)} apart.` },
      second,
    ];
  if (agrees || !disputed.length) return [{ hi: `हिसाब मिल गया: ${n(mine.baaki)} बाकी।`, en: `The accounts match: ${n(mine.baaki)} owed.` }, second];
  return [{ hi: "वे कुछ दिन नहीं मान रहे।", en: "They dispute some days." }, second];
}

/** "वादा: शुक्रवार तक ₹8,850 · Rathore ji" — saved as a signed kind:"vaada" note. */
export function vaadaNote(claim: Claim, cmp: Comparison): string | null {
  if (!claim.promise_text) return null;
  const amount = cmp.theirs.baaki ?? cmp.mine.baaki;
  return `वादा · Vaada: ${claim.promise_text.hi} ₹${n(Math.max(0, amount))} · ${cmp.employer}${claim.promise_date ? ` (${claim.promise_date})` : ""}`;
}
