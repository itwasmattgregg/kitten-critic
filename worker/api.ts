import type { Kitten } from "../src/kittens";

export type Tally = { up: number; down: number };

/** Where vote counts live. Implemented on D1 in store.ts. */
export interface TallyStore {
  /** Adds one vote and returns the kitten's new totals. */
  record(id: string, up: boolean): Promise<Tally>;
  /** The most-approved kittens, best first. */
  top(limit: number): Promise<({ id: string } & Tally)[]>;
}

export interface RateLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export type ApiDeps = {
  /** Looks a kitten up among everything the site currently shows. */
  find(id: string): Promise<Kitten | undefined>;
  /** Kittens from the fetched sources (everything except the built-in list). */
  fetched(): Promise<Kitten[]>;
  store: TallyStore;
  limiter?: RateLimiter;
};

export const LEADERBOARD_SIZE = 50;
const MAX_BODY_BYTES = 200;

function json(body: unknown, status = 200, headers: HeadersInit = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...headers,
    },
  });
}

/**
 * Votes may only come from this site's own pages. Browsers attach Origin to
 * every cross-site POST, and insisting on a JSON content type means another
 * site can't send one without a CORS preflight, which we never approve.
 */
function isSameSite(request: Request) {
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin) return false;
  const fetchSite = request.headers.get("Sec-Fetch-Site");
  return !fetchSite || fetchSite === "same-origin" || fetchSite === "none";
}

async function vote(request: Request, deps: ApiDeps) {
  if (!isSameSite(request)) return json({ error: "forbidden" }, 403);

  const contentType = request.headers.get("Content-Type") ?? "";
  if (!contentType.toLowerCase().startsWith("application/json")) {
    return json({ error: "expected JSON" }, 415);
  }

  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return json({ error: "too large" }, 413);

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return json({ error: "invalid JSON" }, 400);
  }
  const { id, up } = (body ?? {}) as { id?: unknown; up?: unknown };
  if (typeof id !== "string" || typeof up !== "boolean") {
    return json({ error: "expected { id, up }" }, 400);
  }
  // Only kittens from our own list can be voted on, so nothing a visitor
  // sends ever decides what the leaderboard shows.
  if (id.length > 64 || !(await deps.find(id))) {
    return json({ error: "unknown kitten" }, 404);
  }

  if (deps.limiter) {
    const key = request.headers.get("CF-Connecting-IP") ?? "unknown";
    const { success } = await deps.limiter.limit({ key });
    if (!success) {
      return json({ error: "slow down" }, 429, { "Retry-After": "60" });
    }
  }

  const tally = await deps.store.record(id, up);
  return json(tally);
}

async function leaderboard(deps: ApiDeps) {
  const rows = await deps.store.top(LEADERBOARD_SIZE);
  const found = await Promise.all(rows.map((row) => deps.find(row.id)));
  const kittens = rows.flatMap((row, index) => {
    const kitten = found[index];
    return kitten && row.up > 0
      ? [{ ...kitten, up: row.up, down: row.down }]
      : [];
  });
  return json({ kittens }, 200, { "Cache-Control": "public, max-age=30" });
}

async function fetchedKittens(deps: ApiDeps) {
  const kittens = await deps.fetched();
  return json({ kittens }, 200, { "Cache-Control": "public, max-age=300" });
}

export async function handleApi(
  request: Request,
  deps: ApiDeps,
): Promise<Response> {
  const { pathname } = new URL(request.url);

  try {
    if (pathname === "/api/vote") {
      if (request.method !== "POST") {
        return json({ error: "method not allowed" }, 405, { Allow: "POST" });
      }
      return await vote(request, deps);
    }
    if (pathname === "/api/leaderboard" || pathname === "/api/kittens") {
      if (request.method !== "GET" && request.method !== "HEAD") {
        return json({ error: "method not allowed" }, 405, { Allow: "GET" });
      }
      return pathname === "/api/kittens"
        ? await fetchedKittens(deps)
        : await leaderboard(deps);
    }
  } catch (error) {
    console.error("API error", error);
    return json({ error: "something went wrong" }, 500);
  }

  return json({ error: "not found" }, 404);
}
