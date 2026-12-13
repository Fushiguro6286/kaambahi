"use client";

import { useEffect, useState } from "react";
import DemoStamp from "@/components/DemoStamp";
import { BAND_LABEL, BANDS } from "@/lib/bands";
import { verifyFragment, type VerifyResult } from "@/lib/signed";

const fmt = (iso: string) => (iso ? iso.split("-").reverse().join("/") : "—");

// Checks a Work Record QR entirely in this browser (WebCrypto). Nothing is sent anywhere.
export default function VerifyPage() {
  const [res, setRes] = useState<VerifyResult | "empty" | null>(null);

  useEffect(() => {
    const run = () => {
      const h = location.hash.slice(1);
      if (!h) return setRes("empty");
      void verifyFragment(h).then(setRes);
    };
    run();
    window.addEventListener("hashchange", run);
    return () => window.removeEventListener("hashchange", run);
  }, []);

  if (!res) return <main className="min-h-screen p-6 text-center text-xl">जाँच हो रही है… (checking)</main>;
  if (res === "empty")
    return <main className="mx-auto max-w-lg p-6 text-center text-lg">Work Record का QR स्कैन करें। (Scan a Work Record QR code to check it.)</main>;

  const p = res.payload;
  return (
    <main className="relative mx-auto max-w-lg p-4">
      {p?.demo && <DemoStamp />}
      {res.ok ? (
        <div className="rounded-2xl bg-green-600 p-6 text-center text-white shadow-lg">
          <p className="text-5xl font-black">✓ VALID</p>
          <p className="mt-1 text-xl font-bold">सही है — रिकॉर्ड बदला नहीं गया</p>
          <p className="text-sm">The signature matches. Nothing in this record was changed after signing.</p>
        </div>
      ) : (
        <div className="rounded-2xl bg-red-600 p-6 text-center text-white shadow-lg" role="alert">
          <p className="text-5xl font-black">✗ INVALID</p>
          <p className="mt-1 text-xl font-bold">गलत — इस रिकॉर्ड पर भरोसा न करें</p>
          <p className="text-sm">
            {res.reason === "signature" && "The record was changed after it was signed, or the signature is wrong."}
            {res.reason === "unknown-key" && "Signed with a key this verifier does not know."}
            {res.reason === "format" && "This is not a readable Work Record code."}
          </p>
        </div>
      )}

      {res.ok && res.trust === "dev" && (
        <p className="mt-3 rounded-xl bg-yellow-100 p-3 font-semibold text-yellow-900">
          ⚠️ Development key: signed by a test server, not a published KaamBahi key. Fine for a demo; not for a real claim.
        </p>
      )}
      {p?.demo && <p className="mt-3 rounded-xl bg-red-100 p-3 font-bold text-red-800">DEMO data — not a real worker&apos;s record.</p>}

      {p && (
        <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-1 rounded-xl bg-white p-4 text-sm shadow">
          <dt className="text-gray-600">Worker</dt>
          <dd className="font-bold">{p.worker_masked}</dd>
          <dt className="text-gray-600">Trade · State</dt>
          <dd className="font-bold">{p.trade} · {p.state}</dd>
          <dt className="text-gray-600">Period</dt>
          <dd className="font-bold">{fmt(p.from)} – {fmt(p.to)}</dd>
          <dt className="text-gray-600">Days that count</dt>
          <dd className="text-lg font-bold">{p.qualifying}</dd>
          {BANDS.map((b) => (
            <div key={b} className="contents">
              <dt className="text-gray-600">{BAND_LABEL[b].en}</dt>
              <dd className="font-bold">{p.days_by_band?.[b] ?? 0}</dd>
            </div>
          ))}
          <dt className="text-gray-600">Co-worker confirmed</dt>
          <dd className="font-bold">{p.saathi_confirmed}</dd>
          <dt className="text-gray-600">Server receipts</dt>
          <dd className="font-bold">{p.receipts_count}</dd>
          <dt className="text-gray-600">Issued</dt>
          <dd className="font-bold">{p.issued_at ? new Date(p.issued_at).toLocaleString("en-IN") : "—"}</dd>
          <dt className="text-gray-600">Ledger head</dt>
          <dd className="break-all font-mono text-[11px]">{p.chain_head?.slice(0, 16)}…</dd>
          <dt className="text-gray-600">Checked by</dt>
          <dd className="font-bold">
            {p.signer ? `${p.signer.decision === "approved" ? "✓" : "✗"} ${p.signer.name}, ${p.signer.org} (Reg. ${p.signer.reg_no || "—"})` : "Not yet checked by a union or employer"}
          </dd>
        </dl>
      )}
      <p className="mt-4 text-xs text-gray-600">
        Work Record — worker-recorded evidence for a registered union or employer to check and sign. Not a government certificate. Checked
        in this browser; no data was sent.
      </p>
    </main>
  );
}
