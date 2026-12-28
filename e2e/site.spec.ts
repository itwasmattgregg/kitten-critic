import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { readFileSync } from "node:fs";

const photo = readFileSync(
  new URL("../public/images/landing/kitten-a-320.jpg", import.meta.url),
);

/** Serve a local photo for every Imgur request, so tests don't need Imgur. */
async function stubImgur(page: Page) {
  await page.route("https://i.imgur.com/**", (route) =>
    route.fulfill({ body: photo, contentType: "image/jpeg" }),
  );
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
