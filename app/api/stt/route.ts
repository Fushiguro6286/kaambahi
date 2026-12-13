import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { allow, clientIp } from "@/lib/server/ratelimit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// ~25 s of opus/aac at voice bitrates stays well under 1 MB; the client also caps recording at 25 s.
const MAX_BYTES = 1024 * 1024;

// Proxy to Sarvam speech-to-text (saaras:v4, codemix). The key stays on the server.
export async function POST(req: Request) {
  const key = env("SARVAM_API_KEY");
  if (!key) return NextResponse.json({ error: "no-key" }, { status: 501 });
  if (!allow(`stt:${clientIp(req)}`)) return NextResponse.json({ error: "rate-limited" }, { status: 429 });
  let file: FormDataEntryValue | null;
  let lang = "hi-IN";
  try {
    const fd = await req.formData();
    file = fd.get("file");
    const l = fd.get("lang");
    if (l === "bn-IN" || l === "mr-IN" || l === "kn-IN" || l === "hi-IN") lang = l;
  } catch {
    return NextResponse.json({ error: "bad-form" }, { status: 400 });
  }
  if (!(file instanceof Blob) || file.size === 0 || file.size > MAX_BYTES) {
    return NextResponse.json({ error: "bad-audio" }, { status: 400 });
  }
  const form = new FormData();
  form.append("file", file, file.type.includes("mp4") ? "speech.mp4" : "speech.webm");
  form.append("model", env("SARVAM_STT_MODEL") || "saaras:v4");
  form.append("mode", "codemix");
  form.append("language_code", lang);
  try {
    const r = await fetch("https://api.sarvam.ai/speech-to-text", {
      method: "POST",
      headers: { "api-subscription-key": key },
      body: form,
      signal: AbortSignal.timeout(4000),
    });
    if (!r.ok) return NextResponse.json({ error: "upstream", status: r.status }, { status: 502 });
    const data = (await r.json()) as { transcript?: string };
    return NextResponse.json({ transcript: data.transcript ?? "" });
  } catch {
    return NextResponse.json({ error: "upstream" }, { status: 502 });
  }
}
