import "./rotation.css";
import { scents, families, notes } from "./domain.ts";
import type { Shelf } from "./wardrobe.ts";
import type { UI } from "./wear-ui.ts";
import {
  alternativeFor,
  blankWeek,
  collectionIds,
  decodeWeek,
  encodeWeek,
  fillWeek,
  swapDays,
  weekKey,
} from "./rotation.ts";

type Sources = { fav: number[]; shelves: Shelf[]; error: boolean };
const labels = [
  ["الأحد", "Sunday"],
  ["الاثنين", "Monday"],
  ["الثلاثاء", "Tuesday"],
  ["الأربعاء", "Wednesday"],
  ["الخميس", "Thursday"],
  ["الجمعة", "Friday"],
  ["السبت", "Saturday"],
];

export function createRotation(ui: UI, sources: () => Sources) {
  const { t, tr, num, btn, link, shortName, render, announce } = ui;
  let days = blankWeek(),
    day = 0,
    swapping = false;
  let previous: string | null | undefined;
  let status: "saved" | "error" | "corrupt" | "conflict" | "idle" = "idle";
  const undo: { days: number[]; day: number }[] = [];
  function load() {
    previous = undefined;
    try {
      previous = localStorage.getItem(weekKey);
      days = decodeWeek(previous);
      status = previous === null ? "idle" : "saved";
      undo.length = 0;
    } catch {
      status = previous === undefined ? "error" : "corrupt";
    }
  }
  load();
  function persist() {
    if (status === "corrupt") return;
    try {
      const current = localStorage.getItem(weekKey);
      if (current !== (previous ?? null)) {
        status = "conflict";
        return;
      }
      const raw = encodeWeek(days);
      localStorage.setItem(weekKey, raw);
      previous = raw;
      status = "saved";
    } catch {
      status = "error";
    }
  }
  function storageNote() {
    if (status === "error")
      return (
        t(
          "الحفظ غير متاح. احتفظ بهذه الصفحة مفتوحة.",
          "Storage unavailable. Keep this tab open.",
        ) + btn("weekRetry", t("إعادة المحاولة", "Retry"), "plain")
      );
    if (status === "conflict")
      return (
        t(
          "تغيّر الجدول في نافذة أخرى. تعديلاتك هنا مؤقتة.",
          "Another tab changed this week. Your edits here are temporary.",
        ) +
        btn(
          "weekRead",
          t("ترك تعديلاتي وفتح المحفوظ", "Discard edits and load saved week"),
          "plain",
        )
      );
    if (status === "corrupt")
      return t(
        "تعذّرت قراءة الجدول. تعديلاتك مؤقتة ولن تستبدل النسخة السابقة.",
        "Unreadable week. Edits stay in memory and will not overwrite it.",
      );
    return status === "saved"
      ? t("محفوظ على هذا الجهاز", "Saved on this device")
      : t(
          "تُحفظ اختياراتك تلقائيًا على هذا الجهاز.",
          "Changes save automatically on this device.",
        );
  }
  const name = (i: number) => "<bdi>" + shortName(i) + "</bdi>";
  function view() {
    const { fav, shelves, error } = sources();
    const pool = collectionIds(fav, shelves),
      current = days[day],
      alt = alternativeFor(days, day, pool);
    const used = days.filter((i) => i >= 0),
      missing = days
        .map((id, k) => (id >= 0 && !pool.includes(id) ? tr(labels[k]) : ""))
        .filter(Boolean);
    const repeats = (i: number, k: number) =>
      i >= 0 && days.some((v, j) => j !== k && i === v);
    const rack = days
      .map((id, k) => {
        const absent = id >= 0 && !pool.includes(id);
        const caption = absent
          ? t("خارج القائمة", "Removed")
          : repeats(id, k)
            ? t("متكرر", "Repeat")
            : "";
        return `<button type="button" data-do="weekDay:${k}" data-day="${k}" aria-pressed="${k === day}" style="--tone:${scents[id]?.color ?? "#235749"}">
        <span>${tr(labels[k])}</span>
        ${id >= 0 ? `<span class="weekArt" data-art="${id}" data-flacon></span>` : '<span class="weekArt vacant" aria-hidden="true">+</span>'}
        <strong>${id < 0 ? t("اختر", "Choose") : name(id)}</strong>
        <small>${caption}</small></button>`;
      })
      .join("");
    const others = days.flatMap((id, k) =>
      id === current && id >= 0 && k !== day ? [tr(labels[k])] : [],
    );
    const repeated = others.length
      ? t("يتكرّر أيضًا يوم ", "Also worn on ") + others.join(t("، ", ", "))
      : "";
    const row = pool
      .map(
        (
          id,
        ) => `<button data-do="weekSet:${id}" aria-pressed="${id === current}" style="--tone:${scents[id].color}">
      <span class="weekChip"></span><span>${name(id)}<small>${tr(families[scents[id].family])}</small></span>
      <small>${fav.includes(id) ? t("المفضلة", "Saved") : t("الخزانة", "Shelf")}</small></button>`,
      )
      .join("");
    return `<section id="rotation">
      <div class="weekHead"><h1>${t("جدول الأسبوع", "Weekly rotation")}</h1>
      <div>${link("wardrobe", t("خزانتي", "Wardrobe"), "under")}${link("collection", t("العطور", "Collection"), "under")}</div></div>
      <div class="weekDisplay">
        <div class="weekLine"><span>${!pool.length && !used.length ? t("ابدأ بحفظ عطر في المفضلة", "Save a favourite to begin") : swapping ? t("اختر يومًا آخر للتبديل مع ", "Select another day to swap with ") + tr(labels[day]) : t("اختر يومًا لتغيير عطره", "Select a day to edit")}</span>
        <bdi id="weekCount" dir="ltr">${num(used.length)} / ${num(7)}</bdi></div>
        <div id="weekRack" role="group" aria-label="${t("عطور الأسبوع", "Week of scents")}">${rack}</div>
      </div>
      <div class="weekTools">${used.length < 7 && pool.length ? btn("weekFill", t("اقترح للأيام الفارغة", "Fill empty days"), "primary", swapping) : ""}
      ${btn("weekSwap", swapping ? t("إلغاء التبديل", "Cancel swap") : t("تبديل يومين", "Swap days"), swapping ? "primary" : "", !used.length)}
      ${btn("weekUndo", t("تراجع", "Undo"), "", !undo.length)}
      <span role="status">${storageNote()}</span></div>
      ${error ? `<p role="alert">${t("تعذّر الوصول إلى بعض المصادر. راجع الخزانة والمفضلة.", "Some sources are unavailable. Check your wardrobe and favourites.")}</p>` : ""}
      ${missing.length ? `<p class="weekWarn" role="status">${t("لم تعد بعض العطور في الخزانة أو المفضلة. أبقيناها في أيامها حتى تغيّرها.", "Some scents left your wardrobe and favourites. Their days are kept until you edit them.")} ${missing.join(t("، ", ", "))}</p>` : ""}
      ${
        swapping
          ? ""
          : `<div class="weekEdit">
        <div>
          <h2>${tr(labels[day])}${current >= 0 ? " · " + name(current) : ""}</h2>
          ${current >= 0 ? `<p>${scents[current].layers.map((id) => tr(notes[id])).join(" · ")}</p>` : ""}
          ${repeated ? `<p class="weekRepeat">${repeated}</p>` : ""}
          ${alt >= 0 ? btn("weekSet:" + alt, (current >= 0 ? t("بديل", "Try instead") : t("اقتراح", "Suggestion")) + " · " + name(alt), "primary weekSuggest") : pool.length === 1 ? `<p>${t("أضف عطرًا آخر للمفضلة لتجربة بديل.", "Save another favourite for alternatives.")}</p>` : ""}
          ${current >= 0 ? btn("weekClear", t("إفراغ اليوم", "Clear day"), "plain") : ""}
        </div>
        <div><h3>${t("من الخزانة والمفضلة", "From your wardrobe and favourites")}</h3>
          ${row ? `<div class="weekPool">${row}</div>` : `<p>${t("احفظ عطرًا من المجموعة أو أضفه إلى رفّ في خزانتك، ثم ارجع لاختيار أيامه.", "Save a scent from the collection or add it to a shelf, then return to plan your week.")}</p>${link("collection", t("تصفّح العطور", "Explore scents"), "primary")}`}
        </div>
      </div>`
      }
    </section>`;
  }

  function action(op: string, n: number) {
    const { fav, shelves } = sources(),
      pool = collectionIds(fav, shelves);
    let next = days.slice(),
      message = "";
    if (op === "weekDay") {
      if (swapping && day !== n) {
        next = swapDays(days, day, n);
        message = t("تم تبديل اليومين", "Days swapped");
        swapping = false;
      } else day = n;
    } else if (op === "weekSwap") swapping = !swapping;
    else if (op === "weekUndo") {
      const prev = undo.pop();
      if (!prev) return;
      days = prev.days;
      day = prev.day;
      swapping = false;
      next = days;
      persist();
      message = t("تراجعنا عن آخر تعديل", "Last edit undone");
    } else if (op === "weekFill") next = fillWeek(days, pool);
    else if (op === "weekSet" && pool.includes(n)) next[day] = n;
    else if (op === "weekClear") next[day] = -1;
    else if (
      op === "weekRead" ||
      (op === "weekRetry" && previous === undefined && !undo.length)
    ) {
      load();
      next = days;
      swapping = false;
    } else if (op === "weekRetry") persist();
    if (next.some((id, k) => id !== days[k])) {
      undo.push({ days, day });
      if (undo.length > 32) undo.shift();
      days = next;
      persist();
      if (!message)
        message =
          op === "weekFill"
            ? t("اكتمل الأسبوع", "Week filled")
            : tr(labels[day]) +
              " · " +
              (days[day] < 0 ? t("فارغ", "Empty") : shortName(days[day]));
    }
    const focus = '[data-day="' + day + '"]';
    render(focus);
    document.querySelector(focus)?.scrollIntoView({ block: "nearest" });
    if (message) announce(message);
  }
  return {
    action,
    view,
    leave() {
      swapping = false;
    },
  };
}
