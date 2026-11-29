import { afterEach, describe, expect, it, vi } from "vitest";
import { elevenLabsSpeak, pickHindiVoice } from "../lib/elevenlabs";

describe("pickHindiVoice", () => {
  it("prefers a voice verified for Hindi, then labelled Hindi, then the first voice", () => {
    expect(
      pickHindiVoice([
        { voice_id: "en1", name: "Sarah", verified_languages: [{ language: "en" }] },
        { voice_id: "hi1", name: "Kavya", verified_languages: [{ language: "hi", locale: "hi-IN" }] },
      ]),
    ).toBe("hi1");
    expect(pickHindiVoice([{ voice_id: "a", name: "A" }, { voice_id: "b", name: "B", labels: { accent: "indian" } }])).toBe("b");
    expect(pickHindiVoice([{ voice_id: "a", name: "A" }])).toBe("a");
    expect(pickHindiVoice([])).toBeNull();
  });
});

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

  it("returns null on an upstream error so the app falls back", async () => {
    process.env.ELEVENLABS_VOICE_ID = "voiceX";
    vi.stubGlobal("fetch", vi.fn(async () => new Response("quota exceeded", { status: 401 })));
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(await elevenLabsSpeak("नमस्ते", "hi", "k")).toBeNull();
  });
});
