"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CERT_DAYS_REQUIRED } from "@/lib/config";
import { certificateEntries, loadEntries, loadWorker, verifyChain, type Entry, type Worker } from "@/lib/ledger";

const fmt = (iso: string) => iso.split("-").reverse().join("/");

export default function CertificatePage() {
  const [worker, setWorker] = useState<Worker | null>(null);
  const [rows, setRows] = useState<Entry[] | null>(null);
  const [chainOK, setChainOK] = useState<boolean | null>(null);
  const [fingerprint, setFingerprint] = useState("—");

  useEffect(() => {
    const all = loadEntries();
    if (all.length) setFingerprint(all[all.length - 1].hash.slice(0, 12).toUpperCase()); // tip of the hash chain
    setWorker(loadWorker());
    setRows(certificateEntries(all));
    verifyChain(all).then((broken) => setChainOK(broken === -1));
  }, []);

  if (!rows) return <main className="min-h-screen" />;

  const days = new Set(rows.map((e) => e.date)).size;
  const totalHours = rows.reduce((s, e) => s + (e.hours ?? 0), 0);
  const employers = [...new Set(rows.map((e) => e.employer_name).filter(Boolean))].join(", ");
  const generated = new Date().toLocaleString("en-IN");

  return (
    <main className="mx-auto max-w-3xl bg-white p-4 text-[13px] text-black print:max-w-none print:p-0">
      <div className="mb-4 flex items-center justify-between print:hidden">
        <Link href="/" className="rounded-full bg-orange-100 px-4 py-2 text-lg" aria-label="वापस (back)">‹ 🏠</Link>
        <button type="button" onClick={() => window.print()} className="rounded-2xl bg-emerald-600 px-5 py-3 text-lg font-bold text-white shadow">
          🖨 Print / Save as PDF
        </button>
      </div>

      {days < CERT_DAYS_REQUIRED && (
        <p className="mb-3 rounded-xl bg-orange-100 p-3 font-semibold text-orange-900 print:hidden">
          ⚠️ अभी {days} दिन दर्ज हैं, {CERT_DAYS_REQUIRED} चाहिए। ({days} of {CERT_DAYS_REQUIRED} days logged)
        </p>
      )}

      <article className="rounded-xl border-4 border-double border-orange-500 p-5 print:rounded-none">
        <header className="mb-4 border-b-2 border-orange-300 pb-3 text-center">
          <p className="text-sm tracking-wide text-gray-600">बोलबही · BolBahi Voice Work Ledger</p>
          <h1 className="text-2xl font-bold">90 दिन कार्य प्रमाण-पत्र</h1>
          <h2 className="text-lg font-semibold">90-Day Work Certificate</h2>
          <p className="text-xs text-gray-600">भवन एवं अन्य सन्निर्माण कर्मकार कल्याण बोर्ड हेतु · For the Building &amp; Other Construction Workers Welfare Board</p>
        </header>

        <dl className="mb-4 grid grid-cols-2 gap-x-6 gap-y-1">
          <dt className="text-gray-600">कामगार का नाम / Worker name</dt>
          <dd className="font-bold">{worker?.name ?? "—"}</dd>
          <dt className="text-gray-600">काम / Trade</dt>
          <dd className="font-bold">{worker?.trade ?? "—"}</dd>
          <dt className="text-gray-600">कुल दिन (12 महीने) / Total days (last 12 months)</dt>
          <dd className="font-bold">{days}</dd>
          <dt className="text-gray-600">कुल घंटे / Total hours</dt>
          <dd className="font-bold">{totalHours}</dd>
          <dt className="text-gray-600">अवधि / Period</dt>
          <dd className="font-bold">{rows.length ? `${fmt(rows[0].date)} – ${fmt(rows[rows.length - 1].date)}` : "—"}</dd>
          <dt className="text-gray-600">मालिक / Employers</dt>
          <dd className="font-bold">{employers || "—"}</dd>
          <dt className="text-gray-600">जारी / Generated</dt>
          <dd className="font-bold">{generated}</dd>
          <dt className="text-gray-600">हैश चेन / Hash chain</dt>
          <dd className={`font-bold ${chainOK === false ? "text-red-700" : ""}`}>
            {chainOK === null ? "…" : chainOK ? "✔ सत्यापित / verified, untampered" : "✖ टूटी / broken — entries were altered"}
          </dd>
          <dt className="text-gray-600">बही पहचान / Ledger fingerprint</dt>
          <dd className="font-mono font-bold">{fingerprint}</dd>
        </dl>

        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="bg-orange-50">
              {["#", "तारीख / Date", "साइट / Site", "मालिक / Employer", "घंटे / Hours"].map((h) => (
                <th key={h} className="border border-gray-300 px-2 py-1 font-semibold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((e, i) => (
              <tr key={e.id} className="break-inside-avoid">
                <td className="border border-gray-300 px-2">{i + 1}</td>
                <td className="border border-gray-300 px-2 whitespace-nowrap">{fmt(e.date)}</td>
                <td className="border border-gray-300 px-2">{e.site ?? "—"}</td>
                <td className="border border-gray-300 px-2">{e.employer_name ?? "—"}</td>
                <td className="border border-gray-300 px-2">{e.hours ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <p className="mt-4 rounded bg-gray-50 p-2 text-xs text-gray-700">
          स्व-दर्ज आवाज़ बही; हर एंट्री समय-अंकित और हैश-शृंखला से जुड़ी है। · Self-recorded voice ledger; entries timestamped and
          hash-chained (SHA-256, each entry includes the previous entry&apos;s hash, so any later edit is detectable).
        </p>

        <div className="mt-10 grid grid-cols-2 gap-10 text-center text-xs">
          <div className="border-t border-gray-400 pt-1">कामगार के हस्ताक्षर / अंगूठा · Worker signature / thumb</div>
          <div className="border-t border-gray-400 pt-1">सत्यापनकर्ता (मालिक / यूनियन) · Verifier (employer / union)</div>
        </div>
      </article>
    </main>
  );
}
