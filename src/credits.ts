import { label, SOURCE_NAMES, SOURCE_URLS, sourceOf } from "./kittens";
import type { Kitten } from "./kittens";

function link(text: string, href: string) {
  const a = document.createElement("a");
  a.href = href;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  a.textContent = text;
  return a;
}

/**
 * The line under a kitten's name: "Photo by Jane Doe on Unsplash" for stock
 * photos (linked the way Unsplash and Pexels ask), or the rescue to contact
 * for a kitten that is up for adoption. Null when there is nobody to credit.
 */
export function creditLine(kitten: Kitten): HTMLElement | null {
  const line = document.createElement("span");
  line.className = "kc-credit";

  if (kitten.adoptable) {
    const { org, orgUrl, location } = kitten.adoptable;
    line.append(
      "Up for adoption from ",
      orgUrl ? link(org, orgUrl) : org,
      location ? ` in ${location}. ` : ". ",
    );
    if (kitten.page) line.append(link(`Meet ${label(kitten)}`, kitten.page));
    return line;
  }

  if (!kitten.credit) return null;
  const source = sourceOf(kitten);
  line.append(
    "Photo by ",
    link(kitten.credit.name, kitten.credit.url),
    " on ",
    link(SOURCE_NAMES[source], SOURCE_URLS[source]),
  );
  return line;
}

/** The "Adoptable" tag for the corner of a photo, or null. */
export function adoptableTag(kitten: Kitten): HTMLElement | null {
  if (!kitten.adoptable) return null;
  const tag = document.createElement("span");
  tag.className = "kc-adoptable kc-label";
  tag.textContent = "Adoptable";
  return tag;
}
