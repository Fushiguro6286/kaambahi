"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import MicButton from "@/components/MicButton";
import ProgressRing from "@/components/ProgressRing";
import LanguagePicker from "@/components/LanguagePicker";
import WeekStrip from "@/components/WeekStrip";
import SavedStamp from "@/components/SavedStamp";
import { endSession, startSession } from "@/lib/auth";
import { LOGOUT_EVENT } from "@/components/AuthGate";
import { useT } from "@/lib/i18n";
import { RECORD_DAYS_REQUIRED } from "@/lib/config";
import { ArrowIcon, LogoutIcon, PlusIcon, TrashIcon, UsersIcon, AbacusIcon, BookIcon, CheckIcon, CrossIcon, FlaskIcon, GearIcon, HandIcon, HandshakeIcon, ScrollIcon, WarnIcon } from "@/components/Icons";
import EntryCard from "@/components/EntryCard";
import SlotChips from "@/components/SlotChips";
import Hud, { type HudMetrics } from "@/components/Hud";
import TapEntry from "@/components/TapEntry";
import TapKeypad from "@/components/TapKeypad";
import Onboarding from "@/components/Onboarding";
import ProviderBadge, { serverVoice, useProviders } from "@/components/ProviderBadge";
import { useHoldToTalk, type TurnMeta } from "@/components/useHoldToTalk";
import { AUTO_LISTEN_MS, FILLER_AFTER_MS, MAX_HOURS } from "@/lib/config";
import { STATE_WAGE, wageWarning } from "@/lib/wage";
import {
  bareNumber,
  classifyAnswer,
  detectLang,
  extract,
  isEmptyExtraction,
  isoDate,
  matchKnownName,
  parseCorrection,
  sanityCheck,
  NUMERIC_FIELDS,
  type ExtractContext,
  type Fields,
  type NumericField,
} from "@/lib/extract";
import { detectIntent, type IntentHit } from "@/lib/intents";
import {
  addEntry,
  balances,
  knownNames,
  live,
  loadEntries,
  loadWorker,
  patchEntry,
  sha256Bytes,
  siteFor,
  usualRate,
  voidFields,
  type Entry,
  type Extractor,
  type Worker,
} from "@/lib/ledger";
import { baakiFor, daysThisMonth, proofStatus, totalBaaki, weeklyHisaab, type Hisaab } from "@/lib/hisaab";
import { formatINR, parseHindiNumber } from "@/lib/numbers";
import { hisaabLine, P, readBackClips, SLOT_FIELD, type Clip, type Lang, type Line, type Slot } from "@/lib/phrases";
import { hasBrowserSTT, loadManifest, speakClips, stopSpeaking, playEarcon, tts, warmMicIfGranted, type TurnResult } from "@/lib/voice";
import { putAudio } from "@/lib/audiostore";
import { BAND_LABEL } from "@/lib/bands";
import DemoStamp from "@/components/DemoStamp";
import { flushPending, receiptInput, requestReceipt } from "@/lib/receipts";
import { loadDemo } from "@/lib/seed";
import { bandWords, compareClaim, extractClaim, vaadaNote, type Comparison } from "@/lib/reconcile";
import { submitForReview } from "@/lib/union";
import { activeProfileId, addProfile, asWorker, forProfile, householdIn, loadProfiles, people, profileNamed, setActiveProfile } from "@/lib/profiles";
import { loadTrash, purgeExpired, restore, softDelete } from "@/lib/trash";
import type { SaathiPayload } from "@/lib/signed";

type Input =
  | { kind: "voice"; r: TurnResult; slot: Slot | null; auto: boolean }
  | { kind: "button"; v: "yes" | "no" | "cancel" | NumericField };

const TAP_TOGGLE_KEY = "kaambahi.tapToggle";

export default function Home() {
  const tx = useT();
  const router = useRouter();
  const providers = useProviders();
  const [mounted, setMounted] = useState(false);
  const [worker, setWorker] = useState<Worker | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [busy, setBusy] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [caption, setCaption] = useState<Line | null>(null);
  const [activeSlot, setActiveSlot] = useState<Slot | null>(null);
  const [draft, setDraft] = useState<Fields | null>(null);
  const [stampAt, setStampAt] = useState(0);
  const [liveFields, setLiveFields] = useState<Fields | null>(null);
  const [buttons, setButtons] = useState<"confirm" | "which" | "union" | null>(null);
  const [reconcile, setReconcile] = useState<{ employer: string; cmp: Comparison | null } | null>(null);
  const [tap, setTap] = useState<{ open: boolean; initial: Fields | null; transcript: string }>({ open: false, initial: null, transcript: "" });
  const [hisaab, setHisaab] = useState<Hisaab | null>(null);
  const [voiceOK, setVoiceOK] = useState(true);
  const [settings, setSettings] = useState<"closed" | "open" | "confirm1" | "confirm2">("closed");
  const [pin, setPin] = useState("");
  const [demoConfirm, setDemoConfirm] = useState(false);
  const [tapToggle, setTapToggle] = useState(false);
  const [hud, setHud] = useState(false);
  const [switcher, setSwitcher] = useState<{ target: string | null; pin: string } | null>(null);
  const [member, setMember] = useState<{ name: string; pin: string } | null>(null);
  const [saathi, setSaathi] = useState<{ name: string; entryId: string; token: string; qr: string; status: "waiting" | "yes" | "no" | "expired" } | null>(null);
  const [restoreCode, setRestoreCode] = useState<string | null>(null); // shown once, right after "सब मिटाओ"
  const [restoreForm, setRestoreForm] = useState<{ code: string; msg: string | null } | null>(null);
  const [metrics, setMetrics] = useState<HudMetrics>({ releaseToAudioMs: null, sttMs: null, ttsMs: null, provider: "—", audioSeconds: 0, ttsChars: 0 });

  // Async voice flows read the latest values through refs.
  const entriesRef = useRef<Entry[]>([]);
  const workerRef = useRef<Worker | null>(null);
  const prov = useRef(providers);
  prov.current = providers;
  const lang = useRef<Lang>("hi");
  const extractFails = useRef(0);
  const flowBusy = useRef(false);
  const queue = useRef<Input[]>([]);
  const waiter = useRef<((i: Input) => void) | null>(null);
  const speakingSlot = useRef<Slot | null>(null);
  const interruptedSlot = useRef<Slot | null>(null);
  const releasedAt = useRef<number | null>(null);
  const fillerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const talk = useHoldToTalk({
    useSarvam: providers.sarvam,
    onPressStart: () => {
      // Press to interrupt: stop audio now, and remember which slot was playing.
      if (speakingSlot.current) interruptedSlot.current = speakingSlot.current;
      stopSpeaking();
      setHisaab(null);
    },
    onTurn: (r, meta) => onTurn(r, meta),
  });

  useEffect(() => {
    void purgeExpired(); // hard delete only after 30 days
    const w = loadWorker();
    openPerson(w);
    refresh();
    setMounted(true);
    try {
      setTapToggle(localStorage.getItem(TAP_TOGGLE_KEY) === "1");
    } catch {
      /* private mode */
    }
    // /?demo=1: load the seed straight away (asks first if real data would be replaced)
    if (new URLSearchParams(location.search).get("demo") === "1") {
      history.replaceState(null, "", "/");
      if (loadEntries().length > 0 && !w?.demo) setDemoConfirm(true); // real data: the button asks to confirm
      else if (!w?.demo) void onDemo();
    }
    void loadManifest();
    void warmMicIfGranted();
    // receipts that could not be fetched earlier (offline, server down)
    const retry = () => void flushPending().then((n) => n >= 0 && refresh());
    retry();
    window.addEventListener("online", retry);
    const changed = () => refresh();
    window.addEventListener("kaambahi:changed", changed);
    return () => {
      window.removeEventListener("online", retry);
      window.removeEventListener("kaambahi:changed", changed);
    };
  }, []);

  useEffect(() => {
    const ok = hasBrowserSTT() || (providers.sarvam && typeof MediaRecorder !== "undefined");
    setVoiceOK(ok);
    if (!ok) setTap((t) => ({ ...t, open: true }));
  }, [providers.sarvam]);

  // Space = hold to talk on desktop; H = latency HUD.
  useEffect(() => {
    const typing = (e: KeyboardEvent) => e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
    const down = (e: KeyboardEvent) => {
      if (typing(e) || e.repeat || !workerRef.current) return;
      if (e.code === "Space") {
        e.preventDefault();
        talk.pressStart();
      } else if (e.key === "h" || e.key === "H") setHud((v) => !v);
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === "Space" && !typing(e)) talk.pressEnd();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  });

  // Saathi answer: poll every 1.5 s while the QR is up (no SSE), stop after 15 min.
  useEffect(() => {
    if (!saathi || saathi.status !== "waiting") return;
    const { token, entryId, name } = saathi;
    const started = Date.now();
    let done = false;
    const finish = (status: "yes" | "no" | "expired") => {
      done = true;
      clearInterval(id);
      setSaathi((s) => (s && s.token === token ? { ...s, status } : s));
    };
    const id = setInterval(async () => {
      if (done) return;
      if (Date.now() - started > 15 * 60_000) return finish("expired");
      try {
        const r = await fetch(`/api/saathi?token=${encodeURIComponent(token)}`, { signal: AbortSignal.timeout(4000) });
        if (!r.ok || done) return;
        const st = (await r.json()) as { status: string; answer: { payload: SaathiPayload; key_id: string; sig: string } | null };
        if (done) return;
        if (st.status === "expired") return finish("expired");
        if (!st.answer) return;
        const a = st.answer;
        const prev = loadEntries().find((x) => x.id === entryId)?.corroborations ?? [];
        patchEntry(entryId, { corroborations: [...prev, { by: name, at: a.payload.server_time, answer: a.payload.answer, reciprocal: a.payload.reciprocal, key_id: a.key_id, sig: a.sig, payload: a.payload }] });
        refresh();
        finish(a.payload.answer);
        void say(a.payload.answer === "yes" ? P.saathiYes(name) : P.saathiNo(name));
      } catch {
        /* keep polling */
      }
    }, 1500);
    return () => {
      done = true;
      clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saathi?.token, saathi?.status]);

  // localhost only: feed a transcript as if it were a hold-to-talk turn (manual testing without a mic).
  useEffect(() => {
    if (!["localhost", "127.0.0.1"].includes(location.hostname)) return;
    (window as unknown as { __kbTurn?: (t: string) => void }).__kbTurn = (text: string) => {
      if (speakingSlot.current) interruptedSlot.current = speakingSlot.current;
      stopSpeaking();
      onTurn({ transcript: text, audio: null, sttMs: 0 }, { auto: false, releasedAt: performance.now() });
    };
  });

  // live slot chips from interim text
  useEffect(() => {
    if (talk.listening && talk.interim) setLiveFields(extract(talk.interim, ctx()));
  }, [talk.interim, talk.listening]);

  /** Show the open household profile as the worker (name, trade, PIN). */
  function openPerson(w: Worker | null) {
    const v = w ? asWorker(w, loadProfiles().find((p) => p.id === activeProfileId())) : null;
    setWorker(v);
    workerRef.current = v;
  }

  function refresh() {
    const e = forProfile(loadEntries(), activeProfileId());
    entriesRef.current = e;
    setEntries(e);
  }

  function ctx(): ExtractContext {
    const e = entriesRef.current;
    return { now: new Date(), knownNames: knownNames(e), siteFor: (emp) => siteFor(e, emp) };
  }

  // ---------- input queue: voice turns and buttons feed one flow at a time ----------
  function push(i: Input) {
    if (waiter.current) {
      const w = waiter.current;
      waiter.current = null;
      w(i);
    } else if (flowBusy.current) queue.current.push(i);
    else void runFlow(i);
  }

  function nextInput(): Promise<Input> {
    const q = queue.current.shift();
    if (q) return Promise.resolve(q);
    return new Promise((res) => (waiter.current = res));
  }

  function onTurn(r: TurnResult, meta: TurnMeta) {
    const slot = interruptedSlot.current;
    interruptedSlot.current = null;
    if (!meta.auto) {
      releasedAt.current = meta.releasedAt;
      // nothing playing within 700 ms of release -> a cached "अच्छा…"
      if (fillerTimer.current) clearTimeout(fillerTimer.current);
      fillerTimer.current = setTimeout(() => void speakClips([{ text: P.filler.hi }], { server: serverVoice(prov.current) }), FILLER_AFTER_MS);
    }
    setMetrics((m) => ({ ...m, sttMs: r.sttMs, audioSeconds: prov.current.sarvam && r.audio ? m.audioSeconds + r.audio.size / 4000 : m.audioSeconds }));
    if (r.transcript) lang.current = detectLang(r.transcript);
    push({ kind: "voice", r, slot, auto: meta.auto });
  }

  async function say(line: Line | Clip[], opts: { listenAfter?: boolean } = {}): Promise<Slot | null> {
    if (fillerTimer.current) clearTimeout(fillerTimer.current);
    fillerTimer.current = null;
    const clips: Clip[] = Array.isArray(line) ? line : [{ slot: "confirm", ...line }];
    setSpeaking(true);
    const sinceRelease = releasedAt.current === null ? null : performance.now() - releasedAt.current;
    const interrupted = await speakClips(
      clips.map((c) => (lang.current === "en" ? { text: c.en, lang: "en" as const } : { text: c.hi, lang: "hi" as const })),
      {
        server: serverVoice(prov.current),
        filler: sinceRelease === null ? undefined : { text: P.filler.hi, afterMs: Math.max(0, FILLER_AFTER_MS - sinceRelease) },
        onClip: (i) => {
          speakingSlot.current = clips[i].slot;
          setActiveSlot(clips[i].slot === "confirm" ? null : clips[i].slot);
          setCaption({ hi: clips[i].hi, en: clips[i].en });
        },
        onFirstAudio: (provider) => {
          if (releasedAt.current !== null) {
            const ms = Math.round(performance.now() - releasedAt.current);
            releasedAt.current = null;
            setMetrics((m) => ({ ...m, releaseToAudioMs: ms, ttsMs: tts.lastTtsMs, provider, ttsChars: tts.serverChars }));
          }
        },
      },
    );
    speakingSlot.current = null;
    setSpeaking(false);
    setActiveSlot(null);
    if (interrupted === null && opts.listenAfter && voiceOK) talk.autoListen(AUTO_LISTEN_MS);
    return interrupted === null ? null : clips[interrupted].slot;
  }

  function openTap(initial: Fields | null, transcript = "") {
    setDraft(null);
    setTap({ open: true, initial, transcript });
  }

  // ---------- one flow per conversation ----------
  async function runFlow(first: Input) {
    flowBusy.current = true;
    setBusy(true);
    setReconcile(null);
    tts.serverChars = 0;
    setMetrics((m) => ({ ...m, audioSeconds: first.kind === "voice" && prov.current.sarvam && first.r.audio ? first.r.audio.size / 4000 : 0 }));
    try {
      if (first.kind === "voice") await handleUtterance(first.r);
    } finally {
      flowBusy.current = false;
      queue.current = [];
      waiter.current = null;
      setButtons(null);
      setBusy(false);
      setLiveFields(null);
      talk.stopAuto();
    }
  }

  async function handleUtterance(r: TurnResult) {
    if (r.error === "mic-denied" || r.error === "no-mic") return void (await say(P.micDenied));
    if (r.error === "no-speech-api") {
      setVoiceOK(false);
      await say(P.noSpeechApi);
      return openTap(null);
    }
    if (!r.transcript) {
      if (r.slowStart) {
        if (fillerTimer.current) clearTimeout(fillerTimer.current);
        return; // the permission prompt took the turn
      }
      if (r.audio && ++extractFails.current >= 2) return saveUnparsed("", r.audio);
      return void (await say(P.notClear));
    }
    const hit = detectIntent(r.transcript);
    if (hit.intent !== "LOG_WORK") return handleIntent(hit);
    await entryFlow(r.transcript, r.audio);
  }

  async function handleIntent(hit: IntentHit) {
    const e = entriesRef.current;
    switch (hit.intent) {
      case "QUERY_BALANCE": {
        const b = hit.name ? baakiFor(e, hit.name) : null;
        return void (await say(b ? P.balance(b.employer, Math.max(0, b.baaki)) : P.balance(null, totalBaaki(e))));
      }
      case "QUERY_DAYS":
        return void (await say(P.days(daysThisMonth(e))));
      case "HISAAB": {
        const h = weeklyHisaab(e);
        setHisaab(h);
        return void (await say({ hi: hisaabLine(h, "hi"), en: hisaabLine(h, "en") }));
      }
      case "GET_RECORD": {
        const p = proofStatus(e);
        if (p.ready) {
          void say(P.proofReady(p.days));
          return router.push("/record");
        }
        return void (await say(P.proofNotReady(p.days, p.needed)));
      }
      case "UNDO_LAST": {
        const last = [...live(e)].reverse().find((x) => (x.kind ?? "work") === "work");
        if (!last) return void (await say(P.nothingToUndo));
        await addEntry(voidFields(last), "pichhla hatao", { status: "void", supersedes_id: last.id, demo: workerRef.current?.demo });
        refresh();
        return void (await say(P.undone));
      }
      case "HELP":
        return void (await say(P.help));
      case "COMPLAINT":
        void say({ hi: "बाकी मज़दूरी का हिसाब खोल रहे हैं। यह यूनियन या श्रम विभाग को दिखाएँ।", en: "Opening your unpaid-wage summary to show a union or the Labour Department." });
        return router.push("/shikayat");
      case "CANCEL":
        return void (await say(P.discarded));
      case "RECONCILE":
        return reconcileFlow(hit.name);
      case "CONFIRM_SAATHI":
        return startSaathi(hit.name);
      case "SWITCH_PROFILE": {
        const w = loadWorker();
        const all = w ? people(w, loadProfiles()) : [];
        const target = profileNamed(hit.name, all);
        if (all.length < 2 || (hit.name && !target)) return void (await say(P.noProfile));
        setSwitcher({ target: target?.id ?? null, pin: "" });
        if (target) await say(P.switchPin(target.name));
        return;
      }
      default:
        return void (await say(P.notYet));
    }
  }

  /** Rules first; the LLM only fills slots the rules left empty and never touches a money value they found. */
  async function extractFields(transcript: string): Promise<{ f: Fields; extractor: Extractor }> {
    const c = ctx();
    const f = extract(transcript, c);
    const gaps = NUMERIC_FIELDS.filter((k) => k !== "overtime_hours" && k !== "kharchi_inr" && k !== "paid_inr" && f[k] === null);
    if (!prov.current.openai || (!gaps.length && f.employer_name)) return { f, extractor: "rules" };
    try {
      const res = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript: transcript.slice(0, 300), today: isoDate(new Date()), knownNames: c.knownNames }),
        signal: AbortSignal.timeout(3000),
      });
      if (!res.ok) return { f, extractor: "rules" };
      const llm = (await res.json()) as Fields;
      const known = c.knownNames ?? [];
      const merged: Fields = { ...f };
      let changed = false;
      for (const k of NUMERIC_FIELDS) {
        if (merged[k] === null && typeof llm[k] === "number") {
          merged[k] = llm[k];
          changed = true;
        }
      }
      if (!merged.employer_name && llm.employer_name) {
        merged.employer_name = matchKnownName(llm.employer_name, known) ?? llm.employer_name;
        merged.site ??= c.siteFor?.(merged.employer_name) ?? null;
        changed = true;
      }
      if (!merged.coworkers.length && llm.coworkers?.length) {
        merged.coworkers = llm.coworkers.map((n) => matchKnownName(n, known) ?? n);
        changed = true;
      }
      return { f: merged, extractor: changed ? "both" : "rules" };
    } catch {
      return { f, extractor: "rules" };
    }
  }

  /** Ask once, then listen hands-free; returns what was said (or "" if nothing). */
  async function askAndHear(line: Line): Promise<{ text: string; button?: Input & { kind: "button" } }> {
    await say(line, { listenAfter: true });
    const inp = await nextInput();
    if (inp.kind === "button") return { text: "", button: inp };
    return { text: inp.r.transcript };
  }

  async function entryFlow(transcript: string, audio: Blob | null) {
    let { f, extractor } = await extractFields(transcript);
    if (isEmptyExtraction(f)) {
      if (++extractFails.current >= 2) return saveUnparsed(transcript, audio);
      return void (await say(P.notClear));
    }
    extractFails.current = 0;
    setDraft(f);

    // Ask only for what is missing, one targeted question at a time, at most 2.
    let asked = 0;
    for (const key of ["agreed_rate_inr", "hours"] as const) {
      if (f[key] !== null || asked >= 2 || (key === "hours" && f.day_fraction === 0.5)) continue;
      asked++;
      const { text } = await askAndHear(key === "hours" ? P.askHours : P.askRate);
      const n = text ? parseHindiNumber(text) : null;
      if (n !== null) {
        f = { ...f, [key]: n };
        setDraft(f);
      }
    }

    const issue = sanityCheck(f, usualRate(entriesRef.current));
    if (issue?.field === "date") {
      const { text, button } = await askAndHear(P.futureDate);
      if ((button?.v ?? classifyAnswer(text)) !== "yes") f = { ...f, date: isoDate(new Date()) };
    } else if (issue) {
      const { text } = await askAndHear(P.sanity(issue.heard, issue.suggestion));
      const n = text ? parseHindiNumber(text) : null;
      if (n !== null) f = { ...f, [issue.field]: n };
    }
    setDraft(f);
    await confirmLoop(f, transcript, audio, extractor);
  }

  async function confirmLoop(f: Fields, transcript: string, audio: Blob | null, extractor: Extractor) {
    let clips: Clip[] = readBackClips(f);
    for (let round = 0; round < 10; round++) {
      setDraft(f);
      setButtons("confirm");
      if (clips.length) await say(clips, { listenAfter: true });
      const inp = await nextInput();
      if (inp.kind === "button") {
        if (inp.v === "yes") return save(f, transcript, audio, extractor);
        if (inp.v === "cancel") return discard();
        if (inp.v === "no") {
          clips = [];
          await say(P.whatIsWrong, { listenAfter: true });
        }
        continue;
      }
      const text = inp.r.transcript;
      if (!text) {
        clips = []; // auto-listen heard nothing: wait for ✅/❌ or a press
        continue;
      }
      const slotField = inp.slot ? (SLOT_FIELD[inp.slot] ?? null) : null;
      const bare = bareNumber(text);
      let upd = parseCorrection(text, f, ctx(), slotField);
      // A bare amount with no slot playing is ambiguous: ask "एडवांस या रेट?"
      if (upd && bare !== null && !slotField && bare > MAX_HOURS) {
        setButtons("which");
        const { text: t2, button } = await askAndHear(P.whichSlot);
        setButtons("confirm");
        const which: NumericField | null =
          button && (button.v === "advance_inr" || button.v === "agreed_rate_inr") ? button.v : /advance|एडवांस|adwans/i.test(t2) ? "advance_inr" : /rate|रेट|tay|तय/i.test(t2) ? "agreed_rate_inr" : null;
        upd = which ? { [which]: bare } : null;
        if (!upd) {
          clips = readBackClips(f, new Date(), ["confirm"]);
          continue;
        }
      }
      if (upd) {
        f = { ...f, ...upd };
        const changed = (Object.keys(upd) as (keyof Fields)[]).map(slotOf).filter((s): s is Slot => !!s);
        clips = readBackClips(f, new Date(), [...new Set(changed)]);
        continue;
      }
      const ans = classifyAnswer(text);
      if (ans === "yes") return save(f, transcript, audio, extractor);
      if (ans === "cancel") return discard();
      if (ans === "no") {
        clips = [];
        await say(P.whatIsWrong, { listenAfter: true });
        continue;
      }
      clips = [];
      await say(P.askAgain, { listenAfter: true });
    }
    openTap(f, transcript);
  }

  /** "Hisaab milao": the contractor speaks, the worker hears the difference. Their audio is never kept. */
  async function reconcileFlow(name?: string) {
    const e = entriesRef.current;
    const employer = (name ? baakiFor(e, name)?.employer : null) ?? balances(e)[0]?.employer;
    if (!employer) return void (await say(P.nothingToReconcile));
    setReconcile({ employer, cmp: null });
    const workerLang = lang.current;
    await say(P.reconcileAsk(employer));
    for (let tries = 0; tries < 2; tries++) {
      const inp = await nextInput(); // the contractor presses the same mic
      if (inp.kind === "button") {
        if (inp.v !== "cancel") continue;
        setReconcile(null);
        return void (await say(P.discarded));
      }
      lang.current = workerLang; // answer the worker, whatever language the contractor used
      const text = inp.r.transcript; // inp.r.audio is dropped here on purpose
      if (!text) {
        await say(P.notClear);
        continue;
      }
      const claim = extractClaim(text);
      const cmp = compareClaim(claim, entriesRef.current, employer);
      setReconcile({ employer, cmp });
      await say(cmp.speech.map((l) => ({ slot: "confirm" as const, ...l })));
      const note = vaadaNote(claim, cmp);
      if (note && claim.promise_text) {
        const blank: Fields = { date: isoDate(new Date()), employer_name: employer, site: siteFor(entriesRef.current, employer), hours: null, agreed_rate_inr: null, advance_inr: null, paid_inr: null, coworkers: [] };
        const v = await addEntry(blank, "हिसाब मिलाओ · vaada", { kind: "vaada", note, status: "complete", extractor: "rules", demo: workerRef.current?.demo });
        if (v) void requestReceipt(v, entriesRef.current.length).then(refresh);
        refresh();
        await say(v ? P.vaadaSaved(claim.promise_text, Math.max(0, cmp.theirs.baaki ?? cmp.mine.baaki)) : P.saveFailed);
      }
      if (claim.stance === "deny" || claim.stance === "refuse") {
        setButtons("union");
        const { text: t, button } = await askAndHear(P.showUnion);
        setButtons(null);
        if ((button?.v ?? classifyAnswer(t)) === "yes" && workerRef.current) {
          await submitForReview(workerRef.current, loadEntries(), activeProfileId());
          router.push("/union/review");
        }
      }
      return;
    }
  }

  /** "Ramesh se confirm karwao": a QR the saathi scans in person; the answer arrives by polling (effect below). */
  async function startSaathi(name?: string) {
    const first = name?.split(" ")[0].toLowerCase();
    const work = live(entriesRef.current).filter((x) => (x.kind ?? "work") === "work" && x.status !== "unparsed");
    const e = [...work].reverse().find((x) => !first || x.coworkers.some((c) => c.toLowerCase().startsWith(first)));
    if (!e) return void (await say(P.saathiNoDay));
    const who = name ?? e.coworkers[0] ?? "साथी";
    try {
      const r = await fetch("/api/saathi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ worker_first: workerRef.current?.name ?? "", work_date: e.date, site: e.site ?? e.employer_name ?? "", worker_pid: receiptInput(e, 0).worker_pid, entry_hash: e.hash }),
        signal: AbortSignal.timeout(5000),
      });
      if (!r.ok) throw new Error(String(r.status));
      const { token, url } = (await r.json()) as { token: string; url: string };
      setSaathi({ name: who, entryId: e.id, token, qr: await QRCode.toDataURL(url, { errorCorrectionLevel: "M", margin: 1, width: 260 }), status: "waiting" });
      await say(P.saathiScan(who));
    } catch {
      await say(P.saathiNeedsServer);
    }
  }

  /** Keypad PIN for another household profile (never spoken). */
  function tryPin(v: string) {
    if (!switcher?.target) return;
    const w = loadWorker();
    const p = w ? people(w, loadProfiles()).find((x) => x.id === switcher.target) : undefined;
    if (v.length < 4 || !p) return setSwitcher({ ...switcher, pin: v });
    if (v !== p.pin) return setSwitcher({ ...switcher, pin: "" });
    setActiveProfile(p.id);
    openPerson(w);
    refresh();
    setSwitcher(null);
    setHisaab(null);
    setReconcile(null);
    void say(P.switched(p.name));
  }

  async function discard() {
    setDraft(null);
    await say(P.discarded);
  }

  async function save(f: Fields, transcript: string, audio: Blob | null, extractor: Extractor) {
    setButtons(null);
    const audio_sha256 = audio ? await sha256Bytes(new Uint8Array(await audio.arrayBuffer())) : null;
    const e = await addEntry(f, transcript, { audio_sha256, extractor, demo: workerRef.current?.demo });
    if (!e) return void (await say(P.saveFailed));
    if (audio) await putAudio(e.id, audio);
    void requestReceipt(e, entriesRef.current.length).then(refresh);
    // "Sunita bhi thi": the day also goes into Sunita's own record (her usual rate, no money of his)
    const w = loadWorker();
    const fam = w ? householdIn(f.coworkers, people(w, loadProfiles()), activeProfileId()) : [];
    for (const p of fam) {
      const cf: Fields = { date: f.date, employer_name: f.employer_name, site: f.site, hours: f.hours, day_fraction: f.day_fraction, agreed_rate_inr: usualRate(forProfile(loadEntries(), p.id)), advance_inr: null, paid_inr: null, coworkers: [workerRef.current?.name.split(" ")[0] ?? ""].filter(Boolean) };
      const c = await addEntry(cf, transcript, { profile_id: p.id, extractor, demo: workerRef.current?.demo });
      if (c) void requestReceipt(c, loadEntries().length - 1);
    }
    refresh();
    setDraft(null);
    playEarcon("saved");
      setStampAt(Date.now());
    await say(e.status === "complete" ? P.saved : P.savedIncomplete);
    if (fam.length) await say(P.credited(fam.map((p) => p.name)));
  }

  /** Never lose a worker's words: after two failed tries, keep the audio as an UNPARSED entry. */
  async function saveUnparsed(transcript: string, audio: Blob | null) {
    extractFails.current = 0;
    const blank: Fields = { date: isoDate(new Date()), employer_name: null, site: null, hours: null, agreed_rate_inr: null, advance_inr: null, paid_inr: null, coworkers: [] };
    const audio_sha256 = audio ? await sha256Bytes(new Uint8Array(await audio.arrayBuffer())) : null;
    const e = await addEntry(blank, transcript || "(आवाज़ — unparsed voice note)", { status: "unparsed", audio_sha256, extractor: "rules", demo: workerRef.current?.demo });
    if (e && audio) await putAudio(e.id, audio);
    if (e) void requestReceipt(e, entriesRef.current.length).then(refresh);
    refresh();
    await say(e ? P.savedUnparsed : P.saveFailed);
  }

  async function onTapSubmit(f: Fields) {
    const transcript = tap.transcript || "(बटन से भरा / tap entry)";
    setTap({ open: false, initial: null, transcript: "" });
    flowBusy.current = true;
    setBusy(true);
    try {
      await confirmLoop(f, transcript, null, "tap");
    } finally {
      flowBusy.current = false;
      queue.current = [];
      waiter.current = null;
      setButtons(null);
      setBusy(false);
    }
  }

  async function onDemo() {
    const hasReal = entries.length > 0 && !worker?.demo;
    if (hasReal && !demoConfirm) return setDemoConfirm(true);
    setDemoConfirm(false);
    if (await loadDemo()) {
      startSession("p1");
      openPerson(loadWorker());
      refresh();
      lang.current = "hi";
      void say(P.demoLoaded);
    }
  }

  /** "सब मिटाओ": hide everything now, show a one-time restore code. Hard delete happens only after 30 days. */
  async function wipe() {
    if (pin !== loadWorker()?.pin) return setPin("");
    setRestoreCode(await softDelete());
    setWorker(null);
    workerRef.current = null;
    setSaathi(null);
    refresh();
    void say(P.hidden);
    setSettings("closed");
    setPin("");
    setDraft(null);
    setHisaab(null);
  }

  if (!mounted) return <main className="mx-auto min-h-screen max-w-md p-4" />;

  const today = isoDate(new Date());
  const proof = proofStatus(live(entries));
  const todayEntries = live(entries).filter((e) => e.date === today && (e.kind ?? "work") === "work");
  const employers = [...new Set(live(entries).map((e) => e.employer_name).filter((n): n is string => !!n))].slice(-4);
  const micState = talk.listening ? "listening" : speaking ? "speaking" : busy && !buttons ? "busy" : "idle";
  const demoLink = (
    <button type="button" onClick={onDemo} className="mx-auto flex items-center gap-2 text-sm text-sky-800 underline decoration-dotted underline-offset-4">
      <FlaskIcon className="h-4 w-4" />{demoConfirm ? "पक्का? आपका डेटा डेमो से बदल जाएगा — फिर दबाएँ" : "Demo data load karo"}
    </button>
  );

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-4 p-4 pb-10">
      {worker?.demo && <DemoStamp corner />}
      <header className="masthead space-y-3 pt-1">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h1 className="wordmark text-[2.6rem]">कामबही<span className="seal" aria-hidden>क</span></h1>
            <p className="mt-1 font-serif text-[0.95rem] font-semibold text-sky-800">{tx("tagline")}</p>
            <p className="text-xs tracking-wide text-gray-500">KaamBahi · your voice is your payslip</p>
          </div>
          <div className="flex flex-col items-end gap-2">
            {worker && (
              <button type="button" onClick={() => setSettings(settings === "closed" ? "open" : "closed")} aria-label="सेटिंग (settings)" className="grid h-11 w-11 place-items-center rounded-full border border-gray-200 bg-white text-sky-800 shadow-paper">
                <GearIcon className="h-5 w-5" />
              </button>
            )}
            {worker && (
              <button type="button" onClick={() => { endSession(); window.dispatchEvent(new Event(LOGOUT_EVENT)); }} aria-label={`${tx("logout")} (log out)`} title={tx("logout")} className="grid h-11 w-11 place-items-center rounded-full border border-gray-200 bg-white text-saffron shadow-paper">
                <LogoutIcon className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>
        <div className="ink-rule" aria-hidden />
        <LanguagePicker variant="compact" />
        <div className="flex items-center justify-between gap-2">
          <p className="font-serif text-xs italic text-gray-600">{tx("notKhata")} · Not a khata, a saboot.</p>
          <ProviderBadge status={providers} />
        </div>
      </header>

      {!voiceOK && <p className="rounded-2xl bg-red-100 p-3 text-center font-semibold text-red-800" role="alert">{P.noSpeechApi.hi}</p>}

      {!worker ? (
        <>
          {restoreCode && (
            <section role="alert" className="space-y-2 rounded-3xl border-4 border-red-500 bg-white p-4 text-center shadow">
              <p className="text-lg font-bold">सब छिपा दिया गया · Everything is hidden</p>
              <p>यह कोड यूनियन साथी को दीजिए। 30 दिन तक इससे सब वापस आ सकता है, फिर हमेशा के लिए मिट जाएगा।</p>
              <p className="text-xs text-gray-600">Give this code to a union saathi. It restores everything for 30 days; after that the data is deleted for good.</p>
              <p className="select-all font-mono text-3xl font-black tracking-widest">{restoreCode}</p>
              <p className="text-xs font-semibold text-red-700">यह कोड दोबारा नहीं दिखेगा · shown only once</p>
              <button type="button" onClick={() => setRestoreCode(null)} className="w-full rounded-2xl bg-gray-800 py-3 font-bold text-white">लिख लिया (written down)</button>
            </section>
          )}
          {!restoreCode && loadTrash().length > 0 && (
            restoreForm ? (
              <form
                className="space-y-2 rounded-3xl bg-white p-4 shadow"
                onSubmit={async (ev) => {
                  ev.preventDefault();
                  const r = await restore(restoreForm.code);
                  if (r !== "ok") return setRestoreForm({ ...restoreForm, msg: r === "expired" ? "30 दिन बीत गए — अब वापस नहीं आ सकता (expired)" : "कोड मेल नहीं खाता (wrong code)" });
                  setRestoreForm(null);
                  openPerson(loadWorker());
                  refresh();
                  void say(P.restored);
                }}
              >
                <label htmlFor="restore" className="font-bold">वापस लाने का कोड · Restore code</label>
                <input id="restore" value={restoreForm.code} onChange={(ev) => setRestoreForm({ code: ev.target.value, msg: null })} autoComplete="off" className="w-full rounded-2xl border-2 p-3 text-center font-mono text-2xl uppercase tracking-widest" />
                {restoreForm.msg && <p role="alert" className="font-semibold text-red-700">{restoreForm.msg}</p>}
                <button type="submit" className="w-full rounded-2xl bg-emerald-600 py-3 font-bold text-white">वापस लाओ (restore)</button>
              </form>
            ) : (
              <button type="button" onClick={() => setRestoreForm({ code: "", msg: null })} className="mx-auto block text-sm text-sky-800 underline">कोड से पुराना हिसाब वापस लाओ (restore)</button>
            )
          )}
          <Onboarding useSarvam={providers.sarvam} serverTTS={serverVoice(providers)} onDone={(w) => { startSession("p1"); setWorker(w); workerRef.current = w; }} />
          {demoLink}
        </>
      ) : (
        <>
          {settings !== "closed" && (
            <section className="space-y-3 rounded-3xl bg-white p-4 shadow">
              <p>{worker.name} · {worker.trade}</p>
              <p className="text-xs text-gray-500">
                न्यूनतम मज़दूरी · {STATE_WAGE.state} ({STATE_WAGE.skill}):{" "}
                {STATE_WAGE.verified_on ? `₹${formatINR(STATE_WAGE.rupees_per_day)} · ${STATE_WAGE.source_url} · लागू ${STATE_WAGE.effective_from} · जाँचा ${STATE_WAGE.verified_on}` : "अभी जाँचा नहीं गया (not yet verified) — config/states/DL.json"}
              </p>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={tapToggle}
                  onChange={(e) => {
                    setTapToggle(e.target.checked);
                    try {
                      localStorage.setItem(TAP_TOGGLE_KEY, e.target.checked ? "1" : "0");
                    } catch {
                      /* private mode */
                    }
                  }}
                  className="h-5 w-5"
                />
                दबाकर रखने की जगह एक बार दबाएँ (Tap to start / tap to stop)
              </label>
              {settings === "open" && (
                member ? (
                  <div className="space-y-2 rounded-2xl bg-orange-50 p-3">
                    <input value={member.name} onChange={(ev) => setMember({ ...member, name: ev.target.value })} placeholder="नाम (e.g. Sunita)" aria-label="नाम (name)" className="w-full rounded-2xl border-2 p-3 text-xl" />
                    <TapKeypad value={member.pin} onChange={(v) => setMember({ ...member, pin: v })} maxLength={4} mask label="उनका पिन (their PIN, keypad only)" />
                    <div className="flex gap-2">
                      <button type="button" onClick={() => setMember(null)} className="flex-1 rounded-2xl bg-gray-100 py-3" aria-label="रद्द (cancel)"><CrossIcon className="mx-auto h-5 w-5" /></button>
                      <button
                        type="button"
                        disabled={!member.name.trim() || member.pin.length !== 4}
                        onClick={() => {
                          addProfile(member.name, loadWorker()?.trade ?? "", member.pin);
                          setMember(null);
                        }}
                        className="flex-[2] rounded-2xl bg-emerald-600 py-3 font-bold text-white disabled:opacity-40"
                      >
                        जोड़ो (add)
                      </button>
                    </div>
                  </div>
                ) : (
                  <button type="button" onClick={() => setMember({ name: "", pin: "" })} className="w-full rounded-2xl bg-orange-100 py-3 font-bold"><PlusIcon className="mr-1 inline h-5 w-5" />घर का सदस्य जोड़ें (add household member)</button>
                )
              )}
              {settings === "open" && (
                <button type="button" onClick={() => setSettings("confirm1")} className="w-full rounded-2xl bg-red-100 py-3 font-bold text-red-800">
                  <TrashIcon className="mr-1 inline h-5 w-5" />सब मिटाओ (Delete all data)
                </button>
              )}
              {settings === "confirm1" && (
                <div className="space-y-2">
                  <p className="font-bold text-red-700">पक्का? सारा हिसाब मिट जाएगा।</p>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setSettings("open")} className="flex-1 rounded-2xl bg-gray-100 py-3">नहीं</button>
                    <button type="button" onClick={() => setSettings("confirm2")} className="flex-1 rounded-2xl bg-red-600 py-3 font-bold text-white">हाँ, आगे</button>
                  </div>
                </div>
              )}
              {settings === "confirm2" && (
                <div className="space-y-2">
                  <TapKeypad value={pin} onChange={setPin} maxLength={4} mask label={`पिन डालकर पक्का करें${worker.demo ? " (demo PIN 1234)" : ""}`} />
                  <button type="button" disabled={pin.length !== 4} onClick={wipe} className="w-full rounded-2xl bg-red-600 py-3 font-bold text-white disabled:opacity-40">
                    सब मिटाओ
                  </button>
                </div>
              )}
            </section>
          )}

          <div className="flex items-center justify-between gap-2">
            <p className="font-serif text-xl text-gray-600">{tx("hello")}, <b className="text-ink">{worker.name}</b></p>
            {loadProfiles().length > 0 && (
              <button type="button" onClick={() => setSwitcher({ target: null, pin: "" })} className="rounded-full bg-orange-100 px-3 py-1 text-sm font-semibold"><UsersIcon className="mr-1 inline h-4 w-4" />{tx("switchAcct")}</button>
            )}
          </div>

          {switcher && (
            <section className="space-y-3 rounded-3xl bg-white p-4 shadow-lg">
              <div className="flex items-center justify-between">
                <p className="font-bold">किसका खाता? (whose record)</p>
                <button type="button" onClick={() => setSwitcher(null)} aria-label="बंद करें (close)" className="grid h-9 w-9 place-items-center rounded-full border border-gray-200 text-sky-800"><CrossIcon className="h-4 w-4" /></button>
              </div>
              <div className="flex flex-wrap gap-2">
                {people(loadWorker() ?? worker, loadProfiles()).map((p) => (
                  <button key={p.id} type="button" onClick={() => setSwitcher({ target: p.id, pin: "" })} className={`rounded-2xl px-4 py-2 text-lg font-semibold ${switcher.target === p.id ? "bg-saffron text-white" : "bg-gray-100"}`}>
                    {p.name}
                  </button>
                ))}
              </div>
              {switcher.target && (() => {
                const p = people(loadWorker() ?? worker, loadProfiles()).find((x) => x.id === switcher.target);
                return <TapKeypad value={switcher.pin} onChange={tryPin} maxLength={4} mask label={`${p?.name ?? ""} का पिन${p?.demo ? ` (demo PIN ${p.pin})` : ""}`} />;
              })()}
            </section>
          )}

          {saathi && (
            <section className="space-y-2 rounded-3xl bg-white p-4 text-center shadow-lg">
              <div className="flex items-center justify-between">
                <p className="font-bold">साथी की पुष्टि · {saathi.name}</p>
                <button type="button" onClick={() => setSaathi(null)} aria-label="बंद करें (close)" className="grid h-9 w-9 place-items-center rounded-full border border-gray-200 text-sky-800"><CrossIcon className="h-4 w-4" /></button>
              </div>
              {saathi.status === "waiting" && (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={saathi.qr} alt={`QR for ${saathi.name} to confirm`} width={260} height={260} className="mx-auto" />
                  <p className="text-lg">{P.saathiScan(saathi.name).hi}</p>
                  <p className="text-xs text-gray-500">जवाब का इंतज़ार… (waiting for the answer)</p>
                </>
              )}
              {saathi.status === "yes" && <p className="text-xl font-bold text-emerald-700">✓ साथी ने पुष्टि की · {saathi.name}</p>}
              {saathi.status === "no" && <p className="text-xl font-bold text-red-700">✗ {saathi.name} ने ना कहा</p>}
              {saathi.status === "expired" && <p>QR की मियाद ख़त्म — फिर से बोलिए। (expired)</p>}
            </section>
          )}

          {voiceOK && (
            <MicButton state={micState} level={talk.level} onPressStart={talk.pressStart} onPressEnd={talk.pressEnd} tapToggle={tapToggle} />
          )}

          <section aria-live="polite" className="min-h-[5rem] space-y-1 rounded-2xl border border-gray-200 bg-white p-4 shadow-paper">
            <p className="font-serif text-xl leading-snug text-ink">{talk.interim || <span className="text-gray-400">{P.speakNow.hi}</span>}</p>
            {caption && (
              <div className="mt-1 border-l-[3px] border-saffron pl-3">
                <p className="font-serif text-base font-semibold text-sky-800">{caption.hi}</p>
                <p className="text-sm text-gray-500">{caption.en}</p>
              </div>
            )}
          </section>

          {(talk.listening || draft) && <SlotChips fields={draft ?? liveFields} active={activeSlot} />}

          {draft && (
            <section className="space-y-3">
              <EntryCard fields={draft} />
              {buttons === "confirm" && (
                <div className="space-y-2">
                  <div className="flex gap-3">
                    <button type="button" onClick={() => push({ kind: "button", v: "no" })} aria-label="नहीं, गलत है (No)" className="tile grid flex-1 place-items-center bg-red-600 !py-5 !text-white"><CrossIcon className="h-9 w-9" /></button>
                    <button type="button" onClick={() => push({ kind: "button", v: "yes" })} aria-label="हाँ, सही है (Yes)" className="tile tile-leaf grid flex-[2] place-items-center !py-5"><CheckIcon className="h-10 w-10" /></button>
                  </div>
                  <button type="button" onClick={() => push({ kind: "button", v: "cancel" })} className="text-sm text-gray-600 underline">छोड़ो (discard)</button>
                </div>
              )}
              {buttons === "which" && (
                <div className="flex gap-3">
                  <button type="button" onClick={() => push({ kind: "button", v: "advance_inr" })} className="flex-1 rounded-3xl bg-white py-4 text-xl font-bold shadow">एडवांस</button>
                  <button type="button" onClick={() => push({ kind: "button", v: "agreed_rate_inr" })} className="flex-1 rounded-3xl bg-white py-4 text-xl font-bold shadow">₹ रेट</button>
                </div>
              )}
            </section>
          )}

          {tap.open && !draft && (
            <TapEntry
              key={JSON.stringify(tap.initial)}
              initial={tap.initial}
              employers={employers}
              onSubmit={onTapSubmit}
              onCancel={voiceOK ? () => setTap({ open: false, initial: null, transcript: "" }) : undefined}
            />
          )}

          {reconcile && (
            <section className="space-y-3 rounded-3xl bg-white p-4 shadow-lg" aria-live="polite">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-serif text-xl font-extrabold text-ink">ठेकेदार का हिसाब — बोलिए</p>
                  <p className="text-sm text-gray-600">{reconcile.employer} · फ़ोन उन्हें दीजिए, वे माइक दबाकर बोलें। उनकी आवाज़ सेव नहीं होती। (Their voice is not saved.)</p>
                </div>
                <button type="button" aria-label="बंद करो (close)" className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-gray-200 text-sky-800"
                  onClick={() => (flowBusy.current ? push({ kind: "button", v: "cancel" }) : setReconcile(null))}><CrossIcon className="h-4 w-4" /></button>
              </div>
              {reconcile.cmp && (
                <>
                  <table className="w-full text-center text-sm">
                    <thead>
                      <tr className="text-xs text-gray-600">
                        <th />
                        <th className="p-1">मेरा रिकॉर्ड<br />My record</th>
                        <th className="p-1">ठेकेदार का कहना<br />They say</th>
                        <th className="p-1">फ़र्क<br />Gap</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reconcile.cmp.rows.map((r) => {
                        const fmt = (v: number | null) => (v === null ? "—" : `${r.money ? "₹" : ""}${formatINR(v)}`);
                        return (
                          <tr key={r.label.en} className="border-t">
                            <th className="p-1 text-left">{r.label.hi}<br /><span className="text-xs font-normal text-gray-500">{r.label.en}</span></th>
                            <td className="p-1 text-lg font-bold">{fmt(r.mine)}</td>
                            <td className="p-1 text-lg">{fmt(r.theirs)}</td>
                            <td className={`p-1 text-lg font-bold ${r.diff ? "text-red-600" : "text-green-700"}`}>{r.diff === null ? "—" : r.diff ? fmt(Math.abs(r.diff)) : "✓"}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  {reconcile.cmp.disputed.map((d) => (
                    <p key={d.date} className="rounded-xl bg-orange-50 p-2 text-sm">
                      {d.date.split("-").reverse().join("/")}: {d.band ? `${bandWords(d.band)} · ${BAND_LABEL[d.band].en}` : "आपके रिकॉर्ड में भी नहीं · not in your record"}
                      {d.saathi.length > 0 && ` · ${d.saathi.join(", ")}`}
                    </p>
                  ))}
                  <p className="text-xs text-gray-500">
                    {reconcile.cmp.sameDay} दिन उसी दिन दर्ज{reconcile.cmp.saathi.map((s) => ` · ${s.days} दिन ${s.name} ने पुष्टि की`).join("")}
                  </p>
                </>
              )}
              {buttons === "union" && (
                <div className="flex gap-3">
                  <button type="button" onClick={() => push({ kind: "button", v: "no" })} className="flex-1 rounded-3xl bg-gray-100 py-4 text-xl">नहीं</button>
                  <button type="button" onClick={() => push({ kind: "button", v: "yes" })} className="flex-[2] rounded-3xl bg-emerald-600 py-4 text-xl font-bold text-white">यूनियन को दिखाओ</button>
                </div>
              )}
            </section>
          )}

          {hisaab && (
            <section className="grid grid-cols-3 gap-2 rounded-3xl bg-white p-4 text-center shadow-lg">
              <p className="col-span-3 text-sm text-gray-600">पिछले 7 दिन · {formatINR(hisaab.days)} दिन काम</p>
              <div><p className="text-xs">बनता है</p><p className="text-2xl font-bold">₹{formatINR(hisaab.earned)}</p></div>
              <div><p className="text-xs">खर्ची</p><p className="text-2xl font-bold text-green-700">₹{formatINR(hisaab.kharchi)}</p></div>
              <div><p className="text-xs">कुल बाकी</p><p className="text-2xl font-bold text-red-600">₹{formatINR(hisaab.owed)}</p></div>
              {hisaab.lowRateEmployers.map((e) => (
                <div key={e} className="col-span-3 rounded-xl bg-red-50 p-2 text-sm font-semibold text-red-700">
                  <p>{wageWarning(e).hi}</p>
                  {wageWarning(e).source && <p className="text-xs font-normal">स्रोत (source): {wageWarning(e).source}</p>}
                </div>
              ))}
            </section>
          )}

          <section className="rounded-3xl bg-white p-4">
            <div className="flex items-center gap-4">
              <ProgressRing days={proof.days} goal={RECORD_DAYS_REQUIRED} />
              <div className="min-w-0 flex-1">
                <p className="text-[0.7rem] uppercase tracking-widest text-gray-500">{tx("proofTitle")} · Proof progress</p>
                <p className="mt-1 font-serif text-xl font-extrabold leading-tight text-ink">
                  {proof.ready ? tx("proofReady") : tx("proofNeed", { n: proof.needed })}
                </p>
                <p className="mt-1 text-sm text-gray-600">
                  {proof.ready ? "Your Work Record can be sent to a union." : `${proof.needed} more days to reach ${RECORD_DAYS_REQUIRED}, the number a welfare board asks for.`}
                </p>
                <Link href="/record" className="mt-2 inline-flex items-center gap-1 text-sm font-bold text-sky-800 underline decoration-dotted underline-offset-4">{tx("viewRecord")} <ArrowIcon className="h-4 w-4" /></Link>
              </div>
            </div>
          </section>

          <section className="rounded-3xl bg-white p-4">
            <div className="mb-3 border-b border-dashed border-gray-300 pb-3"><WeekStrip loggedDates={new Set(live(entries).filter((e) => (e.kind ?? "work") === "work").map((e) => e.date))} /></div>
            <p className="mb-1 text-xs uppercase tracking-widest text-gray-500">{tx("today")} · Today</p>
            {todayEntries.length ? (
              todayEntries.map((e) => (
                <p key={e.id} className="text-lg font-semibold">
                  <span className={`mr-2 inline-block h-2.5 w-2.5 rounded-full ${e.status === "complete" ? "bg-green-600" : "bg-amber-400"}`} />{e.employer_name ?? "—"} · {e.day_fraction === 0.5 ? tx("halfDay") : `${e.hours ?? "?"} ${tx("sHours")}`} · ₹{e.agreed_rate_inr ?? "?"}
                </p>
              ))
            ) : (
              <p className="font-serif text-lg text-gray-600"><span className="mr-2 inline-block h-2.5 w-2.5 rounded-full border border-dashed border-gray-400" />{tx("nothingToday")}</p>
            )}
          </section>

          <div className="grid grid-cols-2 gap-3">
            <button type="button" disabled={busy} onClick={() => void runFlowFor({ intent: "HISAAB" })} className="tile tile-ink">
              <AbacusIcon className="mb-3 h-8 w-8 opacity-90" />
              <span className="block font-serif text-xl font-bold leading-tight">{tx("tileHisaab")}</span>
              <span className="text-xs opacity-70">hear the week</span>
            </button>
            <button type="button" disabled={busy} onClick={() => void runFlowFor({ intent: "GET_RECORD" })} className="tile tile-leaf">
              <ScrollIcon className="mb-3 h-8 w-8 opacity-90" />
              <span className="block font-serif text-xl font-bold leading-tight">{tx("tileRecord")}</span>
              <span className="text-xs opacity-70">my work record</span>
            </button>
            <button type="button" disabled={busy} onClick={() => void runFlowFor({ intent: "RECONCILE" })} className="tile tile-turmeric col-span-2 flex items-center gap-3 !py-4">
              <HandshakeIcon className="h-8 w-8" />
              <span><span className="block font-serif text-xl font-bold leading-tight">{tx("tileSettle")}</span><span className="text-xs opacity-80">settle up with the contractor</span></span>
            </button>
            <Link href="/shikayat" className="tile tile-brick col-span-2 flex items-center gap-3 !py-4">
              <WarnIcon className="h-8 w-8" />
              <span><span className="block font-serif text-xl font-bold leading-tight">{tx("tileComplaint")}</span><span className="text-xs opacity-80">unpaid wages: where and how to complain</span></span>
            </Link>
          </div>

          <div className="flex items-center justify-between">
            <Link href="/ledger" className="chip-link"><BookIcon className="h-5 w-5" />{tx("ledger")} <span className="text-xs font-normal text-gray-500">Ledger</span></Link>
            {!tap.open && !draft && (
              <button type="button" onClick={() => openTap(null)} className="chip-link"><HandIcon className="h-5 w-5" />{tx("tapFill")}</button>
            )}
          </div>
          {demoLink}
        </>
      )}
      {hud && <Hud m={metrics} />}
      <SavedStamp at={stampAt} />
    </main>
  );

  async function runFlowFor(hit: IntentHit) {
    if (flowBusy.current) return;
    flowBusy.current = true;
    setBusy(true);
    setReconcile(null);
    try {
      await handleIntent(hit);
    } finally {
      flowBusy.current = false;
      queue.current = [];
      waiter.current = null;
      setButtons(null);
      setBusy(false);
    }
  }
}

/** Which read-back slot a changed field belongs to. */
function slotOf(k: keyof Fields): Slot | null {
  const map: Partial<Record<keyof Fields, Slot>> = {
    date: "date", employer_name: "employer", site: "employer", hours: "hours", overtime_hours: "hours", day_fraction: "hours",
    agreed_rate_inr: "rate", kharchi_inr: "kharchi", advance_inr: "advance", paid_inr: "paid", coworkers: "coworkers",
  };
  return map[k] ?? null;
}
