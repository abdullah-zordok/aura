import { scents, notes } from "./domain.ts";

export type Search = { base: number; keep: number; omit: number };
export const searchKey = "aura-scent-finder-v1";

export function initial(base = 0): Search {
  return { base, keep: -1, omit: -1 };
}
export function decodeSearch(raw: string | null): Search | null {
  if (raw === null) return null;
  const x = JSON.parse(raw);
  if (x?.version !== 1 || typeof x.scent !== "string")
    throw Error("Invalid saved search");
  const base = scents.findIndex((s) => s.id === x.scent);
  if (
    base < 0 ||
    !Number.isInteger(x.keep) ||
    !Number.isInteger(x.omit) ||
    (x.keep !== -1 && !scents[base].layers.includes(x.keep)) ||
    (x.omit !== -1 && (!notes[x.omit] || x.omit === x.keep))
  )
    throw Error("Invalid notes");
  return { base, keep: x.keep, omit: x.omit };
}
export function encodeSearch({ base, keep, omit }: Search) {
  const raw = JSON.stringify({
    version: 1,
    scent: scents[base].id,
    keep,
    omit,
  });
  decodeSearch(raw);
  return raw;
}

export function findScents({ base, keep, omit }: Search) {
  const source = scents[base];
  if (!source || (keep !== -1 && !source.layers.includes(keep))) return [];
  return scents
    .flatMap((s) => {
      if (
        s.index === base ||
        s.layers.includes(omit) ||
        (keep !== -1 && !s.layers.includes(keep))
      )
        return [];
      const same = s.family === source.family;
      const shared = source.layers.filter((n) => s.layers.includes(n));
      if (!same && !shared.length) return [];
      return [
        {
          id: s.index,
          same,
          shared,
          aligned: shared.filter(
            (n) => s.layers.indexOf(n) === source.layers.indexOf(n),
          ),
          lost: source.layers.filter((n) => !s.layers.includes(n)),
          gained: s.layers.filter((n) => !source.layers.includes(n)),
        },
      ];
    })
    .sort(
      (a, b) =>
        b.shared.length - a.shared.length ||
        b.aligned.length - a.aligned.length ||
        Number(b.same) - Number(a.same) ||
        a.id - b.id,
    );
}
