# Kitten Critic

Hot or not, for kittens. One kitten at a time: drag right for yes, left for no, and see which ones make the leaderboard. No accounts.

## How it works

- **Three static pages**, built with [Vite](https://vite.dev) from plain HTML, CSS and TypeScript. There is no framework and no runtime dependency.
  - `/` is the landing page, with a practice round that records nothing.
  - `/kittens` is the voting screen: drag the card, use the buttons, or press the arrow keys.
  - `/leaderboard` shows the fifty kittens with the most yes votes.
- **A small [Cloudflare Worker](https://developers.cloudflare.com/workers/)** answers two API routes and serves the static files:
  - `POST /api/vote` with `{ "id": "<kitten id>", "up": true }` adds a vote and returns the kitten's totals.
  - `GET /api/leaderboard` returns the top fifty.
- **Vote counts live in [Cloudflare D1](https://developers.cloudflare.com/d1/)**, one row per kitten. The table is created automatically the first time it is needed, so there are no migrations to run.
- **Which kittens you have already judged is remembered in your browser** (`localStorage`). The server stores no cookies and nothing about visitors.
- **The kittens come from up to three places:**
  - a built-in snapshot of Imgur's r/kittens gallery, in [`data/kittens.json`](./data/kittens.json);
  - [Unsplash](https://unsplash.com) and [Pexels](https://www.pexels.com), if you give the Worker API keys for them (see [More kittens](#more-kittens-from-unsplash-and-pexels)). The Worker searches each for "kitten" four times a day and keeps the results in D1.

  - kittens that are **up for adoption right now**, from [RescueGroups.org](https://rescuegroups.org), if you give the Worker a key for it (see [Adoptable kittens](#adoptable-kittens)). They carry an "Adoptable" tag and a link to the rescue.

  Photos and videos are always loaded straight from the site they came from, and Unsplash and Pexels photos are shown with a credit to the photographer.

### Keeping votes honest

There are no accounts, so the aim is to stop casual abuse, not to be tamper-proof:

- Votes are only accepted for kittens the site itself is currently showing, so nothing a visitor sends decides what the leaderboard displays.
- Votes must come from the site's own pages (same-origin JSON requests).
- Each address is limited to 120 votes a minute (`ratelimits` in [`wrangler.jsonc`](./wrangler.jsonc)).
- A browser only shows each kitten once, but someone determined can still vote more than once for the same kitten.

## Development

You need Node 22 or newer.

```sh
npm install
```

```sh
npm run dev
```

This builds the site, rebuilds it when files change, and runs the Worker at <http://localhost:8787> with a local D1 database (kept in `.wrangler/`). Reload the page to see changes.

| Command             | What it does                                                                                                |
| ------------------- | ----------------------------------------------------------------------------------------------------------- |
| `npm run dev`       | Local site and Worker, rebuilding on change                                                                 |
| `npm run build`     | Build the static site into `dist/`                                                                          |
| `npm test`          | Unit tests ([Vitest](https://vitest.dev))                                                                   |
| `npm run test:e2e`  | Browser tests ([Playwright](https://playwright.dev)) against the real Worker and a throwaway local database |
| `npm run typecheck` | TypeScript                                                                                                  |
| `npm run lint`      | ESLint                                                                                                      |
| `npm run format`    | Prettier                                                                                                    |
| `npm run validate`  | All of the checks above                                                                                     |

The first time you run the browser tests, install the browser with `npx playwright install chromium`.

### Where things are

- pages: [`index.html`](./index.html), [`kittens.html`](./kittens.html), [`leaderboard.html`](./leaderboard.html), [`404.html`](./404.html), with the shared head, masthead and footer in [`src/partials/`](./src/partials)
- all styles: [`src/site.css`](./src/site.css)
- voting screen: [`src/vote.ts`](./src/vote.ts), card dragging in [`src/swipe.ts`](./src/swipe.ts), what the browser remembers in [`src/ballots.ts`](./src/ballots.ts)
- leaderboard page: [`src/leaderboard.ts`](./src/leaderboard.ts)
- API rules: [`worker/api.ts`](./worker/api.ts); D1 queries: [`worker/store.ts`](./worker/store.ts); Worker entry and schedule: [`worker/index.ts`](./worker/index.ts)
- Unsplash, Pexels and adoptable kittens: [`worker/sources/`](./worker/sources), saved by [`worker/catalog.ts`](./worker/catalog.ts); photographer credits: [`src/credits.ts`](./src/credits.ts)
- security headers and old-URL redirects: [`public/_headers`](./public/_headers), [`public/_redirects`](./public/_redirects)

### More kittens from Unsplash and Pexels

Both are optional and independent. Without a key, that source is simply skipped.

1. Get a free key from each: an Unsplash "Access Key" from <https://unsplash.com/developers>, and a Pexels API key from <https://www.pexels.com/api/>.
2. Store them as Worker secrets (never in the repository):

   ```sh
   npx wrangler secret put UNSPLASH_ACCESS_KEY
   ```

   ```sh
   npx wrangler secret put PEXELS_API_KEY
   ```

The new kittens appear within a minute or so of the next visit to the voting page, and are refreshed on a schedule after that (`triggers` in [`wrangler.jsonc`](./wrangler.jsonc)). Removing a secret removes that source's kittens at the next refresh.

For local development, put the same two names in a file called `.dev.vars` (it is git-ignored):

```
UNSPLASH_ACCESS_KEY=...
PEXELS_API_KEY=...
```

Both services have rules the site follows for you: photos are shown from their own servers, and each one carries a "Photo by … on Unsplash/Pexels" credit linking to the photographer. A new Unsplash key starts in "demo" mode (50 requests an hour), which is far more than the site uses.

### Adoptable kittens

With a RescueGroups.org API key, the site mixes in kittens that rescues currently have up for adoption. Each one shows an "Adoptable" tag on the corner of its photo, the rescue's name and town, and a "Meet …" link to its adoption listing, on both the voting card and the leaderboard.

They stay up to date on their own: the Worker re-fetches the list four times a day, asking only for cats listed as available and in the "Baby" age group. A kitten that has been adopted is gone from the pile and the leaderboard at the next refresh (its votes are kept but no longer shown).

1. Ask for a free key with the form at <https://rescuegroups.org/services/adoptable-pet-data-api/>. Their terms ask you to describe the site, give its public address, and say if AI tools were used to build it (they were). Keys that go unused for 90 days are switched off; the schedule keeps this one in use.
2. Store it as a Worker secret:

   ```sh
   npx wrangler secret put RESCUEGROUPS_API_KEY
   ```

For local development, add `RESCUEGROUPS_API_KEY=...` to `.dev.vars`.

RescueGroups' [terms](https://rescuegroups.org/api-terms-of-service/) are followed like this:

- Listings are refreshed at least daily (they are refreshed every six hours).
- The rescue's name is shown with every animal, linked to its website.
- If a rescue asks to be removed, add its RescueGroups organisation id to a comma-separated `ADOPTABLE_BLOCKED_ORGS` variable (`npx wrangler secret put ADOPTABLE_BLOCKED_ORGS`). Its kittens disappear at the next refresh.
- The key is a secret and the listing data is never committed to this repository.

### Refreshing the Imgur snapshot

The Imgur feed behind the snapshot stopped growing in 2025. If it ever changes, regenerate the list with your own [Imgur API client ID](https://api.imgur.com/oauth2/addclient) and commit the result:

```sh
IMGUR_CLIENT_ID=<your client id> npm run refresh-kittens
```

The script leaves out albums, anything Imgur marks as NSFW, and videos over 8 MB.

## Deployment

The site runs on Cloudflare's free plan.

### First deploy

Do the first deploy from your own machine. It opens a browser to log in to Cloudflare, creates the D1 database, and writes the database's id into `wrangler.jsonc`.

```sh
npm run deploy
```

Then commit the changed `wrangler.jsonc`, so later deploys use the same database.

The site is now live at the `workers.dev` address Wrangler prints. To use your own domain, add it under the Worker's **Settings > Domains & Routes** in the Cloudflare dashboard.

### Later deploys

Either run `npm run deploy` again, or let it happen on every push to `main` in one of two ways:

- **GitHub Actions** (already set up in [`.github/workflows/ci.yml`](./.github/workflows/ci.yml)): add two repository secrets, `CLOUDFLARE_API_TOKEN` (create one with the "Edit Cloudflare Workers" template and add D1 edit permission) and `CLOUDFLARE_ACCOUNT_ID`. Without them the deploy job does nothing.
- **Workers Builds**: connect this repository under the Worker's **Settings > Builds** in the Cloudflare dashboard, with `npm run build` as the build command.

Use one or the other, not both.

### Free plan limits worth knowing

- Workers: 100,000 requests a day. Page views of the static files don't count towards that; votes and leaderboard loads do.
- D1: 100,000 rows written a day, which is 100,000 votes.

## Credits

Typeface: [Fraunces](https://github.com/undercasetype/Fraunces), under the SIL Open Font License ([`public/fonts/OFL.txt`](./public/fonts/OFL.txt)). Kittens courtesy of the people who posted them to r/kittens on Imgur.
