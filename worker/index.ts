import snapshot from "../data/kittens.json";
import type { Kitten } from "../src/kittens";
import { handleApi } from "./api";
import type { RateLimiter } from "./api";
import { createD1Store } from "./store";

interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  VOTE_LIMITER?: RateLimiter;
}

const kittens = new Map((snapshot as Kitten[]).map((k) => [k.id, k]));

export default {
  async fetch(request, env): Promise<Response> {
    const { pathname } = new URL(request.url);

    if (pathname.startsWith("/api/")) {
      return handleApi(request, {
        kittens,
        store: createD1Store(env.DB),
        limiter: env.VOTE_LIMITER,
      });
    }
    if (pathname === "/healthcheck") {
      return new Response("OK", { headers: { "Cache-Control": "no-store" } });
    }
    // Everything else is a static file (see "assets" in wrangler.jsonc).
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
