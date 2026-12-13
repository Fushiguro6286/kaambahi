// Public signing keys trusted by the /v verifier. Written by `node scripts/gen-keys.mjs`; commit this file.
// key_id = first 16 hex chars of sha256("x.y"). A dev key is never listed here: /v shows a dev-key warning instead.
export interface PubKey {
  key_id: string;
  x: string;
  y: string;
  label: string;
}

export const PUBKEYS: PubKey[] = [];
