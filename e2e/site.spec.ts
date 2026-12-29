import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { readFileSync } from "node:fs";

const photo = readFileSync(
  new URL("../public/images/landing/kitten-a-320.jpg", import.meta.url),
);

/** Serve a local photo for every Imgur request, so tests don't need Imgur. */
async function stubImgur(page: Page) {
  for (const host of [
    "i.imgur.com",
    "images.unsplash.com",
    "images.pexels.com",
  ]) {
    await page.route(`https://${host}/**`, (route) =>
      route.fulfill({ body: photo, contentType: "image/jpeg" }),
    );
  }
}

function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  return errors;
}

test.beforeEach(async ({ page }) => {
  await stubImgur(page);
});

test("landing page leads straight to the kittens, with no accounts", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await page.goto("/");

  await expect(page).toHaveTitle("Kitten Critic");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Somebody has to judge the kittens.",
  );
  await expect(page.getByRole("link", { name: /sign up|log in/i })).toHaveCount(
    0,
  );

  // the practice round works with the keyboard and records nothing
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/")) requests.push(request.url());
  });
  await page.getByRole("button", { name: "Yes to exhibit A" }).press("Enter");
  await page.getByRole("button", { name: "No to exhibit B" }).press("Enter");
  await page.getByRole("button", { name: "Yes to exhibit C" }).press("Enter");
  await expect(page.getByText("Docket cleared.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Deal again" })).toBeFocused();
  expect(requests).toEqual([]);

  await page.getByRole("link", { name: "Vote on kittens" }).click();
  await expect(page).toHaveURL(/\/kittens$/);
  await expect(page.getByRole("button", { name: "Vote yes" })).toBeEnabled();
  expect(errors).toEqual([]);
});

test("votes are counted, remembered in the browser and shown on the leaderboard", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await page.goto("/kittens");

  const progress = page.locator("[data-progress]");
  const status = page.locator("[data-status]");
  await expect(progress).toHaveText(/^\d+ to go$/);
  const total = parseInt((await progress.textContent())!);
  const firstTitle = await page
    .locator('.kc-card[data-pos="0"] img, .kc-card[data-pos="0"] video')
    .first()
    .evaluate((el) => el.getAttribute("alt") ?? el.getAttribute("aria-label"));

  await page.getByRole("button", { name: "Vote yes" }).click();
  await expect(status).toHaveText(
    /^Yes\. (You're the first|\d+ of \d+ critics agree)/,
  );

  await page.keyboard.press("ArrowLeft");
  await expect(status).toHaveText(/^No\. /);
  await page.keyboard.press("ArrowRight");
  await expect(status).toHaveText(/^Yes\. /);
  await expect(page.locator("[data-tally]")).toHaveText("2 yes · 1 no");

  // Three kittens are gone from the pile. (Stubbed videos can't play, and a
  // kitten whose media fails is dropped without a vote, so it may be more.)
  const left = parseInt((await progress.textContent())!);
  expect(left).toBeLessThanOrEqual(total - 3);

  // the browser remembers: a reload doesn't bring those kittens back
  await page.reload();
  await expect(page.locator("[data-tally]")).toHaveText("2 yes · 1 no");
  expect(parseInt((await progress.textContent())!)).toBeLessThanOrEqual(left);

  await page.getByRole("link", { name: "Leaderboard" }).first().click();
  await expect(page).toHaveURL(/\/leaderboard$/);
  const tiles = page.locator(".kc-rank");
  await expect(tiles.first()).toBeVisible();
  expect(await tiles.count()).toBeGreaterThanOrEqual(2);
  await expect(
    page.locator(".kc-rank-title", { hasText: firstTitle! }).first(),
  ).toBeVisible();
  await expect(tiles.first().locator(".kc-rank-votes")).toContainText("yes");
  expect(errors).toEqual([]);
});

test("dragging a card casts a vote", async ({ page }) => {
  await page.goto("/kittens");
  // Stubbed videos can't play and are dropped from the pile as they fail, so
  // let the pile settle before picking up the top card.
  await page.waitForLoadState("networkidle");
  const card = page.locator('.kc-card[data-pos="0"]');
  await expect(card).toBeVisible();
  const box = (await card.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;

  // a short drag springs back and doesn't vote
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 40, y, { steps: 4 });
  await page.mouse.up();
  await expect(page.locator("[data-status]")).toHaveText("");

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 180, y, { steps: 8 });
  await page.mouse.up();
  await expect(page.locator("[data-status]")).toHaveText(/^No\. /);
});

test("the API only takes votes for known kittens from this site", async ({
  request,
  baseURL,
}) => {
  const unknown = await request.post("/api/vote", {
    data: { id: "notakitten", up: true },
  });
  expect(unknown.status()).toBe(404);

  const elsewhere = await request.post("/api/vote", {
    data: { id: "notakitten", up: true },
    headers: { Origin: "https://evil.example" },
  });
  expect(elsewhere.status()).toBe(403);

  const board = await request.get("/api/leaderboard");
  expect(board.ok()).toBe(true);
  const { kittens } = await board.json();
  expect(Array.isArray(kittens)).toBe(true);
  for (const kitten of kittens) expect(kitten.up).toBeGreaterThan(0);

  expect((await request.get("/healthcheck")).status()).toBe(200);
  expect(baseURL).toBeTruthy();
});

test("old account links, unknown pages and security headers", async ({
  page,
  request,
}) => {
  for (const path of ["/login", "/join"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/kittens$/);
  }

  const missing = await page.goto("/definitely-not-a-page");
  expect(missing?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Page not found.",
  );

  const home = await request.get("/");
  const headers = home.headers();
  expect(headers["content-security-policy"]).toContain(
    "frame-ancestors 'none'",
  );
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["x-content-type-options"]).toBe("nosniff");
});

test("no page scrolls sideways", async ({ page }) => {
  for (const path of ["/", "/kittens", "/leaderboard"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});

test("kittens from Unsplash and Pexels join the pile, credited to their photographers", async ({
  page,
  request,
}) => {
  const errors = trackErrors(page);

  // The first request starts a background fetch from the (stand-in) APIs.
  await expect
    .poll(
      async () => {
        const { kittens } = await (await request.get("/api/kittens")).json();
        return kittens.map((k: { id: string }) => k.id).sort();
      },
      { timeout: 15_000 },
    )
    .toEqual([
      "a_10011",
      "a_10012",
      "p_1170986",
      "u_LBI7cgq3pbM",
      "u_Tn8DLxwuDMA",
    ]);

  // Vote for one directly, then find it on the leaderboard with its credit.
  const vote = await request.post("/api/vote", {
    data: { id: "u_LBI7cgq3pbM", up: true },
  });
  expect(vote.status()).toBe(200);

  await page.goto("/leaderboard");
  const tile = page.locator(".kc-rank", {
    hasText: "Orange tabby kitten on brown wooden table",
  });
  await expect(tile).toBeVisible();
  await expect(tile.getByRole("link", { name: "Kim Davies" })).toHaveAttribute(
    "href",
    "https://unsplash.com/@kimdavies?utm_source=kitten_critic&utm_medium=referral",
  );
  await expect(
    tile.getByRole("link", { name: "Unsplash", exact: true }),
  ).toHaveAttribute(
    "href",
    /^https:\/\/unsplash\.com\/\?utm_source=kitten_critic/,
  );
  await expect(tile.locator("img")).toHaveAttribute(
    "src",
    /^https:\/\/images\.unsplash\.com\/.*ixid=/,
  );

  // On the voting screen they are in the pile. With every built-in kitten
  // already judged, the three fetched ones are all that is left.
  const builtIn = (
    await import("../data/kittens.json", { with: { type: "json" } })
  ).default;
  await page.evaluate(
    (ids) => {
      const votes: Record<string, string> = {};
      for (const id of ids) votes[id] = "skipped";
      localStorage.setItem("kc.votes", JSON.stringify(votes));
    },
    builtIn.map((k) => k.id),
  );
  await page.goto("/kittens");
  await expect(page.locator("[data-progress]")).toHaveText("5 to go");
  const credit = page.locator('.kc-card[data-pos="0"] .kc-credit');
  await expect(credit).toHaveText(
    /^(Photo by .+ on (Unsplash|Pexels)|Up for adoption from Happy Paws Rescue in .+\. Meet .+)$/,
  );
  await expect(credit.getByRole("link")).toHaveCount(2);

  await page.getByRole("button", { name: "Vote yes" }).click();
  await expect(page.locator("[data-status]")).toHaveText(/^Yes\. /);
  await expect(page.locator("[data-progress]")).toHaveText("4 to go");
  expect(errors).toEqual([]);
});

test("adoptable kittens carry an Adoptable tag and the rescue to contact", async ({
  page,
  request,
}) => {
  const errors = trackErrors(page);
  await expect
    .poll(
      async () => {
        const { kittens } = await (await request.get("/api/kittens")).json();
        return kittens.filter((k: { adoptable?: unknown }) => k.adoptable)
          .length;
      },
      { timeout: 15_000 },
    )
    .toBe(2); // the blocked rescue's kitten is left out

  expect(
    (
      await request.post("/api/vote", { data: { id: "a_10011", up: true } })
    ).status(),
  ).toBe(200);
  // a kitten from the blocked rescue can't be voted on
  expect(
    (
      await request.post("/api/vote", { data: { id: "a_10013", up: true } })
    ).status(),
  ).toBe(404);

  // Leaderboard: tagged, credited to the rescue, linked to the listing.
  await page.goto("/leaderboard");
  const tile = page.locator(".kc-rank", { hasText: "Biscuit" });
  await expect(tile.locator(".kc-adoptable")).toHaveText("Adoptable");
  await expect(
    tile.getByRole("link", { name: "Happy Paws Rescue" }),
  ).toHaveAttribute("href", "https://happypaws.example/");
  await expect(
    tile.getByRole("link", { name: "Meet Biscuit" }),
  ).toHaveAttribute("href", "https://happypaws.example/adopt/biscuit");
  // other kittens are not tagged
  await request.post("/api/vote", { data: { id: "p_1170986", up: true } });
  await page.reload();
  await expect(
    page
      .locator(".kc-rank", { hasText: "Grey kitten on floor" })
      .locator(".kc-adoptable"),
  ).toHaveCount(0);

  // Voting screen: with only the adoptable kittens left, the tag is on the card.
  const builtIn = (
    await import("../data/kittens.json", { with: { type: "json" } })
  ).default;
  await page.evaluate(
    (ids) => {
      const votes: Record<string, string> = {};
      for (const id of ids) votes[id] = "skipped";
      localStorage.setItem("kc.votes", JSON.stringify(votes));
    },
    [
      ...builtIn.map((k) => k.id),
      "p_1170986",
      "u_LBI7cgq3pbM",
      "u_Tn8DLxwuDMA",
    ],
  );
  await page.goto("/kittens");
  await expect(page.locator("[data-progress]")).toHaveText("2 to go");
  const card = page.locator('.kc-card[data-pos="0"]');
  await expect(card.locator(".kc-adoptable")).toBeVisible();
  await expect(card.locator(".kc-credit")).toContainText(
    "Up for adoption from Happy Paws Rescue",
  );
  expect(errors).toEqual([]);
});
