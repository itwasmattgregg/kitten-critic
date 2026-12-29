import type { Kitten } from "../../src/kittens";
import { cleanTitle, getJson, httpsUrl } from "./shared";
import type { SourceLoader } from "./shared";

// Unsplash asks that links back carry these, naming the app.
const UTM = "utm_source=kitten_critic&utm_medium=referral";
const PAGES = 3;
const PER_PAGE = 30; // the API's maximum

type Env = { UNSPLASH_ACCESS_KEY?: string; UNSPLASH_API_BASE?: string };

function withUtm(url: URL) {
  return `${url.origin}${url.pathname}?${UTM}`;
}

function resized(raw: URL, width: number) {
  // Unsplash requires the returned URL (with its ixid) to be the one we show;
  // only its documented sizing parameters are added.
  const url = new URL(raw);
  url.searchParams.set("w", String(width));
  url.searchParams.set("q", "75");
  url.searchParams.set("fit", "max");
  url.searchParams.set("auto", "format");
  return url.toString();
}

export function parseUnsplash(body: unknown): Kitten[] {
  const results = (body as { results?: unknown })?.results;
  if (!Array.isArray(results)) throw new Error("Unexpected Unsplash response");

  const kittens: Kitten[] = [];
  for (const photo of results) {
    const id = photo?.id;
    if (typeof id !== "string" || !/^[\w-]{4,30}$/.test(id)) continue;

    const raw = httpsUrl(photo.urls?.raw, ["images.unsplash.com"]);
    const page = httpsUrl(photo.links?.html, ["unsplash.com"]);
    const profile = httpsUrl(photo.user?.links?.html, ["unsplash.com"]);
    const name = cleanTitle(photo.user?.name);
    const width = Number(photo.width);
    const height = Number(photo.height);
    if (!raw || !page || !profile || !name || !(width > 0) || !(height > 0)) {
      continue;
    }

    kittens.push({
      id: `u_${id}`,
      source: "unsplash",
      title: cleanTitle(photo.alt_description ?? photo.description),
      kind: "image",
      width,
      height,
      image: { small: resized(raw, 640), large: resized(raw, 1080) },
      page: withUtm(page),
      credit: { name, url: withUtm(profile) },
    });
  }
  return kittens;
}

export const unsplash: SourceLoader<Env> = {
  name: "unsplash",
  enabled: (env) => Boolean(env.UNSPLASH_ACCESS_KEY),
  async load(env, fetcher) {
    const base = env.UNSPLASH_API_BASE ?? "https://api.unsplash.com";

    const seen = new Set<string>();
    const kittens: Kitten[] = [];
    for (let page = 1; page <= PAGES; page++) {
      const query = new URLSearchParams({
        query: "kitten",
        orientation: "portrait",
        content_filter: "high",
        per_page: String(PER_PAGE),
        page: String(page),
      });
      const body = await getJson(fetcher, `${base}/search/photos?${query}`, {
        headers: {
          Authorization: `Client-ID ${env.UNSPLASH_ACCESS_KEY}`,
          "Accept-Version": "v1",
        },
      });
      const found = parseUnsplash(body);
      for (const kitten of found) {
        if (seen.has(kitten.id)) continue;
        seen.add(kitten.id);
        kittens.push(kitten);
      }
      if (found.length < PER_PAGE) break;
    }
    return kittens;
  },
};
