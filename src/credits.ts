import { SOURCE_NAMES, SOURCE_URLS, sourceOf } from "./kittens";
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
 * "Photo by Jane Doe on Unsplash", linked the way Unsplash and Pexels ask.
 * Returns null for kittens with nobody to credit.
 */
export function creditLine(kitten: Kitten): HTMLElement | null {
  if (!kitten.credit) return null;
  const source = sourceOf(kitten);
  const line = document.createElement("span");
  line.className = "kc-credit";
  line.append(
    "Photo by ",
    link(kitten.credit.name, kitten.credit.url),
    " on ",
    link(SOURCE_NAMES[source], SOURCE_URLS[source]),
  );
  return line;
}
