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
/** The set that was open last. Copies saved before this field open on the first one. */
export function currentTrial(raw: string | null): string {
  if (raw === null) return "";
  const { current } = JSON.parse(raw);
  return typeof current === "string" ? current : "";
}
export function saveTrial(storage: Storage, x: Trial, remove = false) {
  const key = bookKey(x.ids);
  const books = parseTrials(storage.getItem(trialKey));
  const at = books.findIndex((b) => bookKey(b.ids) === key);
  // Keep the position so the numbered sets do not swap names after a reload.
  if (remove) {
    if (at >= 0) books.splice(at, 1);
  } else if (at < 0) books.push(x);
  else books[at] = x;
  const current = remove ? (books[0] ? bookKey(books[0].ids) : "") : key;
  const safe = parseTrials(JSON.stringify({ version: 1, books }));
  storage.setItem(
    trialKey,
    JSON.stringify({ version: 1, current, books: safe }),
  );
}
/**
 * Bring the open tests in line with the saved ones, which another tab may have
 * changed. Edits that could not be written stay, unless the saved copy is
 * already revealed: names seen in one tab must lock the ratings in the other.
 */
export function syncTrials(
  sessions: Map<string, Trial>,
  stored: Trial[],
  unsaved: Set<string>,
) {
  const saved = new Map(stored.map((x) => [bookKey(x.ids), x]));
  for (const [key, local] of sessions) {
    const x = saved.get(key);
    if (!x) {
      if (!unsaved.has(key)) sessions.delete(key);
      continue;
    }
    saved.delete(key);
    if (unsaved.has(key) && (x.stage !== 2 || local.stage === 2)) continue;
    unsaved.delete(key);
    // A new letter order means the set was started again elsewhere.
    if (x.ids.join() === local.ids.join()) Object.assign(local, x);
    else sessions.set(key, x);
  }
  for (const [key, x] of saved) sessions.set(key, x);
}
