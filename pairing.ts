import { scents, eligibleSamples, letters } from "./domain.ts";
export const pairKey = "aura-pairs-v1";
export type Pair = { title: string; ids: number[]; event: number };
export function distinct(ids: number[]) {
  return (
    Array.isArray(ids) &&
    ids.length === 2 &&
    ids[0] !== ids[1] &&
    ids.every((i) => Number.isInteger(i) && !!scents[i])
  );
}
export function readPairs(raw: string | null): Pair[] {
  const data = JSON.parse(raw ?? "[]");
  if (
    !Array.isArray(data) ||
    !data.every(
      (v) =>
        v &&
        typeof v.title === "string" &&
        v.title.trim() &&
        letters(v.title).length <= 32 &&
        distinct(v.ids) &&
        [0, 1, 2, 3].includes(v.event),
    )
  )
    throw Error("Invalid pair list");
  return data.map(({ title, ids, event }) => ({ title, ids, event }));
}
export function shared([a, b]: number[]) {
  return scents[a].layers.filter((n) => scents[b].layers.includes(n));
}
export function suggestions(event: number, skip: number[]) {
  const pool = eligibleSamples(skip);
  return pool
    .flatMap((a, k) =>
      pool.slice(k + 1).map((b) => {
        const ids = [a, b],
          matches = ids.filter((i) => scents[i].tags[1].includes(event));
        const score =
          matches.length * 10 +
          shared(ids).length * 2 +
          Number(scents[a].family !== scents[b].family);
        return { ids, matches, score };
      }),
    )
    .sort((a, b) => b.score - a.score);
}
export function mergeSamples(pair: number[], prior: number[], pool: number[]) {
  const remaining = prior.filter((i) => !pair.includes(i) && pool.includes(i));
  const ready =
    distinct(pair) && pool.length >= 3 && pair.every((i) => pool.includes(i));
  const combined = [...new Set([...prior, ...pair])];
  const conflict =
    combined.length > 3 || combined.some((i) => !pool.includes(i));
  return { ready, remaining, conflict, combined };
}
