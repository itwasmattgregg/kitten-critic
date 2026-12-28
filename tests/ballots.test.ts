import { expect, test } from "vitest";
import { createBallotBox, shuffled } from "../src/ballots";

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

test("remembers rulings across visits", () => {
  const storage = fakeStorage();
  const first = createBallotBox(storage);
  first.set("aaaaa", "yes");
  first.set("bbbbb", "no");
  first.set("ccccc", "skipped");

  const second = createBallotBox(storage);
  expect(second.has("aaaaa")).toBe(true);
  expect(second.has("zzzzz")).toBe(false);
  expect(second.count("yes")).toBe(1);
  expect(second.count("no")).toBe(1);

  second.forget("aaaaa");
  expect(createBallotBox(storage).has("aaaaa")).toBe(false);

  second.clear();
  expect(createBallotBox(storage).count("no")).toBe(0);
});

test("survives corrupt saved data", () => {
  for (const bad of ["{not json", "[1,2]", "null", '"text"']) {
    const box = createBallotBox(fakeStorage({ "kc.votes": bad }));
    expect(box.has("aaaaa")).toBe(false);
    box.set("aaaaa", "yes");
    expect(box.has("aaaaa")).toBe(true);
  }
});

test("keeps one shuffle seed per browser", () => {
  const storage = fakeStorage();
  const seed = createBallotBox(storage).seed();
  expect(seed).toBeGreaterThan(0);
  expect(createBallotBox(storage).seed()).toBe(seed);
});

test("shuffles deterministically without losing or changing items", () => {
  const items = Array.from({ length: 100 }, (_, i) => i);
  const a = shuffled(items, 42);
  expect(a).toEqual(shuffled(items, 42));
  expect(a).not.toEqual(items);
  expect(a).not.toEqual(shuffled(items, 43));
  expect([...a].sort((x, y) => x - y)).toEqual(items);
  expect(items[0]).toBe(0);
});
