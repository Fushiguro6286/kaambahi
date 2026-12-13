// In-memory per-IP limiter for the paid routes (/api/tts, /api/stt, /api/extract).
// shortcut: per-instance memory, so limits reset on restart and are per Vercel instance; fine for a demo, use a shared store at scale.
const hits = new Map<string, number[]>();

export const LIMIT_PER_MIN = 30;

export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  return (fwd?.split(",")[0] ?? req.headers.get("x-real-ip") ?? "local").trim();
}

/** True if this call is allowed; records it. */
export function allow(key: string, now = Date.now(), limit = LIMIT_PER_MIN): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) hits.delete(hits.keys().next().value!); // bound memory
  return true;
}
