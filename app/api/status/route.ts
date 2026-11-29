import { NextResponse } from "next/server";

export const dynamic = "force-dynamic"; // read env at request time, never at build time

export function GET() {
  return NextResponse.json({
    sarvam: !!process.env.SARVAM_API_KEY,
    openai: !!process.env.OPENAI_API_KEY,
    elevenlabs: !!process.env.ELEVENLABS_API_KEY,
  });
}
