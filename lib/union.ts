// Records a union signer has re-signed, kept on the worker's phone so /record shows the signed version.
import type { RecordPayload } from "./signed";

export interface StoredRecord {
  payload: RecordPayload;
  sig: string;
  url: string;
}

const KEY = "kaambahi.records.v1";

export function loadApproved(): StoredRecord[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]") as StoredRecord[];
  } catch {
    return [];
  }
}

export function saveApproved(r: StoredRecord): void {
  localStorage.setItem(KEY, JSON.stringify([r, ...loadApproved().filter((x) => x.payload.id !== r.payload.id)].slice(0, 20)));
}
