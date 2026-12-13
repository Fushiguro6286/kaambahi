import { afterEach, describe, expect, it, vi } from "vitest";
import { elevenLabsSpeak } from "../lib/elevenlabs";

describe("elevenLabsSpeak", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.ELEVENLABS_VOICE_ID;
  });

  it("sends Hindi text with language_code and normalization, returns base64 mp3", async () => {
    process.env.ELEVENLABS_VOICE_ID = "voiceX";
    const fetchMock = vi.fn(async () => new Response(new Uint8Array([1, 2, 3]), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const audio = await elevenLabsSpeak("दर्ज हो गया।", "hi", "k");
    expect(audio).toBe(Buffer.from([1, 2, 3]).toString("base64"));
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain("/v1/text-to-speech/voiceX");
    expect((init.headers as Record<string, string>)["xi-api-key"]).toBe("k");
    expect(JSON.parse(init.body as string)).toMatchObject({ text: "दर्ज हो गया।", model_id: "eleven_flash_v2_5", language_code: "hi", apply_text_normalization: "on" });
  });

  it("never auto-picks a voice: no pinned ELEVENLABS_VOICE_ID means no call", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect(await elevenLabsSpeak("नमस्ते", "hi", "k")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns null on an upstream error so the app falls back", async () => {
    process.env.ELEVENLABS_VOICE_ID = "voiceX";
    vi.stubGlobal("fetch", vi.fn(async () => new Response("quota exceeded", { status: 401 })));
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(await elevenLabsSpeak("नमस्ते", "hi", "k")).toBeNull();
  });
});
