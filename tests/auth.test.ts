import { beforeEach, describe, expect, it } from "vitest";
import { accounts, endSession, getSession, initials, login, lockedForMs, signUp } from "../lib/auth";
import { forProfile } from "../lib/profiles";
import { loadEntries, saveEntries, saveWorker, type Entry, type Worker } from "../lib/ledger";

class MemStorage {
  m = new Map<string, string>();
  getItem = (k: string) => this.m.get(k) ?? null;
  setItem = (k: string, v: string) => void this.m.set(k, String(v));
  removeItem = (k: string) => void this.m.delete(k);
}
const worker: Worker = { name: "Sunil Kumar", trade: "Beldar", pin: "1234", created_at: "2026-01-01T00:00:00Z" };

beforeEach(() => {
  const local = new MemStorage();
  const session = new MemStorage();
  Object.assign(globalThis, { localStorage: local, window: { localStorage: local, sessionStorage: session } });
  saveWorker(worker);
});

describe("login", () => {
  it("accepts the right PIN and starts a session", () => {
    expect(login("p1", "1234")).toEqual({ ok: true });
    expect(getSession()).toBe("p1");
  });
  it("rejects a wrong PIN and says how many tries are left", () => {
    expect(login("p1", "0000")).toEqual({ ok: false, reason: "wrong", left: 4 });
    expect(getSession()).toBeNull();
  });
  it("locks for 30 seconds after five wrong PINs, even for the right one", () => {
    const t0 = 1_000_000;
    for (let i = 0; i < 4; i++) login("p1", "0000", t0);
    const fifth = login("p1", "0000", t0);
    expect(fifth).toMatchObject({ ok: false, reason: "locked" });
    expect(login("p1", "1234", t0 + 5_000)).toMatchObject({ ok: false, reason: "locked" });
    expect(lockedForMs(t0 + 5_000)).toBeGreaterThan(20_000);
    expect(login("p1", "1234", t0 + 31_000)).toEqual({ ok: true });
  });
  it("logout ends the session", () => {
    login("p1", "1234");
    endSession();
    expect(getSession()).toBeNull();
  });
});

describe("sign up", () => {
  it("adds an account, logs it in and lists it next to the first one", () => {
    const r = signUp("Sunita Devi", "Domestic", "5678");
    expect(r.ok).toBe(true);
    expect(accounts().list.map((p) => p.name)).toEqual(["Sunil Kumar", "Sunita Devi"]);
    expect(getSession()).toBe(r.ok ? r.profile.id : "");
  });
  it("refuses a short name, a bad PIN and a name already on the phone", () => {
    expect(signUp("A", "x", "1234")).toEqual({ ok: false, reason: "name" });
    expect(signUp("Anita", "x", "12a4")).toEqual({ ok: false, reason: "pin" });
    expect(signUp("sunil kumar", "x", "1234")).toEqual({ ok: false, reason: "taken" });
  });
  it("each account sees only its own entries", () => {
    const sunita = signUp("Sunita Devi", "Domestic", "5678");
    const mk = (id: string, profile_id?: string) => ({ id, profile_id }) as unknown as Entry;
    saveEntries([mk("a"), mk("b", "p1"), mk("c", sunita.ok ? sunita.profile.id : "")]);
    const all = loadEntries();
    expect(forProfile(all, "p1").map((e) => e.id)).toEqual(["a", "b"]);
    expect(forProfile(all, sunita.ok ? sunita.profile.id : "").map((e) => e.id)).toEqual(["c"]);
  });
});

describe("initials", () => {
  it.each([
    ["Sunil Kumar", "SK"],
    ["Ramesh", "R"],
    ["সুনীল কুমার", "সক"],
  ])("%s -> %s", (n, i) => expect(initials(n)).toBe(i));
});
