// Accounts on this phone. Every account is a profile (p1 is the first worker; others come from sign-up or the household list)
// with its own entries, PIN and Work Record. A session lasts until the tab closes or the user logs out.
import { loadWorker, type Worker } from "./ledger";
import { activeProfileId, addProfile, loadProfiles, MAIN_PROFILE, people, setActiveProfile, type Profile } from "./profiles";

export const SESSION_KEY = "kaambahi.session.v1";
const FAIL_KEY = "kaambahi.authfail.v1";
export const PIN_LENGTH = 4;
const MAX_TRIES = 5;
const LOCK_MS = 30_000;

export const PROTECTED_PATHS = ["/", "/ledger", "/record", "/shikayat"];

export function getSession(): string | null {
  try {
    return window.sessionStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}
export function startSession(id: string): void {
  try {
    window.sessionStorage.setItem(SESSION_KEY, id);
  } catch {
    /* private mode: the gate simply asks again on reload */
  }
  setActiveProfile(id);
  localStorage.removeItem(FAIL_KEY);
}
export function endSession(): void {
  try {
    window.sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* ignore */
  }
}
/** Everyone who can log in on this phone, first account first. Empty before the first sign-up. */
export function accounts(): { worker: Worker | null; list: Profile[] } {
  const worker = loadWorker();
  return { worker, list: worker ? people(worker, loadProfiles()) : [] };
}
export function lockedForMs(now = Date.now()): number {
  try {
    const f = JSON.parse(localStorage.getItem(FAIL_KEY) ?? "null") as { count: number; until: number } | null;
    return f && f.until > now ? f.until - now : 0;
  } catch {
    return 0;
  }
}
export type LoginResult = { ok: true } | { ok: false; reason: "wrong" | "locked"; left?: number; waitMs?: number };
/** Check a PIN. Five wrong tries in a row lock logins for 30 seconds, so a borrowed phone cannot be guessed at. */
export function login(id: string, pin: string, now = Date.now()): LoginResult {
  const wait = lockedForMs(now);
  if (wait > 0) return { ok: false, reason: "locked", waitMs: wait };
  const acct = accounts().list.find((p) => p.id === id);
  if (acct && acct.pin === pin) {
    startSession(id);
    return { ok: true };
  }
  let count = 1;
  try {
    const f = JSON.parse(localStorage.getItem(FAIL_KEY) ?? "null") as { count: number; until: number } | null;
    count = (f?.count ?? 0) + 1;
  } catch {
    /* start counting again */
  }
  if (count >= MAX_TRIES) {
    localStorage.setItem(FAIL_KEY, JSON.stringify({ count: 0, until: now + LOCK_MS }));
    return { ok: false, reason: "locked", waitMs: LOCK_MS };
  }
  localStorage.setItem(FAIL_KEY, JSON.stringify({ count, until: 0 }));
  return { ok: false, reason: "wrong", left: MAX_TRIES - count };
}
export type SignUpResult = { ok: true; profile: Profile } | { ok: false; reason: "name" | "pin" | "taken" };
/** Add an account next to the existing ones and log it in. Names must be unique on this phone. */
export function signUp(name: string, trade: string, pin: string): SignUpResult {
  const n = name.trim();
  if (n.length < 2) return { ok: false, reason: "name" };
  if (!new RegExp(`^\\d{${PIN_LENGTH}}$`).test(pin)) return { ok: false, reason: "pin" };
  const { list } = accounts();
  if (list.some((p) => p.name.trim().toLowerCase() === n.toLowerCase())) return { ok: false, reason: "taken" };
  const profile = addProfile(n, trade.trim() || "—", pin);
  startSession(profile.id);
  return { ok: true, profile };
}
export const initials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => Array.from(w)[0]?.toUpperCase() ?? "").join("");
export { activeProfileId, MAIN_PROFILE };
