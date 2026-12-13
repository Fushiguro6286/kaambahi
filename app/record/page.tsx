"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import DemoStamp from "@/components/DemoStamp";
import { serverVoice, useProviders } from "@/components/ProviderBadge";
import { RECORD_DAYS_REQUIRED } from "@/lib/config";
import { PrintIcon, SealIcon, SpeakerIcon } from "@/components/Icons";
import { BAND_LABEL, BANDS } from "@/lib/bands";
import { checkIntegrity } from "@/lib/integrity";
import { loadEntries, loadWorker, newId, type Entry, type Worker } from "@/lib/ledger";
import { flushPending } from "@/lib/receipts";
import { localSummary, maskName, RECORD_WATERMARK, recordRequest, recordRows, recordSpeech } from "@/lib/record";
import type { RecordPayload } from "@/lib/signed";
import { speakClips } from "@/lib/voice";
import { activeProfileId, asWorker, forProfile, loadProfiles } from "@/lib/profiles";
import { fetchDecision, loadApproved, loadQueue, saveApproved, saveSubmission, submitForReview, type StoredRecord, type Submission } from "@/lib/union";

const fmt = (iso: string) => (iso ? iso.split("-").reverse().join("/") : "—");

export default function RecordPage() {
  const providers = useProviders();
  const [worker, setWorker] = useState<Worker | null>(null);
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [tampered, setTampered] = useState<Map<string, string | null>>(new Map());
  const [signed, setSigned] = useState<StoredRecord | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [signError, setSignError] = useState<string | null>(null);
  const [sent, setSent] = useState<Submission | null>(null);

  useEffect(() => {
    void (async () => {
      await flushPending();
      const all = loadEntries();
      const pid = activeProfileId();
      const w0 = loadWorker();
      const w = w0 ? asWorker(w0, loadProfiles().find((p) => p.id === pid)) : null;
      setWorker(w);
      setEntries(forProfile(all, pid));
      const bad = await checkIntegrity(all);
      setTampered(bad);
      if (!w) return;
      const rows = recordRows(forProfile(all, pid), new Set(bad.keys()));
      const head = all.length ? all[all.length - 1].hash : "";
      const approved = loadApproved().find((r) => r.payload.chain_head === head && r.payload.worker_masked === maskName(w.name));
      if (approved) return setSigned(approved);
      // sent for a union check from this phone: pick up a decision made on another device
      const pending = loadQueue().find((s) => s.status === "pending" && s.request.chain_head === head && s.request.worker_masked === maskName(w.name));
      if (pending) {
        setSent(pending);
        const decided = await fetchDecision(pending.id);
        if (decided?.payload.signer) {
          saveApproved(decided);
          saveSubmission({ ...pending, status: decided.payload.signer.decision });
          setSent(null);
          return setSigned(decided);
        }
      }
      try {
        const res = await fetch("/api/record/sign", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(recordRequest(w, all, rows, newId())),
          signal: AbortSignal.timeout(8000),
        });
        if (!res.ok) throw new Error(res.status === 503 ? "signing-off" : String(res.status));
        setSigned((await res.json()) as StoredRecord);
      } catch (e) {
        setSignError((e as Error).message === "signing-off" ? "सर्वर पर साइन करने की चाबी नहीं है (signing is off)" : "अभी ऑफ़लाइन — QR बाद में बनेगा (offline)");
      }
    })();
  }, []);

  useEffect(() => {
    if (signed) void QRCode.toDataURL(signed.url, { errorCorrectionLevel: "L", margin: 1, width: 260 }).then(setQr);
  }, [signed]);

  const rows = useMemo(() => recordRows(entries ?? [], new Set(tampered.keys())), [entries, tampered]);
  const summary = useMemo(() => localSummary(rows), [rows]);
  const employers = useMemo(() => {
    const m = new Map<string, { site: string | null; first: string; last: string; days: number }>();
    for (const r of rows) {
      const k = r.entry.employer_name ?? "—";
      const v = m.get(k) ?? { site: r.entry.site, first: r.entry.date, last: r.entry.date, days: 0 };
      v.last = r.entry.date;
      v.days++;
      v.site ??= r.entry.site;
      m.set(k, v);
    }
    return [...m.entries()];
  }, [rows]);

  if (!entries) return <main className="min-h-screen" />;
  const p: RecordPayload | null = signed?.payload ?? null;
  const counts = p?.days_by_band ?? summary.days_by_band;
  const qualifying = p?.qualifying ?? summary.qualifying;
  const demo = !!worker?.demo || !!p?.demo;

  function speakRecord() {
    void speakClips(recordSpeech(summary, employers.map(([e]) => e)).map((l) => ({ text: l.hi })), { server: serverVoice(providers) });
  }

  return (
    <main className="relative mx-auto max-w-3xl bg-white p-4 text-[13px] text-black print:max-w-none print:p-0">
      {demo && <DemoStamp />}
      {/* the honest wording, on every printed page */}
      <div aria-hidden className="pointer-events-none fixed inset-0 z-30 hidden items-center justify-center print:flex">
        <p className="w-[140%] -rotate-[35deg] text-center text-xl font-bold text-gray-400/40">{RECORD_WATERMARK.en}</p>
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link href="/" className="rounded-full bg-orange-100 px-4 py-2 text-lg" aria-label="वापस (back)">‹ <span className="text-sm">घर</span></Link>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={speakRecord} className="rounded-2xl bg-sky-600 px-4 py-3 text-lg font-bold text-white shadow"><SpeakerIcon className="mr-2 inline h-5 w-5" />रिकॉर्ड सुनाओ</button>
          {!p?.signer && worker && (
            <button
              type="button"
              disabled={!!sent}
              onClick={() => void submitForReview(worker, loadEntries(), activeProfileId()).then(setSent)}
              className="rounded-2xl bg-orange-500 px-4 py-3 text-lg font-bold text-white shadow disabled:opacity-60"
            >
              <SealIcon className="mr-2 inline h-5 w-5" />{sent ? "यूनियन को भेजा" : "यूनियन को भेजें"}
            </button>
          )}
          <button type="button" onClick={() => window.print()} className="rounded-2xl bg-emerald-600 px-4 py-3 text-lg font-bold text-white shadow"><PrintIcon className="mr-2 inline h-5 w-5" />Print / PDF</button>
        </div>
      </div>

      {sent && !p?.signer && (
        <p className="mb-3 rounded-xl bg-orange-100 p-3 font-semibold text-orange-900 print:hidden">
          यूनियन जाँच बाकी (waiting for a union check) · <Link href="/union/review" className="underline">यूनियन साथी: यहाँ जाँचें</Link>
        </p>
      )}
      {tampered.size > 0 && (
        <p className="mb-3 rounded-xl bg-red-100 p-3 font-bold text-red-800" role="alert">
          {tampered.size} एंट्री बदली गई हैं — वे इस रिकॉर्ड में नहीं गिनी गईं। ({tampered.size} altered entries are left out.)
        </p>
      )}
      {qualifying < RECORD_DAYS_REQUIRED && (
        <p className="mb-3 rounded-xl bg-orange-100 p-3 font-semibold text-orange-900 print:hidden">
          अभी {qualifying} दिन गिने गए, {RECORD_DAYS_REQUIRED} चाहिए। ({qualifying} of {RECORD_DAYS_REQUIRED} days count.)
        </p>
      )}

      <article className="record-frame print:rounded-none">
        <header className="mb-4 border-b-2 border-double border-sky-800/40 pb-3 text-center">
          <div className="record-seal" aria-hidden>क</div>
          <p className="text-sm text-gray-600">कामबही · <span className="tracking-[0.25em]">KAAMBAHI</span></p>
          <h1 className="font-serif text-3xl font-extrabold text-ink">काम का रिकॉर्ड · Work Record</h1>
          <p className="mx-auto mt-1 max-w-xl text-xs font-semibold text-gray-700">{RECORD_WATERMARK.en}</p>
          <p className="mx-auto max-w-xl text-xs text-gray-600">{RECORD_WATERMARK.hi}</p>
        </header>

        <div className="mb-4 flex flex-col gap-4 sm:flex-row">
          <dl className="grid flex-1 grid-cols-2 gap-x-4 gap-y-1">
            <dt className="text-gray-600">कामगार / Worker</dt>
            <dd className="font-bold">{p?.worker_masked ?? (worker ? maskName(worker.name) : "—")}</dd>
            <dt className="text-gray-600">काम / Trade</dt>
            <dd className="font-bold">{worker?.trade ?? "—"}</dd>
            <dt className="text-gray-600">राज्य / State</dt>
            <dd className="font-bold">{p?.state ?? "—"}</dd>
            <dt className="text-gray-600">अवधि / Period</dt>
            <dd className="font-bold">{rows.length ? `${fmt(rows[0].entry.date)} – ${fmt(rows[rows.length - 1].entry.date)}` : "—"}</dd>
            <dt className="text-gray-600">गिने गए दिन / Days that count</dt>
            <dd className="text-lg font-bold">{qualifying}</dd>
            {BANDS.map((b) => (
              <div key={b} className="contents">
                <dt className="text-gray-600">{BAND_LABEL[b].hi} / {BAND_LABEL[b].en}</dt>
                <dd className="font-bold">{counts[b]}</dd>
              </div>
            ))}
            <dt className="text-gray-600">साथी की पुष्टि / Co-worker confirmed</dt>
            <dd className="font-bold">{p?.saathi_confirmed ?? summary.saathi_confirmed}</dd>
            <dt className="text-gray-600">सर्वर रसीदें / Server receipts</dt>
            <dd className="font-bold">{p?.receipts_count ?? "—"}</dd>
            <dt className="text-gray-600">जारी / Issued</dt>
            <dd className="font-bold">{p ? new Date(p.issued_at).toLocaleString("en-IN") : "—"}</dd>
          </dl>
          <div className="flex w-[260px] flex-col items-center text-center text-[11px]">
            {qr ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qr} alt="QR: scan to verify this Work Record" width={260} height={260} />
                <p className="font-semibold">स्कैन करके जाँचें · Scan to verify</p>
                <a href={signed?.url} target="_blank" rel="noreferrer" className="text-sky-800 underline print:hidden" data-verify-link>
                  जाँच लिंक खोलें (open verify link)
                </a>
                {p?.dev_pub && <p className="text-red-700">development key — test only</p>}
              </>
            ) : (
              <p className="rounded bg-gray-100 p-3 text-gray-700">{signError ?? "QR बन रहा है… (signing)"}</p>
            )}
          </div>
        </div>

        <div className="overflow-x-auto print:overflow-visible">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="bg-sky-50 text-sky-900">
              {["#", "तारीख / Date", "साइट / Site", "मालिक / Employer", "दिन / Day", "सबूत / Band", "साथी / Saathi", "Hash"].map((h) => (
                <th key={h} className="border border-gray-300 px-1.5 py-1 font-semibold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.entry.id} className="break-inside-avoid">
                <td className="border border-gray-300 px-1.5">{i + 1}</td>
                <td className="whitespace-nowrap border border-gray-300 px-1.5">{fmt(r.entry.date)}</td>
                <td className="border border-gray-300 px-1.5">{r.entry.site ?? "—"}</td>
                <td className="border border-gray-300 px-1.5">{r.entry.employer_name ?? "—"}</td>
                <td className="border border-gray-300 px-1.5">{r.entry.day_fraction === 0.5 ? "½" : "1"}</td>
                <td className="border border-gray-300 px-1.5">{BAND_LABEL[r.band].hi}</td>
                <td className="border border-gray-300 px-1.5">{r.saathi.length ? `✓ ${r.saathi.join(", ")}` : r.reciprocal ? "↔︎" : "—"}</td>
                <td className="border border-gray-300 px-1.5 font-mono text-[10px]">{r.entry.hash.slice(0, 10)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>

        {summary.backfilled_dates.length > 0 && (
          <p className="mt-3 rounded bg-gray-100 p-2 text-xs">
            <b>बाद में लिखे — गिने नहीं गए · Written later — not counted:</b> {summary.backfilled_dates.map(fmt).join(", ")}
          </p>
        )}

        <section className="mt-4 break-inside-avoid rounded border border-gray-300 p-3">
          <h2 className="mb-1 font-bold">बोर्ड फ़ॉर्म के लिए जानकारी · Board form ke liye details</h2>
          <p className="mb-2 text-xs text-gray-600">यह फ़ॉर्म नहीं है — फ़ॉर्म भरते समय यह जानकारी काम आएगी। (Not a form: facts to copy into the board&apos;s own form.)</p>
          <ul className="list-disc space-y-0.5 pl-5">
            <li>काम / Trade: {worker?.trade ?? "—"} · राज्य / State: {p?.state ?? "—"}</li>
            <li>पिछले 12 महीने में गिने गए दिन / Days counted in the last 12 months: {qualifying}</li>
            {employers.map(([name, v]) => (
              <li key={name}>
                {name}{v.site ? ` · ${v.site}` : ""} — {v.days} दिन, {fmt(v.first)} से {fmt(v.last)} तक
              </li>
            ))}
            <li>कानून / Law: Code on Social Security, 2020 — welfare-board registration (in force since 21 Nov 2025).</li>
          </ul>
        </section>

        <section className="mt-6 break-inside-avoid">
          {p?.signer ? (
            <div className={`rounded border-2 p-3 ${p.signer.decision === "approved" ? "border-green-600 bg-green-50" : "border-red-600 bg-red-50"}`}>
              <p className="text-base font-bold">{p.signer.decision === "approved" ? "यूनियन ने जाँच की ✓ · Checked by union" : "यूनियन ने लौटाया ✗ · Returned by union"}</p>
              <p>{p.signer.name} · {p.signer.org} · Reg. {p.signer.reg_no || "—"} · {new Date(p.signer.signed_at).toLocaleDateString("en-IN")}</p>
              {p.signer.reason && <p className="mt-1 whitespace-pre-wrap text-xs">“{p.signer.reason}”</p>}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-10 pt-8 text-center text-xs">
              <div className="border-t border-gray-400 pt-1">कामगार के हस्ताक्षर / अंगूठा · Worker signature / thumb</div>
              <div className="border-t border-gray-400 pt-1">जाँचकर्ता (पंजीकृत यूनियन / मालिक) · Checked by (registered union / employer)</div>
            </div>
          )}
        </section>

        <p className="mt-4 rounded bg-gray-50 p-2 text-[11px] text-gray-700">
          हर एंट्री कामगार की अपनी आवाज़ में, उसी दिन दर्ज; सर्वर ने समय की रसीद दी; साथी ने पुष्टि की। · Each entry is the worker&apos;s own voice,
          recorded the same day, hash-chained (SHA-256), timestamped by a server receipt, and confirmed by co-workers where shown. Wages and
          employer names stay on the worker&apos;s phone; the QR carries only counts.
        </p>
      </article>
    </main>
  );
}
