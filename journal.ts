import { scents } from "./domain.ts";
export const times = [
  ["البداية", "Opening"],
  ["بعد ساعة", "After 1 hour"],
  ["نهاية اليوم", "End of day"],
];
export const moods = [
  ["منعش", "Fresh"],
  ["دافئ", "Warm"],
  ["ناعم", "Soft"],
  ["حاد", "Sharp"],
  ["هادئ", "Quiet"],
];
export const ratings = [
  ["لا يناسبني", "Pass"],
  ["أجرّبه مجددًا", "Try again"],
  ["أحببته", "Love it"],
];
export type Book = { ids: number[]; entries: number[][][] };
export const newBook = (ids: number[]): Book => ({
  ids: [...ids],
  entries: ids.map(() => times.map(() => [-1, -1])),
});
export const bookKey = (ids: number[]) => ids.toSorted().join("-");
export function decode(raw: string | null): Book[] {
  if (!raw) return [];
  const data = JSON.parse(raw);
  const range = (n: number, max: number) =>
    Number.isInteger(n) && n >= -1 && n < max;
  if (
    data.version !== 1 ||
    !Array.isArray(data.books) ||
    data.books.length >
      (scents.length * (scents.length - 1) * (scents.length - 2)) / 6
  )
    throw Error("Invalid journal");
  const books: Book[] = data.books.map((b: Book) => {
    if (
      !Array.isArray(b.ids) ||
      b.ids.length !== 3 ||
      new Set(b.ids).size !== 3 ||
      !b.ids.every((n) => range(n, scents.length) && n >= 0) ||
      !Array.isArray(b.entries) ||
      b.entries.length !== 3 ||
      !b.entries.every(
        (row) =>
          Array.isArray(row) &&
          row.length === 3 &&
          row.every(
            (p) =>
              Array.isArray(p) &&
              p.length === 2 &&
              range(p[0], moods.length) &&
              range(p[1], ratings.length),
          ),
      )
    )
      throw Error("Invalid entries");
    return { ids: b.ids, entries: b.entries };
  });
  if (new Set(books.map((b) => bookKey(b.ids))).size !== books.length)
    throw Error("Duplicate journal");
  return books;
}
export function compareNotes(ids: number[]) {
  return [...new Set(ids.flatMap((i) => scents[i].layers))]
    .map((note) => ({
      note,
      present: ids.map((i) => scents[i].layers.includes(note)),
    }))
    .sort(
      (a, b) =>
        b.present.filter(Boolean).length - a.present.filter(Boolean).length,
    );
}
