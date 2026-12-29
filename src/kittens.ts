/** Where a kitten's photo comes from. */
export type Source = "imgur" | "unsplash" | "pexels" | "adoptable";

/**
 * One kitten. The Imgur ones are the snapshot in data/kittens.json; the rest
 * are fetched by the Worker on a schedule (see worker/sources/).
 */
export type Kitten = {
  id: string;
  title: string;
  kind: "image" | "video";
  width: number;
  height: number;
  /** Missing on snapshot entries, which are all Imgur. */
  source?: Source;
  /** Image addresses for sources other than Imgur (Imgur's follow from the id). */
  image?: { small: string; large: string };
  /** The photo's own page on its source site. */
  page?: string;
  /** Who to credit, and their profile on the source site. */
  credit?: { name: string; url: string };
  /**
   * Set for kittens that are up for adoption right now: the rescue looking
   * after them. `page` is then the adoption listing.
   */
  adoptable?: { org: string; orgUrl?: string; location?: string };
};

const IMGUR = "https://i.imgur.com";

/** Imgur serves resized copies of every upload: m = 320px, l = 640px, h = 1024px. */
export type ThumbSize = "m" | "l" | "h";

export function thumbUrl(id: string, size: ThumbSize) {
  return `${IMGUR}/${id}${size}.jpg`;
}

export function videoUrl(id: string) {
  return `${IMGUR}/${id}.mp4`;
}

export function sourceOf(kitten: Pick<Kitten, "source">): Source {
  return kitten.source ?? "imgur";
}

/** A smaller and a larger address for a kitten's photo, whatever its source. */
export function images(
  kitten: Kitten,
  small: ThumbSize = "l",
  large: ThumbSize = "h",
) {
  return (
    kitten.image ?? {
      small: thumbUrl(kitten.id, small),
      large: thumbUrl(kitten.id, large),
    }
  );
}

export function pageUrl(kitten: Kitten) {
  return kitten.page ?? `https://imgur.com/${kitten.id}`;
}

export const SOURCE_NAMES: Record<Source, string> = {
  imgur: "Imgur",
  unsplash: "Unsplash",
  pexels: "Pexels",
  adoptable: "RescueGroups.org",
};

/** Link to a source's home page, tagged the way Unsplash asks for. */
export const SOURCE_URLS: Record<Source, string> = {
  imgur: "https://imgur.com/r/kittens",
  unsplash:
    "https://unsplash.com/?utm_source=kitten_critic&utm_medium=referral",
  pexels: "https://www.pexels.com",
  adoptable: "https://rescuegroups.org",
};

export function label(kitten: Pick<Kitten, "title">) {
  return kitten.title || "A kitten";
}
