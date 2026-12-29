import { describe, expect, test } from "vitest";
import {
  pexelsPage,
  rescueGroupsPage,
  unsplashPage,
} from "../e2e/fixtures.mjs";
import { parsePexels, pexels } from "../worker/sources/pexels";
import {
  parseRescueGroups,
  rescueGroups,
} from "../worker/sources/rescuegroups";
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

describe("RescueGroups (adoptable kittens)", () => {
  test("keeps kittens with a picture, a rescue and somewhere to adopt them", () => {
    const kittens = parseRescueGroups(rescueGroupsPage, new Set(["9999"]));
    expect(kittens.map((k) => k.id)).toEqual(["a_10011", "a_10012"]);

    expect(kittens[0]).toEqual({
      id: "a_10011",
      source: "adoptable",
      title: "Biscuit",
      kind: "image",
      width: 500,
      height: 667,
      image: {
        small:
          "https://cdn.rescuegroups.org/1234/pictures/animals/10011/1_260.jpg",
        large:
          "https://cdn.rescuegroups.org/1234/pictures/animals/10011/1_500.jpg",
      },
      page: "https://happypaws.example/adopt/biscuit",
      adoptable: {
        org: "Happy Paws Rescue",
        orgUrl: "https://happypaws.example/",
        location: "Round Rock, TX",
      },
    });

    // no listing of its own: links to the rescue; location falls back to the rescue's
    expect(kittens[1]).toMatchObject({
      title: "Mochi",
      page: "https://happypaws.example/",
      adoptable: { org: "Happy Paws Rescue", location: "Austin, TX" },
    });
  });

  test("a rescue is only left out when it is on the blocked list", () => {
    const ids = parseRescueGroups(rescueGroupsPage).map((k) => k.id);
    expect(ids).toContain("a_10013");
    expect(ids).not.toContain("a_10014"); // picture on another host
    expect(ids).not.toContain("a_10015"); // not a kitten
  });

  test("rejects a malformed response", () => {
    expect(() => parseRescueGroups({ errors: [] })).toThrow();
  });

  test("asks for available baby cats with the key, and honours the blocked list", async () => {
    expect(rescueGroups.enabled({})).toBe(false);

    let seen: { url: string; init?: RequestInit } | undefined;
    const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
      seen = { url: String(input), init };
      return Response.json(rescueGroupsPage);
    }) as typeof fetch;

    const kittens = await rescueGroups.load(
      { RESCUEGROUPS_API_KEY: "secret", ADOPTABLE_BLOCKED_ORGS: " 9999 , 5 " },
      fetcher,
    );
    expect(kittens.map((k) => k.id)).toEqual(["a_10011", "a_10012"]);

    expect(seen!.url).toContain(
      "https://api.rescuegroups.org/v5/public/animals/search/available/cats/?",
    );
    expect(seen!.init?.method).toBe("POST");
    const headers = new Headers(seen!.init?.headers);
    expect(headers.get("Authorization")).toBe("secret");
    expect(headers.get("Content-Type")).toBe("application/vnd.api+json");
    expect(JSON.parse(String(seen!.init?.body))).toEqual({
      data: {
        filters: [
          {
            fieldName: "animals.ageGroup",
            operation: "equal",
            criteria: "Baby",
          },
        ],
      },
    });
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
