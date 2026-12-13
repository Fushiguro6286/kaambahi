// The worker's own voice notes, kept on the phone in IndexedDB (keyed by entry id). Never uploaded.
const DB = "kaambahi";
const STORE = "audio";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  try {
    const db = await open();
    return await new Promise<T | null>((resolve) => {
      const req = fn(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export const putAudio = (id: string, blob: Blob) => tx("readwrite", (s) => s.put(blob, id));
export const getAudio = (id: string) => tx<Blob>("readonly", (s) => s.get(id) as IDBRequest<Blob>);
export const clearAudio = () => tx("readwrite", (s) => s.clear());

/** Play a stored voice note, or a bundled demo clip. Returns false if there is nothing to play. */
export async function playVoice(id: string, fallbackUrl?: string): Promise<boolean> {
  const blob = await getAudio(id);
  const src = blob ? URL.createObjectURL(blob) : fallbackUrl;
  if (!src) return false;
  try {
    await new Audio(src).play();
    return true;
  } catch {
    return false;
  }
}
