/** One entry of data/kittens.json. */
export type Kitten = {
  id: string;
  title: string;
  kind: "image" | "video";
  width: number;
  height: number;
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

export function label(kitten: Pick<Kitten, "title">) {
  return kitten.title || "A kitten";
}
