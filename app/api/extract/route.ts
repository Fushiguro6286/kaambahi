import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { allow, clientIp } from "@/lib/server/ratelimit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["date", "employer_name", "site", "hours", "agreed_rate_inr", "advance_inr", "paid_inr", "coworkers"],
  properties: {
    date: { type: "string", description: "YYYY-MM-DD" },
    employer_name: { type: ["string", "null"] },
    site: { type: ["string", "null"] },
    hours: { type: ["number", "null"] },
    agreed_rate_inr: { type: ["number", "null"] },
    advance_inr: { type: ["number", "null"] },
    paid_inr: { type: ["number", "null"] },
    coworkers: { type: "array", items: { type: "string" } },
  },
};

const SYSTEM = `You extract one day's work entry from a short spoken note by an Indian daily-wage worker (Hindi, Bhojpuri or Hinglish, Devanagari or Roman).
Rules: "aaj"=today, "kal"=yesterday, "parso"=2 days ago; default today. Hindi number words: "saade saat sau"=750, "dhai sau"=250, "dedh sau"=150, "sava sau"=125, "paune do sau"=175.
hours: number before ghante/hour. agreed_rate_inr: daily wage near tay/rate/dihadi/mazdoori. advance_inr: near advance/agrim/pehle mile. paid_inr: near mila/diye/payment when not advance.
employer_name: name before "ji ki site"/"ki site"/"ke yahan"/"ke ghar", keep "ji" (e.g. "Rathore ji"); prefer a matching known name. site: place name if said, else null.
coworkers: names before "bhi tha/the" or "saath tha/the". Never guess: use null for anything not said.`;

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 80) : null);

export async function POST(req: Request) {
  const key = env("OPENAI_API_KEY");
  if (!key) return NextResponse.json({ error: "no-key" }, { status: 501 });
  if (!allow(`extract:${clientIp(req)}`)) return NextResponse.json({ error: "rate-limited" }, { status: 429 });
  let transcript = "";
  let today = "";
  let knownNames: string[] = [];
  try {
    const body = (await req.json()) as { transcript?: unknown; today?: unknown; knownNames?: unknown };
    transcript = typeof body.transcript === "string" ? body.transcript.slice(0, 300) : "";
    today = typeof body.today === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.today) ? body.today : "";
    knownNames = Array.isArray(body.knownNames) ? body.knownNames.filter((n): n is string => typeof n === "string").slice(0, 50) : [];
  } catch {
    /* validated below */
  }
  if (!transcript || !today) return NextResponse.json({ error: "bad-request" }, { status: 400 });

  try {
    const r = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: env("OPENAI_MODEL") || "gpt-4o-mini",
        temperature: 0,
        response_format: { type: "json_schema", json_schema: { name: "work_entry", strict: true, schema: SCHEMA } },
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: `Today is ${today}. Known names: ${knownNames.join(", ") || "none"}.\nNote: ${transcript}` },
        ],
      }),
      signal: AbortSignal.timeout(3000),
    });
    if (!r.ok) return NextResponse.json({ error: "upstream", status: r.status }, { status: 502 });
    const data = (await r.json()) as { choices?: { message?: { content?: string } }[] };
    const raw = JSON.parse(data.choices?.[0]?.message?.content ?? "{}") as Record<string, unknown>;
    return NextResponse.json({
      date: typeof raw.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.date) ? raw.date : today,
      employer_name: str(raw.employer_name),
      site: str(raw.site),
      hours: num(raw.hours),
      agreed_rate_inr: num(raw.agreed_rate_inr),
      advance_inr: num(raw.advance_inr),
      paid_inr: num(raw.paid_inr),
      coworkers: Array.isArray(raw.coworkers) ? raw.coworkers.map(str).filter((c): c is string => !!c).slice(0, 6) : [],
    });
  } catch {
    return NextResponse.json({ error: "upstream" }, { status: 502 });
  }
}
