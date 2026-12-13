#!/usr/bin/env node
// Pre-render every fixed spoken line and the demo read-backs to public/audio/*.mp3, once, with your keys:
//   node --env-file=.env scripts/prerender-tts.mjs [--days 14]
// Hindi: ElevenLabs (needs ELEVENLABS_API_KEY + ELEVENLABS_VOICE_ID), else Sarvam Bulbul. Bengali: Sarvam Bulbul bn-IN.
// Writes public/audio/manifest.json ("lang|text" -> "/audio/<hash>.mp3"); the app plays these first, with no network.
import { build } from "esbuild";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "public", "audio");
const env = (k) => {
  const v = process.env[k]?.trim();
  return v && !v.startsWith("your_") ? v : undefined;
};
const daysArg = process.argv.indexOf("--days");
const days = daysArg > 0 ? Number(process.argv[daysArg + 1]) : 14;

// lib/*.ts uses extensionless imports and the @/ alias; bundle the line list to a temp ESM file.
const tmp = join(root, ".prerender-tmp.mjs");
await build({ entryPoints: [join(root, "lib", "prerender-lines.ts")], bundle: true, format: "esm", platform: "node", outfile: tmp, logLevel: "error" });
const { prerenderLines } = await import(pathToFileURL(tmp).href);
rmSync(tmp);
const lines = await prerenderLines(new Date(), days);

async function eleven(text) {
  const key = env("ELEVENLABS_API_KEY");
  const voice = env("ELEVENLABS_VOICE_ID");
  if (!key || !voice) return null;
  const model = env("ELEVENLABS_MODEL") || "eleven_flash_v2_5";
  const body = { text, model_id: model, apply_text_normalization: "on", voice_settings: { stability: 0.55, similarity_boost: 0.75, speed: 0.95 } };
  if (!model.startsWith("eleven_multilingual_v2")) body.language_code = "hi";
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_64`, {
    method: "POST",
    headers: { "xi-api-key": key, "Content-Type": "application/json", Accept: "audio/mpeg" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`ElevenLabs ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return { bytes: Buffer.from(await r.arrayBuffer()), ext: "mp3" };
}

async function bulbul(text, lang) {
  const key = env("SARVAM_API_KEY");
  if (!key) return null;
  const r = await fetch("https://api.sarvam.ai/text-to-speech", {
    method: "POST",
    headers: { "api-subscription-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({
      text,
      language_code: lang === "bn" ? "bn-IN" : "hi-IN",
      model: env("SARVAM_TTS_MODEL") || "bulbul:v3",
      speaker: env("SARVAM_TTS_SPEAKER") || "priya",
      output_audio_codec: "mp3",
    }),
  });
  if (!r.ok) throw new Error(`Sarvam ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const data = await r.json();
  return { bytes: Buffer.from(data.audios.join(""), "base64"), ext: "mp3" };
}

mkdirSync(outDir, { recursive: true });
const manifestPath = join(outDir, "manifest.json");
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")) : {};
let made = 0;
let skipped = 0;
for (const { lang, text } of lines) {
  const key = `${lang}|${text}`;
  const name = createHash("sha256").update(key).digest("hex").slice(0, 16);
  if (manifest[key] && existsSync(join(outDir, `${name}.mp3`))) {
    skipped++;
    continue;
  }
  const audio = lang === "hi" ? ((await eleven(text)) ?? (await bulbul(text, lang))) : await bulbul(text, lang);
  if (!audio) {
    console.error(`No key for ${lang}. Set ELEVENLABS_API_KEY + ELEVENLABS_VOICE_ID or SARVAM_API_KEY.`);
    process.exit(1);
  }
  writeFileSync(join(outDir, `${name}.${audio.ext}`), audio.bytes);
  manifest[key] = `/audio/${name}.${audio.ext}`;
  made++;
  process.stdout.write(`✓ ${lang} ${text}\n`);
}
writeFileSync(manifestPath, JSON.stringify(manifest, null, 1));
console.log(`\n${made} rendered, ${skipped} already there, ${Object.keys(manifest).length} in public/audio/manifest.json`);
