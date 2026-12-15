import {
  add,
  key,
  scents,
  total,
  unit,
  type Item,
  type Line,
} from "./domain.ts";
export const limitMl = 5000;
export function parseMl(raw: string) {
  const clean = raw
    .trim()
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776));
  if (!/^\d+$/.test(clean)) return null;
  const n = Number(clean);
  return n >= 1 && n <= limitMl ? n : null;
}
type Offer = { size: number; ml: number; price: number };
type Mix = {
  rows: (Offer & { qty: number })[];
  cost: number;
  volume: number;
  count: number;
};
export function optimize(target: number, offers: Offer[]) {
  if (
    !Number.isInteger(target) ||
    target < 1 ||
    target > limitMl ||
    offers.length === 0 ||
    offers.length > 2 ||
    offers.some(
      (v) =>
        !Number.isSafeInteger(v.ml) ||
        v.ml < 1 ||
        !Number.isSafeInteger(v.price) ||
        v.price < 1,
    )
  )
    throw Error("Invalid capacity or price");
  // For each count of the first SKU, extra units of the other can only increase cost and volume.
  const [a, b] = offers;
  const plans: Mix[] = [];
  for (let i = 0; i <= Math.ceil(target / a.ml); i++) {
    const rest = target - i * a.ml;
    if (rest > 0 && !b) continue;
    const j = rest > 0 ? Math.ceil(rest / b.ml) : 0;
    const rows = [{ ...a, qty: i }, ...(j ? [{ ...b, qty: j }] : [])].filter(
      (r) => r.qty > 0,
    );
    plans.push({
      rows,
      cost: i * a.price + (j ? j * b.price : 0),
      volume: i * a.ml + (j ? j * b.ml : 0),
      count: i + j,
    });
  }
  const best = plans.toSorted(
    (x, y) => x.cost - y.cost || x.volume - y.volume || x.count - y.count,
  )[0];
  const lean = plans.toSorted(
    (x, y) => x.volume - y.volume || x.cost - y.cost || x.count - y.count,
  )[0];
  return lean.volume < best.volume ? [best, lean] : [best];
}
export function bundle(item: Item, target: number, bag: Line[], index = 0) {
  if (item.ids.length !== 1) throw Error("Choose one scent");
  const base = { ...item, text: item.text.trim() };
  const sizes = scents[item.ids[0]].sizes;
  const offers = sizes.flatMap((sku, size) =>
    sku.available ? [{ ml: sku.ml, size, price: unit({ ...base, size }) }] : [],
  );
  const plans = optimize(target, offers),
    plan = plans[index];
  if (!plan) throw Error("Unknown option");
  const next = structuredClone(bag);
  const before = total(bag);
  const rows = plan.rows.map((r) => {
    const line = { ...base, size: r.size };
    const existing = bag.find((x) => key(x) === key(line))?.qty ?? 0;
    add(next, line, r.qty);
    return { ...r, existing };
  });
  const after = total(next);
  if (after - before !== plan.cost || !Number.isSafeInteger(after))
    throw Error("Inconsistent quote");
  return { plans, plan, rows, before, after, next };
}
export function commitBundle(
  item: Item,
  target: number,
  bag: Line[],
  index: number,
  approved: ReturnType<typeof bundle>,
) {
  const updated = bundle(item, target, bag, index);
  if (JSON.stringify(updated) !== JSON.stringify(approved))
    throw Error("Changed selection");
  return updated.next;
}
