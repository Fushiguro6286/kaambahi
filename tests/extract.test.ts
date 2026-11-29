import { describe, expect, it } from "vitest";
import {
  classifyAnswer,
  detectIntent,
  detectLang,
  extract,
  matchKnownName,
  parseCorrection,
  sanityCheck,
  type Fields,
} from "../lib/extract";

const now = new Date(2026, 10, 29, 19, 0); // 29 Nov 2026
const known = ["Rathore ji", "Sharma ji", "Ramesh", "Pappu"];

describe("extract", () => {
  it("parses the sample Hinglish sentence", () => {
    const f = extract("Aaj Rathore ji ki site pe 9 ghante kaam kiya, 700 tay hua, 200 advance mila, Ramesh bhi tha.", { now });
    expect(f).toEqual({
      date: "2026-11-29",
      employer_name: "Rathore ji",
      site: null,
      hours: 9,
      agreed_rate_inr: 700,
      advance_inr: 200,
      paid_inr: null,
      coworkers: ["Ramesh"],
    });
  });

  it("parses Devanagari output from Chrome hi-IN and normalises names", () => {
    const f = extract("आज राठौर जी की साइट पे 9 घंटे काम किया 700 तय हुआ 200 एडवांस मिला रमेश भी था", {
      now,
      knownNames: known,
      siteFor: (e) => (e === "Rathore ji" ? "Sector 62" : null),
    });
    expect(f.employer_name).toBe("Rathore ji");
    expect(f.site).toBe("Sector 62");
    expect(f.hours).toBe(9);
    expect(f.agreed_rate_inr).toBe(700);
    expect(f.advance_inr).toBe(200);
    expect(f.coworkers).toEqual(["Ramesh"]);
  });

  it("keeps unknown Devanagari names as spoken", () => {
    const f = extract("आज राठौर जी की साइट पे 8 घंटे", { now });
    expect(f.employer_name).toBe("राठौर जी");
  });

  it("handles kal / parso dates", () => {
    expect(extract("kal 8 ghante kaam kiya", { now }).date).toBe("2026-11-28");
    expect(extract("parso Sharma ji ke yahan kaam kiya", { now }).date).toBe("2026-11-27");
    expect(extract("8 ghante kaam kiya", { now }).date).toBe("2026-11-29");
  });

  it("reads word numbers, dihadi and ke yahan", () => {
    const f = extract("Sharma ji ke yahan saade aath ghante, dihadi aath sau", { now });
    expect(f.employer_name).toBe("Sharma ji");
    expect(f.hours).toBe(8.5);
    expect(f.agreed_rate_inr).toBe(800);
  });

  it("fuzzy matches Rathod -> Rathore ji", () => {
    expect(extract("Rathod ji ki site pe kaam kiya", { now, knownNames: known }).employer_name).toBe("Rathore ji");
    expect(matchKnownName("Rathod", known)).toBe("Rathore ji");
    expect(matchKnownName("Gupta", known)).toBeNull();
  });

  it("finds several co-workers", () => {
    expect(extract("aaj Ramesh aur Pappu bhi the", { now }).coworkers).toEqual(["Ramesh", "Pappu"]);
    expect(extract("Pappu saath tha, 9 ghante", { now }).coworkers).toEqual(["Pappu"]);
  });

  it("separates advance from payment", () => {
    const f = extract("rate 800 tha, pehle 300 mile, aaj payment 500 mila", { now });
    expect(f.agreed_rate_inr).toBe(800);
    expect(f.advance_inr).toBe(300);
    expect(f.paid_inr).toBe(500);
  });

  it("leaves missing fields null and picks up a sector site", () => {
    const f = extract("Sector 62 wali site pe kaam kiya", { now });
    expect(f.site).toBe("Sector 62");
    expect(f.hours).toBeNull();
    expect(f.agreed_rate_inr).toBeNull();
  });

  it("guesses a bare rupee amount as the rate", () => {
    expect(extract("aaj 750 rupaye ka kaam", { now }).agreed_rate_inr).toBe(750);
  });
});

describe("answers and intents", () => {
  it("classifies yes / no / cancel", () => {
    expect(classifyAnswer("haan sahi hai")).toBe("yes");
    expect(classifyAnswer("हाँ")).toBe("yes");
    expect(classifyAnswer("theek hai")).toBe("yes");
    expect(classifyAnswer("nahi galat hai")).toBe("no");
    expect(classifyAnswer("sahi nahi hai")).toBe("no");
    expect(classifyAnswer("ruko chhodo")).toBe("cancel");
    expect(classifyAnswer("pata nahi kya")).toBe("no");
    expect(classifyAnswer("hmm")).toBeNull();
  });

  it("detects hisaab and proof intents", () => {
    expect(detectIntent("hisaab sunao")).toBe("hisaab");
    expect(detectIntent("मेरा हिसाब सुनाओ")).toBe("hisaab");
    expect(detectIntent("saboot dikhao")).toBe("proof");
    expect(detectIntent("aaj 9 ghante kaam kiya")).toBe("entry");
  });

  it("detects the reply language", () => {
    expect(detectLang("I worked 9 hours today")).toBe("en");
    expect(detectLang("aaj 9 ghante kaam kiya")).toBe("hi");
    expect(detectLang("आज काम किया")).toBe("hi");
  });
});

describe("parseCorrection", () => {
  const draft: Fields = {
    date: "2026-11-29",
    employer_name: "Rathore ji",
    site: null,
    hours: 9,
    agreed_rate_inr: 700,
    advance_inr: 200,
    paid_inr: null,
    coworkers: ["Ramesh"],
  };

  it("'700 nahi 750' changes only the rate", () => {
    expect(parseCorrection("700 nahi 750", draft)).toEqual({ agreed_rate_inr: 750 });
  });
  it("'nahi, 750' changes only the rate", () => {
    expect(parseCorrection("nahi, 750", draft)).toEqual({ agreed_rate_inr: 750 });
  });
  it("'ghante 8' changes only hours", () => {
    expect(parseCorrection("ghante 8", draft)).toEqual({ hours: 8 });
    expect(parseCorrection("8 घंटे", draft)).toEqual({ hours: 8 });
  });
  it("'advance 300 tha' changes advance", () => {
    expect(parseCorrection("advance 300 tha", draft)).toEqual({ advance_inr: 300 });
  });
  it("returns null when nothing usable was said", () => {
    expect(parseCorrection("nahi", draft)).toBeNull();
  });
});

describe("sanityCheck", () => {
  const base: Fields = { date: "2026-11-29", employer_name: null, site: null, hours: 9, agreed_rate_inr: 700, advance_inr: null, paid_inr: null, coworkers: [] };
  it("flags 7000 when the usual rate is 700", () => {
    expect(sanityCheck({ ...base, agreed_rate_inr: 7000 }, 700)).toEqual({ field: "agreed_rate_inr", heard: 7000, suggestion: 700 });
  });
  it("flags more than 16 hours", () => {
    expect(sanityCheck({ ...base, hours: 90 }, 700)).toEqual({ field: "hours", heard: 90, suggestion: 9 });
  });
  it("passes normal entries", () => {
    expect(sanityCheck(base, 700)).toBeNull();
  });
});
