import { isAllowedKittenUrl, isVideoUrl } from "./media";

test("isAllowedKittenUrl accepts https Imgur URLs", () => {
  expect(isAllowedKittenUrl("https://imgur.com/abc123.jpg")).toBe(true);
  expect(isAllowedKittenUrl("https://i.imgur.com/abc123.mp4")).toBe(true);
  expect(isAllowedKittenUrl("https://I.IMGUR.COM/abc123.jpg")).toBe(true);
});

test("isAllowedKittenUrl rejects everything else", () => {
  expect(isAllowedKittenUrl("")).toBe(false);
  expect(isAllowedKittenUrl("not a url")).toBe(false);
  expect(isAllowedKittenUrl("http://i.imgur.com/abc123.jpg")).toBe(false);
  expect(isAllowedKittenUrl("data:image/png;base64,AAAA")).toBe(false);
  expect(isAllowedKittenUrl("//i.imgur.com/abc123.jpg")).toBe(false);
  expect(isAllowedKittenUrl("https://evil.com/i.imgur.com/a.jpg")).toBe(false);
  expect(isAllowedKittenUrl("https://evilimgur.com/a.jpg")).toBe(false);
  expect(isAllowedKittenUrl("https://i.imgur.com.evil.com/a.jpg")).toBe(false);
  expect(isAllowedKittenUrl("https://i.imgur.com@evil.com/a.jpg")).toBe(false);
});

test("isAllowedKittenUrl caps the URL length at 500", () => {
  const base = "https://i.imgur.com/";
  expect(isAllowedKittenUrl(base + "a".repeat(500 - base.length))).toBe(true);
  expect(isAllowedKittenUrl(base + "a".repeat(501 - base.length))).toBe(false);
});

test("isVideoUrl only looks at the end of the path", () => {
  expect(isVideoUrl("https://i.imgur.com/abc.mp4")).toBe(true);
  expect(isVideoUrl("https://i.imgur.com/abc.WEBM")).toBe(true);
  expect(isVideoUrl("https://i.imgur.com/abc.mp4?x=1#y")).toBe(true);
  expect(isVideoUrl("https://i.imgur.com/abc.jpg")).toBe(false);
  expect(isVideoUrl("https://i.imgur.com/abc.mp4.jpg")).toBe(false);
  expect(isVideoUrl("https://i.imgur.com/abc.jpg?from=x.mp4")).toBe(false);
  expect(isVideoUrl("not a url.mp4")).toBe(false);
});

test("isVideoUrl gives the same answer for consecutive videos", () => {
  const urls = ["a", "b", "c", "d"].map(
    (id) => `https://i.imgur.com/${id}.mp4`
  );
  expect(urls.map(isVideoUrl)).toEqual([true, true, true, true]);
  expect(urls.map(isVideoUrl)).toEqual([true, true, true, true]);
});
