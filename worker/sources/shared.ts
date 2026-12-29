import type { Kitten } from "../../src/kittens";

export type Fetch = typeof fetch;

/** A place kittens are fetched from. */
export type SourceLoader<Env> = {
  name: string;
  /** Whether this source's API key is set. */
  enabled(env: Env): boolean;
  load(env: Env, fetcher: Fetch): Promise<Kitten[]>;
};

const MAX_TITLE_LENGTH = 140;

export function cleanTitle(text: unknown, fallback = "") {
  if (typeof text !== "string") return fallback;
  const title = text.replace(/\s+/g, " ").trim().slice(0, MAX_TITLE_LENGTH);
  if (!title) return fallback;
  return title.charAt(0).toUpperCase() + title.slice(1);
}

/** Parses an https URL on one of the allowed hosts, or returns null. */
export function httpsUrl(value: unknown, hosts: readonly string[]) {
  if (typeof value !== "string" || value.length > 2000) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return null;
    const ok = hosts.some(
      (host) => url.hostname === host || url.hostname.endsWith(`.${host}`),
    );
    return ok ? url : null;
  } catch {
    return null;
  }
}

export async function getJson(
  fetcher: Fetch,
  url: string,
  init: RequestInit,
): Promise<unknown> {
  const response = await fetcher(url, {
    ...init,
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new Error(`${new URL(url).hostname} responded ${response.status}`);
  }
  return response.json();
}
