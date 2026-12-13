import { NextResponse } from "next/server";
import { allow, clientIp } from "@/lib/server/ratelimit";
import { createToken, parseTokenIn, tokenState } from "@/lib/server/saathi";
import { storageAvailable } from "@/lib/server/store";
import { baseUrl } from "@/lib/server/origin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// POST: the worker asks a saathi to confirm a day -> a 24 h token and the /s#<token> link for the QR.
export async function POST(req: Request) {
  if (!allow(`saathi:${clientIp(req)}`)) return NextResponse.json({ error: "rate-limited" }, { status: 429 });
  if (!storageAvailable()) return NextResponse.json({ error: "no-storage", storage: "browser" }, { status: 503 });
  let body: unknown = null;
  try {
    body = await req.json();
  } catch {
    /* validated below */
  }
  const input = parseTokenIn(body);
  if (!input) return NextResponse.json({ error: "bad-request" }, { status: 400 });
  const row = createToken(input);
  if (!row) return NextResponse.json({ error: "no-storage" }, { status: 503 });
  return NextResponse.json({ token: row.token, url: `${baseUrl(req)}/s#${row.token}`, expires_at: row.expires_at });
}

// GET ?token=: what the saathi is asked (first name, date, site), and the signed answer once given (the worker polls this).
export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token") ?? "";
  if (!/^[A-Za-z0-9_-]{16,40}$/.test(token)) return NextResponse.json({ error: "bad-request" }, { status: 400 });
  const st = tokenState(token);
  if (!st) return NextResponse.json({ error: "unknown" }, { status: 404 });
  const { worker_first, work_date, site } = st.row;
  return NextResponse.json({
    worker_first, work_date, site,
    status: st.answer ? "answered" : st.expired ? "expired" : "open",
    answer: st.answer ? { payload: st.answer.payload, key_id: st.answer.key_id, sig: st.answer.sig } : null,
  });
}
