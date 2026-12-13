// Optional server store: append-only JSONL files in DATA_DIR, loaded into memory on first use.
// No database. Without a writable DATA_DIR every server-only feature reports storage:"browser" and hides itself.
import { appendFileSync, accessSync, constants, mkdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { env } from "../env";

export type StoreName = "notary" | "records" | "saathi";

let writable: boolean | null = null;
const cache = new Map<StoreName, unknown[]>();

export function dataDir(): string | undefined {
  return env("DATA_DIR");
}

export function storageAvailable(): boolean {
  if (writable !== null) return writable;
  const dir = dataDir();
  try {
    if (!dir) throw new Error("no DATA_DIR");
    mkdirSync(dir, { recursive: true });
    accessSync(dir, constants.W_OK);
    writable = true;
  } catch {
    writable = false;
  }
  return writable;
}

export function readAll<T>(name: StoreName): T[] {
  const hit = cache.get(name);
  if (hit) return hit as T[];
  const rows: T[] = [];
  const dir = dataDir();
  if (dir && storageAvailable()) {
    const file = join(dir, `${name}.jsonl`);
    if (existsSync(file)) {
      for (const line of readFileSync(file, "utf8").split("\n")) {
        if (!line.trim()) continue;
        try {
          rows.push(JSON.parse(line) as T);
        } catch {
          /* skip a torn last line */
        }
      }
    }
  }
  cache.set(name, rows);
  return rows;
}

/** Append one row. Returns false (and keeps nothing) when storage is unavailable. */
export function append<T>(name: StoreName, row: T): boolean {
  if (!storageAvailable()) return false;
  const rows = readAll<T>(name);
  try {
    appendFileSync(join(dataDir()!, `${name}.jsonl`), JSON.stringify(row) + "\n");
  } catch {
    return false;
  }
  rows.push(row);
  return true;
}

/** Test helper: forget cached state so a new DATA_DIR is picked up. */
export function resetStoreForTests(): void {
  writable = null;
  cache.clear();
}
