import { createRateLimiter, getClientIp } from "./rate-limit.server";

function setup(options: { limit: number; maxKeys?: number }) {
  let time = 0;
  const limiter = createRateLimiter({
    windowMs: 60_000,
    now: () => time,
    ...options,
  });
  return { limiter, advance: (ms: number) => (time += ms) };
}

describe("createRateLimiter", () => {
  test("blocks a key once it reaches the limit", () => {
    const { limiter, advance } = setup({ limit: 2 });
    expect(limiter.consume("a")).toEqual({ allowed: true });
    expect(limiter.consume("a")).toEqual({ allowed: true });
    advance(10_500);
    expect(limiter.consume("a")).toEqual({
      allowed: false,
      retryAfterSeconds: 50,
    });
    expect(limiter.consume("b")).toEqual({ allowed: true });
  });

  test("allows the key again when its window ends", () => {
    const { limiter, advance } = setup({ limit: 1 });
    limiter.consume("a");
    advance(59_999);
    // blocked attempts don't extend the window
    expect(limiter.consume("a")).toEqual({
      allowed: false,
      retryAfterSeconds: 1,
    });
    advance(1);
    expect(limiter.consume("a").allowed).toBe(true);
    expect(limiter.consume("a").allowed).toBe(false);
  });

  test("refunded attempts don't count", () => {
    const { limiter } = setup({ limit: 2 });
    for (let i = 0; i < 5; i++) {
      expect(limiter.consume("a").allowed).toBe(true);
      limiter.refund("a");
    }
    expect(limiter.size()).toBe(0);

    limiter.consume("a");
    limiter.consume("a");
    limiter.refund("a");
    expect(limiter.consume("a").allowed).toBe(true);
    expect(limiter.consume("a").allowed).toBe(false);
    limiter.refund("never-seen");
  });

  test("forgets expired keys", () => {
    const { limiter, advance } = setup({ limit: 1 });
    limiter.consume("a");
    advance(30_000);
    limiter.consume("b");
    advance(30_000);
    limiter.consume("c");
    expect(limiter.size()).toBe(2);
    expect(limiter.consume("b").allowed).toBe(false);
  });

  test("drops the oldest key rather than growing past maxKeys", () => {
    const { limiter } = setup({ limit: 1, maxKeys: 2 });
    limiter.consume("a");
    limiter.consume("b");
    limiter.consume("c");
    expect(limiter.size()).toBe(2);
    expect(limiter.consume("c").allowed).toBe(false);
    expect(limiter.consume("b").allowed).toBe(false);
    expect(limiter.consume("a").allowed).toBe(true);
  });
});

describe("getClientIp", () => {
  const ipFor = (headers: Record<string, string>) =>
    getClientIp({ headers: new Headers(headers) } as Request);

  test("prefers Fly-Client-IP, then the first X-Forwarded-For entry", () => {
    expect(
      ipFor({ "Fly-Client-IP": "1.1.1.1", "X-Forwarded-For": "2.2.2.2" })
    ).toBe("1.1.1.1");
    expect(ipFor({ "X-Forwarded-For": "2.2.2.2, 3.3.3.3" })).toBe("2.2.2.2");
    expect(ipFor({})).toBe("unknown");
  });
});
