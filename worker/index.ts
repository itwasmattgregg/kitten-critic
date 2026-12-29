import snapshot from "../data/kittens.json";
import type { Kitten } from "../src/kittens";
import { handleApi } from "./api";
import type { RateLimiter } from "./api";
import { needsRefresh, readCatalog, refreshCatalog } from "./catalog";
import { pexels } from "./sources/pexels";
import { rescueGroups } from "./sources/rescuegroups";
import type { SourceLoader } from "./sources/shared";
import { unsplash } from "./sources/unsplash";
import { createD1Store } from "./store";

interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  VOTE_LIMITER?: RateLimiter;
  // Secrets; each source is skipped when its key isn't set.
  UNSPLASH_ACCESS_KEY?: string;
  PEXELS_API_KEY?: string;
  RESCUEGROUPS_API_KEY?: string;
  // Comma-separated RescueGroups organisation ids whose animals are left out.
  ADOPTABLE_BLOCKED_ORGS?: string;
  // Only for tests: point the sources at a stand-in server.
  UNSPLASH_API_BASE?: string;
  PEXELS_API_BASE?: string;
  RESCUEGROUPS_API_BASE?: string;
}

const builtIn = new Map((snapshot as Kitten[]).map((k) => [k.id, k]));
const sources: SourceLoader<Env>[] = [rescueGroups, unsplash, pexels];

// One on-demand refresh at a time per Worker instance.
let refreshing = false;

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const { pathname } = new URL(request.url);

    if (pathname.startsWith("/api/")) {
      const catalog = () => readCatalog(env.DB);

      // The schedule normally keeps the sources fresh. This covers the gap
      // right after a deploy or after a key is first added.
      if (pathname === "/api/kittens" && !refreshing) {
        if (needsRefresh(await catalog(), env, sources)) {
          refreshing = true;
          ctx.waitUntil(
            refreshCatalog(env.DB, env, sources).finally(() => {
              refreshing = false;
            }),
          );
        }
      }

      return handleApi(request, {
        find: async (id) => builtIn.get(id) ?? (await catalog()).byId.get(id),
        fetched: async () => (await catalog()).kittens,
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

  async scheduled(_controller, env, ctx) {
    ctx.waitUntil(
      refreshCatalog(env.DB, env, sources).then((outcome) =>
        console.log("Refreshed kitten sources", outcome),
      ),
    );
  },
} satisfies ExportedHandler<Env>;
