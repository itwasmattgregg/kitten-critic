// A stand-in for the Unsplash and Pexels APIs, so browser tests can run the
// real Worker without real keys. playwright.config.ts starts it and points the
// Worker at it with the *_API_BASE variables.
import { createServer } from "node:http";
import { pexelsPage, unsplashPage } from "./fixtures.mjs";

const PORT = Number(process.env.MOCK_PORT ?? 8798);

createServer((request, response) => {
  const url = new URL(request.url ?? "/", `http://localhost:${PORT}`);
  const reply = (status, body) => {
    response.writeHead(status, { "Content-Type": "application/json" });
    response.end(JSON.stringify(body));
  };

  if (url.pathname === "/ready") return reply(200, { ok: true });

  if (url.pathname === "/unsplash/search/photos") {
    if (request.headers.authorization !== "Client-ID test-unsplash-key") {
      return reply(401, {
        errors: ["OAuth error: The access token is invalid"],
      });
    }
    return reply(
      200,
      url.searchParams.get("page") === "1" ? unsplashPage : { results: [] },
    );
  }

  if (url.pathname === "/pexels/v1/search") {
    if (request.headers.authorization !== "test-pexels-key") {
      return reply(401, { error: "Unauthorized" });
    }
    return reply(200, pexelsPage);
  }

  reply(404, { error: "not found" });
}).listen(PORT, () => console.log(`Mock APIs on http://localhost:${PORT}`));
