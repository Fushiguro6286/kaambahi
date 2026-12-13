"use client";
import { ArrowIcon, CheckIcon } from "@/components/Icons";
import { useT } from "@/lib/i18n";

import { useRef, useState } from "react";
import MicButton from "./MicButton";
import TapKeypad from "./TapKeypad";
import { useHoldToTalk } from "./useHoldToTalk";
import { speak, speakClips, stopSpeaking, warmMic } from "@/lib/voice";
import { P } from "@/lib/phrases";
import { tokenize } from "@/lib/numbers";
import { saveWorker, type Worker } from "@/lib/ledger";

const TRADES = [
  { icon: "🧱", label: "बेलदार (Beldar)", words: ["beldar", "बेलदार", "mazdoor", "मजदूर", "मज़दूर", "labour"] },
  { icon: "👷", label: "मिस्त्री (Mistri)", words: ["mistri", "मिस्त्री", "mason"] },
  { icon: "🎨", label: "पेंटर (Painter)", words: ["painter", "पेंटर", "rang", "रंग"] },
  { icon: "🪵", label: "बढ़ई (Carpenter)", words: ["carpenter", "badhai", "बढ़ई", "बढई"] },
  { icon: "🔌", label: "बिजली (Electrician)", words: ["electrician", "bijli", "बिजली", "इलेक्ट्रीशियन"] },
  { icon: "🏠", label: "घरेलू काम (Domestic)", words: ["gharelu", "घरेलू", "safai", "सफाई", "बर्तन", "jhadu", "domestic"] },
  { icon: "🚧", label: "नाका मज़दूर (Naka)", words: ["naka", "नाका", "chowk", "चौक"] },
];
const NAME_FILLER = new Set(["mera", "meri", "naam", "hai", "main", "hoon", "hu", "my", "name", "is", "i", "am"]);

type Step = "start" | "consent" | "name" | "trade" | "pin";

/** First-run consent, about 30 s spoken, in plain words. */
const consentLines = () => [P.consent1, P.consent2, P.consent3, P.consent4, P.consent5, P.consent6, P.consent7];

export default function Onboarding({ useSarvam, serverTTS, onDone }: { useSarvam: boolean; serverTTS: boolean; onDone: (w: Worker) => void }) {
  const tx = useT();
  const CONSENT = consentLines(); // read on every render so a language switch re-reads it
  const [step, setStep] = useState<Step>("start");
  const [name, setName] = useState("");
  const [trade, setTrade] = useState("");
  const [pin, setPin] = useState("");
  const [caption, setCaption] = useState("");
  const [consentedAt, setConsentedAt] = useState("");
  const onText = useRef<(t: string) => void>(() => undefined);
  const talk = useHoldToTalk({
    useSarvam,
    onTurn: (r) => {
      if (r.transcript) onText.current(r.transcript);
      else if (r.error) setCaption(r.error === "no-speech-api" ? P.noSpeechApi.hi : P.micDenied.hi);
    },
  });

  async function ask(line: string, handler: (t: string) => void) {
    onText.current = handler;
    setCaption(line);
    await speak(line, { server: serverTTS });
  }

  const cleanName = (t: string) =>
    tokenize(t)
      .filter((x) => !NAME_FILLER.has(x.norm))
      .map((x) => (/^[a-z]/.test(x.raw) ? x.raw[0].toUpperCase() + x.raw.slice(1) : x.raw))
      .join(" ");
  const matchTrade = (t: string) => {
    const low = t.toLowerCase();
    return TRADES.find((tr) => tr.words.some((w) => low.includes(w)))?.label ?? t;
  };
  const askName = () => void ask(P.askName.hi, (t) => setName(cleanName(t)));
  const askTrade = () => void ask(P.askTrade.hi, (t) => setTrade(matchTrade(t)));

  const goTrade = () => {
    setStep("trade");
    askTrade();
  };
  const goPin = () => {
    setStep("pin");
    setCaption(P.askPin.hi);
    void speak(P.askPin.hi, { server: serverTTS });
  };
  const finish = () => {
    const w: Worker = { name: name.trim(), trade: trade.trim(), pin, created_at: new Date().toISOString(), consented_at: consentedAt };
    saveWorker(w);
    void speak(P.welcome(w.name).hi, { server: serverTTS });
    onDone(w);
  };

  const big = "tile tile-leaf w-full !rounded-2xl !py-4 text-center font-serif text-2xl font-extrabold disabled:opacity-40";

  return (
    <div className="space-y-5 py-6">
      {caption && <p className="rounded-2xl bg-white p-3 text-center text-xl font-semibold shadow" aria-live="polite">{caption}</p>}

      {step === "start" && (
        <div className="space-y-5">
          <div className="relative overflow-hidden rounded-3xl bg-white p-5">
            <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-saffron/10" aria-hidden />
            <p className="font-serif text-2xl font-extrabold leading-snug text-ink">{tx("promiseA")}<br />{tx("promiseB")}</p>
            <p className="mt-1 text-sm text-gray-600">Speak one sentence a day. The proof builds itself.</p>
            <ol className="mt-4 space-y-3">
              {[
                ["1", tx("step1"), "Speak your day"],
                ["2", tx("step2"), "It reads it back, you correct it"],
                ["3", tx("step3"), "A signed record a union can check"],
              ].map(([n, hi, en]) => (
                <li key={n} className="flex items-center gap-3 border-b border-dashed border-gray-300 pb-2 last:border-0">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sky-800 font-serif text-lg font-extrabold text-white shadow-[0_3px_0_rgba(0,0,0,.25)]">{n}</span>
                  <span><span className="block font-serif text-lg font-bold leading-tight text-ink">{hi}</span><span className="text-xs text-gray-500">{en}</span></span>
                </li>
              ))}
            </ol>
          </div>
        <button
          type="button"
          onClick={() => {
            setStep("consent");
            void speakClips(CONSENT.map((l) => ({ text: l.hi })), { server: serverTTS });
          }}
          className="tile w-full !rounded-3xl bg-saffron !py-7 text-center font-serif text-3xl font-extrabold" style={{ background: "linear-gradient(155deg,#ee5a3f,#c8321e 60%,#8f2213)" }}
        >
          {tx("start")} <span className="text-xl font-normal opacity-80">(Start)</span> <ArrowIcon className="ml-2 inline h-7 w-7" />
        </button>
        </div>
      )}

      {step === "consent" && (
        <div className="space-y-3">
          <ul className="space-y-2 rounded-2xl bg-white p-4 text-lg shadow">
            {CONSENT.slice(1, 6).map((l) => (
              <li key={l.en}>
                {l.hi}
                <span className="block text-xs text-gray-500">{l.en}</span>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              setConsentedAt(new Date().toISOString());
              setStep("name");
              void warmMic(); // ask for the mic now, during onboarding, and keep it warm
              askName();
            }}
            className={big}
          >
            <CheckIcon className="mr-2 inline h-6 w-6" />{tx("agree")} (I agree)
          </button>
        </div>
      )}

      {step === "name" && (
        <div className="space-y-4">
          <MicButton size="md" state={talk.listening ? "listening" : "idle"} level={talk.level} onPressStart={talk.pressStart} onPressEnd={talk.pressEnd} />
          {talk.interim && <p className="text-center text-gray-600">{talk.interim}</p>}
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={`${tx("namePh")} (Name)`}
            aria-label="नाम (name)"
            className="w-full rounded-2xl border-2 p-4 text-2xl"
          />
          <button type="button" disabled={!name.trim()} onClick={goTrade} className={big}>
            {tx("next")} <ArrowIcon className="ml-1 inline h-5 w-5" />
          </button>
        </div>
      )}

      {step === "trade" && (
        <div className="space-y-4">
          <MicButton size="md" state={talk.listening ? "listening" : "idle"} level={talk.level} onPressStart={talk.pressStart} onPressEnd={talk.pressEnd} />
          <div className="grid grid-cols-2 gap-2">
            {TRADES.map((t) => (
              <button
                key={t.label}
                type="button"
                onClick={() => setTrade(t.label)}
                className={`rounded-2xl p-3 text-left shadow ${trade === t.label ? "bg-saffron text-white" : "bg-white"}`}
              >
                <span className="text-3xl" aria-hidden>{t.icon}</span> <span className="font-semibold">{t.label}</span>
              </button>
            ))}
          </div>
          <input
            value={trade}
            onChange={(e) => setTrade(e.target.value)}
            placeholder={`${tx("tradePh")} (Trade)`}
            aria-label="काम (trade)"
            className="w-full rounded-2xl border-2 p-4 text-xl"
          />
          <button type="button" disabled={!trade.trim()} onClick={goPin} className={big}>
            {tx("next")} <ArrowIcon className="ml-1 inline h-5 w-5" />
          </button>
        </div>
      )}

      {step === "pin" && (
        <div className="space-y-4">
          <TapKeypad value={pin} onChange={setPin} maxLength={4} mask label={`${tx("pinLabel")} (4-digit PIN)`} />
          <button type="button" disabled={pin.length !== 4} onClick={finish} className={big}>
            <CheckIcon className="mr-2 inline h-6 w-6" />{tx("finish")}
          </button>
        </div>
      )}
    </div>
  );
}
