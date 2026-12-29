import { describe, expect, test } from "vitest";
import { handleApi, LEADERBOARD_SIZE } from "../worker/api";
import type { ApiDeps, Tally, TallyStore } from "../worker/api";
import type { Kitten } from "../src/kittens";

const kitten = (id: string): Kitten => ({
  id,
  title: `Kitten ${id}`,
  kind: "image",
  width: 4,
  height: 5,
});

function memoryStore(initial: Record<string, Tally> = {}): TallyStore {
  const tallies = new Map(Object.entries(initial));
  return {
    async record(id, up) {
      const tally = tallies.get(id) ?? { up: 0, down: 0 };
      const next = {
        up: tally.up + (up ? 1 : 0),
        down: tally.down + (up ? 0 : 1),
      };
      tallies.set(id, next);
      return next;
    },
    async top(limit) {
      return [...tallies]
        .map(([id, tally]) => ({ id, ...tally }))
        .filter((row) => row.up > 0)
        .sort((a, b) => b.up - a.up || a.down - b.down)
        .slice(0, limit);
    },
  };
}

function deps(
  overrides: Partial<ApiDeps> & { extra?: Kitten[] } = {},
): ApiDeps {
  const { extra = [], ...rest } = overrides;
  const all = new Map(
    [...["aaaaa", "bbbbb", "ccccc"].map(kitten), ...extra].map((k) => [
      k.id,
      k,
    ]),
  );
  return {
    find: async (id) => all.get(id),
    fetched: async () => extra,
    store: memoryStore(),
    ...rest,
  };
}

function post(body: unknown, headers: Record<string, string> = {}) {
  return new Request("https://kittens.example/api/vote", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/vote", () => {
  test("counts a vote and returns the new totals", async () => {
    const d = deps();
    const first = await handleApi(post({ id: "aaaaa", up: true }), d);
    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({ up: 1, down: 0 });

    const second = await handleApi(post({ id: "aaaaa", up: false }), d);
    expect(await second.json()).toEqual({ up: 1, down: 1 });
    expect(second.headers.get("Cache-Control")).toBe("no-store");
  });

  test("only accepts kittens from our own list", async () => {
    const store = memoryStore();
    for (const id of ["zzzzz", "https://evil.example/x.jpg", ""]) {
      const response = await handleApi(post({ id, up: true }), deps({ store }));
      expect(response.status).toBe(404);
    }
    expect(await store.top(10)).toEqual([]);
  });

  test("rejects malformed bodies", async () => {
    const cases: unknown[] = [
      "not json",
      {},
      { id: "aaaaa" },
      { id: "aaaaa", up: "yes" },
      { id: 5, up: true },
      null,
      [],
    ];
    for (const body of cases) {
      const response = await handleApi(post(body), deps());
      expect(response.status, JSON.stringify(body)).toBe(400);
    }
    const huge = await handleApi(
      post({ id: "a".repeat(500), up: true }),
      deps(),
    );
    expect(huge.status).toBe(413);
  });

  test("refuses votes sent from other sites", async () => {
    const store = memoryStore();
    const d = deps({ store });
    const crossOrigin = await handleApi(
      post({ id: "aaaaa", up: true }, { Origin: "https://evil.example" }),
      d,
    );
    expect(crossOrigin.status).toBe(403);

    const crossSite = await handleApi(
      post({ id: "aaaaa", up: true }, { "Sec-Fetch-Site": "cross-site" }),
      d,
    );
    expect(crossSite.status).toBe(403);

    // a plain HTML form can't send JSON, so form content types are refused
    const form = await handleApi(
      post("id=aaaaa&up=true", {
        "Content-Type": "application/x-www-form-urlencoded",
      }),
      d,
    );
    expect(form.status).toBe(415);
    expect(await store.top(10)).toEqual([]);

    const sameOrigin = await handleApi(
      post({ id: "aaaaa", up: true }, { Origin: "https://kittens.example" }),
      d,
    );
    expect(sameOrigin.status).toBe(200);
  });

  test("applies the rate limit per visitor address", async () => {
    const seen: string[] = [];
    const store = memoryStore();
    const d = deps({
      store,
      limiter: {
        async limit({ key }) {
          seen.push(key);
          return { success: key !== "203.0.113.9" };
        },
      },
    });

    const blocked = await handleApi(
      post({ id: "aaaaa", up: true }, { "CF-Connecting-IP": "203.0.113.9" }),
      d,
    );
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("Retry-After")).toBe("60");
    expect(await store.top(10)).toEqual([]);

    const allowed = await handleApi(
      post({ id: "aaaaa", up: true }, { "CF-Connecting-IP": "203.0.113.10" }),
      d,
    );
    expect(allowed.status).toBe(200);
    expect(seen).toEqual(["203.0.113.9", "203.0.113.10"]);
  });

  test("only allows POST", async () => {
    const response = await handleApi(
      new Request("https://kittens.example/api/vote"),
      deps(),
    );
    expect(response.status).toBe(405);
  });

  test("hides storage errors", async () => {
    const response = await handleApi(
      post({ id: "aaaaa", up: true }),
      deps({
        store: {
          record: async () => {
            throw new Error("D1_ERROR: secret detail");
          },
          top: async () => [],
        },
      }),
    );
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain("secret detail");
  });
});

describe("GET /api/leaderboard", () => {
  const get = () => new Request("https://kittens.example/api/leaderboard");

  test("ranks by yes votes and leaves out kittens nobody approved", async () => {
    const store = memoryStore({
      aaaaa: { up: 2, down: 5 },
      bbbbb: { up: 7, down: 0 },
      ccccc: { up: 0, down: 9 },
    });
    const response = await handleApi(get(), deps({ store }));
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toContain("max-age=30");

    const { kittens } = (await response.json()) as {
      kittens: { id: string; up: number; title: string }[];
    };
    expect(kittens.map((k) => [k.id, k.up])).toEqual([
      ["bbbbb", 7],
      ["aaaaa", 2],
    ]);
    expect(kittens[0]?.title).toBe("Kitten bbbbb");
  });

  test("skips tallies for kittens that are no longer in the list", async () => {
    const store = memoryStore({
      gone1: { up: 99, down: 0 },
      aaaaa: { up: 1, down: 0 },
    });
    const response = await handleApi(get(), deps({ store }));
    const { kittens } = (await response.json()) as {
      kittens: { id: string }[];
    };
    expect(kittens.map((k) => k.id)).toEqual(["aaaaa"]);
  });

  test("asks the store for the top fifty", async () => {
    let asked = 0;
    await handleApi(
      get(),
      deps({
        store: {
          record: async () => ({ up: 0, down: 0 }),
          top: async (limit) => {
            asked = limit;
            return [];
          },
        },
      }),
    );
    expect(asked).toBe(LEADERBOARD_SIZE);
    expect(LEADERBOARD_SIZE).toBe(50);
  });
});

describe("GET /api/kittens", () => {
  test("returns the fetched kittens, and they can be voted on", async () => {
    const extra: Kitten[] = [
      {
        ...kitten("u_abc123"),
        source: "unsplash",
        image: {
          small: "https://images.unsplash.com/s",
          large: "https://images.unsplash.com/l",
        },
        page: "https://unsplash.com/photos/abc123",
        credit: { name: "Kim Davies", url: "https://unsplash.com/@kim" },
      },
    ];
    const d = deps({ extra });

    const list = await handleApi(
      new Request("https://kittens.example/api/kittens"),
      d,
    );
    expect(list.status).toBe(200);
    expect(list.headers.get("Cache-Control")).toContain("max-age=300");
    expect(await list.json()).toEqual({ kittens: extra });

    const voted = await handleApi(post({ id: "u_abc123", up: true }), d);
    expect(voted.status).toBe(200);

    const board = await handleApi(
      new Request("https://kittens.example/api/leaderboard"),
      d,
    );
    const { kittens } = (await board.json()) as { kittens: Kitten[] };
    expect(kittens[0]).toMatchObject({
      id: "u_abc123",
      credit: { name: "Kim Davies" },
    });
  });

  test("is empty when no other sources are set up", async () => {
    const response = await handleApi(
      new Request("https://kittens.example/api/kittens"),
      deps(),
    );
    expect(await response.json()).toEqual({ kittens: [] });
  });
});

test("unknown API paths are 404", async () => {
  const response = await handleApi(
    new Request("https://kittens.example/api/nope"),
    deps(),
  );
  expect(response.status).toBe(404);
});
