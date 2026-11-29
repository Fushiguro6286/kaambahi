import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
const MAX_BYTES = 5 * 1024 * 1024;

// Proxy to Sarvam speech-to-text. The key stays on the server.
export async function POST(req: Request) {
  const key = process.env.SARVAM_API_KEY;
  if (!key) return NextResponse.json({ error: "no-key" }, { status: 501 });
  let file: FormDataEntryValue | null;
  try {
    file = (await req.formData()).get("file");
  } catch {
    return NextResponse.json({ error: "bad-form" }, { status: 400 });
  }
  if (!(file instanceof Blob) || file.size === 0 || file.size > MAX_BYTES) {
    return NextResponse.json({ error: "bad-audio" }, { status: 400 });
  }
  const form = new FormData();
  form.append("file", file, "speech.webm");
  form.append("model", process.env.SARVAM_STT_MODEL || "saaras:v4");
  form.append("language_code", "hi-IN");
  try {
    const r = await fetch("https://api.sarvam.ai/speech-to-text", {
      method: "POST",
      headers: { "api-subscription-key": key },
      body: form,
    });
    if (!r.ok) return NextResponse.json({ error: "upstream", status: r.status }, { status: 502 });
    const data = (await r.json()) as { transcript?: string };
    return NextResponse.json({ transcript: data.transcript ?? "" });
  } catch {
    return NextResponse.json({ error: "upstream" }, { status: 502 });
  }
}
