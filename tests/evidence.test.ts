import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { generateKeyPairSync, sign } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { bandOf, summarizeDays } from "../lib/bands";
import { b64urlEncode, canonical } from "../lib/canonical";
import { encodeFragment, verifyFragment, verifyReceipt, type ReceiptPayload } from "../lib/signed";
import { resetStoreForTests } from "../lib/server/store";
import { resetSignerForTests } from "../lib/server/sign";
import { buildRecord, parseReceiptIn, signReceipt, type RecordIn } from "../lib/server/evidence";

const H = (c: string) => c.repeat(64);
const saved = { ...process.env };
let dir = "";
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "kb-ev-"));
  process.env.DATA_DIR = dir;
  delete process.env.SIGNING_PRIVATE_KEY;
  resetStoreForTests();
  resetSignerForTests();
});
afterEach(() => {
  process.env = { ...saved };
  rmSync(dir, { recursive: true, force: true });
});

describe("bands (IST)", () => {
  it("same day until 11:00 IST next morning, late within 3 days, then backfilled", () => {
    expect(bandOf("2026-12-12", "2026-12-12T14:00:00Z")).toBe("same_day"); // 19:30 IST same evening
    expect(bandOf("2026-12-12", "2026-12-13T05:29:00Z")).toBe("same_day"); // 10:59 IST next day
    expect(bandOf("2026-12-12", "2026-12-13T05:31:00Z")).toBe("late");
    expect(bandOf("2026-12-12", "2026-12-15T18:00:00Z")).toBe("late"); // 23:30 IST day 3
    expect(bandOf("2026-12-12", "2026-12-15T18:31:00Z")).toBe("backfilled");
    expect(bandOf("2026-12-12", null)).toBe("pending");
  });

  it("only same-day and saathi-confirmed days count; backfilled listed apart", () => {
    const s = summarizeDays([
      { date: "2026-12-01", band: "same_day", saathi: false },
      { date: "2026-12-02", band: "late", saathi: true },
      { date: "2026-12-03", band: "late", saathi: false },
      { date: "2026-12-04", band: "backfilled", saathi: false },
      { date: "2026-12-05", band: "pending", saathi: false, saathiReciprocal: true },
    ]);
    expect(s).toEqual({ days_by_band: { same_day: 1, late: 2, backfilled: 1, pending: 1 }, saathi_confirmed: 1, qualifying: 2, backfilled_dates: ["2026-12-04"] });
  });
});

const day = (n: number) => ({ worker_pid: "pid_abcdefgh", seq: n, entry_hash: H(String(n % 10)), prev_hash: H("0"), audio_sha256: null, work_date: `2026-12-${String(n).padStart(2, "0")}` });

describe("receipts", () => {
  it("rejects names, wages or bad hashes", () => {
    expect(parseReceiptIn({ ...day(1), entry_hash: "x" })).toBeNull();
    expect(parseReceiptIn({ ...day(1), worker_pid: "Sunil Kumar" })).toBeNull();
    expect(parseReceiptIn({ ...day(1), rate: 550 })).toEqual(day(1)); // extra fields are dropped, not stored
  });

  it("a server receipt verifies in WebCrypto against the entry, and fails if the entry hash changes", async () => {
    const r = signReceipt(day(5), "2026-12-05T14:00:00.000Z", false)!;
    expect(await verifyReceipt(day(5), r.receipt)).toBe(true);
    expect(await verifyReceipt({ ...day(5), entry_hash: H("f") }, r.receipt)).toBe(false);
  });
});

describe("Work Record", () => {
  const base = (days: RecordIn["days"]): RecordIn => ({ id: "r1", worker_masked: "Su*** Ku***", trade: "Beldar", state: "Delhi", chain_head: H("a"), demo: false, days });

  it("counts only from receipts this server signed", async () => {
    const good = signReceipt(day(1), "2026-12-01T14:00:00.000Z", false)!.receipt;
    const late = signReceipt(day(2), "2026-12-04T10:00:00.000Z", false)!.receipt;
    // a phone signing with its own key and embedding it as a "dev key"
    const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
    const jwk = publicKey.export({ format: "jwk" }) as { x: string; y: string };
    const forgedPayload: ReceiptPayload = { t: "receipt", ...day(3), server_time: "2026-12-03T14:00:00.000Z", demo: false };
    const forgedSig = b64urlEncode(new Uint8Array(sign("sha256", Buffer.from(canonical(forgedPayload)), { key: privateKey, dsaEncoding: "ieee-p1363" })));
    const forged = { server_time: forgedPayload.server_time, key_id: "0123456789abcdef", sig: forgedSig, dev_pub: { x: jwk.x, y: jwk.y } };

    const rec = (await buildRecord(base([{ ...day(1), receipt: good }, { ...day(2), receipt: late }, { ...day(3), receipt: forged }, { ...day(4), receipt: null }])))!;
    expect(rec.payload.days_by_band).toEqual({ same_day: 1, late: 1, backfilled: 0, pending: 2 });
    expect(rec.payload.qualifying).toBe(1);
    expect(rec.payload.receipts_count).toBe(2);
    expect(rec.payload.from).toBe("2026-12-01");
    expect(rec.payload.to).toBe("2026-12-04");
  });

  it("a demo receipt makes the whole record DEMO", async () => {
    const r = signReceipt(day(1), "2026-12-01T14:00:00.000Z", true)!.receipt;
    expect((await buildRecord(base([{ ...day(1), receipt: r }])))!.payload.demo).toBe(true);
  });

  it("/v fragment: VALID as issued, INVALID after editing one character, dev key flagged", async () => {
    const rec = (await buildRecord(base([{ ...day(1), receipt: signReceipt(day(1), "2026-12-01T14:00:00.000Z", false)!.receipt }])))!;
    const frag = encodeFragment(rec.payload, rec.sig);
    const ok = await verifyFragment(frag);
    expect(ok).toMatchObject({ ok: true, trust: "dev" });
    const flipped = frag.slice(0, 20) + (frag[20] === "A" ? "B" : "A") + frag.slice(21);
    expect((await verifyFragment(flipped)).ok).toBe(false);
    expect((await verifyFragment("garbage")).ok).toBe(false);
  });
});

import { makeEntry } from "../lib/ledger";
import { checkIntegrity } from "../lib/integrity";
import { maskName, recordSpeech } from "../lib/record";

describe("Work Record helpers", () => {
  it("masks the worker name", () => {
    expect(maskName("Sunil Kumar")).toBe("Su*** Ku***");
    expect(maskName("सुनील")).toBe("सु***");
  });

  it("reads the record in three short lines at most", () => {
    const lines = recordSpeech({ days_by_band: { same_day: 80, late: 10, backfilled: 4, pending: 0 }, saathi_confirmed: 18, qualifying: 94, backfilled_dates: ["2026-01-01", "2026-01-02", "2026-01-03", "2026-01-04"] }, ["Rathore ji", "Sharma ji"]);
    expect(lines).toHaveLength(3);
    expect(lines[0].hi).toBe("आपके 94 दिन गिने गए: 80 उसी दिन दर्ज, 18 साथी की पुष्टि।");
    expect(lines[1].hi).toContain("4 दिन बाद में लिखे");
  });
});

describe("tamper check", () => {
  it("names the changed amount from the sealed transcript", async () => {
    const f = { date: "2026-12-10", employer_name: "Rathore ji", site: null, hours: 8, agreed_rate_inr: 550, advance_inr: null, paid_inr: null, coworkers: [] };
    const a = await makeEntry(f, "Rathore ji ki site pe aath ghante, saade paanch sau tay", "0".repeat(64));
    const b = await makeEntry({ ...f, date: "2026-12-11" }, "Rathore ji ki site pe aath ghante, saade paanch sau tay", a.hash);
    expect((await checkIntegrity([a, b])).size).toBe(0);
    a.agreed_rate_inr = 750; // edited without re-hashing
    const bad = await checkIntegrity([a, b]);
    expect([...bad.entries()]).toEqual([[a.id, "₹550 → ₹750"]]);
  });
});
