// ElevenLabs Hindi text-to-speech (server only: the key never reaches the browser).
// The voice is always pinned with ELEVENLABS_VOICE_ID; we never auto-pick one.
import { env } from "./env";

/** Returns base64 MP3, or null on any failure (caller falls back to the next voice). */
export async function elevenLabsSpeak(text: string, lang: "hi" | "en", key: string, signal?: AbortSignal): Promise<string | null> {
  const voice = env("ELEVENLABS_VOICE_ID");
  if (!voice) return null;
  try {
    const model = env("ELEVENLABS_MODEL") || "eleven_flash_v2_5";
    const body: Record<string, unknown> = {
      text,
      model_id: model,
      apply_text_normalization: "on",
      voice_settings: { stability: 0.55, similarity_boost: 0.75, speed: 0.95 },
    };
    if (!model.startsWith("eleven_multilingual_v2")) body.language_code = lang; // multilingual_v2 rejects language_code
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_64`, {
      method: "POST",
      headers: { "xi-api-key": key, "Content-Type": "application/json", Accept: "audio/mpeg" },
      body: JSON.stringify(body),
      signal,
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
