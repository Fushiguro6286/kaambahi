// State minimum wage lives in config/states/*.json (see lib/wage.ts).

export const RECORD_DAYS_REQUIRED = 90;
export const RECORD_WINDOW_DAYS = 365;
export const HISAAB_WINDOW_DAYS = 7;

export const AUTO_LISTEN_MS = 5000; // after a read-back or question, listen hands-free this long
export const FILLER_AFTER_MS = 700; // say a cached "अच्छा…" if nothing is playing by then

export const MAX_FAILURES_BEFORE_TAP = 2;
export const MAX_HOURS = 16;
export const SANITY_RATE_MULTIPLE = 3;

export const STORAGE_KEYS = {
  worker: "bolbahi.worker.v1",
  entries: "bolbahi.entries.v1",
} as const;

// HUD cost estimate only (approximate public list prices, INR). Not billing.
export const COST_INR = { sttPerSecond: 30 / 3600, ttsPerChar: 0.0095 };
