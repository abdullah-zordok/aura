import {link, btn, choice, mark, opening, navigationBar} from "./opening.ts";
import { createWearStore } from "./wear-store.ts";
import type { UI, createStudio } from "./wear-ui.ts";
import type { createFinder } from "./scent-finder-ui.ts";
import type { createRotation } from "./rotation-ui.ts";
import { mountCloud } from "./cloud/client.ts";
import { reflection } from "./reflection.ts";
import type { createVolume } from "./volume-ui.ts";
import { giftFace, fileName } from "./gift-image.ts";
import {
  emptyPacking,
  refreshPacking,
  packPlan,
  type Packing,
} from "./packing.ts";
import { purchases, planShelf, applyShelf } from "./transfer.ts";
import {
  ceiling,
  quote,
  compareCost,
  alternative,
  type Quote,
} from "./budget.ts";
import { distance } from "./atlas.ts";
import {
  phaseSet,
  tasteKey,
  readPref,
  votes,
  profile,
  optionsFor,
  propose,
  rotate,
} from "./taste.ts";
import { coordinates, alternativesTo } from "./atlas.ts";
import {
  pairKey,
  readPairs,
  type Pair,
  shared,
  suggestions,
  mergeSamples,
} from "./pairing.ts";
import {
  decodeWardrobe,
  encodeWardrobe,
  wardrobeKey,
  candidates,
  library,
  type Shelf,
} from "./wardrobe.ts";
import { eligibleSamples, complements, matchesSearch } from "./domain.ts";
import {
  type Trial,
  startTrial,
  advance,
  filled,
  canCompare,
  parseTrials,
  trialKey,
  saveTrial,
  currentTrial,
  syncTrials,
} from "./blind.ts";
import {
  bookKey,
  newBook,
  decode,
  compareNotes,
  times,
  moods,
  ratings,
  type Book,
} from "./journal.ts";
import "@fontsource-variable/noto-sans-arabic";
import "@fontsource/cormorant-garamond/500.css";
import "./style.css";
import {
  notes,
  questions as q,
  families,
  scents,
  blank,
  rank,
  letters,
  fresh,
  unit,
  total,
  add,
  type Item,
  type Line,
} from "./domain.ts";
import { bottle, plant } from "./art.ts";
const app = document.querySelector<HTMLElement>("#app")!;
let en = false,
  fav: number[] = [],
  answers = blank(),
  storage = true;
const valid = (v: unknown, limit: number) =>
  Array.isArray(v) &&
  v.every((n) => Number.isInteger(n) && n >= 0 && n < limit);
try {
  const x = JSON.parse(localStorage.getItem("aura-v1") || "null");
  if (
    x &&
    x.version === 1 &&
    valid(x.fav, scents.length) &&
    Array.isArray(x.answers) &&
    x.answers.length === 5 &&
    x.answers.every(
      (v: number[], i: number) =>
        valid(v, q[i].length - 1) && (i === 4 || v.length <= 1),
    )
  ) {
    en = x.en === true;
    fav = x.fav;
    answers = x.answers;
  }
} catch {
  storage = false;
}
function save() {
  try {
    localStorage.setItem(
      "aura-v1",
      JSON.stringify({ version: 1, en, fav, answers }),
    );
    storage = true;
  } catch {
    storage = false;
  }
}
let bag: Line[] = [],
  receipt: Line[] = [],
  draft = fresh(0),
  edit = -1,
  scene = 0,
  layer = 0,
  step = 0,
  filters = [-1, -1, -1, -1, 0],
  liked = false;
const t = (ar: string, eng: string) => (en ? eng : ar);
const tr = (a: string[]) => a[+en];
const num = (v: number) => v.toLocaleString(t("ar-SA-u-nu-arab", "en"));
const money = (v: number) =>
  "<bdi>" + num(v / 100) + t(" ر.س", " SAR") + "</bdi>";
const ml = (v: number) => "<bdi>" + num(v) + t(" مل", " ml") + "</bdi>";
const esc = (v: string) =>
  v.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
const name = (i: number) => '<bdi class="name">' + scents[i].id + "</bdi>";
const path = () => location.pathname.slice(1).replace(/\/$/, "");
const product = (i: number) => "fragrance/" + scents[i].id.toLowerCase();
const current = () => scents.findIndex((_, i) => path() === product(i));
const avoid = () =>
  t(
    "الاستبعاد حسب ذوقك فقط، ولا يضمن السلامة من الحساسية.",
    "Exclusions reflect taste only and do not guarantee allergy safety.",
  );
const shop = () =>
  link("collection", t("تصفّح المجموعة", "Shop collection"), "under");
const sampleTitle = () => t("مجموعة العينات", "Discovery set");
const back = () => btn("back", t("→ رجوع", "← Back"), "plain");
const labels = [
  ["المقدّمة", "Top"],
  ["القلب", "Heart"],
  ["القاعدة", "Base"],
];
const descriptions = [
  ["لمسة حمضية مرّة ومنعشة.", "A bright, bittersweet citrus spark."],
  ["خضرة ناعمة بملمس حليبي.", "Soft greens with a milky texture."],
  ["خشب جاف يبقى على البشرة.", "Dry wood that lingers on skin."],
  ["حموضة نظيفة وسريعة.", "A crisp, fleeting zest."],
  ["زهرة بيضاء بنفحة حمضية.", "White petals with a citrus edge."],
  ["أثر ناعم قريب من البشرة.", "A soft skin-like finish."],
  ["بتلات ندية وحلاوة خفيفة.", "Dewy petals, lightly sweet."],
  ["عبير زهري غني.", "A rich floral body."],
  ["خشب دافئ وناعم.", "Smooth and warm wood."],
  ["نسمة باردة ومالحة.", "A cool, saline breeze."],
  ["خضرة عشبية عطرية.", "Aromatic herbaceous greens."],
  ["جذور ترابية جافة.", "Dry, earthy roots."],
  ["توابل خضراء منعشة.", "Cool green spice."],
  ["حمضيات حلوة لاذعة.", "Sweet, tart citrus."],
  ["بتلات حمراء حامضة.", "Tart red petals."],
  ["رائحة صنوبر حادة.", "A sharp pine note."],
  ["برودة خضراء سريعة.", "A brisk cooling leaf."],
  ["شاي خفيف بمرارة ناعمة.", "Delicate tea, gently bitter."],
  ["توابل جافة لاذعة.", "A dry, peppery bite."],
  ["خيوط دافئة برائحة ترابية.", "Warm threads with an earthy edge."],
  ["راتنج ناعم بلمسة حلوة.", "Smooth, sweet resin."],
  ["إبر خضراء بعبير راتنجي.", "Resinous green needles."],
  ["عمق بحري مالح.", "Deep, briny greens."],
  ["ثمرة ندية بحلاوة خفيفة.", "Juicy and gently sweet."],
  ["دفء لاذع بطرف حمضي.", "Spicy warmth with a citrus edge."],
];
function layers(i: number) {
  const ns = scents[i].layers,
    n = ns[layer];
  return `<div class="layers"><div class="choices">${ns.map((v, j) => choice("layer:" + j, tr(labels[j]) + " · " + tr(notes[v]), layer === j)).join("")}</div><div class="detail texture${layer}">${plant(n)}<div><h3>${tr(notes[n])}</h3>${tr(descriptions[n])}${path() ? "<div>" + btn("related:" + n, t("عطور بهذه النوتة", "Find this note"), "plain") + "</div>" : ""}</div></div></div>`;
}
function home() {
  return opening(t, scene, layer, scene === 2 ? layers(0) : tr(descriptions[1])) + band();
}
function band(){
  return ` <section class="band"><div><small>AURA / 3 × 2 ML</small><h2>${sampleTitle()}</h2><p>${t("جرّب ثلاثة عطور قبل اختيار زجاجتك.", "Try three fragrances before choosing your bottle.")}</p>${link("discovery", t("اختر العينات", "Choose samples"), "primary")} ${btn("duoNew", compareTitle(), "plain")}</div><div class="homeKit">${tray([1, 0, 3])}</div></section>`;
}
// The grid keeps its links, names and image aspect ratios even before the
// detailed SVG artwork is needed. The family gallery is always drawn eagerly.
function scentArt(i: number) {
  return plant(scents[i].layers[1]) + bottle(i);
}
function drawCard(photo: HTMLElement) {
  const id = photo.dataset.art;
  if (id === undefined || !photo.isConnected) return;
  cardObserver?.unobserve(photo);
  delete photo.dataset.art;
  photo.innerHTML = photo.hasAttribute("data-flacon") ? bottle(Number(id)) : scentArt(Number(id));
}
const cardObserver = typeof IntersectionObserver === "undefined" ? null :
  new IntersectionObserver((entries) => {
    for (const entry of entries)
      if (entry.isIntersecting) drawCard(entry.target as HTMLElement);
  }, { rootMargin: "320px 0px" });
function drawAllCards() {
  app.querySelectorAll<HTMLElement>("[data-art]").forEach(drawCard);
}
window.addEventListener("beforeprint", drawAllCards);
app.addEventListener("focusin", (event) => {
  if (!(event.target instanceof Element)) return;
  const photo = event.target.closest(".catalogCard, [data-day], .sfArt")?.querySelector<HTMLElement>("[data-art]");
  if (photo) drawCard(photo);
});

function card(i: number, match?: { alternative: boolean; matches: boolean[] }) {
  const s = scents[i];
  const character = tr(families[s.family]) + " · " + tr(q[3][1 + s.tags[3][0]]);
  const price = '<strong class="cardCost">' + money(s.sizes[0].price) + "</strong>";
  const saved = fav.includes(i);
  const view = t("عرض العطر", "View scent");
  const actions = `<div class="cardButtons">
    <button data-do="fav:${i}" aria-pressed="${saved}" aria-label="${t("حفظ", "Save")} · ${shortName(i)}">
      <span aria-hidden="true">${saved ? t("♥ محفوظ", "♥ Saved") : t("♡ حفظ", "♡ Save")}</span>
    </button>
    ${link(product(i), view + `<span class="sr"> · ${shortName(i)}</span>`, "under")}
  </div>`;
  const art = match
    ? `<div class="photo" style="--tone:${s.color}">${scentArt(i)}</div>`
    : `<div class="photo" style="--tone:${s.color}" data-art="${i}"></div>`;
  if (!match)
    return `<article class="catalogCard">${link(product(i), art + `<h2>${name(i)}</h2>`)}<p>${character}${price}</p>${actions}</article>`;
  const rankLabel = match.alternative ? t("البديل", "Alternative") : t("ترشيحنا", "Our pick");
  const hero = `<div class="matchHero" style="--tone:${s.color}">${art}<div class="matchTitle"><strong>${rankLabel}</strong><h2>${name(i)}</h2><span>${character}</span>${price}</div></div>`;
  return `<article class="matchCard">${link(product(i), hero)}
    <div class="matchDetails"><p>${explain(match.matches)}</p>
    <div class="matchNotes">${s.layers.map((n)=>`<span>${tr(notes[n])}</span>`).join("")}</div>
    ${actions}</div></article>`;
}
const pendingBooks = new Map<string, Book>();
const sessions = new Map<string, Trial>();
const changed = new Set<string>();
let trial: Trial | undefined,
  trialError = false,
  trialNotice = "",
  confirmErase = false,
  confirmRestart = false,
  choosing = false,
  resultOpen = false,
  blindSize = 0;
let alarm: { key: string; due: number } | undefined;
let timer: number | undefined;
const abc = ["A", "B", "C"];
const blindTitle = () => t("اختبار العطور دون أسماء", "Blind scent test");
function restoreTrials() {
  try {
    const raw = localStorage.getItem(trialKey);
    syncTrials(sessions, parseTrials(raw), changed);
    trial ??= sessions.get(currentTrial(raw));
    trialError = changed.size > 0;
  } catch {
    trialError = true;
  }
  const open = trial && sessions.get(bookKey(trial.ids));
  if (open !== trial && reflecting === trial) reflecting = undefined;
  trial = open ?? sessions.values().next().value;
}
// Every change is written at once, so a reload or a closed tab loses nothing.
function keepTrial(x: Trial) {
  const key = bookKey(x.ids);
  try {
    saveTrial(localStorage, x);
    changed.delete(key);
    trialError = changed.size > 0;
  } catch {
    changed.add(key);
    trialError = true;
  }
}
// Another tab may have rated, revealed, restarted or deleted this test. Show
// that state first instead of applying a click made on an outdated screen.
function trialMoved() {
  const before = JSON.stringify(trial),
    key = trial && bookKey(trial.ids);
  restoreTrials();
  if (JSON.stringify(trial) === before) return false;
  confirmErase = confirmRestart = false;
  trialNotice =
    key && !sessions.has(key)
      ? t("حُذف هذا الاختبار في نافذة أخرى.", "This test was deleted in another tab.")
      : t("حُدّث الاختبار من نافذة أخرى.", "This test was updated in another tab.");
  return true;
}
function newTrial(ids: number[]) {
  const x = startTrial(ids);
  sessions.set(bookKey(ids), x);
  // Register the round now. A set tested twice must never reuse the locked
  // identifier of its earlier round after a reload.
  const token = crypto.randomUUID?.();
  if (token) {
    newTrialTokens.set(x, token);
    try {
      localStorage.setItem(vaultKey, JSON.stringify({ ...codes(), [token]: x.ids }));
    } catch {
      /* Cloud saves register it again. */
    }
  }
  return x;
}
function begin(ids: number[]) {
  reflecting = undefined;
  restoreTrials();
  trial = sessions.get(bookKey(ids)) ?? newTrial(ids);
  keepTrial(trial);
  confirmErase = confirmRestart = choosing = resultOpen = false;
  trialNotice = "";
  blindSize = 0;
  go("blind");
}
function alarmBanner() {
  return alarm && alarm.due <= Date.now()
    ? `<div class="alarm" role="status">${t("حان وقت مراجعة العيّنات", "Time to revisit your samples")}${btn("returnTrial", t("متابعة", "Resume"))}${btn("stopAlarm", t("تجاهل", "Dismiss"), "plain")}</div>`
    : "";
}
function schedule(minutes: number) {
  window.clearTimeout(timer);
  alarm =
    minutes && trial
      ? { key: bookKey(trial.ids), due: Date.now() + minutes * 60000 }
      : undefined;
  if (alarm)
    timer = window.setTimeout(
      () => {
        const area = document.getElementById("alarm");
        if (area) area.innerHTML = alarmBanner();
      },
      minutes * 60000 + 50,
    );
}
let reflecting: Trial | undefined,
  matchTime = 0;
function pairedView(x: Trial) {
  const compare = (at: number) => reflection(x, books, pendingBooks, at);
  const data = compare(matchTime);
  if (!data) return "";
  const from =
    data.source === "draft"
      ? t("المسودة الحالية", "Current draft")
      : data.source === "saved"
        ? t("المفكرة المحفوظة", "Saved journal")
        : t("لا توجد مفكرة لهذه العلبة", "No journal for this set");
  const state = (s: string) =>
    s === "same"
      ? t("متفق", "Same")
      : s === "different"
        ? t("مختلف", "Different")
        : t("ناقص", "Incomplete");
  const agreement = (part: "mood" | "rating") => {
    const { same, compared } = data.agreements[part];
    return `<span>${part === "mood" ? t("اتفاق الانطباع", "Impression matches") : t("اتفاق التفضيل", "Preference matches")} <bdi>${compared ? num(same) + " / " + num(compared) : "—"}</bdi></span>`;
  };
  const field = (v: number, labels: string[][]) =>
    v < 0
      ? `<span class="noEntry">${t("لم يُسجّل", "Not logged")}</span>`
      : tr(labels[v]);
  const cards = data.rows
    .map(({ id, code, mood, rating }) => {
      const values = (label: string, side: "blind" | "journal") =>
        `<div class="refLine" role="row"><span role="rowheader">${label}</span><b role="cell">${field(mood[side], moods)}</b><b role="cell">${field(rating[side], ratings)}</b></div>`;
      return `<article class="refCard" style="--tone:${scents[id].color}">
 <div class="refScene">${plant(scents[id].layers[1])}${bottle(id)}<h3><bdi>${abc[code]}</bdi> · ${shortName(id)}</h3></div>
 <div role="table" class="refTable" aria-label="${shortName(id)}"><div class="refLine refLabels" role="row"><span role="columnheader">${t("المصدر", "Source")}</span><span role="columnheader">${t("الانطباع", "Impression")}</span><span role="columnheader">${t("التفضيل", "Preference")}</span></div>
 ${values(t("الاختبار", "Test"), "blind")}${values(t("المفكرة", "Journal"), "journal")}
 <div class="refLine refDiff" role="row"><span role="rowheader">${t("النتيجة", "Result")}</span>${[mood, rating].map((d) => `<strong role="cell" class="${d.state}">${state(d.state)}</strong>`).join("")}</div></div>
 ${mood.journal < 0 || rating.journal < 0 ? btn("crossLog:" + id, t("افتح العينة في المفكرة", "Open journal entry"), "plain") : ""}
 </article>`;
    })
    .join("");
  return `<section class="reflection" id="reflection" tabindex="-1">
 <div class="refTop"><h2>${t("الاختبار والمفكرة", "Test & journal")}</h2>${btn("crossClose", t("العودة للنتيجة", "Back to reveal"))}</div>
 <p>${from} · ${t("نقارن العطر نفسه في الوقت نفسه.", "Same scent at the same time point.")}</p>
 <div class="refTimes">${times.map((phase, j) => choice("crossTime:" + j, tr(phase) + " <bdi>" + num(compare(j)!.count) + " / " + num(3) + "</bdi>", j === matchTime)).join("")}</div>
 <div role="status" class="refSummary"><div class="refCount">${t("مقارنات مكتملة", "Complete comparisons")} · <bdi>${num(data.count)} / ${num(3)}</bdi></div><div class="refMatches">${agreement("mood")}${agreement("rating")}</div></div>
 <div class="refCards">${cards}</div><p>${t("تكتمل المقارنة بتسجيل الانطباع والتفضيل في المصدرين. تبقى إجابات الاختبار مقفلة.", "A complete comparison needs both fields from each source. Test entries stay locked.")}</p>
 </section>`;
}
function crossAction(op: string, n: number, action: string) {
  const x = trial;
  if (path() !== "blind" || !x || x.stage !== 2 || !canCompare(x)) return;
  let focus = "#reflection";
  if (op === "crossOpen") {
    reflecting = x;
    matchTime = x.time;
  } else if (reflecting !== x) return;
  else if (op === "crossClose") {
    reflecting = undefined;
    focus = '[data-do="crossOpen"]';
  } else if (op === "crossTime" && [0, 1, 2].includes(n)) {
    matchTime = n;
    focus = '[data-do="' + action + '"]';
  } else if (op === "crossLog" && x.ids.includes(n)) {
    openBook(x.ids.toSorted((a, b) => a - b));
    slot = book!.ids.indexOf(n);
    period = matchTime;
    go("journal");
    app.querySelector<HTMLElement>('[data-do="time:' + period + '"]')?.focus();
    return;
  } else return;
  render(focus);
  app.querySelector("#reflection")?.scrollIntoView({ block: "start" });
}
const ui: UI = {
  t, tr, num, btn, choice, link, render, go, path, announce,
  returnTo(i) {
    draft = fresh(i);
    layer = 0;
    go(product(i));
  },
  shortName: (i) => shortName(i),
  art: (i) => bottle(i),
  log(ids, id, time) {
    openBook(ids.toSorted((a, b) => a - b));
    slot = book!.ids.indexOf(id);
    period = time;
    go("journal");
  },
};
const wear = createWearStore(ui);
let studio: ReturnType<typeof createStudio> | undefined;
let rotation: ReturnType<typeof createRotation> | undefined;
let navigation = 0;
async function openStudio() {
  const mod = await import("./wear-ui.ts");
  return studio ??= mod.createStudio(ui, wear);
}
let finderPage: ReturnType<typeof createFinder> | undefined;
async function openFinder() {
  const mod = await import("./scent-finder-ui.ts");
  return finderPage ??= mod.createFinder(ui);
}
const alternativesLink = (i?:number) =>
  link(i===undefined ? "scent-finder" : "scent-finder?from="+scents[i].id.toLowerCase(),
    t("بدائل العطور", "Scent finder"), "sfLink");
async function openRotation() {
  const mod = await import("./rotation-ui.ts");
  return rotation ??= mod.createRotation(ui, () => ({fav, shelves, error: shelfStatus === "error" || !storage}));
}
function deferred(open: () => Promise<unknown>) {
  const visit = navigation;
  open().then(() => {
    if (visit === navigation) render("main");
  }, () => {
    if (visit !== navigation) return;
    const main = app.querySelector("main")!;
    main.innerHTML = back() + '<p role="alert">' + t("تعذّر تحميل الصفحة. تحقّق من الاتصال.", "Could not load this page. Check your connection.") + "</p>" + btn("reloadPage", t("إعادة التحميل", "Reload"));
    main.focus();
  });
  return '<h1 aria-busy="true">' + t("جارٍ التحميل…", "Loading…") + "</h1>";
}
function blind() {
  const x = trial;
  const warning = trialError
    ? `<p role="alert">${t("تعذّر الحفظ على هذا الجهاز. لا تُحدّث الصفحة حتى لا تفقد تقييمك.", "Could not save on this device. Do not reload or you may lose your ratings.")} ${btn("retryTrial", t("إعادة المحاولة", "Retry"))}</p>`
    : "";
  const moved = trialNotice ? `<p class="trialNotice" role="status">${trialNotice}</p>` : "";
  const heading = `<div class="sectionTitle"><h1>${blindTitle()}</h1>${link("discovery", sampleTitle(), "under")}</div>`;
  if (!x || choosing) return heading + moved + warning + blindPicker(!!x);
  const title = heading + moved + (x.stage === 2 ? "" : wear.entry("blind", true));
  const { stage, cursor, time, pick } = x;
  const k = bookKey(x.ids),
    pair = x.entries[cursor][time];
  const stages = [
    ["التقييم", "Rate"],
    ["المقارنة", "Compare"],
    ["الكشف", "Reveal"],
  ];
  const completed = x.entries.filter(row => filled(row[time])).length;
  const status = (values: number[]) =>
    filled(values) ? t("مكتملة", "Complete")
    : values[0] < 0 && values[1] < 0 ? t("لم تُقيّم", "Not rated")
    : values[0] < 0 ? t("اختر الانطباع", "Choose an impression")
    : t("اختر تفضيلك", "Choose a preference");
  // Before reveal, use only the assigned letter and the selected time's entries.
  const scene = `<div class="bStage"><small>AURA　/　ÉTUDE</small><div class="blindVials" dir="ltr">${abc.map((code, j) => {
    const values = x.entries[j][time];
    const mark = filled(values) ? "✓" : values.some(v => v >= 0) ? "◐" : "";
    const label = t("العينة", "Sample") + " " + code + " · " + status(values);
    return `<button type="button" data-do="code:${j}" aria-label="${label}" ${stage === 1 ? "disabled" : 'aria-pressed="' + (j === cursor) + '"'} class="${j === cursor ? "active" : ""}">
      <span class="spray" aria-hidden="true"><i></i><b>${code}</b><em>AURA</em></span>
      <span aria-hidden="true">${code} ${mark}</span></button>`;
  }).join("")}</div></div>`;
  const count = `<span class="trialCount">${tr(times[time])} · <bdi>${num(completed)}${t(" من ", " / ")}${num(3)}</bdi></span>`;
  const rating = `<div class="blindRate"><div class="trialHeading"><h2 tabindex="-1">${t("العينة", "Sample")} <bdi>${abc[cursor]}</bdi></h2>${count}</div><div class="tabs">${times.map((v, j) => choice("phase:" + j, tr(v), j === time)).join("")}</div>
 ${[moods, ratings].map((list, j) => `<h3>${j ? t("تفضيلك", "Preference") : t("أول ما لاحظته", "What stands out?")}</h3><div class="choices">${list.map((v, i) => choice((j ? "score:" : "feel:") + i, tr(v), pair[j] === i)).join("")}</div>`).join("")}
 <div class="choices trialNext">${canCompare(x) ? btn("advance", t("قارن بلا أسماء", "Compare anonymously"), "primary") : btn("nextVial", t("العينة التالية", "Next sample"), "primary", !filled(pair))}
 <span>${canCompare(x) ? t("اكتملت العينات", "All samples rated") : pair.every(v => v < 0) ? t("اختر انطباعك وتفضيلك", "Pick both ratings") : status(pair)}</span></div>
 <p>${t("قيّم الثلاث في وقت واحد للمقارنة. يمكنك العودة لتسجيل وقت آخر قبل الكشف.", "Rate all three for the same time point. You can log other times before revealing.")}</p></div>`;
  const matrix = `<div class="matrix"><div class="trialHeading"><h2>${t("انطباعاتك", "Your impressions")}</h2>${count}</div>
 <table dir="ltr"><thead><tr><th></th>${abc.map((c) => "<th>" + c + "</th>").join("")}</tr></thead><tbody>${times
   .map(
     (v, j) =>
       `<tr class="${j === time ? "shared" : ""}"><th>${tr(v)}</th>${x.entries
         .map((row) => {
           const [m, r] = row[j];
           return (
             "<td>" +
             (m === -1 ? "—" : tr(moods[m])) +
             "<br><strong>" +
             (r === -1 ? "—" : tr(ratings[r])) +
             "</strong></td>"
           );
         })
         .join("")}</tr>`,
   )
   .join("")}</tbody></table>
 </div>`;
  const review =
    matrix +
    `<div><p>${t("بعد الكشف ستظهر الأسماء وتُقفل التقييمات.", "Reveal shows the names and locks your ratings.")}</p><div class="choices">${btn("advance", t("اكشف العطور", "Reveal scents"), "primary")}${btn("revise", t("تعديل التقييم", "Edit ratings"), "plain")}</div></div>`;
  const reveal = () => {
    return `<div class="revealed"><div class="trialHeading"><h2>${t("أيّها تفضّل؟", "Which is your favourite?")}</h2><span class="trialCount">${tr(times[time])}</span></div><div class="lineup" dir="ltr">${x.ids
      .map((id, j) => {
        const [m, r] = x.entries[j][time];
        return choice(
          "winner:" + j,
          `<span class="revealArt" style="--tone:${scents[id].color}"><b>${abc[j]}</b>${bottle(id)}</span><bdi class="name">${scents[id].id}</bdi><span dir="auto">${tr(moods[m])}</span><strong dir="auto">${tr(ratings[r])}</strong>`,
          pick === j,
        );
      })
      .join("")}</div>
 ${favouritePanel(pick < 0 ? -1 : x.ids[pick])}
 <details class="resultMore" ${resultOpen ? "open" : ""}><summary>${t("تفاصيل النتيجة وأدوات أخرى", "Result details and more tools")}</summary>${matrix}
 <div class="revealOptions">${btn("crossOpen", t("قارن بالمفكرة", "Compare with journal"))}${tasteEntry()}</div>${wear.entry("blind", true)}</details></div>`;
  };
  const others = Array.from(sessions.values());
  return (
    title +
    `<section class="blind"><div class="progress">${stages.map((v, j) =>
    `<span class="${j === stage ? "here" : j < stage ? "passed" : ""}" ${j === stage ? 'aria-current="step"' : ""}><b>${j < stage ? "✓" : num(j+1)}</b>${tr(v)}</span>`
  ).join("")}</div>
 ${stage === 2 ? (reflecting === x ? pairedView(x) : reveal()) : `<div class="trialGrid">${scene}${stage === 0 ? rating : "<div>" + review + "</div>"}</div>`}
 <div class="blindFoot"><div><span role="status">${changed.has(k) ? t("لم يُحفظ بعد", "Not saved yet") : t("✓ يُحفظ تلقائيًا على هذا الجهاز", "✓ Saved automatically on this device")}</span>
 <p>${stage === 2 ? t("ستجد هذه النتيجة هنا عند عودتك.", "This result will be here when you return.") : t("أغلق الصفحة وأكمل لاحقًا من المكان نفسه.", "Close the page and continue later from the same step.")}</p>${warning}</div>
 ${stage !== 2 ? `<div>${alarm ? btn("stopAlarm", t("إلغاء التذكير", "Cancel reminder")) : btn("remind:1", t("بعد دقيقة", "In 1 minute")) + " " + btn("remind:60", t("بعد ساعة", "In 1 hour"))}<p>${t("تذكير داخل التطبيق حتى تحديث الصفحة", "In-app reminder until reload")}${alarm ? " · " + new Date(alarm.due).toLocaleTimeString(en ? "en" : "ar", { hour: "2-digit", minute: "2-digit" }) : ""}</p></div>` : ""}</div>
 ${others.length > 1 ? '<div class="choices">' + others.map((v, j) => choice("session:" + j, t("مجموعة ", "Set ") + num(j + 1) + (changed.has(bookKey(v.ids)) ? " •" : ""), v === x)).join("") + "</div>" : ""}
 <div class="trialTools">${
   confirmErase
     ? `<span>${t("يُحذف التقييم ولا يمكن استرجاعه.", "The ratings are deleted for good.")}</span>` + btn("eraseTrial", t("تأكيد حذف التقييم", "Confirm deletion")) + btn("cancelErase", t("إلغاء", "Cancel"), "plain")
     : confirmRestart
       ? `<span>${t("تُحذف نتيجة هذه المجموعة وتُخلط الرموز من جديد. تبقى خزانتك كما هي.", "This set’s result is deleted and its codes are shuffled again. Your wardrobe stays as it is.")}</span>` + btn("restartTrial", t("تأكيد إعادة الاختبار", "Confirm retest")) + btn("cancelErase", t("إلغاء", "Cancel"), "plain")
       : btn("chooseTrial", t("اختبار بعينات أخرى", "Test other samples"), "plain") + (stage === 2 ? btn("askRestart", t("أعد اختبار المجموعة نفسها", "Retest this set"), "plain") : "") + btn("askErase", t("حذف التجربة", "Delete scent test"), "plain")
 }</div>
 <details class="shopFlow"><summary>${shopTitle()}</summary>${shopFlow()}</details></section>`
  );
}
// One action keeps the winner, in the same favourites the wardrobe reads.
function favouritePanel(id: number) {
  if (id < 0)
    return `<div class="keepPanel"><p>${t("اضغط الزجاجة التي أعجبتك أكثر، ثم احفظها.", "Tap the bottle you liked most, then save it.")}</p>${btn("keepWinner", "♡ " + t("احفظ عطري المفضّل", "Save my favourite"), "primary", true)}</div>`;
  const s = scents[id];
  const buy = `<div class="keepBuy"><h3>${t("اشترِ الزجاجة", "Buy the bottle")}</h3><div class="choices">${s.sizes.map((sku, j) => btn("blindSize:" + j, ml(sku.ml) + " · " + (sku.available ? money(sku.price) : t("نفد", "Sold out")), blindSize === j ? "selected" : "", !sku.available)).join("")}${btn("toBottle", t("اختر زجاجة ", "Choose ") + s.id)}</div></div>`;
  if (!fav.includes(id))
    return `<div class="keepPanel">${btn("keepWinner", "<span>♡ " + t("احفظ ", "Save ") + name(id) + t(" كعطري المفضّل", " as my favourite") + "</span>", "primary")}<p>${t("ستجده في خزانتي.", "You will find it in your wardrobe.")}</p></div>${buy}`;
  return `<div class="keepPanel kept" tabindex="-1"><span class="keptArt" style="--tone:${s.color}">${bottle(id)}</span><div><strong>${storage ? "♥ " + name(id) + t(" محفوظ في خزانتك", " is saved in your wardrobe") : name(id) + t(" مفضّلك مؤقتًا. تعذّر الحفظ على هذا الجهاز.", " is kept for now only. This device blocked saving.")}</strong>
 <div class="choices">${link("wardrobe", t("افتح خزانتي", "Open my wardrobe"), "under")}${btn("dropWinner", t("إزالة من المفضلة", "Remove from favourites"), "plain")}</div></div></div>${buy}`;
}
const shopTitle = () => t("كيف يعمل الاختبار في متجر حقيقي؟", "How would a real shop run this?");
const shopFlow = () => `<ol>${[
  t("يختار العميل ثلاث عينات، ويرسلها المتجر في قوارير متطابقة عليها الرموز A وB وC فقط، دون أسماء.", "The customer picks three samples. The shop sends them in identical vials marked only A, B and C, with no names."),
  t("يشمّ العميل كل قارورة ويسجّل رأيه هنا تحت رمزها.", "They smell each vial and rate it here under its code."),
  t("يحتفظ المتجر بقائمة الرموز، ولا تظهر الأسماء إلا بعد التقييم.", "The shop keeps the code list. Names appear only after the ratings are in."),
].map((v) => `<li>${v}</li>`).join("")}</ol><p>${t("هذا عرض تجريبي: لا نشحن عينات، والرموز توزَّع عشوائيًا على جهازك.", "This is a demo: nothing ships, and codes are assigned at random on your device.")}</p>`;
function blindPicker(resumable: boolean) {
  const ids = kit.ids,
    left = 3 - ids.length,
    known = !left && sessions.has(bookKey(ids));
  return `<div class="blindStart"><section class="shopFlow"><h2>${shopTitle()}</h2>${shopFlow()}</section>
 <div class="product discovery"><div class="studio stage">${tray(ids, true)}<div class="hint">${trayHint()}</div></div>
 <div><h2 tabindex="-1">${t("اختر ثلاث عينات", "Choose three samples")}</h2>${samplePicker()}
 <div class="startBar"><span role="status">${left ? t("المتبقي ", "Left to pick ") + num(left) : known ? t("بدأت اختبار هذه المجموعة. استبدل قارورة لاختبار جديد.", "You already have a test for this set. Swap a vial for a new one.") : t("العينات جاهزة", "Samples ready")}</span>${btn("blindKit", known ? t("افتح اختبارها", "Open its test") : t("ابدأ الاختبار", "Start the blind test"), "primary", left > 0)}${resumable ? btn("keepTesting", t("العودة لاختبارك", "Back to your test"), "plain") : ""}</div></div></div></div>`;
}
const journalKey = "aura-tasting-v1";
let books: Book[] = [],
  book: Book | undefined,
  slot = 0,
  period = 0,
  volume = 0,
  viewNotes = false,
  notice = "",
  confirmDelete = false;
let libraryLoaded = false, shelvesLoaded = false;
function loadLibrary() {
  if (libraryLoaded) return;
  libraryLoaded = true;
  restoreTrials();
  if (!shelvesLoaded) loadShelves();
  readStudio();
  try {
    books = decode(localStorage.getItem(journalKey));
    book = structuredClone(books[0]);
  } catch {
    notice = "error";
  }
}
const bookTitle = () => t("مفكرة العيّنات", "Sample journal");
function openBook(ids: number[]) {
  const k = bookKey(ids);
  if (!book || bookKey(book.ids) !== k)
    book = structuredClone(
      pendingBooks.get(k) ??
        books.find((b) => bookKey(b.ids) === k) ??
        newBook(ids),
    );
  slot = period = volume = 0;
  viewNotes = confirmDelete = false;
  if (notice !== "error") notice = pendingBooks.has(k) ? "dirty" : "";
}
function persist(remove = false) {
  if (!book) return;
  try {
    const rest = decode(localStorage.getItem(journalKey)).filter(
      (b) => bookKey(b.ids) !== bookKey(book!.ids),
    );
    if (!remove) rest.unshift(structuredClone(book));
    localStorage.setItem(
      journalKey,
      JSON.stringify({ version: 1, books: rest }),
    );
    pendingBooks.delete(bookKey(book.ids));
    books = rest;
    if (remove) {
      book = undefined;
      if (books.length) openBook(books[0].ids);
      else if (pendingBooks.size)
        openBook(Array.from(pendingBooks.values())[0].ids);
    }
    notice = remove ? "removed" : "saved";
  } catch {
    notice = "error";
  }
  confirmDelete = false;
}
function journal() {
  const message =
    notice === "error"
      ? t(
          "تعذّرت قراءة المفكرة أو حفظها. راجع التخزين وأعد المحاولة.",
          "Cannot read or save the journal. Check storage and retry.",
        )
      : notice === "saved"
        ? t("حُفظت المفكرة على هذا الجهاز.", "Journal saved on this device.")
        : notice === "removed"
          ? t("تم حذف السجل.", "Entry deleted.")
          : notice === "dirty"
            ? t("تعديلات لم تُحفظ", "Unsaved changes")
            : "";
  const header = `<div class="sectionTitle"><h1>${bookTitle()}</h1>${link("discovery", sampleTitle(), "under")}</div>`;
  if (!book)
    return (
      header +
      (notice === "error"
        ? btn("retryJournal", t("إعادة المحاولة", "Retry"))
        : "") +
      `<p>${message}</p><p>${t("اطلب علبة تجريبية وافتح المفكرة من إيصالها.", "Order a demo set and open the journal from its receipt.")}</p>${receipt.map((l, j) => (l.ids.length === 3 ? btn("record:" + j, l.ids.map((i) => scents[i].id).join(" · ")) : "")).join("")}`
    );
  const b = book,
    i = b.ids[slot],
    s = scents[i],
    pair = b.entries[slot][period];
  const allBooks = [
    ...books,
    ...Array.from(pendingBooks.values()).filter(
      (d) => !books.some((b) => bookKey(b.ids) === bookKey(d.ids)),
    ),
  ];
  const other = allBooks
    .map((r, j) =>
      bookKey(r.ids) !== bookKey(b.ids)
        ? btn(
            "book:" + bookKey(r.ids),
            r.ids.map((id) => scents[id].id).join(" · "),
          )
        : "",
    )
    .join("");
  const compare = compareNotes(b.ids);
  const timeline = b.entries[slot]
    .map(([m, r], j) =>
      choice(
        "time:" + j,
        `<span>${tr(times[j])}</span><b>${m >= 0 ? tr(moods[m]) : "—"} · ${r >= 0 ? tr(ratings[r]) : "—"}</b>`,
        period === j,
      ),
    )
    .join("");
  const preferences = `<h3>${t("تفضيلاتك عبر اليوم", "Your preferences over time")}</h3><table class="pref"><thead><tr><th>${t("التوقيت", "Time")}</th>${b.ids.map((id) => "<th>" + scents[id].id + "</th>").join("")}</tr></thead><tbody>${times
    .map(
      (time, j) =>
        "<tr><th>" +
        tr(time) +
        "</th>" +
        b.entries
          .map((row) => {
            const v = row[j][1];
            return (
              '<td class="' +
              (v === 2 ? "loved" : "") +
              '">' +
              (v === -1 ? "—" : tr(ratings[v])) +
              "</td>"
            );
          })
          .join("") +
        "</tr>",
    )
    .join("")}</tbody></table>`;
  const section = viewNotes
    ? `<div class="matrix"><h2>${t("مقارنة النوتات", "Note comparison")}</h2><p>${t("النوتات المشتركة مميزة بالأخضر.", "Shared notes are highlighted in green.")}</p><table><thead><tr><th>${t("النوتة", "Note")}</th>${b.ids.map((id) => "<th>" + scents[id].id + "</th>").join("")}</tr></thead><tbody>${compare.map((row) => `<tr class="${row.present.filter(Boolean).length > 1 ? "shared" : ""}"><th>${tr(notes[row.note])}</th>${row.present.map((v, j) => "<td>" + (v ? tr(labels[scents[b.ids[j]].layers.indexOf(row.note)]) : "—") + "</td>").join("")}</tr>`).join("")}</tbody></table>${!compare.some((r) => r.present.filter(Boolean).length > 1) ? t("لا توجد نوتة مشتركة.", "No shared notes.") : ""}${preferences}</div>`
    : `<div class="logging"><h2>${t("كيف تغيّر العطر؟", "How did it evolve?")}</h2><div class="timeline">${timeline}</div>
 ${[moods, ratings].map((list, j) => `<h3>${j ? t("تفضيلك", "Preference") : t("انطباعك", "Impression")}</h3><div class="choices">${list.map((v, k) => choice((j ? "rate:" : "mood:") + k, tr(v), pair[j] === k)).join("")}</div>`).join("")}
 <div class="choices">${btn("saveBook", t("حفظ على الجهاز", "Save on device"), "primary")}${btn("undoBook", t("تراجع عن التعديلات", "Discard edits"), "plain")}</div></div>`;
  return (
    header +
    btn("blindBook", blindTitle(), "primary") +
    tasteEntry() +
    `<div class="journal"><div><div class="jScene" style="--tone:${s.color}">${plant(s.layers[0])}${bottle(i, volume)}<div>${name(i)}<p>${s.layers.map((n) => tr(notes[n])).join(" · ")}</p></div></div>
 <div class="tabs">${b.ids.map((id, j) => choice("slot:" + j, scents[id].id, slot === j)).join("")}</div>
 </div><div><div class="tabs">${choice("logging", t("انطباعاتي", "My impressions"), !viewNotes)}${choice("compare", t("المقارنة", "Compare"), viewNotes)}</div>${section}
 <p role="status">${message}</p>
 <div class="choices">${s.sizes.map((sku, j) => btn("volume:" + j, ml(sku.ml) + " · " + (sku.available ? money(sku.price) : t("نفد", "Sold out")), j === volume ? "selected" : "", !sku.available)).join("")}
 ${btn("fullBottle", t("اختر زجاجة ", "Choose ") + s.id, "primary")}</div></div></div>
 ${other ? "<h3>" + t("مجموعاتك", "Your sets") + '</h3><div class="choices">' + other + "</div>" : ""}
 ${confirmDelete ? btn("deleteBook", t("تأكيد حذف السجل", "Confirm deletion")) + btn("keepBook", t("إلغاء", "Cancel"), "plain") : btn("askDelete", t("حذف سجل المجموعة", "Delete set journal"), "plain")}`
  );
}
let showcase = 0,
  focusNote = -1,
  expanded = false;
let duo = [8, 10],
  phase = 0,
  extraSample = -1,
  query = "",
  exclusionOpen = false,
  omitted: number[] = [],
  included: number[] = [];
const compareTitle = () => t("قارن عطرين", "Compare scents");
function startGuide(ids: number[], fromAtlas?: number[]) {
  const available = eligibleSamples([...answers[4], filters[3]]);
  const first = ids[0] ?? available[0] ?? 8;
  duo = [
    first,
    ids[1] ?? available.find((i) => i !== first) ?? (first === 8 ? 10 : 8),
  ];
  phase = 0;
  extraSample = -1;
  exclusionOpen = false;
  replaceSet = false;
  const initial = [...answers[4], filters[3]].filter((i) => i >= 0);
  omitted = fromAtlas?.filter((i) => !initial.includes(i)) ?? [];
  included = fromAtlas ? initial.filter((i) => !fromAtlas.includes(i)) : [];
  go("compare");
}
const excluded = () => [
  ...new Set(
    [...answers[4], filters[3], ...omitted].filter(
      (i) => i >= 0 && !included.includes(i),
    ),
  ),
];
function guide() {
  const skip = excluded(),
    options = complements(duo, skip);
  const third = options.includes(extraSample) ? extraSample : options[0];
  const s = scents[third];
  const stages = [
    ["الافتتاحية", "Opening"],
    ["القلب", "Heart"],
    ["القاعدة", "Base"],
  ];
  const overlap = duo.map((i) => scents[i].layers[phase]);
  const controls = duo
    .map(
      (id, k) =>
        `<label>${k ? t("العطر الثاني", "Second scent") : t("العطر الأول", "First scent")}<select data-duo="${k}">${scents.map((v, j) => `<option value="${j}" ${j === id ? "selected" : ""} ${duo[1 - k] === j ? "disabled" : ""}>${v.id} · ${tr(families[v.family])}</option>`).join("")}</select></label>`,
    )
    .join("");
  const comparison = duo
    .map((id, k) => {
      const v = scents[id],
        n = overlap[k];
      return `<div class="duoPanel" style="--tone:${v.color}"><div class="duoScene">${plant(n)}${bottle(id)}</div><div class="duoText">${link(product(id), name(id))}<h2><span class="pairKey">${num(k + 1)}</span> ${tr(notes[n])}</h2><p>${tr(descriptions[n])}</p></div></div>`;
    })
    .join("");
  const issue = duo.find(
    (id) =>
      !scents[id].sample || scents[id].layers.some((n) => skip.includes(n)),
  );
  const unavailable =
    issue !== undefined
      ? name(issue) +
        (scents[issue].sample
          ? t(
              " يحتوي على مكوّن مستبعد. غيّر العطر أو راجع الاستبعادات.",
              " contains an excluded note. Change the scent or review exclusions.",
            )
          : t(
              " عينته نافدة. اختر عطرًا آخر.",
              " is out of samples. Pick another scent.",
            ))
      : t(
          "لا توجد عينة ثالثة مناسبة. راجع الاستبعادات.",
          "No eligible third sample. Check exclusions.",
        );
  return `<section class="guide"><div class="sectionTitle"><h1>${compareTitle()}</h1>${btn("mixGuide", pairTitle(), "primary")}${shop()}</div><div class="pairSelect">${controls}</div>
 <div class="duoArt">${comparison}</div>
 <div class="notePath">${stages.map((v, j) => choice("noteStep:" + j, `<small>0${j + 1}</small><strong>${tr(v)}</strong>${duo.map((id, k) => `<span class="pairNote"><span class="pairKey">${num(k + 1)}</span><span class="sr">${scents[id].id}</span>${tr(notes[scents[id].layers[j]])}</span>`).join("")}`, phase === j)).join("")}</div>
 <p class="pairHint">${overlap[0] === overlap[1] ? t("يلتقي العطران هنا عند ", "Both scents share ") + tr(notes[overlap[0]]) : t("اختر مرحلة لمقارنة النوتتين. ترتيب تقريبي دون توقيت ثابت.", "Choose a stage to compare notes. Timing varies.")}</p>
 <section class="completeSet"><div><small>AURA　/　3 × 2 ML</small><h2>${t("أكمل علبة العينات", "Complete your set")}</h2><p>${duo.map((i) => scents[i].id).join(" + ")}${s ? " + " + s.id : ""} · ${money(9000)}</p>
 ${btn("toggleSkip", t("استبعاد من هذه المجموعة", "Exclude from this set") + " (" + num(skip.length) + ")", "plain")}
 ${skip.length ? "<p>" + skip.map((n) => tr(notes[n])).join(" · ") + "</p>" : ""}
 ${exclusionOpen ? `<div class="choices">${notes.map((v, j) => choice("omit:" + j, tr(v), skip.includes(j))).join("")}</div><p>${avoid()}</p>` : ""}</div>
 ${
   s
     ? `<div class="third"><div class="thirdVial">${vial(third)}</div><div><label>${t("العينة الثالثة", "Third sample")}<select id="third">${options.map((j) => `<option value="${j}" ${j === third ? "selected" : ""}>${scents[j].id} · ${tr(families[scents[j].family])}</option>`).join("")}</select></label>
 <p>${duo.every((i) => scents[i].family !== s.family) ? t("تضيف عائلة أخرى", "Adds another family") : t("من عائلة اخترتها", "From a selected family")} · ${s.layers.map((n) => tr(notes[n])).join(" / ")}</p>${replaceSet ? `<p>${t("سيستبدل هذا الاختيار عينات العلبة الحالية", "This replaces your current samples")} · ${listNames(kit.ids)}</p>${btn("cancelReplace", t("إلغاء", "Cancel"))}${btn("confirmReplace", t("استبدال العينات", "Replace samples"), "primary")}` : btn("buildSet", t("راجع العلبة", "Review set"), "primary")}</div></div>`
     : '<p role="status">' + unavailable + "</p>"
 }</section></section>`;
}

let galleryPick = -1;
function gallery(first: number) {
  const group = scents.filter((v) => v.family === showcase).map((v) => v.index),
    i = group.includes(galleryPick) ? galleryPick : group[1],
    left = group.find((k) => k !== i)!,
    s = scents[i];
  return `<div class="sectionTitle"><h1>${t("مجموعة العطور", "Collection")}</h1><div class="atlasEntry">${alternativesLink()}${btn("geoStart:" + first, atlasTitle(), "primary")}${btn("duoFamily", compareTitle())} ${link("journal", bookTitle(), "under")}</div></div>
 <div class="gallery" style="--tone:${s.color}"><div class="gArt">${plant(s.layers[0])}${link(product(left), bottle(left) + '<span class="sr">' + scents[left].id + "</span>")}${link(product(i), bottle(i) + '<span class="sr">' + s.id + "</span>")}</div>
 <div class="gText"><small>AURA　 /　 0${showcase + 1} — 06</small><h2>${name(i)}</h2><p>${tr(s.story)}</p>${link(product(i), t("استكشف العطر", "Explore scent"), "primary")}${btn("familyOnly", t("عرض العائلة", "View family"), "under plain")}${group.length > 2 ? `<div class="familyPicks">${group.map((k) => choice("galleryPick:" + k, shortName(k), k === i)).join("")}</div>` : ""}</div>
 <div class="tabs">${families.map((f, j) => choice("sceneFamily:" + j, tr(f), j === showcase)).join("")}</div></div>`;
}

// Keep announcements outside the subtree replaced by render().
const live = document.createElement("div");
live.className = "sr";
live.setAttribute("role", "status");
live.setAttribute("aria-atomic", "true");
app.after(live);
function announce(message: string) {
  live.textContent = message;
}
function returnFocus(target: HTMLElement | null) {
  if (!target) return;
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: "nearest" });
}
function collection() {
  const lists = [
    families,
    q[3].slice(1),
    q[1].slice(1),
    notes,
    [
      ["الترتيب الأصلي", "Featured"],
      ["الأقل سعرًا", "Price ↑"],
      ["الأعلى سعرًا", "Price ↓"],
    ],
  ];
  const titles = [
    ["العائلة", "Family"],
    ["الشدة", "Intensity"],
    ["المناسبة", "Occasion"],
    ["استبعاد", "Exclude"],
    ["ترتيب", "Sort"],
  ];
  let rows = scents.filter(
    (s) =>
      matchesSearch(s, query) &&
      (focusNote < 0 || s.layers.includes(focusNote)) &&
      (!liked || fav.includes(s.index)) &&
      (filters[0] < 0 || s.family === filters[0]) &&
      (filters[1] < 0 || s.tags[3].includes(filters[1])) &&
      (filters[2] < 0 || s.tags[1].includes(filters[2])) &&
      !s.layers.includes(filters[3]),
  );
  if (filters[4])
    rows.sort(
      (a, b) =>
        (a.sizes[0].price - b.sizes[0].price) * (filters[4] === 1 ? 1 : -1),
    );
  const summary = [
    t("العطور", "Scents") + " · " + num(rows.length),
    liked ? t("المفضلة", "Saved") : "",
    ...filters.slice(0, 4).map((id, i) => id < 0 ? "" : tr(titles[i]) + " · " + tr(lists[i][id])),
    focusNote < 0 ? "" : tr(notes[focusNote]),
  ].filter(Boolean);
  const emptySaved = liked && !fav.length;
  const empty = `<div class="catalogEmpty"><strong>${emptySaved
    ? t("المفضلة فارغة", "No saved scents yet")
    : t("لا عطور تطابق اختياراتك", "No matching scents")}</strong>
    <p>${emptySaved
      ? t("اختر «حفظ» على بطاقة عطر لتجده هنا.", "Select Save on a scent to find it here.")
      : t("جرّب اسمًا آخر أو خفّف الفلاتر.", "Try another name or fewer filters.")}</p>
    ${btn("showAll", t("عرض كل العطور", "Show all scents"), "primary")}</div>`;
  return `${gallery(rows[0]?.index ?? 0)}<div id="catalog"><form id="lookup"><input type="search" dir="auto" id="query" autocomplete="off" value="${esc(query)}" aria-label="${t("بحث", "Search")}" placeholder="${t("اسم العطر أو العائلة أو المكوّن", "Scent, family or note")}"><button type="submit">${t("بحث", "Search")}</button></form><div class="resultTools">${btn("costStart:0", decisionTitle(), "primary")}${btn("expand", t("تصفية وترتيب", "Filter & sort") + (expanded ? " −" : " +"))}${btn("clear", t("مسح الفلاتر", "Clear filters"), "plain")}</div><div id="catalogFilters" class="choices" ${expanded ? "" : 'style="display:none"'}>${lists.map((list, i) => `<label>${tr(titles[i])}<select data-index="${i}">${i === 4 ? "" : '<option value="-1">' + t("الكل", "All") + "</option>"}${list.map((v, j) => `<option value="${j}" ${filters[i] === j ? "selected" : ""}>${tr(v)}</option>`).join("")}</select></label>`).join("")}${choice("liked", t("المفضلة", "Saved"), liked)}</div></div>
    <div class="catalogSummary">${liked ? weekLink() : ""}${summary.map(label => `<span>${label}</span>`).join(" ")}</div>
    ${expanded || filters[3] >= 0 ? `<p>${avoid()}</p>` : ""}
    <div class="grid">${rows.map((s) => card(s.index)).join("") || empty}</div>`;
}
function explain(matches: boolean[]) {
  const yes = matches.flatMap((m, k) =>
    m ? [tr(q[k][answers[k][0] + 1])] : [],
  );
  const no = matches.flatMap((m, k) =>
    !m ? [tr(q[k][answers[k][0] + 1])] : [],
  );
  return (
    (yes.length
      ? t("يناسب اختياراتك في ", "Matches your preferences for ") +
        yes.join(t("، ", ", ")) +
        ". "
      : "") +
    (no.length
      ? t("يختلف عن اختيارك في ", "Differs from your choices for ") +
        no.join(t("، ", ", ")) +
        "."
      : "")
  );
}
function finder() {
  const a = answers[step],
    reset = btn("reset", t("بدء من جديد", "Start over"), "plain");
  if (step === 5) {
    const rows = rank(answers).slice(0, 2);
    return `<h1>${rows.length ? t("الأقرب لذوقك", "Your closest matches") : t("لا نتائج بعد الاستبعاد", "No scents left")}</h1>${rows.length ? "" : `<p class="noMatches">${t("كل عطر يحتوي على مكوّن واحد على الأقل من اختيارات الاستبعاد. ألغِ بعض الاستبعادات ثم اعرض الترشيحات مجددًا.", "Every scent contains at least one excluded note. Remove some exclusions and try again.")}</p>`}<div class="resultTools matchTools">${btn("prev", rows.length ? t("تعديل الإجابات", "Edit answers") : t("مراجعة الاستبعادات", "Review exclusions"), rows.length ? "" : "primary")}${rows.length === 2 ? btn("duoRank", compareTitle()) : ""}${rows.length ? reset + btn("fromFinder", t("ابدأ مجموعة عينات", "Start a discovery set"), "primary") : reset}</div><p>${avoid()}</p><div class="grid compare">${rows.map(({ s, matches }, j) => card(s.index, { alternative: j > 0, matches })).join("")}</div>`;
  }
  return `<div class="quiz"><small>AURA　/　0${step + 1} — 05</small><h1>${tr(q[step][0])}</h1><p>${step === 4 ? avoid() : ""}</p><div class="choices">${q[
    step
  ]
    .slice(1)
    .map((v, i) => choice("answer:" + i, tr(v), a.includes(i)))
    .join(
      "",
    )}</div><div class="actions">${btn("next", step === 4 ? t("عرض الترشيحات", "See results") : t("التالي", "Continue"), "primary", !a.length && step !== 4)}${step ? btn("prev", t("السابق", "Previous")) : ""}${reset}</div></div>`;
}
function purchase(i: Item, disabled = false) {
  return `<div class="buy"><strong id="price">${disabled ? "—" : money(unit(i))}</strong>${btn("add", edit >= 0 ? t("حفظ التعديل", "Save changes") : t("أضف للسلة", "Add to bag"), "primary", disabled)}</div>`;
}
let volumeTool: ReturnType<typeof createVolume> | undefined;
async function openVolume(button: HTMLElement) {
  if (button.hasAttribute("aria-busy")) return;
  if (!volumeTool) {
    button.setAttribute("aria-busy", "true");
    try {
      const mod = await import("./volume-ui.ts");
      // Navigation and re-render both detach the trigger. Never open over a
      // different product, another modal or a newer editing session.
      if (!button.isConnected || app.querySelector("dialog[open]")) return;
      volumeTool = mod.createVolume(ui, {
        app, current, money, ml, esc,
        get draft() { return draft; },
        get bag() { return bag; },
        switchLanguage() { en = !en; render(); },
        checkout(next) { bag = next; go("bag"); },
      });
    } catch {
      if (!button.isConnected) return;
      button.textContent = t("تعذّر تحميل الحاسبة. أعد المحاولة", "Calculator unavailable. Retry");
      announce(button.textContent);
      return;
    } finally {
      button.removeAttribute("aria-busy");
    }
    button.textContent = volumeLabel();
  }
  volumeTool.action("volStart", "volStart", NaN);
}
const volumeLabel = () => t("احسب الزجاجات حسب الكمية", "Choose bottles by volume") + " ↗";
function fragrance(i: number) {
  const s = scents[i];
  return `<div class="product"><div class="studio" style="--tone:${s.color}"><div class="flacon ${draft.size ? "big" : ""}">${bottle(i, draft.size, esc(draft.text), true)}</div></div><div><small>AURA / ${tr(families[scents[i].family])}</small><h1>${name(i)}</h1><p>${tr(s.story)}</p>
 ${s.sample ? "" : `<p>${t("العينة نافدة حاليًا. الزجاجة متاحة.", "Sample sold out. Full bottle available.")}</p>`}<div class="atlasAccess">${alternativesLink(i)}${btn("geoStart:" + i, atlasTitle())}${btn("duoItem:" + i, compareTitle(), "under plain")}</div>${layers(i)}<h3>${t("السعة", "Size")}</h3><div class="choices">${s.sizes.map((v, j) => btn("size:" + j, ml(v.ml) + " · " + (v.available ? money(v.price) : t("نفد", "Sold out")), draft.size === j ? "selected" : "", !v.available)).join("")}</div>
 ${edit < 0 ? btn("volStart", volumeLabel(), "volStart") : ""}
 <label for="gift">${t("نقش الإهداء (اختياري)", "Engraving (optional)")} +${money(3000)}</label>
 <input dir="auto" id="gift" autocomplete="off" value="${esc(draft.text)}" placeholder="${t("اكتب إهداءك هنا", "Your message")}"><output id="length">${num(letters(draft.text).length)} / ${num(14)}</output>
 ${personalize(draft)}</div></div>`;
}
const ribbons = [
  ["زمردي", "Emerald"],
  ["فضي", "Silver"],
  ["قرمزي", "Crimson"],
];
const cards = [
  ["بدون بطاقة", "No card"],
  ["بيضاء", "White"],
  ["فحمية", "Charcoal"],
];
const emptySet = (): Item => ({ ...fresh(0), ids: [] });
let kit = emptySet(),
  swap = -1,
  allowed: number[] | null = null,
  openBox = false;
const active = () => (current() >= 0 ? draft : kit);
const giftTitle = () => t("صمّم هدية", "Design a gift");
function vial(i: number) {
  return `<div aria-hidden="true" class="vial" style="--tone:${scents[i].color}"><i></i><span>AURA</span><b>${scents[i].id}</b><em>2 ml</em></div>`;
}
function tray(ids: number[], interactive = false) {
  return `<div class="case"><div class="brand">AURA</div><div class="inlay">${[
    0, 1, 2,
  ]
    .map((j) => {
      const i = ids[j],
        inside = i === undefined ? "<span>0" + (j + 1) + "</span>" : vial(i);
      return interactive && i !== undefined
        ? btn(
            "swap:" + j,
            inside +
              '<span class="sr">' +
              t("استبدال ", "Exchange ") +
              scents[i].id +
              "</span>",
            "slot " + (swap === j ? "target" : ""),
          )
        : '<div class="slot">' + inside + "</div>";
    })
    .join(
      "",
    )}</div><div class="signature">DISCOVERY　 /　 3 × 2 ML</div></div>`;
}
function gift() {
  return `<div class="giftPage"><small>AURA　/　GIFT ATELIER</small><h1>${giftTitle()}</h1><p>${t("ابدأ بزجاجة أو ثلاث عينات، ثم اختر الشريط والبطاقة. يشمل التغليف الشريط.", "Choose a bottle or three samples, then a ribbon and card. Ribbon included in wrapping.")}</p><div class="giftStart">${btn("giftset", tray([0, 2, 3]) + "<strong>" + sampleTitle() + " · " + money(11000) + "</strong>")}<div><h2>${t("زجاجة عطر", "A bottle")}</h2>${scents.map((s, i) => btn("giftitem:" + i, bottle(i) + name(i) + "<span>" + ml(50) + " · " + money(s.sizes[0].price + 2000) + "</span>")).join("")}</div></div></div>`;
}
function stationery(i: Item) {
  return i.card
    ? `<div class="paper paper${i.card}"><span>A U R A</span><bdi dir="auto" class="hand">${esc(i.message) || t("إلى من تحب", "For someone special")}</bdi></div>`
    : "";
}
function box(i: Item) {
  return `<div class="parcel ribbon${i.ribbon}" aria-hidden="true"><div class="brand">AURA</div><div class="bow"><i></i><b></b></div><div class="signature">MAISON　 AURA</div></div>`;
}
function contents(i: Item) {
  return path() === "discovery"
    ? tray(i.ids)
    : `<div class="flacon ${i.size ? "big" : ""}">${bottle(i.ids[0], i.size, esc(i.text), true)}</div>`;
}
let guestOpen = false,
  showNote = false,
  showEtching = false,
  cleanView = false,
  guestEn = false;
function recipientView(focus = "guestFlip") {
  const modal = app.querySelector<HTMLDialogElement>("dialog")!;
  const gift = active(),
    f = giftFace(gift, guestOpen, showNote, showEtching);
  const say = (a: string, b: string) => (guestEn ? b : a);
  const flip = guestOpen
    ? say("إغلاق العلبة", "Close box")
    : say("افتح العلبة", "Open box");
  const desc =
    (guestOpen
      ? f.ids.map((id) => (guestEn ? scents[id].id : scents[id].ar)).join(" · ")
      : say("هدية مغلقة", "Wrapped gift")) +
    " · " +
    ribbons[f.ribbon][+guestEn];
  modal.className = "recipient" + (cleanView ? " presenting" : "");
  modal.lang = guestEn ? "en" : "ar";
  modal.dir = guestEn ? "ltr" : "rtl";
  modal.innerHTML = `<div class="guestLayout"><div class="guestArt"><canvas width="1600" height="2000" role="img" aria-label="${esc(desc + " " + f.text + " " + f.message)}"></canvas></div>
 <section class="guestPanel"><div class="guestTitle"><h2 id="preview-title">${say("بطاقة الهدية", "Gift portrait")}</h2>${btn("guestLang", say("EN", "عربي"), "plain")}</div>
 <div class="guestActions">${btn("guestFlip", flip, "primary")}${btn("guestPresent", cleanView ? say("أدوات البطاقة", "Card tools") : say("عرض فقط", "Present"))}</div>
 ${
   !cleanView
     ? `<p>${say("تُنزّل الصورة المعروضة فقط. اختر النصوص التي تريد إظهارها فيها.", "Download the face on screen. Choose which personal details appear in the image.")}</p>
 <div class="guestOptions">${gift.card && gift.message.trim() ? choice("guestNote", say("تضمين الرسالة", "Include message"), showNote) : ""}
 ${gift.ids.length === 1 && gift.text.trim() ? `<button data-do="guestEtch" aria-pressed="${showEtching}" ${guestOpen ? "" : "disabled"}>${say("تضمين النقش", "Include engraving")}${guestOpen ? "" : say(" · افتح العلبة أولًا", " · open box first")}</button>` : ""}</div>
 ${btn("guestSave", say("تنزيل الصورة", "Download PNG") + " ↓", "primary", true)}
 <small>PNG · 1600 × 2000</small>${btn("guestExit", say("رجوع للمعاينة", "Back to preview"), "plain")}`
     : ""
 }
 <div role="status" id="guestStatus">${say("جارٍ الرسم…", "Drawing…")}</div></section></div>`;
  const canvas = modal.querySelector("canvas")!;
  const status = modal.querySelector<HTMLElement>("#guestStatus")!;
  modal
    .querySelector<HTMLElement>('[data-do="' + focus + '"]')
    ?.focus({ preventScroll: true });
  modal.scrollTop = 0;
  const english = guestEn;
  import("./gift-render.ts")
    .then(({ drawGift }) => {
      if (canvas.isConnected) return drawGift(canvas, f, english);
    })
    .then(() => {
      if (!canvas.isConnected) return;
      canvas.dataset.ready = "true";
      status.textContent = "";
      const save = modal.querySelector<HTMLButtonElement>(
        '[data-do="guestSave"]',
      );
      if (save) save.disabled = false;
    })
    .catch(() => {
      status.textContent = say(
        "تعذّر الرسم. ارجع للمعاينة وأعد المحاولة.",
        "Unable to draw. Go back to preview and retry.",
      );
    });
}
function guestDownload(manual = false) {
  const canvas = app.querySelector<HTMLCanvasElement>(
    "dialog[open] canvas[data-ready]",
  )!;
  if (!canvas) return;
  const status = app.querySelector<HTMLElement>("#guestStatus")!;
  const fallback = () => {
    if (!canvas.isConnected) return;
    status.textContent = guestEn
      ? "Download unavailable. Save the image below or capture Present mode."
      : "تعذّر التنزيل. احفظ الصورة أدناه أو التقط الشاشة في وضع العرض.";
    try {
      const image = new Image();
      image.src = canvas.toDataURL("image/png");
      image.alt = guestEn ? "Save image" : "احفظ الصورة";
      status.append(image);
    } catch {}
  };
  if (manual) {
    fallback();
    status.scrollIntoView({ block: "nearest" });
    return;
  }
  try {
    canvas.toBlob((blob) => {
      if (!canvas.isConnected || !canvas.closest("dialog[open]")) return;
      if (!blob) {
        fallback();
        return;
      }
      try {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = fileName(guestOpen);
        a.hidden = true;
        a.onclick = (e) => e.stopPropagation();
        status.append(a);
        a.click();
        a.remove();
        status.innerHTML = btn(
          "guestManual",
          guestEn
            ? "No download? Save manually"
            : "لم يبدأ التنزيل؟ احفظ يدويًا",
          "plain",
        );
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      } catch {
        fallback();
      }
    }, "image/png");
  } catch {
    fallback();
  }
}
function guestAction(op: string) {
  switch (op) {
    case "guestStart":
      guestOpen = showNote = showEtching = cleanView = false;
      guestEn = en;
      recipientView();
      return;
    case "guestFlip":
      guestOpen = !guestOpen;
      if (!guestOpen) showEtching = false;
      break;
    case "guestNote":
      showNote = !showNote;
      break;
    case "guestEtch":
      showEtching = !showEtching;
      break;
    case "guestLang":
      guestEn = !guestEn;
      break;
    case "guestPresent":
      cleanView = !cleanView;
      break;
    case "guestManual":
      guestDownload(true);
      return;
    case "guestSave":
      guestDownload();
      return;
    case "guestExit":
      preview();
      app.querySelector<HTMLElement>('[data-do="guestStart"]')?.focus();
      return;
  }
  recipientView(op);
}
function preview() {
  const modal = app.querySelector("dialog")!,
    i = active();
  modal.className = "";
  modal.removeAttribute("dir");
  modal.removeAttribute("lang");
  modal.scrollTop = 0;
  modal.innerHTML = `<div class="previewHead"><h2 id="preview-title">${current() < 0 ? sampleTitle() : name(current()) + " · " + ml(i.size ? 100 : 50)}</h2>${btn("close", t("إغلاق", "Close"))}</div>
 ${i.wrap ? btn("guestStart", t("بطاقة للمُهدى إليه", "Recipient view"), "guestStart") : ""}<div class="studio unbox">${i.wrap && !openBox ? box(i) : contents(i)}</div>
 ${i.wrap ? btn("unbox", openBox ? t("إغلاق العلبة", "Close box") : t("افتح العلبة", "Open box"), "primary") : ""}
 <strong>${money(unit(i))}</strong>${stationery(i)}`;
  if (!modal.open) modal.showModal();
  else
    modal
      .querySelector<HTMLElement>('[data-do="unbox"]')!
      .focus({ preventScroll: true });
}
function breakdown(i: Item) {
  const base = current() < 0 ? 9000 : scents[i.ids[0]].sizes[i.size].price;
  if (!i.wrap && !i.text.trim()) return "";
  return [
    money(base),
    i.text.trim() ? t("نقش ", "Engraving ") + money(3000) : "",
    i.wrap ? t("تغليف ", "Wrap ") + money(2000) : "",
    i.card ? t("بطاقة ", "Card ") + money(1000) : "",
  ]
    .filter(Boolean)
    .join(" + ");
}
function personalize(i: Item, disabled = false) {
  return `<div class="personal"><div class="tools">${choice("wrap", (i.wrap ? "✓ " : "") + t("تغليف هدية", "Gift wrap") + " +" + money(2000), i.wrap)}
 ${btn("preview", t("معاينة", "Preview") + " ↗", "plain", disabled)}</div>
 ${
   i.wrap
     ? `<h3>${t("الشريط", "Ribbon")}</h3><div class="choices">${ribbons.map((r, j) => choice("ribbon:" + j, '<i class="swatch ribbon' + j + '"></i>' + tr(r), i.ribbon === j)).join("")}</div>
 <h3>${t("بطاقة الإهداء", "Gift card")} +${money(1000)}</h3><div class="choices">${cards.map((c, j) => choice("card:" + j, tr(c), i.card === j)).join("")}</div>
 ${i.card ? `<label for="message">${t("رسالتك", "Your note")}</label><textarea id="message" autocomplete="off" dir="auto" rows="2">${esc(i.message)}</textarea><output id="count">${num(letters(i.message).length)} / ${num(80)}</output>${stationery(i)}` : ""}`
     : ""
 }
 <div id="cost">${breakdown(i)}</div></div>${purchase(i, disabled)}<dialog aria-labelledby="preview-title"></dialog>`;
}
const trayHint = () =>
  swap >= 0 ? t("اختر البديل من القائمة", "Choose a replacement below") : kit.ids.length ? t("اضغط قارورة لاستبدالها", "Select a vial to replace it") : t("اختر عينتك الأولى", "Pick your first sample");
function samplePicker() {
  const ids = kit.ids;
  return `${allowed ? `<p>${t("حسب استبعاداتك", "Filtered by your exclusions")} · ${avoid()}</p>${allowed.length < 3 ? t("لا تكفي العطور المتاحة. ", "Too few scents available. ") + link("finder", t("تعديل الاختيارات", "Edit choices"), "under") : ""}` : ""}
 <div class="sampleHead">${swap >= 0
    ? `<span>${t("اختر بديلًا لعطر ", "Replace ")}${shortName(ids[swap])}</span>` + btn("cancel", t("إلغاء الاستبدال", "Cancel exchange"), "plain")
    : ids.length === 3 ? t("اكتملت العلبة · اختر قارورة لاستبدالها", "Set complete · Select a vial to exchange")
    : t("المتبقي", "Remaining") + "　" + num(3 - ids.length)}</div>
 <div class="sampleList">${(allowed ?? eligibleSamples([]))
   .map((i) => {
     const has = ids.includes(i);
     return btn(
       "sample:" + i,
       `<i style="background:${scents[i].color}"></i>${name(i)}<span>${tr(families[scents[i].family])}</span><b>${has ? t("إزالة −", "Remove −") : swap >= 0 ? t("استبدال", "Replace") : t("اختيار +", "Select +")}</b>`,
       has ? "picked" : "",
       !has && ids.length === 3 && swap < 0,
     );
   })
   .join(
     "",
   )}</div>`;
}
function discovery() {
  const ids = kit.ids;
  return `${phaseUndo && canRestoreSet() ? `<div class="phaseUndo" role="status">${tr(times[phaseUndo.time])} · ${kit.ids.map(shortName).join(" · ")}${btn("tasteRestore", t("تراجع عن النقل", "Undo transfer"))}</div>` : ""}<div class="product discovery"><div class="studio stage">${tray(ids, true)}
 <div class="hint">${trayHint()}</div></div>
 <div><small>AURA / DISCOVERY</small><h1>${sampleTitle()}</h1>${wear.entry("kit",ids.length===3)}<p>${t("ثلاث عينات مختلفة", "Three distinct samples")} · ${num(3)} × ${ml(2)}${ids.length === 3 || kit.wrap ? "" : " · " + money(9000)}</p>
 ${samplePicker()}${ids.length === 3 ? `<div class="kitTest">${btn("blindKit", t("ابدأ اختبارها دون أسماء", "Test them blind"))}<p>${t("قيّم العينات برموزها قبل أن تعرف أسماءها.", "Rate the samples by code before you see the names.")}</p></div>` : ""}${personalize(kit, ids.length !== 3)}</div></div>`;
}
const organizeTitle = () => t("رتّب زجاجاتك", "Organise bottles");
let privateReceipt = false,
  receivedOcc = -1,
  receivedLevel = -1,
  receivedSkip: number[] = [],
  pickedBottles: number[] = [],
  receivedFilters = false;
function clearTransfer() {
  receivedOcc = receivedLevel = -1;
  receivedSkip = [];
  pickedBottles = [];
  receivedFilters = false;
}
const transferPlan = () =>
  planShelf(
    receipt,
    shelves,
    receivedOcc,
    receivedLevel,
    receivedSkip,
    [...answers[4], filters[3]],
    pickedBottles,
  );
function receiptTools() {
  if (!receipt.length) return "";
  return `<div class="receiptTools">${purchases(receipt).length ? btn("receiveStart", organizeTitle(), "primary") : ""}${receipt.some((l) => l.text || l.message) ? choice("receivePrivate", privateReceipt ? t("إظهار نصوص الإهداء", "Show gift text") : t("إخفاء نصوص الإهداء", "Hide gift text"), privateReceipt) : ""}</div>`;
}
function previewLine(title: string, ids: number[], added: number[]) {
  return `<div class="miniShelf"><div class="railHead"><strong>${title}</strong><span>${num(ids.length)}</span></div>
 ${
   !ids.length
     ? `<div class="rail emptyRail">${t("رف فارغ", "Empty shelf")}</div>`
     : Array.from(
         { length: Math.ceil(ids.length / 3) },
         (_, r) =>
           `<div class="rail">${ids
             .slice(r * 3, r * 3 + 3)
             .map(
               (id) =>
                 `<div class="${added.includes(id) ? "joining" : ""}">${bottle(id)}<bdi>${added.includes(id) ? "+ " : ""}${shortName(id)}</bdi></div>`,
             )
             .join("")}</div>`,
       ).join("")
 }</div>`;
}
function organize() {
  const plan = transferPlan(),
    { current, target, available, entries, after, additions, ready } = plan;
  if (!entries.length)
    return `<h1>${organizeTitle()}</h1><p>${t("لا زجاجات في الإيصال الحالي. تنتهي بيانات الإيصال مع تحديث الصفحة.", "No bottles on the current receipt. Reloading clears receipts.")}</p>${receipt.length ? link("receipt", t("عرض الإيصال", "View receipt"), "primary") : shop()}`;
  if (editShelf)
    return `<h1>${organizeTitle()}</h1><p>${t("أكمل تعديل الرف المفتوح أو ألغِه أولًا. ستجد زجاجات الإيصال في الخزانة.", "Finish or cancel the current shelf edit first. Receipt bottles will be available in your wardrobe.")}</p>${link("wardrobe", closetTitle(), "primary")}`;
  return `<section class="receive"><div class="receiveHead"><h1>${organizeTitle()}</h1>${btn("receiveCancel", t("إلغاء", "Cancel"), "plain")}</div>
 <p>${t("اختر زجاجاتك فقط دون هدايا الآخرين. لكل عطر مكان واحد مهما تعدّدت السعات.", "Select your own bottles and skip gifts for others. One spot per scent, regardless of size.")}</p>
 <div class="receiveTabs">${[0, 1, 2, 3]
   .map((o) => {
     const shelf = shelves.find((s) => s.occasion === o);
     return choice(
       "receiveOcc:" + o,
       `<strong>${occasion(o)}</strong><span>${shelf ? t("على الرف ", "On shelf · ") + num(shelf.ids.length) : t("+ رف جديد", "+ New shelf")}</span>`,
       o === receivedOcc,
     );
   })
   .join("")}</div>
 ${available && !current ? `<div class="newPrefs"><strong>${t("اختر الشدة", "Choose intensity")}</strong>${[0, 1, 2].map((i) => choice("receiveLevel:" + i, intensity(i), receivedLevel === i)).join("")}${btn("receiveFilters", t("استبعاد", "Exclude") + " (" + num(receivedSkip.length) + ")", "plain")}</div>${receivedFilters ? `<div class="choices">${notes.map((n, j) => choice("receiveSkip:" + j, tr(n), receivedSkip.includes(j))).join("")}</div>` : ""}` : ""}
 <div class="receiveGrid"><div class="purchaseList"><div class="pickHead"><h2 tabindex="-1" id="pickTitle">${t("زجاجات الإيصال", "Receipt bottles")}</h2>${btn("receivePreview", t("معاينة", "Preview") + " · " + num(additions.length), "jumpRail", !available)}</div>
 ${entries
   .map(
     (
       row,
     ) => `<button class="purchased" data-do="receivePick:${row.id}" ${row.eligible ? "" : "disabled"} aria-pressed="${row.chosen}"><span class="receiptArt" style="--tone:${scents[row.id].color}">${bottle(row.id)}</span><span><strong>${shortName(row.id)}</strong>
 ${row.variants.map((v) => `<span class="variant">${ml(v.ml)} × ${num(v.qty)}${v.gift ? t(" · نقش أو تغليف", " · Engraved or wrapped") : ""}</span>`).join("")}
 ${row.already ? `<span class="conflict">${t("موجود على الرف", "Already on shelf")}</span>` : ""}${row.conflicts.length ? `<span class="conflict">${t("مستبعد · ", "Excluded · ") + listNotes(row.conflicts)}</span>` : ""}</span><b>${row.eligible ? (row.chosen ? "✓" : "+") : "—"}</b></button>`,
   )
   .join("")}</div>
 <div class="railPreview" id="transferPreview" tabindex="-1" role="region" aria-label="${t("معاينة الرف", "Shelf preview")}">${
   available
     ? `<div class="railArt"><div class="railBrand">${mark("inverse")}${occasion(receivedOcc)} · ${target.strength >= 0 ? intensity(target.strength) : t("رف جديد", "New shelf")}</div>
 ${previewLine(t("قبل", "Before"), target.ids, [])}${previewLine(t("بعد", "After"), after, additions)}</div>`
     : `<div class="railArt noTarget">${mark("inverse")}<h2>${t("اختر رفّ المناسبة أولًا", "Choose a shelf first")}</h2><p>${t("تظهر معاينة قبل الإضافة وبعدها هنا.", "Preview your shelf before and after here.")}</p></div>`
 }
 <div class="receiveInfo" role="status">${ready ? t("سيُضاف ", "To add · ") + additions.map(shortName).join(" + ") : !available ? t("لم تختر رفًا", "No shelf selected") : target.strength < 0 ? t("اختر شدة الرف الجديد", "Choose an intensity for this shelf") : entries.some((e) => e.eligible) ? t("اختر زجاجة واحدة على الأقل", "Choose at least one bottle") : t("كل العطور موجودة أو مستبعدة.", "All scents are already present or excluded.")}</div>
 <p>${t("يُحدَّث الرف في الجلسة فقط. احفظ من الخزانة إذا رغبت.", "Changes last for this session. Save from your wardrobe if you wish.")}</p>
 <div class="choices">${btn("receiveApply", t("تأكيد الإضافة", "Confirm addition") + " (" + num(additions.length) + ")", "primary", !ready)}${btn("receiveReturn", t("تعديل الاختيارات", "Edit picks"), "plain")}</div></div></div></section>`;
}
function receiptAction(op: string, n: number, action: string) {
  if (op === "receivePreview" || op === "receiveReturn") {
    const el = app.querySelector<HTMLElement>(
      op === "receivePreview" ? "#transferPreview" : "#pickTitle",
    );
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: "start" });
    return;
  }
  if (op === "receivePrivate") {
    privateReceipt = !privateReceipt;
  }
  if (op === "receiveStart") {
    clearTransfer();
    go("organize");
    return;
  }
  if (op === "receiveCancel") {
    clearTransfer();
    go("receipt");
    return;
  }
  if (op === "receiveOcc" && receivedOcc !== n) {
    clearTransfer();
    receivedOcc = n;
  }
  if (op === "receiveLevel") receivedLevel = n;
  if (op === "receiveFilters") receivedFilters = !receivedFilters;
  if (op === "receiveSkip") {
    toggle(receivedSkip, n);
    pickedBottles = transferPlan().additions;
  }
  if (
    op === "receivePick" &&
    transferPlan().entries.some((v) => v.id === n && v.eligible)
  )
    toggle(pickedBottles, n);
  if (op === "receiveApply" && !editShelf && path() === "organize") {
    const next = applyShelf(shelves, transferPlan());
    if (!next) return;
    remember();
    shelves = next;
    activeShelf = next.findIndex((s) => s.occasion === receivedOcc);
    clearTransfer();
    go("wardrobe");
    return;
  }
  render('[data-do="' + action + '"]');
}
function order(mode: string) {
  const done = mode === "receipt",
    review = mode === "review",
    rows = done ? receipt : bag;
  return `<h1>${done ? t("إيصال تجريبي", "Demo receipt") : review ? t("مراجعة الطلب", "Review order") : t("السلة", "Bag")}</h1>
 <p>${t("التجربة بلا دفع أو شحن. التحديث يمسح السلة والإيصال المحليين. الحفظ السحابي يستثني نصوص الهدايا.", "No payment or delivery. Reload clears local bag and receipt. Cloud saves omit gift text.")}</p>
 ${done ? receiptTools() : ""}${
   !rows.length
     ? t("لا توجد عناصر. ", "No items. ") + shop()
     : rows
         .map(
           (
             l,
             j,
           ) => `<div class="row"><div>${l.ids.map(name).join(" + ")} · ${l.ids.length === 3 ? "3 × " + ml(2) : ml(scents[l.ids[0]].sizes[l.size].ml)}
 ${l.redacted ? "<p>" + t("نقش محفوظ دون النص. أعد إدخاله عند التعديل.", "Engraving included without text. Re-enter when editing.") + " +" + money(3000) + "</p>" : l.text ? "<p>" + t("نقش", "Engraved") + " «<bdi>" + (done && privateReceipt ? "•••" : esc(l.text)) + "</bdi>» +" + money(3000) + "</p>" : ""}${l.wrap ? `<p>${t("تغليف · شريط ", "Wrap · Ribbon ")}${tr(ribbons[l.ribbon])} +${money(2000)}</p>${l.card ? t("بطاقة ", "Card ") + tr(cards[l.card]) + " +" + money(1000) + (done && privateReceipt ? "" : stationery(l)) : ""}` : ""}<p>${num(l.qty)} × ${money(unit(l))} = ${money(unit(l) * l.qty)}</p></div>
 ${done && l.ids.length === 3 ? btn("record:" + j, bookTitle(), "primary") + btn("blindReceipt:" + j, blindTitle()) : ""}${done || review ? "" : `<div>${btn("minus:" + j, '−<span class="sr">' + t("تقليل الكمية", "Decrease quantity") + "</span>", "", l.qty === 1)}${btn("plus:" + j, '+<span class="sr">' + t("زيادة الكمية", "Increase quantity") + "</span>")}${btn("edit:" + j, t("تعديل", "Edit"))}${btn("remove:" + j, t("حذف", "Remove"), "plain")}</div>`}</div>`,
         )
         .join("") +
       `<h2>${t("الإجمالي", "Total")} ${money(total(rows))}</h2>` +
       (done
         ? shop()
         : review
           ? btn(
               "confirm",
               t("تأكيد الطلب التجريبي", "Confirm demo order"),
               "primary",
             ) +
             " " +
             link("bag", t("تعديل", "Edit"), "under")
           : link("review", t("مراجعة الطلب", "Review order"), "primary"))
 }`;
}
const weekLink = () => link("rotation", t("جدول الأسبوع", "Weekly rotation"), "under");
const closetTitle = () => t("خزانة العطور", "Scent wardrobe");
let shelves: Shelf[] = [],
  activeShelf = 0,
  editShelf: Shelf | undefined,
  creating = false,
  deletePrompt = false,
  shelfStatus = "",
  alternate = 0,
  sourceOpen = true;
const historyStack: { shelves: Shelf[]; activeShelf: number }[] = [];
function loadShelves() {
  shelvesLoaded = true;
  try {
    shelves = decodeWardrobe(localStorage.getItem(wardrobeKey));
    shelfStatus = "";
  } catch {
    shelfStatus = "error";
  }
  historyStack.length = 0;
  activeShelf = alternate = 0;
  editShelf = undefined;
  deletePrompt = false;
}
function remember() {
  historyStack.push(structuredClone({ shelves, activeShelf }));
  if (historyStack.length > 25) historyStack.shift();
  shelfStatus = "dirty";
  alternate = 0;
  deletePrompt = false;
}
function shelfAction(action: string, n: number) {
  const current = shelves[activeShelf];
  switch (action) {
    case "shelfSave":
      try {
        decodeWardrobe(localStorage.getItem(wardrobeKey));
        if (shelves.length)
          localStorage.setItem(wardrobeKey, encodeWardrobe(shelves));
        else localStorage.removeItem(wardrobeKey);
        shelfStatus = "saved";
      } catch {
        shelfStatus = "error";
      }
      break;
    case "shelfUndo": {
      const old = historyStack.pop();
      if (old) {
        shelves = old.shelves;
        activeShelf = old.activeShelf;
        shelfStatus = "dirty";
        alternate = 0;
        deletePrompt = false;
      }
      break;
    }
    case "shelfSwitch":
      activeShelf = n;
      alternate = 0;
      deletePrompt = false;
      break;
    case "shelfNew":
    case "shelfEdit": {
      creating = action === "shelfNew";
      const free = [0, 1, 2, 3].find(
        (o) => !shelves.some((s) => s.occasion === o),
      );
      editShelf = creating
        ? { occasion: free!, strength: 1, ids: [], excluded: [] }
        : structuredClone(current);
      deletePrompt = false;
      break;
    }
    case "shelfOcc":
      editShelf!.occasion = n;
      break;
    case "shelfLevel":
      editShelf!.strength = n;
      break;
    case "shelfSkip":
      toggle(editShelf!.excluded, n);
      break;
    case "shelfCancel":
      editShelf = undefined;
      deletePrompt = false;
      break;
    case "shelfApply":
      if (editShelf) {
        remember();
        if (creating) {
          activeShelf = shelves.length;
          shelves.push(editShelf);
        } else shelves[activeShelf] = editShelf;
        editShelf = undefined;
      }
      break;
    case "shelfAdd":
      if (
        !current.ids.includes(n) &&
        library(fav, sessions.values()).includes(n)
      ) {
        remember();
        current.ids.push(n);
      }
      break;
    case "shelfRemove":
      remember();
      current.ids = current.ids.filter((id) => id !== n);
      break;
    case "shelfSuggest": {
      const list = candidates(shelves, activeShelf, answers[4]);
      const suggestion = list[alternate % list.length];
      if (suggestion) {
        remember();
        current.ids.push(suggestion.s.index);
      }
      break;
    }
    case "shelfAnother":
      alternate =
        (alternate + 1) %
        Math.max(1, candidates(shelves, activeShelf, answers[4]).length);
      break;
    case "shelfAsk":
      deletePrompt = true;
      break;
    case "shelfDelete":
      remember();
      shelves.splice(activeShelf, 1);
      activeShelf = Math.max(0, activeShelf - 1);
      break;
    case "shelfSource":
      sourceOpen = !sourceOpen;
      break;
  }
}
const occasion = (n: number) => tr(q[1][n + 1]);
const intensity = (n: number) => tr(q[3][n + 1]);
function shelfEditor(s: Shelf) {
  return `<section class="shelfEditor"><h2>${creating ? t("رف جديد", "New shelf") : t("تعديل الرف", "Edit shelf")}</h2>
 <h3>${t("المناسبة", "Occasion")}</h3><div class="choices">${[0, 1, 2, 3]
   .map((j) =>
     btn(
       "shelfOcc:" + j,
       occasion(j),
       s.occasion === j ? "selected" : "",
       shelves.some(
         (v, k) => v.occasion === j && (creating || k !== activeShelf),
       ),
     ),
   )
   .join("")}</div>
 <h3>${t("الشدة المطلوبة", "Preferred intensity")}</h3><div class="choices">${[0, 1, 2].map((j) => choice("shelfLevel:" + j, intensity(j), s.strength === j)).join("")}</div>
 <h3>${t("استبعاد من الاقتراحات", "Exclude from suggestions")}</h3><p>${t("تُضاف هذه المكوّنات إلى استبعادات اختبار الاكتشاف.", "These notes supplement your finder exclusions.")} ${avoid()}</p>
 <div class="choices">${notes.map((v, j) => btn("shelfSkip:" + j, tr(v), s.excluded.includes(j) || answers[4].includes(j) ? "selected" : "", answers[4].includes(j))).join("")}</div>
 <div class="actions">${btn("shelfApply", creating ? t("إنشاء الرف", "Create shelf") : t("تطبيق", "Apply"), "primary")}${btn("shelfCancel", t("إلغاء", "Cancel"), "plain")}</div></section>`;
}
const packTitle = () => t("حقيبة المناسبات", "Travel case");
let packing = emptyPacking(),
  packPreview: Packing | undefined,
  packHistory: Packing[] = [],
  packStamp = "",
  packNotice = false;
const planFor = (v: Packing) => packPlan(shelves, answers[4], v);
function syncPack() {
  const stamp = JSON.stringify([shelves, answers[4]]);
  if (packStamp !== stamp) {
    packNotice = !!packStamp;
    packStamp = stamp;
    packing = refreshPacking(packing, shelves, answers[4]);
    packHistory = [];
    packPreview = undefined;
    const valid = planFor(packing).ids;
    packing.checked = packing.checked.filter((i) => valid.includes(i));
  }
}
function packView() {
  syncPack();
  const state = packPreview ?? packing,
    plan = planFor(state);
  const { ids, targets, coverage, entries, ready, conflict, count } = plan;
  const assigned = (i: number) =>
    coverage
      .filter((c) => c.eligible.some((v) => v.id === i))
      .map((c) => occasion(c.target.occasion));
  const label = (i: number) => shortName(i);
  const head = `<div class="packHead" tabindex="-1"><h1>${packTitle()}</h1>${link("wardrobe", closetTitle(), "under")}</div>`;
  if (shelves.length < 2)
    return (
      head +
      `<section class="packEmpty">${mark("inverse")}<h2>${t("تحتاج إلى رفّين لمناسبتين مختلفتين", "Create shelves for two occasions")}</h2><p>${t("أضف زجاجاتك إلى الخزانة أولًا. تبقى قائمة التجهيز في هذه الجلسة فقط.", "Add bottles to your wardrobe first. Packing stays in this session only.")}</p>${link("wardrobe", closetTitle(), "primary")}</section>`
    );
  const tools = `<div class="packTools"><div><h2>${t("اختر مناسبتين أو أكثر", "Choose at least two occasions")}</h2><div>${shelves.map((s) => choice("packEvent:" + s.occasion, occasion(s.occasion), state.events.includes(s.occasion))).join("")}</div></div><div><h2>${t("أقصى عدد للزجاجات", "Bottle limit")}</h2><div>${[1, 2, 3].map((k) => choice("packLimit:" + k, num(k), k === state.limit)).join("")}</div></div>${btn("packUndo", t("تراجع", "Undo"), "plain", !packHistory.length && !packPreview)}</div>`;
  const graphic = `<div class="travelScene"><div class="travelTop">${mark("inverse")}<span>${t("زجاجات", "Bottles")} · ${num(ids.length)} / ${num(state.limit)}</span></div>
 <div class="travelGlass">${ids.map((i) => `<div style="--tone:${scents[i].color}"><div class="travelArt">${plant(scents[i].layers[1])}${bottle(i)}</div><strong>${label(i)}</strong><span>${assigned(i).join(" · ")}</span></div>`).join("") || `<p>${t("لا زجاجات مناسبة حاليًا", "No eligible bottles right now")}</p>`}</div></div>`;
  const matrix = `<div class="packCoverage"><h2>${t("تغطية المناسبات", "Occasion coverage")} <bdi>${num(count)} / ${num(targets.length)}</bdi></h2>${coverage
    .map(({ target, best, eligible, canCover }, k) => {
      const tagged = entries.filter((e) => e.matches[k].tagged);
      const reason = canCover
        ? t("راجع الحدّ أو التثبيت", "Check the limit or pins")
        : !tagged.length
          ? t(
              "لا عطر على الرفوف يحمل وسم المناسبة",
              "No owned scent has this occasion tag",
            )
          : tagged.some((e) => e.matches[k].valid)
            ? t("استبعدت العطور المناسبة", "Eligible scents left out")
            : t("مكوّنات مستبعدة · ", "Excluded notes · ") +
              listNotes([
                ...new Set(tagged.flatMap((e) => e.matches[k].blocked)),
              ]);
      return `<div class="packMatch ${best ? "" : "packGap"}"><div><b>${occasion(target.occasion)}</b><span>${intensity(target.strength)}${target.ids.length ? "" : t(" · رف فارغ", " · Empty shelf")}</span></div><div>${best ? `<b>${eligible.map((e) => label(e.id)).join(" + ")}</b><span>${best.matches[k].difference ? t("الأقرب للشدة · ", "Closest intensity · ") + intensity(best.strength) : t("تطابق الشدة", "Intensity match")}</span>` : `<b>${t("فجوة", "Gap")}</b><span>${reason}</span>`}</div></div>`;
    })
    .join("")}
 <p>${t("نعتمد وسوم العطر واستبعادات كل رف والاكتشاف. نغطّي أكبر عدد من المناسبات بأقل عدد من الزجاجات، ثم نفضّل أقرب شدة.", "We use scent tags and shelf and finder exclusions. We cover the most occasions with the fewest bottles, then match intensity.")}</p></div>`;
  const result = !ready
    ? `<p class="packPrompt">${t("حدّد مناسبتين من الرفوف لبدء التجهيز.", "Select two shelf occasions to start packing.")}</p>`
    : conflict
      ? `<p class="packPrompt" role="alert">${t("التثبيت يتعارض مع الحد أو المناسبات المختارة. ألغِ التثبيت أو عدّل الاختيارات.", "Pinned picks conflict with the limit or occasions. Unpin or change your choices.")}</p>`
      : `<div class="packResult">${graphic}${matrix}</div>`;
  const checklist = `<section class="packingList"><h2>${t("قائمة التجهيز", "Packing checklist")} · ${num(state.checked.length)} / ${num(ids.length)}</h2>
 <div>${ids
   .map(
     (i) =>
       `<button data-do="packTick:${i}" aria-pressed="${state.checked.includes(i)}"><b>${state.checked.includes(i) ? "✓" : "○"} ${label(i)}</b><span>${t("تجده على رف", "Find on")} · ${entries
         .find((e) => e.id === i)!
         .locations.map(occasion)
         .join(" / ")}</span></button>`,
   )
   .join("")}</div>
 <p role="status">${state.checked.length === ids.length ? t("اكتمل التجهيز", "All packed") : t("أشّر عند وضع الزجاجة في الحقيبة. تُمسح القائمة بالتحديث.", "Check off each bottle as you pack. Reload clears the list.")}</p></section>`;
  const stock = `<section class="packStock"><div class="stockHead"><h2>${t("زجاجات الرفوف", "From your shelves")} · ${num(entries.length)}</h2>${btn("packJump", conflict ? t("راجع التعارض", "Check conflict") : t("النتيجة", "Result") + " · " + num(count) + " / " + num(targets.length))}</div>
 ${
   entries
     .map((e) => {
       const i = e.id,
         pin = state.pinned.includes(i),
         skip = state.banned.includes(i);
       const valid = e.matches
         .filter((m) => m.valid)
         .map((m) => occasion(m.occasion));
       const blocked = e.matches
         .filter((m) => m.tagged && m.blocked.length)
         .map((m) => occasion(m.occasion) + " · " + listNotes(m.blocked));
       return `<div class="stockLine"><div class="stockBottle" style="--tone:${scents[i].color}">${bottle(i)}</div><div><strong>${label(i)} · ${intensity(e.strength)}</strong><span>${valid.join(" / ") || t("لا يغطّي الاختيار", "No matching occasion")}</span>${blocked.length ? `<span class="stockBlock">${t("مستبعد · ", "Blocked · ") + blocked.join(" / ")}</span>` : ""}</div>
 <div class="stockTools">${pin || (e.usable && !skip) ? choice("packPin:" + i, pin ? t("مثبّت", "Pinned") : t("تثبيت", "Pin"), pin) : ""}${choice("packBan:" + i, skip ? t("إعادة", "Restore") : t("استبعاد", "Leave out"), skip)}${ids.includes(i) && !pin ? btn("packTry:" + i, t("بديل", "Alternative"), "plain") : ""}</div></div>`;
     })
     .join("") ||
   t(
     "رفوفك فارغة. أضف عطرًا من الخزانة.",
     "Your shelves are empty. Add a scent in your wardrobe.",
   )
 }</section>`;
  const original = planFor(packing);
  return `<section class="travel">${head}${packNotice ? `<p role="status">${t("تغيّرت الخزانة أو الاستبعادات. راجع القائمة المحدّثة.", "Wardrobe or exclusions changed. Review the updated list.")}</p>` : ""}
 ${
   packPreview
     ? `<div class="packCompare" tabindex="-1"><h2>${t("معاينة البديل", "Alternative preview")}</h2><p>${t("استبعاد مؤقت", "Temporarily left out")} · ${state.banned
         .filter((i) => !packing.banned.includes(i))
         .map(label)
         .join(
           " + ",
         )}</p><p>${t("السابق", "Previous")} · ${original.ids.map(label).join(" + ")} · ${num(original.count)} / ${num(targets.length)}</p>${btn("packUse", t("اعتماد البديل", "Use alternative"), "primary", !ids.length)}${btn("packCancel", t("إلغاء", "Cancel"), "plain")}</div>`
     : tools
 }
 <div id="packOutput" tabindex="-1" aria-live="polite">${result}</div>${!packPreview && ready ? (ids.length ? checklist : "") + stock : ""}</section>`;
}
function packAction(op: string, n: number, action: string) {
  if (op === "packOpen") {
    go("pack");
    return;
  }
  if (op === "packJump") {
    const el = app.querySelector<HTMLElement>("#packOutput");
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: "start" });
    return;
  }
  syncPack();
  let focus = '[data-do="' + action + '"]';
  packNotice = false;
  if (op === "packCancel" || (op === "packUndo" && packPreview)) {
    packPreview = undefined;
    focus = ".packHead";
  } else if (op === "packUndo") {
    packing = packHistory.pop() ?? packing;
    focus = ".packHead";
  } else {
    const next = structuredClone(packing);
    switch (op) {
      case "packEvent":
        toggle(next.events, n);
        break;
      case "packLimit":
        next.limit = n;
        break;
      case "packTick":
        toggle(next.checked, n);
        break;
      case "packPin":
        toggle(next.pinned, n);
        break;
      case "packBan":
      case "packTry":
        toggle(next.banned, n);
        next.pinned = next.pinned.filter((i) => i !== n);
        break;
      case "packUse":
        if (!packPreview) return;
        Object.assign(next, packPreview);
        packPreview = undefined;
        focus = ".packHead";
        break;
      default:
        return;
    }
    const ids = planFor(next).ids;
    next.checked = next.checked.filter((i) => ids.includes(i));
    if (op === "packTry") {
      packPreview = next;
      focus = ".packCompare";
    } else {
      packHistory.push(packing);
      if (packHistory.length > 25) packHistory.shift();
      packing = next;
    }
  }
  render(focus);
  app
    .querySelector(focus)
    ?.scrollIntoView({ block: focus.startsWith(".") ? "start" : "nearest" });
}
function favouriteShelf() {
  if (!fav.length) return "";
  const winners = new Set(
    [...sessions.values()].filter((x) => x.stage === 2 && x.pick >= 0).map((x) => x.ids[x.pick]),
  );
  // The scents chosen blind come first: they are what the visitor came back for.
  const ids = fav.toSorted((a, b) => Number(winners.has(b)) - Number(winners.has(a)));
  return `<section class="keptShelf"><h2>${t("عطوري المفضّلة", "My favourites")}</h2><ul>${ids
    .map((i) => `<li>${link(product(i), `<span class="keptArt" style="--tone:${scents[i].color}">${bottle(i)}</span>${name(i)}`)}<small>${winners.has(i) ? t("اخترته دون أن تعرف اسمه", "Your blind test pick") : tr(families[scents[i].family])}</small>${btn("fav:" + i, t("إزالة", "Remove") + `<span class="sr"> · ${shortName(i)}</span>`, "plain")}</li>`)
    .join("")}</ul></section>`;
}
function wardrobe() {
  const shelf = shelves[activeShelf];
  const title = `<div class="sectionTitle closetTitle"><h1>${mark("mark")}${closetTitle()}</h1>${editShelf ? "" : `<div class="closetActions">${weekLink()}${btn("packOpen", packTitle(), "primary")}${btn("mixShelf", pairTitle())}</div>`}${!editShelf && shelves.length < 4 ? btn("shelfNew", t("+ رف جديد", "+ New shelf"), "primary") : ""}</div>`;
  if (editShelf) return title + shelfEditor(editShelf);
  const status =
    shelfStatus === "error"
      ? t(
          "تعذّر الوصول إلى التخزين. بقيت تعديلاتك في الذاكرة.",
          "Storage unavailable. Edits remain in memory.",
        )
      : shelfStatus === "saved"
        ? t("تم الحفظ على الجهاز", "Saved on this device")
        : shelfStatus === "dirty"
          ? t("تغييرات غير محفوظة", "Unsaved changes")
          : "";
  const actions = `<div class="shelfBar">${purchases(receipt).length ? btn("receiveStart", t("زجاجات الإيصال", "Receipt bottles")) : ""}${btn("shelfSave", t("حفظ على الجهاز", "Save on device"), "primary", !shelves.length && !historyStack.length && !shelfStatus)}${btn("shelfUndo", t("تراجع", "Undo"), "", !historyStack.length)}<span role="status">${status}</span></div>`;
  const kept = favouriteShelf();
  if (!shelf)
    return (
      title +
      kept +
      `<div class="emptyCloset">${mark("inverse")}<h2>${t("لكل مناسبة رفّها", "A shelf for every occasion")}</h2><p>${t("رتّب عطورك المفضّلة ونتائج العيّنات المكشوفة. أنشئ رفًا لكل مناسبة واختر الشدة التي تفضّلها.", "Organise favourites and revealed samples. Create one shelf per occasion and select an intensity.")}</p></div>` +
      actions
    );
  const ids = library(fav, sessions.values()).filter(
    (i) => !shelf.ids.includes(i),
  );
  const options = candidates(shelves, activeShelf, answers[4]),
    pick = options[alternate % options.length];
  const excluded = [...new Set([...answers[4], ...shelf.excluded])];
  const visual = `<div class="cabinet"><div class="shelfLabel">${mark("inverse")}<span>${occasion(shelf.occasion)}　/　${intensity(shelf.strength)}</span></div>
 ${
   shelf.ids.length
     ? Array.from(
         { length: Math.ceil(shelf.ids.length / 3) },
         (_, r) =>
           `<div class="plank">${shelf.ids
             .slice(r * 3, r * 3 + 3)
             .map(
               (i) =>
                 `<div class="displayBottle">${link(product(i), bottle(i) + name(i))}${btn("shelfRemove:" + i, '×<span class="sr">' + t("إزالة ", "Remove ") + scents[i].id + "</span>", "removeBottle")}</div>`,
             )
             .join("")}</div>`,
       ).join("")
     : `<div class="plank emptyPlank">${t("أضف أول عطر من قائمتك أو من الاقتراح.", "Add your first scent from your list or the suggestion.")}</div>`
 }</div>`;
  const reason = pick
    ? `<small>AURA　/　${t("اقتراح", "SUGGESTION")}</small><div class="suggested">${bottle(pick.s.index)}<div>${link(product(pick.s.index), name(pick.s.index))}<p>${tr(families[pick.s.family])} · ${intensity(pick.s.tags[3][0])}</p></div></div>
 <p>${tr(
   [
     ["يناسب أجواء العمل.", "Suited to work."],
     ["يناسب اللقاءات.", "Suited to gatherings."],
     ["يناسب الاستخدام اليومي.", "Suited to everyday wear."],
     ["يناسب الاحتفالات.", "Suited to celebrations."],
   ][shelf.occasion],
 )} ${pick.distance ? t("شدّته مختلفة عن اختيارك.", "The intensity differs from your preference.") : t("يطابق الشدة المطلوبة.", "It matches your preferred intensity.")} ${shelf.ids.length ? (pick.newFamily ? t("يضيف عائلة جديدة إلى الرف.", "It adds a new family to this shelf.") : t("ينتمي إلى عائلة موجودة على الرف.", "Its family is already on the shelf.")) : ""}</p><p>${pick.s.layers.map((n) => tr(notes[n])).join(" · ")}</p><div class="choices">${btn("shelfSuggest", t("أضف للرف", "Add to shelf"), "primary")}${options.length > 1 ? btn("shelfAnother", t("بديل آخر", "Another"), "plain") : ""}</div>`
    : t(
        "لا يوجد بديل جديد يناسب هذه المناسبة والاستبعادات. عدّل الرف أو اختيارات الاكتشاف.",
        "No new matches for this occasion and exclusions. Edit your shelf or finder answers.",
      );
  return (
    title +
    kept +
    `<div class="shelfBar">${shelves.map((v, j) => choice("shelfSwitch:" + j, occasion(v.occasion), activeShelf === j)).join("")}${btn("shelfEdit", t("تعديل الرف", "Edit shelf"), "plain")}</div>
 <div class="wardGrid">${visual}<aside>${reason}${excluded.length ? "<p>" + t("المستبعدات · ", "Excluded · ") + excluded.map((n) => tr(notes[n])).join(" · ") + "</p>" : ""}</aside></div>
 ${actions}
 <section class="library">${btn("shelfSource", t("المفضلة والنتائج المكشوفة", "Favourites & revealed samples") + (sourceOpen ? " −" : " +"), "plain")}${sourceOpen ? `<div class="sourceList">${ids.map((i) => btn("shelfAdd:" + i, bottle(i) + name(i) + " ＋")).join("") || t("لا توجد اختيارات أخرى. احفظ عطرًا من المجموعة أو أكمل اختبار العيّنات.", "Nothing else here. Save a scent or reveal a sample set.")}</div>${shop()}` : ""}</section>
 ${deletePrompt ? btn("shelfDelete", t("تأكيد حذف الرف", "Confirm deletion")) + btn("shelfCancel", t("إلغاء", "Cancel"), "plain") : btn("shelfAsk", t("حذف الرف", "Delete shelf"), "plain")}`
  );
}
const pairTitle = () => t("تنسيق عطرين", "Pairing studio");
let mixOpen = false,
  mix = [8, 9],
  previewMix: number[] | null = null,
  eventId = 0,
  skipped: number[] = [],
  pairName = "",
  editingPair = -1,
  pairMessage = "",
  reviewMix = false,
  deleteMix = false;
let savedPairs: Pair[] = [],
  rawPairs: string | null = null;
function readStudio() {
  try {
    rawPairs = localStorage.getItem(pairKey);
    savedPairs = readPairs(rawPairs);
  } catch {
    pairMessage = t(
      "تعذّر فتح التنسيقات المحفوظة. لن تُستبدل.",
      "Cannot read saved pairings. They will not be overwritten.",
    );
  }
}
function persistPairs(next: Pair[]) {
  try {
    const raw = localStorage.getItem(pairKey);
    readPairs(raw);
    if (raw !== rawPairs) throw Error();
    const value = JSON.stringify(next);
    localStorage.setItem(pairKey, value);
    rawPairs = value;
    savedPairs = next;
    return true;
  } catch {
    pairMessage = t(
      "تعذّر الحفظ أو تغيّرت البيانات. راجع التخزين وأعد تحميل الصفحة.",
      "Storage unavailable or changed. Check storage and reload.",
    );
    return false;
  }
}
const listNames = (ids: number[]) => ids.map(name).join(" + ");
const listNotes = (ids: number[]) => ids.map((n) => tr(notes[n])).join(" · ");
const mixPool = () =>
  eligibleSamples(skipped).filter(
    (i) => !kit.ids.length || !allowed || allowed.includes(i),
  );
function pairing() {
  const ids = previewMix ?? mix,
    common = shared(ids);
  const pool = mixPool();
  const plan = mergeSamples(mix, kit.ids, pool);
  const alternatives = suggestions(eventId, skipped)
    .filter(
      (v) =>
        v.ids.every((i) => pool.includes(i)) &&
        !v.ids.every((i) => ids.includes(i)),
    )
    .slice(0, 3);
  const stage = [
    t("الافتتاحية", "Opening"),
    t("القلب", "Heart"),
    t("القاعدة", "Base"),
  ];
  const arrow = t(" ← ", " → ");
  const diff = ids
    .map((i, k) =>
      i === mix[k]
        ? ""
        : `<div><bdi dir="${t("rtl", "ltr")}">${name(mix[k])}${arrow}${name(i)}</bdi> · ${scents[
            i
          ].layers
            .map((n, j) =>
              n === scents[mix[k]].layers[j]
                ? ""
                : stage[j] +
                  " " +
                  tr(notes[scents[mix[k]].layers[j]]) +
                  arrow +
                  tr(notes[n]),
            )
            .filter(Boolean)
            .join(" / ")}</div>`,
    )
    .join("");
  return `<section class="mix"><div class="mixHead" tabindex="-1"><h1>${pairTitle()}</h1><label>${t("المناسبة", "Occasion")} <select id="mixEvent">${[0, 1, 2, 3].map((i) => `<option value="${i}" ${eventId === i ? "selected" : ""}>${occasion(i)}</option>`).join("")}</select></label></div>
 <div class="mixGrid"><div class="mixArt"><div class="mixLight" style="--a:${scents[ids[0]].color};--b:${scents[ids[1]].color}">
 ${ids.map((i, k) => `<div>${plant(scents[i].layers[1])}${bottle(i)}<label><span class="sr">${k ? t("العطر الثاني", "Second scent") : t("العطر الأول", "First scent")}</span><select data-mix="${k}">${scents.map((v, j) => `<option value="${j}" ${j === i ? "selected" : ""} ${j === ids[1 - k] ? "disabled" : ""}>${v.id}</option>`).join("")}</select></label></div>`).join("")}</div>
 <small>${t("اختر اسمًا لتبديل العطر. التنسيق تصوّر ذوقي ولا يحاكي الرائحة.", "Select a name to switch scents. An illustration only. No scent simulation.")}</small></div>
 <div class="mixRead"><h2>${listNames(ids)}</h2><p>${common.length ? t("يلتقيان عند ", "Shared notes · ") + listNotes(common) : t("لكل عطر نوتاته الخاصة", "Distinct notes throughout")}</p>
 ${stage
   .map(
     (label, j) =>
       `<div class="mixRow"><small>${label}</small>${ids
         .map((i) => {
           const n = scents[i].layers[j];
           return `<span class="${common.includes(n) ? "unison" : ""}"><b class="sr">${scents[i].id}</b>${plant(n)}${tr(notes[n])}</span>`;
         })
         .join("")}</div>`,
   )
   .join("")}
 <div id="mixReview" tabindex="-1" aria-live="polite">${previewMix ? `<strong>${t("معاينة التغيير", "Preview changes")}</strong>${diff}<div class="choices">${btn("mixApply", t("اعتماد التنسيق", "Use pairing"), "primary")}${btn("mixCancel", t("إلغاء", "Cancel"))}</div>` : reviewMix ? `<strong>${t("علبتك الحالية", "Current set")} · ${listNames(kit.ids)}</strong><p>${t("سيحلّ التنسيق محل العينات الحالية. اختر ما تريد الاحتفاظ به.", "This pairing replaces the current samples. Choose what to keep.")}</p><div class="choices">${plan.remaining.map((i) => btn("mixKeep:" + i, t("احتفظ بـ ", "Keep ") + name(i))).join("")}${btn("mixKeep:-1", t("استبدال الكل", "Replace all"), "primary")}${btn("mixCancel", t("إلغاء", "Cancel"))}</div>` : `${plan.ready ? "" : `<p>${!ids.every((i) => scents[i].sample) ? t("عينة غير متاحة. بدّل العطر.", "Sample unavailable. Switch scents.") : t("راجع الاستبعادات أو قيود العلبة الحالية لإكمال ثلاث عينات.", "Check exclusions or current set restrictions to complete three samples.")} ${link("discovery", sampleTitle(), "under")}</p>`}<div class="choices">${btn("mixAdd", t("أضف العيّنتين للعلبة", "Add both samples"), "primary", !plan.ready)}${btn("mixName", t("حفظ التنسيق", "Save pairing"))}</div>`}</div></div></div>
 <section class="mixIdeas"><h2>${t("تنسيقات مقترحة", "Suggested pairings")} · ${occasion(eventId)}</h2>
 <details ${mixOpen ? "open" : ""}><summary>${t("استبعاد مكوّنات", "Exclude notes")} (${num(skipped.length)}) ${listNotes(skipped)}</summary><div class="choices">${notes.map((v, j) => choice("mixSkip:" + j, tr(v), skipped.includes(j))).join("")}</div></details>
 <div class="mixSuggest">${alternatives.map(({ ids: pair, matches }) => `<button data-do="mixTry:${pair[0]}:${pair[1]}"><strong>${listNames(pair)}</strong><span>${matches.length === 2 ? t("كلاهما يناسب اختيارك", "Both suit this occasion") : matches.length ? listNames(matches) + " · " + occasion(eventId) : t("خيار لمناسبة أخرى", "For another occasion")}<br>${shared(pair).length ? t("يجمعهما ", "Both feature ") + listNotes(shared(pair)) : pair.map((i) => tr(families[scents[i].family])).join(" / ")}</span><u>${t("معاينة", "Preview")}</u></button>`).join("") || t("لا بديل متاح. جرّب تقليل الاستبعادات.", "No alternatives. Try fewer exclusions.")}</div></section>
 <section class="mixStore"><h2>${t("تنسيقاتي", "My pairings")}</h2>
 <div class="choices"><label>${t("اسم التنسيق", "Pairing name")} <input id="pairName" dir="auto" value="${esc(pairName)}" autocomplete="off"></label>${btn("mixSave", editingPair < 0 ? t("حفظ على الجهاز", "Save on device") : t("تحديث", "Update"), "primary", !!previewMix)}${editingPair >= 0 ? btn("mixNew", t("حفظ كتنسيق جديد", "Save as new"), "", !!previewMix) + btn("mixDelete", t("حذف", "Delete")) : ""}</div>
 ${deleteMix ? btn("mixConfirm", t("تأكيد الحذف", "Confirm deletion"), "primary") + btn("mixCancel", t("إلغاء", "Cancel")) : ""}
 <p role="status">${pairMessage || t("يُحفظ الاسم والعطران والمناسبة على هذا الجهاز فقط.", "Only the name, scents and occasion are saved on this device.")}</p>
 <div class="choices">${savedPairs.map((p, k) => choice("mixLoad:" + k, `<bdi>${esc(p.title)}</bdi> · ${listNames(p.ids)} · ${occasion(p.event)}`, editingPair === k)).join("") || t("لم تحفظ تنسيقات بعد.", "No saved pairings yet.")}</div></section></section>`;
}
function mixAction(op: string, n: number, action: string) {
  const dismissDelete = deleteMix && op === "mixCancel";
  let focus = '[data-do="' + action + '"]';
  pairMessage = "";
  deleteMix = false;
  reviewMix = false;
  switch (op) {
    case "mixShelf":
    case "mixGuide": {
      mixOpen = false;
      const shelf = op === "mixShelf" ? shelves[activeShelf] : undefined;
      skipped =
        op === "mixGuide"
          ? excluded()
          : [...new Set([...answers[4], ...(shelf?.excluded ?? [])])];
      eventId = shelf?.occasion ?? answers[1][0] ?? 0;
      const source = op === "mixGuide" ? duo : (shelf?.ids ?? []);
      const best = suggestions(eventId, skipped);
      mix =
        source.length >= 2
          ? source.slice(0, 2)
          : source.length
            ? [
                source[0],
                best
                  .find((v) => v.ids.includes(source[0]))
                  ?.ids.find((i) => i !== source[0]) ??
                  eligibleSamples(skipped).find((i) => i !== source[0]) ??
                  (source[0] === 9 ? 8 : 9),
              ]
            : (best[0]?.ids ?? [8, 9]);
      editingPair = -1;
      pairName = "";
      previewMix = null;
      go("pairing");
      return;
    }
    case "mixTry":
      previewMix = [n, Number(action.split(":")[2])];
      focus = "#mixReview";
      break;
    case "mixApply":
      if (previewMix) mix = previewMix;
      previewMix = null;
      focus = ".mixHead";
      break;
    case "mixCancel":
      if (dismissDelete) {
        focus = "#pairName";
        break;
      }
      previewMix = null;
      focus = "#mixReview";
      break;
    case "mixSkip":
      mixOpen = true;
      toggle(skipped, n);
      break;
    case "mixName":
      focus = "#pairName";
      break;
    case "mixDelete":
      deleteMix = true;
      focus = '[data-do="mixConfirm"]';
      break;
    case "mixConfirm":
      if (
        editingPair >= 0 &&
        persistPairs(savedPairs.filter((_, k) => k !== editingPair))
      ) {
        editingPair = -1;
        pairName = "";
        pairMessage = t("حُذف التنسيق", "Pairing deleted");
      }
      focus = "#pairName";
      break;
    case "mixLoad": {
      const p = savedPairs[n];
      mix = p.ids.slice();
      pairName = p.title;
      eventId = p.event;
      previewMix = null;
      editingPair = n;
      focus = ".mixHead";
      break;
    }
    case "mixSave":
    case "mixNew": {
      const title = pairName.trim();
      focus = "#pairName";
      if (!title || letters(title).length > 32) {
        pairMessage = t(
          "اكتب اسمًا من ١ إلى ٣٢ حرفًا.",
          "Enter a name of 1–32 characters.",
        );
        break;
      }
      const idx =
        editingPair < 0 || op === "mixNew" ? savedPairs.length : editingPair;
      if (savedPairs.some((p, k) => k !== idx && p.title === title)) {
        pairMessage = t(
          "هذا الاسم مستخدم. اختر اسمًا آخر.",
          "Name in use. Choose another.",
        );
        break;
      }
      const next = savedPairs.slice();
      next[idx] = { title, event: eventId, ids: mix.slice() };
      if (persistPairs(next)) {
        editingPair = idx;
        pairName = title;
        pairMessage = t("حُفظ التنسيق", "Pairing saved");
      }
      break;
    }
    case "mixAdd":
    case "mixKeep": {
      const pool = mixPool();
      const plan = mergeSamples(mix, kit.ids, pool);
      if (!plan.ready) return;
      if (op === "mixAdd" && plan.conflict) {
        reviewMix = true;
        focus = "#mixReview";
        break;
      }
      const ids = plan.conflict
        ? [...mix, ...(plan.remaining.includes(n) ? [n] : [])]
        : plan.combined;
      allowed = pool;
      kit = { ...kit, ids, options: pool };
      swap = edit = -1;
      go("discovery");
      return;
    }
  }
  render(focus);
  app.querySelector(focus)?.scrollIntoView({ block: "nearest" });
  if (focus === ".mixHead" || focus === "#mixReview")
    app.querySelector(".mixHead")?.scrollIntoView({ block: "start" });
}
const atlasTitle = () => t("خريطة العطور", "Scent map");
let originId = 0,
  selectedId = -1,
  contrast = false,
  atlasDraft = "",
  atlasText = "",
  atlasSkip: number[] = [],
  atlasExpanded = false,
  replaceSet = false;
const mapRows = () => alternativesTo(originId, atlasSkip, contrast, atlasText);
const shortName = (i: number) => t(scents[i].ar, scents[i].id);
function atlas() {
  const rows = mapRows();
  const active = rows.find((r) => r.id === selectedId) ?? rows[0];
  const b = active?.id,
    a = originId,
    base = scents[a],
    other = scents[b];
  const warm = [
    t("بارد", "Cool"),
    t("منعش", "Fresh"),
    t("معتدل", "Neutral"),
    t("دافئ", "Warm"),
    t("حار", "Hot"),
  ];
  const force = [
    t("رقيق", "Delicate"),
    t("خفيف", "Light"),
    t("متوازن", "Balanced"),
    t("بارز", "Rich"),
    t("قوي", "Bold"),
  ];
  const profile = (i: number) =>
    [
      tr(families[scents[i].family]),
      warm[coordinates[i][0]],
      force[coordinates[i][1]],
    ].join(" · ");
  const empty = atlasText
    ? t(
        "لا نتائج. جرّب اسمًا أو مكوّنًا آخر.",
        "No matches. Try another scent or note.",
      )
    : t(
        "لم يبق بديل. خفّف الاستبعادات.",
        "No alternatives left. Remove some exclusions.",
      );
  const changes = other
    ? base.layers
        .map((n, k) => {
          const end = other.layers[k],
            m = other.layers.indexOf(n);
          return `<div class="axisNote ${n === end ? "unison" : ""}"><span>${plant(n)}${tr(notes[n])}</span><small>${tr(labels[k])}</small><span>${plant(end)}${tr(notes[end])}</span></div>${m >= 0 && m !== k ? `<small>${tr(notes[n])} · ${t("ينتقل إلى ", "moves to ")}${tr(labels[m])}</small>` : ""}`;
        })
        .join("")
    : "";
  const [x, y] = coordinates[a],
    [u, v] = coordinates[b] ?? coordinates[a];
  const options = rows.map((r) => r.id);
  const tied =
    active && rows.find((r) => r.id !== b && r.score === active.score);
  return `<section class="atlas">
 <div class="atlasHead"><h1>${atlasTitle()}</h1><label>${t("العطر المرجعي", "Reference")} <select id="origin">${scents.map((s) => `<option value="${s.index}" ${s.index === a ? "selected" : ""}>${shortName(s.index)} · ${tr(families[s.family])}</option>`).join("")}</select></label><div class="atlasModes">${choice("geoNear", t("الأقرب", "Closest"), !contrast)}${choice("geoFar", t("الأكثر تباينًا", "Most different"), contrast)}</div></div>
 <div class="atlasTools">${tasteEntry()}${btn("geoFilter", t("استبعاد", "Exclude") + " (" + num(atlasSkip.length) + ")")} ${link("collection", t("عودة للفهرس", "Back to collection"), "under")} ${btn("geoList", t("بحث في القائمة", "Search list"), "plain")}</div>
 ${atlasSkip.length ? `<div class="atlasOmit">${t("مستبعد من البدائل", "Excluded from alternatives")} · ${listNotes(atlasSkip)}</div>` : ""}${atlasExpanded ? `<div class="choices">${notes.map((v, j) => choice("geoSkip:" + j, tr(v), atlasSkip.includes(j))).join("")}${btn("geoClear", t("مسح الاستبعادات", "Clear exclusions"))}</div>` : ""}
 <div class="atlasBody"><div class="mapField">
 <div class="compass"><b>${t("حضور قوي", "Bold presence")}</b></div>
 <div class="plane" role="group" aria-label="${t("الدفء نحو اليمين والحضور نحو الأعلى", "Warmer to the right, bolder towards the top")}" dir="ltr"><svg class="orbit" viewBox="0 0 500 500" preserveAspectRatio="none" aria-hidden="true">
 ${[55, 125, 210, 320, 420].map((r) => `<circle cx="${50 + x * 100}" cy="${450 - y * 100}" r="${r}" fill="none" stroke="#d8fff73b"/>`).join("")}
 <line x1="${50 + x * 100}" y1="${450 - y * 100}" x2="${50 + u * 100}" y2="${450 - v * 100}" stroke="#c9ffee" stroke-width="2" stroke-dasharray="6 4"/></svg>
 ${[a, ...options].map((i) => `<button style="grid-column:${coordinates[i][0] + 1};grid-row:${5 - coordinates[i][1]};--juice:${scents[i].color}" data-do="geoPick:${i}" ${i === a ? 'disabled class="anchor"' : 'aria-pressed="' + (b === i) + '"'} aria-label="${shortName(i)} · ${profile(i)}">${bottle(i)}<span dir="auto">${shortName(i)}</span></button>`).join("")}</div>
 <div class="compass" dir="ltr"><span>${warm[0]}</span><b>${t("حضور رقيق", "Soft presence")}</b><span>${warm[4]}</span></div>
 </div>
 <div id="atlasResult" tabindex="-1" aria-live="polite">${
   other
     ? `
 <div class="atlasPair">${[a, b].map((i) => `<div><small>${i === a ? t("المرجع", "Reference") : t("البديل", "Alternative")}</small><h2>${shortName(i)}</h2>${profile(i)}</div>`).join("")}</div>
 <p><span class="atlasDelta">${u === x ? t("بنفس الدفء", "Same warmth") : u > x ? t("أدفأ", "Warmer") : t("أبرد", "Cooler")} · ${v === y ? t("بنفس الحضور", "Same presence") : v > y ? t("أقوى حضورًا", "Bolder") : t("أخفّ حضورًا", "Softer")}</span>${base.family === other.family ? t("من العائلة نفسها", "Same family") : t("عائلة مختلفة", "Different family")} · ${shared([a, b]).length ? t("يجمعهما ", "Both feature ") + listNotes(shared([a, b])) : t("لا نوتات مشتركة", "No shared notes")}</p>
 ${changes}
 <div class="atlasLinks">${link(product(b), t("اكتشف ", "Explore ") + shortName(b), "primary")}${btn("geoCompare", compareTitle())}${btn("geoCenter", t("اجعله المرجع", "Use as reference"), "plain")}</div>
 ${tied ? `<small>${t("يتعادل مع ", "Tied with ") + shortName(tied.id) + t(" وفق معايير الخريطة. الترتيب حسب الفهرس.", " on this map. Listed in catalogue order.")}</small>` : ""}
 ${!other.sample ? t("العينة غير متاحة", "Sample unavailable") : ""}
 `
     : `<p>${empty}</p>${atlasText ? btn("geoResetText", t("مسح البحث", "Clear search"), "primary") : btn("geoReset", t("مسح الاستبعادات", "Clear exclusions"), "primary")}`
 }</div></div>
 <p class="atlasExplain">${t("الدفء من اليسار البارد إلى اليمين الحار، والحضور يزداد صعودًا. نرتّب حسب المحورين والعائلة والنوتات، ونقرّب العطرين أكثر إذا تطابقت المرحلة. تقدير ذوقي فقط.", "Warmth increases from left to right. Presence rises upwards. Ranking also considers family and shared notes, especially in the same stage. A subjective guide.")}</p>
 <form id="atlasSearch"><label>${t("البدائل", "Alternatives")} (${num(rows.length)}) <input type="search" id="atlasText" dir="auto" placeholder="${t("عطر أو عائلة أو نوتة", "Scent, family or note")}" value="${esc(atlasDraft)}"></label>${btn("geoSearch", t("بحث", "Search"), "primary")}${atlasText ? btn("geoResetText", t("مسح البحث", "Clear search")) : ""}</form>
 <div class="atlasList">${options.map((i) => choice("geoRow:" + i, `<i style="background:${scents[i].color}"></i><strong>${shortName(i)}</strong><span>${profile(i)}</span>`, b === i)).join("") || empty}</div>
 </section>`;
}
function geoAction(op: string, n: number) {
  const b = mapRows().find((r) => r.id === selectedId)?.id ?? mapRows()[0]?.id;
  let focus = '[data-do="' + op + (Number.isInteger(n) ? ":" + n : "") + '"]';
  switch (op) {
    case "geoStart":
      originId = n;
      atlasDraft = atlasText = "";
      atlasSkip = [
        ...new Set([...answers[4], filters[3]].filter((i) => i >= 0)),
      ];
      contrast = atlasExpanded = false;
      selectedId = -1;
      go("map");
      return;
    case "geoCompare":
      startGuide([originId, b], atlasSkip);
      return;
    case "geoList":
      focus = "#atlasText";
      break;
    case "geoFilter":
      atlasExpanded = !atlasExpanded;
      break;
    case "geoSkip":
      toggle(atlasSkip, n);
      selectedId = -1;
      break;
    case "geoClear":
      atlasSkip = [];
      selectedId = -1;
      break;
    case "geoNear":
    case "geoFar":
      contrast = op === "geoFar";
      selectedId = -1;
      break;
    case "geoCenter":
      originId = b;
      selectedId = -1;
      atlasDraft = atlasText = "";
      focus = "#origin";
      break;
    case "geoRow":
    case "geoPick":
      selectedId = n;
      focus = "#atlasResult";
      break;
    case "geoReset":
      atlasSkip = [];
      atlasExpanded = false;
    case "geoResetText":
      atlasDraft = atlasText = "";
      selectedId = -1;
      focus = "#origin";
      break;
    case "geoSearch":
      atlasText = app
        .querySelector<HTMLInputElement>("#atlasText")!
        .value.trim();
      selectedId = -1;
      focus = "#atlasResult";
      break;
  }
  render(focus);
  app.querySelector(focus)?.scrollIntoView({ block: "nearest" });
}

const tasteTitle = () => t("بصمة ذوقي", "Taste profile");
const tasteEntry = () => btn("tasteOpen", tasteTitle(), "primary");
const initialTaste = () => ({
  reserved: [-1, -1, -1],
  source: 0,
  freshOnly: false,
  skip: [] as number[],
  ids: [] as number[],
  pins: [false, false, false],
});
let taste = initialTaste(),
  pastTaste: (typeof taste)[] = [],
  tasteTime = -1,
  tasteFocus = -1,
  tasteStatus = "",
  tasteConfirm = false,
  tasteStamp = "",
  tasteFilters = false;
function initTaste() {
  compareTime = -1;
  taste = initialTaste();
  tasteStatus = "";
  try {
    Object.assign(taste, readPref(localStorage.getItem(tasteKey)));
  } catch {
    tasteStatus = "error";
  }
  taste.skip =
    path() === "map"
      ? atlasSkip.slice()
      : [...new Set([...answers[4], filters[3]].filter((i) => i >= 0))];
  tasteStamp = "";
  tasteFocus = tasteTime = -1;
  tasteConfirm = tasteFilters = false;
}
function tasteData() {
  const all = votes(books, pendingBooks.values(), sessions.values());
  const p = profile(all, taste);
  const pool = optionsFor(
    p,
    taste.skip,
    kit.ids.length ? allowed : null,
    taste.freshOnly,
  );
  const stamp = JSON.stringify([all, allowed, kit.ids]);
  if (tasteStamp !== stamp) {
    tasteStamp = stamp;
    pastTaste = [];
    taste.ids = [];
    taste.reserved = [-1, -1, -1];
    taste.pins = [false, false, false];
    tasteConfirm = false;
    tasteFocus = -1;
  }
  if (
    !taste.ids.length &&
    !taste.reserved.some((i) => i >= 0 && !pool.includes(i))
  )
    taste.ids = propose(p, pool, taste.reserved);
  return { p, pool };
}
let compareTime = -1;
let phaseUndo:
  | {
      current: typeof kit;
      order: string;
      ids: number[];
      pool: number[] | null;
      options: typeof kit.options;
      time: number;
    }
  | undefined;
function canRestoreSet() {
  return (
    phaseUndo &&
    phaseUndo.current === kit &&
    phaseUndo.order === kit.ids.join(",")
  );
}
function phaseResult() {
  return phaseSet(
    votes(books, pendingBooks.values(), sessions.values()),
    taste,
    compareTime,
    kit.ids.length ? allowed : null,
  );
}
function timeComparison(source: string[]) {
  if (compareTime < 0) return "";
  const { p, pool, issue, ids, conflict } = phaseResult();
  const title = tr(times[compareTime]);
  const count = ids.filter((id, k) => id !== taste.ids[k]).length;
  const hint =
    issue === "empty"
      ? t(
          "لا تقييمات لهذا الوقت من المصدر المختار.",
          "No ratings at this time from this source.",
        )
      : issue === "neutral"
        ? t(
            "سجّلت تقييمات، لكن لم يبرز عطر مفضّل في هذا الوقت.",
            "You rated scents, but none was a favourite at this time.",
          )
        : issue === "stock"
          ? t(
              "نحتاج ثلاث عينات مختلفة. المتاح بعد القيود والمخزون ",
              "Three distinct samples needed. Eligible after filters and stock ",
            ) + num(pool.length)
          : issue === "pin"
            ? t(
                "التثبيت يتعارض مع التقييمات أو القيود. ألغِ تثبيت ",
                "Ratings or filters conflict with a pin. Unpin ",
              ) + listNames(conflict)
            : !taste.ids.length
              ? t("لا توجد علبة معتادة للمقارنة.", "No usual set to compare.")
              : count
                ? t("تغيّر الترتيب في ", "Changed slots ") +
                  num(count) +
                  " / " +
                  num(3)
                : t("نفس العطور والترتيب", "Same scents and order");
  const rows = ids
    .map((id, k) => {
      const prev = taste.ids[k],
        changed = prev !== id;
      const ref = p.liked
        .slice()
        .sort((a, b) => distance(a, id) - distance(b, id))[0];
      const common = shared([id, ref]);
      const why = taste.pins[k]
        ? t("مثبّت. أقرب مفضّل لك ", "Pinned. Closest favourite ") +
          shortName(ref)
        : p.liked.includes(id)
          ? t("من مفضّلاتك في هذا الوقت.", "A favourite at this time.")
          : common.length
            ? t("يشترك مع ", "Shares notes with ") +
              shortName(ref) +
              " · " +
              listNotes(common)
            : scents[id].family === scents[ref].family
              ? t("من عائلة ", "Same family as ") + shortName(ref)
              : t("عائلة مختلفة عن ", "Contrasts with ") + shortName(ref);
      const v = p.byId[ref];
      return `<article style="--tone:${scents[id].color}"><div class="phaseArt">${plant(scents[id].layers[1])}${bottle(id)}</div><div><small>${num(k + 1)} · ${taste.pins[k] ? t("مثبّت", "Pinned") : changed ? t("جديد في الموضع", "New in slot") : t("بقي في مكانه", "Unchanged")}</small>
 <h3>${changed && prev !== undefined ? `<span>${shortName(prev)}</span> ${t("←", "→")} ` : ""}<bdi>${shortName(id)}</bdi></h3><p>${why}</p><small>${title} · ${shortName(ref)} ♥ ${num(v.loves)}/${num(v.total)}</small></div></article>`;
    })
    .join("");
  return `<section id="phasePlan" tabindex="-1"><div class="phaseTop"><h2>${title}</h2>${btn("tasteDismiss", t("إغلاق", "Close"))}</div>
 <div class="phaseSources">${source.map((l, k) => choice("tasteOrigin:" + k, l, taste.source === k)).join("")}</div>
 <p>${t("العلبة المعتادة", "Usual set")} · ${taste.ids.length ? taste.ids.map(shortName).join(" · ") : "—"}</p>
 <p role="status">${hint}${p.rows.length === 1 ? " · " + t("تقييم واحد فقط", "Only one rating") : ""}</p>
 ${
   issue
     ? `<p>${issue === "pin" ? btn("tasteUnpin", t("فك التثبيت المتعارض", "Release conflicting pins")) : issue === "stock" ? btn("tasteAdjust", t("مراجعة القيود", "Review filters")) : taste.source === 2 ? link("blind", blindTitle(), "under") : book ? btn("tasteLog", t("قيّم في المفكرة · ", "Rate in journal · ") + title) : link("journal", bookTitle(), "under")}</p>`
     : `<div class="phaseRows">${rows}</div><div id="phaseCommit" tabindex="-1">${tasteConfirm ? `<p>${kit.ids.length ? t("العلبة الحالية", "Current set") + " · " + listNames(kit.ids) + "<br>" : ""}${t("نقل العينات بهذا الترتيب مع الاحتفاظ بالتغليف؟", "Use this order and keep gift options?")} ${listNames(ids)}</p>${btn("tasteCancel", t("إلغاء", "Cancel"))}${btn("tastePhaseApply", t("تأكيد النقل", "Confirm transfer"), "primary")}` : btn("tastePhaseReview", t("مراجعة علبة هذا الوقت", "Review timed set"), "primary")}</div>`
 }
 </section>`;
}

function tasteView() {
  const { p, pool } = tasteData();
  const source = [
    t("الكل", "All"),
    bookTitle(),
    t("بعد الكشف", "Revealed tests"),
  ];
  const visible = p.rows.filter((r) => tasteTime < 0 || r.time === tasteTime);
  const dots = [...new Set(visible.map((r) => r.id))];
  const audit = visible.filter((r) => tasteFocus < 0 || r.id === tasteFocus);
  const range = [
    taste.freshOnly ? t("الأقرب", "Closest") : t("مألوف", "Familiar"),
    t("قريب", "Related"),
    t("استكشاف", "Explore"),
  ];
  const bar = (title: string, v: (typeof p.phase)[number]) =>
    `<div class="voteBar"><span>${title}</span><div><i style="width:${v.total ? (100 * v.loves) / v.total : 0}%"></i></div><bdi>${v.total ? num(v.loves) + " / " + num(v.total) : "—"}</bdi></div>`;
  const art = `<div class="mapField tasteField"><div class="compass"><b>${t("حضور قوي", "Bold presence")}</b></div><div class="plane" dir="ltr">
 <svg class="orbit" viewBox="0 0 500 500" preserveAspectRatio="none" aria-hidden="true">${dots.map((i) => [52, 80, 112].map((r) => `<circle cx="${coordinates[i][0] * 100 + 50}" cy="${450 - coordinates[i][1] * 100}" r="${r}" stroke="#eaffff30" fill="none"/>`).join("")).join("")}</svg>
 ${dots
   .map((i) => {
     const rows = visible.filter((r) => r.id === i),
       loves = rows.filter((r) => r.value === 2).length;
     return `<button style="grid-column:${coordinates[i][0] + 1};grid-row:${5 - coordinates[i][1]};--juice:${scents[i].color}" data-do="tasteDot:${i}" aria-pressed="${tasteFocus === i}" aria-label="${shortName(i)} · ${tr(families[scents[i].family])} · ${num(loves)}/${num(rows.length)}">${bottle(i)}<span>${shortName(i)}</span>${loves ? `<b aria-hidden="true">♥</b>` : ""}</button>`;
   })
   .join("")}
 ${!dots.length ? `<p>${t("لا تقييم في هذا الوقت", "No ratings at this time")}</p>` : ""}</div><div class="compass" dir="ltr"><span>${t("بارد", "Cool")}</span><b>${t("حضور رقيق", "Soft presence")}</b><span>${t("حار", "Hot")}</span></div></div>`;
  const body = `<div class="tasteGrid"><div>${art}<div class="timeTabs">${[source[0], ...times.map(tr)].map((l, j) => choice("tasteTime:" + (j - 1), l, tasteTime === j - 1)).join("")}</div>
 ${tasteTime >= 0 ? btn("tasteJump:" + tasteTime, t("قارن علبة هذا الوقت", "Compare a set for this time"), "primary") : ""}
 <details class="audit" ${tasteFocus >= 0 ? "open" : ""}><summary>${t("مصدر التقييمات", "Rating history")} · ${tasteFocus >= 0 ? shortName(tasteFocus) : num(audit.length)}</summary>${audit.map((r) => `<div>${shortName(r.id)} · ${source[r.source]} · ${tr(times[r.time])} · <strong>${tr(ratings[r.value])}</strong></div>`).join("")}</details></div>
 <div class="tasteStats"><h2>${t("ما أحببته", "What you loved")}</h2><p>${t("♥ عدد مرات «أحببته» من إجمالي التقييمات. اضغط زجاجة لمراجعة مصدرها.", "♥ Love ratings out of all ratings. Select a bottle to see its history.")}</p>
 ${families.map((f, j) => bar(tr(f), p.family[j])).join("")}
 <h3>${t("مراحل التجربة", "Across the day")}</h3>
 ${times.map((v, j) => bar(tr(v), p.phase[j])).join("")}
 <small>${t("الأوقات تخصّ تسجيلك. اختيار الوقت يغيّر الخريطة والسجل فقط. قارن العلب أدناه.", "Times reflect your entries. Time filters the map and its history only.")}</small></div></div>`;
  const reason = (i: number) => {
    const near = p.liked
      .slice()
      .sort((a, b) => distance(i, a) - distance(i, b))[0];
    if (p.liked.includes(i))
      return t("أحببت هذا العطر في تجربتك.", "You enjoyed this scent.");
    const same = shared([i, near]);
    return (
      (same.length
        ? t("يتشارك مع ", "Shares notes with ") +
          shortName(near) +
          " · " +
          listNotes(same)
        : scents[i].family === scents[near].family
          ? t("من عائلة ", "Same family as ") + shortName(near)
          : t("عائلة ونوتات مختلفة عن ", "Different family and notes from ") +
            shortName(near)) +
      (p.seen.has(i)
        ? t(" · سبق تقييمه", " · Rated before")
        : t(" · جديد", " · Unrated"))
    );
  };
  const blocked = taste.reserved.filter((i) => i >= 0 && !pool.includes(i));
  const proposal = blocked.length
    ? `<p>${t("يتعارض التثبيت مع القيود · ", "Pinned outside filters · ")}${listNames(blocked)}</p>${btn("tasteUnpin", t("فك التثبيت المتعارض", "Release conflicting pins"))}`
    : taste.ids.length
      ? `<div class="tasteBox">${taste.ids.map((id, k) => `<section style="--tone:${scents[id].color}"><div class="tasteGlass">${plant(scents[id].layers[1])}${bottle(id)}</div><div><small>${range[k]} · ${tr(families[scents[id].family])}</small><h3>${shortName(id)}</h3><p>${reason(id)}</p><div class="tasteActions">${choice("tastePin:" + k, taste.pins[k] ? t("مثبّت", "Pinned") : t("تثبيت", "Pin"), taste.pins[k])}${btn("tasteSwap:" + k, t("تبديل", "Swap"), "", taste.pins[k] || pool.length <= 3)}</div></div></section>`).join("")}</div>
 ${pool.length === 3 ? `<p>${t("لا توجد بدائل إضافية بهذه الشروط.", "No other samples match these filters.")}</p>` : ""}
 <div class="tasteActions" id="tasteCommit">${tasteConfirm ? `<p>${t("تحتوي علبتك على ", "Your set contains ")}${listNames(kit.ids)}. ${t("هل تستبدل العينات مع الاحتفاظ بالتغليف؟", "Replace samples and keep gift options?")}</p>${btn("tasteCancel", t("إلغاء", "Cancel"))}${btn("tasteReplace", t("تأكيد الاستبدال", "Confirm replacement"), "primary")}` : btn("tasteAdd", t("راجع العلبة", "Review set") + " · " + money(unit({ ...kit, ids: taste.ids, options: pool })) + (kit.wrap ? t(" شامل التغليف", " incl. wrap") : ""), "primary")}</div>`
      : p.liked.length
        ? `<p role="status">${t("لا تكفي العينات المتاحة. راجع الاستبعادات وخيار الجديد وقيود العلبة الحالية.", "Too few samples. Review exclusions, unrated mode and existing set filters.")} ${link("discovery", sampleTitle(), "under")}</p>`
        : `<p>${t("نحتاج عطرًا بتقييم إيجابي. اختر «أحببته» في المفكرة عندما يعجبك عطر.", "We need a positive preference. Mark a favourite in the journal when you find one.")} ${link("journal", bookTitle(), "under")}</p>`;
  return `<section class="taste"><div class="tasteHead"><h1>${tasteTitle()}</h1>${btn("costStart:1", decisionTitle(), "primary")}<div class="tasteActions">${source.map((l, k) => choice("tasteSource:" + k, l, taste.source === k)).join("")}</div></div>
 ${p.rows.length ? body : `<div class="tasteEmpty">${mark("inverse")}<h2>${t("لا تقييمات متاحة من هذا المصدر", "No ratings from this source yet")}</h2><p>${t("سجّل تفضيلًا في المفكرة أو أكمل الاختبار واكشف الأسماء.", "Rate a sample in your journal or complete a test and reveal the names.")}</p>${link("journal", bookTitle(), "under")} ${link("blind", blindTitle(), "under")}</div>`}
 <section id="tasteSet" tabindex="-1"><div class="tasteHead"><h2>${t("علبة على ذوقك", "Your discovery set")}</h2>${btn("tasteUndo", t("تراجع", "Undo"), "", !pastTaste.length)}</div>
 <div class="phasePicker" id="phasePicker" tabindex="-1"><strong>${t("قارن بالعلبة المعتادة", "Compare with your usual set")}</strong><div>${times.map((l, i) => choice("tastePhase:" + i, tr(l) + "<span>" + num(p.phase[i].total) + " " + t("تقييم", "rated") + "</span>", compareTime === i)).join("")}</div></div>
 <p>${p.liked.length === 1 ? t("بداية مبدئية من عطر واحد. ", "Early suggestion based on one scent. ") : ""}${t("نقترح عطورًا قريبة من ذوقك وأخرى مختلفة. ثبّت ما يناسبك قبل التبديل.", "Try familiar notes and a contrast. Pin a pick to keep it while swapping.")}</p>
 <div class="tasteActions">${choice("tasteFresh", t("غير المجرّب فقط", "Unrated only"), taste.freshOnly)}${btn("tasteFilters", t("استبعاد", "Exclude") + " (" + num(taste.skip.length) + ")")} ${listNotes(taste.skip)}</div>
 ${tasteFilters ? `<div class="choices">${notes.map((v, j) => choice("tasteSkip:" + j, tr(v), taste.skip.includes(j))).join("")}</div>` : ""}
 ${timeComparison(source)}${compareTime < 0 ? proposal : ""}</section>
 <section class="tastePrefs"><p>${t("يُحفظ اختيار المصدر وخيار غير المجرّب فقط. احفظ التقييمات من المفكرة أو الاختبار لاستعادتها بعد التحديث.", "Save the source and unrated setting only. Save ratings in the journal or test to restore them after reload.")}</p>
 ${btn("tasteSave", t("حفظ الإعدادات محليًا", "Save settings locally"))}${btn("tasteForget", t("إزالة الإعدادات المحفوظة", "Forget saved settings"), "plain")}
 <p role="status">${tasteStatus === "error" ? t("تعذّر الوصول للتخزين.", "Storage unavailable.") : tasteStatus === "saved" ? t("حُفظت الإعدادات", "Settings saved") : tasteStatus === "removed" ? t("أزيلت الإعدادات", "Settings removed") : ""}</p></section></section>`;
}
function tasteAction(op: string, n: number, action: string) {
  if (op === "tasteRestore") {
    if (phaseUndo && canRestoreSet()) {
      kit = { ...kit, ids: phaseUndo.ids, options: phaseUndo.options };
      allowed = phaseUndo.pool;
      phaseUndo = undefined;
      swap = -1;
      render("main");
    }
    return;
  }
  if (op === "tasteOrigin") op = "tasteSource";
  if (op === "tasteSource" && taste.source === n) return;
  if (op === "tasteOpen") {
    initTaste();
    go("taste");
    return;
  }
  const { p, pool } = tasteData();
  let focus = '[data-do="' + action + '"]';
  tasteStatus = "";
  const confirmed = tasteConfirm;
  tasteConfirm = false;
  if (
    [
      "tasteSource",
      "tasteSkip",
      "tasteFresh",
      "tastePin",
      "tasteSwap",
      "tasteUnpin",
    ].includes(op)
  ) {
    pastTaste.push(structuredClone(taste));
    if (pastTaste.length > 24) pastTaste.shift();
  }
  switch (op) {
    case "tasteLog":
      period = compareTime;
      go("journal");
      app
        .querySelector<HTMLElement>('[data-do="time:' + period + '"]')
        ?.focus();
      return;
    case "tasteJump":
    case "tastePhase":
      compareTime = n;
      focus = "#phasePicker";
      break;
    case "tasteDismiss":
      compareTime = -1;
      focus = "#phasePicker";
      break;
    case "tasteAdjust":
      tasteFilters = true;
      focus = '[data-do="tasteFresh"]';
      break;
    case "tasteUnpin": {
      const conflict =
        compareTime < 0
          ? taste.reserved.filter((i) => i >= 0 && !pool.includes(i))
          : phaseResult().conflict;
      taste.reserved = taste.reserved.map((id) =>
        conflict.includes(id) ? -1 : id,
      );
      taste.pins = taste.reserved.map((id) => id >= 0);
      taste.ids = [];
      focus = compareTime < 0 ? "#tasteSet" : "#phasePlan";
      break;
    }
    case "tastePhaseReview":
      tasteConfirm = true;
      focus = "#phaseCommit";
      break;
    case "tastePhaseApply": {
      if (!confirmed || compareTime < 0) return;
      const { ids, pool: choices } = phaseResult();
      if (ids.length !== 3) return;
      const previous = {
        ids: kit.ids.slice(),
        pool: allowed,
        options: kit.options,
        time: compareTime,
      };
      allowed = choices;
      kit = { ...kit, ids: ids.slice(), options: allowed };
      phaseUndo = { ...previous, current: kit, order: ids.join(",") };
      edit = swap = -1;
      go("discovery");
      return;
    }
    case "tasteUndo":
      taste = pastTaste.pop() ?? taste;
      tasteTime = tasteFocus = -1;
      focus = "#tasteSet";
      break;
    case "tasteFilters":
      tasteFilters = !tasteFilters;
      break;
    case "tasteTime":
      tasteTime = n;
      tasteFocus = -1;
      break;
    case "tasteDot":
      tasteFocus = tasteFocus === n ? -1 : n;
      focus = ".audit summary";
      break;
    case "tastePin":
      taste.pins[n] = !taste.pins[n];
      taste.reserved[n] = taste.pins[n] ? taste.ids[n] : -1;
      break;
    case "tasteSwap":
      taste.ids = rotate(p, pool, taste.ids, taste.pins, n);
      break;
    case "tasteSource":
    case "tasteFresh":
    case "tasteSkip": {
      if (op === "tasteSource") {
        taste.source = n;
        tasteFocus = tasteTime = -1;
      }
      if (op === "tasteFresh") taste.freshOnly = !taste.freshOnly;
      if (op === "tasteSkip") toggle(taste.skip, n);
      const data = tasteData();
      taste.ids = taste.reserved.some((i) => i >= 0 && !data.pool.includes(i))
        ? []
        : propose(data.p, data.pool, taste.reserved);
      taste.pins = taste.reserved.map((i) => i >= 0);
      break;
    }
    case "tasteSave":
    case "tasteForget":
      try {
        if (op === "tasteSave") {
          readPref(localStorage.getItem(tasteKey));
          localStorage.setItem(
            tasteKey,
            JSON.stringify({
              source: taste.source,
              freshOnly: taste.freshOnly,
            }),
          );
          tasteStatus = "saved";
        } else {
          localStorage.removeItem(tasteKey);
          tasteStatus = "removed";
        }
      } catch {
        tasteStatus = "error";
      }
      break;
    case "tasteCancel":
      focus =
        compareTime >= 0
          ? '[data-do="tastePhaseReview"]'
          : '[data-do="tasteAdd"]';
      break;
    case "tasteReplace":
    case "tasteAdd":
      if (taste.ids.length !== 3 || !taste.ids.every((i) => pool.includes(i)))
        break;
      if (
        kit.ids.some((i) => !taste.ids.includes(i)) &&
        !(confirmed && op === "tasteReplace")
      ) {
        tasteConfirm = true;
        focus = '[data-do="tasteCancel"]';
        break;
      }
      allowed = eligibleSamples(taste.skip).filter(
        (i) => !kit.ids.length || !allowed || allowed.includes(i),
      );
      kit = { ...kit, ids: taste.ids.slice(), options: allowed };
      edit = swap = -1;
      go("discovery");
      return;
  }
  if (
    compareTime >= 0 &&
    ["tasteSource", "tasteFresh", "tasteSkip", "tasteUndo"].includes(op) &&
    !tasteFilters
  )
    focus = "#phasePicker";
  render(focus);
  app
    .querySelector(focus)
    ?.scrollIntoView({ block: focus === "#phasePicker" ? "start" : "nearest" });
}
const decisionTitle = () => t("زجاجة ضمن الميزانية", "Bottle budget");
let previousCost: { ids: number[]; sizes: number[]; side: number } | undefined;
let costIds = [0, 1],
  costSizes = [0, 0],
  costSkip: number[] = [],
  costSide = 0,
  capText = "",
  custom = fresh(0),
  costReview = false,
  started = false,
  preferred: number[] = [];
const limitState = () => ceiling(capText);
const priced = (k: number) => quote(costIds[k], costSizes[k], custom)!;
const amount = (v: number) =>
  "<bdi>" +
  (v / 100).toLocaleString(t("ar-SA-u-nu-arab", "en"), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }) +
  t(" ر.س/مل", " SAR/ml") +
  "</bdi>";
const costPool = () =>
  scents.filter((s) => !s.layers.some((i) => costSkip.includes(i)));
function startBudget(kind: number) {
  previousCost = undefined;
  costSkip = [
    ...new Set(
      [...answers[4], filters[3], ...(kind === 1 ? taste.skip : [])].filter(
        (n) => n >= 0,
      ),
    ),
  ];
  const available = costPool().map((s) => s.index);
  preferred = [
    ...new Set([...(kind === 1 ? tasteData().p.liked : []), ...fav]),
  ].filter((i) => available.includes(i));
  costIds = [...new Set([...preferred, ...available])].slice(0, 2);
  costSizes = [0, 0];
  custom = fresh(0);
  capText = "";
  costReview = false;
  started = true;
  costSide = 0;
  go("budget");
}
function otherCost() {
  return previousCost &&
    costIds[costSide] === previousCost.ids[previousCost.side] &&
    costSizes[costSide] !== previousCost.sizes[previousCost.side]
    ? quote(
        previousCost.ids[previousCost.side],
        previousCost.sizes[previousCost.side],
        custom,
      )!
    : priced(1 - costSide);
}
function costDifference() {
  const a = priced(costSide),
    b = otherCost();
  const diff = Math.abs(a.total - b.total);
  return compareCost(a, b) === 0
    ? t("السعران متساويان", "Same total")
    : name(a.id) +
        " " +
        (a.total < b.total
          ? t("أقل بـ ", "costs less by ")
          : t("أعلى بـ ", "costs more by ")) +
        money(diff);
}
function costSummary() {
  const a = priced(costSide),
    limit = limitState(),
    over = a.total > limit,
    bad = Number.isNaN(limit);
  const alt = over ? alternative(a, limit, costSkip) : undefined;
  return `<div class="costTotal"><div>${name(a.id)} · ${ml(a.ml)}</div><strong>${money(a.total)}</strong></div>
 <p>${costDifference()} · ${t("مقابل", "vs")} ${name(otherCost().id)} ${ml(otherCost().ml)}</p>
 <div class="limitHint ${bad || over ? "limitOver" : ""}" role="status">${bad ? t("أدخل مبلغًا غير سالب بمنزلتين عشريتين كحد أقصى.", "Enter a nonnegative amount with up to two decimal places.") : limit === Infinity ? t("لا سقف محدد", "No limit set") : over ? t("فوق السقف بـ ", "Over by ") + money(a.total - limit) : t("المتبقي ", "Remaining ") + money(limit - a.total)}</div>
 ${over ? (alt ? `<div class="budgetAlt">${t("أقرب بديل متاح بنفس الإضافات", "Closest available with the same extras")}<div>${name(alt.id)} · ${ml(alt.ml)} · ${money(alt.total)}</div>${btn("costAlt", t("معاينة البديل", "Try alternative"))}</div>` : `<p>${t("لا بديل بهذا السعر. خفّف الإضافات أو عدّل السقف.", "Nothing fits. Remove extras or adjust the limit.")}</p>`) : ""}
 ${previousCost ? btn("costUndo", t("استعادة المرشّحين", "Restore shortlist"), "plain") : ""}${btn("costReview", t("مراجعة الفرق", "Review difference"), "primary", bad || over)}`;
}
function costCard(k: number) {
  const id = costIds[k],
    s = scents[id];
  return `<section class="costCard ${k === costSide ? "activeCost" : ""}" style="--tone:${s.color}"><div class="costArt">${plant(s.layers[1])}${bottle(id, costSizes[k])}</div>
 <label><span class="sr">${t("المرشح", "Candidate")} ${num(k + 1)}</span><select data-cost="${k}">${costPool()
   .map(
     (v) =>
       `<option value="${v.index}" ${v.index === id ? "selected" : ""} ${v.index === costIds[1 - k] ? "disabled" : ""}>${shortName(v.index)}${preferred.includes(v.index) ? " ★" : ""}</option>`,
   )
   .join("")}</select></label>
 ${s.sizes
   .map((sku, j) => {
     const q = quote(id, j, custom);
     return `<button data-do="costSize:${k}:${j}" aria-pressed="${j === costSizes[k]}" ${!q ? "disabled" : ""}><b>${ml(sku.ml)}</b>${q ? `<span>${money(q.base)}</span><small>${amount(q.base / q.ml)}</small>` : t("نفد", "Sold out")}</button>`;
   })
   .join("")}
 <div id="sum${k}">${cardTotal(k)}</div>
 ${choice("costChoose:" + k, costSide === k ? t("اختيارك ✓", "Selected ✓") : t("اختر", "Select"), k === costSide)}</section>`;
}
function cardTotal(k: number) {
  const q = priced(k);
  return `<small>${t("مع الإضافات", "With extras")}</small><strong>${money(q.total)}</strong>${amount(q.per)}`;
}
function decision() {
  if (!started || costIds.length !== 2)
    return `<h1>${decisionTitle()}</h1><p>${!started ? t("ابدأ من المفضلة أو اختر من الفهرس. تُمسح المسودة عند التحديث.", "Start from saved scents or the catalogue. Refresh clears this draft.") : t("نحتاج عطرين بعد الاستبعادات.", "Two eligible scents are required.")}</p>${!started ? btn("costStart:0", t("مقارنة الزجاجات", "Compare bottles"), "primary") : ""} ${shop()} ${link("finder", t("عدّل الاستبعادات", "Edit exclusions"), "under")}`;
  const a = priced(costSide),
    b = otherCost();
  if (costReview)
    return `<div class="budget"><h1>${t("راجع اختيارك", "Review your choice")}</h1><div class="costReview"><div class="costArt" style="--tone:${scents[a.id].color}"><div class="flacon">${bottle(a.id, a.size, esc(a.item.text), true)}</div></div>
 <div><h2>${name(a.id)} · ${ml(a.ml)}</h2><p>${name(b.id)} · ${ml(b.ml)} · ${money(b.total)}</p>
 <p>${costDifference()}</p>${costLines(a)}
 ${a.item.text ? `<p>${t("النقش", "Engraving")} <bdi>${esc(a.item.text)}</bdi></p>` : ""}
 ${custom.wrap ? `<p>${tr(ribbons[custom.ribbon])} · ${tr(cards[custom.card])}</p>` : ""}${custom.card ? stationery(custom) : ""}
 <div class="costTotal">${money(a.total)} · ${amount(a.per)}</div><p>${Number.isFinite(limitState()) ? t("المتبقي ", "Remaining ") + money(limitState() - a.total) : ""}</p>
 <div class="choices">${btn("costConfirm", t("أضف للسلة", "Add to bag"), "primary")}${btn("costCancel", t("تعديل أو إلغاء", "Edit or cancel"))}</div></div></div></div>`;
  return `<section class="budget"><h1>${decisionTitle()}</h1><p>${t("النجمة لمرشّحيك. اختر السعة وقارن الزجاجتين بالإضافات نفسها.", "Stars mark your shortlist. Choose sizes and compare with identical extras.")}</p>
 <div class="costLayout"><div class="costCards">${[0, 1].map(costCard).join("")}</div>
 <div class="costControls"><label>${t("سقف اختياري بالريال", "Optional limit in SAR")}<input inputmode="decimal" autocomplete="off" id="ceiling" dir="ltr" placeholder="—" value="${esc(capText)}"></label>
 <label>${t("نقش حتى ١٤ حرفًا", "Engraving · up to 14 characters")} +${money(3000)}<input autocomplete="off" dir="auto" id="costText" value="${esc(custom.text)}"></label>
 ${choice("costWrap", t("تغليف هدية", "Gift wrap") + " +" + money(2000), custom.wrap)}
 ${custom.wrap ? `<div class="choices">${ribbons.map((r, j) => choice("costRibbon:" + j, tr(r), custom.ribbon === j)).join("")}</div><p>${t("بطاقة", "Card")} +${money(1000)}</p><div class="choices">${cards.map((c, j) => choice("costCard:" + j, tr(c), custom.card === j)).join("")}</div>${custom.card ? `<label>${t("الرسالة حتى ٨٠ حرفًا", "Note · up to 80 characters")}<input id="costMessage" dir="auto" autocomplete="off" value="${esc(custom.message)}"></label>` : ""}` : ""}
 <div id="costDecision">${costSummary()}</div></div></div></section>`;
}
function costLines(q: Quote) {
  return [
    [t("الزجاجة", "Bottle"), q.base],
    [t("النقش", "Engraving"), q.item.text ? 3000 : 0],
    [t("التغليف", "Wrap"), q.item.wrap ? 2000 : 0],
    [t("البطاقة", "Card"), q.item.card ? 1000 : 0],
  ]
    .map(
      ([l, v]) =>
        `<div class="costLine">${l} <span>${money(Number(v))}</span></div>`,
    )
    .join("");
}
function costAction(op: string, n: number, action: string) {
  if (op === "costStart") {
    startBudget(n);
    return;
  }
  let focus = '[data-do="' + action + '"]';
  switch (op) {
    case "costChoose":
      previousCost = undefined;
      costSide = n;
      break;
    case "costSize":
      previousCost = undefined;
      costSide = n;
      costSizes[n] = Number(action.split(":")[2]);
      break;
    case "costWrap":
      custom.wrap = !custom.wrap;
      if (!custom.wrap) {
        custom.card = custom.ribbon = 0;
        custom.message = "";
      }
      break;
    case "costRibbon":
      custom.ribbon = n;
      break;
    case "costCard":
      custom.card = n;
      if (!n) custom.message = "";
      break;
    case "costUndo":
      if (previousCost) {
        costIds = previousCost.ids;
        costSizes = previousCost.sizes;
        costSide = previousCost.side;
        previousCost = undefined;
        focus = '[data-do="costAlt"]';
      }
      break;
    case "costAlt": {
      const alt = alternative(priced(costSide), limitState(), costSkip);
      if (!alt) return;
      previousCost = {
        ids: costIds.slice(),
        sizes: costSizes.slice(),
        side: costSide,
      };
      if (costIds[1 - costSide] === alt.id) costSide = 1 - costSide;
      else if (costIds[costSide] !== alt.id) {
        costSide = 1 - costSide;
        costIds[costSide] = alt.id;
      }
      costSizes[costSide] = alt.size;
      focus = '[data-do="costChoose:' + costSide + '"]';
      break;
    }
    case "costReview":
      if (!(priced(costSide).total <= limitState())) return;
      costReview = true;
      focus = "main";
      break;
    case "costCancel":
      costReview = false;
      focus = '[data-do="costReview"]';
      break;
    case "costConfirm": {
      if (!costReview || !(priced(costSide).total <= limitState())) return;
      add(bag, priced(costSide).item, 1);
      started = costReview = false;
      custom = fresh(0);
      capText = "";
      edit = -1;
      go("bag");
      return;
    }
  }
  render(focus);
  app
    .querySelector(focus)
    ?.scrollIntoView({ block: focus === "main" ? "start" : "nearest" });
}

function render(focus = "") {
  live.textContent = "";
  const p = path(),
    i = current();
  // Keep private journals off the initial home, catalog and weekly planner paths.
  if (p === "rotation") {
    if (!shelvesLoaded) loadShelves();
  } else if (p && p !== "collection" && p !== "scent-finder") loadLibrary();
  const doc = document.documentElement;
  doc.lang = t("ar", "en");
  doc.dir = t("rtl", "ltr");
  if (i >= 0 && draft.ids[0] !== i) draft = fresh(i);
  const ready = !p && !bag.length && app.dataset.opening === doc.lang;
  delete app.dataset.opening;
  const page = ready ? "" : p === "scent-finder" ? finderPage?.view() ?? deferred(openFinder)
    : p === "rotation" ? rotation?.view() ?? deferred(openRotation)
    : ["wear","wear/history","rematch"].includes(p) ? studio?.view() ?? deferred(openStudio) : !p
    ? home()
    : i >= 0
      ? fragrance(i)
      : p === "budget"
        ? decision()
        : p === "taste"
          ? tasteView()
          : p === "map"
            ? atlas()
            : p === "pairing"
              ? pairing()
              : p === "organize"
                ? organize()
                : p === "pack"
                  ? packView()
                  : p === "wardrobe"
                    ? wardrobe()
                    : p === "compare"
                      ? guide()
                      : p === "blind"
                        ? blind()
                        : p === "journal"
                          ? journal()
                          : p === "collection"
                            ? collection()
                            : p === "finder"
                              ? finder()
                              : p === "discovery"
                                ? discovery()
                                : p === "gift"
                                  ? gift()
                                  : ["bag", "review", "receipt"].includes(p)
                                    ? order(p)
                                    : "<h1>404</h1>" + shop();
  cardObserver?.disconnect();
  const alarms = ` <div id="alarm">${alarmBanner()}</div><a href="/wear/history" id="wearAlarm" aria-live="polite">${wear.reminder()}</a>`;
  const footer = `<footer>${link("blind", blindTitle(), "under")}${t("جميع الأسماء والعينات والأسعار والطلبات تجريبية.", "All names, samples, prices and orders are fictional.")} ${storage ? "" : t("الحفظ المحلي غير متاح.", "Storage unavailable.")} ${receipt.length ? link("receipt", t("آخر إيصال", "Last receipt"), "under") : ""}${btn("wipe", t("إعادة ضبط التجربة", "Reset demo"), "plain")}</footer>`;
  if (ready) {
    // Retain the actual first bottle, focus and running entrance animation.
    const main = app.querySelector("main")!;
    main.insertAdjacentHTML("beforebegin", alarms);
    main.insertAdjacentHTML("beforeend", band());
    app.insertAdjacentHTML("beforeend", footer);
  } else {
    app.innerHTML = navigationBar(t,num(bag.reduce((v,l)=>v+l.qty,0))) + alarms +
      `<main tabindex="-1" class="${p ? "inner" : ""}">${p ? back() : ""}${page}</main>` + footer;
  }
  document.title = (app.querySelector("h1")?.textContent || "") + " | AURA";
  if (p === "collection" || p === "rotation" || p === "scent-finder") {
    if (!cardObserver) drawAllCards();
    else app.querySelectorAll("[data-art]").forEach((photo) => cardObserver.observe(photo));
  }
  const expand = app.querySelector('[data-do="expand"]');
  expand?.setAttribute("aria-controls", "catalogFilters");
  expand?.setAttribute("aria-expanded", String(expanded));
  if (focus)
    app.querySelector<HTMLElement>(focus)?.focus({ preventScroll: true });
}
function route() {
  navigation++;
  rotation?.leave();
  if(path() === "scent-finder") finderPage?.enter();
  volumeTool = undefined;
  if (path() !== "organize") clearTransfer();
  if (path() !== "taste") {
    tasteConfirm = false;
    compareTime = -1;
  }
  if (path() !== "discovery") phaseUndo = undefined;
  if (path() !== "blind") {
    choosing = false;
    trialNotice = "";
  }
  if (current() < 0 && path() !== "discovery") edit = -1;
  render("main");
  window.scrollTo(0, 0);
}
function go(p: string, wearId?: string) {
  history.pushState(wearId ? { aura: true, wear: wearId } : { aura: true }, "", "/" + p);
  if (wearId) studio?.resume();
  route();
}
// Favourites and blind tests are shared by every open tab of this browser.
function refreshShared() {
  const before = fav.join();
  try {
    const x = JSON.parse(localStorage.getItem("aura-v1") || "null");
    if (!x || (x.version === 1 && valid(x.fav, scents.length))) fav = x ? x.fav : [];
  } catch {
    /* Keep the open list. */
  }
  const moved = libraryLoaded && trialMoved();
  if (!moved && fav.join() === before) return;
  if (path() !== "blind" && (path() !== "wardrobe" || editShelf)) return;
  const active = document.activeElement?.getAttribute("data-do");
  render(active ? `[data-do="${active}"]` : "");
  if (moved) announce(trialNotice);
}
window.addEventListener("storage", (e) => {
  if (e.key === null || e.key === trialKey || e.key === "aura-v1") refreshShared();
});
window.addEventListener("pageshow", (e) => {
  if (e.persisted) refreshShared();
});
window.onpopstate = () => {
  studio?.resume();
  edit = -1;
  route();
  const index = history.state?.scentLink;
  if (Number.isInteger(index)) {
    history.replaceState({ ...history.state, scentLink: null }, "");
    returnFocus(app.querySelectorAll<HTMLAnchorElement>(cardLinks)[index]);
  }
};
function toggle(list: number[], n: number) {
  if (list.includes(n)) list.splice(list.indexOf(n), 1);
  else list.push(n);
}
app.onsubmit = (e) => {
  e.preventDefault();
  if (path() === "map") {
    geoAction("geoSearch", NaN);
    return;
  }
  query = app.querySelector<HTMLInputElement>("#query")!.value.trim();
  render("#query");
  announce(app.querySelector(".catalogSummary")!.textContent!);
  app.querySelector("#catalog")!.scrollIntoView();
};
app.addEventListener(
  "toggle",
  (e) => {
    if (!(e.target instanceof HTMLDetailsElement)) return;
    if (e.target.closest(".mixIdeas")) mixOpen = e.target.open;
    if (e.target.matches(".resultMore")) resultOpen = e.target.open;
  },
  true,
);
app.onchange = (e) => {
  const el = e.target as HTMLSelectElement;
  if (el.dataset.sf) {
    finderPage?.action(el.dataset.sf, Number(el.value));
    return;
  }
  if (el.dataset.cost !== undefined) {
    previousCost = undefined;
    costSide = Number(el.dataset.cost);
    costIds[costSide] = Number(el.value);
    costSizes[costSide] = 0;
    render('[data-cost="' + costSide + '"]');
    return;
  }
  if (el.id === "origin") {
    originId = Number(el.value);
    selectedId = -1;
    render("#origin");
    return;
  }
  if (el.id === "mixEvent") {
    eventId = Number(el.value);
    pairMessage = "";
    deleteMix = false;
    render("#mixEvent");
    return;
  }
  if (el.dataset.mix !== undefined) {
    const ids = (previewMix ?? mix).slice();
    ids[Number(el.dataset.mix)] = Number(el.value);
    previewMix = ids.every((id, k) => id === mix[k]) ? null : ids;
    reviewMix = deleteMix = false;
    pairMessage = "";
    render('[data-mix="' + el.dataset.mix + '"]');
    return;
  }
  if (el.dataset.duo !== undefined) {
    replaceSet = false;
    duo[Number(el.dataset.duo)] = Number(el.value);
    extraSample = -1;
    render('[data-duo="' + el.dataset.duo + '"]');
    return;
  }
  if (el.id === "third") {
    replaceSet = false;
    extraSample = Number(el.value);
    render("#third");
    return;
  }
  if (el.tagName === "SELECT") {
    filters[Number(el.dataset.index)] = Number(el.value);
    render('[data-index="' + el.dataset.index + '"]');
    announce(app.querySelector(".catalogSummary")!.textContent!);
  }
};
app.addEventListener("compositionend", (e) =>
  e.target?.dispatchEvent(new Event("input", { bubbles: true })),
);
app.oninput = (e) => {
  const el = e.target as HTMLInputElement;
  if (el.id === "volInput") {
    volumeTool?.input(el.value);
    return;
  }
  if (
    ["costText", "costMessage", "ceiling"].includes(el.id) &&
    !(e as InputEvent).isComposing
  ) {
    if (el.id === "ceiling") capText = el.value;
    else if (el.id === "costText")
      custom.text = el.value = letters(el.value).slice(0, 14).join("");
    else custom.message = el.value = letters(el.value).slice(0, 80).join("");
    for (const k of [0, 1])
      app.querySelector("#sum" + k)!.innerHTML = cardTotal(k);
    app.querySelector("#costDecision")!.innerHTML = costSummary();
    return;
  }
  if (el.id === "atlasText") {
    atlasDraft = el.value;
    return;
  }
  if (el.id === "pairName") {
    pairName = el.value;
    pairMessage = "";
    return;
  }
  if (el.id === "query") {
    query = el.value;
    return;
  }
  if (el.id === "message" && !(e as InputEvent).isComposing) {
    const i = active();
    i.message = el.value = letters(el.value).slice(0, 80).join("");
    app.querySelector(".hand")!.textContent =
      i.message || t("إلى من تحب", "For someone special");
    app.querySelector("#count")!.textContent =
      num(letters(i.message).length) + " / " + num(80);
    return;
  }
  if (el.id !== "gift" || (e as InputEvent).isComposing) return;
  const chars = letters(el.value).slice(0, 14);
  draft.text = el.value = chars.join("");
  app.querySelector(".engrave")!.textContent = draft.text;
  app.querySelector("#length")!.textContent =
    num(chars.length) + " / " + num(14);
  app.querySelector("#cost")!.innerHTML = breakdown(draft);
  app.querySelector("#price")!.innerHTML = money(unit(draft));
};
const trialOps = new Set(
  ("phase code score feel nextVial advance revise winner blindSize toBottle " +
    "askErase eraseTrial askRestart restartTrial keepWinner dropWinner").split(" "),
);
const cardLinks = ".catalogCard a, .matchCard a, .gArt a, #scentResults article a, .sfLink";
app.onclick = (e) => {
  const el = (e.target as Element).closest<HTMLElement>("a,button");
  if (!el || e.ctrlKey || e.metaKey || e.shiftKey) return;
  if (el.getAttribute("type") === "submit") return;
  if (el.tagName === "A") {
    e.preventDefault();
    const dest = el.getAttribute("href")!.slice(1);
    edit = -1;
    if (el.matches(cardLinks)) {
      const scentLink = [...app.querySelectorAll(cardLinks)].indexOf(el);
      history.replaceState({ ...history.state, scentLink }, "");
    }
    if (dest.startsWith("fragrance/")) {
      draft = fresh(scents.findIndex((_, i) => product(i) === dest));
      layer = 0;
    }
    go(dest);
    return;
  }
  const action = el.dataset.do!;
  const [op, v] = action.split(":"),
    n = Number(v);
  if (op === "reloadPage") {
    location.reload();
    return;
  }
  if (op.startsWith("sf")) {
    finderPage?.action(op,n);
    return;
  }
  if (op.startsWith("week")) {
    rotation?.action(op, n);
    return;
  }
  if (op === "wearStart") {
    const ids = v === "blind" ? trial?.ids ?? [] : kit.ids;
    // Change the URL, hide the discovery set and bind its random round ID
    // in the click task, before loading any of the wear interface.
    if (ids.length === 3) go("wear", wear.start(ids));
    return;
  }
  if (op.startsWith("wear")) {
    studio?.action(op, n);
    return;
  }
  if (/^vol[A-Z]/.test(op)) {
    if (edit < 0 && current() >= 0) {
      if (op === "volStart") void openVolume(el);
      else volumeTool?.action(action, op, n);
    }
    return;
  }
  if (op.startsWith("cross")) {
    crossAction(op, n, action);
    return;
  }
  if (op.startsWith("guest")) {
    guestAction(op);
    return;
  }
  if (op.startsWith("receive")) {
    receiptAction(op, n, action);
    return;
  }
  if (op.startsWith("cost")) {
    costAction(op, n, action);
    return;
  }
  if (op.startsWith("taste")) {
    tasteAction(op, n, action);
    return;
  }
  if (op.startsWith("geo")) {
    geoAction(op, n);
    return;
  }
  if (op.startsWith("mix")) {
    mixAction(op, n, action);
    return;
  }
  if (op.startsWith("pack")) {
    packAction(op, n, action);
    return;
  }
  if (op.startsWith("shelf")) {
    shelfAction(op, n);
    render('[data-do="' + action + '"]');
    if (op === "shelfAdd" || op === "shelfSuggest") {
      const last = app.querySelector<HTMLElement>(
        ".plank:last-child .displayBottle:last-child a",
      );
      last?.focus({ preventScroll: true });
      last?.scrollIntoView({ block: "center" });
    }
    if (op === "shelfRemove")
      app.querySelector<HTMLElement>('[data-do="shelfUndo"]')?.focus();
    if (
      [
        "shelfApply",
        "shelfEdit",
        "shelfNew",
        "shelfCancel",
        "shelfDelete",
      ].includes(op)
    ) {
      app.querySelector<HTMLElement>("main")?.focus();
      scrollTo(0, 0);
    }
    return;
  }
  if (trialOps.has(op) && trialMoved()) {
    render("main");
    announce(trialNotice);
    return;
  }
  switch (op) {
    case "blindKit":
      begin(kit.ids);
      return;
    case "blindReceipt":
      begin(receipt[n].ids);
      return;
    case "blindBook":
      begin(book!.ids);
      return;
    case "session":
      begin(Array.from(sessions.values())[n].ids);
      return;
    case "remind":
      schedule(n);
      break;
    case "stopAlarm":
      schedule(0);
      break;
    case "returnTrial": {
      const x = sessions.get(alarm!.key);
      schedule(0);
      if (!x) break;
      begin(x.ids);
      return;
    }
    case "retryTrial":
      restoreTrials();
      for (const x of [...sessions.values()])
        if (changed.has(bookKey(x.ids))) keepTrial(x);
      if (trial) keepTrial(trial);
      break;
    case "chooseTrial":
      choosing = true;
      trialNotice = "";
      route();
      return;
    case "keepTesting":
      choosing = false;
      route();
      return;
    case "eraseTrial": {
      const x = trial!,
        key = bookKey(x.ids);
      try {
        saveTrial(localStorage, x, true);
        changed.delete(key);
        if (alarm?.key === key) schedule(0);
        reflecting = undefined;
        sessions.delete(key);
        trial = sessions.values().next().value;
        blindSize = 0;
        resultOpen = trialError = false;
        trialNotice = t("حُذف الاختبار.", "Test deleted.");
      } catch {
        trialError = true;
      }
      confirmErase = false;
      save();
      route();
      return;
    }
    case "restartTrial": {
      const x = trial!;
      if (x.stage !== 2) break;
      confirmRestart = false;
      reflecting = undefined;
      resultOpen = false;
      blindSize = 0;
      trial = newTrial(x.ids.toSorted((a, b) => a - b));
      keepTrial(trial);
      route();
      return;
    }
    case "askErase":
      confirmErase = true;
      break;
    case "askRestart":
      confirmRestart = true;
      break;
    case "cancelErase":
      confirmErase = confirmRestart = false;
      break;
    case "keepWinner":
    case "dropWinner": {
      const id = trial!.ids[trial!.pick];
      if (trial!.stage !== 2 || id === undefined) break;
      if (fav.includes(id) !== (op === "keepWinner")) toggle(fav, id);
      save();
      render(op === "keepWinner" ? ".kept" : '[data-do="keepWinner"]');
      announce(
        shortName(id) + " · " +
          (op === "keepWinner"
            ? storage
              ? t("محفوظ في خزانتك", "Saved in your wardrobe")
              : t("تعذّر الحفظ على هذا الجهاز", "This device blocked saving")
            : t("أُزيل من المفضلة", "Removed from saved scents")),
      );
      return;
    }
    case "blindSize":
      blindSize = n;
      break;
    case "toBottle": {
      const id = trial!.ids[trial!.pick];
      draft = { ...fresh(id), size: blindSize };
      layer = 0;
      go(product(id));
      return;
    }
    case "phase":
    case "code":
    case "score":
    case "feel":
    case "nextVial":
    case "advance":
    case "revise":
    case "winner": {
      const x = trial!;
      // The names are out or the ratings are closed: ignore late rating clicks.
      if (x.stage !== (op === "revise" ? 1 : op === "winner" ? 2 : op === "advance" ? x.stage : 0)) return;
      if (op === "phase") x.time = n;
      if (op === "code") x.cursor = n;
      if (op === "feel" || op === "score") {
        const row = x.entries[x.cursor][x.time],
          j = op === "feel" ? 0 : 1;
        row[j] = row[j] === n ? -1 : n;
      }
      if (op === "nextVial")
        x.cursor = x.entries.findIndex((row) => !filled(row[x.time]));
      if (
        op === "advance" &&
        advance(x) &&
        x.stage === 2 &&
        alarm?.key === bookKey(x.ids)
      )
        schedule(0);
      if (op === "revise") x.stage = 0;
      if (op === "winner") {
        x.pick = n;
        blindSize = 0;
      }
      keepTrial(x);
      confirmErase = confirmRestart = false;
      trialNotice = "";
      if (op === "nextVial") {
        save();
        render();
        returnFocus(app.querySelector(".blindRate h2"));
        return;
      }
      if (["advance", "revise"].includes(op)) {
        route();
        return;
      }
      break;
    }
    case "duoFamily":
      startGuide(
        scents.filter((s) => s.family === showcase).map((s) => s.index),
      );
      return;
    case "duoRank":
      startGuide(
        rank(answers)
          .slice(0, 2)
          .map((r) => r.s.index),
      );
      return;
    case "duoItem":
      startGuide([n]);
      return;
    case "duoNew":
      startGuide([8, 10]);
      return;
    case "noteStep":
      phase = n;
      break;
    case "toggleSkip":
      exclusionOpen = !exclusionOpen;
      break;
    case "omit":
      replaceSet = false;
      if (answers[4].includes(n) || filters[3] === n) toggle(included, n);
      else toggle(omitted, n);
      extraSample = -1;
      break;
    case "cancelReplace":
      replaceSet = false;
      break;
    case "confirmReplace":
    case "buildSet": {
      const options = complements(duo, excluded());
      if (!options.length) return;
      if (
        op === "buildSet" &&
        kit.ids.some(
          (i) =>
            ![
              ...duo,
              options.includes(extraSample) ? extraSample : options[0],
            ].includes(i),
        )
      ) {
        replaceSet = true;
        render('[data-do="cancelReplace"]');
        app
          .querySelector('[data-do="cancelReplace"]')
          ?.scrollIntoView({ block: "nearest" });
        return;
      }
      replaceSet = false;
      allowed = eligibleSamples(excluded());
      kit = {
        ...kit,
        ids: [...duo, options.includes(extraSample) ? extraSample : options[0]],
        options: allowed,
      };
      swap = -1;
      edit = -1;
      go("discovery");
      return;
    }
    case "galleryPick":
      galleryPick = n;
      break;
    case "sceneFamily":
      galleryPick = -1;
      showcase = n;
      break;
    case "expand":
      expanded = !expanded;
      break;
    case "familyOnly":
      query = "";
      filters = [showcase, -1, -1, -1, 0];
      focusNote = -1;
      liked = false;
      render();
      app.querySelector("#catalog")!.scrollIntoView();
      return;
    case "related":
      query = "";
      focusNote = n;
      liked = false;
      filters = [-1, -1, -1, -1, 0];
      go("collection");
      app.querySelector("#catalog")!.scrollIntoView();
      return;
    case "record":
      openBook(receipt[n].ids);
      go("journal");
      return;
    case "book":
      openBook(v.split("-").map(Number));
      route();
      return;
    case "time":
      period = n;
      break;
    case "slot":
      slot = n;
      volume = 0;
      break;
    case "mood":
    case "rate": {
      const row = book!.entries[slot][period],
        j = op === "mood" ? 0 : 1;
      row[j] = row[j] === n ? -1 : n;
      pendingBooks.set(bookKey(book!.ids), book!);
      notice = "dirty";
      break;
    }
    case "logging":
      viewNotes = false;
      break;
    case "compare":
      viewNotes = true;
      break;
    case "retryJournal":
      try {
        books = decode(localStorage.getItem(journalKey));
        notice = "";
        if (books.length) openBook(books[0].ids);
      } catch {
        notice = "error";
      }
      break;
    case "saveBook":
      persist();
      break;
    case "undoBook": {
      const ids = book!.ids;
      pendingBooks.delete(bookKey(ids));
      book = undefined;
      openBook(ids);
      break;
    }
    case "askDelete":
      confirmDelete = true;
      break;
    case "keepBook":
      confirmDelete = false;
      break;
    case "deleteBook":
      persist(true);
      break;
    case "volume":
      volume = n;
      break;
    case "fullBottle": {
      const id = book!.ids[slot];
      draft = { ...fresh(id), size: volume };
      layer = 0;
      go(product(id));
      return;
    }
    case "lang":
      en = !en;
      break;
    case "back":
      if (history.state?.aura) history.back();
      else go("");
      return;
    case "scene": {
      const hero = app.querySelector(".hero")!;
      scene = n;
      layer = 0;
      const holder = document.createElement("div");
      holder.innerHTML = home();
      hero.className = "hero s" + scene;
      hero.querySelector(".plant")?.remove();
      const art = holder.querySelector(".visual>.plant");
      if (art) hero.querySelector(".visual")!.append(art);
      hero.querySelector(".copy")!.replaceWith(holder.querySelector(".copy")!);
      hero
        .querySelectorAll(".stages button")
        .forEach((b, j) => b.setAttribute("aria-pressed", String(j === scene)));
      return;
    }
    case "layer":
      layer = n;
      break;
    case "fav": {
      const buttons = '[data-do^="fav:"]';
      const pos = [...app.querySelectorAll(buttons)].indexOf(el);
      const previousTop = el.getBoundingClientRect().top;
      const movingNote = app.querySelector(".grid > .actionNote") !== null;
      toggle(fav, n);
      save();
      render();
      const remaining = app.querySelectorAll<HTMLElement>(buttons);
      const target = remaining[Math.min(pos, remaining.length - 1)] ??
        app.querySelector<HTMLElement>('[data-do="showAll"]');
      const result = shortName(n) + " · " + (fav.includes(n)
        ? t("أُضيف إلى المفضلة", "Added to saved scents")
        : t("أُزيل من المفضلة", "Removed from saved scents"));
      const message = result + (storage ? "" : t(" · التغيير مؤقت لتعذّر الحفظ", " · Storage unavailable, change is temporary"));
      announce(message);
      if (target) {
        const feedback = document.createElement("div");
        feedback.className = "actionNote";
        const symbol = document.createElement("span");
        symbol.setAttribute("aria-hidden", "true");
        symbol.textContent = !storage ? "!" : fav.includes(n) ? "✓" : "−";
        feedback.append(symbol, message);
        const card = target.closest("article");
        if (card) card.after(feedback);
        else target.before(feedback);
        // Removing a confirmation above this row shortens the page. Keep the
        // same button under the pointer, unless the saved-only filter removed it.
        if (movingNote && target.dataset.do === action && previousTop >= 0 && previousTop < innerHeight) {
          const shift = target.getBoundingClientRect().top - previousTop;
          if (Math.abs(shift) > 1) window.scrollBy({ top: shift, behavior: "instant" });
        }
        returnFocus(target);
        if (feedback.getBoundingClientRect().bottom > window.innerHeight &&
            feedback.getBoundingClientRect().bottom - target.getBoundingClientRect().top < window.innerHeight - 24)
          feedback.scrollIntoView({ block: "nearest" });
      }
      return;
    }
    case "liked":
      liked = !liked;
      render('[data-do="liked"]');
      announce(app.querySelector(".catalogEmpty strong")?.textContent ?? app.querySelector(".catalogSummary")!.textContent!);
      return;
    case "showAll":
    case "clear":
      query = "";
      focusNote = -1;
      filters = [-1, -1, -1, -1, 0];
      liked = false;
      render("#query");
      app.querySelector("#catalog")!.scrollIntoView();
      announce(t("تظهر كل العطور", "Showing all scents"));
      return;
    case "answer":
      if (allowed) {
        kit = emptySet();
        allowed = null;
        swap = -1;
      }
      if (step === 4) toggle(answers[4], n);
      else answers[step] = [n];
      break;
    case "next":
      step++;
      route();
      return;
    case "prev":
      step--;
      route();
      return;
    case "reset":
      if (allowed) {
        kit = emptySet();
        allowed = null;
        swap = -1;
      }
      answers = blank();
      step = 0;
      save();
      route();
      return;
    case "preview":
      openBox = false;
      preview();
      return;
    case "unbox":
      openBox = !openBox;
      preview();
      return;
    case "giftitem":
      draft = { ...fresh(n), wrap: true };
      layer = 0;
      go(product(n));
      return;
    case "giftset":
      kit = { ...emptySet(), wrap: true };
      allowed = null;
      swap = -1;
      go("discovery");
      return;
    case "fromFinder":
      allowed = rank(answers)
        .filter((r) => r.s.sample)
        .map((r) => r.s.index);
      kit = { ...emptySet(), ids: allowed.slice(0, 2), options: allowed };
      swap = -1;
      go("discovery");
      return;
    case "ribbon":
      active().ribbon = n;
      break;
    case "card":
      active().card = n;
      if (!n) active().message = "";
      break;
    case "swap":
      swap = swap === n ? -1 : n;
      break;
    case "cancel": {
      const slot = swap;
      swap = -1;
      render();
      returnFocus(app.querySelector(`[data-do="swap:${slot}"]`));
      announce(t("أُلغي الاستبدال", "Exchange cancelled"));
      return;
    }
    case "close":
      app.querySelector("dialog")!.close();
      return;
    case "size":
      draft.size = n;
      break;
    case "wrap":
      {
        const i = active();
        i.wrap = !i.wrap;
        if (!i.wrap) {
          i.card = i.ribbon = 0;
          i.message = "";
        }
      }
      break;
    case "sample":
      {
        const origin = el.getBoundingClientRect(),
          adding = !kit.ids.includes(n);
        if (allowed && !allowed.includes(n)) return;
        const previous = swap >= 0 && adding ? kit.ids[swap] : undefined;
        if (!adding) toggle(kit.ids, n);
        else if (swap >= 0) kit.ids[swap] = n;
        else if (kit.ids.length < 3) kit.ids.push(n);
        swap = -1;
        render('[data-do="' + action + '"]');
        const message = previous === undefined
          ? shortName(n) + " · " + (adding ? t("أُضيفت العينة", "Sample added") : t("أُزيلت العينة", "Sample removed"))
          : t("حلّ عطر ", "") + shortName(n) + t(" محلّ ", " replaced ") + shortName(previous);
        announce(message);
        const row = app.querySelector<HTMLElement>(`[data-do="sample:${n}"]`)!;
        const note = document.createElement("span");
        note.className = "sampleResult";
        note.textContent = message;
        row.append(note);
        row.scrollIntoView({ block: "nearest" });
        const vial =
          app.querySelectorAll<HTMLElement>(".slot .vial")[kit.ids.indexOf(n)];
        if (vial && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
          const r = vial.getBoundingClientRect();
          vial.animate(
            [
              {
                transform:
                  "translate(" +
                  (origin.x + origin.width / 2 - r.x) +
                  "px," +
                  (origin.y - r.y) +
                  "px) scale(.4)",
                opacity: 0.2,
              },
              { transform: "none", opacity: 1 },
            ],
            { duration: 480, easing: "ease-out" },
          );
        }
        return;
      }
      break;
    case "add": {
      const item = current() >= 0 ? { ...draft, text: draft.text.trim() } : kit;
      const qty = edit >= 0 ? bag.splice(edit, 1)[0].qty : 1;
      add(bag, item, qty);
      edit = -1;
      if (item.ids.length === 3) {
        kit = emptySet();
        allowed = null;
        swap = -1;
      }
      go("bag");
      return;
    }
    case "edit": {
      const l = bag[n];
      edit = n;
      if (l.ids.length === 3) {
        kit = { ...l, ids: l.ids.slice() };
        allowed = l.options ?? null;
        swap = -1;
        go("discovery");
      } else {
        draft = { ...l, redacted: false, ids: l.ids.slice() };
        go(product(l.ids[0]));
      }
      return;
    }
    case "remove":
      bag.splice(n, 1);
      break;
    case "plus":
      bag[n].qty++;
      break;
    case "minus":
      bag[n].qty--;
      break;
    case "confirm":
      privateReceipt = false;
      clearTransfer();
      receipt = bag;
      bag = [];
      go("receipt");
      return;
    case "wipe":
      loadLibrary();
      wear.reset();
      studio?.reset();
      packing = emptyPacking();
      packHistory = [];
      packPreview = undefined;
      packStamp = "";
      packNotice = false;
      privateReceipt = false;
      clearTransfer();
      started = costReview = false;
      custom = fresh(0);
      capText = "";
      initTaste();
      taste.skip = [];
      originId = 0;
      selectedId = galleryPick = -1;
      atlasDraft = atlasText = "";
      atlasSkip = [];
      contrast = atlasExpanded = replaceSet = false;
      mix = [8, 9];
      previewMix = null;
      eventId = 0;
      skipped = [];
      editingPair = -1;
      pairMessage = pairName = "";
      deleteMix = reviewMix = false;
      mixOpen = false;
      readStudio();
      loadShelves();
      query = "";
      duo = [8, 10];
      phase = 0;
      extraSample = -1;
      included = [];
      omitted = [];
      exclusionOpen = false;
      pendingBooks.clear();
      reflecting = undefined;
      sessions.clear();
      changed.clear();
      trial = undefined;
      confirmErase = confirmRestart = choosing = resultOpen = false;
      trialNotice = "";
      blindSize = 0;
      schedule(0);
      // Tests now save themselves, so a reset has to clear them too.
      try {
        localStorage.removeItem(trialKey);
      } catch {
        storage = false;
      }
      restoreTrials();
      focusNote = -1;
      showcase = 0;
      expanded = false;
      book = structuredClone(books[0]);
      slot = period = volume = 0;
      viewNotes = confirmDelete = false;
      notice = "";
      answers = blank();
      fav = [];
      step = scene = layer = 0;
      draft = fresh(0);
      kit = emptySet();
      allowed = null;
      swap = -1;
      bag = [];
      receipt = [];
      liked = false;
      edit = -1;
      filters = [-1, -1, -1, -1, 0];
      save();
      go("");
      return;
  }
  save();
  render('[data-do="' + action + '"]');
  if (["feel", "score", "phase", "code"].includes(op) && trial) {
    const count = app.querySelector(".trialCount")?.textContent;
    const state = app.querySelector(".trialNext span")?.textContent;
    if (count && state) announce(abc[trial.cursor] + " · " + count + " · " + state);
  }
};
// Explicit cloud snapshots only. Free-form fields never cross this boundary.
const newTrialTokens = new WeakMap<Trial, string>();
const vaultKey = "aura-cloud-codes-v1",
  handoffKey = "aura-cloud-restore-v1";
type Codes = Record<string, number[]>;
function codes(): Codes {
  return JSON.parse(localStorage.getItem(vaultKey) ?? "{}");
}
function publicLine(l: Line) {
  return {
    ids: l.ids,
    size: l.size,
    qty: l.qty,
    wrap: l.wrap,
    card: l.card,
    ribbon: l.ribbon,
    engraved: !!l.text.trim() || !!l.redacted,
    options: l.options ?? null,
  };
}
function captureAura() {
  // A manual cloud save from the catalog must include existing journals.
  loadLibrary();
  const vault = codes();
  const trials = [...sessions.values()]
    .sort((a, b) => Number(b === trial) - Number(a === trial))
    .map((x) => {
      const token =
        newTrialTokens.get(x) ??
        Object.keys(vault).findLast((k) => vault[k].join() === x.ids.join()) ??
        crypto.randomUUID();
      newTrialTokens.set(x, token);
      vault[token] = x.ids;
      return {
        token,
        ids: x.stage === 2 ? x.ids : null,
        entries: x.entries,
        cursor: x.cursor,
        time: x.time,
        stage: x.stage,
        pick: x.pick,
      };
    });
  localStorage.setItem(vaultKey, JSON.stringify(vault));
  const journal = new Map(books.map((b) => [bookKey(b.ids), b]));
  pendingBooks.forEach((v, k) => journal.set(k, v));
  return {
    version: 1,
    en,
    favorites: fav,
    comparison: duo,
    phase,
    answers,
    discovery: kit.ids,
    allowed,
    journal: [...journal.values()],
    trials,
    cart: bag.map(publicLine),
    order: receipt.map(publicLine),
  };
}
type AuraState = ReturnType<typeof captureAura> & {
  computed: {
    recommendations: { id: number }[];
    cartTotal: number;
    orderTotal: number;
  };
};
function revive(row: ReturnType<typeof publicLine>): Line {
  const { engraved, options, ...fields } = row;
  const line = {
    ...fresh(row.ids[0]),
    ...fields,
    redacted: engraved,
    options: options ?? undefined,
  };
  unit(line);
  return line;
}
function restoreAura(s: AuraState) {
  const vault = codes();
  const restored = s.trials.map(({ token, ids, ...x }) => {
    const order = ids ?? vault[token];
    if (!order) throw Error("Missing local test key");
    vault[token] = order;
    return { ...x, ids: order };
  });
  const blind = JSON.stringify({ version: 1, books: restored }),
    journal = JSON.stringify({ version: 1, books: s.journal });
  parseTrials(blind);
  decode(journal);
  if (
    total(s.cart.map(revive)) !== s.computed.cartTotal ||
    total(s.order.map(revive)) !== s.computed.orderTotal
  )
    throw Error("Stale pricing");
  const entries: [Storage, string, string][] = [
    [
      localStorage,
      "aura-v1",
      JSON.stringify({
        version: 1,
        en: s.en,
        fav: s.favorites,
        answers: s.answers,
      }),
    ],
    [localStorage, journalKey, journal],
    [localStorage, trialKey, blind],
    [localStorage, vaultKey, JSON.stringify(vault)],
    [
      sessionStorage,
      handoffKey,
      JSON.stringify({
        cart: s.cart,
        order: s.order,
        comparison: s.comparison,
        phase: s.phase,
        discovery: s.discovery,
        allowed: s.allowed,
      }),
    ],
  ];
  const undo = entries.map(([db, k]) => db.getItem(k));
  try {
    entries.forEach(([db, k, v]) => db.setItem(k, v));
  } catch (err) {
    entries.forEach(([db, k], j) =>
      undo[j] === null ? db.removeItem(k) : db.setItem(k, undo[j]!),
    );
    throw err;
  }
}
function loadHandoff() {
  try {
    const raw = sessionStorage.getItem(handoffKey);
    if (!raw) return;
    sessionStorage.removeItem(handoffKey);
    const s = JSON.parse(raw) as AuraState;
    const lines = s.cart.map(revive),
      last = s.order.map(revive);
    if (
      !valid(s.comparison, scents.length) ||
      s.comparison.length !== 2 ||
      !valid(s.discovery, scents.length) ||
      ![0, 1, 2].includes(s.phase)
    )
      return;
    bag = lines;
    receipt = last;
    duo = s.comparison;
    phase = s.phase;
    allowed = s.allowed;
    kit = { ...emptySet(), ids: s.discovery, options: allowed ?? undefined };
    if (path() === "finder" && answers.slice(0, 4).every((a) => a.length))
      step = 5;
  } catch {
    /* A blocked session store leaves offline navigation available. */
  }
}
loadHandoff();
if (path() === "taste") initTaste();
render();
const pending = app.dataset.pending;
delete app.dataset.pending;
if(pending)app.querySelector<HTMLButtonElement>('[data-do="'+pending+'"]')?.click();
mountCloud({
  capture: captureAura,
  restore(s: AuraState) {
    if (s.trials.some((x) => !x.ids && !codes()[x.token])) {
      alert(
        t(
          "ترتيب الاختبار المخفي غير متاح على هذا المتصفح. بقيت بياناتك كما هي.",
          "This browser lacks the hidden test key. Local data was kept.",
        ),
      );
      throw Error("Missing key");
    }
    restoreAura(s);
  },
  reset() {
    for (const k of ["aura-v1", journalKey, trialKey, vaultKey])
      localStorage.removeItem(k);
    sessionStorage.removeItem(handoffKey);
  },
  summary(s: AuraState) {
    const items = s.computed.recommendations
      .map((r) => shortName(r.id))
      .join(" · ");
    return [
      t("إجمالي السلة ", "Bag total ") +
        num(s.computed.cartTotal / 100) +
        t(" ر.س", " SAR"),
      items
        ? t("ترشيحاتك · ", "Your picks · ") + items
        : t(
            "أجب عن أسئلة الاكتشاف لترشيحاتك.",
            "Use the finder for recommendations.",
          ),
      t(
        "نصوص الهدايا لا تُحفظ. احتفظ ببيانات المتصفح للاختبارات المخفية.",
        "Gift text excluded. Keep browser data for hidden tests.",
      ),
    ].join(" ");
  },
});
