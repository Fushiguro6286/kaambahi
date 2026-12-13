// Saathi (co-worker) confirmation, server side. saathi.jsonl keeps 24 h tokens {first name, date, site, hashes}
// and the signed answers. No wages, no phone numbers, no surnames.
import { randomBytes } from "node:crypto";
import { DATE, HEX64, PID, type SaathiPayload } from "../signed";
import { signPayload } from "./sign";
import { append, readAll } from "./store";

export const TOKEN_HOURS = 24;

export interface TokenRow {
  type: "token";
  token: string;
  worker_first: string;
  work_date: string;
  site: string;
  worker_pid: string;
  entry_hash: string;
  expires_at: string;
}
export interface AnswerRow {
  type: "answer";
  token: string;
  answerer_pid: string | null;
  payload: SaathiPayload;
  key_id: string;
  sig: string;
}
type Row = TokenRow | AnswerRow;

const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, max) : "");

export function parseTokenIn(b: unknown): Omit<TokenRow, "type" | "token" | "expires_at"> | null {
  const o = b as Record<string, unknown>;
  if (!o || typeof o !== "object") return null;
  const worker_first = text(o.worker_first, 30).split(/\s+/)[0] ?? "";
  if (!worker_first || /\d/.test(worker_first)) return null;
  if (typeof o.work_date !== "string" || !DATE.test(o.work_date)) return null;
  if (typeof o.worker_pid !== "string" || !PID.test(o.worker_pid)) return null;
  if (typeof o.entry_hash !== "string" || !HEX64.test(o.entry_hash)) return null;
  return { worker_first, work_date: o.work_date, site: text(o.site, 60) || "—", worker_pid: o.worker_pid, entry_hash: o.entry_hash };
}

export function createToken(input: Omit<TokenRow, "type" | "token" | "expires_at">, now = new Date()): TokenRow | null {
  const row: TokenRow = { type: "token", token: randomBytes(18).toString("base64url"), ...input, expires_at: new Date(now.getTime() + TOKEN_HOURS * 3_600_000).toISOString() };
  return append<Row>("saathi", row) ? row : null;
}

export function tokenState(token: string, now = new Date()): { row: TokenRow; answer: AnswerRow | null; expired: boolean } | null {
  const rows = readAll<Row>("saathi");
  const row = rows.find((r): r is TokenRow => r.type === "token" && r.token === token);
  if (!row) return null;
  const answer = rows.find((r): r is AnswerRow => r.type === "answer" && r.token === token) ?? null;
  return { row, answer, expired: now.toISOString() > row.expires_at };
}

/** A confirms B and B confirms A for the same day: marked reciprocal, and counts for less. */
function isReciprocal(row: TokenRow, answererPid: string | null): boolean {
  if (!answererPid) return false;
  const rows = readAll<Row>("saathi");
  const tokens = new Map(rows.filter((r): r is TokenRow => r.type === "token").map((r) => [r.token, r]));
  return rows.some((r) => {
    if (r.type !== "answer" || r.payload.answer !== "yes" || r.answerer_pid !== row.worker_pid) return false;
    const t = tokens.get(r.token);
    return !!t && t.worker_pid === answererPid && t.work_date === row.work_date;
  });
}

export type AnswerResult = { ok: true; answer: AnswerRow } | { ok: false; error: "unknown" | "expired" | "answered" | "no-signing" | "no-storage" };

export function answerToken(token: string, answer: "yes" | "no", answererPid: string | null, now = new Date()): AnswerResult {
  const st = tokenState(token, now);
  if (!st) return { ok: false, error: "unknown" };
  if (st.answer) return { ok: false, error: "answered" };
  if (st.expired) return { ok: false, error: "expired" };
  const pid = answererPid && PID.test(answererPid) && answererPid !== st.row.worker_pid ? answererPid : null;
  const payload: SaathiPayload = {
    t: "saathi", token, worker_pid: st.row.worker_pid, entry_hash: st.row.entry_hash, work_date: st.row.work_date,
    answer, reciprocal: answer === "yes" && isReciprocal(st.row, pid), server_time: now.toISOString(), demo: false,
  };
  const s = signPayload(payload);
  if (!s) return { ok: false, error: "no-signing" };
  const row: AnswerRow = { type: "answer", token, answerer_pid: pid, payload, key_id: s.key_id, sig: s.sig };
  return append<Row>("saathi", row) ? { ok: true, answer: row } : { ok: false, error: "no-storage" };
}
