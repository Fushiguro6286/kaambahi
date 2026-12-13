import { NextResponse } from "next/server";
import { env, isDemoMode } from "@/lib/env";
import { storageAvailable } from "@/lib/server/store";
import { signingMode } from "@/lib/server/sign";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET() {
  return NextResponse.json({
    ok: true,
    storage: storageAvailable() ? "server" : "browser",
    providers: {
      stt: env("SARVAM_API_KEY") ? "sarvam" : "browser",
      tts: env("ELEVENLABS_API_KEY") && env("ELEVENLABS_VOICE_ID") ? "elevenlabs" : env("SARVAM_API_KEY") ? "sarvam" : "browser",
      llm: env("OPENAI_API_KEY") ? "openai" : "rules",
    },
    signing: signingMode(),
    demo: isDemoMode(),
  });
}
