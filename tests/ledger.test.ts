import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { dayStatuses, sha256Fallback, sha256Hex, totals, verifyChain } from "../lib/ledger";
import { buildDemo } from "../lib/seed";
import { proofStatus, weeklyHisaab } from "../lib/hisaab";
import { hisaabLine, readBack } from "../lib/phrases";

const now = new Date(2026, 10, 29, 20, 0);

describe("hashing", () => {
  it("fallback SHA-256 matches Node crypto", async () => {
    for (const s of ["", "abc", "राठौर जी 700", "x".repeat(200)]) {
      const expected = createHash("sha256").update(s).digest("hex");
      expect(sha256Fallback(new TextEncoder().encode(s))).toBe(expected);
      expect(await sha256Hex(s)).toBe(expected);
    }
  });
});

describe("demo ledger", async () => {
  const { entries } = await buildDemo(now);

  it("has 95 logged days and an intact hash chain", async () => {
    expect(new Set(entries.map((e) => e.date)).size).toBe(95);
    expect(await verifyChain(entries)).toBe(-1);
  });

  it("detects tampering", async () => {
    const tampered = entries.map((e, i) => (i === 10 ? { ...e, agreed_rate_inr: 999 } : e));
    expect(await verifyChain(tampered)).toBe(10);
  });

  it("owes exactly 2,400 (all from Rathore ji this week)", () => {
    expect(totals(entries).owed).toBe(2400);
    const statuses = [...dayStatuses(entries).values()];
    expect(statuses.filter((s) => s === "incomplete").length).toBe(3);
    expect(statuses.filter((s) => s === "owed").length).toBeGreaterThan(0);
  });

  it("weekly hisaab speaks the right numbers and flags low wage", () => {
    const h = weeklyHisaab(entries, now);
    expect(h).toMatchObject({ days: 5, earned: 3500, received: 1100, owed: 2400, lowRateEmployers: ["Rathore ji"] });
    expect(hisaabLine(h, "hi")).toBe(
      "इस हफ्ते 5 दिन काम किया। 3,500 बनता है, 1,100 मिला। 2,400 बाकी है। Rathore ji: यह रेट कम हो सकता है — यूनियन से जाँच करवाएँ।",
    );
  });

  it("has 90+ days for the Work Record", () => {
    expect(proofStatus(entries, now)).toEqual({ days: 95, needed: 0, ready: true });
  });
});

describe("readBack", () => {
  it("reads the sample entry back in short Hindi sentences", () => {
    const f = { date: "2026-11-29", employer_name: "Rathore ji", site: null, hours: 9, agreed_rate_inr: 700, advance_inr: 200, paid_inr: null, coworkers: ["Ramesh"] };
    expect(readBack(f, "hi", now)).toBe("आज, Rathore ji की साइट। 9 घंटे, 700 रुपये तय। 200 एडवांस। Ramesh साथ थे।");
  });
});
