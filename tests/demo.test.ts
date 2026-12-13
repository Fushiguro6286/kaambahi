import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resetStoreForTests } from "../lib/server/store";
import { resetSignerForTests } from "../lib/server/sign";
import { buildRecord } from "../lib/server/evidence";
import { POST } from "../app/api/demo/seed/route";

const saved = { ...process.env };
let dir = "";
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "kb-demo-"));
  process.env.DATA_DIR = dir;
  for (const k of ["SIGNING_PRIVATE_KEY", "DEMO_MODE", "ELEVENLABS_API_KEY", "SARVAM_API_KEY", "OPENAI_API_KEY"]) delete process.env[k];
  resetStoreForTests();
  resetSignerForTests();
});
afterEach(() => {
  process.env = { ...saved };
  rmSync(dir, { recursive: true, force: true });
});

const H = (c: string) => c.repeat(64);
const day = (n: number) => ({ worker_pid: "pid_abcdefgh", seq: n, entry_hash: H(String(n)), prev_hash: H("0"), audio_sha256: null, work_date: `2026-12-0${n}` });
const req = (host: string, items: unknown[]) => new Request(`http://${host}/api/demo/seed`, { method: "POST", headers: { host, "Content-Type": "application/json" }, body: JSON.stringify({ items }) });

describe("/api/demo/seed", () => {
  const items = [
    { ...day(1), server_time: "2026-12-01T14:45:00.000Z", saathi: true },
    { ...day(2), server_time: "2026-12-08T05:00:00.000Z", saathi: false },
  ];

  it("is 404 off localhost, and 404 when demo mode is off", async () => {
    expect((await POST(req("kaambahi.example.org", items))).status).toBe(404);
    process.env.DEMO_MODE = "0";
    expect((await POST(req("localhost:3000", items))).status).toBe(404);
  });

  it("signs backdated demo receipts and a saathi yes that a Work Record accepts", async () => {
    const res = await POST(req("localhost:3000", items));
    expect(res.status).toBe(200);
    const { items: out } = (await res.json()) as { items: { receipt: { server_time: string; demo: boolean; key_id: string; sig: string }; saathi: { by: string; payload: never; key_id: string; sig: string } | null }[] };
    expect(out[0].receipt).toMatchObject({ server_time: "2026-12-01T14:45:00.000Z", demo: true });
    expect(out[0].saathi?.by).toBe("Ramesh");
    expect(out[1].saathi).toBeNull();
    const rec = (await buildRecord({
      id: "r", worker_masked: "Su*** Ku***", trade: "Beldar", state: "Delhi", chain_head: H("a"), demo: false,
      days: items.map((d, i) => ({ ...day(i + 1), receipt: out[i].receipt, saathi: out[i].saathi ? [{ payload: out[i].saathi!.payload, key_id: out[i].saathi!.key_id, sig: out[i].saathi!.sig }] : [] })),
    }))!;
    expect(rec.payload).toMatchObject({ days_by_band: { same_day: 1, late: 0, backfilled: 1, pending: 0 }, saathi_confirmed: 1, qualifying: 1, demo: true, receipts_count: 2 });
  });
});
