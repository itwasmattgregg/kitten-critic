import { vi } from "vitest";

import { getUnvotedKittens, normalizeKittens } from "./imgur.server";

function item(id: string, overrides = {}) {
  return {
    id,
    title: `Kitten ${id}`,
    link: `https://i.imgur.com/${id}.jpg`,
    width: 640,
    height: 480,
    type: "image/jpeg",
    nsfw: false,
    ...overrides,
  };
}

function stubPages(pages: unknown[][]) {
  const fetchStub = vi.fn(async (url: string, _init?: RequestInit) => {
    const page = Number(url.split("/").pop());
    return new Response(JSON.stringify({ data: pages[page - 1] ?? [] }));
  });
  globalThis.fetch = fetchStub as any;
  return fetchStub;
}

const originalFetch = globalThis.fetch;
const originalClientId = process.env.IMGUR_CLIENT_ID;

afterEach(() => {
  vi.useRealTimers();
  globalThis.fetch = originalFetch;
  if (originalClientId === undefined) delete process.env.IMGUR_CLIENT_ID;
  else process.env.IMGUR_CLIENT_ID = originalClientId;
});

test("normalizeKittens keeps only the fields the app needs", () => {
  expect(normalizeKittens([item("a"), item("b", { title: null })])).toEqual([
    {
      id: "a",
      link: "https://i.imgur.com/a.jpg",
      title: "Kitten a",
      width: 640,
      height: 480,
    },
    {
      id: "b",
      link: "https://i.imgur.com/b.jpg",
      title: "",
      width: 640,
      height: 480,
    },
  ]);
});

test("normalizeKittens drops albums, nsfw, foreign and malformed items", () => {
  const kittens = normalizeKittens([
    item("album", { is_album: true }),
    item("nsfw", { nsfw: true }),
    item("foreign", { link: "https://example.com/a.jpg" }),
    item("no-link", { link: undefined }),
    null,
    "nope",
    item("ok"),
  ]);
  expect(kittens.map((kitten) => kitten.id)).toEqual(["ok"]);
});

test("getUnvotedKittens filters out voted kittens", async () => {
  const fetchStub = stubPages([[item("a"), item("b")]]);
  const kittens = await getUnvotedKittens(new Set([item("a").link]));
  expect(kittens.map((kitten) => kitten.id)).toEqual(["b"]);
  expect(fetchStub).toHaveBeenCalledTimes(1);
});

test("getUnvotedKittens moves on when a page has nothing to vote on", async () => {
  const fetchStub = stubPages([
    [item("a")],
    [item("b", { nsfw: true })],
    [item("c")],
  ]);
  const kittens = await getUnvotedKittens(new Set([item("a").link]));
  expect(kittens.map((kitten) => kitten.id)).toEqual(["c"]);
  expect(fetchStub).toHaveBeenCalledTimes(3);
});

test("getUnvotedKittens stops at an empty page", async () => {
  const fetchStub = stubPages([[item("a")], [], [item("b")]]);
  expect(await getUnvotedKittens(new Set([item("a").link]))).toEqual([]);
  expect(fetchStub).toHaveBeenCalledTimes(2);
});

test("getUnvotedKittens gives up after 5 pages", async () => {
  const fetchStub = stubPages(Array(20).fill([item("a")]));
  expect(await getUnvotedKittens(new Set([item("a").link]))).toEqual([]);
  expect(fetchStub).toHaveBeenCalledTimes(5);
});

test("getUnvotedKittens sends the configured client ID", async () => {
  process.env.IMGUR_CLIENT_ID = "from-env";
  const fetchStub = stubPages([[item("a")]]);
  await getUnvotedKittens(new Set());
  expect(fetchStub.mock.calls[0][1]?.headers).toEqual({
    Authorization: "Client-ID from-env",
  });
});

test("getUnvotedKittens throws on error statuses and unexpected bodies", async () => {
  const respondWith = (body: string, status: number) => {
    globalThis.fetch = (async () => new Response(body, { status })) as any;
    return getUnvotedKittens(new Set());
  };
  await expect(respondWith('{"data":[]}', 429)).rejects.toThrow("429");
  await expect(respondWith("oops", 500)).rejects.toThrow("500");
  await expect(respondWith('{"data":{"error":"x"}}', 200)).rejects.toThrow();
  await expect(respondWith("null", 200)).rejects.toThrow();
  await expect(respondWith("<html>", 200)).rejects.toThrow();
});

test("getUnvotedKittens aborts a request that hangs", async () => {
  vi.useFakeTimers();
  globalThis.fetch = ((_url: string, init: RequestInit) =>
    new Promise((_resolve, reject) => {
      init.signal?.addEventListener("abort", () =>
        reject(new Error("aborted"))
      );
    })) as any;
  const kittens = getUnvotedKittens(new Set());
  vi.advanceTimersByTime(8000);
  await expect(kittens).rejects.toThrow("aborted");
});
