#!/usr/bin/env node
// Make a P-256 signing key for receipts and Work Records.
//   node scripts/gen-keys.mjs            -> prints SIGNING_PRIVATE_KEY=... and adds the public key to lib/pubkeys.ts
// Put the private key in .env (Docker) and in Vercel's env settings. Never commit it. Commit lib/pubkeys.ts.
import { createHash, generateKeyPairSync } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const file = join(dirname(fileURLToPath(import.meta.url)), "..", "lib", "pubkeys.ts");
const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
const pk8 = privateKey.export({ format: "der", type: "pkcs8" }).toString("base64");
const { x, y } = publicKey.export({ format: "jwk" });
const key_id = createHash("sha256").update(`${x}.${y}`).digest("hex").slice(0, 16);
const label = process.argv[2] || `KaamBahi signing key ${new Date().toISOString().slice(0, 10)}`;

const src = readFileSync(file, "utf8");
const entry = `  { key_id: "${key_id}", x: "${x}", y: "${y}", label: ${JSON.stringify(label)} },\n`;
const out = src.replace(/export const PUBKEYS: PubKey\[\] = \[([\s\S]*?)\];/, (_, body) => `export const PUBKEYS: PubKey[] = [\n${body.trim() ? body.replace(/\n?$/, "\n") : ""}${entry}];`);
writeFileSync(file, out);

console.log(`Added public key ${key_id} to lib/pubkeys.ts (commit it).\n`);
console.log("Private key (keep secret; put in .env and in Vercel env settings):\n");
console.log(`SIGNING_PRIVATE_KEY=${pk8}`);
