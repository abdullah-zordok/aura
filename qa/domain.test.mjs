import { test } from "node:test";
import assert from "node:assert/strict";
import { rank, letters, fresh, add, total, unit } from "../domain.ts";
test("base excluded before scoring and empty result", () => {
  const a = [[0], [1], [1], [2], []];
  assert.equal(rank(a)[0].s.id, "Sylve");
  a[4] = [2];
  assert(!rank(a).some((x) => x.s.id === "Sylve"));
  a[4] = [2, 5, 8, 11, 20];
  assert.equal(rank(a).length, 0);
});
test("set is unordered and unique", () => {
  const b = [],
    put = (...ids) => add(b, { ...fresh(0), ids });
  assert.throws(() => put(0, 1));
  assert.throws(() => put(0, 1, 1));
  put(1, 2, 3);
  put(2, 3, 1);
  assert.equal(b.length, 1);
  assert.equal(total(b), 18000);
});
test("graphemes, SKU, engraving and wrapping", () => {
  const b = [],
    i = { ...fresh(0), size: 1, text: "نُ".repeat(14), wrap: true };
  assert.equal(letters(i.text).length, 14);
  add(b, i);
  add(b, { ...i, text: "Z" });
  assert.equal(b.length, 2);
  assert.equal(total(b), 126000);
  assert.throws(() => unit({ ...i, text: i.text + "x" }));
  assert.throws(() => unit({ ...fresh(2), size: 1 }));
});

test("gift identity and cost", () => {
  const base = {
    ...fresh(0),
    wrap: true,
    card: 1,
    message: "نور & Jo",
    ribbon: 1,
  };
  const b = [];
  for (const x of [
    base,
    base,
    { ...base, message: "نُور" },
    { ...base, ribbon: 2 },
    { ...base, card: 2 },
  ])
    add(b, x);
  assert.equal(b.length, 4);
  assert.equal(total(b), 225000);
  assert.equal(unit({ ...base, ids: [1, 2, 0] }), 12000);
  assert.throws(() => unit({ ...base, message: "نُ".repeat(81) }));
  assert.throws(() => unit({ ...base, wrap: false }));
});

import { newBook, decode, compareNotes } from "../journal.ts";
test("journal validation, migration and comparison", () => {
  const b = newBook([4, 0, 7]);
  const read = (book) => decode(JSON.stringify({ version: 1, books: [book] }));
  assert.deepEqual(read({ ...b, message: "gift" }), [b]);
  assert.throws(() => read(newBook([4, 4, 7])));
  assert.throws(() => read(newBook([4, 0, 16])));
  b.entries[0][0] = [1, 4];
  assert.throws(() => read(b));
  assert.deepEqual(compareNotes([4, 0, 7])[0], {
    note: 2,
    present: [true, true, false],
  });
  assert.throws(() => decode("bad"));
});
test("new family IDs, exclusion, availability", () => {
  const a = [[3], [1], [1], [1], []];
  assert.equal(rank(a)[0].s.index, 4);
  a[4] = [2];
  assert(!rank(a).some((r) => r.s.family === 0));
  assert.throws(() => unit({ ...fresh(6), size: 1 }));
});

import {
  startTrial,
  advance,
  canCompare,
  parseTrials,
  saveTrial,
  currentTrial,
  syncTrials,
} from "../blind.ts";
test("blind order, stage locks and private storage", () => {
  const ids = [1, 3, 6],
    x = startTrial(ids, () => 0);
  assert.deepEqual(x.ids, [3, 6, 1]);
  assert.deepEqual(ids, [1, 3, 6]);
  assert(!advance(x));
  for (const row of x.entries) row[0] = [1, 2];
  assert(canCompare(x));
  assert(advance(x));
  assert.equal(x.stage, 1);
  assert(advance(x));
  assert.equal(x.stage, 2);
  assert(!advance(x));
  let data = null;
  const storage = { getItem: () => data, setItem: (k, v) => (data = v) };
  saveTrial(storage, { ...x, message: "private" });
  assert(!data.includes("private"));
  assert.deepEqual(parseTrials(data), [x]);
  for (const bad of [
    { ids: [1, 1, 1] },
    { cursor: 3 },
    { time: 1 },
    { stage: 3 },
    { stage: 0, pick: 2 },
  ])
    assert.throws(() =>
      parseTrials(JSON.stringify({ version: 1, books: [{ ...x, ...bad }] })),
    );
  saveTrial(storage, x, true);
  assert.deepEqual(parseTrials(data), []);
});
test("Saved tests keep their order, reopen on the last one and load old copies", () => {
  let data = null;
  const storage = { getItem: () => data, setItem: (k, v) => (data = v) };
  const a = startTrial([0, 1, 3]),
    b = startTrial([4, 5, 6]);
  saveTrial(storage, a);
  saveTrial(storage, b);
  a.entries[0][0] = [1, -1];
  saveTrial(storage, a);
  assert.deepEqual(parseTrials(data), [a, b]);
  assert.equal(currentTrial(data), "0-1-3");
  saveTrial(storage, a, true);
  assert.equal(currentTrial(data), "4-5-6");
  assert.deepEqual(parseTrials(data), [b]);
  const old = JSON.stringify({ version: 1, books: [a, b] });
  assert.deepEqual(parseTrials(old), [a, b]);
  assert.equal(currentTrial(old), "");
  assert.equal(currentTrial(null), "");
});
test("Two tabs converge: updates, deletions, retests and unsaved edits", () => {
  const start = (ids) => startTrial(ids, () => 0);
  const key = "0-1-3";
  const local = start([0, 1, 3]);
  const tab = new Map([[key, local]]);
  const rated = structuredClone(local);
  for (const row of rated.entries) row[0] = [1, 2];
  syncTrials(tab, [rated], new Set());
  assert.equal(tab.get(key), local);
  assert.deepEqual(local, rated);
  // A saved test missing from storage was deleted in the other tab.
  const other = start([4, 5, 6]);
  syncTrials(tab, [other], new Set());
  assert.deepEqual([...tab.keys()], ["4-5-6"]);
  // An edit that could not be written survives, but never reopens a reveal.
  const draft = start([0, 1, 3]),
    unsaved = new Set([key]);
  tab.set(key, draft);
  syncTrials(tab, [other], unsaved);
  assert.equal(tab.get(key), draft);
  syncTrials(tab, [other, { ...rated, stage: 2 }], unsaved);
  assert.equal(tab.get(key).stage, 2);
  assert(!unsaved.size);
  // A retest has a new letter order and starts empty.
  const again = startTrial([0, 1, 3], () => 0.99);
  assert.notDeepEqual(again.ids, draft.ids);
  syncTrials(tab, [other, again], new Set());
  assert.deepEqual(tab.get(key), again);
});

import {
  matchesSearch,
  complements,
  eligibleSamples,
  scents,
} from "../domain.ts";
test("catalogue search and complementary sample", () => {
  assert.equal(scents.length, 16);
  assert(matchesSearch(scents[8], "نَعْنَاع"));
  assert(matchesSearch(scents[9], "GREEN TEA"));
  assert(matchesSearch(scents[10], "عنبر"));
  assert(!eligibleSamples([]).includes(11));
  assert.equal(unit(fresh(11)), 45000);
  assert.throws(() => unit({ ...fresh(8), ids: [8, 9, 11] }));
  assert.deepEqual(complements([8, 8], []), []);
  assert.deepEqual(complements([8, 11], []), []);
  assert.deepEqual(complements([8, 9], [17]), []);
  assert.deepEqual(complements([8, 9], [0, 2, 5, 8, 11, 20]), []);
  assert(!complements([8, 9], [2]).some((id) => [0, 4, 8, 9, 11].includes(id)));
  assert(complements([8, 9], []).includes(10));
  assert.throws(() => unit({ ...fresh(9), size: 1 }));
});

import {
  encodeWardrobe,
  decodeWardrobe,
  candidates,
  library,
} from "../wardrobe.ts";
test("wardrobe respects occasion, ownership, exclusions and hidden samples", () => {
  const rows = [{ occasion: 0, strength: 0, ids: [1], excluded: [15] }];
  const options = candidates(rows, 0, [17]);
  assert(
    options.every(
      ({ s }) =>
        s.index !== 1 &&
        s.tags[1].includes(0) &&
        !s.layers.some((n) => [15, 17].includes(n)),
    ),
  );
  assert.equal(options[0].s.index, 3);
  assert.deepEqual(candidates(rows, 0, [2, 5, 8, 11, 20]), []);
  assert.deepEqual(
    library(
      [2],
      [
        { stage: 0, ids: [1, 3, 4] },
        { stage: 1, ids: [5, 6, 7] },
        { stage: 2, ids: [2, 8, 9] },
      ],
    ),
    [2, 8, 9],
  );
  const raw = encodeWardrobe([{ ...rows[0], message: "private" }]);
  assert(!raw.includes("private"));
  assert.deepEqual(decodeWardrobe(raw), rows);
  assert.throws(() => encodeWardrobe([...rows, ...rows]));
  assert.throws(() => encodeWardrobe([{ ...rows[0], ids: [0, 0] }]));
  assert.throws(() => decodeWardrobe("broken"));
});

import { suggestions, shared, readPairs, mergeSamples } from "../pairing.ts";
test("Pairing honours event, exclusions, availability and shared notes", () => {
  assert.deepEqual(shared([8, 9]), [17]);
  for (let event = 0; event < 4; event++) {
    const entries = suggestions(event, [2]);
    assert(entries.length && entries[0].matches.length === 2);
    for (const { ids } of entries)
      assert(
        ids[0] !== ids[1] && ids.every((i) => eligibleSamples([2]).includes(i)),
      );
  }
  assert.deepEqual(
    suggestions(
      0,
      scents.flatMap((s) => s.layers),
    ),
    [],
  );
});
test("Pair records have a strict allowlist", () => {
  const p = { title: "ليلة A", ids: [0, 2], event: 1 };
  assert.deepEqual(readPairs(JSON.stringify([{ ...p, gift: "secret" }])), [p]);
  for (const ids of [[0, 0], [0, 16], [1], null])
    assert.throws(() => readPairs(JSON.stringify([{ ...p, ids }])));
});
test("Set reconciliation preserves old samples or asks", () => {
  const pool = eligibleSamples([]);
  assert.deepEqual(mergeSamples([8, 9], [9, 0], pool).combined, [9, 0, 8]);
  const conflict = mergeSamples([8, 9], [0, 1, 2], pool);
  assert(conflict.conflict && conflict.ready);
  assert.deepEqual(conflict.remaining, [0, 1, 2]);
  assert(!mergeSamples([8, 11], [], pool).ready);
  assert(!mergeSamples([8, 9], [], [8, 9]).ready);
});

import { coordinates, alternativesTo, distance } from "../atlas.ts";
test("Map positions, symmetry, ties and filters", () => {
  assert.equal(new Set(coordinates.map(String)).size, scents.length);
  assert(coordinates.flat().every((x) => x >= 0 && x < 5));
  const all = alternativesTo(0, [], false);
  assert.equal(all.length, 15);
  assert.equal(distance(0, 4), distance(0, 12));
  assert.deepEqual(
    all.slice(0, 2).map((v) => v.id),
    [4, 12],
  );
  assert(new Set(all.map((r) => r.score)).size < 15);
  for (const far of [false, true]) {
    const rows = alternativesTo(0, [], far);
    for (let k = 1; k < rows.length; k++) {
      const a = rows[k - 1],
        b = rows[k];
      assert.equal(distance(0, b.id), distance(b.id, 0));
      assert(
        a.score === b.score
          ? a.id < b.id
          : far
            ? a.score > b.score
            : a.score < b.score,
      );
    }
  }
  assert.equal(alternativesTo(0, [2, 5, 8, 11, 20], true).length, 0);
  assert.equal(alternativesTo(0, [], false, "ماريس")[0].id, 13);
  assert.equal(alternativesTo(0, [22], false, "Maris").length, 0);
});
test("New IDs survive old storage formats", () => {
  const ids = [12, 13, 15];
  assert.deepEqual(
    decode(JSON.stringify({ version: 1, books: [newBook(ids)] }))[0].ids,
    ids,
  );
  assert.deepEqual(
    startTrial(ids, () => 0)
      .ids.slice()
      .sort(),
    ids,
  );
  assert.deepEqual(
    decodeWardrobe(
      encodeWardrobe([{ occasion: 1, strength: 2, ids, excluded: [23] }]),
    )[0].ids,
    ids,
  );
  assert.equal(
    readPairs(JSON.stringify([{ title: "new", ids: [14, 15], event: 1 }]))
      .length,
    1,
  );
  assert(eligibleSamples([]).includes(14));
});

import {
  votes,
  profile,
  optionsFor,
  propose,
  rotate,
  readPref,
} from "../taste.ts";
test("No hidden evidence and no duplicate draft votes", () => {
  const b = newBook([4, 6, 8]),
    draft = structuredClone(b);
  b.entries[0][0] = [0, 0];
  draft.entries[0][0] = [0, 2];
  const x = startTrial([0, 1, 2], () => 0);
  x.entries.forEach((row) => (row[0] = [2, 2]));
  assert.deepEqual(votes([b], [draft], [x]), [
    { id: 4, time: 0, value: 2, source: 1 },
  ]);
  advance(x);
  assert.equal(votes([], [], [x]).length, 0);
  advance(x);
  const rows = votes([b], [draft], [x]);
  assert.equal(rows.length, 4);
  assert.equal(profile(rows, { source: 1, freshOnly: false }).rows.length, 1);
  assert.equal(profile(rows, { source: 2, freshOnly: false }).rows.length, 3);
  assert.deepEqual(
    readPref('{"source":1,"freshOnly":true,"message":"secret"}'),
    { source: 1, freshOnly: true },
  );
  assert.throws(() => readPref('{"source":3}'));
});
test("Scarce, tied, excluded and pinned recommendations", () => {
  const pref = readPref(null);
  assert.deepEqual(propose(profile([], pref), eligibleSamples([])), []);
  const b = newBook([14, 3, 2]);
  b.entries[0][0] = [1, 2];
  const one = profile(votes([b], [], []), pref);
  assert.equal(propose(one, eligibleSamples([]))[0], 14);
  b.entries[1][0] = [1, 2];
  b.entries[2][0] = [1, 0];
  const p = profile(votes([b], [], []), pref),
    pool = optionsFor(p, [], null, false);
  assert.deepEqual(p.liked, [3, 14]);
  assert(!pool.includes(2));
  const set = propose(p, pool);
  assert.equal(set[0], 3);
  assert.equal(new Set(set).size, 3);
  assert.deepEqual(rotate(p, pool, set, [true, false, false], 0), set);
  assert.notEqual(rotate(p, pool, set, [true, false, false], 1)[1], set[1]);
  assert.deepEqual(
    propose(p, optionsFor(p, [2, 5, 8, 11, 20], null, false)),
    [],
  );
  assert(optionsFor(p, [], null, true).every((i) => ![14, 3, 2].includes(i)));
  assert.deepEqual(optionsFor(p, [], [1, 2], false), [1]);
});

import { ceiling, quote, compareCost, alternative } from "../budget.ts";
test("Final bottle quotes, stock, Arabic limits, and exact ties", () => {
  const gift = fresh(6);
  assert.equal(quote(6, 1, gift), null);
  assert.equal(quote(6, 0, gift).per, 880);
  assert.equal(compareCost(quote(1, 1, gift), quote(13, 0, gift)), 0);
  assert.equal(ceiling("٤٩٩٫٩٩"), 49999);
  assert.equal(ceiling(""), Infinity);
  for (const x of ["12.124", "-1", "0x20", "1e3"])
    assert(Number.isNaN(ceiling(x)));
  gift.text = "ندى";
  assert.equal(quote(6, 0, gift).total, 47000);
  gift.wrap = true;
  assert(quote(6, 0, gift).total > ceiling("470"));
  gift.card = 2;
  const q = quote(6, 0, gift);
  assert.equal(q.total, 50000);
  assert.equal(alternative(q, 0, []), undefined);
  const alt = alternative(q, 47000, [8]);
  assert(alt.total <= 47000 && !scents[alt.id].layers.includes(8));
  assert.equal(alternative(quote(0, 1, gift), 50000, []).id, 0);
});

import { purchases, planShelf, applyShelf } from "../transfer.ts";
test("Receipt strips gifts, separates quantities, never imports samples", () => {
  const lines = [
    { ...fresh(0), qty: 2 },
    { ...fresh(0), size: 1, qty: 1 },
    {
      ...fresh(6),
      qty: 1,
      text: "PRIVATE",
      message: "SECRET",
      wrap: true,
      card: 1,
    },
    { ...fresh(0), ids: [0, 1, 2], qty: 1 },
  ];
  assert.deepEqual(purchases(lines), [
    {
      id: 0,
      variants: [
        { ml: 50, qty: 2, gift: false },
        { ml: 100, qty: 1, gift: false },
      ],
    },
    { id: 6, variants: [{ ml: 50, qty: 1, gift: true }] },
  ]);
  const shelf = { occasion: 0, strength: 1, ids: [], excluded: [2] };
  const plan = (ids, skip = []) =>
    planShelf(lines, [shelf], 0, -1, [], skip, ids);
  assert(!plan([]).ready);
  assert(!plan([0]).ready);
  assert(!plan([6], [8]).ready);
  assert(!plan([6, 6]).ready);
  const next = applyShelf([shelf], plan([6]));
  assert.deepEqual(next[0].ids, [6]);
  assert(!/PRIVATE|SECRET|qty|message/.test(encodeWardrobe(next)));
  assert(!planShelf(lines, next, 0, -1, [], [], [6]).ready);
  assert(!planShelf(lines, [], -1, 1, [], [], [6]).ready);
  assert(!planShelf(lines, [], 1, -1, [], [], [6]).ready);
});
test("Four shelves with every scent and empty shelves round trip", () => {
  const rows = [0, 1, 2, 3].map((occasion) => ({
    occasion,
    strength: 1,
    excluded: [],
    ids: occasion ? [] : scents.map((s) => s.index),
  }));
  assert.deepEqual(decodeWardrobe(encodeWardrobe(rows)), rows);
  assert(!planShelf([{ ...fresh(0), qty: 1 }], rows, 0, 0, [], [], [0]).ready);
  assert.throws(() => encodeWardrobe([...rows, rows[0]]));
});

import { emptyPacking, packPlan, refreshPacking } from "../packing.ts";
test("Case from shelf union, actual tags, strength and conflicts", () => {
  const shelves = [
    { occasion: 0, strength: 0, ids: [1, 3], excluded: [] },
    { occasion: 2, strength: 0, ids: [1], excluded: [] },
    { occasion: 3, strength: 2, ids: [], excluded: [] },
  ];
  const prefs = { ...emptyPacking(), events: [0, 2, 3] };
  const p = packPlan(shelves, [], prefs);
  assert.deepEqual(p.ids, [1]);
  assert.equal(p.count, 2);
  assert.equal(p.entries.length, 2);
  assert.deepEqual(packPlan(shelves, [5], prefs).ids, [3]);
  assert.deepEqual(packPlan(shelves, [5, 11], prefs).ids, []);
  assert(
    packPlan(shelves, [], { ...prefs, limit: 1, pinned: [1, 3] }).conflict,
  );
  assert.deepEqual(packPlan(shelves, [], { ...prefs, pinned: [3] }).ids, [3]);
  shelves[1].excluded = [5];
  assert.deepEqual(packPlan(shelves, [], prefs).ids, [3]);
  assert.deepEqual(
    refreshPacking(
      { ...prefs, pinned: [1], checked: [1] },
      shelves.slice(2),
      [],
    ).checked,
    [],
  );
});
test("Best case matches independent bitmask search", () => {
  let checked = 0;
  for (const ids of [
    [0, 1, 3, 5, 6],
    [0, 4, 7, 8, 9],
    [3, 4, 10, 11, 12, 13],
    [1, 2, 7, 14, 15],
  ]) {
    for (const skip of [[], [5], [8, 11], [2, 5, 8, 11, 20]]) {
      for (const limit of [1, 2, 3])
        for (const events of [
          [0, 1],
          [0, 2, 3],
          [0, 1, 2, 3],
        ]) {
          const shelves = events.map((occasion, k) => ({
            occasion,
            strength: (k + limit) % 3,
            ids: k === 0 ? ids : [],
            excluded: k === 1 ? [6] : [],
          }));
          let best = Infinity;
          for (let mask = 0; mask < 1 << ids.length; mask++) {
            const subset = ids.filter((_, j) => mask & (1 << j));
            if (subset.length > limit) continue;
            let score = subset.length * 10;
            for (const shelf of shelves) {
              let penalty = 100;
              for (const id of subset) {
                const s = scents[id];
                if (
                  s.tags[1].includes(shelf.occasion) &&
                  s.layers.every(
                    (n) => !skip.includes(n) && !shelf.excluded.includes(n),
                  )
                )
                  penalty = Math.min(
                    penalty,
                    Math.abs(s.tags[3][0] - shelf.strength),
                  );
              }
              score += penalty;
            }
            best = Math.min(best, score);
          }
          const found = packPlan(shelves, skip, {
            ...emptyPacking(),
            events,
            limit,
          });
          assert.equal(
            (events.length - found.count) * 100 +
              found.ids.length * 10 +
              found.delta,
            best,
          );
          assert(found.ids.every((i) => ids.includes(i)));
          checked++;
        }
    }
  }
  assert.equal(checked, 144);
});

import { giftFace, fileName, wrapMessage } from "../gift-image.ts";
test("recipient only receives consented fields for this face", () => {
  const i = {
    ids: [0],
    text: "نُ".repeat(16),
    message: "هدية".repeat(22),
    card: 2,
    ribbon: 1,
    size: 0,
    price: 480,
    qty: 5,
  };
  assert.deepEqual(giftFace(i, true, false, false), {
    ids: [0],
    size: 0,
    open: true,
    ribbon: 1,
    card: 2,
    text: "",
    message: "",
  });
  assert.equal(giftFace(i, false, true, true).text, "");
  assert.equal(giftFace({ ...i, card: 0 }, true, true, true).message, "");
  assert.equal(giftFace({ ...i, ids: [1, 2, 3] }, true, true, true).text, "");
  assert.equal(giftFace(i, true, true, true).text, "نُ".repeat(14));
  assert.equal(giftFace(i, true, true, true).message.length, 80);
  assert.equal(fileName(true), "AURA-open.png");
  assert.equal(fileName(false), "AURA-wrapped.png");
});
test("gift lines respect Arabic marks and long unbroken strings", () => {
  assert.deepEqual(
    wrapMessage("نُور\nABCDEFG", (s) => letters(s).length, 3),
    ["نُور", "ABC", "DEF", "G"],
  );
});

import { phaseSet } from "../taste.ts";
const phaseVotes = [
  { id: 0, time: 0, value: 2, source: 1 },
  { id: 0, time: 2, value: 0, source: 1 },
  { id: 2, time: 2, value: 2, source: 1 },
  { id: 5, time: 1, value: 2, source: 2 },
];
const pref14 = {
  source: 1,
  freshOnly: false,
  skip: [],
  reserved: [-1, -1, -1],
};
test("Opening love, late dislike, source isolation and unseen across times", () => {
  const first = phaseSet(phaseVotes, pref14, 0, null);
  assert.equal(first.ids[0], 0);
  const end = phaseSet(phaseVotes, pref14, 2, null);
  assert.equal(end.ids[0], 2);
  assert(!end.pool.includes(0));
  assert.equal(phaseSet(phaseVotes, pref14, 1, null).issue, "empty");
  assert.equal(
    phaseSet(phaseVotes, { ...pref14, source: 2 }, 1, null).ids[0],
    5,
  );
  const fresh = phaseSet(phaseVotes, { ...pref14, freshOnly: true }, 0, null);
  assert(!fresh.pool.some((i) => [0, 2, 5].includes(i)));
});
test("Time-specific shortage, insufficient evidence, conflicts and exclusions", () => {
  assert.equal(
    phaseSet(phaseVotes.slice(0, 2), pref14, 2, null).issue,
    "neutral",
  );
  assert.equal(phaseSet(phaseVotes, pref14, 0, [0, 1]).issue, "stock");
  assert.equal(
    phaseSet(phaseVotes, { ...pref14, reserved: [0, -1, -1] }, 2, null).issue,
    "pin",
  );
  assert.equal(
    phaseSet(phaseVotes, { ...pref14, reserved: [-1, 0, -1] }, 0, null).ids[1],
    0,
  );
  assert.equal(
    phaseSet(phaseVotes, { ...pref14, skip: [2, 5, 8, 11, 20] }, 0, null).issue,
    "stock",
  );
});

import { bundle, commitBundle, parseMl, optimize } from "../volume.ts";
test("Whole ml in three digit systems and bounds", () => {
  for (const raw of ["120", "١٢٠", " ۱۲۰ "]) assert.equal(parseMl(raw), 120);
  for (const raw of [
    "",
    " ",
    "0",
    "-1",
    "+2",
    "11.1",
    "٢٫٥",
    "123ml",
    "5001",
    "1e2",
    "1,000",
  ])
    assert.equal(parseMl(raw), null);
  assert.equal(parseMl("٥٠٠٠"), 5000);
  assert.equal(parseMl("1"), 1);
});
test("Cheapest and leanest plans vs independent enumeration, ties and stock", () => {
  for (const [x, y] of [
    [4, 6],
    [6, 4],
    [4, 4],
    [4, 8],
    [5, 12],
  ])
    for (const target of [1, 50, 51, 99, 100, 120, 150, 171, 250, 499, 5000]) {
      const choices = [
        { size: 0, ml: 50, price: x },
        { size: 1, ml: 100, price: y },
      ];
      const answers = [];
      for (let a = 0; a <= Math.ceil(target / 50); a++)
        for (let b = 0; b <= Math.ceil(target / 100); b++) {
          if (50 * a + 100 * b >= target)
            answers.push({
              cost: a * x + b * y,
              volume: a * 50 + b * 100,
              count: a + b,
            });
        }
      const best = answers.toSorted(
        (a, b) => a.cost - b.cost || a.volume - b.volume || a.count - b.count,
      )[0];
      const lean = answers.toSorted(
        (a, b) => a.volume - b.volume || a.cost - b.cost || a.count - b.count,
      )[0];
      const actual = optimize(target, choices).map(
        ({ cost, volume, count }) => ({ cost, volume, count }),
      );
      assert.deepEqual(
        actual,
        best.volume === lean.volume ? [best] : [best, lean],
      );
    }
  assert.throws(() => optimize(120, []));
  const rare = bundle(fresh(6), 120, []);
  assert.deepEqual(
    rare.rows.map((r) => [r.size, r.qty]),
    [[0, 3]],
  );
});
test("Bundle validation is atomic, merges identical gifts only, and rejects stale quotes", () => {
  const gift = {
    ...fresh(0),
    text: "نُور",
    wrap: true,
    card: 1,
    message: "Test secret",
  };
  const bag = [];
  add(bag, gift);
  add(bag, { ...gift, message: "Other" });
  const old = structuredClone(bag);
  const deal = bundle(gift, 120, bag);
  assert.equal(deal.plan.cost, 112000);
  const next = commitBundle(gift, 120, bag, 0, deal);
  assert.deepEqual(
    next.map((x) => x.qty),
    [2, 1, 1],
  );
  assert.equal(total(next) - total(bag), 112000);
  assert.throws(() => commitBundle(gift, 120, next, 0, deal));
  const invalid = structuredClone(deal);
  invalid.next.at(-1).qty = 0;
  assert.throws(() => commitBundle(gift, 120, bag, 0, invalid));
  assert.throws(() =>
    commitBundle({ ...gift, text: "x".repeat(15) }, 120, bag, 0, deal),
  );
  assert.throws(() => commitBundle(gift, 120, bag, 1, deal));
  assert.deepEqual(old, bag);
});

import { reflection } from "../reflection.ts";
import { bookKey as reflectionKey } from "../journal.ts";
test("Locked until reveal, exact set and ID despite shuffled slots and shared scent", () => {
  const x = startTrial([0, 2, 5], () => 0);
  x.entries.forEach((row, i) => (row[0] = [i, i]));
  const journal = newBook([5, 0, 2]),
    other = newBook([2, 4, 7]),
    drafts = new Map();
  journal.entries[2][0] = [0, 0];
  journal.entries[0][0] = [2, 1];
  journal.entries[1][1] = [1, 2];
  assert.equal(reflection(x, [journal], drafts, 0), null);
  advance(x);
  assert.equal(reflection(x, [journal], drafts, 0), null);
  advance(x);
  const r = reflection(x, [other, journal], drafts, 0);
  assert.equal(r.count, 2);
  assert.deepEqual(
    r.rows.map((a) => [a.id, a.mood.state, a.rating.state]),
    [
      [2, "same", "same"],
      [5, "different", "same"],
      [0, "missing", "missing"],
    ],
  );
  assert.equal(reflection(x, [other], drafts, 0).source, "none");
  assert.equal(reflection(x, [journal], drafts, 1).count, 0);
  assert.equal(reflection(x, [journal], drafts, 3), null);
});
test("Draft wins as a whole, including deliberately cleared fields, without modifying either source", () => {
  const b = newBook([0, 2, 5]),
    x = startTrial(b.ids, () => 0.99);
  for (let i = 0; i < 3; i++) {
    b.entries[i][0] = [1, 2];
    x.entries[i][0] = [0, 0];
  }
  advance(x);
  advance(x);
  const d = structuredClone(b);
  d.entries[0][0] = [0, -1];
  const before = JSON.stringify([x, b, d]);
  const q = reflection(x, [b], new Map([[reflectionKey(b.ids), d]]), 0);
  assert.equal(q.source, "draft");
  assert.equal(q.count, 2);
  assert.equal(q.rows[0].rating.state, "missing");
  assert.equal(q.rows[0].mood.state, "same");
  assert.equal(JSON.stringify([x, b, d]), before);
});
test("Agreement denominators exclude absent fields independently of completed pairs", () => {
  const x = startTrial([0, 2, 5], () => 0.99),
    j = newBook(x.ids);
  x.entries.forEach((row) => (row[0] = [0, 0]));
  advance(x);
  advance(x);
  j.entries[0][0] = [0, -1];
  j.entries[1][0] = [1, 0];
  const result = reflection(x, [j], new Map(), 0);
  assert.equal(result.count, 1);
  assert.deepEqual(result.agreements, {
    mood: { same: 1, compared: 2 },
    rating: { same: 1, compared: 1 },
  });
});

import {createWear, compareRounds, placement, persistWear, dueAt} from "../wear.ts";

test("Wear ranks separate absence, pass and a tie. Rematches use identity.", () => {
  const {data:w} = createWear([0,2,5],100);
  const logged = preference => ({presence:1,strength:2,preference});
  w.cells[0][0] = logged(0);
  w.cells[1][0].presence = 0;
  assert.deepEqual(dueAt(w),[100,3600100,28800100]);
  w.cells[2][0] = logged(0);
  assert.equal(placement(w,0,0),null);
  w.locked = true;
  assert.deepEqual(placement(w,0,0),{rank:1,tied:true,count:2});
  assert.equal(placement(w,1,0),null);
  assert.equal(dueAt(w)[0],null);
  const {data:r} = createWear([2,0],500,w.id);
  r.cells[0][0]=logged(2);
  r.cells[1][0].presence=0;
  const compare = () => compareRounds(w,[0,5,2],r,[2,0],0,0);
  assert.equal(compare(),null);
  r.locked=true;
  assert.deepEqual(compare(),{from:0,to:2});
  assert.equal(compareRounds(w,[0,5,2],r,[2,0],1,0),null);
  assert.equal(compareRounds(w,[],r,[2,0],0,0),null);
});

test("Wear lock cannot be reversed by stale or edited copies",()=>{
  const {data,order}=createWear([5,0,2]);
  for(const row of data.cells)row[0].presence=0;
  const m=new Map(),db={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
  const prior=persistWear(db,data,order,null);
  const locked=persistWear(db,{...data,locked:true},order,prior);
  assert.throws(()=>persistWear(db,data,order,prior),/conflict/);
  assert.throws(()=>persistWear(db,data,order,locked),/locked/);
  const bad={...db,setItem:(k,v)=>{if(k.startsWith("aura-wear-v1"))throw Error("quota");m.set(k,v)}};
  assert.throws(()=>persistWear(bad,createWear([0,2,5]).data,order,null),/quota/);
  assert.equal(m.size,2);
});