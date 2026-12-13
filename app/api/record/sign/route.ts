import { NextResponse } from "next/server";
import { encodeFragment } from "@/lib/signed";
import { baseUrl } from "@/lib/server/origin";
import { allow, clientIp } from "@/lib/server/ratelimit";
import { buildRecord, parseRecordIn } from "@/lib/server/evidence";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Signs a Work Record whose counts the server recomputes from receipts it signed itself.
export async function POST(req: Request) {
  if (!allow(`record:${clientIp(req)}`)) return NextResponse.json({ error: "rate-limited" }, { status: 429 });
  let body: unknown = null;
  try {
    body = await req.json();
  } catch {
    /* validated below */
  }
  const input = parseRecordIn(body);
  if (!input) return NextResponse.json({ error: "bad-request" }, { status: 400 });
  const rec = await buildRecord(input);
  if (!rec) return NextResponse.json({ error: "no-signing" }, { status: 503 });
  return NextResponse.json({ payload: rec.payload, sig: rec.sig, url: `${baseUrl(req)}/v#${encodeFragment(rec.payload, rec.sig)}` });
}
