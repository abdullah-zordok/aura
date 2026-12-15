import { bookKey, decode, newBook, type Book } from "./journal.ts";
export type Trial = Book & {
  stage: 0 | 1 | 2;
  cursor: number;
  time: number;
  pick: number;
};
export const trialKey = "aura-blind-v1";
export function startTrial(
  ids: number[],
  random = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296,
): Trial {
  const b = newBook(ids);
  for (let i = 2; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [b.ids[i], b.ids[j]] = [b.ids[j], b.ids[i]];
  }
  return { ...b, stage: 0, cursor: 0, time: 0, pick: -1 };
}
export function filled(pair: number[]) {
  return pair.every((v) => v >= 0);
}
export function canCompare(x: Trial) {
  return x.entries.every((row) => filled(row[x.time]));
}
export function advance(x: Trial) {
  if (!canCompare(x)) return false;
  if (x.stage === 0) x.stage = 1;
  else if (x.stage === 1) x.stage = 2;
  else return false;
  return true;
}
export function parseTrials(raw: string | null): Trial[] {
  if (raw === null) return [];
  const obj = JSON.parse(raw);
  const books = decode(raw);
  return books.map((b, i) => {
    const { stage, cursor, time, pick } = obj.books[i];
    const t = { ...b, stage, cursor, time, pick };
    if (
      ![0, 1, 2].every((k) => [0, 1, 2].includes([stage, cursor, time][k])) ||
      ![-1, 0, 1, 2].includes(pick) ||
      (stage !== 2 && pick !== -1) ||
      (stage !== 0 && !canCompare(t))
    )
      throw Error("Invalid trial");
    return t;
  });
}
export function saveTrial(storage: Storage, x: Trial, remove = false) {
  const books = parseTrials(storage.getItem(trialKey)).filter(
    (b) => bookKey(b.ids) !== bookKey(x.ids),
  );
  if (!remove) books.unshift(x);
  const safe = parseTrials(JSON.stringify({ version: 1, books }));
  storage.setItem(trialKey, JSON.stringify({ version: 1, books: safe }));
}
