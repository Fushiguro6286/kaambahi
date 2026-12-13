import { NextResponse } from "next/server";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic"; // read env at request time, never at build time
export const runtime = "nodejs";

export function GET() {
  return NextResponse.json({
    sarvam: !!env("SARVAM_API_KEY"),
    openai: !!env("OPENAI_API_KEY"),
    elevenlabs: !!env("ELEVENLABS_API_KEY") && !!env("ELEVENLABS_VOICE_ID"),
  });
}
