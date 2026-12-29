import type { Kitten } from "../src/kittens";
import type { Fetch, SourceLoader } from "./sources/shared";

const CREATE_TABLE = `CREATE TABLE IF NOT EXISTS catalog (
  source TEXT PRIMARY KEY,
  kittens TEXT NOT NULL,
  updated_at INTEGER NOT NULL
) WITHOUT ROWID`;

/** How long a Worker instance trusts its copy before re-reading D1. */
const MEMO_MS = 5 * 60 * 1000;
/** A source that hasn't been refreshed for this long is fetched on demand. */
export const STALE_MS = 12 * 60 * 60 * 1000;

type Row = { source: string; kittens: string; updated_at: number };
export type Catalog = {
  /** Kittens from the fetched sources, in a stable order. */
  kittens: Kitten[];
  byId: Map<string, Kitten>;
  updatedAt: Map<string, number>;
};

let memo: { at: number; catalog: Catalog } | undefined;

/** For tests: forget the in-memory copy. */
export function resetCatalogMemo() {
  memo = undefined;
}

async function withTable<T>(db: D1Database, run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (!String(error).includes("no such table")) throw error;
    await db.prepare(CREATE_TABLE).run();
    return run();
  }
}

/**
 * The kittens fetched from outside sources, as last saved in D1. Kept in
 * memory for a few minutes so most requests don't touch the database.
 */
export async function readCatalog(
  db: D1Database,
  now = Date.now(),
): Promise<Catalog> {
  if (memo && now - memo.at < MEMO_MS) return memo.catalog;

  const { results } = await withTable(db, () =>
    db
      .prepare(
        "SELECT source, kittens, updated_at FROM catalog ORDER BY source",
      )
      .all<Row>(),
  );

  const catalog: Catalog = {
    kittens: [],
    byId: new Map(),
    updatedAt: new Map(),
  };
  for (const row of results) {
    catalog.updatedAt.set(row.source, row.updated_at);
    let kittens: Kitten[];
    try {
      kittens = JSON.parse(row.kittens) as Kitten[];
    } catch {
      continue;
    }
    for (const kitten of kittens) {
      if (catalog.byId.has(kitten.id)) continue;
      catalog.byId.set(kitten.id, kitten);
      catalog.kittens.push(kitten);
    }
  }

  memo = { at: now, catalog };
  return catalog;
}

/**
 * Fetches every configured source and saves what it returns. A source that
 * fails keeps its previous list; one that isn't configured is removed.
 */
export async function refreshCatalog<Env>(
  db: D1Database,
  env: Env,
  sources: readonly SourceLoader<Env>[],
  fetcher: Fetch = fetch,
  now = Date.now(),
): Promise<Record<string, number | "failed" | "off">> {
  const outcome: Record<string, number | "failed" | "off"> = {};

  for (const source of sources) {
    try {
      if (!source.enabled(env)) {
        outcome[source.name] = "off";
        await withTable(db, () =>
          db
            .prepare("DELETE FROM catalog WHERE source = ?1")
            .bind(source.name)
            .run(),
        );
        continue;
      }
      const kittens = await source.load(env, fetcher);
      outcome[source.name] = kittens.length;
      await withTable(db, () =>
        db
          .prepare(
            `INSERT INTO catalog (source, kittens, updated_at) VALUES (?1, ?2, ?3)
             ON CONFLICT (source) DO UPDATE SET
               kittens = excluded.kittens,
               updated_at = excluded.updated_at`,
          )
          .bind(source.name, JSON.stringify(kittens), now)
          .run(),
      );
    } catch (error) {
      outcome[source.name] = "failed";
      console.error(`Could not refresh ${source.name}`, error);
    }
  }

  memo = undefined;
  return outcome;
}

/** True when a configured source has never been fetched, or not for a while. */
export function needsRefresh<Env>(
  catalog: Catalog,
  env: Env,
  sources: readonly SourceLoader<Env>[],
  now = Date.now(),
) {
  return sources.some((source) => {
    if (!source.enabled(env)) return false;
    const updated = catalog.updatedAt.get(source.name);
    return updated === undefined || now - updated > STALE_MS;
  });
}
