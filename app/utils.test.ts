import { safeRedirect, validateEmail } from "./utils";

test("validateEmail returns false for non-emails", () => {
  expect(validateEmail(undefined)).toBe(false);
  expect(validateEmail(null)).toBe(false);
  expect(validateEmail("")).toBe(false);
  expect(validateEmail("not-an-email")).toBe(false);
  expect(validateEmail("n@")).toBe(false);
});

test("validateEmail returns true for emails", () => {
  expect(validateEmail("kody@example.com")).toBe(true);
});

test.each([
  "/",
  "/kittens",
  "/leaderboard?x=1",
  "/leaderboard?next=https://example.com#top",
])("safeRedirect allows %j", (to) => {
  expect(safeRedirect(to, "/default")).toBe(to);
});

test.each([
  undefined,
  null,
  "",
  "kittens",
  "https://evil.com",
  "mailto:a@evil.com",
  "//evil.com",
  "///evil.com",
  "//",
  "/\\evil.com",
  "\\\\evil.com",
  "/\t/evil.com",
  "/\n/evil.com",
  "/\r\\evil.com",
  "\t//evil.com",
  "/..//evil.com",
  "/.//evil.com",
  "/%2e%2e//evil.com",
  "/..\\\\evil.com",
])("safeRedirect rejects %j", (to) => {
  expect(safeRedirect(to, "/default")).toBe("/default");
});

test("safeRedirect falls back to / by default", () => {
  expect(safeRedirect("//evil.com")).toBe("/");
});
