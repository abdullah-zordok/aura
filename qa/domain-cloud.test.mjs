import test from "node:test";
import assert from "node:assert/strict";
import { project } from "../server/domain.ts";
import { tables } from "../server/config.ts";
import { fixture } from "./fixture.mjs";
import { scents } from "../domain.ts";
test("All tables, actual gift and discovery price, exclusions", () => {
  const s = fixture(),
    r = project(s, null);
  for (const t of tables) assert(r.tables[t].length > 0, t);
  assert.equal(r.state.computed.cartTotal, 96000);
  assert.equal(r.state.computed.orderTotal, 12000);
  assert(
    r.state.computed.recommendations.every(
      (r) => !scents[r.id].layers.includes(5),
    ),
  );
  assert.deepEqual(project(s, r.state), r);
});
test("Strict pricing, input, stock and limits", () => {
  for (const mutate of [
    (s) => (s.cart[0].text = "PII"),
    (s) => (s.cart[0].price = 0),
    (s) => (s.cart[0].qty = -1),
    (s) => (s.cart[0].size = 0.5),
    (s) => {
      s.cart[0].ids = [6];
      s.cart[0].size = 1;
    },
    (s) => (s.comparison = [0, 0]),
    (s) => (s.favorites = [18]),
    (s) => (s.answers[2] = [2]),
    (s) => s.journal.push(s.journal[0]),
    (s) => (s.order[0].ids = [0, 0, 1]),
    (s) => (s.allowed = []),
    (s) => (s.extra = "x".repeat(525000)),
  ]) {
    const s = fixture();
    mutate(s);
    assert.throws(() => project(s, null));
  }
});
test("Anonymous sets and zero scores, complete reveal only and immutable results", () => {
  const s = fixture(),
    x = s.trials[0],
    pending = project(s, null);
  const rows = pending.tables.ratings.filter((r) => r.key.startsWith("test:"));
  assert(rows.every((r) => r.id === null));
  assert.equal(rows[0].rating, 0);
  x.ids = [5, 0, 2];
  assert.throws(() => project(s, null));
  x.stage = 2;
  x.entries[0][0][1] = -1;
  assert.throws(() => project(s, null));
  x.entries[0][0][1] = 0;
  const revealed = project(s, pending.state);
  assert.equal(revealed.tables.ratings.at(-1).id, 2);
  x.entries[0][0][0] = 3;
  assert.throws(() => project(s, revealed.state));
});

test("No wear clock or letter mapping in guest contract, even after a test is locked", () => {
  const state = fixture();
  const initial = project(state, null);
  for (const extra of [
    { wear: [] },
    { rematch: {} },
    { dueAt: 1 },
    { letterKey: [5, 2, 0] },
  ]) {
    assert.throws(() => project({ ...state, ...extra }, initial.state));
    assert.throws(() =>
      project(
        { ...state, trials: [{ ...state.trials[0], ...extra }] },
        initial.state,
      ),
    );
  }
  const t = state.trials[0];
  t.stage = 2;
  t.ids = [0, 2, 5];
  const locked = project(state, initial.state);
  t.ids.reverse();
  assert.throws(() => project(state, locked.state));
  t.stage = 0;
  t.ids = null;
  assert.throws(() => project(state, locked.state));
});
