import { scents } from "./domain.ts";
import type { Shelf } from "./wardrobe.ts";
export type Packing = {
  events: number[];
  limit: number;
  pinned: number[];
  banned: number[];
  checked: number[];
};
export const emptyPacking = (): Packing => ({
  events: [],
  limit: 2,
  pinned: [],
  banned: [],
  checked: [],
});
export function refreshPacking(
  state: Packing,
  shelves: Shelf[],
  skip: number[],
) {
  const all = new Set(shelves.flatMap((s) => s.ids));
  const events = state.events.filter((o) =>
    shelves.some((s) => s.occasion === o),
  );
  const banned = state.banned.filter((id) => all.has(id));
  const pinned = state.pinned.filter(
    (id) =>
      all.has(id) &&
      !banned.includes(id) &&
      !scents[id].layers.some((n) => skip.includes(n)),
  );
  return {
    ...state,
    events,
    banned,
    pinned,
    checked: state.checked.filter((id) => all.has(id)),
  };
}
export function packPlan(shelves: Shelf[], skip: number[], state: Packing) {
  const targets = shelves.filter((s) => state.events.includes(s.occasion));
  const owned = [...new Set(shelves.flatMap((s) => s.ids))].sort(
    (a, b) => a - b,
  );
  const entries = owned.map((id) => {
    const s = scents[id],
      strength = s.tags[3][0];
    const matches = targets.map((r) => {
      const tagged = s.tags[1].includes(r.occasion);
      const blocked = s.layers.filter(
        (n) => skip.includes(n) || r.excluded.includes(n),
      );
      return {
        occasion: r.occasion,
        tagged,
        blocked,
        valid: tagged && !blocked.length,
        difference: Math.abs(strength - r.strength),
      };
    });
    return {
      id,
      strength,
      matches,
      locations: shelves
        .filter((r) => r.ids.includes(id))
        .map((r) => r.occasion),
      usable: matches.some((m) => m.valid),
    };
  });
  const pool = entries.filter((e) => e.usable && !state.banned.includes(e.id));
  const conflict =
    state.pinned.length > state.limit ||
    state.pinned.some((id) => !pool.some((e) => e.id === id));
  const ready = targets.length >= 2 && [1, 2, 3].includes(state.limit);
  const score = (picked: typeof entries) => {
    const coverage = targets.map((target, k) => {
      const eligible = picked
        .filter((e) => e.matches[k].valid)
        .sort(
          (a, b) =>
            a.matches[k].difference - b.matches[k].difference || a.id - b.id,
        );
      return {
        target,
        eligible,
        best: eligible[0],
        canCover: pool.some((e) => e.matches[k].valid),
      };
    });
    return {
      ids: picked.map((e) => e.id),
      coverage,
      count: coverage.filter((c) => c.best).length,
      delta: coverage.reduce(
        (sum, c, k) => sum + (c.best?.matches[k].difference ?? 0),
        0,
      ),
    };
  };
  let best = score([]);
  if (ready && !conflict) {
    const required = pool.filter((e) => state.pinned.includes(e.id)),
      free = pool.filter((e) => !state.pinned.includes(e.id));
    best = score(required);
    function search(list: typeof entries, index: number) {
      if (list.length >= state.limit) return;
      for (let i = index; i < free.length; i++) {
        const next = [...list, free[i]],
          v = score(next);
        if (
          v.count > best.count ||
          (v.count === best.count &&
            (v.ids.length < best.ids.length ||
              (v.ids.length === best.ids.length && v.delta < best.delta)))
        )
          best = v;
        search(next, i + 1);
      }
    }
    search(required, 0);
  }
  return { ...best, entries, targets, ready, conflict };
}
