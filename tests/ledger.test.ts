import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { dayStatuses, sha256Fallback, sha256Hex, totals, verifyChain } from "../lib/ledger";
import { buildDemo } from "../lib/seed";
import { forProfile } from "../lib/profiles";
import { baakiFor, proofStatus, weeklyHisaab } from "../lib/hisaab";
import { bandOf, summarizeDays } from "../lib/bands";
import { compareClaim, extractClaim } from "../lib/reconcile";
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
  const seedNow = new Date(2026, 11, 13, 20, 0);
  const { entries: chain, plan: chainPlan } = await buildDemo(seedNow, { 47: "a".repeat(64), 93: "b".repeat(64) });
  // one hash chain for the household; Sunil's views use his profile only
  const entries = forProfile(chain, "p1");
  const plan = chainPlan.filter((_, i) => chain[i].profile_id === "p1");
  const dates = entries.map((e) => e.date);

  it("has 98 logged days, all demo, and an intact hash chain", async () => {
    expect(new Set(dates).size).toBe(98);
    expect(chain.every((e) => e.demo)).toBe(true);
    expect(await verifyChain(chain)).toBe(-1);
  });

  it("detects tampering", async () => {
    const tampered = chain.map((e, i) => (i === 10 ? { ...e, agreed_rate_inr: 999 } : e));
    expect(await verifyChain(tampered)).toBe(10);
  });

  it("Rathore ji: 23 days, 17 Nov–12 Dec at 550, owes exactly 8,850; Sharma ji: 75 days at 750, settled", () => {
    const r = entries.filter((e) => e.employer_name === "Rathore ji");
    expect(r).toHaveLength(23);
    expect([r[0].date, r[22].date]).toEqual(["2026-11-17", "2026-12-12"]);
    expect(new Set(r.map((e) => e.agreed_rate_inr))).toEqual(new Set([550]));
    const sum = (k: "kharchi_inr" | "advance_inr" | "paid_inr") => r.reduce((s, e) => s + (e[k] ?? 0), 0);
    expect([sum("kharchi_inr"), sum("advance_inr"), sum("paid_inr")]).toEqual([2000, 1000, 800]);
    const sharma = entries.filter((e) => e.employer_name === "Sharma ji");
    expect(sharma).toHaveLength(75);
    expect(sharma.every((e) => e.agreed_rate_inr === 750 && e.date < "2026-11-17")).toBe(true);
    expect(baakiFor(entries, "Sharma ji")!.baaki).toBe(0);
    expect(baakiFor(entries, "Rathore ji")!.baaki).toBe(8850);
    expect(totals(entries).owed).toBe(8850);
    const statuses = [...dayStatuses(entries).values()];
    expect(statuses.filter((s) => s === "incomplete").length).toBe(2);
  });

  it("94 qualifying: 94 same-day receipts, 4 backfilled, 18 confirmed by Ramesh", () => {
    const s = summarizeDays(entries.map((e, i) => ({ date: e.date, band: bandOf(e.date, plan[i].server_time), saathi: plan[i].saathi })));
    expect(s.days_by_band).toEqual({ same_day: 94, late: 0, backfilled: 4, pending: 0 });
    expect(s.saathi_confirmed).toBe(18);
    expect(s.qualifying).toBe(94);
    expect(entries.filter((_, i) => plan[i].saathi).every((e) => e.employer_name === "Rathore ji" && e.coworkers.includes("Ramesh"))).toBe(true);
  });

  it("voice notes sit on days 47 and 93 only", () => {
    expect(entries.flatMap((e, i) => (e.audio_sha256 ? [i + 1] : []))).toEqual([47, 93]);
  });

  it("weekly hisaab speaks days, kharchi and kul baaki, and flags low wage", () => {
    const h = weeklyHisaab(entries, seedNow);
    expect(h).toMatchObject({ days: 5, owed: 8850, lowRateEmployers: ["Rathore ji"] });
    expect(hisaabLine(h, "hi")).toContain("कुल बाकी 8,850");
  });

  it("has 90+ days for the Work Record", () => {
    expect(proofStatus(entries, seedNow)).toEqual({ days: 98, needed: 0, ready: true }); // unsigned seed: every logged day
  });

  it("once signed, counts only days the Work Record counts (backfilled days do not)", () => {
    let late = 0;
    const signed = entries.map((e) => {
      const work = (e.kind ?? "work") === "work" && e.status !== "unparsed";
      const days = work && late < 10 ? (late++, 10) : 0; // signed 10 days after the work date = backfilled
      const t = new Date(Date.parse(`${e.date}T10:00:00+05:30`) + days * 86_400_000).toISOString();
      return { ...e, receipt: { server_time: t, key_id: "k", sig: "s" } } as typeof e;
    });
    const p = proofStatus(signed, seedNow);
    expect(p.days).toBe(88);
    expect(p.ready).toBe(false);
  });

  it("Sunita has her own 12 days at Rathore ji (₹450, nothing paid), on the same chain", () => {
    const sunita = forProfile(chain, "p2");
    expect(sunita).toHaveLength(12);
    expect(sunita.every((e) => e.employer_name === "Rathore ji" && e.agreed_rate_inr === 450 && e.coworkers[0] === "Sunil")).toBe(true);
    expect(sunita.every((s) => entries.some((e) => e.date === s.date && e.coworkers.includes("Sunita")))).toBe(true);
    expect(totals(sunita).owed).toBe(12 * 450);
    expect(chain).toHaveLength(110);
  });

  it("hisaab milao on the seed: 'tere 18 din hue, 6,000 diye' is 5 days and 4,950 apart", () => {
    const cmp = compareClaim(extractClaim("tere 18 din hue, 6,000 diye", seedNow), entries, "Rathore ji");
    expect(cmp.speech[0].hi).toBe("आपके 23 दिन दर्ज हैं, वे 18 बोल रहे — 5 दिन और 4,950 रुपये का फ़र्क।");
  });
});

describe("readBack", () => {
  it("reads the sample entry back with the explicit date", () => {
    const f = { date: "2026-11-29", employer_name: "Rathore ji", site: null, hours: 9, agreed_rate_inr: 700, advance_inr: 200, paid_inr: null, coworkers: ["Ramesh"] };
    expect(readBack(f, "hi", now)).toBe("आज, 29 नवंबर। Rathore ji। 9 घंटे। 700 तय। 200 एडवांस। Ramesh साथ।");
  });
});
