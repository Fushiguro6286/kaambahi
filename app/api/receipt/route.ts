import { NextResponse } from "next/server";
import { isDemoMode } from "@/lib/env";
import { append } from "@/lib/server/store";
import { allow, clientIp } from "@/lib/server/ratelimit";
import { parseReceiptIn, signReceipt } from "@/lib/server/evidence";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Stateless notary: signs {device id, seq, hashes, work date} with the server time. Never names or wages.
export async function POST(req: Request) {
  if (!allow(`receipt:${clientIp(req)}`, Date.now(), 300)) return NextResponse.json({ error: "rate-limited" }, { status: 429 });
  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    /* validated below */
  }
  const input = parseReceiptIn(body);
  if (!input) return NextResponse.json({ error: "bad-request" }, { status: 400 });

  // Demo seed only: a backdated receipt, signed WITH demo:true so it can never pass as a real one.
  const now = new Date();
  let serverTime = now.toISOString();
  const demo = body.demo === true;
  if (demo) {
    if (!isDemoMode()) return NextResponse.json({ error: "demo-off" }, { status: 403 });
    const t = typeof body.server_time === "string" ? Date.parse(body.server_time) : NaN;
    if (Number.isFinite(t) && t <= now.getTime()) serverTime = new Date(t).toISOString();
  }
  const signed = signReceipt(input, serverTime, demo);
  if (!signed) return NextResponse.json({ error: "no-signing" }, { status: 503 });
  append("notary", { ...signed.payload, key_id: signed.receipt.key_id, sig: signed.receipt.sig });
  return NextResponse.json(signed.receipt);
}
