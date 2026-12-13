// Lines that scripts/prerender-tts.mjs renders to MP3 once, so they play first with no network.
import { extract } from "./extract";
import { toSpeech } from "./numbers";
import { hisaabLine, P, readBackClips, type Line } from "./phrases";
import { buildDemo, DEMO_SENTENCE } from "./seed";
import { baakiFor, daysThisMonth, totalBaaki, weeklyHisaab } from "./hisaab";
import { EXTRA_LINES } from "./phrases-extra";
import { compareClaim, extractClaim } from "./reconcile";

export interface PrerenderLine {
  lang: "hi" | "bn";
  text: string; // exactly what speakClips() sends (after toSpeech)
}

const isLine = (v: unknown): v is Line => !!v && typeof v === "object" && "hi" in v && "en" in v;

/** Every fixed line, plus demo read-backs for `days` days from `from` (the read-back says the date). */
export async function prerenderLines(from = new Date(), days = 14): Promise<PrerenderLine[]> {
  const out = new Map<string, PrerenderLine>();
  const add = (text: string, lang: "hi" | "bn" = "hi") => {
    const t = lang === "hi" ? toSpeech(text) : text;
    if (t) out.set(`${lang}|${t}`, { lang, text: t });
  };
  for (const v of Object.values(P)) if (isLine(v)) add(v.hi);
  for (const l of EXTRA_LINES) add(l.text, l.lang);

  for (let d = 0; d < days; d++) {
    const now = new Date(from.getFullYear(), from.getMonth(), from.getDate() + d, 19, 0);
    const { entries } = await buildDemo(now);
    const known = [...new Set(entries.map((e) => e.employer_name).filter(Boolean) as string[]), "Ramesh"];
    const f = extract(DEMO_SENTENCE, { now, knownNames: known });
    for (const c of readBackClips(f, now)) add(c.hi);
    for (const c of readBackClips({ ...f, advance_inr: 300 }, now, ["advance"])) add(c.hi);
    add(hisaabLine(weeklyHisaab(entries, now), "hi"));
    add(P.balance(null, totalBaaki(entries)).hi);
    const r = baakiFor(entries, "Rathore ji");
    if (r) add(P.balance(r.employer, r.baaki).hi);
    add(P.days(daysThisMonth(entries, now)).hi);
    if (r) {
      add(P.reconcileAsk(r.employer).hi);
      for (const l of compareClaim(extractClaim("tere 18 din hue, 6,000 diye", now), entries, r.employer).speech) add(l.hi);
    }
  }
  return [...out.values()];
}
