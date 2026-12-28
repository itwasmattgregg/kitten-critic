# Kitten Critic

Hot or not, for kittens. Sign up, vote kittens up or down one at a time, and see which ones come out on top.

## Features

- `/`: the public landing page.
- `/join` and `/login`: sign up or log in with an email and password.
- `/kittens`: vote on one kitten at a time, by dragging the card left or right or by using the buttons. The images and videos come from the past week of Imgur's r/kittens gallery and are fetched on the server. Requires login.
- `/leaderboard`: the 50 most-upvoted kittens. Requires login.
- `/logout`: logs you out (POST only).
- `/healthcheck`: used by Fly to check that the app is up.

## What's in the stack

- [Remix](https://remix.run) and [React](https://reactjs.org)
- [Fly app deployment](https://fly.io) with [Docker](https://www.docker.com/)
- Production-ready [SQLite Database](https://sqlite.org)
- Healthcheck endpoint for [Fly backups region fallbacks](https://fly.io/docs/reference/configuration/#services-http_checks)
- [GitHub Actions](https://github.com/features/actions) for deploy on merge to production and staging environments
- Email/Password Authentication with [cookie-based sessions](https://remix.run/docs/en/v1/api/remix#createcookiesessionstorage)
- Database ORM with [Prisma](https://prisma.io)
- Styling with [Tailwind](https://tailwindcss.com/)
- End-to-end testing with [Cypress](https://cypress.io)
- Local third party request mocking with [MSW](https://mswjs.io)
- Unit testing with [Vitest](https://vitest.dev) and [Testing Library](https://testing-library.com)
- Code formatting with [Prettier](https://prettier.io)
- Linting with [ESLint](https://eslint.org)
- Static Types with [TypeScript](https://typescriptlang.org)

This project was bootstrapped from the [Remix Indie Stack](https://github.com/remix-run/indie-stack).

## Development

- Create your `.env` file:

  ```sh
  cp .env.example .env
  ```

- Install dependencies:

  ```sh
  npm install
  ```

- Set up and seed the database:

  ```sh
  npm run setup
  ```

- Start the dev server:

  ```sh
  npm run dev
  ```

This starts the app in development mode at <http://localhost:3000>, rebuilding assets on file changes.

The database seed script creates a user you can log in with:

- Email: `rachel@remix.run`
- Password: `racheliscool`

### Environment variables

| Variable          | Required | Description                                                                                                                             |
| ----------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`    | Yes      | Location of the SQLite database. The `Dockerfile` sets this for deployed apps.                                                          |
| `SESSION_SECRET`  | Yes      | Secret used to sign session cookies.                                                                                                    |
| `IMGUR_CLIENT_ID` | No       | Imgur API client ID, used on the server to fetch kittens. Falls back to a built-in default when unset; setting your own is recommended. |

### Relevant code

- creating users, and verifying logins [./app/models/user.server.ts](./app/models/user.server.ts)
- saving votes, and querying the leaderboard [./app/models/vote.server.ts](./app/models/vote.server.ts)
- user sessions, and verifying them [./app/session.server.ts](./app/session.server.ts)
- the voting page [./app/routes/kittens.tsx](./app/routes/kittens.tsx)
- the leaderboard page [./app/routes/leaderboard.tsx](./app/routes/leaderboard.tsx)
- fetching and filtering kittens from Imgur [./app/imgur.server.ts](./app/imgur.server.ts)
- which URLs may be stored and shown, and image/video detection [./app/media.ts](./app/media.ts)
- login and sign-up rate limits [./app/rate-limit.server.ts](./app/rate-limit.server.ts)
- response security headers [./app/entry.server.tsx](./app/entry.server.tsx)
- the database schema [./prisma/schema.prisma](./prisma/schema.prisma)

## Deployment

The GitHub Actions workflow in [.github/workflows/deploy.yml](./.github/workflows/deploy.yml) automatically deploys the app to production and staging environments.

Prior to your first deployment, you'll need to do a few things:

- [Install Fly](https://fly.io/docs/getting-started/installing-flyctl/)

- Sign up and log in to Fly

  ```sh
  fly auth signup
  ```

  > **Note:** If you have more than one Fly account, ensure that you are signed into the same account in the Fly CLI as you are in the browser. In your terminal, run `fly auth whoami` and ensure the email matches the Fly account signed into the browser.

- Create two apps on Fly, one for staging and one for production:

  ```sh
  fly create kitten-critic-cc68
  fly create kitten-critic-cc68-staging
  ```

- Add a `FLY_API_TOKEN` to your GitHub repo. To do this, go to your user settings on Fly and create a new [token](https://web.fly.io/user/personal_access_tokens/new), then add it to [your repo secrets](https://docs.github.com/en/actions/security-guides/encrypted-secrets) with the name `FLY_API_TOKEN`.

- Add a `SESSION_SECRET` to your fly app secrets, to do this you can run the following commands:

  ```sh
  fly secrets set SESSION_SECRET=$(openssl rand -hex 32) --app kitten-critic-cc68
  fly secrets set SESSION_SECRET=$(openssl rand -hex 32) --app kitten-critic-cc68-staging
  ```

  If you don't have openssl installed, you can also use [1password](https://1password.com/generate-password) to generate a random secret, just replace `$(openssl rand -hex 32)` with the generated secret.

- Optionally (but recommended), set your own Imgur API client ID:

  ```sh
  fly secrets set IMGUR_CLIENT_ID=<YOUR_CLIENT_ID> --app kitten-critic-cc68
  fly secrets set IMGUR_CLIENT_ID=<YOUR_CLIENT_ID> --app kitten-critic-cc68-staging
  ```

- Create a persistent volume for the sqlite database for both your staging and production environments. Run the following:

  ```sh
  fly volumes create data --size 1 --app kitten-critic-cc68
  fly volumes create data --size 1 --app kitten-critic-cc68-staging
  ```

Once everything is set up, every commit to the `main` branch will trigger a deployment to the production environment, and every commit to the `dev` branch will trigger a deployment to the staging environment.

### Connecting to your database

The sqlite database lives at `/data/sqlite.db` in your deployed application. You can connect to the live database by running `fly ssh console -C database-cli`.

### Getting Help with Deployment

If you run into any issues deploying to Fly, make sure you've followed all of the steps above and if you have, then post as many details about your deployment (including your app name) to [the Fly support community](https://community.fly.io). They're normally pretty responsive over there and hopefully can help resolve any of your deployment issues and questions.

## GitHub Actions

We use GitHub Actions for continuous integration and deployment. Anything that gets into the `main` branch will be deployed to production after running tests/build/etc. Anything in the `dev` branch will be deployed to staging.

## Testing

### Cypress

We use Cypress for our End-to-End tests in this project. You'll find those in the `cypress` directory. As you make changes, add to an existing file or create a new file in the `cypress/e2e` directory to test your changes.

We use [`@testing-library/cypress`](https://testing-library.com/cypress) for selecting elements on the page semantically.

To run these tests in development, run `npm run test:e2e:dev` which will start the dev server for the app as well as the Cypress client.

We have a utility for testing authenticated features without having to go through the login flow:

```ts
cy.login();
// you are now logged in as a new user
```

We also have a utility to auto-delete the user at the end of your test. Just make sure to add this in each test file:

```ts
afterEach(() => {
  cy.cleanupUser();
});
```

That way, we can keep your local db clean and keep your tests isolated from one another.

### Vitest

For lower level tests of utilities and individual components, we use `vitest`. We have DOM-specific assertion helpers via [`@testing-library/jest-dom`](https://testing-library.com/jest-dom).

### Type Checking

This project uses TypeScript. It's recommended to get TypeScript set up for your editor to get a really great in-editor experience with type checking and auto-complete. To run type checking across the whole project, run `npm run typecheck`.

### Linting

This project uses ESLint for linting. That is configured in `.eslintrc.js`.

### Formatting

We use [Prettier](https://prettier.io/) for auto-formatting in this project. It's recommended to install an editor plugin (like the [VSCode Prettier plugin](https://marketplace.visualstudio.com/items?itemName=esbenp.prettier-vscode)) to get auto-formatting on save. There's also a `npm run format` script you can run to format all files in the project.
