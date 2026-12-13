// State minimum wage from config/states/*.json. Never show an amount without its source and date.
import DL from "../config/states/DL.json";

export interface StateWage {
  state: string;
  skill: string;
  rupees_per_day: number;
  effective_from: string;
  source_url: string;
  verified_on: string;
  signers: string[];
  notes: string;
}

export const STATE_WAGE: StateWage = DL;

export const isBelowMinimum = (rate: number | null, w: StateWage = STATE_WAGE) => rate !== null && rate < w.rupees_per_day;

/** The warning line. With no verified_on date it never states an amount. */
export function wageWarning(employer: string, w: StateWage = STATE_WAGE): { hi: string; en: string; source: string | null } {
  if (!w.verified_on) {
    return {
      hi: `${employer}: यह रेट कम हो सकता है — यूनियन से जाँच करवाएँ।`,
      en: `${employer}: Yeh rate kam ho sakta hai — union se jaanch karwayein.`,
      source: null,
    };
  }
  return {
    hi: `${employer} का रेट ${w.state} की न्यूनतम मज़दूरी ₹${w.rupees_per_day} से कम है।`,
    en: `${employer}'s rate is below the ${w.state} minimum wage of ₹${w.rupees_per_day} (${w.skill}).`,
    source: `${w.source_url} · लागू ${w.effective_from} · जाँचा ${w.verified_on}`,
  };
}
