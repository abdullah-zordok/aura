import { scents, matchesSearch } from "./domain.ts";
// Editorial coordinates, ordered by permanent catalogue index. 0 is cool or soft.
export const coordinates = [
  [2, 4],
  [2, 0],
  [3, 2],
  [0, 2],
  [3, 3],
  [3, 1],
  [4, 3],
  [0, 1],
  [0, 0],
  [2, 2],
  [4, 4],
  [4, 2],
  [1, 1],
  [0, 4],
  [1, 0],
  [3, 4],
];
export function distance(a: number, b: number) {
  const left = scents[a],
    right = scents[b];
  const [x, y] = coordinates[a],
    [u, v] = coordinates[b];
  const notes = left.layers.reduce(
    (sum, n, k) =>
      sum + (right.layers[k] === n ? 0 : right.layers.includes(n) ? 1 : 2),
    0,
  );
  return (
    Math.abs(x - u) +
    Math.abs(y - v) +
    notes +
    (left.family === right.family ? 0 : 3)
  );
}
export function alternativesTo(
  base: number,
  skip: number[],
  contrast: boolean,
  query = "",
) {
  return scents
    .filter(
      (s) =>
        s.index !== base &&
        !s.layers.some((n) => skip.includes(n)) &&
        matchesSearch(s, query.trim()),
    )
    .map((s) => ({ id: s.index, score: distance(base, s.index) }))
    .sort(
      (a, b) =>
        (contrast ? b.score - a.score : a.score - b.score) || a.id - b.id,
    );
}
