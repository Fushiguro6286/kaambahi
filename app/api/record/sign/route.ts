import { NextResponse } from "next/server";
import { encodeFragment } from "@/lib/signed";
import { baseUrl } from "@/lib/server/origin";
import { allow, clientIp } from "@/lib/server/ratelimit";
import { buildRecord, parseRecordIn, signerPinOk } from "@/lib/server/evidence";
import { append } from "@/lib/server/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Signs a Work Record whose counts the server recomputes from receipts it signed itself.
// A signer block (union approval or rejection) needs the signer PIN; the decision is kept in records.jsonl when storage is on.
export async function POST(req: Request) {
  if (!allow(`record:${clientIp(req)}`)) return NextResponse.json({ error: "rate-limited" }, { status: 429 });
  let body: Record<string, unknown> | null = null;
  try {
    body = await req.json();
  } catch {
    /* validated below */
  }
  const input = parseRecordIn(body);
  if (!input) return NextResponse.json({ error: "bad-request" }, { status: 400 });
  if (input.signer) {
    if (!allow(`pin:${clientIp(req)}`, Date.now(), 10)) return NextResponse.json({ error: "rate-limited" }, { status: 429 });
    if (!signerPinOk(body?.signer_pin)) return NextResponse.json({ error: "pin" }, { status: 401 });
  }
  const rec = await buildRecord(input);
  if (!rec) return NextResponse.json({ error: "no-signing" }, { status: 503 });
  const out = { payload: rec.payload, sig: rec.sig, url: `${baseUrl(req)}/v#${encodeFragment(rec.payload, rec.sig)}` };
  if (rec.payload.signer) append("records", { type: "decision", id: rec.payload.id, at: rec.payload.signer.signed_at, record: out });
  return NextResponse.json(out);
}
