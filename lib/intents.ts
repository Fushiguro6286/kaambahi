// Voice intents: keyword rules in Roman and Devanagari first (lib/numbers maps Devanagari to Roman norms).
import { tokenize, type Token } from "./numbers";

export type Intent =
  | "LOG_WORK" | "CORRECT" | "UNDO_LAST" | "CANCEL" | "QUERY_BALANCE" | "QUERY_DAYS" | "HISAAB"
  | "GET_RECORD" | "RECONCILE" | "CONFIRM_SAATHI" | "SWITCH_PROFILE" | "HELP" | "COMPLAINT";

export interface IntentHit {
  intent: Intent;
  name?: string; // "<naam> pe kitna", "Ramesh se confirm karwao", "Sunita ka khata"
}

const has = (norms: string[], words: string[]) => norms.some((n) => words.includes(n));
const NAME_STOP = new Set(["mera", "meri", "mere", "kitna", "kitne", "is", "us", "sab", "kul", "total", "ji", "ka", "ki", "ke", "pe", "par", "se", "aaj", "hisaab", "khata"]);

/** The name just before a marker word: "Rathore ji pe kitna" -> "Rathore ji". */
function nameBefore(tokens: Token[], marker: string[]): string | undefined {
  const i = tokens.findIndex((t) => marker.includes(t.norm));
  if (i <= 0) return undefined;
  let j = i - 1;
  const ji = tokens[j]?.norm === "ji" ? tokens[j--] : null;
  const t = tokens[j];
  if (!t || NAME_STOP.has(t.norm) || /\d/.test(t.norm) || t.norm !== t.raw.toLowerCase()) return undefined;
  const name = /^[a-z]/.test(t.raw) ? t.raw[0].toUpperCase() + t.raw.slice(1) : t.raw;
  return ji ? `${name} ${ji.raw === "जी" ? "जी" : "ji"}` : name;
}

export function detectIntent(text: string): IntentHit {
  const tokens = tokenize(text);
  const n = tokens.map((t) => t.norm);

  if (has(n, ["milao", "milaao", "milan", "reconcile"]) && has(n, ["hisaab", "hisab", "hisaap"])) {
    const name = nameBefore(tokens, ["se"]);
    return name ? { intent: "RECONCILE", name } : { intent: "RECONCILE" };
  }
  if (has(n, ["shikayat", "shikaayat", "sikayat", "complaint", "complain"])) return { intent: "COMPLAINT" };
  if (has(n, ["hisaab", "hisab", "hisaap", "account"])) return { intent: "HISAAB" };
  if (has(n, ["saboot", "sabut", "record", "certificate", "praman", "proof"])) return { intent: "GET_RECORD" };
  if (has(n, ["confirm", "pushti", "gawahi", "gavahi"]) && has(n, ["karwao", "karao", "karvao", "karwana", "se"]))
    return { intent: "CONFIRM_SAATHI", name: nameBefore(tokens, ["se"]) };
  if (has(n, ["pichhla", "pichla", "pichhli", "aakhri", "last", "undo"]) && has(n, ["hatao", "mitao", "kaato", "hata", "undo", "delete"]))
    return { intent: "UNDO_LAST" };
  if (has(n, ["badlo", "switch"]) || (has(n, ["khata"]) && has(n, ["ka", "ki"]) && nameBefore(tokens, ["ka", "ki"])))
    return { intent: "SWITCH_PROFILE", name: nameBefore(tokens, ["ka", "ki"]) };
  if (has(n, ["kitne"]) && has(n, ["din", "days"])) return { intent: "QUERY_DAYS" };
  if (has(n, ["baaki", "baki", "bacha", "bakaya", "owed", "balance"]) || (has(n, ["kitna"]) && has(n, ["pe", "par"])))
    return { intent: "QUERY_BALANCE", name: nameBefore(tokens, ["pe", "par"]) };
  if (has(n, ["madad", "help", "sahayata"]) || (n.includes("kya") && has(n, ["bolun", "boloon", "bolu"]))) return { intent: "HELP" };
  if (n.length <= 3 && has(n, ["ruko", "cancel", "chhodo", "chodo", "band", "stop"])) return { intent: "CANCEL" };
  return { intent: "LOG_WORK" };
}
