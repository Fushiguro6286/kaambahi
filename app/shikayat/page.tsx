"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import DemoStamp from "@/components/DemoStamp";
import { PrintIcon, SpeakerIcon, WarnIcon } from "@/components/Icons";
import { serverVoice, useProviders } from "@/components/ProviderBadge";
import { claims, type Claim } from "@/lib/complaint";
import { live, loadEntries, loadWorker, type Worker } from "@/lib/ledger";
import { formatINR } from "@/lib/numbers";
import { activeProfileId, asWorker, forProfile, loadProfiles } from "@/lib/profiles";
import { speakClips } from "@/lib/voice";
import { isBelowMinimum, wageWarning } from "@/lib/wage";

const d = (iso: string) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "—");

// Where a worker can take an unpaid-wage claim. Every line carries its source; the app files nothing itself.
const WHERE = [
  {
    hi: "यूनियन साथी को दिखाएँ",
    en: "Show it to your union",
    body: "A registered trade union you belong to can file the wage claim for you.",
    src: "Code on Wages, 2019, s.45(4)",
    href: "https://www.indiacode.nic.in/bitstream/123456789/15793/1/aA2019-29.pdf",
  },
  {
    hi: "SAMADHAN पोर्टल पर शिकायत",
    en: "File on SAMADHAN, free",
    body: "The Ministry of Labour & Employment's complaint portal. No fee. A Common Service Centre (CSC) or the UMANG app can file it with you.",
    src: "samadhan.labour.gov.in · FAQ",
    href: "https://samadhan.labour.gov.in/faqs",
  },
  {
    hi: "श्रम विभाग / लेबर इंस्पेक्टर",
    en: "Your state Labour Department",
    body: "You can apply to the wage authority yourself. Take this page and your phone with the voice notes.",
    src: "Code on Wages, 2019, s.45(4)",
    href: "https://www.indiacode.nic.in/bitstream/123456789/15793/1/aA2019-29.pdf",
  },
];

export default function ShikayatPage() {
  const providers = useProviders();
  const [worker, setWorker] = useState<Worker | null>(null);
  const [list, setList] = useState<Claim[] | null>(null);

  useEffect(() => {
    const w = loadWorker();
    const pid = activeProfileId();
    setWorker(w ? asWorker(w, loadProfiles().find((p) => p.id === pid)) : null);
    setList(claims(live(forProfile(loadEntries(), pid))));
  }, []);

  if (!list) return <main className="mx-auto min-h-screen max-w-md p-4" />;
  const total = list.reduce((s, c) => s + c.owed, 0);

  function speakIt() {
    const lines = list!.length
      ? [`कुल ${formatINR(total)} रुपये बाकी हैं।`, ...list!.slice(0, 2).map((c) => `${c.employer} पर ${formatINR(c.owed)} रुपये, ${c.days} दिन का काम।`), "यह पन्ना यूनियन, सी एस सी या श्रम विभाग को दिखाएँ।"]
      : ["अभी किसी मालिक पर पैसा बाकी नहीं है।"];
    void speakClips(lines.map((text) => ({ text })), { server: serverVoice(providers) });
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-4 p-4 pb-10 print:max-w-none print:p-0">
      {worker?.demo && <DemoStamp corner />}
      <header className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link href="/" className="chip-link !px-4 !py-2" aria-label="वापस (back)">‹ <span className="text-sm">घर</span></Link>
        <div className="flex gap-2">
          <button type="button" onClick={speakIt} className="rounded-2xl bg-sky-700 px-4 py-3 font-bold text-white shadow"><SpeakerIcon className="mr-2 inline h-5 w-5" />सुनाओ</button>
          <button type="button" onClick={() => window.print()} className="rounded-2xl bg-emerald-700 px-4 py-3 font-bold text-white shadow"><PrintIcon className="mr-2 inline h-5 w-5" />Print / PDF</button>
        </div>
      </header>

      <section className="record-frame rounded-3xl bg-white p-5 shadow">
        <p className="eyebrow">शिकायत की तैयारी · Wage claim summary</p>
        <h1 className="font-serif text-3xl font-extrabold text-ink">बाकी मज़दूरी का हिसाब</h1>
        <p className="mt-1 text-sm text-gray-600">
          {worker?.name ?? "—"} · {worker?.trade ?? ""}
        </p>
        <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          यह आपके अपने खाते का सार है, कोई सरकारी फ़ॉर्म नहीं। KaamBahi किसी को कुछ नहीं भेजता — शिकायत आप या आपकी यूनियन करेगी.
          <span className="block text-xs text-amber-800">A summary of your own ledger, not an official form. KaamBahi sends nothing to anyone.</span>
        </p>

        {list.length === 0 ? (
          <p className="mt-5 text-lg font-semibold text-green-800">अभी किसी मालिक पर पैसा बाकी नहीं है। (Nobody owes you money right now.)</p>
        ) : (
          <>
            <div className="mt-5 flex items-baseline gap-3">
              <p className="font-serif text-5xl font-extrabold text-red-700">₹{formatINR(total)}</p>
              <p className="text-gray-600">कुल बाकी · total unpaid</p>
            </div>
            <div className="mt-4 flex flex-col gap-4">
              {list.map((c) => (
                <article key={c.employer} className="rounded-2xl border border-gray-200 p-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="font-serif text-xl font-bold text-ink">{c.employer}{c.site ? <span className="text-base font-normal text-gray-600"> · {c.site}</span> : null}</h2>
                    <p className="font-serif text-2xl font-extrabold text-red-700">₹{formatINR(c.owed)}</p>
                  </div>
                  <p className="text-sm text-gray-600">{d(c.from)} – {d(c.to)}</p>
                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
                    {([
                      ["काम के दिन · days", c.days],
                      ["तय रेट · agreed rate", c.rates.map((r) => `₹${formatINR(r)}`).join(", ") || "—"],
                      ["कमाई · earned", `₹${formatINR(c.earned)}`],
                      ["मिला · received", `₹${formatINR(c.received)}`],
                      ["उसी दिन दर्ज · same-day", c.sameDay],
                      ["साथी की पुष्टि · co-worker", c.saathi],
                      ["अपनी आवाज़ · voice notes", c.voices],
                      ["इससे पहले दर्ज करें · file by", d(c.deadline)],
                    ] as const).map(([k, v]) => (
                      <div key={k}><dt className="text-xs text-gray-500">{k}</dt><dd className="font-semibold">{v}</dd></div>
                    ))}
                  </dl>
                  {c.rates.some((r) => isBelowMinimum(r)) && (
                    <p className="mt-2 flex gap-2 text-sm text-red-800"><WarnIcon className="h-4 w-4 shrink-0" />{wageWarning(c.employer).en}</p>
                  )}
                </article>
              ))}
            </div>
            <p className="mt-3 text-xs text-gray-500">
              &ldquo;File by&rdquo;: a claim may be filed within 3 years of when it arises; the authority can accept a later one for sufficient cause
              (Code on Wages, 2019, s.45(6), in force since 21 Nov 2025). Check the date with your union.
            </p>
          </>
        )}
      </section>

      <section className="rounded-3xl bg-white p-5 shadow">
        <h2 className="font-serif text-2xl font-extrabold text-ink">कहाँ शिकायत करें · Where to take it</h2>
        <ol className="mt-3 flex flex-col gap-3">
          {WHERE.map((w, i) => (
            <li key={w.en} className="flex gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink font-bold text-white">{i + 1}</span>
              <div>
                <p className="font-bold text-ink">{w.hi} <span className="font-semibold text-gray-600">· {w.en}</span></p>
                <p className="text-sm text-gray-700">{w.body}</p>
                <a href={w.href} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-sky-800 underline">{w.src}</a>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-sm text-gray-700 print:hidden">
          साथ ले जाएँ: यह पन्ना, <Link href="/record" className="font-semibold underline">काम का रिकॉर्ड (QR के साथ)</Link> और अपना फ़ोन, जिसमें आपकी आवाज़ के नोट हैं।
        </p>
      </section>
    </main>
  );
}
