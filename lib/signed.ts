// Signed payload shapes shared by the server (signing) and the browser (/v, ledger re-checks), plus WebCrypto verify.
import { b64urlDecode, b64urlEncode, canonical, fromUtf8, utf8 } from "./canonical";
import { PUBKEYS } from "./pubkeys";
import type { Band } from "./bands";

export interface DevPub {
  x: string;
  y: string;
}

/** What a receipt signs. No names, no wages: only hashes, a random device id and the work date. */
export interface ReceiptPayload {
  t: "receipt";
  worker_pid: string;
  seq: number;
  entry_hash: string;
  prev_hash: string;
  audio_sha256: string | null;
  work_date: string;
  server_time: string;
  demo: boolean;
}

export interface SignerBlock {
  name: string;
  org: string;
  reg_no: string;
  decision: "approved" | "rejected";
  reason: string;
  signed_at: string;
}

export interface RecordPayload {
  t: "record";
  id: string;
  worker_masked: string;
  trade: string;
  state: string;
  from: string;
  to: string;
  days_by_band: Record<Band, number>;
  qualifying: number;
  saathi_confirmed: number;
  chain_head: string;
  receipts_count: number;
  demo: boolean;
  signer: SignerBlock | null;
  issued_at: string;
  key_id: string;
  dev_pub: DevPub | null;
}

export interface SaathiPayload {
  t: "saathi";
  token: string;
  worker_pid: string;
  entry_hash: string;
  work_date: string;
  answer: "yes" | "no";
  reciprocal: boolean;
  server_time: string;
  demo: boolean;
}

export const HEX64 = /^[0-9a-f]{64}$/;
export const DATE = /^\d{4}-\d{2}-\d{2}$/;
export const PID = /^[A-Za-z0-9_-]{8,64}$/;

export async function keyIdOf(pub: DevPub): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", utf8(`${pub.x}.${pub.y}`) as Uint8Array<ArrayBuffer>);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 16);
}

export type KeyTrust = "trusted" | "dev" | "unknown";

/** Find the public key for key_id: a committed key, or (with a warning) an embedded dev key whose id matches. */
export async function resolveKey(key_id: string, dev_pub: DevPub | null | undefined): Promise<{ pub: DevPub; trust: KeyTrust } | null> {
  const known = PUBKEYS.find((k) => k.key_id === key_id);
  if (known) return { pub: known, trust: "trusted" };
  if (dev_pub && (await keyIdOf(dev_pub)) === key_id) return { pub: dev_pub, trust: "dev" };
  return null;
}

/** ECDSA P-256 / SHA-256 over the exact bytes, signature in raw r||s (IEEE-P1363). */
export async function verifyBytes(pub: DevPub, bytes: Uint8Array, sig: Uint8Array): Promise<boolean> {
  try {
    const key = await crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", x: pub.x, y: pub.y, ext: true }, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    return await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, sig as Uint8Array<ArrayBuffer>, bytes as Uint8Array<ArrayBuffer>);
  } catch {
    return false;
  }
}

// ---------- QR fragment: /v#<b64url(canonical payload)>.<b64url(sig)> ----------
export function encodeFragment(payload: RecordPayload, sig: string): string {
  return `${b64urlEncode(utf8(canonical(payload)))}.${sig}`;
}

export type VerifyResult =
  | { ok: true; payload: RecordPayload; trust: KeyTrust }
  | { ok: false; reason: "format" | "unknown-key" | "signature"; payload?: RecordPayload };

export async function verifyFragment(fragment: string): Promise<VerifyResult> {
  const [p, s] = fragment.replace(/^#/, "").split(".");
  if (!p || !s) return { ok: false, reason: "format" };
  let bytes: Uint8Array;
  let payload: RecordPayload;
  let sig: Uint8Array;
  try {
    bytes = b64urlDecode(p);
    sig = b64urlDecode(s);
    payload = JSON.parse(fromUtf8(bytes)) as RecordPayload;
    if (payload.t !== "record" || canonical(payload) !== fromUtf8(bytes)) return { ok: false, reason: "format" };
  } catch {
    return { ok: false, reason: "format" };
  }
  const key = await resolveKey(payload.key_id, payload.dev_pub);
  if (!key) return { ok: false, reason: "unknown-key", payload };
  if (!(await verifyBytes(key.pub, bytes, sig))) return { ok: false, reason: "signature", payload };
  return { ok: true, payload, trust: key.trust };
}

/** Check a stored receipt against the entry it claims to cover (ledger re-check on load). */
export async function verifyReceipt(p: Omit<ReceiptPayload, "t" | "server_time" | "demo">, r: { server_time: string; key_id: string; sig: string; dev_pub?: DevPub; demo?: boolean }): Promise<boolean> {
  const key = await resolveKey(r.key_id, r.dev_pub);
  if (!key) return false;
  const payload: ReceiptPayload = { t: "receipt", ...p, server_time: r.server_time, demo: !!r.demo };
  return verifyBytes(key.pub, utf8(canonical(payload)), b64urlDecode(r.sig));
}
