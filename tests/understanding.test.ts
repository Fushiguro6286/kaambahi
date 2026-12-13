import { describe, expect, it } from "vitest";
import { bareNumber, extract, isEmptyExtraction, jaroWinkler, matchKnownName, parseCorrection, sanityCheck, type Fields } from "../lib/extract";
import { hindiWords, parseHindiNumber, toSpeech } from "../lib/numbers";
import { detectIntent } from "../lib/intents";
import { readBackClips } from "../lib/phrases";

const now = new Date(2026, 11, 13, 19, 0); // Sunday 13 Dec 2026
const known = ["Rathore ji", "Sharma ji", "Ramesh", "Pappu"];

describe("mixed ASR number forms and Bhojpuri words", () => {
  it.each([
    ["साढ़े 7 सौ", 750],
    ["साढ़े 700", 750],
    ["2 सौ 50", 250],
    ["सवा दो हज़ार", 2250],
    ["unees sau", 1900],
    ["dui sau rupiya", 200],
    ["तेईस दिन", 23],
    ["paune do sau", 175],
    ["dedh sau", 150],
  ] as [string, number][])("%s -> %d", (t, v) => expect(parseHindiNumber(t)).toBe(v));
});

describe("Hindi words for speech", () => {
  it.each([
    [550, "साढ़े पाँच सौ"],
    [250, "ढाई सौ"],
    [150, "डेढ़ सौ"],
    [8850, "आठ हज़ार आठ सौ पचास"],
    [8.5, "साढ़े आठ"],
    [300, "तीन सौ"],
    [2000, "दो हज़ार"],
    [1500, "डेढ़ हज़ार"],
    [23, "तेईस"],
  ] as [number, string][])("%d -> %s", (v, w) => expect(hindiWords(v)).toBe(w));

  it("toSpeech removes every digit and ₹", () => {
    const s = toSpeech("कुल ₹8,850 बाकी, 13 दिसंबर");
    expect(s).toBe("कुल आठ हज़ार आठ सौ पचास बाकी, तेरह दिसंबर");
    expect(s).not.toMatch(/[\d₹]/);
  });
});

describe("the demo sentence", () => {
  const f = extract("Aaj Rathore ji ki site pe saade aath ghante, saade paanch sau tay, dhai sau advance, Ramesh bhi tha.", { now, knownNames: known });
  it("fills every slot", () => {
    expect(f).toMatchObject({ date: "2026-12-13", employer_name: "Rathore ji", hours: 8.5, agreed_rate_inr: 550, advance_inr: 250, coworkers: ["Ramesh"] });
  });
  it("reads back in short clips with the explicit date and no digits after toSpeech", () => {
    const clips = readBackClips(f, now);
    expect(clips.map((c) => c.slot)).toEqual(["date", "employer", "hours", "rate", "advance", "coworkers", "confirm"]);
    expect(clips[0].hi).toBe("आज, 13 दिसंबर");
    const spoken = clips.map((c) => toSpeech(c.hi)).join(" ");
    expect(spoken).toContain("साढ़े पाँच सौ तय");
    expect(spoken).not.toMatch(/\d/);
    expect(spoken.split(/\s+/).length).toBeLessThanOrEqual(20);
    expect(clips.every((c) => c.en.length > 0)).toBe(true);
  });
  it("'teen sau tha' during the advance clip changes only the advance", () => {
    expect(parseCorrection("teen sau tha", f, { now }, "advance_inr")).toEqual({ advance_inr: 300 });
    expect(parseCorrection("nahi, teen sau", f, { now }, "advance_inr")).toEqual({ advance_inr: 300 });
  });
  it("a bare number is detected for the 'एडवांस या रेट?' question", () => {
    expect(bareNumber("teen sau")).toBe(300);
    expect(bareNumber("teen sau advance")).toBeNull();
  });
});

describe("cues", () => {
  it("kharchi, overtime and aadha din", () => {
    const f = extract("aaj aadha din kaam, 2 ghante overtime, 500 kharchi mila, rate 700", { now });
    expect(f).toMatchObject({ day_fraction: 0.5, overtime_hours: 2, kharchi_inr: 500, agreed_rate_inr: 700 });
  });
  it("Devanagari cues", () => {
    const f = extract("आज ठेकेदार राठौर जी, 8 घंटे, रेट 600, खर्ची 200", { now, knownNames: known });
    expect(f).toMatchObject({ employer_name: "Rathore ji", hours: 8, agreed_rate_inr: 600, kharchi_inr: 200 });
  });
  it("thekedar and mukadam", () => {
    const f = extract("thekedar Sharma ji, Pappu ke through kaam mila, 8 ghante", { now, knownNames: known });
    expect(f.employer_name).toBe("Sharma ji");
    expect(f.mukadam).toBe("Pappu");
  });
});

describe("dates", () => {
  it("kal by verb tense", () => {
    expect(extract("kal kaam kiya 8 ghante", { now }).date).toBe("2026-12-12");
    expect(extract("kal aaunga", { now }).date).toBe("2026-12-14");
  });
  it("pichhle somvar and explicit dates (numbers are not money)", () => {
    expect(extract("pichhle somvar 8 ghante", { now }).date).toBe("2026-12-07");
    const f = extract("9 tareekh ko 700 tay", { now });
    expect(f.date).toBe("2026-12-09");
    expect(f.agreed_rate_inr).toBe(700);
    expect(extract("13 November ko kaam kiya", { now }).date).toBe("2026-11-13");
    expect(extract("२० दिसंबर", { now }).date).toBe("2025-12-20");
  });
  it("future date triggers a confirmation", () => {
    const f = extract("kal aaunga 700 tay", { now });
    expect(sanityCheck(f, 700, now)?.field).toBe("date");
  });
});

describe("fuzzy names", () => {
  it("Jaro-Winkler >= 0.88", () => {
    expect(jaroWinkler("ratod", "rator")).toBeGreaterThanOrEqual(0.88);
    expect(matchKnownName("Rathod", known)).toBe("Rathore ji");
    expect(matchKnownName("Ram", known)).toBeNull();
    expect(matchKnownName("Gupta", known)).toBeNull();
  });
});

describe("sanity", () => {
  const base: Fields = { date: "2026-12-13", employer_name: null, site: null, hours: 8, agreed_rate_inr: 550, advance_inr: null, paid_inr: null, coworkers: [] };
  it("amount over 3x the usual rate", () => {
    expect(sanityCheck({ ...base, advance_inr: 2500 }, 550, now)).toEqual({ field: "advance_inr", heard: 2500, suggestion: 250 });
  });
  it("nothing understood is empty", () => {
    expect(isEmptyExtraction(extract("hmm accha", { now }))).toBe(true);
    expect(isEmptyExtraction(extract("8 ghante", { now }))).toBe(false);
  });
});

describe("intents", () => {
  it.each([
    ["hisaab sunao", "HISAAB"],
    ["मेरा हिसाब सुनाओ", "HISAAB"],
    ["hisaab milao", "RECONCILE"],
    ["हिसाब मिलाओ", "RECONCILE"],
    ["kitna baaki", "QUERY_BALANCE"],
    ["कितना बाकी है", "QUERY_BALANCE"],
    ["is mahine kitne din", "QUERY_DAYS"],
    ["saboot banao", "GET_RECORD"],
    ["record banao", "GET_RECORD"],
    ["pichhla hatao", "UNDO_LAST"],
    ["madad", "HELP"],
    ["shikayat karni hai", "COMPLAINT"],
    ["मालिक की शिकायत करनी है", "COMPLAINT"],
    ["aaj 9 ghante kaam kiya", "LOG_WORK"],
  ])("%s -> %s", (t, i) => expect(detectIntent(t).intent).toBe(i));

  it("picks up names", () => {
    expect(detectIntent("Rathore ji pe kitna baaki").name).toBe("Rathore ji");
    expect(detectIntent("Ramesh se confirm karwao")).toEqual({ intent: "CONFIRM_SAATHI", name: "Ramesh" });
    expect(detectIntent("Sunita ka khata kholo")).toMatchObject({ intent: "SWITCH_PROFILE", name: "Sunita" });
  });
});

describe("prerender list", () => {
  it("has fixed lines and the demo read-back, all digit-free", async () => {
    const { prerenderLines } = await import("../lib/prerender-lines");
    const lines = await prerenderLines(now, 2);
    const texts = lines.map((l) => l.text);
    expect(texts).toContain("दर्ज हो गया।");
    expect(texts).toContain("साढ़े पाँच सौ तय");
    expect(texts).toContain("आज, तेरह दिसंबर");
    expect(texts.some((t) => /[\d₹]/.test(t))).toBe(false);
  });
});
