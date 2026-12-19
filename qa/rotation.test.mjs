import { test } from "node:test";
import assert from "node:assert/strict";
import {
  alternativeFor,
  blankWeek,
  collectionIds,
  decodeWeek,
  encodeWeek,
  fillWeek,
  swapDays,
} from "../rotation.ts";

test("Only favorites and shelf members, deduplicated, can fill open days", () => {
  const pool = collectionIds([0, 2, 3], [{ ids: [3, 0, 4] }]);
  assert.deepEqual(pool, [0, 2, 3, 4]);
  const days = fillWeek(blankWeek(), pool);
  assert.deepEqual(days, [0, 2, 3, 4, 0, 2, 3]);
  assert.deepEqual(decodeWeek(encodeWeek(days)), days);
  assert.deepEqual(fillWeek(blankWeek(), []), blankWeek());
  assert.equal(alternativeFor(days, 0, [0]), -1);
  assert.deepEqual(fillWeek(blankWeek(), [2]), Array(7).fill(2));
});
test("Avoid adjacent repeats before balancing use, preserve unavailable days", () => {
  const days = [1, -1, 0, -1, 10, 0, 2];
  assert.equal(alternativeFor(days, 1, [0, 1, 2]), 2);
  const next = fillWeek(days, [0, 1, 2]);
  assert.equal(next[4], 10);
  assert.equal(days[1], -1);
  assert.deepEqual(swapDays(days, 2, 1), [1, 0, -1, -1, 10, 0, 2]);
  assert.deepEqual(swapDays(swapDays(days, 4, 0), 0, 4), days);
});
test("Read only seven catalog names or empty slots", () => {
  assert.deepEqual(decodeWeek(null), blankWeek());
  for (const value of [
    "{",
    "[]",
    '{"version":2,"days":[]}',
    JSON.stringify({ version: 1, days: Array(7).fill("A") }),
    JSON.stringify({ version: 1, days: Array(7).fill(0) }),
  ])
    assert.throws(() => decodeWeek(value));
});
