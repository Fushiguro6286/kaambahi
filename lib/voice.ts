// Speech-to-text and text-to-speech with graceful fallbacks.
// STT: Sarvam (server proxy) if configured, else browser Web Speech API (hi-IN).
// TTS: Sarvam Bulbul if configured, else window.speechSynthesis.
import { FIRST_SPEECH_WAIT_MS, MAX_RECORD_MS, SILENCE_STOP_MS } from "./config";
import type { Lang } from "./phrases";

export type ListenError = "mic-denied" | "no-mic" | "no-speech-api" | "network";

export interface ListenResult {
  transcript: string;
  confidence: number; // 0 = unknown
  peak: number; // loudest RMS seen (0..1)
  error?: ListenError;
}

export interface ListenOptions {
  useSarvam: boolean;
  silenceMs?: number;
  firstSpeechMs?: number;
  onLevel?: (level: number) => void; // 0..1 for the volume meter
  onInterim?: (text: string) => void;
}

export interface ListenHandle {
  stop: () => void;
  result: Promise<ListenResult>;
}

export const SPEECH_RMS = 0.02; // above this counts as voice
export const QUIET_RMS = 0.008; // a whole recording below this = "awaaz saaf nahi"

/* eslint-disable @typescript-eslint/no-explicit-any */
function recognitionCtor(): any {
  if (typeof window === "undefined") return null;
  const w = window as any;
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function hasBrowserSTT(): boolean {
  return !!recognitionCtor();
}

export function listen(opts: ListenOptions): ListenHandle {
  let stopRequested = false;
  let stopNow: () => void = () => {
    stopRequested = true;
  };
  const result = (async (): Promise<ListenResult> => {
    const empty = { transcript: "", confidence: 0, peak: 0 };
    const Recognition = recognitionCtor();
    const canRecord = typeof MediaRecorder !== "undefined";
    if (!Recognition && !(opts.useSarvam && canRecord)) return { ...empty, error: "no-speech-api" };
    // Android Chrome cannot share the mic between getUserMedia and SpeechRecognition,
    // so there the meter is driven by recognition events instead of an AnalyserNode.
    const useMeter = opts.useSarvam || !Recognition || !/Android/i.test(navigator.userAgent);
    let stream: MediaStream | null = null;
    if (useMeter) {
      if (!navigator.mediaDevices?.getUserMedia) return { ...empty, error: "mic-denied" };
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      } catch (e) {
        const name = (e as DOMException)?.name;
        return { ...empty, error: name === "NotFoundError" ? "no-mic" : "mic-denied" };
      }
    }
    if (stopRequested) {
      stream?.getTracks().forEach((t) => t.stop());
      return empty;
    }

    let ctx: AudioContext | null = null;
    let analyser: AnalyserNode | null = null;
    if (stream) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      ctx = new AudioCtx() as AudioContext;
      analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      ctx.createMediaStreamSource(stream).connect(analyser);
    }
    const buf = new Float32Array(1024);
    let pulse = 0; // fake meter level when there is no analyser

    const silenceMs = opts.silenceMs ?? SILENCE_STOP_MS;
    const firstSpeechMs = opts.firstSpeechMs ?? FIRST_SPEECH_WAIT_MS;
    const start = performance.now();
    let lastActivity = start;
    let heard = false;
    let peak = 0;
    let finalText = "";
    let interimText = "";
    let confSum = 0;
    let confN = 0;
    let recogError: ListenError | undefined;

    return new Promise<ListenResult>((resolve) => {
      let done = false;
      let raf = 0;
      let recog: any = null;
      let recorder: MediaRecorder | null = null;
      const chunks: Blob[] = [];

      const finish = async () => {
        if (done) return;
        done = true;
        cancelAnimationFrame(raf);
        try {
          recog?.stop();
        } catch {
          /* already stopped */
        }
        let blob: Blob | null = null;
        if (recorder && recorder.state !== "inactive") {
          blob = await new Promise<Blob>((res) => {
            recorder!.onstop = () => res(new Blob(chunks, { type: recorder!.mimeType || "audio/webm" }));
            recorder!.stop();
          });
        }
        stream?.getTracks().forEach((t) => t.stop());
        ctx?.close().catch(() => undefined);
        opts.onLevel?.(0);

        let transcript = `${finalText} ${interimText}`.replace(/\s+/g, " ").trim();
        if (blob && heard && !recogError?.startsWith("mic")) {
          const sarvam = await sarvamTranscribe(blob);
          if (sarvam) transcript = sarvam;
        }
        resolve({ transcript, confidence: confN ? confSum / confN : 0, peak, error: transcript ? undefined : recogError });
      };
      stopNow = () => void finish();
      if (stopRequested) return void finish();

      if (Recognition) {
        recog = new Recognition();
        recog.lang = "hi-IN";
        recog.interimResults = true;
        recog.continuous = true;
        recog.maxAlternatives = 1;
        recog.onresult = (e: any) => {
          let fin = "";
          let interim = "";
          confSum = 0;
          confN = 0;
          for (let i = 0; i < e.results.length; i++) {
            const r = e.results[i];
            if (r.isFinal) {
              fin += " " + r[0].transcript;
              if (r[0].confidence > 0) {
                confSum += r[0].confidence;
                confN++;
              }
            } else interim += " " + r[0].transcript;
          }
          finalText = fin.trim();
          interimText = interim.trim();
          lastActivity = performance.now();
          heard = true;
          pulse = 1;
          if (!analyser) peak = 1;
          opts.onInterim?.(`${finalText} ${interimText}`.trim());
        };
        recog.onerror = (e: any) => {
          if (e.error === "not-allowed" || e.error === "service-not-allowed") {
            recogError = "mic-denied";
            if (!opts.useSarvam) void finish();
          } else if (e.error === "network" && !opts.useSarvam) {
            recogError = "network";
            void finish();
          }
        };
        recog.onend = () => {
          if (!opts.useSarvam) void finish(); // Chrome ends recognition on its own after a pause
        };
        try {
          recog.start();
        } catch {
          /* start() throws if called twice; the level loop still finishes */
        }
      }

      if (opts.useSarvam && canRecord && stream) {
        recorder = new MediaRecorder(stream);
        recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
        recorder.start();
      }

      const tick = () => {
        let rms = 0;
        if (analyser) {
          analyser.getFloatTimeDomainData(buf);
          let sum = 0;
          for (const v of buf) sum += v * v;
          rms = Math.sqrt(sum / buf.length);
          peak = Math.max(peak, rms);
          opts.onLevel?.(Math.min(1, rms * 10));
        } else {
          pulse *= 0.9;
          opts.onLevel?.(pulse);
        }
        const t = performance.now();
        if (rms > SPEECH_RMS) {
          lastActivity = t;
          heard = true;
        }
        if ((heard && t - lastActivity > silenceMs) || (!heard && t - start > firstSpeechMs) || t - start > MAX_RECORD_MS) {
          void finish();
          return;
        }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    });
  })();
  return { stop: () => stopNow(), result };
}

async function sarvamTranscribe(blob: Blob): Promise<string | null> {
  try {
    const form = new FormData();
    form.append("file", blob, "speech.webm");
    const r = await fetch("/api/stt", { method: "POST", body: form });
    if (!r.ok) return null;
    const data = (await r.json()) as { transcript?: string };
    return data.transcript?.trim() || null;
  } catch {
    return null;
  }
}

// ---------------- TTS ----------------
let currentAudio: HTMLAudioElement | null = null;
let endCurrent: (() => void) | null = null;

export function stopSpeaking(): void {
  try {
    currentAudio?.pause();
    currentAudio = null;
    endCurrent?.();
    endCurrent = null;
    window.speechSynthesis?.cancel();
  } catch {
    /* nothing playing */
  }
}

function pickVoice(lang: string): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  const prefix = lang.slice(0, 2);
  return voices.find((v) => v.lang === lang) ?? voices.find((v) => v.lang.replace("_", "-").startsWith(prefix));
}

export function hasHindiVoice(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && !!pickVoice("hi-IN");
}

function browserSpeak(text: string, lang: Lang): Promise<void> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return Promise.resolve();
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang === "en" ? "en-IN" : "hi-IN";
    const v = pickVoice(u.lang);
    if (v) u.voice = v;
    u.rate = 0.95;
    // Some browsers never fire onend; never let the flow hang.
    const timer = setTimeout(resolve, 2500 + text.length * 110);
    u.onend = u.onerror = () => {
      clearTimeout(timer);
      resolve();
    };
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  });
}

// Fixed lines ("दर्ज हो गया।", questions) repeat a lot; don't pay for them twice.
const audioCache = new Map<string, string>();

/** Server voice (ElevenLabs Hindi, else Sarvam). Returns false so the caller can fall back to the browser voice. */
async function serverSpeak(text: string, lang: Lang): Promise<boolean> {
  try {
    const cacheKey = `${lang}|${text}`;
    let src = audioCache.get(cacheKey);
    if (!src) {
      const r = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, lang }),
      });
      if (!r.ok) return false;
      const { audio, mime } = (await r.json()) as { audio?: string; mime?: string };
      if (!audio) return false;
      src = `data:${mime ?? "audio/mpeg"};base64,${audio}`;
      if (audioCache.size > 60) audioCache.delete(audioCache.keys().next().value!);
      audioCache.set(cacheKey, src);
    }
    const el = new Audio(src);
    currentAudio = el;
    return await new Promise<boolean>((resolve) => {
      endCurrent = () => resolve(true); // pause() never fires onended
      el.onended = () => resolve(true);
      el.onerror = () => resolve(false);
      el.play().catch(() => resolve(false)); // autoplay blocked -> browser voice
    });
  } catch {
    return false;
  }
}

/** server: true when ElevenLabs or Sarvam is configured on the server. */
export async function speak(text: string, opts: { server: boolean; lang?: Lang }): Promise<void> {
  stopSpeaking();
  const lang = opts.lang ?? "hi";
  if (opts.server && (await serverSpeak(text, lang))) return;
  await browserSpeak(text, lang);
}

/** Short two-note "saved" chime via Web Audio. */
export function playChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    const ctx: AudioContext = new AudioCtx();
    [880, 1320].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      osc.type = "sine";
      const t = ctx.currentTime + i * 0.16;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.3, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.32);
    });
    setTimeout(() => ctx.close().catch(() => undefined), 800);
  } catch {
    /* no audio */
  }
}
