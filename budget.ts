import { type Item, scents, unit } from "./domain.ts";
import { distance } from "./atlas.ts";
export function ceiling(input: string) {
  const clean = input
    .trim()
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
    .replace(/[٫,]/, ".");
  if (!clean) return Infinity;
  if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(clean)) return NaN;
  const [whole, part = ""] = clean.split(".");
  return Number(whole) * 100 + Number(part.padEnd(2, "0"));
}
export function quote(id: number, size: number, gift: Item) {
  const sku = scents[id]?.sizes[size];
  if (!sku?.available) return null;
  const item: Item = { ...gift, text: gift.text.trim(), ids: [id], size };
  const total = unit(item);
  return {
    id,
    size,
    item,
    total,
    base: sku.price,
    ml: sku.ml,
    per: total / sku.ml,
  };
}
export type Quote = NonNullable<ReturnType<typeof quote>>;
export function compareCost(a: Quote, b: Quote) {
  return a.total === b.total ? 0 : a.total < b.total ? -1 : 1;
}
export function alternative(current: Quote, limit: number, skip: number[]) {
  return scents
    .filter((s) => !s.layers.some((n) => skip.includes(n)))
    .flatMap((s) => s.sizes.map((_, k) => quote(s.index, k, current.item)))
    .filter(
      (v): v is Quote =>
        !!v &&
        v.total <= limit &&
        (v.id !== current.id || v.size !== current.size),
    )
    .sort(
      (a, b) =>
        distance(a.id, current.id) - distance(b.id, current.id) ||
        Number(b.size === current.size) - Number(a.size === current.size) ||
        compareCost(a, b) ||
        a.id - b.id,
    )[0];
}
