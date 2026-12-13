// Union signer review: the queue of Work Records sent for checking, and the records a signer has re-signed.
// Both live on the worker's phone; a copy of a submission (hashes and counts only) can also go to the server.
import { bandOf, summarizeDays, type DaySummary } from "./bands";
import { checkIntegrity } from "./integrity";
import { newId, type Entry, type Worker } from "./ledger";
import { recordRequest, recordRows } from "./record";
import type { RecordPayload } from "./signed";
import { forProfile, MAIN_PROFILE } from "./profiles";

export interface StoredRecord {
  payload: RecordPayload;
  sig: string;
  url: string;
}

export type RecordRequest = ReturnType<typeof recordRequest>;

export interface Submission {
  id: string;
  submitted_at: string;
  request: RecordRequest;
  /** On-device only, never sent to the server. */
  employers: { name: string; site: string | null; days: number }[];
  /** Up to 3 entry ids whose voice note is on this phone. */
  voice_ids: string[];
  status: "pending" | "approved" | "rejected";
  source: "device" | "server";
}

const KEY = "kaambahi.records.v1";
const QUEUE_KEY = "kaambahi.unionqueue.v1";

function read<T>(key: string): T[] {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "[]") as T[];
  } catch {
    return [];
  }
}

export const loadApproved = (): StoredRecord[] => read<StoredRecord>(KEY);

export function saveApproved(r: StoredRecord): void {
  localStorage.setItem(KEY, JSON.stringify([r, ...loadApproved().filter((x) => x.payload.id !== r.payload.id)].slice(0, 20)));
}

export const loadQueue = (): Submission[] => read<Submission>(QUEUE_KEY);

export function saveSubmission(s: Submission): void {
  localStorage.setItem(QUEUE_KEY, JSON.stringify([s, ...loadQueue().filter((x) => x.id !== s.id)].slice(0, 20)));
}

/** Days by band, saathi and backfilled counts from a request's own receipts (display only; the server recomputes when signing). */
export function requestSummary(req: Pick<RecordRequest, "days">): DaySummary {
  return summarizeDays(
    req.days.map((d) => {
      const yes = (d.saathi ?? []).filter((s) => s.payload?.answer === "yes");
      return { date: d.work_date, band: bandOf(d.work_date, d.receipt?.server_time), saathi: yes.some((s) => !s.payload?.reciprocal), saathiReciprocal: yes.some((s) => s.payload?.reciprocal) };
    }),
  );
}

/** A submission of one profile's record (entries = the whole chain). `pick` chooses which voice notes the signer may play. */
export function buildSubmission(worker: Worker, entries: Entry[], tampered: Set<string>, now = new Date(), pick: <T>(xs: T[], n: number) => T[] = sample, profileId = MAIN_PROFILE): Submission {
  const rows = recordRows(forProfile(entries, profileId), tampered, now);
  const id = newId();
  const employers = new Map<string, { name: string; site: string | null; days: number }>();
  for (const r of rows) {
    const name = r.entry.employer_name ?? "—";
    const v = employers.get(name) ?? { name, site: r.entry.site, days: 0 };
    v.days += r.entry.day_fraction ?? 1;
    v.site ??= r.entry.site;
    employers.set(name, v);
  }
  return {
    id,
    submitted_at: now.toISOString(),
    request: recordRequest(worker, entries, rows, id),
    employers: [...employers.values()],
    voice_ids: pick(rows.filter((r) => r.entry.audio_sha256).map((r) => r.entry.id), 3),
    status: "pending",
    source: "device",
  };
}

function sample<T>(xs: T[], n: number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, n);
}

/** Device queue first; server items this phone does not already hold are added after. */
export function mergeQueue(local: Submission[], server: Submission[]): Submission[] {
  const ids = new Set(local.map((s) => s.id));
  return [...local, ...server.filter((s) => !ids.has(s.id))];
}

/** Queue the worker's record for a union check. The server copy (if storage is on) carries no employer names or voices. */
export async function submitForReview(worker: Worker, entries: Entry[], profileId = MAIN_PROFILE): Promise<Submission> {
  const bad = await checkIntegrity(entries);
  const sub = buildSubmission(worker, entries, new Set(bad.keys()), new Date(), sample, profileId);
  saveSubmission(sub);
  void fetch("/api/record/submit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ request: sub.request }),
    signal: AbortSignal.timeout(5000),
  }).catch(() => undefined);
  return sub;
}

/** The signer's decision for a record this phone submitted, if the server holds one. */
export async function fetchDecision(id: string): Promise<StoredRecord | null> {
  try {
    const r = await fetch(`/api/record/submit?id=${encodeURIComponent(id)}`, { signal: AbortSignal.timeout(5000) });
    if (!r.ok) return null;
    return ((await r.json()) as { decision: StoredRecord | null }).decision;
  } catch {
    return null;
  }
}
