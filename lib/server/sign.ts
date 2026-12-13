// ECDSA P-256 signing with node:crypto. dsaEncoding "ieee-p1363" gives raw r||s, which WebCrypto verifies directly.
// Key order: SIGNING_PRIVATE_KEY (base64 PKCS8 DER) -> dev key generated into DATA_DIR/keys -> none.
import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, sign, type KeyObject } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { b64urlEncode, canonical } from "../canonical";
import { env } from "../env";
import { dataDir, storageAvailable } from "./store";
import { PUBKEYS } from "../pubkeys";

export type SigningMode = "prod" | "dev" | "none";
export interface PublicJwk {
  kty: "EC";
  crv: "P-256";
  x: string;
  y: string;
}

interface Loaded {
  mode: SigningMode;
  key: KeyObject | null;
  pub: PublicJwk | null;
  key_id: string;
}

let loaded: Loaded | null = null;

/** key_id = first 16 hex chars of sha256("x.y"); the same formula is used in scripts/gen-keys.mjs and the verifier. */
export function keyIdOf(pub: { x: string; y: string }): string {
  return createHash("sha256").update(`${pub.x}.${pub.y}`).digest("hex").slice(0, 16);
}

function fromPrivate(key: KeyObject, mode: SigningMode): Loaded {
  const jwk = createPublicKey(key).export({ format: "jwk" }) as { x: string; y: string };
  const pub: PublicJwk = { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y };
  return { mode, key, pub, key_id: keyIdOf(pub) };
}

function load(): Loaded {
  if (loaded) return loaded;
  const b64 = env("SIGNING_PRIVATE_KEY");
  if (b64) {
    try {
      return (loaded = fromPrivate(createPrivateKey({ key: Buffer.from(b64, "base64"), format: "der", type: "pkcs8" }), "prod"));
    } catch (e) {
      console.warn("[sign] SIGNING_PRIVATE_KEY is not a base64 PKCS8 P-256 key:", (e as Error).message);
    }
  }
  if (storageAvailable()) {
    try {
      const dir = join(dataDir()!, "keys");
      const file = join(dir, "dev-signing.pk8");
      if (!existsSync(file)) {
        mkdirSync(dir, { recursive: true });
        const { privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
        writeFileSync(file, privateKey.export({ format: "der", type: "pkcs8" }), { mode: 0o600 });
      }
      return (loaded = fromPrivate(createPrivateKey({ key: readFileSync(file), format: "der", type: "pkcs8" }), "dev"));
    } catch (e) {
      console.warn("[sign] could not create a dev key:", (e as Error).message);
    }
  }
  return (loaded = { mode: "none", key: null, pub: null, key_id: "" });
}

export const signingMode = (): SigningMode => load().mode;
export const currentKeyId = (): string => load().key_id;
export const currentPublicKey = (): PublicJwk | null => load().pub;

/** Keys this server stands behind: its current key and every committed key in lib/pubkeys.ts. */
export function trustsKey(key_id: string): boolean {
  return !!key_id && (key_id === load().key_id || PUBKEYS.some((k) => k.key_id === key_id));
}

/** Public key of a dev key (embedded in QR payloads so /v can check them, with a dev-key warning). */
export const devPublicKey = (): PublicJwk | null => (load().mode === "dev" ? load().pub : null);

/** Sign canonical(payload). Returns null when no key is available. */
export function signPayload(payload: unknown): { key_id: string; sig: string } | null {
  const k = load();
  if (!k.key) return null;
  const sig = sign("sha256", Buffer.from(canonical(payload), "utf8"), { key: k.key, dsaEncoding: "ieee-p1363" });
  return { key_id: k.key_id, sig: b64urlEncode(new Uint8Array(sig)) };
}

export function resetSignerForTests(): void {
  loaded = null;
}
