// Wage-claim summary: what each employer still owes, with the evidence behind it, for the worker to take to a union,
// a Common Service Centre or the Labour Department. KaamBahi never files or sends anything itself.
import { bandOf } from "./bands";
import { balances, workEntries, type Entry } from "./ledger";

export interface Claim {
  employer: string;
  site: string | null;
  from: string;
  to: string;
  days: number;
  rates: number[];
  earned: number;
  received: number; // kharchi + advance + paid
  owed: number;
  sameDay: number; // days signed by the server the same day
  saathi: number; // days a co-worker confirmed
  voices: number; // days with the worker's own voice note
  deadline: string; // Code on Wages s.45(6): within 3 years of the oldest day in the claim
}

/** One claim per employer who still owes money, largest first. */
export function claims(entries: Entry[]): Claim[] {
  const work = workEntries(entries);
  return balances(entries)
    .filter((b) => b.baaki > 0)
    .map((b) => {
      const mine = work.filter((e) => (e.employer_name ?? "?") === b.employer).sort((x, y) => x.date.localeCompare(y.date));
      const from = mine[0]?.date ?? "";
      return {
        employer: b.employer,
        site: [...mine].reverse().find((e) => e.site)?.site ?? null,
        from,
        to: mine[mine.length - 1]?.date ?? "",
        days: b.days,
        rates: [...new Set(mine.map((e) => e.agreed_rate_inr).filter((r): r is number => r !== null))],
        earned: b.earned,
        received: b.kharchi + b.advance + b.paid,
        owed: b.baaki,
        sameDay: mine.filter((e) => bandOf(e.date, e.receipt?.server_time) === "same_day").length,
        saathi: mine.filter((e) => (e.corroborations ?? []).some((c) => c.answer === "yes")).length,
        voices: mine.filter((e) => e.audio_sha256).length,
        deadline: from ? `${Number(from.slice(0, 4)) + 3}${from.slice(4)}` : "",
      };
    });
}
