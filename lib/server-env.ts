import "server-only";

export const isProduction = process.env.NODE_ENV === "production";

/**
 * Hard cap for one conversation, in seconds. Applied to Simli (maxSessionLength) and to
 * Gemini (the ephemeral token's expireTime). Gemini Live connections last about 10 minutes
 * anyway (it sends goAway first), so 600 is also the longest a single connection runs.
 */
export const SESSION_MAX_SECONDS = 120;
/** Simli ends the session after this many seconds without audio. */
export const SIMLI_MAX_IDLE_SECONDS = 90;
/** Timeout for every request this server makes to Simli or Google. */
export const UPSTREAM_TIMEOUT_MS = 10_000;

/** Thrown when the server is missing configuration. Its message names the variable, so only show it in development. */
export class ConfigError extends Error {}

/** Reads a required environment variable, or throws a ConfigError that says how to fix it. */
export function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new ConfigError(
      `${name} is not set on the server. Copy .env.example to .env.local, set ${name}, and restart the dev server.`,
    );
  }
  if (/^["'].*["']$/.test(value)) {
    throw new ConfigError(`${name} looks wrapped in extra quotes. Remove them in .env.local.`);
  }
  return value;
}

/** Default face: Simli's default Trinity-2 face (a woman: keep a female voice in app/avatar.ts). */
export const DEFAULT_SIMLI_FACE_ID = "14c60d62-6ebf-424d-b626-1f4f91c33b04";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function simliFaceId(): string {
  const faceId = process.env.SIMLI_FACE_ID?.trim() || DEFAULT_SIMLI_FACE_ID;
  if (!UUID.test(faceId)) {
    throw new ConfigError(
      `SIMLI_FACE_ID "${faceId}" is not a face ID (expected a UUID). Copy one from https://app.simli.com or https://docs.simli.com/api-reference/preset-faces.`,
    );
  }
  return faceId;
}

/** JSON response that must never be cached. */
export function noStoreJson(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/**
 * Error response for the browser. In production only the short public message
 * is sent (details stay in the server log); in development the detail is
 * appended so setup problems are easy to fix.
 */
export function errorResponse(status: number, publicMessage: string, devDetail?: string): Response {
  const error = !isProduction && devDetail ? `${publicMessage} ${devDetail}` : publicMessage;
  return noStoreJson({ error }, status);
}

/** Maps a thrown error to a response; ConfigError details are shown in development only. */
export function configErrorResponse(err: unknown): Response {
  if (err instanceof ConfigError) {
    console.error(err.message);
    return errorResponse(500, "The server is not configured.", err.message);
  }
  throw err;
}

const VISITOR_WINDOW_MS = 60 * 60 * 1000; // 1 hour
const MAX_SESSIONS_PER_VISITOR = 3;
const MAX_SESSIONS_PER_DAY = 40;

type RateBucket = {
  dayKey: string;
  dailyCount: number;
  visitors: Map<string, number[]>;
};

const globalRateState = globalThis as typeof globalThis & {
  __simliRateBuckets?: Record<"simli" | "gemini", RateBucket>;
};

function getBucket(name: "simli" | "gemini"): RateBucket {
  if (!globalRateState.__simliRateBuckets) {
    const dayKey = new Date().toISOString().slice(0, 10);
    globalRateState.__simliRateBuckets = {
      simli: { dayKey, dailyCount: 0, visitors: new Map() },
      gemini: { dayKey, dailyCount: 0, visitors: new Map() },
    };
  }
  const bucket = globalRateState.__simliRateBuckets[name];
  const today = new Date().toISOString().slice(0, 10);
  if (bucket.dayKey !== today) {
    bucket.dayKey = today;
    bucket.dailyCount = 0;
    bucket.visitors.clear();
  }
  return bucket;
}

function getVisitorIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip")?.trim() || "local";
}

/**
 * Server-side protection for public visitors: enforces a per-visitor hourly limit
 * and a daily total limit across all visitors.
 */
export function enforcePublicSessionLimits(req: Request, name: "simli" | "gemini"): Response | null {
  const bucket = getBucket(name);
  if (bucket.dailyCount >= MAX_SESSIONS_PER_DAY) {
    return noStoreJson(
      { error: "Daily demo limit reached. Please try again tomorrow." },
      429,
    );
  }

  const now = Date.now();
  const ip = getVisitorIp(req);
  const recent = (bucket.visitors.get(ip) ?? []).filter((ts) => now - ts < VISITOR_WINDOW_MS);
  if (recent.length >= MAX_SESSIONS_PER_VISITOR) {
    bucket.visitors.set(ip, recent);
    return noStoreJson(
      { error: "Too many sessions from your connection. Please wait an hour and try again." },
      429,
    );
  }

  recent.push(now);
  bucket.visitors.set(ip, recent);
  bucket.dailyCount += 1;
  return null;
}
