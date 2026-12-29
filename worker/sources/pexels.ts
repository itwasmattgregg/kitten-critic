import type { Kitten } from "../../src/kittens";
import { cleanTitle, getJson, httpsUrl } from "./shared";
import type { SourceLoader } from "./shared";

const PER_PAGE = 80; // the API's maximum

type Env = { PEXELS_API_KEY?: string; PEXELS_API_BASE?: string };

function resized(original: URL, width: number) {
  const url = new URL(original);
  url.search = "";
  url.searchParams.set("auto", "compress");
  url.searchParams.set("cs", "tinysrgb");
  url.searchParams.set("w", String(width));
  return url.toString();
}

export function parsePexels(body: unknown): Kitten[] {
  const photos = (body as { photos?: unknown })?.photos;
  if (!Array.isArray(photos)) throw new Error("Unexpected Pexels response");

  const kittens: Kitten[] = [];
  for (const photo of photos) {
    const id = photo?.id;
    if (!Number.isSafeInteger(id) || id <= 0) continue;

    const original = httpsUrl(photo.src?.original, ["images.pexels.com"]);
    const page = httpsUrl(photo.url, ["pexels.com"]);
    const profile = httpsUrl(photo.photographer_url, ["pexels.com"]);
    const name = cleanTitle(photo.photographer);
    const width = Number(photo.width);
    const height = Number(photo.height);
    if (
      !original ||
      !page ||
      !profile ||
      !name ||
      !(width > 0) ||
      !(height > 0)
    ) {
      continue;
    }

    kittens.push({
      id: `p_${id}`,
      source: "pexels",
      title: cleanTitle(photo.alt),
      kind: "image",
      width,
      height,
      image: { small: resized(original, 640), large: resized(original, 1080) },
      page: page.toString(),
      credit: { name, url: profile.toString() },
    });
  }
  return kittens;
}

export const pexels: SourceLoader<Env> = {
  name: "pexels",
  enabled: (env) => Boolean(env.PEXELS_API_KEY),
  async load(env, fetcher) {
    const base = env.PEXELS_API_BASE ?? "https://api.pexels.com";

    const query = new URLSearchParams({
      query: "kitten",
      orientation: "portrait",
      per_page: String(PER_PAGE),
      page: "1",
    });
    const body = await getJson(fetcher, `${base}/v1/search?${query}`, {
      headers: { Authorization: env.PEXELS_API_KEY ?? "" },
    });
    return parsePexels(body);
  },
};
