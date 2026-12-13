// Server-side evidence: sign receipts, and build Work Records from receipts this server signed itself.
import { canonical, b64urlDecode, utf8 } from "../canonical";
import { bandOf, summarizeDays, type DayEvidence } from "../bands";
import { DATE, HEX64, PID, verifyBytes, type DevPub, type ReceiptPayload, type RecordPayload, type SaathiPayload, type SignerBlock } from "../signed";
import { PUBKEYS } from "../pubkeys";
import { currentKeyId, currentPublicKey, devPublicKey, signPayload, trustsKey } from "./sign";
import { env } from "../env";

export const DEMO_SIGNER_PIN = "4321";

/** A signer block is accepted only with the signer PIN (SIGNER_PIN, or the demo PIN when unset). */
export function signerPinOk(pin: unknown): boolean {
  return typeof pin === "string" && pin === (env("SIGNER_PIN") ?? DEMO_SIGNER_PIN);
}

export interface ReceiptIn {
  worker_pid: string;
  seq: number;
  entry_hash: string;
  prev_hash: string;
  audio_sha256: string | null;
  work_date: string;
}

export interface SignedReceipt {
  server_time: string;
  key_id: string;
  sig: string;
  dev_pub?: DevPub;
  demo?: boolean;
}

/** Validate an untrusted receipt request. Only hashes, a random id, a sequence number and a date are accepted. */
export function parseReceiptIn(b: unknown): ReceiptIn | null {
  const o = b as Record<string, unknown>;
  if (!o || typeof o !== "object") return null;
  const audio = o.audio_sha256 ?? null;
  if (typeof o.worker_pid !== "string" || !PID.test(o.worker_pid)) return null;
  if (!Number.isSafeInteger(o.seq) || (o.seq as number) < 0) return null;
  if (typeof o.entry_hash !== "string" || !HEX64.test(o.entry_hash)) return null;
  if (typeof o.prev_hash !== "string" || !HEX64.test(o.prev_hash)) return null;
  if (audio !== null && (typeof audio !== "string" || !HEX64.test(audio))) return null;
  if (typeof o.work_date !== "string" || !DATE.test(o.work_date)) return null;
  return { worker_pid: o.worker_pid, seq: o.seq as number, entry_hash: o.entry_hash, prev_hash: o.prev_hash, audio_sha256: audio as string | null, work_date: o.work_date };
}

export function signReceipt(r: ReceiptIn, serverTime: string, demo: boolean): { payload: ReceiptPayload; receipt: SignedReceipt } | null {
  const payload: ReceiptPayload = { t: "receipt", ...r, server_time: serverTime, demo };
  const s = signPayload(payload);
  if (!s) return null;
  const dev = devPublicKey();
  return { payload, receipt: { server_time: serverTime, key_id: s.key_id, sig: s.sig, ...(dev ? { dev_pub: { x: dev.x, y: dev.y } } : {}), ...(demo ? { demo } : {}) } };
}

function pubFor(key_id: string): DevPub | null {
  if (!trustsKey(key_id)) return null;
  const cur = currentPublicKey();
  if (cur && key_id === currentKeyId()) return { x: cur.x, y: cur.y };
  return PUBKEYS.find((k) => k.key_id === key_id) ?? null;
}

/** True only for a signature by a key this server trusts (a phone cannot bring its own key). */
export async function serverSigned(payload: unknown, key_id: string, sig: string): Promise<boolean> {
  const pub = pubFor(key_id);
  if (!pub) return false;
  try {
    return await verifyBytes(pub, utf8(canonical(payload)), b64urlDecode(sig));
  } catch {
    return false;
  }
}

export interface RecordDayIn extends ReceiptIn {
  receipt: SignedReceipt | null;
  saathi?: { payload: SaathiPayload; key_id: string; sig: string }[];
}

export interface RecordIn {
  id: string;
  worker_masked: string;
  trade: string;
  state: string;
  chain_head: string;
  demo: boolean;
  days: RecordDayIn[];
  signer?: SignerBlock | null;
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export function parseRecordIn(b: unknown): RecordIn | null {
  const o = b as Record<string, unknown>;
  if (!o || typeof o !== "object" || !Array.isArray(o.days) || o.days.length > 400) return null;
  if (typeof o.chain_head !== "string" || !HEX64.test(o.chain_head)) return null;
  const days: RecordDayIn[] = [];
  for (const d of o.days as Record<string, unknown>[]) {
    const r = parseReceiptIn(d);
    if (!r) return null;
    const rc = d.receipt as SignedReceipt | null;
    const receipt = rc && typeof rc.sig === "string" && typeof rc.key_id === "string" && typeof rc.server_time === "string" ? rc : null;
    const saathi = Array.isArray(d.saathi) ? (d.saathi as RecordDayIn["saathi"])!.slice(0, 5) : [];
    days.push({ ...r, receipt, saathi });
  }
  let signer: SignerBlock | null = null;
  const s = o.signer as Record<string, unknown> | null | undefined;
  if (s && typeof s === "object") {
    signer = {
      name: str(s.name, 80),
      org: str(s.org, 120),
      reg_no: str(s.reg_no, 60),
      decision: s.decision === "rejected" ? "rejected" : "approved",
      reason: str(s.reason, 2000),
      signed_at: new Date().toISOString(),
    };
    if (!signer.name || !signer.org) return null;
  }
  return {
    id: str(o.id, 40) || "rec",
    worker_masked: str(o.worker_masked, 60),
    trade: str(o.trade, 60),
    state: str(o.state, 40),
    chain_head: o.chain_head,
    demo: o.demo === true,
    days,
    signer,
  };
}

/** Recompute every count from receipts and saathi answers this server signed. The phone's own claims are not used. */
export async function buildRecord(r: RecordIn, now = new Date()): Promise<{ payload: RecordPayload; sig: string } | null> {
  const evidence: DayEvidence[] = [];
  let receipts = 0;
  let demo = r.demo;
  for (const d of r.days) {
    let band = bandOf(d.work_date, null);
    if (d.receipt) {
      const payload: ReceiptPayload = {
        t: "receipt", worker_pid: d.worker_pid, seq: d.seq, entry_hash: d.entry_hash, prev_hash: d.prev_hash,
        audio_sha256: d.audio_sha256, work_date: d.work_date, server_time: d.receipt.server_time, demo: !!d.receipt.demo,
      };
      if (await serverSigned(payload, d.receipt.key_id, d.receipt.sig)) {
        receipts++;
        band = bandOf(d.work_date, d.receipt.server_time);
        demo ||= !!d.receipt.demo;
      }
    }
    let saathi = false;
    let reciprocal = false;
    for (const s of d.saathi ?? []) {
      const p = s.payload;
      if (p?.t !== "saathi" || p.entry_hash !== d.entry_hash || p.answer !== "yes") continue;
      if (!(await serverSigned(p, s.key_id, s.sig))) continue;
      demo ||= !!p.demo;
      if (p.reciprocal) reciprocal = true;
      else saathi = true;
    }
    evidence.push({ date: d.work_date, band, saathi, saathiReciprocal: reciprocal && !saathi });
  }
  const sum = summarizeDays(evidence);
  const dates = evidence.map((e) => e.date).sort();
  if (!currentKeyId()) return null;
  const dev = devPublicKey();
  const payload: RecordPayload = {
    t: "record",
    id: r.id,
    worker_masked: r.worker_masked,
    trade: r.trade,
    state: r.state,
    from: dates[0] ?? "",
    to: dates[dates.length - 1] ?? "",
    days_by_band: sum.days_by_band,
    qualifying: sum.qualifying,
    saathi_confirmed: sum.saathi_confirmed,
    chain_head: r.chain_head,
    receipts_count: receipts,
    demo,
    signer: r.signer ?? null,
    issued_at: now.toISOString(),
    key_id: currentKeyId(),
    dev_pub: dev ? { x: dev.x, y: dev.y } : null,
  };
  const s = signPayload(payload);
  return s ? { payload, sig: s.sig } : null;
}
