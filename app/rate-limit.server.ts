const MINUTE = 60 * 1000;

export const LOGIN_WINDOW_MS = 15 * MINUTE;
export const LOGIN_MAX_FAILURES_PER_ACCOUNT = 10;
export const LOGIN_MAX_FAILURES_PER_IP = 50;

export const JOIN_WINDOW_MS = 60 * MINUTE;
export const JOIN_MAX_ACCOUNTS_PER_IP = 10;

// Upper bound on how many keys each limiter remembers.
const DEFAULT_MAX_KEYS = 10_000;

export const TOO_MANY_ATTEMPTS =
  "Too many attempts. Try again in a few minutes.";

type RateLimitResult =
  | { allowed: true }
  | { allowed: false; retryAfterSeconds: number };

/**
 * A fixed-window rate limiter that lives in memory, which is enough because
 * the app runs as a single process. A key's window starts at its first attempt.
 */
export function createRateLimiter({
  limit,
  windowMs,
  maxKeys = DEFAULT_MAX_KEYS,
  now = Date.now,
}: {
  limit: number;
  windowMs: number;
  maxKeys?: number;
  now?: () => number;
}) {
  // Every window is the same length and entries are added when their window
  // starts, so the Map's insertion order is also its expiry order.
  const entries = new Map<string, { count: number; expiresAt: number }>();

  function prune(time: number) {
    for (const [key, entry] of entries) {
      if (entry.expiresAt > time) break;
      entries.delete(key);
    }
  }

  return {
    /** Count an attempt, unless the key has already used up its limit. */
    consume(key: string): RateLimitResult {
      const time = now();
      prune(time);

      const entry = entries.get(key);
      if (!entry) {
        if (entries.size >= maxKeys) {
          const [oldestKey] = entries.keys();
          entries.delete(oldestKey);
        }
        entries.set(key, { count: 1, expiresAt: time + windowMs });
        return { allowed: true };
      }

      if (entry.count >= limit) {
        return {
          allowed: false,
          retryAfterSeconds: Math.ceil((entry.expiresAt - time) / 1000),
        };
      }

      entry.count += 1;
      return { allowed: true };
    },

    /** Take back an attempt that turned out not to count. */
    refund(key: string) {
      const entry = entries.get(key);
      if (!entry) return;
      entry.count -= 1;
      if (entry.count <= 0) entries.delete(key);
    },

    size() {
      return entries.size;
    },
  };
}

export const UNKNOWN_IP = "unknown";

/** Fly's proxy sets Fly-Client-IP, so unlike the fallback it can't be spoofed. */
export function getClientIp(request: Request): string {
  return (
    request.headers.get("Fly-Client-IP")?.trim() ||
    request.headers.get("X-Forwarded-For")?.split(",")[0].trim() ||
    UNKNOWN_IP
  );
}

/**
 * Per-IP limits only make sense when we can tell clients apart. Without a
 * proxy header every visitor would share one bucket and a handful of sign-ups
 * would lock everybody out, so those limits are skipped instead.
 */
export function canLimitByIp(ip: string) {
  return ip !== UNKNOWN_IP;
}

export const loginAccountLimiter = createRateLimiter({
  limit: LOGIN_MAX_FAILURES_PER_ACCOUNT,
  windowMs: LOGIN_WINDOW_MS,
});

export const loginIpLimiter = createRateLimiter({
  limit: LOGIN_MAX_FAILURES_PER_IP,
  windowMs: LOGIN_WINDOW_MS,
});

export const joinIpLimiter = createRateLimiter({
  limit: JOIN_MAX_ACCOUNTS_PER_IP,
  windowMs: JOIN_WINDOW_MS,
});
