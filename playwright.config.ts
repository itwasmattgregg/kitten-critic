import { defineConfig, devices } from "@playwright/test";

const PORT = 8799;
const MOCK_PORT = 8798;
const mock = `http://localhost:${MOCK_PORT}`;

// The Worker is given test keys and pointed at the stand-in API server.
const vars = [
  "UNSPLASH_ACCESS_KEY:test-unsplash-key",
  `UNSPLASH_API_BASE:${mock}/unsplash`,
  "PEXELS_API_KEY:test-pexels-key",
  `PEXELS_API_BASE:${mock}/pexels`,
  "RESCUEGROUPS_API_KEY:test-rescuegroups-key",
  `RESCUEGROUPS_API_BASE:${mock}/rescuegroups`,
  "ADOPTABLE_BLOCKED_ORGS:9999",
]
  .map((pair) => `--var ${pair}`)
  .join(" ");

export default defineConfig({
  testDir: "e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "off",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"] } },
  ],
  webServer: [
    {
      command: "node e2e/mock-apis.mjs",
      env: { MOCK_PORT: String(MOCK_PORT) },
      url: `${mock}/ready`,
      reuseExistingServer: false,
    },
    // The real Worker, with a throwaway local database, serving the built site.
    {
      command: `rm -rf .wrangler/e2e && npm run build && wrangler dev --port ${PORT} --persist-to .wrangler/e2e ${vars}`,
      url: `http://localhost:${PORT}/healthcheck`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
