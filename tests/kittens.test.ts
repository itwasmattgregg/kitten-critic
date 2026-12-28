import { expect, test } from "vitest";
import snapshot from "../data/kittens.json";
import { thumbUrl, videoUrl } from "../src/kittens";

// The snapshot's ids are interpolated into image URLs, so they must be plain.
test("the kitten snapshot is well formed", () => {
  expect(snapshot.length).toBeGreaterThan(100);
  const ids = new Set<string>();
  for (const kitten of snapshot) {
    expect(kitten.id).toMatch(/^[A-Za-z0-9]{5,10}$/);
    expect(["image", "video"]).toContain(kitten.kind);
    expect(kitten.width).toBeGreaterThan(0);
    expect(kitten.height).toBeGreaterThan(0);
    expect(kitten.title.length).toBeLessThanOrEqual(140);
    ids.add(kitten.id);
  }
  expect(ids.size).toBe(snapshot.length);
});

test("media URLs point at Imgur's image host", () => {
  expect(thumbUrl("AbC12", "l")).toBe("https://i.imgur.com/AbC12l.jpg");
  expect(videoUrl("AbC12")).toBe("https://i.imgur.com/AbC12.mp4");
});
