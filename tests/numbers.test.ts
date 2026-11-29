import { describe, expect, it } from "vitest";
import { findNumbers, formatINR, parseHindiNumber, tokenize } from "../lib/numbers";

describe("parseHindiNumber", () => {
  const cases: [string, number][] = [
    ["saat sau", 700],
    ["saade saat sau", 750],
    ["dhai sau", 250],
    ["dedh sau", 150],
    ["sava sau", 125],
    ["paune do sau", 175],
    ["saade teen hazaar", 3500],
    ["teen sau pachaas", 350],
    ["do hazaar paanch sau", 2500],
    ["सात सौ", 700],
    ["साढ़े सात सौ", 750],
    ["७००", 700],
    ["3,500 mila", 3500],
    ["₹700 tay", 700],
    ["saade aath ghante", 8.5],
    ["nau ghante", 9],
    ["hazaar rupaye", 1000],
    ["1.5 hazaar", 1500],
  ];
  it.each(cases)("%s -> %d", (text, expected) => {
    expect(parseHindiNumber(text)).toBe(expected);
  });

  it("does not treat 'saath' (with) or the verb 'do' as numbers", () => {
    expect(parseHindiNumber("Ramesh saath tha")).toBeNull();
    expect(parseHindiNumber("paise de do")).toBeNull();
    expect(parseHindiNumber("do ghante")).toBe(2);
  });

  it("keeps separate amounts separate", () => {
    const spans = findNumbers(tokenize("700 tay hua, 200 advance mila"));
    expect(spans.map((s) => s.value)).toEqual([700, 200]);
  });
});

describe("formatINR", () => {
  it("uses Indian grouping", () => {
    expect(formatINR(3500)).toBe("3,500");
    expect(formatINR(125000)).toBe("1,25,000");
  });
});
