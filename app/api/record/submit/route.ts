import { NextResponse } from "next/server";
import { allow, clientIp } from "@/lib/server/ratelimit";
import { parseRecordIn, signerPinOk, type RecordIn } from "@/lib/server/evidence";
import { append, readAll, storageAvailable } from "@/lib/server/store";
import type { StoredRecord } from "@/lib/union";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// records.jsonl: submissions for a union check (hashes, receipts and a masked name only) and the signer's decisions.
type Row = { type: "submit"; id: string; at: string; request: RecordIn } | { type: "decision"; id: string; at: string; record: StoredRecord };

export async function POST(req: Request) {
  if (!allow(`submit:${clientIp(req)}`)) return NextResponse.json({ error: "rate-limited" }, { status: 429 });
  let body: { request?: unknown } | null = null;
  try {
    body = await req.json();
  } catch {
    /* validated below */
  }
  const request = parseRecordIn(body?.request);
  if (!request) return NextResponse.json({ error: "bad-request" }, { status: 400 });
  const row: Row = { type: "submit", id: request.id, at: new Date().toISOString(), request: { ...request, signer: null } };
  return NextResponse.json({ ok: true, storage: storageAvailable() && append("records", row) ? "server" : "browser" });
}

/** ?id=<record id>: that record's decision (the random id is the worker's handle). Otherwise the signer's queue, behind the PIN. */
export async function GET(req: Request) {
  const rows = readAll<Row>("records");
  const id = new URL(req.url).searchParams.get("id");
  if (id) {
    const d = rows.filter((r) => r.type === "decision" && r.id === id).pop();
    return NextResponse.json({ decision: d?.type === "decision" ? d.record : null });
  }
  if (!allow(`pin:${clientIp(req)}`, Date.now(), 10)) return NextResponse.json({ error: "rate-limited" }, { status: 429 });
  if (!signerPinOk(req.headers.get("x-signer-pin"))) return NextResponse.json({ error: "pin" }, { status: 401 });
  const decided = new Set(rows.filter((r) => r.type === "decision").map((r) => r.id));
  const pending = new Map<string, Extract<Row, { type: "submit" }>>();
  for (const r of rows) if (r.type === "submit" && !decided.has(r.id)) pending.set(r.id, r);
  return NextResponse.json({
    storage: storageAvailable() ? "server" : "browser",
    items: [...pending.values()].slice(-50).reverse().map((r) => ({ id: r.id, submitted_at: r.at, request: r.request })),
  });
}
