"use client";
import { CheckIcon, CrossIcon, PlayIcon } from "@/components/Icons";

import { useEffect, useState } from "react";
import { serverVoice, useProviders } from "@/components/ProviderBadge";
import { SAATHI_BN } from "@/lib/phrases-extra";
import { speak } from "@/lib/voice";

// The saathi's phone: opened from the worker's QR (/s#<token>), in person. Bengali, two big buttons, nothing else.
type Ask = { worker_first: string; work_date: string; site: string; status: "open" | "answered" | "expired" };
type View = "loading" | "ask" | "sending" | "done" | "answered" | "expired" | "error";

const bnDate = (iso: string) => iso.split("-").reverse().join("/");

/** This phone's own KaamBahi id, if the saathi uses the app too (to mark A↔B confirmations). Never created here. */
function ownPid(): string | null {
  try {
    return (JSON.parse(localStorage.getItem("kaambahi.pid.v1") ?? "{}") as Record<string, string>).p1 ?? null;
  } catch {
    return null;
  }
}

export default function SaathiPage() {
  const providers = useProviders();
  const [token, setToken] = useState("");
  const [ask, setAsk] = useState<Ask | null>(null);
  const [view, setView] = useState<View>("loading");

  useEffect(() => {
    const t = location.hash.slice(1);
    setToken(t);
    if (!t) return setView("error");
    fetch(`/api/saathi?token=${encodeURIComponent(t)}`, { signal: AbortSignal.timeout(6000) })
      .then(async (r) => {
        if (!r.ok) return setView(r.status === 404 ? "expired" : "error");
        const a = (await r.json()) as Ask;
        setAsk(a);
        setView(a.status === "open" ? "ask" : a.status);
      })
      .catch(() => setView("error"));
  }, []);

  async function answer(v: "yes" | "no") {
    setView("sending");
    try {
      const r = await fetch("/api/saathi/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, answer: v, answerer_pid: ownPid() }),
        signal: AbortSignal.timeout(6000),
      });
      if (r.status === 409) return setView("answered");
      if (!r.ok) return setView("error");
      setView("done");
      void speak(SAATHI_BN.thanks, { server: serverVoice(providers), lang: "bn" });
    } catch {
      setView("error");
    }
  }

  return (
    <main lang="bn" className="mx-auto flex min-h-screen max-w-md flex-col gap-5 bg-orange-50 p-5 text-center">
      <h1 className="text-2xl font-bold">সাথীর কাজের দিন যাচাই</h1>
      {view === "loading" && <p className="text-xl">লোড হচ্ছে…</p>}
      {(view === "ask" || view === "sending") && ask && (
        <>
          <p className="rounded-3xl bg-white p-5 text-2xl leading-relaxed shadow">
            <b>{ask.worker_first}</b> বলছেন, <b>{bnDate(ask.work_date)}</b> তারিখে <b>{ask.site}</b> সাইটে আপনি তাঁর সাথে কাজ করেছেন।
          </p>
          <p className="text-3xl font-bold">এটা কি ঠিক?</p>
          <button type="button" onClick={() => void speak(SAATHI_BN.listen, { server: serverVoice(providers), lang: "bn" })} className="mx-auto rounded-full bg-sky-600 px-6 py-3 text-xl font-bold text-white">
            <PlayIcon className="mr-1 inline h-5 w-5" />শুনুন
          </button>
          <div className="flex gap-4">
            <button type="button" disabled={view === "sending"} onClick={() => void answer("no")} className="flex-1 rounded-3xl bg-red-600 py-8 text-3xl font-bold text-white shadow disabled:opacity-50"><CrossIcon className="mx-auto mb-1 h-10 w-10" />না</button>
            <button type="button" disabled={view === "sending"} onClick={() => void answer("yes")} className="flex-1 rounded-3xl bg-emerald-600 py-8 text-3xl font-bold text-white shadow disabled:opacity-50"><CheckIcon className="mx-auto mb-1 h-10 w-10" />হ্যাঁ</button>
          </div>
        </>
      )}
      {view === "done" && <p className="rounded-3xl bg-white p-6 text-2xl font-bold text-emerald-700 shadow"><CheckIcon className="mx-auto mb-2 h-12 w-12" />{SAATHI_BN.thanks}</p>}
      {view === "answered" && <p className="rounded-3xl bg-white p-6 text-xl shadow">উত্তর আগেই দেওয়া হয়েছে।</p>}
      {view === "expired" && <p className="rounded-3xl bg-white p-6 text-xl shadow">এই লিংকের মেয়াদ শেষ। নতুন QR চান।</p>}
      {view === "error" && <p className="rounded-3xl bg-white p-6 text-xl text-red-700 shadow">সংযোগ হয়নি, আবার চেষ্টা করুন।</p>}
      <p className="mt-auto text-xs text-gray-500">শুধু উত্তর আর সময় সার্ভারে সই হয়ে থাকে। কোনো ফোন নম্বর বা টাকার হিসাব নেওয়া হয় না।</p>
    </main>
  );
}
