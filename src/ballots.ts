/**
 * What this browser has already ruled on. It lives in localStorage, so there
 * are no accounts and nothing identifying is sent to the server.
 */
export type Ruling = "yes" | "no" | "skipped";

const VOTES_KEY = "kc.votes";
const SEED_KEY = "kc.seed";

type Storage = Pick<globalThis.Storage, "getItem" | "setItem" | "removeItem">;

function safeStorage(): Storage {
  try {
    const probe = "kc.probe";
    localStorage.setItem(probe, "1");
    localStorage.removeItem(probe);
    return localStorage;
  } catch {
    // private browsing or storage turned off: remember for this visit only
    const memory = new Map<string, string>();
    return {
      getItem: (key) => memory.get(key) ?? null,
      setItem: (key, value) => void memory.set(key, value),
      removeItem: (key) => void memory.delete(key),
    };
  }
}

export function createBallotBox(storage: Storage = safeStorage()) {
  let rulings: Record<string, Ruling> = {};
  try {
    const saved: unknown = JSON.parse(storage.getItem(VOTES_KEY) ?? "{}");
    if (saved && typeof saved === "object" && !Array.isArray(saved)) {
      rulings = saved as Record<string, Ruling>;
    }
  } catch {
    // unreadable data: start again
  }

  const save = () => {
    try {
      storage.setItem(VOTES_KEY, JSON.stringify(rulings));
    } catch {
      // storage is full; carry on with what's in memory
    }
  };

  return {
    has: (id: string) => id in rulings,
    set(id: string, ruling: Ruling) {
      rulings[id] = ruling;
      save();
    },
    forget(id: string) {
      delete rulings[id];
      save();
    },
    count(ruling: Ruling) {
      return Object.values(rulings).filter((r) => r === ruling).length;
    },
    clear() {
      rulings = {};
      storage.removeItem(VOTES_KEY);
    },
    /** A per-browser number, so everyone gets the kittens in a different order. */
    seed() {
      let seed = Number(storage.getItem(SEED_KEY));
      if (!Number.isInteger(seed) || seed <= 0) {
        seed = Math.floor(Math.random() * 2 ** 31) + 1;
        try {
          storage.setItem(SEED_KEY, String(seed));
        } catch {
          // fine: the order just won't be remembered
        }
      }
      return seed;
    },
  };
}

/** Deterministic shuffle (mulberry32 + Fisher-Yates); doesn't modify `items`. */
export function shuffled<T>(items: readonly T[], seed: number): T[] {
  let state = seed >>> 0;
  const random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}
