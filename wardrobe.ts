import { scents, notes } from "./domain.ts";
import type { Trial } from "./blind.ts";

export type Shelf = {
  occasion: number;
  strength: number;
  ids: number[];
  excluded: number[];
};
export const wardrobeKey = "aura-wardrobe-v1";
const valid = (n: number, size: number) =>
  Number.isInteger(n) && n >= 0 && n < size;
const idList = (v: number[], size: number) =>
  Array.isArray(v) &&
  v.length <= size &&
  new Set(v).size === v.length &&
  v.every((n) => valid(n, size));

export function decodeWardrobe(raw: string | null): Shelf[] {
  if (raw === null) return [];
  const data = JSON.parse(raw);
  if (
    data.version !== 1 ||
    !Array.isArray(data.shelves) ||
    data.shelves.length > 4
  )
    throw Error("Invalid wardrobe");
  const seen = new Set<number>();
  return data.shelves.map(({ occasion, strength, ids, excluded }: Shelf) => {
    if (
      !valid(occasion, 4) ||
      seen.has(occasion) ||
      !valid(strength, 3) ||
      !idList(ids, scents.length) ||
      !idList(excluded, notes.length)
    )
      throw Error("Invalid shelf");
    seen.add(occasion);
    return { occasion, strength, ids, excluded };
  });
}
export function encodeWardrobe(shelves: Shelf[]) {
  const safe = decodeWardrobe(JSON.stringify({ version: 1, shelves }));
  return JSON.stringify({ version: 1, shelves: safe });
}
export function library(fav: number[], trials: Iterable<Trial>) {
  return [
    ...new Set([
      ...fav,
      ...Array.from(trials)
        .filter((x) => x.stage === 2)
        .flatMap((x) => x.ids),
    ]),
  ];
}
export function candidates(shelves: Shelf[], index: number, avoid: number[]) {
  const shelf = shelves[index];
  if (!shelf) return [];
  const taken = new Set(shelves.flatMap((r) => r.ids));
  const families = new Set(shelf.ids.map((i) => scents[i].family));
  const blocked = new Set([...avoid, ...shelf.excluded]);
  return scents
    .filter(
      (s) =>
        !taken.has(s.index) &&
        s.tags[1].includes(shelf.occasion) &&
        s.sizes.some((sku) => sku.available) &&
        !s.layers.some((n) => blocked.has(n)),
    )
    .map((s) => {
      const distance = Math.abs(s.tags[3][0] - shelf.strength);
      const newFamily = !families.has(s.family);
      return { s, newFamily, distance };
    })
    .sort(
      (a, b) =>
        a.distance - b.distance ||
        Number(b.newFamily) - Number(a.newFamily) ||
        a.s.index - b.s.index,
    );
}
