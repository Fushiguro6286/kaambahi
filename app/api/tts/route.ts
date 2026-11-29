import { NextResponse } from "next/server";
import { elevenLabsSpeak } from "@/lib/elevenlabs";

export const dynamic = "force-dynamic";

async function sarvamSpeak(text: string, lang: "hi" | "en", key: string): Promise<string | null> {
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
    if (!r.ok) return null;
    const data = (await r.json()) as { audios?: string[] };
    return data.audios?.length ? data.audios.join("") : null;
  } catch {
    return null;
  }
}

// Server voice: ElevenLabs Hindi -> Sarvam Bulbul. With neither key the browser voice is used (client side).
export async function POST(req: Request) {
  const eleven = process.env.ELEVENLABS_API_KEY;
  const sarvam = process.env.SARVAM_API_KEY;
  if (!eleven && !sarvam) return NextResponse.json({ error: "no-key" }, { status: 501 });

  let text = "";
  let lang: "hi" | "en" = "hi";
  try {
    const body = (await req.json()) as { text?: unknown; lang?: unknown };
    text = typeof body.text === "string" ? body.text.trim() : "";
    lang = body.lang === "en" ? "en" : "hi";
  } catch {
    /* validated below */
  }
  if (!text || text.length > 1000) return NextResponse.json({ error: "bad-text" }, { status: 400 });

  if (eleven) {
    const audio = await elevenLabsSpeak(text, lang, eleven);
    if (audio) return NextResponse.json({ audio, mime: "audio/mpeg", provider: "elevenlabs" });
  }
  if (sarvam) {
    const audio = await sarvamSpeak(text, lang, sarvam);
    if (audio) return NextResponse.json({ audio, mime: "audio/wav", provider: "sarvam" });
  }
  return NextResponse.json({ error: "upstream" }, { status: 502 });
}
