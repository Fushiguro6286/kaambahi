import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { isDemoMode } from "@/lib/env";
import { isLocalhost } from "@/lib/server/origin";
import { parseReceiptIn, signReceipt } from "@/lib/server/evidence";
import { signPayload } from "@/lib/server/sign";
import type { SaathiPayload } from "@/lib/signed";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Demo seed only (demo mode + localhost, else 404): backdated receipts and a saathi's "yes", all signed WITH demo:true
// so none of it can ever pass as a real record.
export async function POST(req: Request) {
  if (!isDemoMode() || !isLocalhost(req)) return new NextResponse(null, { status: 404 });
  let body: { items?: unknown } = {};
  try {
    body = await req.json();
  } catch {
    /* validated below */
  }
  if (!Array.isArray(body.items) || body.items.length > 200) return NextResponse.json({ error: "bad-request" }, { status: 400 });
  const now = Date.now();
  const items = [];
  for (const raw of body.items as Record<string, unknown>[]) {
    const input = parseReceiptIn(raw);
    if (!input) return NextResponse.json({ error: "bad-request" }, { status: 400 });
    const t = typeof raw.server_time === "string" ? Date.parse(raw.server_time) : NaN;
    const serverTime = new Date(Number.isFinite(t) && t <= now ? t : now).toISOString();
    const signed = signReceipt(input, serverTime, true);
    if (!signed) return NextResponse.json({ error: "no-signing" }, { status: 503 });
    let saathi = null;
    if (raw.saathi === true) {
      const payload: SaathiPayload = {
        t: "saathi", token: randomBytes(9).toString("base64url"), worker_pid: input.worker_pid, entry_hash: input.entry_hash,
        work_date: input.work_date, answer: "yes", reciprocal: false, server_time: new Date(Math.min(Date.parse(serverTime) + 30 * 60_000, now)).toISOString(), demo: true,
      };
      const s = signPayload(payload)!;
      saathi = { by: "Ramesh", at: payload.server_time, answer: "yes", key_id: s.key_id, sig: s.sig, payload };
    }
    items.push({ receipt: signed.receipt, saathi });
  }
  return NextResponse.json({ items });
}
