"use client";
import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import LanguagePicker from "@/components/LanguagePicker";
import TapKeypad from "@/components/TapKeypad";
import { ArrowIcon, CheckIcon, LockIcon, PlusIcon } from "@/components/Icons";
import { accounts, getSession, initials, login, lockedForMs, MAIN_PROFILE, PIN_LENGTH, PROTECTED_PATHS, signUp, startSession } from "@/lib/auth";
import { useT } from "@/lib/i18n";

export const LOGOUT_EVENT = "kaambahi:logout";
const TRADES = ["बेलदार · Beldar", "मिस्त्री · Mistri", "पेंटर · Painter", "बढ़ई · Carpenter", "बिजली · Electrician", "घरेलू · Domestic", "नाका · Naka"];

/** Keeps Home, Ledger and Record behind a login once an account exists on this phone. Other pages stay public. */
export default function AuthGate({ children }: { children: React.ReactNode }) {
  const path = usePathname() ?? "/";
  const guarded = PROTECTED_PATHS.includes(path);
  const [state, setState] = useState<"checking" | "locked" | "open">("checking");

  useEffect(() => {
    if (!guarded) return;
    const { worker } = accounts();
    const wantsDemo = new URLSearchParams(location.search).get("demo") === "1";
    if (!worker || getSession()) return setState("open");
    if (wantsDemo && worker.demo) {
      startSession(MAIN_PROFILE); // /?demo=1 on a phone that already holds the demo: straight in
      return setState("open");
    }
    setState("locked");
  }, [guarded, path]);

  useEffect(() => {
    const lock = () => setState("locked");
    window.addEventListener(LOGOUT_EVENT, lock);
    return () => window.removeEventListener(LOGOUT_EVENT, lock);
  }, []);

  useEffect(() => {
    // the bottom dock hides itself while the login screen is up
    if (state === "locked") document.body.dataset.locked = "1";
    else delete document.body.dataset.locked;
    return () => void delete document.body.dataset.locked;
  }, [state]);

  if (!guarded) return <>{children}</>;
  if (state === "checking") return null;
  if (state === "locked") return <AuthScreen onDone={() => setState("open")} />;
  return <>{children}</>;
}

function AuthScreen({ onDone }: { onDone: () => void }) {
  const tx = useT();
  const { worker, list } = accounts();
  const [tab, setTab] = useState<"login" | "signup">("login");
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-5 p-4 pb-10">
      <header className="masthead space-y-3 pt-1">
        <h1 className="wordmark text-[2.6rem]">कामबही<span className="seal" aria-hidden>क</span></h1>
        <div className="ink-rule" aria-hidden />
        <LanguagePicker variant="compact" />
      </header>
      <div className="seg" role="tablist">
        {(["login", "signup"] as const).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={tab === k ? "seg-on" : ""}>
            {tx(k)}
          </button>
        ))}
      </div>
      {tab === "login" ? <LoginPane list={list} onDone={onDone} demo={!!worker?.demo} onNew={() => setTab("signup")} /> : <SignUpPane onDone={onDone} />}
      <p className="flex items-start gap-2 text-center text-xs text-gray-500">
        <LockIcon className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{tx("deviceNote")}</span>
      </p>
    </main>
  );
}

function LoginPane({ list, onDone, demo, onNew }: { list: ReturnType<typeof accounts>["list"]; onDone: () => void; demo: boolean; onNew: () => void }) {
  const tx = useT();
  const [id, setId] = useState<string | null>(list.length === 1 ? list[0].id : null);
  const [pin, setPin] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [wait, setWait] = useState(() => (typeof window === "undefined" ? 0 : lockedForMs()));

  useEffect(() => {
    if (wait <= 0) return;
    const t = setInterval(() => setWait(lockedForMs()), 500);
    return () => clearInterval(t);
  }, [wait]);

  const attempt = useCallback(
    (value: string) => {
      if (!id) return;
      const r = login(id, value);
      if (r.ok) return onDone();
      setShake((n) => n + 1);
      setPin("");
      if (r.reason === "locked") {
        setWait(r.waitMs ?? 30000);
        setMsg(null);
      } else setMsg(`${tx("wrongPin")} · ${tx("triesLeft", { n: r.left ?? 0 })}`);
    },
    [id, onDone, tx],
  );

  if (!id) {
    return (
      <section className="space-y-3">
        <h2 className="font-serif text-2xl font-extrabold text-ink">{tx("welcomeBack")}</h2>
        <p className="text-sm text-gray-600">{tx("chooseAccount")}</p>
        <ul className="space-y-2">
          {list.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => setId(p.id)} className="acct-card">
                <span className="avatar">{initials(p.name)}</span>
                <span className="min-w-0 flex-1 text-left">
                  <span className="block truncate font-serif text-lg font-extrabold text-ink">{p.name}</span>
                  <span className="block truncate text-xs text-gray-500">{p.trade}</span>
                </span>
                <ArrowIcon className="h-5 w-5 text-sky-800" />
              </button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={onNew} className="chip-link w-full justify-center"><PlusIcon className="h-5 w-5" />{tx("newAccount")}</button>
        {demo && <p className="rounded-xl border border-dashed border-gray-300 p-2 text-center text-xs text-gray-500">Demo PINs · Sunil 1234 · Sunita 5678</p>}
      </section>
    );
  }
  const who = list.find((p) => p.id === id)!;
  return (
    <section className="space-y-4">
      <div className="flex items-center gap-3">
        <span className="avatar">{initials(who.name)}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-serif text-xl font-extrabold text-ink">{who.name}</p>
          <p className="text-xs text-gray-500">{tx("enterPin")}</p>
        </div>
        {list.length > 1 && (
          <button type="button" onClick={() => { setId(null); setPin(""); setMsg(null); }} className="text-sm font-bold text-sky-800 underline decoration-dotted underline-offset-4">
            {tx("switchAcct")}
          </button>
        )}
      </div>
      <div key={shake} className={shake ? "shake" : ""}>
        <TapKeypad
          value={pin}
          maxLength={PIN_LENGTH}
          mask
          onChange={(v) => {
            if (wait > 0) return;
            setMsg(null);
            setPin(v);
            if (v.length === PIN_LENGTH) attempt(v);
          }}
        />
      </div>
      {wait > 0 && <p role="alert" className="rounded-xl bg-red-100 p-3 text-center text-sm font-bold text-red-800">{tx("tooMany", { n: Math.ceil(wait / 1000) })}</p>}
      {msg && wait <= 0 && <p role="alert" className="text-center text-sm font-bold text-red-700">{msg}</p>}
      {demo && <p className="rounded-xl border border-dashed border-gray-300 p-2 text-center text-xs text-gray-500">Demo PINs · Sunil 1234 · Sunita 5678</p>}
    </section>
  );
}

function SignUpPane({ onDone }: { onDone: () => void }) {
  const tx = useT();
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [name, setName] = useState("");
  const [trade, setTrade] = useState("");
  const [pin, setPin] = useState("");
  const [pin2, setPin2] = useState("");
  const [err, setErr] = useState<string | null>(null);

  function create(confirm: string) {
    if (confirm !== pin) {
      setErr(tx("pinMismatch"));
      setPin2("");
      return;
    }
    const r = signUp(name, trade, pin);
    if (r.ok) return onDone();
    setErr(r.reason === "taken" ? tx("nameTaken") : tx("nameShort"));
    setStep(0);
  }
  return (
    <section className="space-y-4">
      <div>
        <h2 className="font-serif text-2xl font-extrabold text-ink">{tx("newAccount")}</h2>
        <p className="text-sm text-gray-600">{tx("welcomeNew")}</p>
      </div>
      <ol className="flex items-center gap-2" aria-label="steps">
        {[0, 1, 2].map((i) => (
          <li key={i} className={`step-dot ${i <= step ? "step-dot-on" : ""}`}>{i < step ? <CheckIcon className="h-3.5 w-3.5" /> : i + 1}</li>
        ))}
      </ol>
      {err && <p role="alert" className="rounded-xl bg-red-100 p-2 text-center text-sm font-bold text-red-800">{err}</p>}
      {step === 0 && (
        <div className="space-y-3">
          <input value={name} onChange={(e) => { setName(e.target.value); setErr(null); }} placeholder={tx("fullName")} aria-label={tx("fullName")} autoComplete="off" className="field" />
          <p className="text-xs font-semibold uppercase tracking-widest text-gray-500">{tx("tradeQ")}</p>
          <div className="flex flex-wrap gap-2">
            {TRADES.map((t) => (
              <button key={t} type="button" onClick={() => setTrade(t)} className={`chip-pick ${trade === t ? "chip-pick-on" : ""}`}>{t}</button>
            ))}
          </div>
          <input value={trade} onChange={(e) => setTrade(e.target.value)} placeholder={tx("tradePh")} aria-label={tx("tradePh")} className="field" />
          <button type="button" disabled={name.trim().length < 2} onClick={() => setStep(1)} className="tile tile-leaf w-full !rounded-2xl !py-4 text-center font-serif text-xl font-extrabold disabled:opacity-40">
            {tx("next")} <ArrowIcon className="ml-1 inline h-5 w-5" />
          </button>
        </div>
      )}
      {step === 1 && (
        <div className="space-y-3">
          <TapKeypad value={pin} maxLength={PIN_LENGTH} mask label={tx("createPin")} onChange={(v) => { setPin(v); setErr(null); if (v.length === PIN_LENGTH) setTimeout(() => setStep(2), 220); }} />
          <button type="button" onClick={() => { setStep(0); setPin(""); }} className="text-sm font-bold text-sky-800 underline decoration-dotted underline-offset-4">{tx("back")}</button>
        </div>
      )}
      {step === 2 && (
        <div className="space-y-3">
          <TapKeypad value={pin2} maxLength={PIN_LENGTH} mask label={tx("confirmPin")} onChange={(v) => { setPin2(v); setErr(null); if (v.length === PIN_LENGTH) create(v); }} />
          <button type="button" onClick={() => { setStep(1); setPin(""); setPin2(""); }} className="text-sm font-bold text-sky-800 underline decoration-dotted underline-offset-4">{tx("back")}</button>
        </div>
      )}
    </section>
  );
}
