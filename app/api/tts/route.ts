import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// Proxy to Sarvam Bulbul text-to-speech. Returns { audio: base64 wav }.
export async function POST(req: Request) {
  const key = process.env.SARVAM_API_KEY;
  if (!key) return NextResponse.json({ error: "no-key" }, { status: 501 });
  let text = "";
  let lang = "hi";
  try {
    const body = (await req.json()) as { text?: unknown; lang?: unknown };
    text = typeof body.text === "string" ? body.text.trim() : "";
    lang = body.lang === "en" ? "en" : "hi";
  } catch {
    /* fall through to validation */
  }
  if (!text || text.length > 1000) return NextResponse.json({ error: "bad-text" }, { status: 400 });
  try {
    const r = await fetch("https://api.sarvam.ai/text-to-speech", {
      method: "POST",
      headers: { "api-subscription-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({
        text,
        language_code: lang === "en" ? "en-IN" : "hi-IN",
        model: process.env.SARVAM_TTS_MODEL || "bulbul:v3",
        speaker: process.env.SARVAM_TTS_SPEAKER || "priya",
      }),
    });
    if (!r.ok) return NextResponse.json({ error: "upstream", status: r.status }, { status: 502 });
    const data = (await r.json()) as { audios?: string[] };
    if (!data.audios?.length) return NextResponse.json({ error: "no-audio" }, { status: 502 });
    return NextResponse.json({ audio: data.audios.join("") });
  } catch {
    return NextResponse.json({ error: "upstream" }, { status: 502 });
  }
}
