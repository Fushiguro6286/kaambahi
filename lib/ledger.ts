// Ledger storage (browser localStorage), SHA-256 hash chain, settlement and totals.
import { RECORD_WINDOW_DAYS, STORAGE_KEYS } from "./config";
import { daysAgo, type Fields } from "./extract";
import { canonical } from "./canonical";
import type { SaathiPayload } from "./signed";
import { activeProfileId } from "./profiles";

export interface Worker {
  name: string;
  trade: string;
  pin: string;
  created_at: string;
  demo?: boolean;
  consented_at?: string; // first-run spoken consent (the demo seed skips it)
}

export type EntryStatus = "complete" | "incomplete" | "unparsed" | "void";
export type EntryKind = "work" | "vaada" | "note";
export type Extractor = "rules" | "llm" | "both" | "tap";

/** Server receipt: proves the entry hash existed at server_time. Not part of the hash. */
export interface Receipt {
  server_time: string;
  key_id: string;
  sig: string;
  dev_pub?: { x: string; y: string }; // dev key only: /v shows a warning
  demo?: boolean; // backdated demo receipt (signed as demo; never counts as real)
}

export interface Corroboration {
  by: string; // saathi first name
  at: string; // server time
  answer: "yes" | "no";
  reciprocal?: boolean; // A confirms B and B confirms A: counts for less
  key_id?: string;
  sig?: string;
  payload?: SaathiPayload; // the server-signed answer
}

export interface Entry extends Fields {
  id: string;
  created_at: string; // device time
  transcript: string;
  status: EntryStatus;
  prev_hash: string;
  hash: string;
  // v2 (canonical hash). Entries without v use the original hash payload and still verify.
  v?: 2;
  seq?: number;
  profile_id?: string;
  extractor?: Extractor;
  audio_sha256?: string | null;
  supersedes_id?: string | null;
  kind?: EntryKind;
  demo?: boolean;
  note?: string; // vaada / note text
  receipt?: Receipt | null;
  corroborations?: Corroboration[];
}

export type EntryExtra = Pick<Entry, "audio_sha256" | "extractor" | "supersedes_id" | "kind" | "demo" | "note" | "profile_id"> & {
  status?: EntryStatus;
};

export const GENESIS_HASH = "0".repeat(64);

// ---------- storage (always wrapped: private mode / quota / SSR) ----------
function read<T>(key: string, fallback: T): T {
  try {
    if (typeof window === "undefined") return fallback;
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export const loadWorker = () => read<Worker | null>(STORAGE_KEYS.worker, null);
export const saveWorker = (w: Worker) => write(STORAGE_KEYS.worker, w);
export const loadEntries = () => read<Entry[]>(STORAGE_KEYS.entries, []);
export const saveEntries = (e: Entry[]) => write(STORAGE_KEYS.entries, e);

export function clearAll(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEYS.worker);
    window.localStorage.removeItem(STORAGE_KEYS.entries);
  } catch {
    /* nothing to clear */
  }
}

// ---------- hashing ----------
export async function sha256Hex(text: string): Promise<string> {
  return sha256Bytes(new TextEncoder().encode(text));
}

export async function sha256Bytes(bytes: Uint8Array): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (subtle) {
    const buf = await subtle.digest("SHA-256", bytes as Uint8Array<ArrayBuffer>);
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  return sha256Fallback(bytes); // crypto.subtle is missing on plain-http LAN addresses
}

/** Minimal pure-JS SHA-256 used only when Web Crypto is unavailable. */
export function sha256Fallback(bytes: Uint8Array): string {
  const K: number[] = [];
  const H: number[] = [];
  let n = 2;
  while (K.length < 64) {
    let prime = true;
    for (let d = 2; d * d <= n; d++) if (n % d === 0) prime = false;
    if (prime) {
      if (H.length < 8) H.push((Math.pow(n, 1 / 2) * 2 ** 32) | 0);
      K.push((Math.pow(n, 1 / 3) * 2 ** 32) | 0);
    }
    n++;
  }
  const len = bytes.length;
  const padded = new Uint8Array(((len + 9 + 63) >> 6) << 6);
  padded.set(bytes);
  padded[len] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor((len * 8) / 2 ** 32));
  view.setUint32(padded.length - 4, (len * 8) >>> 0);
  const rotr = (x: number, r: number) => (x >>> r) | (x << (32 - r));
  const w = new Array<number>(64);
  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    [a, b, c, d, e, f, g, h].forEach((v, i) => (H[i] = (H[i] + v) | 0));
  }
  return H.map((v) => (v >>> 0).toString(16).padStart(8, "0")).join("");
}

function hashPayloadV1(e: Omit<Entry, "hash">): string {
  // fixed key order so the same entry always hashes the same
  return JSON.stringify([
    e.id, e.created_at, e.date, e.employer_name, e.site, e.hours, e.agreed_rate_inr,
    e.advance_inr, e.paid_inr, e.coworkers, e.transcript, e.status, e.prev_hash,
  ]);
}

const paise = (r: number | null | undefined) => (r === null || r === undefined ? null : Math.round(r * 100));
const x10 = (h: number | null | undefined) => (h === null || h === undefined ? null : Math.round(h * 10));

/** The hashed fields of a v2 entry, integers only: money in paise, hours x10. */
export function canonicalFields(e: Omit<Entry, "hash">): Record<string, unknown> {
  return {
    v: 2,
    id: e.id,
    seq: e.seq ?? null,
    profile_id: e.profile_id ?? null,
    work_date: e.date,
    device_time: e.created_at,
    employer: e.employer_name,
    site: e.site,
    mukadam: e.mukadam ?? null,
    coworkers: e.coworkers,
    day_fraction_x10: x10(e.day_fraction ?? 1),
    hours_x10: x10(e.hours),
    overtime_hours_x10: x10(e.overtime_hours),
    rate_paise: paise(e.agreed_rate_inr),
    kharchi_paise: paise(e.kharchi_inr),
    advance_paise: paise(e.advance_inr),
    paid_paise: paise(e.paid_inr),
    transcript: e.transcript,
    extractor: e.extractor ?? null,
    status: e.status,
    supersedes_id: e.supersedes_id ?? null,
    kind: e.kind ?? "work",
    note: e.note ?? null,
    demo: !!e.demo,
  };
}

export function entryHash(e: Omit<Entry, "hash">): Promise<string> {
  if (e.v !== 2) return sha256Hex(hashPayloadV1(e));
  return sha256Hex(canonical(canonicalFields(e)) + e.prev_hash + (e.audio_sha256 ?? ""));
}

export function statusOf(f: Fields): EntryStatus {
  return (f.hours !== null || f.day_fraction === 0.5) && f.agreed_rate_inr !== null ? "complete" : "incomplete";
}

export function newId(): string {
  const rnd = globalThis.crypto?.getRandomValues ? [...globalThis.crypto.getRandomValues(new Uint8Array(6))].map((b) => b.toString(36)).join("") : Math.random().toString(36).slice(2, 10);
  return Date.now().toString(36) + rnd;
}

export async function makeEntry(fields: Fields, transcript: string, prevHash: string, createdAt = new Date(), extra: EntryExtra & { seq?: number } = {}): Promise<Entry> {
  const { status, ...rest } = extra;
  const base: Omit<Entry, "hash"> = {
    ...fields,
    id: newId(),
    created_at: createdAt.toISOString(),
    transcript,
    status: status ?? statusOf(fields),
    prev_hash: prevHash,
    v: 2,
    kind: "work",
    profile_id: "p1",
    ...rest,
    audio_sha256: rest.audio_sha256 ?? null,
    receipt: null,
    corroborations: [],
  };
  return { ...base, hash: await entryHash(base) };
}

/** Append to the chain and persist. Returns the saved entry, or null if storage failed. */
export async function addEntry(fields: Fields, transcript: string, extra: EntryExtra = {}): Promise<Entry | null> {
  const entries = loadEntries();
  const prev = entries.length ? entries[entries.length - 1].hash : GENESIS_HASH;
  // saved to the open household profile unless the caller names one
  const entry = await makeEntry(fields, transcript, prev, new Date(), { profile_id: activeProfileId(), ...extra, seq: entries.length });
  return saveEntries([...entries, entry]) ? entry : null;
}

/** Attach data that is not part of the hash (receipt, saathi confirmations). */
export function patchEntry(id: string, patch: Partial<Pick<Entry, "receipt" | "corroborations">>): Entry[] {
  const entries = loadEntries().map((e) => (e.id === id ? { ...e, ...patch } : e));
  saveEntries(entries);
  return entries;
}

/** Undo = a void entry that supersedes the target (append-only; nothing is ever edited). */
export function voidFields(target: Entry): Fields {
  return { date: target.date, employer_name: target.employer_name, site: target.site, hours: null, agreed_rate_inr: null, advance_inr: null, paid_inr: null, coworkers: [] };
}

/** Index of the first broken link, or -1 if the whole chain is intact. */
export async function verifyChain(entries: Entry[]): Promise<number> {
  const bad = await brokenEntries(entries);
  return bad.length ? bad[0] : -1;
}

/** Every entry whose own hash or link is wrong (an edited row, or a row after a removed one). */
export async function brokenEntries(entries: Entry[]): Promise<number[]> {
  const out: number[] = [];
  let prev = GENESIS_HASH;
  for (let i = 0; i < entries.length; i++) {
    const { hash, ...rest } = entries[i]; // receipt / corroborations are attached later and never hashed
    if (rest.prev_hash !== prev || (await entryHash(rest)) !== hash) out.push(i);
    prev = hash;
  }
  return out;
}

/** Entries that still count: not void, not superseded by a later entry. */
export function live(entries: Entry[]): Entry[] {
  const superseded = new Set(entries.map((e) => e.supersedes_id).filter(Boolean));
  return entries.filter((e) => e.status !== "void" && !superseded.has(e.id));
}

/** Work days only (no vaada / note, no unparsed audio). */
export const workEntries = (entries: Entry[]) => live(entries).filter((e) => (e.kind ?? "work") === "work" && e.status !== "unparsed");

/** Day's pay: rate x day fraction, plus overtime at the plain hourly rate (rate / 8). Not a legal overtime amount. */
export function earnedOf(e: Fields): number {
  const rate = e.agreed_rate_inr ?? 0;
  return Math.round(rate * (e.day_fraction ?? 1) + (e.overtime_hours ?? 0) * (rate / 8));
}

export const receivedOf = (e: Fields) => (e.kharchi_inr ?? 0) + (e.advance_inr ?? 0) + (e.paid_inr ?? 0);

// ---------- money ----------
/**
 * FIFO settlement per employer: advances/payments pay off the oldest unpaid days first.
 * Returns the amount still unpaid for each entry id.
 */
export function settle(entries: Entry[]): Map<string, number> {
  const remaining = new Map<string, number>();
  const byEmployer = new Map<string, Entry[]>();
  for (const e of workEntries(entries)) {
    const k = e.employer_name ?? "?";
    byEmployer.set(k, [...(byEmployer.get(k) ?? []), e]);
  }
  for (const list of byEmployer.values()) {
    list.sort((a, b) => a.date.localeCompare(b.date) || a.created_at.localeCompare(b.created_at));
    const queue: string[] = [];
    let credit = 0;
    for (const e of list) {
      let rem = earnedOf(e);
      const take = Math.min(credit, rem);
      credit -= take;
      rem -= take;
      remaining.set(e.id, rem);
      if (rem > 0) queue.push(e.id);
      let money = receivedOf(e);
      while (money > 0 && queue.length) {
        const id = queue[0];
        const r = remaining.get(id)!;
        const pay = Math.min(money, r);
        remaining.set(id, r - pay);
        money -= pay;
        if (r - pay === 0) queue.shift();
      }
      credit += money;
    }
  }
  return remaining;
}

export type DayStatus = "paid" | "owed" | "incomplete" | "none";

export function dayStatuses(entries: Entry[]): Map<string, DayStatus> {
  const rem = settle(entries);
  const out = new Map<string, DayStatus>();
  for (const e of live(entries).filter((x) => (x.kind ?? "work") === "work")) {
    const prev = out.get(e.date);
    const s: DayStatus = e.status === "incomplete" || e.status === "unparsed" ? "incomplete" : (rem.get(e.id) ?? 0) > 0 ? "owed" : "paid";
    // worst status wins for a day with several entries
    const rank = { none: 0, paid: 1, owed: 2, incomplete: 3 };
    if (!prev || rank[s] > rank[prev]) out.set(e.date, s);
  }
  return out;
}

export interface Totals {
  days: number;
  earned: number;
  received: number;
  owed: number;
}

export function totals(entries: Entry[]): Totals {
  const rem = settle(entries);
  const work = workEntries(entries);
  return {
    days: new Set(work.map((e) => e.date)).size,
    earned: work.reduce((s, e) => s + earnedOf(e), 0),
    received: work.reduce((s, e) => s + receivedOf(e), 0),
    owed: [...rem.values()].reduce((s, v) => s + v, 0),
  };
}

export interface Balance {
  employer: string;
  days: number;
  earned: number;
  kharchi: number;
  advance: number;
  paid: number;
  baaki: number; // earned - kharchi - advance - paid
}

/** Per-employer balance, largest baaki first. */
export function balances(entries: Entry[]): Balance[] {
  const by = new Map<string, Balance>();
  for (const e of workEntries(entries)) {
    const k = e.employer_name ?? "?";
    const b = by.get(k) ?? { employer: k, days: 0, earned: 0, kharchi: 0, advance: 0, paid: 0, baaki: 0 };
    b.days += e.day_fraction ?? 1;
    b.earned += earnedOf(e);
    b.kharchi += e.kharchi_inr ?? 0;
    b.advance += e.advance_inr ?? 0;
    b.paid += e.paid_inr ?? 0;
    b.baaki = b.earned - b.kharchi - b.advance - b.paid;
    by.set(k, b);
  }
  return [...by.values()].sort((a, b) => b.baaki - a.baaki);
}

// ---------- helpers fed back into the extractor ----------
export function knownNames(entries: Entry[]): string[] {
  const names = new Set<string>();
  for (const e of workEntries(entries)) {
    if (e.status !== "complete") continue;
    if (e.employer_name) names.add(e.employer_name);
    e.coworkers.forEach((c) => names.add(c));
  }
  return [...names];
}

export function siteFor(entries: Entry[], employer: string): string | null {
  for (let i = entries.length - 1; i >= 0; i--) if (entries[i].employer_name === employer && entries[i].site) return entries[i].site;
  return null;
}

export function usualRate(entries: Entry[]): number | null {
  const rates = workEntries(entries).map((e) => e.agreed_rate_inr).filter((r): r is number => r !== null).sort((a, b) => a - b);
  return rates.length ? rates[Math.floor(rates.length / 2)] : null;
}

export function entriesInWindow(entries: Entry[], days: number, now = new Date()): Entry[] {
  const from = daysAgo(days - 1, now);
  const to = daysAgo(0, now);
  return workEntries(entries).filter((e) => e.date >= from && e.date <= to);
}

export function recordEntries(entries: Entry[], now = new Date()): Entry[] {
  return entriesInWindow(entries, RECORD_WINDOW_DAYS, now).sort((a, b) => a.date.localeCompare(b.date));
}

export function loggedDays(entries: Entry[], now = new Date()): number {
  return new Set(recordEntries(entries, now).map((e) => e.date)).size;
}
