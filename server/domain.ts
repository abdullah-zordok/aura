import { z } from "zod";
import {
  scents,
  notes,
  questions,
  rank,
  unit,
  fresh,
  families,
} from "../domain.ts";

const integer = (max: number, min = 0) => z.int().min(min).max(max);
const id = integer(scents.length - 1);
const unique = (v: number[]) => new Set(v).size === v.length;
const ids = (min: number, max = min) =>
  z.array(id).min(min).max(max).refine(unique);
const sample = id.refine((i) => !!scents[i]?.sample);
const samples = (min: number) => z.array(sample).min(min).max(3).refine(unique);
const line = z.strictObject({
  ids: z.union([ids(1), samples(3)]),
  size: integer(1),
  qty: integer(9999, 1),
  wrap: z.boolean(),
  ribbon: integer(2),
  card: integer(2),
  engraved: z.boolean(),
  options: z.array(sample).max(scents.length).refine(unique).nullable(),
});
const entries = z
  .array(z.array(z.tuple([integer(4, -1), integer(2, -1)])).length(3))
  .length(3);
const journal = z.strictObject({ ids: samples(3), entries });
const trial = z
  .strictObject({
    token: z.uuid(),
    ids: samples(3).nullable(),
    entries,
    stage: integer(2),
    cursor: integer(2),
    time: integer(2),
    pick: integer(2, -1),
  })
  .refine(
    (x) =>
      (x.stage === 2) === (x.ids !== null) &&
      (x.stage === 2 || x.pick === -1) &&
      (x.stage === 0 ||
        x.entries.every((row) => row[x.time]?.every((n) => n >= 0))),
  );
const snapshot = z.strictObject({
  version: z.literal(1),
  en: z.boolean(),
  favorites: ids(0, scents.length),
  comparison: ids(2),
  phase: integer(2),
  answers: z
    .array(
      z
        .array(integer(notes.length - 1))
        .max(notes.length)
        .refine(unique),
    )
    .length(5)
    .refine((a) =>
      a.every(
        (r, k) =>
          k === 4 ||
          (r.length <= 1 &&
            r.every((i) => i < (questions[k]?.length ?? 0) - 1)),
      ),
    ),
  discovery: samples(0),
  allowed: z.array(sample).max(scents.length).refine(unique).nullable(),
  journal: z.array(journal).max(250),
  trials: z.array(trial).max(250),
  cart: z.array(line).max(250),
  order: z.array(line).max(250),
});
function checkSize(v: unknown) {
  if (Buffer.byteLength(JSON.stringify(v)) > 512 * 1024)
    throw Error("Snapshot too large");
}
export function project(
  input: unknown,
  previous: unknown | null,
): { state: unknown; tables: Record<string, unknown[]> } {
  checkSize(input);
  const s = snapshot.parse(input);
  if (s.allowed && s.discovery.some((i) => !s.allowed!.includes(i)))
    throw Error("Excluded sample");
  const price = (v: z.infer<typeof line>) => {
    if (v.ids.length === 1 && v.options !== null)
      throw Error("Unexpected bottle filter");
    const amount = unit({
      ...fresh(v.ids[0]),
      ...v,
      options: v.options ?? undefined,
      text: v.engraved ? "*" : "",
    });
    return { ...v, unit: amount, subtotal: amount * v.qty };
  };
  const cart = s.cart.map(price),
    order = s.order.map(price);
  const sum = (lines: typeof cart) =>
    lines.reduce((total, l) => total + l.subtotal, 0);
  const recommendations = s.answers.slice(0, 4).some((r) => r.length)
    ? rank(s.answers)
        .slice(0, 3)
        .map((r) => ({ id: r.s.index, score: r.score, matches: r.matches }))
    : [];
  const sets: unknown[] = [],
    ratings: unknown[] = [];
  const keys = new Set<string>(),
    tokens = new Set<string>();
  const seen = new Map(
    (previous as { trials?: z.infer<typeof trial>[] } | null)?.trials?.map(
      (x) => [x.token, x],
    ),
  );
  for (const b of [...s.journal, ...s.trials]) {
    const blind = "token" in b;
    if (blind) {
      const old = seen.get(b.token);
      if (
        tokens.has(b.token) ||
        (old?.stage === 2 &&
          (b.stage !== 2 ||
            old.ids?.join() !== b.ids?.join() ||
            JSON.stringify(old.entries) !== JSON.stringify(b.entries)))
      )
        throw Error("Invalid test revision");
      tokens.add(b.token);
    }
    const key =
      (blind ? "test:" : "journal:") +
      (b.ids?.slice().sort().join("-") ?? (blind ? b.token : ""));
    if (keys.has(key)) throw Error("Duplicate set");
    keys.add(key);
    sets.push({
      key,
      ids: b.ids,
      source: blind ? "test" : "journal",
      stage: blind ? b.stage : null,
      pick: blind ? b.pick : null,
    });
    b.entries.forEach((row, k) =>
      row.forEach(([mood, rating], time) => {
        if (mood >= 0 || rating >= 0)
          ratings.push({
            key,
            slot: "ABC"[k],
            id: b.ids?.[k] ?? null,
            time,
            mood,
            rating,
          });
      }),
    );
  }
  if (s.discovery.length)
    sets.push({ key: "discovery", ids: s.discovery, source: "discovery" });
  const tables = {
    perfumes: scents.map(({ index, id, ar, layers, family, tags, sample }) => ({
      index,
      id,
      ar,
      layers,
      family,
      familyNames: families[family],
      tags,
      sample,
    })),
    ingredients: notes.map(([ar, en], id) => ({ id, ar, en })),
    variants: scents.flatMap((s) =>
      s.sizes.map((sku, size) => ({ id: s.index, size, ...sku })),
    ),
    preferences: [
      {
        en: s.en,
        answers: s.answers,
        comparison: s.comparison,
        phase: s.phase,
        recommendations,
        allowed: s.allowed,
      },
    ],
    sample_sets: sets,
    ratings,
    carts: cart,
    orders: order.length ? [{ lines: order, total: sum(order) }] : [],
    favorites: s.favorites.map((id, position) => ({ id, position })),
  };
  if (Object.values(tables).reduce((n, rows) => n + rows.length, 0) > 2500)
    throw Error("Too many rows");
  const state = {
    ...s,
    computed: { recommendations, cartTotal: sum(cart), orderTotal: sum(order) },
  };
  checkSize(state);
  return { state, tables };
}
