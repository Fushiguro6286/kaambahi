import { NextResponse } from "next/server";
import { elevenLabsSpeak } from "@/lib/elevenlabs";
import { env } from "@/lib/env";
import { allow, clientIp } from "@/lib/server/ratelimit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_CHARS = 300;
const TOTAL_MS = 6000;

type TtsLang = "hi" | "en" | "bn" | "mr" | "kn";
const SARVAM_CODE: Record<TtsLang, string> = { hi: "hi-IN", en: "en-IN", bn: "bn-IN", mr: "mr-IN", kn: "kn-IN" };
async function sarvamSpeak(text: string, lang: TtsLang, key: string, signal: AbortSignal): Promise<string | null> {
  try {
    const r = await fetch("https://api.sarvam.ai/text-to-speech", {
      method: "POST",
      headers: { "api-subscription-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({
        text,
        language_code: SARVAM_CODE[lang],
        model: env("SARVAM_TTS_MODEL") || "bulbul:v3",
        speaker: env("SARVAM_TTS_SPEAKER") || "priya",
      }),
      signal,
    });
    if (!r.ok) return null;
    const data = (await r.json()) as { audios?: string[] };
    return data.audios?.length ? data.audios.join("") : null;
  } catch {
    return null;
  }
}

// Server voice. hi/en: ElevenLabs (pinned voice) -> Sarvam Bulbul. bn, mr, kn: Bulbul only.
// With neither key the browser voice is used (client side).
export async function POST(req: Request) {
  const eleven = env("ELEVENLABS_API_KEY");
  const sarvam = env("SARVAM_API_KEY");
  if (!eleven && !sarvam) return NextResponse.json({ error: "no-key" }, { status: 501 });
  if (!allow(`tts:${clientIp(req)}`)) return NextResponse.json({ error: "rate-limited" }, { status: 429 });

  let text = "";
  let lang: TtsLang = "hi";
  try {
    const body = (await req.json()) as { text?: unknown; lang?: unknown };
    text = typeof body.text === "string" ? body.text.trim() : "";
    lang = body.lang === "en" || body.lang === "bn" || body.lang === "mr" || body.lang === "kn" ? body.lang : "hi";
  } catch {
    /* validated below */
  }
  if (!text || text.length > MAX_CHARS) return NextResponse.json({ error: "bad-text" }, { status: 400 });

  const signal = AbortSignal.timeout(TOTAL_MS);
  if (eleven && (lang === "hi" || lang === "en")) {
    const audio = await elevenLabsSpeak(text, lang, eleven, signal);
    if (audio) return NextResponse.json({ audio, mime: "audio/mpeg", provider: "elevenlabs" });
  }
  if (sarvam && !signal.aborted) {
    const audio = await sarvamSpeak(text, lang, sarvam, signal);
    if (audio) return NextResponse.json({ audio, mime: "audio/wav", provider: "sarvam" });
  }
  return NextResponse.json({ error: "upstream" }, { status: 502 });
}
