// Demo data (every entry demo:true): Sunil Kumar, beldar, Delhi. 98 logged days, hash-chained.
//   Rathore ji, Sector 62: the last 23 working days (17 Nov–12 Dec when "today" is 13 Dec) at ₹550/day;
//     kharchi 2,000, advance 1,000, paid 800 -> ₹8,850 owed. 18 of these days are confirmed by Ramesh.
//   Sharma ji, Noida Ext: the 75 working days before that at ₹750/day, settled every week.
// Receipts are signed by the server as demo receipts: 94 on the same day, 4 backfilled (so 94 count).
// Voice notes on days 47 and 93 come from public/audio/seed/day47.webm and day93.webm when those files exist.
import { daysAgo, type Fields } from "./extract";
import { GENESIS_HASH, makeEntry, saveEntries, saveWorker, sha256Bytes, type Corroboration, type Entry, type Receipt, type Worker } from "./ledger";
import { receiptInput, requestReceipt } from "./receipts";
import { putAudio } from "./audiostore";
import { saveProfiles, setActiveProfile, type Profile } from "./profiles";

/** The sentence spoken on stage (also pre-rendered). */
export const DEMO_SENTENCE = "Aaj Rathore ji ki site pe saade aath ghante, saade paanch sau tay, dhai sau advance, Ramesh bhi tha.";

const RATHORE = { employer_name: "Rathore ji", site: "Sector 62", rate: 550 };
const SHARMA = { employer_name: "Sharma ji", site: "Noida Ext", rate: 750 };
export const SEED_VOICE_DAYS = [47, 93]; // 1-based day numbers
const BACKFILLED = new Set([11, 26, 41, 61]); // 1-based day numbers (Sharma ji period, never day 47)
const INCOMPLETE = new Set([16, 34]); // hours not said: orange on the calendar
const SAATHI_DAYS = 18;
// Sunita (household profile p2, demo PIN 5678): 12 of the Rathore ji days, at her own ₹450, nothing paid yet.
const SUNITA_DAYS = new Set([8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19]); // indexes into Rathore ji's 23 days
export const SUNITA: Profile = { id: "p2", name: "Sunita", trade: "बेलदार (Beldar)", pin: "5678", created_at: "2026-11-01T00:00:00.000Z", demo: true };

/** Per entry: when the server signed it, and whether Ramesh confirmed it. */
export interface SeedPlan {
  server_time: string;
  saathi: boolean;
}

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function transcriptFor(f: Fields): string {
  const parts = [`${f.employer_name} ki site pe`];
  if (f.hours !== null) parts.push(`${f.hours} ghante kaam kiya`);
  if (f.agreed_rate_inr !== null) parts.push(`${f.agreed_rate_inr} tay hua`);
  if (f.kharchi_inr) parts.push(`${f.kharchi_inr} kharchi mili`);
  if (f.advance_inr) parts.push(`${f.advance_inr} advance mila`);
  if (f.paid_inr) parts.push(`${f.paid_inr} payment mila`);
  if (f.coworkers.length) parts.push(`${f.coworkers.join(" aur ")} bhi ${f.coworkers.length > 1 ? "the" : "tha"}`);
  return parts.join(", ");
}

export function demoFields(now = new Date()): Fields[] {
  const rand = rng(62);
  const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)];
  const day = (ago: number, emp: typeof RATHORE, coworkers: string[]): Fields => ({
    date: daysAgo(ago, now),
    employer_name: emp.employer_name,
    site: emp.site,
    hours: pick([8, 9, 9, 10]),
    agreed_rate_inr: emp.rate,
    advance_inr: null,
    kharchi_inr: null,
    paid_inr: null,
    coworkers,
  });

  // Rathore ji: 26 calendar days ending yesterday, 3 days off -> 23 days. Ramesh works with Sunil on all but 5.
  const rathore: Fields[] = [];
  for (let ago = 26; ago >= 1; ago--) if (![20, 13, 6].includes(ago)) rathore.push(day(ago, RATHORE, []));
  rathore.forEach((f, i) => (f.coworkers = [2, 7, 11, 15, 21].includes(i) ? ["Pappu"] : i % 4 === 1 ? ["Ramesh", "Pappu"] : ["Ramesh"]));
  rathore.forEach((f, i) => SUNITA_DAYS.has(i) && f.coworkers.push("Sunita"));
  for (const i of [1, 6, 12, 17]) rathore[i].kharchi_inr = 500; // 2,000
  for (const i of [3, 14]) rathore[i].advance_inr = 500; // 1,000
  rathore[9].paid_inr = 800;

  // Sharma ji: the 75 working days before that, one day off a week, paid in full every 6th working day.
  const sharma: Fields[] = [];
  for (let ago = 27; sharma.length < 75; ago++) if (ago % 7 !== 3) sharma.push(day(ago, SHARMA, pick([["Pappu"], ["Ramesh"], []])));
  sharma.reverse();
  for (let i = 0; i < sharma.length; i++) {
    if (rand() < 0.2) sharma[i].advance_inr = pick([100, 200, 300]);
    if (i % 6 === 5 || i === sharma.length - 1) {
      const from = i - (i % 6);
      sharma[i].paid_inr = sharma.slice(from, i + 1).reduce((s, f) => s + SHARMA.rate - (f.advance_inr ?? 0), 0);
    }
  }

  const all = [...sharma, ...rathore];
  all.forEach((f, i) => INCOMPLETE.has(i + 1) && (f.hours = null));
  return all;
}

const at = (date: string, plusDays: number, hhmmUtc: string) => {
  const t = new Date(`${date}T${hhmmUtc}:00.000Z`);
  t.setUTCDate(t.getUTCDate() + plusDays);
  return t.toISOString();
};

/** audio: 1-based day number -> sha256 of that day's voice note. */
export async function buildDemo(now = new Date(), audio: Record<number, string> = {}): Promise<{ worker: Worker; entries: Entry[]; plan: SeedPlan[] }> {
  const rand = rng(7);
  const entries: Entry[] = [];
  const plan: SeedPlan[] = [];
  let prev = GENESIS_HASH;
  let saathiLeft = SAATHI_DAYS;
  const fields = demoFields(now);
  for (let i = 0; i < fields.length; i++) {
    const f = fields[i];
    const n = i + 1;
    const createdAt = new Date(at(f.date, 0, `14:${String(Math.floor(rand() * 20)).padStart(2, "0")}`)); // ~19:30 IST
    const e = await makeEntry(f, transcriptFor(f), prev, createdAt, { demo: true, seq: entries.length, profile_id: "p1", audio_sha256: audio[n] ?? null });
    entries.push(e);
    prev = e.hash;
    const saathi = f.employer_name === RATHORE.employer_name && f.coworkers.includes("Ramesh") && saathiLeft-- > 0;
    plan.push({ server_time: BACKFILLED.has(n) ? at(f.date, 6, "05:00") : at(f.date, 0, "14:45"), saathi });
    if (f.coworkers.includes("Sunita")) {
      // her own entry, right after his on the same chain
      const sf: Fields = { ...f, agreed_rate_inr: 450, hours: 8, advance_inr: null, kharchi_inr: null, paid_inr: null, coworkers: ["Sunil"] };
      const se = await makeEntry(sf, transcriptFor(sf), prev, new Date(createdAt.getTime() + 60_000), { demo: true, seq: entries.length, profile_id: SUNITA.id });
      entries.push(se);
      prev = se.hash;
      plan.push({ server_time: at(f.date, 0, "14:50"), saathi: false });
    }
  }
  const worker: Worker = { name: "Sunil Kumar", trade: "बेलदार (Beldar)", pin: "1234", created_at: new Date().toISOString(), demo: true };
  return { worker, entries, plan };
}

/** Voice notes shipped in public/audio/seed/, if any: day number -> blob and its hash. */
async function seedAudio(): Promise<Map<number, { blob: Blob; sha: string }>> {
  const out = new Map<number, { blob: Blob; sha: string }>();
  for (const n of SEED_VOICE_DAYS) {
    try {
      const r = await fetch(`/audio/seed/day${n}.webm`);
      if (!r.ok || (r.headers.get("content-type") ?? "").includes("html")) continue; // .webm is served as video/webm
      const blob = await r.blob();
      out.set(n, { blob, sha: await sha256Bytes(new Uint8Array(await blob.arrayBuffer())) });
    } catch {
      /* no clip: that day simply has no voice note */
    }
  }
  return out;
}

/** Server-signed demo receipts and Ramesh's confirmations in one call (localhost demo only), or null. */
async function signDemo(entries: Entry[], plan: SeedPlan[]): Promise<Entry[] | null> {
  try {
    const r = await fetch("/api/demo/seed", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: entries.map((e, i) => ({ ...receiptInput(e, i), ...plan[i] })) }),
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) return null;
    const { items } = (await r.json()) as { items: { receipt: Receipt | null; saathi: Corroboration | null }[] };
    return entries.map((e, i) => ({ ...e, receipt: items[i]?.receipt ?? null, corroborations: items[i]?.saathi ? [items[i].saathi!] : [] }));
  } catch {
    return null;
  }
}

export async function loadDemo(): Promise<boolean> {
  const audio = await seedAudio();
  const { worker, entries, plan } = await buildDemo(new Date(), Object.fromEntries([...audio].map(([n, a]) => [n, a.sha])));
  // saved once, already signed, so a receipt retry elsewhere can never stamp seed days with today's time
  const signed = await signDemo(entries, plan);
  if (!saveWorker(worker) || !saveEntries(signed ?? entries)) return false;
  saveProfiles([SUNITA]);
  setActiveProfile("p1");
  for (const [n, a] of audio) await putAudio(entries[n - 1].id, a.blob);
  // not localhost: plain backdated demo receipts (no saathi), one per day
  if (!signed) await Promise.all(entries.map((e, i) => requestReceipt(e, i, { server_time: plan[i].server_time })));
  return true;
}
