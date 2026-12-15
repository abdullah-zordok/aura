import { scents, type Line } from "./domain.ts";
import { type Shelf, encodeWardrobe } from "./wardrobe.ts";

// Strip private checkout fields before building any shelf view.
export function purchases(lines: Line[]) {
  const grouped = new Map<
    number,
    { ml: number; qty: number; gift: boolean }[]
  >();
  for (const l of lines) {
    if (l.ids.length !== 1) continue;
    const id = l.ids[0],
      sku = scents[id]?.sizes[l.size];
    if (!sku || !Number.isInteger(l.qty) || l.qty < 1) continue;
    const variants = grouped.get(id) ?? [];
    const gift = l.wrap || !!l.text;
    const same = variants.find((v) => v.ml === sku.ml && v.gift === gift);
    if (same) same.qty += l.qty;
    else variants.push({ ml: sku.ml, qty: l.qty, gift });
    grouped.set(id, variants);
  }
  return [...grouped].map(([id, variants]) => ({ id, variants }));
}
export function planShelf(
  lines: Line[],
  shelves: Shelf[],
  occasion: number,
  strength: number,
  exclude: number[],
  avoid: number[],
  selected: number[],
) {
  const current = shelves.find((s) => s.occasion === occasion);
  const target = current ?? { occasion, strength, ids: [], excluded: exclude };
  const available =
    Number.isInteger(occasion) &&
    occasion >= 0 &&
    occasion < 4 &&
    (!!current || shelves.length < 4);
  const blocked = new Set([...avoid, ...target.excluded]);
  const entries = purchases(lines).map((item) => {
    const already = target.ids.includes(item.id);
    const conflicts = scents[item.id].layers.filter((n) => blocked.has(n));
    const eligible =
      available &&
      !already &&
      !conflicts.length &&
      target.ids.length < scents.length;
    return {
      ...item,
      already,
      conflicts,
      eligible,
      chosen: eligible && selected.includes(item.id),
    };
  });
  const additions = entries.filter((e) => e.chosen).map((e) => e.id);
  const after = [...target.ids, ...additions];
  const ready =
    available &&
    additions.length > 0 &&
    additions.length === selected.length &&
    after.length <= scents.length &&
    [0, 1, 2].includes(target.strength);
  return { current, target, entries, available, additions, after, ready };
}
export function applyShelf(
  shelves: Shelf[],
  plan: ReturnType<typeof planShelf>,
) {
  if (!plan.ready) return;
  const { target, after, current } = plan;
  const index = shelves.findIndex((s) => s.occasion === target.occasion);
  if ((shelves[index] ?? undefined) !== current) return;
  const next = shelves.slice();
  next[index < 0 ? shelves.length : index] = { ...target, ids: after };
  encodeWardrobe(next);
  return next;
}
