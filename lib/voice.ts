// Voice I/O in the browser.
// Capture: hold-to-talk turns. Every turn is recorded (MediaRecorder, <= 25 s) and, on desktop, Web Speech runs
// in parallel for live partials. No silence auto-stop and no energy-based voice detection: the worker's finger ends the turn.
// Speech: a queue of short clips. Each clip plays pre-rendered audio if we have it, else the server voice, else the
// browser voice. After one server failure we stay on the fallback for the session.
import type { Lang } from "./phrases";
import { toSpeech } from "./numbers";
import { bcpOf, getLocale } from "./i18n";
/** Languages a clip can be spoken in. Hindi text is converted to number words first; the others read digits natively. */
export type SpeechLang = Lang | "bn" | "mr" | "kn";

export type ListenError = "mic-denied" | "no-mic" | "no-speech-api";
export type CaptureMode = "both" | "recorder" | "speech-only" | "none";
export type TtsProvider = "cached" | "server" | "browser";

export const MAX_TURN_MS = 25_000;

export interface TurnResult {
  transcript: string;
  audio: Blob | null; // null = "no audio" (Android without a Sarvam key)
  sttMs: number;
  error?: ListenError;
  slowStart?: boolean; // mic permission prompt ate the turn: don't scold the worker
}

export interface Turn {
  end: () => void;
  cancel: () => void;
  result: Promise<TurnResult>;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function recognitionCtor(): any {
  if (typeof window === "undefined") return null;
  const w = window as any;
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export const hasBrowserSTT = () => !!recognitionCtor();
const isAndroid = () => typeof navigator !== "undefined" && /Android/i.test(navigator.userAgent);
const canRecord = () => typeof MediaRecorder !== "undefined";

/**
 * Android Chrome cannot share the mic between getUserMedia and SpeechRecognition. There we record + use Sarvam when a
 * key is set, else Web Speech only (entry is marked "no audio"). Decided once per device and remembered.
 */
export function captureMode(useSarvam: boolean): CaptureMode {
  const key = `kaambahi.capture.v1.${useSarvam ? "s" : "n"}`;
  try {
    const saved = localStorage.getItem(key) as CaptureMode | null;
    if (saved) return saved;
  } catch {
    /* private mode */
  }
  const Recognition = recognitionCtor();
  let mode: CaptureMode;
  if (isAndroid() && Recognition) mode = useSarvam && canRecord() ? "recorder" : "speech-only";
  else if (Recognition) mode = canRecord() ? "both" : "speech-only";
  else mode = useSarvam && canRecord() ? "recorder" : "none";
  try {
    localStorage.setItem(key, mode);
  } catch {
    /* fine */
  }
  return mode;
}

// ---------- warm mic ----------
let warm: MediaStream | null = null;

export async function warmMic(): Promise<ListenError | null> {
  if (warm && warm.getAudioTracks().some((t) => t.readyState === "live")) return null;
  if (!navigator.mediaDevices?.getUserMedia) return "mic-denied";
  try {
    warm = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    return null;
  } catch (e) {
    return (e as DOMException)?.name === "NotFoundError" ? "no-mic" : "mic-denied";
  }
}

/** Ask for the mic only if the browser already granted it (no prompt on page load). */
export async function warmMicIfGranted(): Promise<void> {
  try {
    const p = await navigator.permissions?.query({ name: "microphone" as PermissionName });
    if (p?.state === "granted") await warmMic();
  } catch {
    /* Safari: no permissions API for mic */
  }
}

function recorderMime(): string {
  for (const m of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"]) if (MediaRecorder.isTypeSupported?.(m)) return m;
  return "";
}

/** Start one hold-to-talk turn. Call end() on release. */
export function startTurn(opts: {
  useSarvam: boolean;
  onInterim?: (text: string) => void;
  onLevel?: (level: number) => void;
  maxMs?: number; // auto-listen uses 5 s
  endOnFinal?: boolean; // auto-listen: stop at the first final phrase
}): Turn {
  const mode = captureMode(opts.useSarvam);
  let endRequested = false;
  let cancelled = false;
  let endNow: () => void = () => (endRequested = true);

  const result = (async (): Promise<TurnResult> => {
    const empty: TurnResult = { transcript: "", audio: null, sttMs: 0 };
    if (mode === "none") return { ...empty, error: "no-speech-api" };
    const t0 = performance.now();
    if (mode !== "speech-only") {
      const err = await warmMic();
      if (err) return { ...empty, error: err };
    }
    const slowStart = performance.now() - t0 > 800;
    if (endRequested || cancelled) return { ...empty, slowStart };

    return new Promise<TurnResult>((resolve) => {
      const Recognition = mode === "recorder" ? null : recognitionCtor();
      let recog: any = null;
      let recogDone: Promise<void> = Promise.resolve();
      let finalText = "";
      let interimText = "";
      let recorder: MediaRecorder | null = null;
      const chunks: Blob[] = [];
      let raf = 0;
      let done = false;

      // level meter for the UI only (never used to decide anything)
      let analyser: AnalyserNode | null = null;
      let ctx: AudioContext | null = null;
      if (warm && mode !== "speech-only") {
        try {
          const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
          ctx = new AudioCtx() as AudioContext;
          analyser = ctx.createAnalyser();
          analyser.fftSize = 512;
          ctx.createMediaStreamSource(warm).connect(analyser);
        } catch {
          analyser = null;
        }
      }
      const buf = new Float32Array(512);
      const tick = () => {
        if (analyser) {
          analyser.getFloatTimeDomainData(buf);
          let sum = 0;
          for (const v of buf) sum += v * v;
          opts.onLevel?.(Math.min(1, Math.sqrt(sum / buf.length) * 10));
        }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);

      const finish = async () => {
        if (done) return;
        done = true;
        clearTimeout(cap);
        cancelAnimationFrame(raf);
        opts.onLevel?.(0);
        const tEnd = performance.now();
        try {
          recog?.stop();
        } catch {
          /* already stopped */
        }
        let audio: Blob | null = null;
        if (recorder && recorder.state !== "inactive") {
          audio = await new Promise<Blob>((res) => {
            recorder!.onstop = () => res(new Blob(chunks, { type: recorder!.mimeType || "audio/webm" }));
            recorder!.stop();
          });
        }
        ctx?.close().catch(() => undefined);
        // Web Speech delivers the last final result just after stop(); wait briefly for it.
        await Promise.race([recogDone, new Promise((r) => setTimeout(r, 900))]);
        let transcript = `${finalText} ${interimText}`.replace(/\s+/g, " ").trim();
        if (cancelled) return resolve(empty);
        if (audio && audio.size > 0 && opts.useSarvam) {
          const s = await sarvamTranscribe(audio);
          if (s) transcript = s;
        }
        resolve({ transcript, audio: audio && audio.size ? audio : null, sttMs: Math.round(performance.now() - tEnd), slowStart });
      };
      endNow = () => void finish();
      const cap = setTimeout(() => void finish(), opts.maxMs ?? MAX_TURN_MS);

      if (Recognition) {
        recog = new Recognition();
        recog.lang = bcpOf(getLocale());
        recog.interimResults = true;
        recog.continuous = true;
        recog.maxAlternatives = 1;
        recogDone = new Promise<void>((res) => (recog.onend = () => res()));
        recog.onresult = (e: any) => {
          let fin = "";
          let interim = "";
          for (let i = 0; i < e.results.length; i++) {
            const r = e.results[i];
            if (r.isFinal) fin += " " + r[0].transcript;
            else interim += " " + r[0].transcript;
          }
          finalText = fin.trim();
          interimText = interim.trim();
          opts.onInterim?.(`${finalText} ${interimText}`.trim());
          if (opts.endOnFinal && finalText) void finish();
        };
        recog.onerror = () => undefined; // the turn still ends on release; recorded audio is kept
        try {
          recog.start();
        } catch {
          /* start() throws if called twice */
        }
      }
      if (mode !== "speech-only" && warm && canRecord()) {
        const mimeType = recorderMime();
        recorder = mimeType ? new MediaRecorder(warm, { mimeType }) : new MediaRecorder(warm);
        recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
        recorder.start(250);
      }
      if (endRequested) void finish();
    });
  })();
  return {
    end: () => endNow(),
    cancel: () => {
      cancelled = true;
      endNow();
    },
    result,
  };
}

async function sarvamTranscribe(blob: Blob): Promise<string | null> {
  try {
    const form = new FormData();
    form.append("file", blob, blob.type.includes("mp4") ? "speech.mp4" : "speech.webm");
    form.append("lang", bcpOf(getLocale()));
    const r = await fetch("/api/stt", { method: "POST", body: form, signal: AbortSignal.timeout(5000) });
    if (!r.ok) return null;
    const data = (await r.json()) as { transcript?: string };
    return data.transcript?.trim() || null;
  } catch {
    return null;
  }
}

// ---------------- TTS ----------------
export const tts = {
  serverFailed: false, // after one failure, stay on the fallback for this session
  forceCached: false, // F key in demo: never touch the network
  lastProvider: "browser" as TtsProvider,
  lastTtsMs: 0,
  serverChars: 0, // for the HUD cost estimate
};

let manifest: Record<string, string> | null = null;
let manifestLoad: Promise<void> | null = null;

/** public/audio/manifest.json from scripts/prerender-tts.mjs: "lang|text" -> "/audio/x.mp3". */
export function loadManifest(): Promise<void> {
  manifestLoad ??= fetch("/audio/manifest.json")
    .then((r) => (r.ok ? r.json() : {}))
    .then((m: Record<string, string>) => void (manifest = m))
    .catch(() => void (manifest = {}));
  return manifestLoad;
}

const audioCache = new Map<string, string>();
let generation = 0;
let current: HTMLAudioElement | null = null;
let endCurrent: (() => void) | null = null;

export function stopSpeaking(): void {
  generation++;
  try {
    current?.pause();
    current = null;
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

export const hasHindiVoice = () => typeof window !== "undefined" && "speechSynthesis" in window && !!pickVoice("hi-IN");

const BCP: Record<string, string> = { hi: "hi-IN", en: "en-IN", bn: "bn-IN", mr: "mr-IN", kn: "kn-IN" };

function browserSpeak(text: string, lang: string): Promise<void> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return Promise.resolve();
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = BCP[lang] ?? "hi-IN";
    const v = pickVoice(u.lang);
    if (v) u.voice = v;
    else if (lang !== "hi" && lang !== "en") return resolve(); // no browser voice for this language: the caption on screen carries it
    u.rate = 0.95;
    const timer = setTimeout(resolve, 2500 + text.length * 110); // some browsers never fire onend
    u.onend = u.onerror = () => {
      clearTimeout(timer);
      resolve();
    };
    endCurrent = () => {
      clearTimeout(timer);
      resolve();
    };
    window.speechSynthesis.speak(u);
  });
}

/** A playable source for one clip: pre-rendered, else server voice (<= 5 s), else null (browser voice). */
async function sourceFor(text: string, lang: string, server: boolean): Promise<{ src: string | null; provider: TtsProvider }> {
  await loadManifest();
  const pre = manifest?.[`${lang}|${text}`];
  if (pre) return { src: pre, provider: "cached" };
  if (tts.forceCached || !server || tts.serverFailed) return { src: null, provider: "browser" };
  const key = `${lang}|${text}`;
  const hit = audioCache.get(key);
  if (hit) return { src: hit, provider: "server" };
  try {
    const t = performance.now();
    const r = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, lang }),
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) throw new Error(String(r.status));
    const { audio, mime } = (await r.json()) as { audio?: string; mime?: string };
    if (!audio) throw new Error("empty");
    tts.lastTtsMs = Math.round(performance.now() - t);
    tts.serverChars += text.length;
    const src = `data:${mime ?? "audio/mpeg"};base64,${audio}`;
    if (audioCache.size > 80) audioCache.delete(audioCache.keys().next().value!);
    audioCache.set(key, src);
    return { src, provider: "server" };
  } catch {
    tts.serverFailed = true;
    return { src: null, provider: "browser" };
  }
}

function playSrc(src: string): Promise<boolean> {
  const el = new Audio(src);
  current = el;
  return new Promise<boolean>((resolve) => {
    endCurrent = () => resolve(true); // pause() never fires onended
    el.onended = () => resolve(true);
    el.onerror = () => resolve(false);
    el.play().catch(() => resolve(false)); // autoplay blocked -> browser voice
  });
}

export interface SpeakClip {
  text: string;
  lang?: SpeechLang;
}

/**
 * Speak clips in order; all sources are fetched in parallel up front so there are no gaps.
 * Resolves with the index that was playing if stopSpeaking() interrupted it, else null.
 */
export async function speakClips(
  clips: SpeakClip[],
  opts: {
    server: boolean;
    onClip?: (i: number) => void;
    onFirstAudio?: (provider: TtsProvider) => void;
    filler?: { text: string; afterMs: number }; // cached "अच्छा…" if the first clip is not ready in time
  },
): Promise<number | null> {
  stopSpeaking();
  const gen = generation;
  const spoken = clips.map((c) => {
    const lang: SpeechLang = c.lang ?? getLocale();
    return { text: lang === "hi" ? toSpeech(c.text) : c.text, lang };
  });
  const sources = spoken.map((c) => sourceFor(c.text, c.lang, opts.server));
  if (opts.filler && spoken.length) {
    const ready = await Promise.race([sources[0].then(() => true), new Promise<boolean>((r) => setTimeout(() => r(false), opts.filler!.afterMs))]);
    if (!ready && gen === generation) {
      opts.onFirstAudio?.("cached");
      const pre = (await sourceFor(opts.filler.text, "hi", false)).src; // manifest or browser only, never the network
      if (!(pre && (await playSrc(pre)))) await browserSpeak(opts.filler.text, "hi");
      if (gen !== generation) return 0;
    }
  }
  for (let i = 0; i < spoken.length; i++) {
    const { src, provider } = await sources[i];
    if (gen !== generation) return i;
    opts.onClip?.(i);
    if (i === 0) opts.onFirstAudio?.(provider); // the page records only the first report per turn
    tts.lastProvider = provider;
    const ok = src ? await playSrc(src) : false;
    if (gen !== generation) return i;
    if (!ok) {
      tts.lastProvider = "browser";
      await browserSpeak(spoken[i].text, spoken[i].lang);
      if (gen !== generation) return i;
    }
  }
  return null;
}

export async function speak(text: string, opts: { server: boolean; lang?: SpeechLang }): Promise<void> {
  await speakClips([{ text, lang: opts.lang }], opts);
}

/** Short earcons via Web Audio: start of capture, release, saved. */
export function playEarcon(kind: "start" | "end" | "saved"): void {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    const ctx: AudioContext = new AudioCtx();
    const notes = kind === "start" ? [988] : kind === "end" ? [659] : [880, 1320];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      osc.type = "sine";
      const t = ctx.currentTime + i * 0.14;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.25, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + (kind === "saved" ? 0.28 : 0.09));
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
    setTimeout(() => ctx.close().catch(() => undefined), 800);
  } catch {
    /* no audio */
  }
}
