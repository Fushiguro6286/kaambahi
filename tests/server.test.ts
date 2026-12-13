import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createPublicKey, verify } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { env, isDemoMode } from "../lib/env";
import { allow } from "../lib/server/ratelimit";
import { append, readAll, resetStoreForTests, storageAvailable } from "../lib/server/store";
import { resetSignerForTests, signPayload, signingMode, devPublicKey } from "../lib/server/sign";
import { b64urlDecode, canonical } from "../lib/canonical";
import { isBelowMinimum, wageWarning, STATE_WAGE } from "../lib/wage";

const saved = { ...process.env };
let dir = "";

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "kb-"));
  resetStoreForTests();
  resetSignerForTests();
});
afterEach(() => {
  process.env = { ...saved };
  rmSync(dir, { recursive: true, force: true });
});

describe("env", () => {
  it("treats empty and your_ placeholders as unset", () => {
    process.env.X_KEY = "";
    expect(env("X_KEY")).toBeUndefined();
    process.env.X_KEY = "your_key_here";
    expect(env("X_KEY")).toBeUndefined();
    process.env.X_KEY = " real ";
    expect(env("X_KEY")).toBe("real");
  });

  it("demo mode defaults on with no keys, off with a key, DEMO_MODE wins", () => {
    for (const k of ["DEMO_MODE", "ELEVENLABS_API_KEY", "SARVAM_API_KEY", "OPENAI_API_KEY"]) delete process.env[k];
    expect(isDemoMode()).toBe(true);
    process.env.SARVAM_API_KEY = "abc";
    expect(isDemoMode()).toBe(false);
    process.env.DEMO_MODE = "1";
    expect(isDemoMode()).toBe(true);
  });
});

describe("rate limit", () => {
  it("allows 30 per minute per key, then blocks, then recovers", () => {
    const t = 1_000_000;
    for (let i = 0; i < 30; i++) expect(allow("ip-a", t + i)).toBe(true);
    expect(allow("ip-a", t + 100)).toBe(false);
    expect(allow("ip-b", t + 100)).toBe(true);
    expect(allow("ip-a", t + 61_000)).toBe(true);
  });
});

describe("JSONL store", () => {
  it("is browser-only without DATA_DIR", () => {
    delete process.env.DATA_DIR;
    expect(storageAvailable()).toBe(false);
    expect(append("notary", { a: 1 })).toBe(false);
  });

  it("appends and reloads rows from disk", () => {
    process.env.DATA_DIR = dir;
    expect(append("notary", { a: 1 })).toBe(true);
    expect(append("notary", { a: 2 })).toBe(true);
    resetStoreForTests();
    expect(readAll("notary")).toEqual([{ a: 1 }, { a: 2 }]);
  });
});

describe("signing", () => {
  it("is off with no key and no storage", () => {
    delete process.env.DATA_DIR;
    delete process.env.SIGNING_PRIVATE_KEY;
    expect(signingMode()).toBe("none");
    expect(signPayload({ a: 1 })).toBeNull();
  });

  it("makes a dev key in DATA_DIR and signs canonical JSON in IEEE-P1363 form", () => {
    process.env.DATA_DIR = dir;
    delete process.env.SIGNING_PRIVATE_KEY;
    expect(signingMode()).toBe("dev");
    const payload = { b: 2, a: [1, "x"] };
    const s = signPayload(payload)!;
    const sig = b64urlDecode(s.sig);
    expect(sig.length).toBe(64); // raw r||s, what WebCrypto expects
    const pub = createPublicKey({ key: { ...devPublicKey()!, kty: "EC" }, format: "jwk" });
    expect(verify("sha256", Buffer.from(canonical(payload)), { key: pub, dsaEncoding: "ieee-p1363" }, sig)).toBe(true);
    expect(verify("sha256", Buffer.from(canonical({ ...payload, b: 3 })), { key: pub, dsaEncoding: "ieee-p1363" }, sig)).toBe(false);
  });
});

describe("state wage", () => {
  it("flags rates below the configured minimum", () => {
    expect(isBelowMinimum(550)).toBe(true);
    expect(isBelowMinimum(STATE_WAGE.rupees_per_day)).toBe(false);
    expect(isBelowMinimum(null)).toBe(false);
  });

  it("never states an amount when the source is unverified", () => {
    const w = wageWarning("Rathore ji", { ...STATE_WAGE, verified_on: "" });
    expect(w.hi).not.toMatch(/\d/);
    expect(w.source).toBeNull();
    const v = wageWarning("Rathore ji", { ...STATE_WAGE, verified_on: "2026-12-01" });
    expect(v.hi).toContain(String(STATE_WAGE.rupees_per_day));
    expect(v.source).toContain(STATE_WAGE.source_url);
  });
});
