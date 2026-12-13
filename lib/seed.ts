// Demo data: Sunil Kumar (Beldar), 95 logged days over ~4 months, hash-chained.
import { daysAgo, type Fields } from "./extract";
import { GENESIS_HASH, makeEntry, saveEntries, saveWorker, type Entry, type Worker } from "./ledger";

/** The sentence spoken on stage (also pre-rendered). */
export const DEMO_SENTENCE = "Aaj Rathore ji ki site pe saade aath ghante, saade paanch sau tay, dhai sau advance, Ramesh bhi tha.";

const RATHORE = { employer_name: "Rathore ji", site: "Sector 62", rate: 700 };
const SHARMA = { employer_name: "Sharma ji", site: "Noida Ext", rate: 800 };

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
  if (f.advance_inr) parts.push(`${f.advance_inr} advance mila`);
  if (f.paid_inr) parts.push(`${f.paid_inr} payment mila`);
  if (f.coworkers.length) parts.push(`${f.coworkers.join(" aur ")} bhi ${f.coworkers.length > 1 ? "the" : "tha"}`);
  return parts.join(", ");
}

export function demoFields(now = new Date()): Fields[] {
  const rand = rng(62);
  const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)];
  const crews = [["Ramesh"], ["Pappu"], ["Ramesh", "Pappu"], []];
  const out: Fields[] = [];

  const day = (ago: number, emp: typeof RATHORE, advance: number, incomplete = false): Fields => ({
    date: daysAgo(ago, now),
    employer_name: emp.employer_name,
    site: emp.site,
    hours: incomplete ? null : pick([8, 9, 9, 10]),
    agreed_rate_inr: emp.rate,
    advance_inr: advance || null,
    paid_inr: null,
    coworkers: pick(crews),
  });

  // Current week: 5 days at Rathore ji, only advances so far -> 3,500 earned, 1,100 received, 2,400 owed.
  [6, 5, 4, 2, 1].forEach((ago, i) => out.push(day(ago, RATHORE, [200, 300, 0, 400, 200][i])));

  // 15 older weeks, 6 days each, each week settled in full on its last working day.
  const incompleteDays = new Set(["5-1", "10-3", "13-0"]);
  for (let k = 1; k <= 15; k++) {
    const emp = (k >= 4 && k <= 8) || k >= 12 ? SHARMA : RATHORE;
    const offDay = Math.floor(rand() * 7);
    const week: Fields[] = [];
    for (let d = 6; d >= 0; d--) {
      if (d === offDay) continue;
      week.push(day(7 * k + d, emp, pick([0, 0, 0, 100, 200, 300]), incompleteDays.has(`${k}-${week.length}`)));
    }
    const due = week.reduce((s, f) => s + (f.agreed_rate_inr ?? 0) - (f.advance_inr ?? 0), 0);
    week[week.length - 1].paid_inr = due;
    out.push(...week);
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

export async function buildDemo(now = new Date()): Promise<{ worker: Worker; entries: Entry[] }> {
  const entries: Entry[] = [];
  let prev = GENESIS_HASH;
  for (const f of demoFields(now)) {
    const [y, m, d] = f.date.split("-").map(Number);
    const createdAt = new Date(y, m - 1, d, 19, 30 + Math.floor(Math.random() * 20));
    const e = await makeEntry(f, transcriptFor(f), prev, createdAt);
    entries.push(e);
    prev = e.hash;
  }
  const worker: Worker = { name: "Sunil Kumar", trade: "बेलदार (Beldar)", pin: "1234", created_at: new Date().toISOString(), demo: true };
  return { worker, entries };
}

export async function loadDemo(): Promise<boolean> {
  const { worker, entries } = await buildDemo();
  return saveWorker(worker) && saveEntries(entries);
}
