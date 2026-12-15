import { scents, eligibleSamples, families } from "./domain.ts";
import { bookKey, type Book } from "./journal.ts";
import { canCompare, type Trial } from "./blind.ts";
import { distance } from "./atlas.ts";
export const tasteKey = "aura-taste-v1";
export type Pref = { source: number; freshOnly: boolean };
export function readPref(raw: string | null): Pref {
  if (raw === null) return { source: 0, freshOnly: false };
  const { source, freshOnly } = JSON.parse(raw);
  if (![0, 1, 2].includes(source) || typeof freshOnly !== "boolean")
    throw Error();
  return { source, freshOnly };
}
export type Vote = { id: number; time: number; value: number; source: number };
export function votes(
  saved: Book[],
  pending: Iterable<Book>,
  trials: Iterable<Trial>,
) {
  const items: Vote[] = [];
  const collect = (b: Book, source: number) =>
    b.entries.forEach((row, k) =>
      row.forEach((pair, time) => {
        if (pair[1] >= 0)
          items.push({ id: b.ids[k], time, value: pair[1], source });
      }),
    );
  const current = new Map(
    [...saved, ...pending].map((b) => [bookKey(b.ids), b]),
  );
  current.forEach((b) => collect(b, 1));
  for (const x of trials) if (x.stage === 2 && canCompare(x)) collect(x, 2);
  return items;
}
export function profile(all: Vote[], pref: Pref, time = -1) {
  const rows = all.filter(
    (r) =>
      (!pref.source || r.source === pref.source) &&
      (time < 0 || time === r.time),
  );
  const stats = (list: Vote[]) => ({
    total: list.length,
    loves: list.filter((r) => r.value === 2).length,
    points: list.reduce((a, r) => a + r.value, 0),
  });
  const byId = scents.map((s) => stats(rows.filter((r) => s.index === r.id)));
  const liked = scents
    .map((s) => s.index)
    .filter((i) => byId[i].points > byId[i].total)
    .sort(
      (a, b) =>
        byId[b].points / byId[b].total - byId[a].points / byId[a].total ||
        a - b,
    );
  return {
    rows,
    byId,
    liked,
    seen: new Set(all.map((v) => v.id)),
    family: families.map((_, i) =>
      stats(rows.filter((r) => scents[r.id].family === i)),
    ),
    phase: [0, 1, 2].map((k) => stats(rows.filter((r) => r.time === k))),
  };
}
export type Snapshot = ReturnType<typeof profile>;
export function optionsFor(
  p: Snapshot,
  skip: number[],
  allowed: number[] | null,
  onlyNew: boolean,
) {
  return eligibleSamples(skip).filter(
    (i) =>
      (!allowed || allowed.includes(i)) &&
      (!onlyNew || !p.seen.has(i)) &&
      p.byId[i].points >= p.byId[i].total,
  );
}
export function orderFor(p: Snapshot, slot: number, pool: number[]) {
  const near = (i: number) => Math.min(...p.liked.map((j) => distance(i, j)));
  const score = (i: number) =>
    slot === 0
      ? near(i)
      : slot === 1
        ? near(i) + (p.seen.has(i) ? 30 : 0)
        : -near(i) +
          (p.seen.has(i) ? 30 : 0) +
          (p.liked.some((j) => scents[j].family === scents[i].family) ? 20 : 0);
  return [...pool].sort((a, b) => score(a) - score(b) || a - b);
}
export function propose(p: Snapshot, pool: number[], fixed: number[] = []) {
  if (!p.liked.length || pool.length < 3) return [];
  const ids = [0, 1, 2].map((i) => (pool.includes(fixed[i]) ? fixed[i] : -1));
  for (let k = 0; k < 3; k++)
    if (ids[k] < 0)
      ids[k] = orderFor(p, k, pool).find((i) => !ids.includes(i))!;
  return ids;
}
export function rotate(
  p: Snapshot,
  pool: number[],
  ids: number[],
  pins: boolean[],
  k: number,
) {
  if (pins[k] || pool.length <= ids.length) return ids;
  const list = orderFor(p, k, pool),
    at = list.indexOf(ids[k]);
  const next = [...list.slice(at + 1), ...list.slice(0, at)].find(
    (i) => !ids.includes(i),
  );
  return ids.map((i, j) => (j === k ? (next ?? i) : i));
}

export function phaseSet(
  all: Vote[],
  pref: Pref & { skip: number[]; reserved: number[] },
  time: number,
  allowed: number[] | null,
) {
  const p = profile(all, pref, time);
  const pool = optionsFor(p, pref.skip, allowed, pref.freshOnly);
  const conflict = pref.reserved.filter((i) => i >= 0 && !pool.includes(i));
  const issue = !p.rows.length
    ? "empty"
    : !p.liked.length
      ? "neutral"
      : conflict.length
        ? "pin"
        : pool.length < 3
          ? "stock"
          : "";
  return {
    p,
    pool,
    conflict,
    issue,
    ids: issue ? [] : propose(p, pool, pref.reserved),
  };
}
