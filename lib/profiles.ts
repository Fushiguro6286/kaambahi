// Household profiles on one phone. p1 is the worker from onboarding; others (e.g. Sunita) have their own days and PIN.
// All entries share one hash chain; every view filters by the open profile.
import type { Entry, Worker } from "./ledger";

export interface Profile {
  id: string;
  name: string;
  trade: string;
  pin: string; // keypad only, never spoken
  created_at: string;
  demo?: boolean;
}

export const MAIN_PROFILE = "p1";
export const PROFILES_KEY = "kaambahi.profiles.v1";
export const ACTIVE_KEY = "kaambahi.active.v1";

function read<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}

export const loadProfiles = (): Profile[] => read<Profile[]>(PROFILES_KEY, []);
export const saveProfiles = (p: Profile[]) => localStorage.setItem(PROFILES_KEY, JSON.stringify(p));

export function activeProfileId(): string {
  const id = read<string>(ACTIVE_KEY, MAIN_PROFILE);
  return id === MAIN_PROFILE || loadProfiles().some((p) => p.id === id) ? id : MAIN_PROFILE;
}
export const setActiveProfile = (id: string) => localStorage.setItem(ACTIVE_KEY, JSON.stringify(id));

export function addProfile(name: string, trade: string, pin: string, demo = false): Profile {
  const all = loadProfiles();
  const p: Profile = { id: `p${all.length + 2}`, name: name.trim(), trade: trade.trim(), pin, created_at: new Date().toISOString(), ...(demo ? { demo } : {}) };
  saveProfiles([...all, p]);
  return p;
}

/** Everyone on this phone, the worker first. */
export function people(worker: Worker, profiles: Profile[]): Profile[] {
  return [{ id: MAIN_PROFILE, name: worker.name, trade: worker.trade, pin: worker.pin, created_at: worker.created_at, demo: worker.demo }, ...profiles];
}

/** The open profile seen as a Worker (name, trade, PIN), keeping the worker's other settings. */
export function asWorker(worker: Worker, profile: Profile | undefined): Worker {
  return profile && profile.id !== MAIN_PROFILE ? { ...worker, name: profile.name, trade: profile.trade, pin: profile.pin } : worker;
}

export const forProfile = (entries: Entry[], id: string) => entries.filter((e) => (e.profile_id ?? MAIN_PROFILE) === id);

const first = (s: string) => s.trim().split(/\s+/)[0]?.toLowerCase() ?? "";

/** Household members named among the co-workers ("Sunita bhi thi"), other than the open profile. */
export function householdIn(coworkers: string[], all: Profile[], openId: string): Profile[] {
  const said = new Set(coworkers.map(first));
  return all.filter((p) => p.id !== openId && said.has(first(p.name)));
}

/** "Sunita ka khata" -> Sunita's profile. */
export function profileNamed(name: string | undefined, all: Profile[]): Profile | undefined {
  return name ? all.find((p) => first(p.name) === first(name)) : undefined;
}
