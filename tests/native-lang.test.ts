import { afterEach, describe, expect, it } from "vitest";
import { classifyAnswer, extract } from "../lib/extract";
import { parseHindiNumber, tokenize } from "../lib/numbers";
import { P, readBackClips } from "../lib/phrases";
import { getLocale, LOCALES, MONTHS, setLocale, tr, UI, WEEKDAYS, type Locale } from "../lib/i18n";
import { TR_P } from "../lib/phrases-i18n";
import { SAMPLES, SITE_LANGS, LAND } from "../lib/landing-i18n";

const now = new Date(2026, 11, 13, 19, 0);
const known = ["Rathore", "Ramesh"];

describe("native digits", () => {
  it.each([
    ["৭৫০", 750],
    ["೭೫೦", 750],
    ["७५०", 750],
  ] as [string, number][])("%s -> %d", (t, v) => expect(parseHindiNumber(t)).toBe(v));
});

describe("number words", () => {
  it.each([
    ["সাড়ে পাঁচশো", 550], // bn
    ["সাতশো পঞ্চাশ", 750],
    ["দুই হাজার", 2000],
    ["साडे पाचशे", 550], // mr
    ["साडेसातशे", 750],
    ["सातशे पन्नास", 750],
    ["ऐनूरू", null], // not a word: stays unparsed
    ["ಐನೂರು ಐವತ್ತು", 550], // kn
    ["ಏಳುನೂರು", 700],
    ["ಒಂದೂವರೆ ನೂರು", 150],
  ] as [string, number | null][])("%s -> %s", (t, v) => expect(parseHindiNumber(t)).toBe(v));
});

describe("yes / no in each language", () => {
  it.each([
    ["হ্যাঁ", "yes"], ["না", "no"],
    ["होय", "yes"], ["नाही", "no"],
    ["ಹೌದು", "yes"], ["ಇಲ್ಲ", "no"],
  ] as [string, string][])("%s -> %s", (t, v) => expect(classifyAnswer(t)).toBe(v));
});

describe("a day logged in each language", () => {
  it("Marathi", () => {
    const f = extract("आज राठोड साइट वर साडे आठ तास, साडेपाचशे दर, अडीचशे ॲडव्हान्स", { knownNames: known, now });
    expect(f.hours).toBe(8.5);
    expect(f.agreed_rate_inr).toBe(550);
    expect(f.advance_inr).toBe(250);
  });
  it("Kannada", () => {
    const f = extract("ಇಂದು ರಾಠೋಡ್ ಸೈಟ್ ಎಂಟೂವರೆ ಗಂಟೆ, ಐನೂರು ಐವತ್ತು ದರ, ಇನ್ನೂರು ಐವತ್ತು ಮುಂಗಡ", { knownNames: known, now });
    expect(f.hours).toBe(8.5);
    expect(f.agreed_rate_inr).toBe(550);
    expect(f.advance_inr).toBe(250);
  });
  it("Bengali", () => {
    const f = extract("আজ রাঠোর সাইটে সাড়ে আট ঘণ্টা, সাড়ে পাঁচশো রেট, আড়াইশো অগ্রিম", { knownNames: known, now });
    expect(f.hours).toBe(8.5);
    expect(f.agreed_rate_inr).toBe(550);
    expect(f.advance_inr).toBe(250);
  });
});

describe("locale layer", () => {
  afterEach(() => setLocale("hi"));
  it("every UI key has all four languages", () => {
    for (const [k, row] of Object.entries(UI)) for (const l of LOCALES) expect(row[l.code], `${k}.${l.code}`).toBeTruthy();
  });
  it("month and weekday tables are complete", () => {
    for (const l of LOCALES) {
      expect(MONTHS[l.code]).toHaveLength(12);
      expect(WEEKDAYS[l.code]).toHaveLength(7);
    }
  });
  it("Hindi stays byte-for-byte what it was", () => {
    setLocale("hi");
    expect(P.saved.hi).toBe("दर्ज हो गया।");
    expect(P.welcome("Sunil").hi).toBe("स्वागत है, Sunil। माइक दबाकर रखिए और बोलिए।");
  });
  it.each(["bn", "mr", "kn"] as Locale[])("%s prompts answer in that language and keep the English subtitle", (l) => {
    setLocale(l);
    expect(getLocale()).toBe(l);
    expect(P.saved.hi).toBe(TR_P[l as "bn"].saved);
    expect(P.saved.en).toBe("Saved.");
    expect(P.welcome("Sunil").hi).toContain("Sunil");
    expect(P.balance(null, 8850).hi).toContain("8,850");
  });
  it.each(["bn", "mr", "kn"] as Locale[])("%s read-back clips use the language's words", (l) => {
    setLocale(l);
    const f = extract("aaj Rathore 8 ghante 550 tay 250 advance Ramesh bhi tha", { knownNames: known, now });
    const clips = readBackClips(f, now);
    expect(clips.map((c) => c.hi).join(" ")).toMatch(/[\u0900-\u097F\u0980-\u09FF\u0C80-\u0CFF]/);
    expect(clips.at(-1)!.hi).toBe(P.isItRight.hi);
  });
  it("falls back to Hindi for keys without a translation", () => {
    setLocale("kn");
    expect(P.switched("Sunita").hi).toContain("Sunita");
    expect(tr("tileHisaab", "kn")).toBe("ಲೆಕ್ಕ ಕೇಳಿಸಿ");
    expect(tr("proofNeed", "bn", { n: 7 })).toBe("আরও 7 দিন");
  });
  it("tokenizer maps native cue words onto the shared tokens", () => {
    expect(tokenize("ಗಂಟೆ ಮುಂಗಡ").map((t) => t.norm)).toEqual(["ghante", "advance"]);
    expect(tokenize("तास ॲडव्हान्स").map((t) => t.norm)).toEqual(["ghante", "advance"]);
    expect(tokenize("ঘণ্টা অগ্রিম").map((t) => t.norm)).toEqual(["ghante", "advance"]);
  });
});

describe("website showcase", () => {
  it.each(["hi", "bn", "mr", "kn"] as const)("the %s sample sentence really extracts 8.5 hours, 550, 250 advance", (l) => {
    const f = extract(SAMPLES[l].say, { knownNames: known, now });
    expect(f.hours).toBe(8.5);
    expect(f.agreed_rate_inr).toBe(550);
    expect(f.advance_inr).toBe(250);
  });
  it("every site string exists in all five languages", () => {
    for (const [k, row] of Object.entries(LAND)) for (const l of SITE_LANGS) expect(row[l.code], `${k}.${l.code}`).toBeTruthy();
  });
});