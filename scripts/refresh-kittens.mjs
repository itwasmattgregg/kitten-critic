// Rebuilds data/kittens.json, the list of kittens the site shows.
//
//   IMGUR_CLIENT_ID=<your client id> npm run refresh-kittens
//
// The source is Imgur's r/kittens gallery. That feed stopped growing in 2025
// and its pages repeat in a loop, so the site ships a snapshot instead of
// calling Imgur on every visit. Run this if the feed ever changes, then commit
// the result.
import { writeFile } from "node:fs/promises";

const GALLERY = "https://api.imgur.com/3/gallery/r/kittens/time/all";
const MAX_PAGES = 30;
const MAX_VIDEO_BYTES = 8 * 1024 * 1024;
const MAX_TITLE_LENGTH = 140;

const clientId = process.env.IMGUR_CLIENT_ID;
if (!clientId) {
  console.error("Set IMGUR_CLIENT_ID to an Imgur API client ID.");
  process.exit(1);
}

async function fetchPage(page) {
  const response = await fetch(`${GALLERY}/${page}`, {
    headers: { Authorization: `Client-ID ${clientId}` },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`Imgur responded ${response.status}`);
  const body = await response.json();
  if (!Array.isArray(body?.data)) throw new Error("Unexpected Imgur response");
  return body.data;
}

function toKitten(item) {
  if (typeof item?.id !== "string" || !/^[A-Za-z0-9]{5,10}$/.test(item.id)) {
    return null;
  }
  if (item.is_album || item.nsfw || item.is_ad) return null;

  const type = typeof item.type === "string" ? item.type : "";
  const isVideo = type.startsWith("video/") || (item.animated && item.mp4);
  if (!isVideo && !type.startsWith("image/")) return null;
  if (!isVideo && item.animated) return null; // animated GIF with no video
  if (isVideo && !(Number(item.mp4_size || item.size) <= MAX_VIDEO_BYTES)) {
    return null;
  }

  const width = Number(item.width) || 0;
  const height = Number(item.height) || 0;
  if (!width || !height) return null;

  const title = String(item.title ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_TITLE_LENGTH);

  return {
    id: item.id,
    title,
    kind: isVideo ? "video" : "image",
    width,
    height,
  };
}

const seen = new Set();
const kittens = [];
let firstId;

for (let page = 0; page < MAX_PAGES; page++) {
  const items = await fetchPage(page);
  if (items.length === 0) break;
  // the feed loops back to the first page once it runs out
  if (page === 0) firstId = items[0].id;
  else if (items[0].id === firstId) break;

  for (const item of items) {
    const kitten = toKitten(item);
    if (!kitten || seen.has(kitten.id)) continue;
    seen.add(kitten.id);
    kittens.push(kitten);
  }
  console.log(`page ${page}: ${items.length} posts, ${kittens.length} kept`);
}

if (kittens.length === 0) throw new Error("No kittens found; not writing.");

await writeFile(
  new URL("../data/kittens.json", import.meta.url),
  JSON.stringify(kittens, null, 0).replace(/},{/g, "},\n{") + "\n",
);
console.log(`Wrote ${kittens.length} kittens to data/kittens.json`);
