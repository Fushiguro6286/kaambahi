import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { makeEntry, type Entry, type Worker } from "../lib/ledger";
import { buildSubmission, mergeQueue, requestSummary, type Submission } from "../lib/union";
import { signerPinOk, signReceipt } from "../lib/server/evidence";
import { resetStoreForTests } from "../lib/server/store";
import { resetSignerForTests } from "../lib/server/sign";
import { GET, POST as submit } from "../app/api/record/submit/route";
import { POST as sign } from "../app/api/record/sign/route";

const saved = { ...process.env };
let dir = "";
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "kb-union-"));
  process.env.DATA_DIR = dir;
  for (const k of ["SIGNING_PRIVATE_KEY", "SIGNER_PIN"]) delete process.env[k];
  resetStoreForTests();
  resetSignerForTests();
});
afterEach(() => {
  process.env = { ...saved };
  rmSync(dir, { recursive: true, force: true });
});

const worker: Worker = { name: "Sunil Kumar", trade: "Beldar", pin: "", created_at: "2026-11-01T00:00:00.000Z" };
const now = new Date(2026, 11, 13, 19, 0);

async function ledger(): Promise<Entry[]> {
  const out: Entry[] = [];
  const days = [
    { d: "2026-12-08", emp: "Rathore ji", site: "Sector 62", audio: true },
    { d: "2026-12-09", emp: "Rathore ji", site: "Sector 62", audio: false },
    { d: "2026-12-10", emp: "Sharma ji", site: "Noida Ext", audio: true },
  ];
  for (const x of days) {
    const f = { date: x.d, employer_name: x.emp, site: x.site, hours: 8, agreed_rate_inr: 550, advance_inr: null, paid_inr: null, coworkers: [] };
    const e = await makeEntry(f, `${x.emp} ki site pe aath ghante`, out.at(-1)?.hash ?? "0".repeat(64), new Date(`${x.d}T13:00:00Z`), x.audio ? { audio_sha256: "a".repeat(64) } : {});
    out.push(e);
  }
  return out;
}

describe("union review helpers", () => {
  it("signer PIN: demo 4321 by default, SIGNER_PIN overrides", () => {
    expect(signerPinOk("4321")).toBe(true);
    expect(signerPinOk("1234")).toBe(false);
    expect(signerPinOk(4321)).toBe(false);
    process.env.SIGNER_PIN = "908172";
    expect(signerPinOk("4321")).toBe(false);
    expect(signerPinOk("908172")).toBe(true);
  });

  it("a submission lists employers and on-device voices, and its request carries no wages or employer names", async () => {
    const entries = await ledger();
    const sub = buildSubmission(worker, entries, new Set(), now, (xs) => xs);
    expect(sub.employers).toEqual([
      { name: "Rathore ji", site: "Sector 62", days: 2 },
      { name: "Sharma ji", site: "Noida Ext", days: 1 },
    ]);
    expect(sub.voice_ids).toEqual([entries[0].id, entries[2].id]);
    expect(sub.request.worker_masked).toBe("Su*** Ku***");
    const wire = JSON.stringify(sub.request);
    for (const secret of ["Rathore", "Sharma", "Sector 62", "Sunil", "rate", "paid", "kharchi", "advance"]) expect(wire).not.toContain(secret);
  });

  it("summarises days by band and saathi from the request's receipts", () => {
    const day = (d: string, server_time: string | null, saathi = false) => ({
      work_date: d,
      receipt: server_time ? { server_time } : null,
      saathi: saathi ? [{ payload: { answer: "yes", reciprocal: false } }] : [],
    });
    const s = requestSummary({ days: [day("2026-12-01", "2026-12-01T14:00:00.000Z"), day("2026-12-02", "2026-12-20T10:00:00.000Z", true), day("2026-12-03", "2026-12-20T10:00:00.000Z")] } as never);
    expect(s.days_by_band).toEqual({ same_day: 1, late: 0, backfilled: 2, pending: 0 });
    expect(s.saathi_confirmed).toBe(1);
    expect(s.qualifying).toBe(2);
    expect(s.backfilled_dates).toEqual(["2026-12-03"]);
  });

  it("merges the server queue after the device queue without duplicates", () => {
    const mk = (id: string, source: Submission["source"]) => ({ id, source }) as Submission;
    expect(mergeQueue([mk("a", "device")], [mk("a", "server"), mk("b", "server")]).map((s) => `${s.id}:${s.source}`)).toEqual(["a:device", "b:server"]);
  });
});

describe("/api/record/submit and signing with a signer block", () => {
  const H = (c: string) => c.repeat(64);
  const day = { worker_pid: "pid_abcdefgh", seq: 1, entry_hash: H("1"), prev_hash: H("0"), audio_sha256: null, work_date: "2026-12-01" };
  const request = () => ({ id: "rec123", worker_masked: "Su*** Ku***", trade: "Beldar", state: "Delhi", chain_head: H("a"), demo: false, days: [{ ...day, receipt: signReceipt(day, "2026-12-01T14:00:00.000Z", false)!.receipt }] });
  const post = (url: string, body: unknown) => new Request(url, { method: "POST", headers: { "Content-Type": "application/json", "x-forwarded-for": `t${Math.random()}` }, body: JSON.stringify(body) });
  const get = (url: string, pin?: string) => new Request(url, { headers: { "x-forwarded-for": `t${Math.random()}`, ...(pin ? { "x-signer-pin": pin } : {}) } });

  it("queues a submission, lists it behind the PIN, and records the signer's decision", async () => {
    expect(await (await submit(post("http://x/api/record/submit", { request: request() }))).json()).toEqual({ ok: true, storage: "server" });

    expect((await GET(get("http://x/api/record/submit", "0000"))).status).toBe(401);
    const list = (await (await GET(get("http://x/api/record/submit", "4321"))).json()) as { items: { id: string }[] };
    expect(list.items.map((i) => i.id)).toEqual(["rec123"]);

    const signer = { name: "Meena Devi", org: "Nirman Mazdoor Union", reg_no: "DL/123", decision: "approved", reason: "Saathi aur rasidein mili." };
    expect((await sign(post("http://x/api/record/sign", { ...request(), signer, signer_pin: "9999" }))).status).toBe(401);
    const signed = (await (await sign(post("http://x/api/record/sign", { ...request(), signer, signer_pin: "4321" }))).json()) as { payload: { signer: { org: string; decision: string }; qualifying: number }; url: string };
    expect(signed.payload.signer).toMatchObject({ org: "Nirman Mazdoor Union", decision: "approved" });
    expect(signed.payload.qualifying).toBe(1);
    expect(signed.url).toContain("/v#");

    // decided records leave the queue, and the worker's phone can fetch the decision by id
    const after = (await (await GET(get("http://x/api/record/submit", "4321"))).json()) as { items: unknown[] };
    expect(after.items).toEqual([]);
    const d = (await (await GET(get("http://x/api/record/submit?id=rec123"))).json()) as { decision: { payload: { signer: { name: string } } } };
    expect(d.decision.payload.signer.name).toBe("Meena Devi");
  });

  it("signs a plain record without a PIN, and rejects a signer block without one", async () => {
    expect((await sign(post("http://x/api/record/sign", request()))).status).toBe(200);
    expect((await sign(post("http://x/api/record/sign", { ...request(), signer: { name: "A", org: "B" } }))).status).toBe(401);
  });
});
