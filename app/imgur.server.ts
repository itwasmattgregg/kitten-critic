import { isAllowedKittenUrl } from "~/media";

// This ID is in the git history: rotate it, set IMGUR_CLIENT_ID in production,
// then remove this fallback.
const FALLBACK_CLIENT_ID = "834aeea9283216e";

const GALLERY_URL = "https://api.imgur.com/3/gallery/r/kittens/time/week";
const TIMEOUT_MS = 8000;
const MAX_PAGES = 5;

export type Kitten = {
  id: string;
  link: string;
  title: string;
  width: number;
  height: number;
};

export function normalizeKittens(items: unknown[]): Kitten[] {
  const kittens: Kitten[] = [];

  for (const item of items as any[]) {
    if (typeof item?.id !== "string" || typeof item.link !== "string") continue;
    if (item.is_album || item.nsfw || !isAllowedKittenUrl(item.link)) continue;

    kittens.push({
      id: item.id,
      link: item.link,
      title: typeof item.title === "string" ? item.title : "",
      width: Number(item.width) || 0,
      height: Number(item.height) || 0,
    });
  }

  return kittens;
}

async function fetchGalleryPage(page: number): Promise<unknown[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(`${GALLERY_URL}/${page}`, {
      headers: {
        Authorization: `Client-ID ${
          process.env.IMGUR_CLIENT_ID || FALLBACK_CLIENT_ID
        }`,
      },
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`Imgur responded with status ${response.status}`);
    }

    const body = await response.json();
    if (!Array.isArray(body?.data)) {
      throw new Error("Imgur responded without a list of images");
    }
    return body.data;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Returns the first gallery page with kittens that aren't in `votedUrls`, or an
 * empty list when there are none left. Throws if Imgur can't be reached.
 */
export async function getUnvotedKittens(
  votedUrls: Set<string>
): Promise<Kitten[]> {
  for (let page = 1; page <= MAX_PAGES; page++) {
    const items = await fetchGalleryPage(page);
    if (items.length === 0) break;

    const unvoted = normalizeKittens(items).filter(
      (kitten) => !votedUrls.has(kitten.link)
    );
    if (unvoted.length > 0) return unvoted;
  }

  return [];
}
