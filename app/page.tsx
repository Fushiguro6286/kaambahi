"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import MicButton from "@/components/MicButton";
import EntryCard from "@/components/EntryCard";
import TapEntry from "@/components/TapEntry";
import TapKeypad from "@/components/TapKeypad";
import Onboarding from "@/components/Onboarding";
import ProviderBadge, { serverVoice, useProviders } from "@/components/ProviderBadge";
import { ANSWER_WAIT_MS, LOW_CONFIDENCE, MAX_FAILURES_BEFORE_TAP } from "@/lib/config";
import { STATE_WAGE, wageWarning } from "@/lib/wage";
import {
  classifyAnswer,
  detectIntent,
  detectLang,
  extract,
  isoDate,
  matchKnownName,
  parseCorrection,
  sanityCheck,
  type Answer,
  type ExtractContext,
  type Fields,
} from "@/lib/extract";
import {
  addEntry,
  clearAll,
  knownNames,
  loadEntries,
  loadWorker,
  siteFor,
  usualRate,
  type Entry,
  type Worker,
} from "@/lib/ledger";
import { proofStatus, weeklyHisaab, type Hisaab } from "@/lib/hisaab";
import { formatINR, parseHindiNumber } from "@/lib/numbers";
import { hisaabLine, P, readBack, type Lang } from "@/lib/phrases";
import { hasBrowserSTT, listen, playChime, QUIET_RMS, speak, stopSpeaking, type ListenHandle, type ListenResult } from "@/lib/voice";
import { loadDemo } from "@/lib/seed";

type Line = string | { hi: string; en: string };
type Reply = { kind: Answer; text: string };

export default function Home() {
  const router = useRouter();
  const providers = useProviders();
  const [mounted, setMounted] = useState(false);
  const [worker, setWorker] = useState<Worker | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [level, setLevel] = useState(0);
  const [live, setLive] = useState("");
  const [caption, setCaption] = useState("");
  const [draft, setDraft] = useState<Fields | null>(null);
  const [awaitingAnswer, setAwaitingAnswer] = useState(false);
  const [tap, setTap] = useState<{ open: boolean; initial: Fields | null; transcript: string }>({ open: false, initial: null, transcript: "" });
  const [hisaab, setHisaab] = useState<Hisaab | null>(null);
  const [voiceOK, setVoiceOK] = useState(true);
  const [settings, setSettings] = useState<"closed" | "open" | "confirm1" | "confirm2">("closed");
  const [pin, setPin] = useState("");
  const [demoConfirm, setDemoConfirm] = useState(false);

  // Async voice flows read the latest values through refs.
  const entriesRef = useRef<Entry[]>([]);
  const prov = useRef(providers);
  prov.current = providers;
  const lang = useRef<Lang>("hi");
  const failures = useRef(0);
  const listenRef = useRef<ListenHandle | null>(null);
  const answerRef = useRef<((r: Reply) => void) | null>(null);

  useEffect(() => {
    setWorker(loadWorker());
    const e = loadEntries();
    entriesRef.current = e;
    setEntries(e);
    setMounted(true);
  }, []);

  useEffect(() => {
    const ok = hasBrowserSTT() || (providers.sarvam && typeof MediaRecorder !== "undefined");
    setVoiceOK(ok);
    if (!ok) setTap((t) => ({ ...t, open: true }));
  }, [providers.sarvam]);

  function refresh() {
    const e = loadEntries();
    entriesRef.current = e;
    setEntries(e);
  }

  function ctx(): ExtractContext {
    const e = entriesRef.current;
    return { now: new Date(), knownNames: knownNames(e), siteFor: (emp) => siteFor(e, emp) };
  }

  async function say(line: Line) {
    const text = typeof line === "string" ? line : line[lang.current];
    setCaption(text);
    await speak(text, { server: serverVoice(prov.current), lang: lang.current });
  }

  async function hear(firstSpeechMs?: number): Promise<ListenResult> {
    setLive("");
    setListening(true);
    const h = listen({ useSarvam: prov.current.sarvam, firstSpeechMs, onLevel: setLevel, onInterim: setLive });
    listenRef.current = h;
    const r = await h.result;
    if (listenRef.current === h) listenRef.current = null;
    setListening(false);
    if (r.transcript) {
      setLive(r.transcript);
      lang.current = detectLang(r.transcript);
    }
    return r;
  }

  function openTap(initial: Fields | null, transcript = "") {
    setDraft(null);
    setTap({ open: true, initial, transcript });
  }

  // ---------- main mic ----------
  async function onMic() {
    if (listening) {
      listenRef.current?.stop();
      return;
    }
    if (busy) return;
    stopSpeaking();
    setHisaab(null);
    setBusy(true);
    try {
      const r = await hear();
      await handleUtterance(r);
    } finally {
      setBusy(false);
      setAwaitingAnswer(false);
    }
  }

  async function handleUtterance(r: ListenResult) {
    if (r.error === "mic-denied" || r.error === "no-mic") {
      await say(P.micDenied);
      return openTap(null);
    }
    if (r.error === "no-speech-api") {
      setVoiceOK(false);
      await say(P.noSpeechApi);
      return openTap(null);
    }
    const unclear = !r.transcript || (r.confidence > 0 && r.confidence < LOW_CONFIDENCE) || (r.peak > 0 && r.peak < QUIET_RMS && r.transcript.length < 4);
    if (unclear) {
      failures.current++;
      await say(P.notClear);
      if (failures.current >= MAX_FAILURES_BEFORE_TAP) {
        await say(P.tapMode);
        openTap(null, r.transcript);
      }
      return;
    }
    failures.current = 0;
    const intent = detectIntent(r.transcript);
    if (intent === "hisaab") return doHisaab();
    if (intent === "proof") return doProof();
    await entryFlow(r.transcript);
  }

  async function extractFields(transcript: string): Promise<Fields> {
    const c = ctx();
    if (prov.current.openai) {
      try {
        const res = await fetch("/api/extract", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ transcript, today: isoDate(new Date()), knownNames: c.knownNames }),
        });
        if (res.ok) {
          const f = (await res.json()) as Fields;
          const known = c.knownNames ?? [];
          if (f.employer_name) f.employer_name = matchKnownName(f.employer_name, known) ?? f.employer_name;
          f.coworkers = f.coworkers.map((n) => matchKnownName(n, known) ?? n);
          if (!f.site && f.employer_name) f.site = c.siteFor?.(f.employer_name) ?? null;
          return f;
        }
      } catch {
        /* fall back to rules */
      }
    }
    return extract(transcript, c);
  }

  async function entryFlow(transcript: string) {
    let f = await extractFields(transcript);
    setDraft(f);

    // Ask only for what is missing, one question at a time, max 2.
    let asked = 0;
    for (const key of ["agreed_rate_inr", "hours"] as const) {
      if (f[key] !== null || asked >= 2) continue;
      asked++;
      await say(key === "hours" ? P.askHours : P.askRate);
      const r = await hear(ANSWER_WAIT_MS);
      const n = r.transcript ? parseHindiNumber(r.transcript) : null;
      if (n !== null) {
        f = { ...f, [key]: n };
        setDraft(f);
      }
    }

    const issue = sanityCheck(f, usualRate(entriesRef.current));
    if (issue) {
      await say(P.sanity(issue.heard, issue.suggestion));
      const r = await hear(ANSWER_WAIT_MS);
      const n = r.transcript ? parseHindiNumber(r.transcript) : null;
      if (n !== null) f = { ...f, [issue.field]: n };
      setDraft(f);
    }
    await confirmLoop(f, transcript, true);
  }

  function toReply(text: string, f: Fields): Reply | null {
    const kind = classifyAnswer(text);
    if (kind) return { kind, text };
    if (text && parseCorrection(text, f, ctx())) return { kind: "no", text }; // "750 tay hua" without "nahi"
    return null;
  }

  /** Listen for haan/nahi (asking once more after 8 s of silence) while ✅/❌ buttons also work. */
  function waitAnswer(f: Fields, voice: boolean): Promise<Reply> {
    return new Promise((resolve) => {
      let settled = false;
      const done = (r: Reply) => {
        if (settled) return;
        settled = true;
        answerRef.current = null;
        listenRef.current?.stop();
        setAwaitingAnswer(false);
        resolve(r);
      };
      answerRef.current = done;
      setAwaitingAnswer(true);
      if (!voice) return;
      void (async () => {
        for (let attempt = 0; attempt < 2 && !settled; attempt++) {
          const r = await hear(ANSWER_WAIT_MS);
          if (settled) return;
          if (r.error) return; // no mic: buttons only
          const reply = toReply(r.transcript, f);
          if (reply) return done(reply);
          if (attempt === 0) await say(P.askAgain);
        }
      })();
    });
  }

  async function relisten() {
    if (listening || !answerRef.current || !draft) return;
    const r = await hear(ANSWER_WAIT_MS);
    const reply = toReply(r.transcript, draft);
    if (reply) answerRef.current?.(reply);
  }

  async function confirmLoop(f: Fields, transcript: string, voice: boolean) {
    for (let round = 0; round < 6; round++) {
      setDraft(f);
      await say(`${readBack(f, lang.current)} ${P.isItRight[lang.current]}`);
      const ans = await waitAnswer(f, voice);
      if (ans.kind === "yes") return save(f, transcript);
      if (ans.kind === "cancel") {
        setDraft(null);
        return say(P.discarded);
      }
      let upd = ans.text ? parseCorrection(ans.text, f, ctx()) : null;
      if (!upd && voice) {
        await say(P.whatIsWrong);
        const r = await hear(ANSWER_WAIT_MS);
        upd = r.transcript ? parseCorrection(r.transcript, f, ctx()) : null;
      }
      if (!upd) {
        if (voice) await say(P.notUnderstood);
        return openTap(f, transcript);
      }
      f = { ...f, ...upd };
    }
    openTap(f, transcript);
  }

  async function save(f: Fields, transcript: string) {
    const e = await addEntry(f, transcript);
    if (!e) return say(P.saveFailed);
    refresh();
    setDraft(null);
    playChime();
    await say(e.status === "complete" ? P.saved : P.savedIncomplete);
  }

  async function doHisaab() {
    const h = weeklyHisaab(entriesRef.current);
    setHisaab(h);
    await say(hisaabLine(h, lang.current));
  }

  async function doProof() {
    const p = proofStatus(entriesRef.current);
    if (p.ready) {
      void say(P.proofReady(p.days));
      router.push("/record");
    } else await say(P.proofNotReady(p.days, p.needed));
  }

  async function onTapSubmit(f: Fields) {
    const transcript = tap.transcript || "(बटन से भरा / tap entry)";
    setTap({ open: false, initial: null, transcript: "" });
    setBusy(true);
    try {
      await confirmLoop(f, transcript, false);
    } finally {
      setBusy(false);
    }
  }

  async function onDemo() {
    const hasReal = entries.length > 0 && !worker?.demo;
    if (hasReal && !demoConfirm) return setDemoConfirm(true);
    setDemoConfirm(false);
    if (await loadDemo()) {
      setWorker(loadWorker());
      refresh();
      lang.current = "hi";
      void say(P.demoLoaded);
    }
  }

  function wipe() {
    if (pin !== worker?.pin) return setPin("");
    clearAll();
    setWorker(null);
    refresh();
    setSettings("closed");
    setPin("");
    setDraft(null);
    setHisaab(null);
  }

  if (!mounted) return <main className="mx-auto min-h-screen max-w-md p-4" />;

  const today = isoDate(new Date());
  const todayEntries = entries.filter((e) => e.date === today);
  const employers = [...new Set(entries.map((e) => e.employer_name).filter((n): n is string => !!n))].slice(-4);
  const demoLink = (
    <button type="button" onClick={onDemo} className="mx-auto block text-sm text-sky-800 underline">
      {demoConfirm ? "पक्का? आपका डेटा डेमो से बदल जाएगा — फिर दबाएँ" : "🧪 Demo data load karo"}
    </button>
  );

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-4 p-4 pb-10">
      <header className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-3xl font-bold text-saffron">कामबही <span className="text-lg text-ink">KaamBahi</span></h1>
          <p className="text-sm text-gray-600">आपकी आवाज़ ही आपकी पर्ची · your voice is your payslip</p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <ProviderBadge status={providers} />
          {worker && (
            <button type="button" onClick={() => setSettings(settings === "closed" ? "open" : "closed")} aria-label="सेटिंग (settings)" className="text-2xl">
              ⚙️
            </button>
          )}
        </div>
      </header>

      {!voiceOK && <p className="rounded-2xl bg-red-100 p-3 text-center font-semibold text-red-800" role="alert">🚫 {P.noSpeechApi.hi}</p>}

      {!worker ? (
        <>
          <Onboarding useSarvam={providers.sarvam} serverTTS={serverVoice(providers)} onDone={(w) => setWorker(w)} />
          {demoLink}
        </>
      ) : (
        <>
          {settings !== "closed" && (
            <section className="space-y-3 rounded-3xl bg-white p-4 shadow">
              <p>👤 {worker.name} · {worker.trade}</p>
              <p className="text-xs text-gray-500">
                न्यूनतम मज़दूरी · {STATE_WAGE.state} ({STATE_WAGE.skill}):{" "}
                {STATE_WAGE.verified_on ? `₹${formatINR(STATE_WAGE.rupees_per_day)} · ${STATE_WAGE.source_url} · लागू ${STATE_WAGE.effective_from} · जाँचा ${STATE_WAGE.verified_on}` : "अभी जाँचा नहीं गया (not yet verified) — config/states/DL.json"}
              </p>
              {settings === "open" && (
                <button type="button" onClick={() => setSettings("confirm1")} className="w-full rounded-2xl bg-red-100 py-3 font-bold text-red-800">
                  🗑 सब मिटाओ (Delete all data)
                </button>
              )}
              {settings === "confirm1" && (
                <div className="space-y-2">
                  <p className="font-bold text-red-700">⚠️ पक्का? सारा हिसाब हमेशा के लिए मिट जाएगा।</p>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setSettings("open")} className="flex-1 rounded-2xl bg-gray-100 py-3">✖ नहीं</button>
                    <button type="button" onClick={() => setSettings("confirm2")} className="flex-1 rounded-2xl bg-red-600 py-3 font-bold text-white">हाँ, आगे</button>
                  </div>
                </div>
              )}
              {settings === "confirm2" && (
                <div className="space-y-2">
                  <TapKeypad value={pin} onChange={setPin} maxLength={4} mask label={`🔒 पिन डालकर पक्का करें${worker.demo ? " (demo PIN 1234)" : ""}`} />
                  <button type="button" disabled={pin.length !== 4} onClick={wipe} className="w-full rounded-2xl bg-red-600 py-3 font-bold text-white disabled:opacity-40">
                    🗑 सब मिटाओ
                  </button>
                </div>
              )}
            </section>
          )}

          <p className="text-xl">🙏 नमस्ते, <b>{worker.name}</b></p>

          {voiceOK && (
            <MicButton state={listening ? "listening" : busy ? "busy" : "idle"} level={level} onClick={onMic} disabled={busy && !listening} />
          )}

          <section aria-live="polite" className="min-h-[4.5rem] space-y-1 rounded-2xl bg-white p-3 shadow-inner">
            <p className="text-lg">🗣 {live || <span className="text-gray-400">{P.speakNow.hi}</span>}</p>
            {caption && <p className="text-base font-semibold text-sky-900">🔊 {caption}</p>}
          </section>

          {draft && (
            <section className="space-y-3">
              <EntryCard fields={draft} />
              {awaitingAnswer && (
                <div className="space-y-2">
                  <div className="flex gap-3">
                    <button type="button" onClick={() => answerRef.current?.({ kind: "no", text: "" })} aria-label="नहीं, गलत है (No)" className="flex-1 rounded-3xl bg-red-500 py-5 text-4xl text-white shadow">❌</button>
                    <button type="button" onClick={() => answerRef.current?.({ kind: "yes", text: "" })} aria-label="हाँ, सही है (Yes)" className="flex-[2] rounded-3xl bg-leaf py-5 text-4xl text-white shadow">✅</button>
                  </div>
                  <div className="flex justify-between text-sm">
                    <button type="button" onClick={() => answerRef.current?.({ kind: "cancel", text: "" })} className="text-gray-600 underline">🗑 छोड़ो (discard)</button>
                    {voiceOK && !listening && <button type="button" onClick={relisten} className="text-sky-800 underline">🎤 फिर से सुनो</button>}
                  </div>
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

          {hisaab && (
            <section className="grid grid-cols-3 gap-2 rounded-3xl bg-white p-4 text-center shadow-lg">
              <p className="col-span-3 text-sm text-gray-600">पिछले 7 दिन · {hisaab.days} दिन काम</p>
              <div><p className="text-xs">💰 बनता है</p><p className="text-2xl font-bold">₹{formatINR(hisaab.earned)}</p></div>
              <div><p className="text-xs">✅ मिला</p><p className="text-2xl font-bold text-green-700">₹{formatINR(hisaab.received)}</p></div>
              <div><p className="text-xs">⏳ बाकी</p><p className="text-2xl font-bold text-red-600">₹{formatINR(hisaab.owed)}</p></div>
              {hisaab.lowRateEmployers.map((e) => (
                <div key={e} className="col-span-3 rounded-xl bg-red-50 p-2 text-sm font-semibold text-red-700">
                  <p>⚠️ {wageWarning(e).hi}</p>
                  {wageWarning(e).source && <p className="text-xs font-normal">स्रोत (source): {wageWarning(e).source}</p>}
                </div>
              ))}
            </section>
          )}

          <section className="rounded-3xl bg-white p-4 shadow">
            <p className="mb-1 text-sm text-gray-500">📅 आज (Today)</p>
            {todayEntries.length ? (
              todayEntries.map((e) => (
                <p key={e.id} className="text-lg font-semibold">
                  {e.status === "complete" ? "🟢" : "🟠"} {e.employer_name ?? "—"} · {e.hours ?? "?"} घंटे · ₹{e.agreed_rate_inr ?? "?"}
                </p>
              ))
            ) : (
              <p className="text-lg">⚪ आज का काम अभी दर्ज नहीं — 🎤 दबाकर बोलिए</p>
            )}
          </section>

          <div className="grid grid-cols-2 gap-3">
            <button type="button" disabled={busy} onClick={() => { setBusy(true); void doHisaab().finally(() => setBusy(false)); }}
              className="rounded-3xl bg-sky-600 py-6 text-xl font-bold text-white shadow-lg disabled:opacity-50">
              <span className="block text-4xl" aria-hidden>🧮</span>हिसाब सुनाओ
            </button>
            <button type="button" disabled={busy} onClick={() => void doProof()}
              className="rounded-3xl bg-emerald-600 py-6 text-xl font-bold text-white shadow-lg disabled:opacity-50">
              <span className="block text-4xl" aria-hidden>📜</span>मेरा सबूत
            </button>
          </div>

          <div className="flex items-center justify-between">
            <Link href="/ledger" className="rounded-2xl bg-white px-4 py-3 font-semibold shadow">📒 खाता (Ledger)</Link>
            {!tap.open && !draft && (
              <button type="button" onClick={() => openTap(null)} className="rounded-2xl bg-white px-4 py-3 font-semibold shadow">✋ बटन से भरें</button>
            )}
          </div>
          {demoLink}
        </>
      )}
    </main>
  );
}
