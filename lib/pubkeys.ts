// Public signing keys trusted by the /v verifier. Written by `node scripts/gen-keys.mjs`; commit this file.
// key_id = first 16 hex chars of sha256("x.y"). A dev key is never listed here: /v shows a dev-key warning instead.
export interface PubKey {
  key_id: string;
  x: string;
  y: string;
  label: string;
}

export const PUBKEYS: PubKey[] = [
  { key_id: "09109e90b227cb3d", x: "FRGbDWW_v2i-DDijbgJ01aBqSg-rOl7Xks_wcxG3Occ", y: "5PhBmmHfONBfM0J2r8Rmmrj3JyYo9L6rkbL1M8zwa6w", label: "KaamBahi Vercel production key 2026-12-13" },
];
