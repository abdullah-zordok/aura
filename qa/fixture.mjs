export function fixture() {
  const line = {
    ids: [0],
    size: 0,
    qty: 2,
    wrap: true,
    card: 1,
    ribbon: 2,
    engraved: true,
    options: null,
  };
  const entries = [0, 1, 2].map((i) => [
    [i, i],
    [-1, -1],
    [-1, -1],
  ]);
  return {
    version: 1,
    en: true,
    favorites: [0, 2],
    comparison: [0, 5],
    phase: 1,
    answers: [[0], [1], [1], [2], [5]],
    discovery: [0, 2],
    allowed: null,
    cart: [line],
    order: [{ ...line, ids: [0, 2, 5], qty: 1, engraved: false }],
    journal: [{ ids: [0, 2, 5], entries }],
    trials: [
      {
        token: "deafbeef-aaaa-4bbb-9999-111111111111",
        ids: null,
        entries,
        stage: 1,
        time: 0,
        cursor: 2,
        pick: -1,
      },
    ],
  };
}
