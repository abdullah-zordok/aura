import { test } from "node:test";
import assert from "node:assert/strict";
import { scents, notes } from "../domain.ts";
import {
  findScents,
  initial,
  decodeSearch,
  encodeSearch,
} from "../scent-finder.ts";

test("Shared and changed layers determine rank", () => {
  const [first, ...rest] = findScents(initial());
  assert.equal(scents[first.id].id, "Arbor");
  assert.deepEqual(first.shared, [1, 2]);
  assert.deepEqual(first.aligned, [1, 2]);
  assert.deepEqual(first.gained, [21]);
  assert.deepEqual(first.lost, [0]);
  assert.equal(rest[0].id, 4);
  assert.deepEqual(
    findScents({ base: 0, keep: 2, omit: 1 }).map((x) => x.id),
    [4],
  );
  assert.deepEqual(findScents({ base: 0, keep: 1, omit: 2 }), []);
  assert.deepEqual(findScents({ base: 0, keep: 1, omit: 1 }), []);
  assert.deepEqual(findScents({ base: 0, keep: 11, omit: -1 }), []);
});
test("Exhaustive family, note and exclusion checks", () => {
  for (const s of scents)
    for (const keep of [-1, ...s.layers])
      for (let omit = -1; omit < notes.length; omit++) {
        const q = { base: s.index, keep, omit };
        const matches = findScents(q);
        const candidates = scents.filter(
          (r) =>
            r !== s &&
            (r.family === s.family ||
              s.layers.some((n) => r.layers.includes(n))) &&
            (keep < 0 || r.layers.includes(keep)) &&
            !r.layers.includes(omit),
        );
        assert.deepEqual(
          matches.map((m) => m.id).sort((a, b) => a - b),
          candidates.map((r) => r.index),
        );
        const scores = matches.map(
          (m) => m.shared.length * 10 + m.aligned.length * 2 + Number(m.same),
        );
        assert.deepEqual(
          scores,
          scores.toSorted((a, b) => b - a),
        );
        if (keep < 0 || keep !== omit)
          assert.deepEqual(decodeSearch(encodeSearch(q)), q);
      }
});
test("Reject malformed or overlapping saved filters", () => {
  assert.equal(decodeSearch(null), null);
  for (const changes of [
    { version: 0 },
    { scent: "unknown" },
    { keep: "1" },
    { keep: 12 },
    { omit: 26 },
    { omit: 1 },
  ]) {
    assert.throws(() =>
      decodeSearch(
        JSON.stringify({
          version: 1,
          scent: "Sylve",
          keep: 1,
          omit: 2,
          ...changes,
        }),
      ),
    );
  }
});
