import { canCompare, type Trial } from "./blind.ts";
import { bookKey, type Book } from "./journal.ts";

function compareField(blind: number, journal: number) {
  return {
    blind,
    journal,
    state:
      blind < 0 || journal < 0
        ? "missing"
        : blind === journal
          ? "same"
          : "different",
  };
}

export function reflection(
  x: Trial,
  saved: Book[],
  drafts: ReadonlyMap<string, Book>,
  time: number,
) {
  if (x.stage !== 2 || !canCompare(x) || ![0, 1, 2].includes(time)) return null;
  const key = bookKey(x.ids);
  const pending = drafts.get(key);
  const draft = pending && bookKey(pending.ids) === key ? pending : undefined;
  const journal = draft ?? saved.find((b) => bookKey(b.ids) === key);
  const rows = x.ids.map((id, code) => {
    const slot = journal?.ids.indexOf(id);
    const compare = (field: number) =>
      compareField(
        x.entries[code][time][field],
        slot === undefined || slot < 0
          ? -1
          : journal!.entries[slot][time][field],
      );
    const mood = compare(0),
      rating = compare(1);
    return {
      id,
      code,
      mood,
      rating,
      complete: mood.state !== "missing" && rating.state !== "missing",
    };
  });
  const agreement = (field: "rating" | "mood") => {
    const comparable = rows.filter((r) => r[field].state !== "missing");
    return {
      same: comparable.filter((r) => r[field].state === "same").length,
      compared: comparable.length,
    };
  };
  return {
    agreements: { mood: agreement("mood"), rating: agreement("rating") },
    rows,
    source: draft ? "draft" : journal ? "saved" : "none",
    count: rows.filter((row) => row.complete).length,
  };
}
