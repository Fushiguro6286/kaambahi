// Example state minimum wage (unskilled, per day, INR). Edit in config for your state.
export const MIN_WAGE_DAILY = 783;

export const CERT_DAYS_REQUIRED = 90;
export const CERT_WINDOW_DAYS = 365;
export const HISAAB_WINDOW_DAYS = 7;

export const SILENCE_STOP_MS = 2000; // stop recording after this much silence
export const ANSWER_WAIT_MS = 8000; // wait this long for "haan / nahi"
export const FIRST_SPEECH_WAIT_MS = 10000; // give up if nothing is said at all
export const MAX_RECORD_MS = 20000;

export const MAX_FAILURES_BEFORE_TAP = 2;
export const LOW_CONFIDENCE = 0.35;
export const MAX_HOURS = 16;
export const SANITY_RATE_MULTIPLE = 3;

export const STORAGE_KEYS = {
  worker: "bolbahi.worker.v1",
  entries: "bolbahi.entries.v1",
} as const;
