export const notes = [
  ["برغموت", "Bergamot"],
  ["أوراق التين", "Fig leaf"],
  ["أرز", "Cedar"],
  ["ليمون", "Lemon"],
  ["زهر البرتقال", "Neroli"],
  ["مسك", "Musk"],
  ["ورد", "Rose"],
  ["ياسمين", "Jasmine"],
  ["صندل", "Sandalwood"],
  ["ملح البحر", "Sea salt"],
  ["مريمية", "Sage"],
  ["نجيل الهند", "Vetiver"],
  ["هيل", "Cardamom"],
  ["برتقال دموي", "Blood orange"],
  ["كركديه", "Hibiscus"],
  ["عرعر", "Juniper"],
  ["نعناع", "Mint"],
  ["شاي أخضر", "Green tea"],
  ["فلفل أسود", "Black pepper"],
  ["زعفران", "Saffron"],
  ["جاوي", "Benzoin"],
  ["صنوبر", "Pine"],
  ["طحالب البحر", "Sea kelp"],
  ["كمثرى", "Pear"],
  ["زنجبيل", "Ginger"],
];
export const questions = [
  [
    ["ما الإحساس الذي تبحث عنه؟", "How do you want to feel?"],
    ["هدوء", "Calm"],
    ["انتعاش", "Refreshed"],
    ["دفء", "Warm"],
    ["ثقة", "Confident"],
  ],
  [
    ["لأي مناسبة؟", "What’s the occasion?"],
    ["عمل", "Work"],
    ["لقاء", "Gathering"],
    ["يوم عادي", "Everyday"],
    ["احتفال", "Celebration"],
  ],
  [
    ["متى ترتديه؟", "When will you wear it?"],
    ["نهارًا", "Day"],
    ["مساءً", "Evening"],
  ],
  [
    ["ما الشدة المناسبة؟", "How intense?"],
    ["خفيف", "Light"],
    ["متوازن", "Balanced"],
    ["قوي", "Bold"],
  ],
  [["ما الذي تفضّل استبعاده؟", "Which notes should we leave out?"], ...notes],
];
export const families = [
  ["خشبي", "Woody"],
  ["حمضي", "Citrus"],
  ["زهري", "Floral"],
  ["بحري", "Marine"],
  ["أخضر", "Green"],
  ["عنبري", "Amber"],
];
const arabicNames = [
  "سيلف",
  "سولا",
  "فلور",
  "ريف",
  "بروم",
  "زيست",
  "روزيا",
  "ناكر",
  "فِن",
  "سيرين",
  "ساندر",
  "بريز",
  "أربور",
  "ماريس",
  "لومي",
  "فارو",
];
function scent(
  id: string,
  family: number,
  tags: number[][],
  layers: number[],
  price: number,
  color: string,
  story: string[],
  sample = true,
  large = family !== 2,
) {
  return {
    id,
    family,
    tags,
    layers,
    color,
    story,
    sample,
    sizes: [
      { ml: 50, price, available: true },
      { ml: 100, price: price + 16000, available: large },
    ],
  };
}
export const scents = [
  scent("Sylve", 0, [[0, 3], [1, 3], [1], [2]], [0, 1, 2], 42000, "#007654", [
    "برغموت لامع، وأوراق تين خضراء تستقر على خشب الأرز.",
    "Bright bergamot and green fig leaves settle into cedarwood.",
  ]),
  scent("Sola", 1, [[1, 3], [0, 2], [0], [0]], [3, 4, 5], 32000, "#659130", [
    "قشرة ليمون طازجة، يليها زهر البرتقال ومسك رقيق.",
    "Fresh lemon peel gives way to neroli and delicate musk.",
  ]),
  scent("Flor", 2, [[2, 0], [1, 3], [0, 1], [1]], [6, 7, 8], 39000, "#a52f3b", [
    "ورد نديّ يلتقي الياسمين فوق خشب الصندل.",
    "Dewy rose meets jasmine on a sandalwood base.",
  ]),
  scent(
    "Rive",
    3,
    [[1, 0], [0, 2], [0, 1], [1]],
    [9, 10, 11],
    36000,
    "#157990",
    [
      "نسمة مالحة تمرّ عبر المريمية وتترك أثرًا ترابيًا.",
      "A salty breeze crosses sage, leaving an earthy trail.",
    ],
  ),
  scent("Brume", 0, [[2, 3], [1, 3], [1], [1]], [12, 10, 2], 47000, "#ae592c", [
    "هيل أخضر ومريمية فوق خشب أرز جاف.",
    "Green cardamom and sage over dry cedar.",
  ]),
  scent("Zeste", 1, [[1, 2], [0, 1], [0], [1]], [13, 7, 5], 38000, "#cb4718", [
    "عصير البرتقال الدموي يلتقي الياسمين ومسكًا خفيفًا.",
    "Blood orange juice meets jasmine and sheer musk.",
  ]),
  scent("Rosea", 2, [[2, 3], [2, 3], [1], [2]], [14, 6, 8], 44000, "#ba2043", [
    "حموضة الكركديه تسبق وردًا دافئًا وصندلًا ناعمًا.",
    "Tart hibiscus opens onto rose and soft sandalwood.",
  ]),
  scent("Nacre", 3, [[0, 1], [0, 2], [0], [0]], [15, 9, 11], 41000, "#008d9c", [
    "عرعر صنوْبري وملح البحر فوق جذور نجيل الهند.",
    "Piney juniper and sea salt over vetiver roots.",
  ]),
  scent("Fenn", 4, [[1, 0], [2, 0], [0], [0]], [16, 17, 11], 35000, "#359a53", [
    "نعناع بارد ينساب إلى شاي أخضر ثم نجيل الهند.",
    "Cool mint unfolds into green tea and earthy vetiver.",
  ]),
  scent(
    "Serein",
    4,
    [[0, 2], [0, 1], [0, 1], [1]],
    [0, 17, 5],
    40000,
    "#538023",
    [
      "برغموت مشرق يهدأ مع الشاي ومسك نظيف.",
      "Bright bergamot softens into tea and clean musk.",
    ],
    true,
    false,
  ),
  scent(
    "Cendre",
    5,
    [[3, 2], [3, 1], [1], [2]],
    [18, 19, 20],
    49000,
    "#c5562d",
    [
      "فلفل أسود يتبعه زعفران ثم دفء الجاوي.",
      "Black pepper gives way to saffron and warm benzoin.",
    ],
  ),
  scent(
    "Braise",
    5,
    [[2, 0], [2, 3], [1], [1]],
    [12, 6, 20],
    45000,
    "#a62c24",
    [
      "هيل أخضر وورد أحمر فوق أثر راتنجي حلو.",
      "Green cardamom and red rose over sweet resin.",
    ],
    false,
  ),
  scent("Arbor", 0, [[0, 1], [2, 1], [0], [0]], [21, 1, 2], 37000, "#368367", [
    "رائحة إبر الصنوبر في الصباح، ثم ورق التين على خشب أرز صافٍ.",
    "Morning pine needles, fig leaves and a sheer cedar finish.",
  ]),
  scent(
    "Maris",
    3,
    [[3, 1], [3, 1], [1], [2]],
    [9, 22, 11],
    48000,
    "#0864a1",
    [
      "رذاذ مالح يعقبه عمق الطحالب البحرية وجذور نجيل الهند.",
      "Sea spray over dark kelp and the earthy roots of vetiver.",
    ],
    true,
    false,
  ),
  scent(
    "Lumi",
    2,
    [[0, 1], [2, 1], [0], [0]],
    [23, 7, 5],
    34000,
    "#c34557",
    [
      "كمثرى مقطوفة حديثًا بين زهور الياسمين فوق مسك رقيق.",
      "Freshly picked pear and jasmine on a veil of musk.",
    ],
    true,
    true,
  ),
  scent(
    "Faro",
    1,
    [[3, 2], [3, 1], [0, 1], [2]],
    [13, 24, 8],
    46000,
    "#d56609",
    [
      "برتقال دموي تتبعه حرارة الزنجبيل وتستقر على خشب الصندل.",
      "Blood orange, a flare of fresh ginger and smooth sandalwood.",
    ],
  ),
].map((s, index) => ({ ...s, index, ar: arabicNames[index] }));
export type Scent = (typeof scents)[number];
export type Answers = number[][];
export const blank = (): Answers => [[], [], [], [], []];
export function rank(a: Answers) {
  return scents
    .filter((s) => !s.layers.some((n) => a[4].includes(n)))
    .map((s) => {
      const matches = s.tags.map((t, i) => t.includes(a[i][0]));
      return {
        s,
        matches,
        score: matches.reduce((v, m, i) => v + (m ? [4, 3, 2, 1][i] : 0), 0),
      };
    })
    .sort((x, y) => y.score - x.score);
}
const segmenter = new Intl.Segmenter("ar", { granularity: "grapheme" });
export function letters(t: string) {
  return Array.from(segmenter.segment(t), (v) => v.segment);
}
export type Item = {
  ids: number[];
  size: number;
  text: string;
  redacted?: boolean;
  wrap: boolean;
  options?: number[];
  ribbon: number;
  card: number;
  message: string;
};
export type Line = Item & { qty: number };
export const fresh = (id: number): Item => ({
  ids: [id],
  size: 0,
  text: "",
  wrap: false,
  ribbon: 0,
  card: 0,
  message: "",
});
export function key(i: Item) {
  return JSON.stringify([
    i.ids.slice().sort(),
    i.size,
    i.text,
    !!i.redacted,
    i.wrap,
    i.ribbon,
    i.card,
    i.message,
  ]);
}
export function packaging(i: Item) {
  if (
    ![0, 1, 2].includes(i.ribbon) ||
    ![0, 1, 2].includes(i.card) ||
    letters(i.message).length > 80 ||
    (!i.wrap && (i.ribbon || i.card)) ||
    (!i.card && i.message)
  )
    throw Error("Invalid gift");
  return (i.wrap ? 2000 : 0) + (i.card ? 1000 : 0);
}
export function unit(i: Item) {
  const extra = packaging(i);
  if (i.options && i.ids.some((id) => !i.options!.includes(id)))
    throw Error("Excluded scent");
  if (!i.ids.every((n) => Number.isInteger(n) && scents[n]))
    throw Error("Unknown scent");
  if (
    i.ids.length === 3 &&
    new Set(i.ids).size === 3 &&
    i.ids.every((id) => scents[id].sample) &&
    !i.text &&
    i.size === 0
  )
    return 9000 + extra;
  const sku = scents[i.ids[0]]?.sizes[i.size];
  if (i.ids.length !== 1 || !sku?.available || letters(i.text).length > 14)
    throw Error("Invalid selection");
  return sku.price + (i.text.trim() || i.redacted ? 3000 : 0) + extra;
}
export function add(b: Line[], i: Item, qty = 1) {
  unit(i);
  const row = b.find((l) => key(l) === key(i));
  if (row) row.qty += qty;
  else b.push({ ...i, ids: [...i.ids], qty });
}
export const total = (b: Line[]) => b.reduce((v, l) => v + l.qty * unit(l), 0);

export function matchesSearch(s: Scent, input: string) {
  const norm = (v: string) =>
    v
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u064B-\u065F\u0640]/g, "");
  return [
    s.id,
    s.ar,
    ...families[s.family],
    ...s.layers.flatMap((i) => notes[i]),
  ].some((text) => norm(text).includes(norm(input)));
}
export function eligibleSamples(exclude: number[]) {
  return scents
    .filter((s) => s.sample && !s.layers.some((note) => exclude.includes(note)))
    .map((s) => s.index);
}
export function complements(pair: number[], exclude: number[]) {
  const available = eligibleSamples(exclude);
  if (
    pair.length !== 2 ||
    pair[0] === pair[1] ||
    !pair.every((i) => available.includes(i))
  )
    return [];
  const families = pair.map((id) => scents[id].family),
    layers = pair.flatMap((id) => scents[id].layers);
  function novelty(id: number) {
    return (
      (families.includes(scents[id].family) ? 0 : 4) +
      scents[id].layers.filter((n) => !layers.includes(n)).length
    );
  }
  return available
    .filter((i) => !pair.includes(i))
    .sort((a, b) => novelty(b) - novelty(a));
}
