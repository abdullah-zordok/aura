import { scents } from "./domain.ts";

export type Reading = {
  presence: -1 | 0 | 1 | 2;
  strength: number;
  preference: number;
};
export type Wear = {
  id: string;
  started: number;
  source?: string;
  context?: number;
  cells: Reading[][];
  locked: boolean;
  pick: number;
};
export const offsets = [0, 3600000, 8 * 3600000];
export const recordPrefix = "aura-wear-v1:";
export const codePrefix = "aura-wear-key-v1:";
export const blankReading = (): Reading => ({
  presence: -1,
  strength: -1,
  preference: -1,
});
const validIds = (ids: number[], size: number) =>
  Array.isArray(ids) &&
  ids.length === size &&
  new Set(ids).size === size &&
  ids.every((n) => Number.isInteger(n) && !!scents[n]);
export function createWear(
  ids: number[],
  now = Date.now(),
  source?: string,
  context = 0,
) {
  if (!validIds(ids, source ? 2 : 3)) throw Error("Invalid set");
  const order = ids.toSorted((a, b) => a - b);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(
      (crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296) * (i + 1),
    );
    [order[i], order[j]] = [order[j], order[i]];
  }
  const data: Wear = {
    id: crypto.randomUUID(),
    started: now,
    ...(source ? { source, context } : {}),
    cells: ids.map(() => offsets.map(blankReading)),
    locked: false,
    pick: -1,
  };
  return { data, order };
}
export function complete(c: Reading) {
  return (
    c.presence === 0 ||
    (c.presence === 1 && c.strength >= 0 && c.preference >= 0)
  );
}
export function missing(w: Wear) {
  return w.cells.flat().filter((c) => !complete(c) && c.presence !== 2).length;
}
export function editReading(c: Reading, field: string, n: number): Reading {
  if (field === "presence" && [0, 1, 2].includes(n))
    return n === c.presence
      ? c
      : { ...blankReading(), presence: n as Reading["presence"] };
  if (
    c.presence !== 1 ||
    !["strength", "preference"].includes(field) ||
    ![0, 1, 2].includes(n)
  )
    throw Error("Invalid observation");
  return { ...c, [field]: n };
}
export function dueAt(w: Wear) {
  return offsets.map((offset, i) =>
    w.cells.some((row) => !complete(row[i]) && row[i].presence !== 2)
      ? w.started + offset
      : null,
  );
}
export function decodeWear(raw: string, id: string) {
  const w: Wear = JSON.parse(raw);
  if (
    w.id !== id ||
    !/^[a-f0-9-]{36}$/.test(id) ||
    !Number.isSafeInteger(w.started) ||
    w.started <= 0 ||
    w.started > 8e15 ||
    typeof w.locked !== "boolean" ||
    !Array.isArray(w.cells) ||
    w.cells.length !== (w.source ? 2 : 3) ||
    (w.source !== undefined &&
      (!/^[a-f0-9-]{36}$/.test(w.source) ||
        ![0, 1, 2, 3].includes(w.context!))) ||
    !Number.isInteger(w.pick) ||
    w.pick < -1 ||
    w.pick >= w.cells.length ||
    (!w.locked && w.pick !== -1) ||
    (w.locked && !w.cells.every((row) => row.some(complete))) ||
    !w.cells.every(
      (row) =>
        row.length === 3 &&
        row.every(
          (c) =>
            [-1, 0, 1, 2].includes(c.presence) &&
            [c.strength, c.preference].every(
              (v) =>
                [-1, 0, 1, 2].includes(v) && (c.presence === 1 || v === -1),
            ),
        ),
    )
  )
    throw Error("Damaged session");
  return w;
}
export function readOrder(store: Storage, w: Wear): number[] | null {
  try {
    const key = JSON.parse(store.getItem(codePrefix + w.id) ?? "null");
    return key?.id === w.id && validIds(key.order, w.cells.length)
      ? key.order
      : null;
  } catch {
    return null;
  }
}
export function persistWear(
  store: Storage,
  w: Wear,
  order: number[],
  prior: string | null,
) {
  const k = recordPrefix + w.id,
    raw = JSON.stringify(w);
  decodeWear(raw, w.id);
  if (store.getItem(k) !== prior) throw Error("conflict");
  if (!validIds(order, w.cells.length)) throw Error("missing");
  if (prior !== null) {
    const old = decodeWear(prior, w.id);
    if (readOrder(store, w)?.join() !== order.join()) throw Error("missing");
    if (
      old.started !== w.started ||
      old.source !== w.source ||
      old.context !== w.context
    )
      throw Error("locked");
    if (
      old.locked &&
      (!w.locked || JSON.stringify(old.cells) !== JSON.stringify(w.cells))
    )
      throw Error("locked");
  } else {
    if (store.getItem(codePrefix + w.id) !== null) throw Error("conflict");
    store.setItem(codePrefix + w.id, JSON.stringify({ id: w.id, order }));
  }
  try {
    store.setItem(k, raw);
  } catch (e) {
    if (!prior) store.removeItem(codePrefix + w.id);
    throw e;
  }
  return raw;
}

export function placement(w: Wear, letter: number, phase: number) {
  const value = w.cells[letter][phase];
  if (!w.locked || value.presence !== 1 || !complete(value)) return null;
  const scores = w.cells
    .map((row) => row[phase])
    .filter((c) => c.presence === 1 && complete(c));
  return {
    rank: 1 + scores.filter((c) => c.preference > value.preference).length,
    tied: scores.filter((c) => c.preference === value.preference).length > 1,
    count: scores.length,
  };
}

export function compareRounds(
  first: Wear,
  firstKey: number[],
  again: Wear,
  againKey: number[],
  i: number,
  j: number,
) {
  if (
    !first.locked ||
    !again.locked ||
    first.id !== again.source ||
    !validIds(firstKey, 3) ||
    !validIds(againKey, 2) ||
    !againKey.every((id) => firstKey.includes(id))
  )
    return null;
  const a = first.cells[firstKey.indexOf(againKey[i])][j],
    b = again.cells[i][j];
  if (!complete(a) || !complete(b) || a.presence !== 1 || b.presence !== 1)
    return null;
  return { from: a.preference, to: b.preference };
}
