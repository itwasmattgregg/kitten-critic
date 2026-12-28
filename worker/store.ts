import type { Tally, TallyStore } from "./api";

const CREATE_TABLE = `CREATE TABLE IF NOT EXISTS tallies (
  id TEXT PRIMARY KEY,
  up INTEGER NOT NULL DEFAULT 0,
  down INTEGER NOT NULL DEFAULT 0
) WITHOUT ROWID`;

/**
 * Vote counts in D1: one row per kitten, incremented in a single statement so
 * simultaneous votes can't overwrite each other.
 */
export function createD1Store(db: D1Database): TallyStore {
  // The table is created the first time it turns out to be missing, so a
  // fresh database needs no manual setup or migration step.
  async function withTable<T>(run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (error) {
      if (!String(error).includes("no such table")) throw error;
      await db.prepare(CREATE_TABLE).run();
      return run();
    }
  }

  return {
    record(id, up) {
      return withTable(async () => {
        const row = await db
          .prepare(
            `INSERT INTO tallies (id, up, down) VALUES (?1, ?2, ?3)
             ON CONFLICT (id) DO UPDATE SET
               up = up + excluded.up,
               down = down + excluded.down
             RETURNING up, down`,
          )
          .bind(id, up ? 1 : 0, up ? 0 : 1)
          .first<Tally>();
        if (!row) throw new Error("Vote was not recorded");
        return row;
      });
    },

    top(limit) {
      return withTable(async () => {
        const { results } = await db
          .prepare(
            `SELECT id, up, down FROM tallies
             WHERE up > 0
             ORDER BY up DESC, down ASC, id ASC
             LIMIT ?1`,
          )
          .bind(limit)
          .all<{ id: string } & Tally>();
        return results;
      });
    },
  };
}
