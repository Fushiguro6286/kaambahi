import { NextResponse } from "next/server";
import { allow, clientIp } from "@/lib/server/ratelimit";
import { answerToken } from "@/lib/server/saathi";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// The saathi's ✅ / ❌ from /s. The server signs the answer; the worker's phone picks it up by polling.
export async function POST(req: Request) {
  if (!allow(`saathi:${clientIp(req)}`)) return NextResponse.json({ error: "rate-limited" }, { status: 429 });
  let b: Record<string, unknown> = {};
  try {
    b = (await req.json()) as Record<string, unknown>;
  } catch {
    /* validated below */
  }
  if (typeof b.token !== "string" || (b.answer !== "yes" && b.answer !== "no")) return NextResponse.json({ error: "bad-request" }, { status: 400 });
  const r = answerToken(b.token, b.answer, typeof b.answerer_pid === "string" ? b.answerer_pid : null);
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.error === "unknown" ? 404 : r.error === "no-signing" || r.error === "no-storage" ? 503 : 409 });
  return NextResponse.json({ ok: true });
}
