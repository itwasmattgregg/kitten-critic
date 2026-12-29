import { describe, expect, test } from "vitest";
import { pexelsPage, unsplashPage } from "../e2e/fixtures.mjs";
import { parsePexels, pexels } from "../worker/sources/pexels";
import { httpsUrl } from "../worker/sources/shared";
import { parseUnsplash, unsplash } from "../worker/sources/unsplash";

describe("Unsplash", () => {
  test("keeps usable photos with the credit and links Unsplash requires", () => {
    const kittens = parseUnsplash(unsplashPage);
    expect(kittens.map((k) => k.id)).toEqual([
      "u_LBI7cgq3pbM",
      "u_Tn8DLxwuDMA",
    ]);

    const [first, second] = kittens;
    expect(first).toMatchObject({
      source: "unsplash",
      kind: "image",
      title: "Orange tabby kitten on brown wooden table",
      width: 3024,
      height: 4032,
      page: "https://unsplash.com/photos/orange-tabby-kitten-LBI7cgq3pbM?utm_source=kitten_critic&utm_medium=referral",
      credit: {
        name: "Kim Davies",
        url: "https://unsplash.com/@kimdavies?utm_source=kitten_critic&utm_medium=referral",
      },
    });
    // images stay on Unsplash's host and keep the ixid the API returned
    for (const url of [first!.image!.small, first!.image!.large]) {
      const parsed = new URL(url);
      expect(parsed.hostname).toBe("images.unsplash.com");
      expect(parsed.searchParams.get("ixid")).toBe(
        "M3wxMjA3fDB8MXxzZWFyY2h8MXx8a2l0dGVu",
      );
    }
    expect(new URL(first!.image!.small).searchParams.get("w")).toBe("640");
    expect(new URL(first!.image!.large).searchParams.get("w")).toBe("1080");
    expect(second!.title).toBe("Sleepy");
  });

  test("rejects a malformed response", () => {
    expect(() => parseUnsplash({ nope: true })).toThrow();
    expect(() => parseUnsplash(null)).toThrow();
  });

  test("is off without a key, and sends the key when it has one", async () => {
    expect(unsplash.enabled({})).toBe(false);
    expect(unsplash.enabled({ UNSPLASH_ACCESS_KEY: "k" })).toBe(true);

    const calls: { url: string; auth: string | null }[] = [];
    const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push({
        url,
        auth: new Headers(init?.headers).get("Authorization"),
      });
      return Response.json(unsplashPage);
    }) as typeof fetch;

    const kittens = await unsplash.load({ UNSPLASH_ACCESS_KEY: "k" }, fetcher);
    expect(kittens).toHaveLength(2);
    expect(calls).toHaveLength(1); // a short page means there are no more
    expect(calls[0]!.auth).toBe("Client-ID k");
    expect(calls[0]!.url).toContain("https://api.unsplash.com/search/photos?");
    expect(calls[0]!.url).toContain("query=kitten");
  });

  test("reports a failed request", async () => {
    const fetcher = (async () =>
      new Response("no", { status: 403 })) as unknown as typeof fetch;
    await expect(
      unsplash.load({ UNSPLASH_ACCESS_KEY: "k" }, fetcher),
    ).rejects.toThrow(/403/);
  });
});

describe("Pexels", () => {
  test("keeps usable photos with their photographer credit", () => {
    const kittens = parsePexels(pexelsPage);
    expect(kittens).toHaveLength(1);
    expect(kittens[0]).toMatchObject({
      id: "p_1170986",
      source: "pexels",
      title: "Grey kitten on floor",
      page: "https://www.pexels.com/photo/grey-kitten-on-floor-1170986/",
      credit: { name: "Sam Rivera", url: "https://www.pexels.com/@samrivera" },
      image: {
        small:
          "https://images.pexels.com/photos/1170986/pexels-photo-1170986.jpeg?auto=compress&cs=tinysrgb&w=640",
        large:
          "https://images.pexels.com/photos/1170986/pexels-photo-1170986.jpeg?auto=compress&cs=tinysrgb&w=1080",
      },
    });
  });

  test("is off without a key, and sends the key when it has one", async () => {
    expect(pexels.enabled({})).toBe(false);
    let auth: string | null = null;
    const fetcher = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      auth = new Headers(init?.headers).get("Authorization");
      return Response.json(pexelsPage);
    }) as typeof fetch;
    const kittens = await pexels.load({ PEXELS_API_KEY: "secret" }, fetcher);
    expect(kittens).toHaveLength(1);
    expect(auth).toBe("secret");
  });

  test("rejects a malformed response", () => {
    expect(() => parsePexels({})).toThrow();
  });
});

test("only https URLs on the expected hosts are accepted", () => {
  const hosts = ["images.pexels.com"];
  expect(httpsUrl("https://images.pexels.com/a.jpg", hosts)).not.toBeNull();
  expect(httpsUrl("https://cdn.images.pexels.com/a.jpg", hosts)).not.toBeNull();
  for (const bad of [
    "http://images.pexels.com/a.jpg",
    "https://images.pexels.com.evil.example/a.jpg",
    "https://evilimages.pexels.com.example/a.jpg",
    "javascript:alert(1)",
    "//images.pexels.com/a.jpg",
    "",
    null,
    42,
  ]) {
    expect(httpsUrl(bad, hosts), String(bad)).toBeNull();
  }
});
