"use client";
import { SpeakerIcon } from "@/components/Icons";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import DemoStamp from "@/components/DemoStamp";
import { serverVoice, useProviders } from "@/components/ProviderBadge";
import { playVoice } from "@/lib/audiostore";
import { BAND_LABEL, BANDS } from "@/lib/bands";
import { loadEntries } from "@/lib/ledger";
import { RECORD_WATERMARK, recordSpeech } from "@/lib/record";
import { speakClips } from "@/lib/voice";
import { loadQueue, mergeQueue, requestSummary, saveApproved, saveSubmission, type StoredRecord, type Submission } from "@/lib/union";

const PIN_KEY = "kaambahi.signerpin";
const SIGNER_KEY = "kaambahi.signer.v1";
const fmt = (iso: string) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "—");

type Signer = { name: string; org: string; reg_no: string };

export default function UnionReviewPage() {
  const providers = useProviders();
  const [pin, setPin] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [queue, setQueue] = useState<Submission[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [signer, setSigner] = useState<Signer>({ name: "", org: "", reg_no: "" });
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ sub: Submission; rec: StoredRecord; qr: string } | null>(null);

  async function unlock(p: string) {
    setPinError(null);
    try {
      const r = await fetch("/api/record/submit", { headers: { "x-signer-pin": p }, signal: AbortSignal.timeout(6000) });
      if (r.status === 401) return setPinError("गलत PIN (wrong PIN)");
      if (!r.ok) return setPinError(r.status === 429 ? "बहुत कोशिशें — एक मिनट रुकें (too many tries)" : "सर्वर से जवाब नहीं (server error)");
      const { items } = (await r.json()) as { items: Pick<Submission, "id" | "submitted_at" | "request">[] };
      const server: Submission[] = items.map((s) => ({ ...s, employers: [], voice_ids: [], status: "pending", source: "server" }));
      sessionStorage.setItem(PIN_KEY, p);
      setPin(p);
      setQueue(mergeQueue(loadQueue(), server));
      setUnlocked(true);
    } catch {
      setPinError("अभी ऑफ़लाइन — PIN जाँच नहीं हो सकी (offline)");
    }
  }

  useEffect(() => {
    try {
      setSigner({ name: "", org: "", reg_no: "", ...(JSON.parse(localStorage.getItem(SIGNER_KEY) ?? "{}") as Partial<Signer>) });
    } catch {
      /* first visit */
    }
    const saved = sessionStorage.getItem(PIN_KEY);
    if (saved) void unlock(saved);
  }, []);

  const open = queue.find((s) => s.id === openId) ?? null;
  const summary = useMemo(() => (open ? requestSummary(open.request) : null), [open]);
  const dates = useMemo(() => new Map(loadEntries().map((e) => [e.id, e.date])), [unlocked]);

  async function decide(decision: "approved" | "rejected") {
    if (!open) return;
    if (!signer.name.trim() || !signer.org.trim()) return setError("नाम और यूनियन का नाम भरें (signer name and union required)");
    if (decision === "rejected" && !reason.trim()) return setError("लौटाने का कारण लिखें (a reason is required to reject)");
    setBusy(true);
    setError(null);
    localStorage.setItem(SIGNER_KEY, JSON.stringify(signer));
    try {
      const r = await fetch("/api/record/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...open.request, signer: { ...signer, decision, reason }, signer_pin: pin }),
        signal: AbortSignal.timeout(8000),
      });
      if (r.status === 401) {
        sessionStorage.removeItem(PIN_KEY);
        setUnlocked(false);
        return setPinError("PIN फिर डालें (enter the PIN again)");
      }
      if (!r.ok) throw new Error(r.status === 503 ? "सर्वर पर साइन करने की चाबी नहीं है (signing is off)" : `सर्वर त्रुटि ${r.status}`);
      const rec = (await r.json()) as StoredRecord;
      const sub: Submission = { ...open, status: decision };
      if (open.source === "device") {
        saveApproved(rec); // the worker's /record shows the signed version
        saveSubmission(sub);
      }
      setQueue((q) => q.map((s) => (s.id === sub.id ? sub : s)));
      setDone({ sub, rec, qr: await QRCode.toDataURL(rec.url, { errorCorrectionLevel: "L", margin: 1, width: 240 }) });
      setOpenId(null);
      setReason("");
    } catch (e) {
      setError((e as Error).name === "TimeoutError" ? "अभी ऑफ़लाइन (offline)" : (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function speakRecord() {
    if (!open || !summary) return;
    void speakClips(recordSpeech(summary, open.employers.map((e) => e.name)).map((l) => ({ text: l.hi })), { server: serverVoice(providers) });
  }

  const input = "w-full rounded-xl border-2 border-gray-300 px-3 py-2 text-lg";

  return (
    <main className="mx-auto min-h-screen max-w-2xl bg-orange-50 p-4">
      {queue.some((s) => s.request.demo) && <DemoStamp corner />}
      <div className="mb-3 flex items-center justify-between">
        <Link href="/" className="rounded-full bg-orange-100 px-4 py-2 text-lg" aria-label="वापस (back)">‹ <span className="text-sm">घर</span></Link>
        <h1 className="font-serif text-2xl font-extrabold text-ink">यूनियन जाँच · Union review</h1>
      </div>
      <p className="mb-4 rounded-xl bg-white p-3 text-xs text-gray-700">{RECORD_WATERMARK.en}</p>

      {!unlocked ? (
        <form
          className="mx-auto flex max-w-xs flex-col gap-3 rounded-3xl bg-white p-5 shadow"
          onSubmit={(e) => {
            e.preventDefault();
            void unlock(pin);
          }}
        >
          <label htmlFor="pin" className="text-lg font-bold">साइन करने वाले का PIN · Signer PIN</label>
          <input id="pin" type="password" inputMode="numeric" autoComplete="off" maxLength={12} value={pin} onChange={(e) => setPin(e.target.value)} className={`${input} text-center tracking-[0.5em]`} />
          {pinError && <p role="alert" className="font-semibold text-red-700">{pinError}</p>}
          <button type="submit" className="rounded-2xl bg-emerald-600 py-3 text-xl font-bold text-white">खोलें · Open</button>
        </form>
      ) : (
        <>
          {done && (
            <section className={`mb-4 rounded-3xl border-4 bg-white p-4 text-center ${done.sub.status === "approved" ? "border-green-600" : "border-red-600"}`}>
              <p className="text-xl font-bold">{done.sub.status === "approved" ? "✓ जाँच हो गई, नया QR बना · Approved and re-signed" : "✗ लौटाया गया · Returned with reason"}</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={done.qr} alt="QR: scan to verify the signed Work Record" width={240} height={240} className="mx-auto" />
              <p className="text-sm">{done.rec.payload.worker_masked} · {done.rec.payload.signer?.org}</p>
              <div className="mt-2 flex flex-wrap justify-center gap-3 text-sky-800 underline">
                <a href={done.rec.url} target="_blank" rel="noreferrer" data-verify-link>जाँच लिंक (verify link)</a>
                {done.sub.source === "device" && <Link href="/record">कामगार का रिकॉर्ड (worker&apos;s record)</Link>}
              </div>
              {done.sub.source === "server" && <p className="mt-1 text-xs text-gray-600">कामगार के फ़ोन पर अगली बार रिकॉर्ड खोलने पर दिखेगा। (Shows on the worker&apos;s phone next time they open the record.)</p>}
            </section>
          )}

          {queue.length === 0 && <p className="rounded-2xl bg-white p-4 text-center text-gray-600">कोई रिकॉर्ड जाँच के लिए नहीं आया। (No records waiting.)</p>}

          <ul className="flex flex-col gap-3">
            {queue.map((s) => {
              const sum = requestSummary(s.request);
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenId(s.id === openId ? null : s.id);
                      setDone(null);
                      setError(null);
                    }}
                    className={`w-full rounded-2xl bg-white p-3 text-left shadow ${s.id === openId ? "ring-4 ring-orange-400" : ""}`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <b className="text-lg">{s.request.worker_masked} · {s.request.trade}</b>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${s.status === "pending" ? "bg-orange-100 text-orange-800" : s.status === "approved" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>
                        {s.status === "pending" ? "जाँच बाकी" : s.status === "approved" ? "✓ जाँचा" : "✗ लौटाया"}
                      </span>
                    </span>
                    <span className="text-sm text-gray-600">
                      {sum.qualifying} दिन गिने गए · भेजा {fmt(s.submitted_at)} · {s.source === "device" ? "इसी फ़ोन से" : "सर्वर से"}
                      {s.request.demo && <b className="ml-1 text-red-700">DEMO</b>}
                    </span>
                  </button>

                  {s.id === openId && summary && (
                    <section className="mt-2 flex flex-col gap-3 rounded-2xl bg-white p-4 shadow">
                      <dl className="grid grid-cols-2 gap-x-3 gap-y-1">
                        <dt className="text-gray-600">गिने गए दिन / Days that count</dt>
                        <dd className="text-lg font-bold">{summary.qualifying}</dd>
                        {BANDS.map((b) => (
                          <div key={b} className="contents">
                            <dt className="text-gray-600">{BAND_LABEL[b].hi} / {BAND_LABEL[b].en}</dt>
                            <dd className="font-bold">{summary.days_by_band[b]}</dd>
                          </div>
                        ))}
                        <dt className="text-gray-600">साथी की पुष्टि / Co-worker confirmed</dt>
                        <dd className="font-bold">{summary.saathi_confirmed}</dd>
                        <dt className="text-gray-600">बाद में लिखे / Backfilled (not counted)</dt>
                        <dd className="font-bold">{summary.backfilled_dates.length}</dd>
                        <dt className="text-gray-600">राज्य / State</dt>
                        <dd className="font-bold">{s.request.state}</dd>
                      </dl>

                      <div>
                        <p className="font-bold">साइट और मालिक · Sites and employers</p>
                        {s.employers.length ? (
                          <ul className="list-disc pl-5">
                            {s.employers.map((e) => (
                              <li key={e.name}>{e.name}{e.site ? ` · ${e.site}` : ""} — {e.days} दिन</li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-sm text-gray-600">नाम सिर्फ़ कामगार के फ़ोन पर रहते हैं — उनसे पूछें। (Names stay on the worker&apos;s phone; ask them.)</p>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {s.voice_ids.map((id) => (
                          <button key={id} type="button" onClick={() => void playVoice(id, `/audio/seed/${id}.webm`)} className="rounded-xl bg-orange-100 px-3 py-2">
                            ▶ आवाज़ {fmt(dates.get(id) ?? "")}
                          </button>
                        ))}
                        {s.source === "device" && s.voice_ids.length === 0 && <p className="text-sm text-gray-600">इस फ़ोन पर कोई आवाज़ नहीं। (No voice notes on this phone.)</p>}
                        <button type="button" onClick={speakRecord} className="rounded-xl bg-sky-600 px-3 py-2 font-bold text-white"><SpeakerIcon className="mr-1 inline h-4 w-4" />रिकॉर्ड सुनाओ</button>
                      </div>

                      {s.status === "pending" && (
                        <form
                          className="flex flex-col gap-2 border-t-2 border-orange-200 pt-3"
                          onSubmit={(e) => e.preventDefault()}
                        >
                          <label className="text-sm font-semibold">जाँचने वाले का नाम · Signer name
                            <input className={input} value={signer.name} onChange={(e) => setSigner({ ...signer, name: e.target.value })} maxLength={80} autoComplete="name" />
                          </label>
                          <label className="text-sm font-semibold">यूनियन / संस्था · Union name
                            <input className={input} value={signer.org} onChange={(e) => setSigner({ ...signer, org: e.target.value })} maxLength={120} autoComplete="organization" />
                          </label>
                          <label className="text-sm font-semibold">पंजीकरण संख्या · Registration no.
                            <input className={input} value={signer.reg_no} onChange={(e) => setSigner({ ...signer, reg_no: e.target.value })} maxLength={60} />
                          </label>
                          <label className="text-sm font-semibold">कारण / टिप्पणी · Reason
                            <textarea className={`${input} min-h-40`} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={2000} rows={6} />
                          </label>
                          {error && <p role="alert" className="font-semibold text-red-700">{error}</p>}
                          <div className="flex gap-3">
                            <button type="button" disabled={busy} onClick={() => void decide("rejected")} className="flex-1 rounded-2xl bg-red-600 py-3 text-lg font-bold text-white disabled:opacity-50">✗ लौटाओ · Reject</button>
                            <button type="button" disabled={busy} onClick={() => void decide("approved")} className="flex-[2] rounded-2xl bg-emerald-600 py-3 text-lg font-bold text-white disabled:opacity-50">✓ जाँच ठीक · Approve & sign</button>
                          </div>
                        </form>
                      )}
                    </section>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </main>
  );
}
