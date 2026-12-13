import { describe, expect, it } from "vitest";
import { compareClaim, extractClaim, vaadaNote } from "../lib/reconcile";
import { detectIntent } from "../lib/intents";
import type { Entry } from "../lib/ledger";
import { isoDate } from "../lib/extract";

const now = new Date(2026, 11, 13, 19, 0); // Sunday 13 Dec 2026

describe("what the contractor says", () => {
  it("days and a lump payment", () => {
    const c = extractClaim("tere 18 din hue, 6,000 diye", now);
    expect(c).toMatchObject({ days: 18, paid_total: 6000, rate: null, kharchi_total: null, stance: "partial" });
  });

  it("Devanagari, half days and a rate", () => {
    const c = extractClaim("तेरे 18 दिन हुए, 2 आधे दिन, 500 रेट था", now);
    expect(c).toMatchObject({ days: 18, half_days: 2, rate: 500 });
  });

  it("kharchi kaata, with and without an amount", () => {
    expect(extractClaim("6000 diye, kharchi kaata", now)).toMatchObject({ paid_total: 6000, kharchi_cut: true });
    expect(extractClaim("2000 kharchi kaata, 1000 advance diya", now)).toMatchObject({ kharchi_total: 2000, advance_total: 1000, kharchi_cut: false });
  });

  it("a disputed date", () => {
    expect(extractClaim("9 tareekh ko nahi aaya", now).disputed_dates).toEqual(["2026-12-09"]);
    expect(extractClaim("9 aur 10 tareekh ko tu nahi aaya tha", now).disputed_dates.sort()).toEqual(["2026-12-09", "2026-12-10"]);
  });

  it.each([
    ["Friday ko de dunga", "2026-12-18", "शुक्रवार तक"],
    ["agle hafte de denge", "2026-12-20", "अगले हफ्ते"],
    ["Diwali ke baad dunga", null, "दिवाली के बाद"],
    ["20 tareekh ko de dunga", "2026-12-20", "20 तारीख तक"],
  ] as [string, string | null, string][])("promise: %s", (t, date, hi) => {
    const c = extractClaim(t, now);
    expect(c.promise_date).toBe(date);
    expect(c.promise_text?.hi).toBe(hi);
    expect(c.stance).toBe("agree");
  });

  it("refuse and deny", () => {
    expect(extractClaim("paise nahi hain", now).stance).toBe("refuse");
    expect(extractClaim("abhi nahi dunga", now).stance).toBe("refuse");
    expect(extractClaim("kaun Sunil?", now).stance).toBe("deny");
    expect(extractClaim("koi baaki nahi hai", now).stance).toBe("deny");
    expect(extractClaim("paise nahi hain, Friday ko de dunga", now)).toMatchObject({ stance: "agree", promise_date: "2026-12-18" });
  });

  it("hisaab milao is the RECONCILE intent, with an optional name", () => {
    expect(detectIntent("hisaab milao")).toEqual({ intent: "RECONCILE" });
    expect(detectIntent("Rathore ji se hisaab milao")).toEqual({ intent: "RECONCILE", name: "Rathore ji" });
    expect(detectIntent("हिसाब मिलाओ").intent).toBe("RECONCILE");
  });
});

// 23 days for Rathore ji at ₹550: kharchi 2,000, advance 1,000, paid 800 -> 8,850 owed.
function ledger(): Entry[] {
  const dates: string[] = [];
  for (let d = new Date(2026, 10, 17); dates.length < 23; d.setDate(d.getDate() + 1)) if (d.getDay() !== 0) dates.push(isoDate(d));
  return dates.map((date, i) => ({
    id: `e${i}`, created_at: `${date}T12:00:00Z`, transcript: "", status: "complete", prev_hash: "", hash: "",
    date, employer_name: "Rathore ji", site: "Sector 62", hours: 8, agreed_rate_inr: 550, coworkers: ["Ramesh"],
    kharchi_inr: i < 4 ? 500 : null, advance_inr: i === 5 ? 1000 : null, paid_inr: i === 10 ? 800 : null,
    receipt: i < 21 ? { server_time: `${date}T14:00:00Z`, key_id: "k", sig: "s" } : { server_time: "2026-12-30T10:00:00Z", key_id: "k", sig: "s" },
    corroborations: i >= 15 && i < 21 ? [{ by: "Ramesh", at: `${date}T15:00:00Z`, answer: "yes" }] : [],
  })) as Entry[];
}

describe("comparison with the ledger", () => {
  const entries = ledger();

  it("tere 18 din hue, 6,000 diye: 5 days and 4,950 apart", () => {
    const cmp = compareClaim(extractClaim("tere 18 din hue, 6,000 diye", now), entries, "Rathore ji");
    expect(cmp.mine).toEqual({ days: 23, rate: 550, received: 3800, baaki: 8850 });
    expect(cmp.theirs).toEqual({ days: 18, rate: null, received: 6000, baaki: 3900 });
    expect(cmp.rows.map((r) => r.diff)).toEqual([5, null, 2200, 4950]);
    expect(cmp.speech).toHaveLength(2);
    expect(cmp.speech[0].hi).toBe("आपके 23 दिन दर्ज हैं, वे 18 बोल रहे — 5 दिन और 4,950 रुपये का फ़र्क।");
    expect(cmp.speech[1].hi).toBe("21 दिन उसी दिन दर्ज, 6 दिन Ramesh ने पुष्टि की।");
    expect(cmp.agrees).toBe(false);
  });

  it("names a disputed date with its band", () => {
    const cmp = compareClaim(extractClaim("9 tareekh ko nahi aaya", now), entries, "Rathore ji");
    expect(cmp.disputed).toEqual([{ date: "2026-12-09", band: "same_day", saathi: ["Ramesh"] }]);
    expect(cmp.speech[1].hi).toBe("9 दिसंबर आपके रिकॉर्ड में है — उसी दिन दर्ज, Ramesh ने पुष्टि की।");
  });

  it("a promise with no numbers agrees and becomes a vaada note", () => {
    const claim = extractClaim("Friday ko de dunga", now);
    const cmp = compareClaim(claim, entries, "Rathore ji");
    expect(cmp.agrees).toBe(true);
    expect(cmp.speech[0].hi).toBe("हिसाब मिल गया: 8,850 बाकी।");
    expect(vaadaNote(claim, cmp)).toBe("वादा · Vaada: शुक्रवार तक ₹8,850 · Rathore ji (2026-12-18)");
  });

  it("deny and refuse are said plainly", () => {
    expect(compareClaim(extractClaim("kaun Sunil?", now), entries, "Rathore ji").speech[0].hi).toBe("वे हिसाब नहीं मान रहे।");
    expect(compareClaim(extractClaim("paise nahi hain", now), entries, "Rathore ji").speech[0].hi).toBe("वे कह रहे पैसे नहीं हैं। आपके 8,850 बाकी हैं।");
  });
});
