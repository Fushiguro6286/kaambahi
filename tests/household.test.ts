import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { householdIn, people, profileNamed, type Profile } from "../lib/profiles";
import { HIDDEN_KEYS, isExpired, loadTrash, newRestoreCode, purgeExpired, restore, softDelete, TRASH_KEY } from "../lib/trash";
import { answerToken, createToken, parseTokenIn, tokenState } from "../lib/server/saathi";
import { resetStoreForTests } from "../lib/server/store";
import { resetSignerForTests } from "../lib/server/sign";
import { serverSigned } from "../lib/server/evidence";
import { POST as createRoute } from "../app/api/saathi/route";

class MemStorage {
  m = new Map<string, string>();
  getItem = (k: string) => this.m.get(k) ?? null;
  setItem = (k: string, v: string) => void this.m.set(k, String(v));
  removeItem = (k: string) => void this.m.delete(k);
}

const saved = { ...process.env };
let dir = "";
beforeEach(() => {
  Object.defineProperty(globalThis, "localStorage", { value: new MemStorage(), configurable: true, writable: true });
  dir = mkdtempSync(join(tmpdir(), "kb-hh-"));
  process.env.DATA_DIR = dir;
  delete process.env.SIGNING_PRIVATE_KEY;
  resetStoreForTests();
  resetSignerForTests();
});
afterEach(() => {
  process.env = { ...saved };
  rmSync(dir, { recursive: true, force: true });
});

describe("household profiles", () => {
  const sunita: Profile = { id: "p2", name: "Sunita", trade: "Beldar", pin: "5678", created_at: "" };
  const all = people({ name: "Sunil Kumar", trade: "Beldar", pin: "1234", created_at: "" }, [sunita]);

  it("'Sunita bhi thi' credits Sunita, never the profile that is speaking", () => {
    expect(householdIn(["Ramesh", "sunita"], all, "p1").map((p) => p.id)).toEqual(["p2"]);
    expect(householdIn(["Sunita"], all, "p2")).toEqual([]);
    expect(householdIn(["Sunil"], all, "p2").map((p) => p.id)).toEqual(["p1"]);
    expect(householdIn(["Ramesh"], all, "p1")).toEqual([]);
  });

  it("finds a profile by first name ('Sunita ka khata')", () => {
    expect(profileNamed("Sunita", all)?.id).toBe("p2");
    expect(profileNamed("Sunil", all)?.id).toBe("p1");
    expect(profileNamed("Pappu", all)).toBeUndefined();
  });
});

describe("soft delete", () => {
  const fill = () => {
    localStorage.setItem("bolbahi.worker.v1", '{"name":"Sunil"}');
    localStorage.setItem("bolbahi.entries.v1", "[1,2,3]");
    localStorage.setItem("kaambahi.pid.v1", '{"p1":"kb_x"}');
  };

  it("hides everything at once and restores it with the one-time code within 30 days", async () => {
    fill();
    const t0 = new Date("2026-12-13T10:00:00Z");
    const code = await softDelete(t0, "K7QM-4XPD-92HA");
    for (const k of HIDDEN_KEYS) expect(localStorage.getItem(k)).toBeNull();
    expect(localStorage.getItem("kaambahi.pid.v1")).not.toBeNull(); // device id stays, so receipts still match
    expect(JSON.stringify(loadTrash())).not.toContain(code); // only its hash is kept
    expect(await restore("wrong-code", t0)).toBe("wrong");
    expect(await restore("k7qm 4xpd 92ha", new Date("2027-01-11T10:00:00Z"))).toBe("ok"); // day 29, any spacing/case
    expect(localStorage.getItem("bolbahi.entries.v1")).toBe("[1,2,3]");
    expect(loadTrash()).toEqual([]);
  });

  it("will not restore over an open record, and is hard-deleted only after 30 days", async () => {
    fill();
    const t0 = new Date("2026-12-13T10:00:00Z");
    await softDelete(t0, "AAAA-BBBB-CCCC");
    localStorage.setItem("bolbahi.worker.v1", '{"name":"new"}');
    expect(await restore("AAAA-BBBB-CCCC", t0)).toBe("busy");
    localStorage.removeItem("bolbahi.worker.v1");
    expect(await purgeExpired(new Date("2027-01-12T09:00:00Z"))).toBe(0); // 29.96 days: kept
    expect(isExpired(loadTrash()[0], new Date("2027-01-12T11:00:00Z"))).toBe(true);
    expect(await restore("AAAA-BBBB-CCCC", new Date("2027-01-12T11:00:00Z"))).toBe("expired");
    // purge (IndexedDB is absent in node: clearAudio quietly does nothing)
    expect(await purgeExpired(new Date("2027-01-12T11:00:00Z"))).toBe(1);
    expect(localStorage.getItem(TRASH_KEY)).toBe("[]");
  });

  it("a second delete never overwrites the first one's restore window", async () => {
    fill();
    await softDelete(new Date("2026-12-01T00:00:00Z"), "AAAA-AAAA-AAAA");
    fill();
    await softDelete(new Date("2026-12-02T00:00:00Z"), "BBBB-BBBB-BBBB");
    expect(loadTrash()).toHaveLength(2);
    expect(await restore("AAAA-AAAA-AAAA", new Date("2026-12-10T00:00:00Z"))).toBe("ok");
  });

  it("restore codes are 12 unambiguous characters", () => {
    expect(newRestoreCode(new Uint8Array(12).fill(0))).toBe("2222-2222-2222");
    expect(newRestoreCode()).toMatch(/^[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);
  });
});

describe("saathi confirmation (server)", () => {
  const H = (c: string) => c.repeat(64);
  const ask = (pid: string, date = "2026-12-12") => parseTokenIn({ worker_first: "Sunil Kumar", work_date: date, site: "Sector 62", worker_pid: pid, entry_hash: H("a") })!;

  it("keeps only the first name, date and site; rejects junk", () => {
    expect(ask("pid_sunil_01")).toMatchObject({ worker_first: "Sunil", site: "Sector 62" });
    expect(parseTokenIn({ worker_first: "Sunil", work_date: "12/12/2026", worker_pid: "pid_sunil_01", entry_hash: H("a") })).toBeNull();
    expect(parseTokenIn({ worker_first: "9876543210", work_date: "2026-12-12", worker_pid: "pid_sunil_01", entry_hash: H("a") })).toBeNull();
  });

  it("signs one answer per token, which a Work Record accepts; expires after 24 h", async () => {
    const now = new Date("2026-12-12T15:00:00Z");
    const t = createToken(ask("pid_sunil_01"), now)!;
    const r = answerToken(t.token, "yes", null, new Date("2026-12-12T15:05:00Z"));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.answer.payload).toMatchObject({ t: "saathi", answer: "yes", reciprocal: false, work_date: "2026-12-12", demo: false });
    expect(await serverSigned(r.answer.payload, r.answer.key_id, r.answer.sig)).toBe(true);
    expect(answerToken(t.token, "no", null, now)).toEqual({ ok: false, error: "answered" });
    expect(tokenState(t.token)?.answer?.payload.answer).toBe("yes");

    const late = createToken(ask("pid_sunil_01"), now)!;
    expect(answerToken(late.token, "yes", null, new Date("2026-12-13T15:00:01Z"))).toEqual({ ok: false, error: "expired" });
    expect(answerToken("nope", "yes", null, now)).toEqual({ ok: false, error: "unknown" });
  });

  it("marks A↔B confirmations of the same day as reciprocal", () => {
    const now = new Date("2026-12-12T15:00:00Z");
    const aAsks = createToken(ask("pid_sunil_01"), now)!;
    answerToken(aAsks.token, "yes", "pid_ramesh_1", now); // Ramesh confirms Sunil
    const bAsks = createToken(ask("pid_ramesh_1"), now)!;
    const back = answerToken(bAsks.token, "yes", "pid_sunil_01", now); // Sunil confirms Ramesh
    expect(back.ok && back.answer.payload.reciprocal).toBe(true);
    const otherDay = createToken(ask("pid_ramesh_1", "2026-12-11"), now)!;
    const r = answerToken(otherDay.token, "yes", "pid_sunil_01", now);
    expect(r.ok && r.answer.payload.reciprocal).toBe(false);
  });

  it("needs server storage: 503 without DATA_DIR", async () => {
    delete process.env.DATA_DIR;
    resetStoreForTests();
    const res = await createRoute(new Request("http://localhost/api/saathi", { method: "POST", headers: { "x-forwarded-for": "t-hh" }, body: JSON.stringify(ask("pid_sunil_01")) }));
    expect(res.status).toBe(503);
  });
});
