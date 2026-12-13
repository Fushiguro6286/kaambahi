import { describe, expect, it } from "vitest";
import { claims } from "../lib/complaint";
import { forProfile } from "../lib/profiles";
import { buildDemo } from "../lib/seed";

describe("wage-claim summary", async () => {
  const now = new Date(2026, 11, 13, 20, 0);
  const { entries: chain } = await buildDemo(now, { 47: "a".repeat(64), 93: "b".repeat(64) });
  const entries = forProfile(chain, "p1");

  it("lists only employers who still owe, with the seed's exact figures", () => {
    const c = claims(entries);
    expect(c.map((x) => x.employer)).toEqual(["Rathore ji"]);
    expect(c[0]).toMatchObject({ days: 23, rates: [550], owed: 8850, site: "Sector 62" });
    expect(c[0].earned - c[0].received).toBe(8850);
    expect(c[0].saathi).toBe(0); // confirmations arrive when the server signs the seed
  });

  it("counts confirmed days and voice notes for that employer", () => {
    const yes = entries.map((e, i) => (i % 2 ? e : { ...e, corroborations: [{ by: "Ramesh", answer: "yes" }] })) as typeof entries;
    const c = claims(yes)[0];
    const rathore = yes.filter((e) => e.employer_name === "Rathore ji" && (e.kind ?? "work") === "work");
    expect(c.saathi).toBe(rathore.filter((e) => e.corroborations?.length).length);
    expect(c.voices).toBe(rathore.filter((e) => e.audio_sha256).length);
  });

  it("gives a filing date 3 years after the oldest day in the claim", () => {
    const c = claims(entries)[0];
    expect(c.deadline.slice(0, 4)).toBe(String(Number(c.from.slice(0, 4)) + 3));
    expect(c.deadline.slice(4)).toBe(c.from.slice(4));
  });

  it("is empty when nothing is owed", () => {
    expect(claims([])).toEqual([]);
  });
});
