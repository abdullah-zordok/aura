import { scents } from "./domain.ts";
import type { Shelf } from "./wardrobe.ts";

export const weekKey = "aura-rotation-v1";
export const blankWeek = () => Array<number>(7).fill(-1);

export function collectionIds(fav: number[], shelves: Shelf[]) {
  return [...new Set([...fav, ...shelves.flatMap((s) => s.ids)])].filter(
    (i) => Number.isInteger(i) && !!scents[i],
  );
}

// Persist catalog names, never shelf positions, test letters or session data.
export function encodeWeek(days: number[]) {
  if (days.length !== 7) throw Error("Seven days required");
  return JSON.stringify({
    version: 1,
    days: days.map((i) => (i < 0 ? null : scents[i].id)),
  });
}
export function decodeWeek(raw: string | null): number[] {
  if (raw === null) return blankWeek();
  const data = JSON.parse(raw);
  if (
    data?.version !== 1 ||
    !Array.isArray(data.days) ||
    data.days.length !== 7
  )
    throw Error("Invalid week");
  return data.days.map((name: unknown) => {
    if (name === null) return -1;
    const i = scents.findIndex((s) => s.id === name);
    if (i < 0) throw Error("Unknown fragrance");
    return i;
  });
}

export function alternativeFor(days: number[], day: number, pool: number[]) {
  const adjacent = [days[day - 1], days[day + 1]];
  const score = (id: number) =>
    10 * adjacent.filter((v) => v === id).length +
    days.filter((v) => v === id).length;
  return (
    pool
      .filter((id) => id !== days[day])
      .sort((a, b) => score(a) - score(b))[0] ?? -1
  );
}

export function fillWeek(days: number[], pool: number[]) {
  const next = days.slice();
  for (let i = 0; i < 7; i++)
    if (next[i] === -1) next[i] = alternativeFor(next, i, pool);
  return next;
}

export function swapDays(days: number[], from: number, to: number) {
  const next = days.slice();
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}
