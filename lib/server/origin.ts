// Absolute origin for QR links: PUBLIC_BASE_URL, else the proxy headers, else Host. Never hard-coded.
import { env } from "../env";

export function baseUrl(req: Request): string {
  const fixed = env("PUBLIC_BASE_URL");
  if (fixed) return fixed.replace(/\/+$/, "");
  const h = req.headers;
  const host = h.get("x-forwarded-host")?.split(",")[0].trim() || h.get("host") || new URL(req.url).host;
  const proto = h.get("x-forwarded-proto")?.split(",")[0].trim() || new URL(req.url).protocol.replace(":", "");
  return `${proto}://${host}`;
}

export function isLocalhost(req: Request): boolean {
  const host = (req.headers.get("host") ?? "").replace(/:\d+$/, "");
  return host === "localhost" || host === "127.0.0.1" || host === "[::1]";
}
