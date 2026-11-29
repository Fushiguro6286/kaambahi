// ElevenLabs Hindi text-to-speech (server only: the key never reaches the browser).

export interface ElevenVoice {
  voice_id: string;
  name: string;
  labels?: Record<string, string>;
  verified_languages?: { language?: string; locale?: string }[];
}

/** Prefer a voice verified for Hindi (or labelled Hindi / Indian); else the first voice on the account. */
export function pickHindiVoice(voices: ElevenVoice[]): string | null {
  const speaksHindi = (v: ElevenVoice) =>
    v.verified_languages?.some((l) => l.language === "hi" || l.locale?.toLowerCase().startsWith("hi")) ||
    /hindi|indian/i.test(`${v.labels?.language ?? ""} ${v.labels?.accent ?? ""} ${v.name}`);
  return (voices.find(speaksHindi) ?? voices[0])?.voice_id ?? null;
}

let cachedVoiceId: string | null = null;

async function resolveVoice(key: string): Promise<string | null> {
  if (process.env.ELEVENLABS_VOICE_ID) return process.env.ELEVENLABS_VOICE_ID;
  if (cachedVoiceId) return cachedVoiceId;
  const r = await fetch("https://api.elevenlabs.io/v2/voices?page_size=100", { headers: { "xi-api-key": key } });
  if (!r.ok) {
    console.warn(`[tts] ElevenLabs voice list failed: ${r.status}`);
    return null;
  }
  const data = (await r.json()) as { voices?: ElevenVoice[] };
  cachedVoiceId = pickHindiVoice(data.voices ?? []);
  return cachedVoiceId;
}

/** Returns base64 MP3, or null on any failure (caller falls back to the next voice). */
export async function elevenLabsSpeak(text: string, lang: "hi" | "en", key: string): Promise<string | null> {
  try {
    const voice = await resolveVoice(key);
    if (!voice) return null;
    const model = process.env.ELEVENLABS_MODEL || "eleven_flash_v2_5";
    const body: Record<string, unknown> = {
      text,
      model_id: model,
      apply_text_normalization: "on", // say "700" as सात सौ, not seven hundred
      voice_settings: { stability: 0.55, similarity_boost: 0.75, speed: 0.95 },
    };
    if (!model.startsWith("eleven_multilingual_v2")) body.language_code = lang; // multilingual_v2 rejects language_code
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_64`, {
      method: "POST",
      headers: { "xi-api-key": key, "Content-Type": "application/json", Accept: "audio/mpeg" },
      body: JSON.stringify(body),
    });
    if (!r.ok) {
      console.warn(`[tts] ElevenLabs TTS failed: ${r.status} ${(await r.text()).slice(0, 200)}`);
      return null;
    }
    return Buffer.from(await r.arrayBuffer()).toString("base64");
  } catch (e) {
    console.warn("[tts] ElevenLabs error", (e as Error).message);
    return null;
  }
}
