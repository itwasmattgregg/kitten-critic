import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vitest/config";
import type { Plugin } from "vite";

/**
 * The pages share a <head>, masthead and footer. This swaps
 * `<!-- include: name -->` for src/partials/name.html at build time, and
 * `<!-- include: masthead current=kittens -->` also marks that nav link as the
 * current page.
 */
function includePartials(): Plugin {
  return {
    name: "include-partials",
    transformIndexHtml: {
      order: "pre",
      handler(html) {
        return html.replace(
          /<!-- include: ([\w-]+)(?: current=([\w-]+))? -->/g,
          (_match, name: string, current?: string) => {
            const partial = readFileSync(
              resolve(import.meta.dirname, `src/partials/${name}.html`),
              "utf8",
            ).trimEnd();
            return current
              ? partial.replace(
                  `data-nav="${current}"`,
                  `data-nav="${current}" aria-current="page"`,
                )
              : partial;
          },
        );
      },
    },
  };
}

export default defineConfig({
  plugins: [includePartials()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    modulePreload: { polyfill: false },
    rollupOptions: {
      input: {
        home: resolve(import.meta.dirname, "index.html"),
        kittens: resolve(import.meta.dirname, "kittens.html"),
        leaderboard: resolve(import.meta.dirname, "leaderboard.html"),
        notFound: resolve(import.meta.dirname, "404.html"),
      },
    },
  },
  test: {
    include: ["tests/**/*.test.ts"],
  },
});
