import { scents } from "./domain.ts";
import {
  compareRounds,
  placement,
  missing,
  blankReading,
  complete,
  createWear,
  decodeWear,
  dueAt,
  editReading,
  offsets,
  persistWear,
  readOrder,
  recordPrefix,
  type Wear,
} from "./wear.ts";
import { times, ratings } from "./journal.ts";

type Round = {
  data: Wear;
  order: number[] | null;
  prior: string | null;
  dirty: boolean;
  undo?: Wear;
};
type UI = {
  returnTo: (id: number) => void;
  announce: (message: string) => void;
  art: (id: number) => string;
  shortName: (id: number) => string;
  log: (ids: number[], id: number, time: number) => void;
  t: (ar: string, en: string) => string;
  tr: (s: string[]) => string;
  num: (v: number) => string;
  btn: (a: string, s: string, c?: string, off?: boolean) => string;
  choice: (a: string, s: string, on: boolean) => string;
  link: (p: string, s: string, c?: string) => string;
  render: (s?: string) => void;
  go: (p: string) => void;
  path: () => string;
};
export function createStudio(ui: UI) {
  const { t, tr, num, btn, choice, link, go, path, render } = ui;
  const rounds = new Map<string, Round>();
  let phase = 0,
    letter = 0,
    prompt = false,
    feedback = "",
    failed = false;
  const code = (i: number) => "ABC"[i];
  const title = () =>
    path() === "rematch"
      ? t("الجولة الثنائية", "Rematch")
      : t("تجربة الارتداء", "Wear test");
  const contexts = [
    ["بدون سياق", "No context"],
    ["العمل", "Work"],
    ["خروج", "Outdoors"],
    ["المساء", "Evening"],
  ];
  let pair: number[] = [],
    context = 0;
  const destination = (w: Wear) => (w.source ? "rematch" : "wear");
  const date = (ms: number) =>
    new Date(ms).toLocaleString(t("ar", "en"), {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short",
    });
  const current = () => rounds.get(history.state?.wear);
  let historyLoaded = false;
  function load(remindersOnly = false) {
    historyLoaded = !remindersOnly;
    failed = false;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key?.startsWith(recordPrefix)) continue;
        try {
          const id = key.slice(recordPrefix.length),
            raw = localStorage.getItem(key)!;
          // Locked rounds cannot have reminders. Defer their validation and
          // letter keys until history opens, without changing existing storage.
          if (remindersOnly && JSON.parse(raw).locked === true) continue;
          const data = decodeWear(raw, id);
          if (!rounds.has(id))
            rounds.set(id, {
              data,
              prior: raw,
              order: readOrder(localStorage, data),
              dirty: false,
            });
        } catch {
          failed = true;
        }
      }
    } catch {
      failed = true;
    }
  }
  load(path() === "collection");
  function ensureHistory() {
    if (!historyLoaded) load();
  }
  // Browser history carries only the round ID. Recompute the due check on
  // reload or navigation without carrying a pending reveal across rounds.
  function resume() {
    if (history.state?.wear) ensureHistory();
    const round = current();
    if (round && destination(round.data) === path()) select(round);
    else {
      prompt = false;
      feedback = "";
    }
    pair = [];
    context = 0;
  }
  resume();
  const all = () =>
    [...rounds.values()].sort((a, b) => b.data.started - a.data.started);
  const warning = () =>
    failed
      ? `<p role="alert">${t("تعذّرت قراءة بعض الجولات. لن نغيّر النسخ المحفوظة.", "Some rounds could not be read. Stored copies are unchanged.")}</p>`
      : "";
  const privacy = () =>
    `<p class="wearPrivacy">${t("المواعيد عند البداية وبعد ساعة وبعد ٨ ساعات. الحفظ اختياري على هذا المتصفح فقط. احفظ قبل التحديث، فمسح بيانات الموقع يفقدك الجلسة ومفتاح الحروف. التذكير داخل التطبيق فقط.", "Check in at the start, after 1 hour and after 8 hours. Saving is optional on this browser only. Save before reloading. Clearing site data loses sessions and letter keys. Reminders appear only in the app.")}</p>`;
  const entry = (source: string, ready: boolean) =>
    `<div class="wearEntry">${ready ? btn("wearStart:" + source, title(), "under plain") : ""}${link("wear/history", t("كمّل تجربتك", "Continue your test"), "under")}</div>`;
  function select(r: Round) {
    history.replaceState({ ...history.state, wear: r.data.id }, "");
    phase = Math.max(
      0,
      dueAt(r.data).findLastIndex((v) => v !== null && v <= Date.now()),
    );
    letter = Math.max(
      0,
      r.data.cells.findIndex(
        (row) => !complete(row[phase]) && row[phase].presence !== 2,
      ),
    );
    feedback = "";
    prompt = false;
  }
  function enter(r: Round) {
    go(destination(r.data));
    select(r);
    render("main");
  }
  function start(ids: number[]) {
    if (ids.length !== 3) return;
    const r = { ...createWear(ids), prior: null, dirty: true };
    rounds.set(r.data.id, r);
    enter(r);
  }
  const scheduled = (w: Wear, i: number) => {
    const due = dueAt(w)[i];
    return due === null
      ? t("سُجّلت المرحلة", "Logged")
      : due <= Date.now()
        ? t("حان الموعد", "Due now")
        : date(due);
  };
  function notice(w: Wear) {
    const d = dueAt(w);
    const i = d.findLastIndex((v) => v !== null && v <= Date.now());
    return i < 0
      ? ""
      : t("حان وقت التسجيل · ", "Time to log · ") + tr(times[i]);
  }
  function tick() {
    const banner = document.getElementById("wearAlarm");
    if (banner) {
      const msg = reminder();
      if (banner.textContent !== msg) banner.textContent = msg;
    }
    const w = current()?.data;
    if (!w || w.locked || path() !== destination(w)) return;
    const text = (s: string, msg: string) => {
      const e = document.querySelector(s);
      if (e && e.textContent !== msg) e.textContent = msg;
    };
    text("#wearDue", notice(w));
    offsets.forEach((_, i) => text("#due" + i, scheduled(w, i)));
  }
  function reminder() {
    if (["wear", "wear/history", "rematch", "blind"].includes(path()))
      return "";
    for (const r of rounds.values()) {
      if (!r.data.locked && r.order &&
          dueAt(r.data).some((v, i) => i > 0 && v !== null && v <= Date.now())) {
        return t(
          "حان موعد تسجيل الارتداء · كمّل تجربتك",
          "Wear check due · Continue your test",
        );
      }
    }
    return "";
  }
  setInterval(tick, 15000);
  window.addEventListener("storage", (e) => {
    if (e.key === null || e.key.startsWith("aura-wear-key-v1:")) {
      for (const r of rounds.values())
        if (r.prior && (!e.key || e.key.endsWith(r.data.id))) r.order = null;
      if (["wear", "wear/history", "rematch"].includes(path())) render("main");
    }
  });
  window.addEventListener("pageshow", tick);
  function list() {
    return (
      all()
        .map(({ data: w, dirty }, i) =>
          path() !== "wear/history" && destination(w) !== path()
            ? ""
            : btn(
                "wearOpen:" + i,
                `<b>${w.source ? t("ثنائية", "Pair") : t("ثلاثية", "Trio")}</b><bdi>${date(w.started)}</bdi><span>${w.locked ? t("مكشوفة", "Revealed") : notice(w) || t("قيد التجربة", "In progress")}</span><span dir="ltr">${w.cells.map((row, j) => code(j) + " " + num(row.filter(complete).length) + "/" + num(3)).join("　")}</span><small>${dirty ? t("مسودة", "Draft") : t("محفوظة", "Saved")} · <bdi>${w.id.slice(0, 6)}</bdi></small>`,
                "wearRow",
              ),
        )
        .join("") ||
      (path() === "rematch"
        ? `<p>${t("اكشف جولة ثلاثية لاختيار عينتين منها.", "Reveal a trio to select two of its samples.")}</p>${link("wear/history", t("سجل الجولات", "Round history"), "under")}`
        : `<p>${t("اختر ثلاث عينات من العلبة وابدأ تجربة الارتداء.", "Choose three samples in Discovery and start a wear test.")}</p>${link("discovery", t("اختر العينات", "Choose samples"), "primary")}`)
    );
  }
  function controls(r: Round) {
    return `<div class="wearActions">${btn("wearSave", t("حفظ على الجهاز", "Save on device"), "primary", !r.dirty)}${r.undo ? btn("wearUndo", t("تراجع", "Undo")) : ""}<span role="status" tabindex="-1">${feedback || (r.dirty ? t("مسودة غير محفوظة", "Unsaved draft") : t("محفوظة", "Saved"))}</span></div>${privacy()}`;
  }
  function rating(r: Round) {
    const w = r.data,
      c = w.cells[letter][phase];
    const group = (
      field: string,
      name: string,
      labels: string[],
      value: number,
    ) =>
      `<fieldset><legend>${name}</legend>${labels.map((v, i) => choice("wear" + field + ":" + i, v, value === i)).join("")}</fieldset>`;
    const status = (i: number) => {
      const a = w.cells[i][phase];
      return complete(a)
        ? a.presence === 0
          ? t("غير ملحوظة", "Not detected")
          : t("مكتملة", "Logged")
        : a.presence === 2
          ? t("تخطّيت", "Skipped")
          : a.presence === 1
            ? t("جزئية", "Partial")
            : t("فارغة", "Empty");
    };
    return `<div class="wearDates">${offsets.map((offset, i) => choice("wearPhase:" + i, `<b>${tr(times[i])}</b><span id="due${i}">${scheduled(w, i)}</span>`, phase === i)).join("")}</div>
 <div class="wearPair"><div class="wearScene"><small>AURA　/　ÉTUDE</small><div dir="ltr">${w.cells.map((_, i) => choice("wearLetter:" + i, `<span class="spray" aria-hidden="true"><i></i><b>${code(i)}</b><em>AURA</em></span><strong>${code(i)}</strong><span dir="auto">${status(i)}</span>`, letter === i)).join("")}</div><p role="status" id="wearDue">${notice(w)}</p></div>
 <div class="wearForm"><div class="trialHeading"><h2>${t("العينة", "Sample")} <bdi>${code(letter)}</bdi></h2><span class="trialCount">${tr(times[phase])}</span></div>
 <p>${t("موعد المرحلة", "Check-in")} · <bdi>${date(w.started + offsets[phase])}</bdi></p>
 ${group("presence", t("هل تلاحظ الرائحة؟", "Can you detect the scent?"), [t("لم أعد ألاحظها", "Not detected"), t("نعم", "Yes"), t("تخطّ هذه المرحلة", "Skip this check")], c.presence)}
 ${c.presence === 1 ? group("strength", t("قوة الحضور", "Intensity"), [t("خفيفة", "Light"), t("واضحة", "Clear"), t("قوية", "Strong")], c.strength) + group("preference", t("تفضيلك", "Preference"), ratings.map(tr), c.preference) : ""}
 ${btn("wearClear", t("مسح تسجيل هذه العينة الآن", "Clear this entry"), "plain", c.presence < 0)}
 ${controls(r)}</div></div>`;
  }
  function rematchSetup(first: Round) {
    if (!first.data.locked || !first.order) return "";
    return `<section class="wearForm"><h2>${t("اختر عينتين لجولة جديدة", "Pick two scents to try again")}</h2><p>${t("ستُخلط الحروف من جديد. احفظ الجولة الأصلية قبل التحديث كي تظل المقارنة متاحة.", "The letters will be shuffled independently. Save the original round before reloading for comparison.")}</p>
 <fieldset><legend>${t("العينات", "Samples")}</legend>${first.order.map((id, i) => choice("wearPair:" + i, ui.shortName(id), pair.includes(i))).join("")}</fieldset>
 <fieldset><legend>${t("السياق الاختياري", "Optional context")}</legend>${contexts.map((c, i) => choice("wearContext:" + i, tr(c), context === i)).join("")}</fieldset>
 <div class="wearActions">${btn("wearAgain", t("ابدأ الجولة الثنائية", "Start rematch"), "primary", pair.length !== 2)}${btn("wearDismiss", t("إلغاء", "Cancel"))}</div></section>`;
  }
  function comparison(r: Round, i: number, j: number) {
    const first = rounds.get(r.data.source ?? "");
    if (!r.order || !first?.order) return "";
    const delta = compareRounds(first.data, first.order, r.data, r.order, i, j);
    return `<span>${delta ? t("سابقًا · ", "Previously · ") + tr(ratings[delta.from]) + " · " + (delta.to === delta.from ? t("لم يتغيّر", "Unchanged") : delta.to > delta.from ? t("تفضيل أعلى", "Liked more") : t("تفضيل أقل", "Liked less")) : t("لا تتوفر مقارنة", "Insufficient evidence")}</span>`;
  }
  function result(r: Round) {
    const { data: w, order } = r;
    if (!order || !w.locked) return "";
    const original = rounds.get(w.source ?? "");
    const comparable =
      !!original?.data.locked &&
      !!original.order &&
      order.every((id) => original.order!.includes(id));
    return `${w.source && !comparable ? "<p role='alert'>" + t("الجولة الأصلية أو مفتاحها غير متاح. لا يمكن المقارنة.", "Original round or key unavailable. Cannot compare.") + "</p>" : ""}<p>${t("الترتيب حسب التفضيل في كل مرحلة. لا تدخل الخانات الناقصة أو المتخطاة أو غير الملحوظة في الترتيب.", "Ranks use preferences at each check. Incomplete, skipped and undetected entries are not ranked.")}</p>
 <div class="wearResults">${order
   .map(
     (
       id,
       i,
     ) => `<article><div class="wearArt" style="--tone:${scents[id].color}">${ui.art(id)}<h2><bdi>${code(i)}</bdi> · ${ui.shortName(id)}</h2></div>
 ${w.cells[i]
   .map((c, j) => {
     const place = placement(w, i, j);
     const label =
       c.presence === 2
         ? t("تخطّيت", "Skipped")
         : c.presence === 0
           ? t("غير ملحوظة", "Not detected")
           : c.presence === -1
             ? t("فارغة", "No entry")
             : !place
               ? t("غير مكتملة", "Incomplete")
               : place.count === 1
                 ? t("تقييم وحيد", "Only rating")
                 : (place.tied ? t("تعادل · ", "Tie · ") : "") +
                   t("المركز ", "Rank ") +
                   num(place.rank) +
                   t(" من ", " of ") +
                   num(place.count);
     return `<div class="wearPoint"><b>${tr(times[j])}</b><strong>${label}</strong>${c.presence === 1 ? `<span>${[t("خفيفة", "Light"), t("واضحة", "Clear"), t("قوية", "Strong")][c.strength] ?? "—"} · ${ratings[c.preference] ? tr(ratings[c.preference]) : "—"}</span>` : ""}${comparable ? comparison(r, i, j) : ""}</div>`;
   })
   .join("")}
 ${choice("wearPick:" + i, w.pick === i ? t("اختياري", "My pick") : t("اختر العطر", "Choose this scent"), w.pick === i)}
 ${!w.source || comparable ? btn("wearLog:" + i, t("افتح المفكرة", "Open journal"), "under plain") : ""}</article>`,
   )
   .join("")}</div>
 ${w.source ? btn("wearReturn", t("العودة للعينة المختارة", "Return to chosen scent"), "primary", w.pick < 0) : btn("wearPrepare", t("جولة ثانية بعينتين", "Rematch two scents"), "primary")}
 ${controls(r)}${!w.source && history.state?.setup ? rematchSetup(r) : ""}`;
  }
  function revealPanel(r: Round) {
    const w = r.data;
    const available = w.cells.every((row) => row.some(complete));
    return `<div class="wearReveal">${
      prompt
        ? `<p>${r.prior ? t("سنحفظ القفل على هذا الجهاز قبل إظهار الأسماء.", "The lock will be saved on this device before reveal.") : t("هذه جولة مؤقتة حتى تختار حفظها.", "This round is temporary until you save it.")}</p><p>${t("سيظهر ترتيب الحروف وتُقفل هذه الجولة. الخانات الناقصة", "Reveal the letter key and lock this round. Missing entries")} · ${num(missing(w))}</p>${btn("wearConfirm", t("تأكيد الكشف", "Confirm reveal"), "primary")}${btn("wearCancel", t("إلغاء", "Cancel"), "plain")}`
        : `<p>${available ? t("يمكنك متابعة التسجيل أو كشف الأسماء وإنهاء الجولة.", "Keep logging or reveal the names to finish.") : t("سجّل ملاحظة مكتملة لكل حرف مرة على الأقل للكشف. التخطّي لا يُحتسب.", "Log each letter at least once to reveal. Skips do not count.")}</p>${btn("wearReview", t("مراجعة قبل الكشف", "Review before reveal"), "", !available)}`
    }</div>`;
  }
  function view() {
    ensureHistory();
    const r = current();
    const archive = path() === "wear/history";
    const historyLabel = t("سجل الجولات", "Round history");
    const head = `<div class="sectionTitle"><h1>${archive ? historyLabel : title()}</h1>${archive ? link("wear", title(), "under") : link("wear/history", historyLabel, "under")}</div>${warning()}`;
    if (archive) return head + list() + privacy();
    if (!r) return head + list() + privacy();
    if (!r.order)
      return (
        head +
        `<p role="alert">${t("مفتاح الحروف غير متاح. لا يمكن مطابقة العينات.", "Letter key unavailable. Samples cannot be matched.")}</p>`
      );
    return (
      head +
      `<p class="wearStamp"><bdi>${date(r.data.started)}</bdi> · <bdi>${r.data.id.slice(0, 6)}</bdi> ${r.data.context ? " · " + tr(contexts[r.data.context]) : ""}</p>` +
      (r.data.locked ? result(r) : rating(r) + revealPanel(r))
    );
  }
  function action(op: string, n: number) {
    if (op === "wearOpen") {
      const r = all()[n];
      if (r) enter(r);
      return;
    }
    const r = current();
    if (!r?.order) return;
    feedback = "";
    let focus = op + ":" + n;
    const w = r.data;
    if (op === "wearLog" && w.locked) {
      const ids = w.source ? rounds.get(w.source)?.order : r.order;
      if (ids?.includes(r.order[n])) ui.log(ids, r.order[n], phase);
      return;
    }
    if (op === "wearReturn" && w.locked && w.pick >= 0) {
      ui.returnTo(r.order[w.pick]);
      return;
    }
    if (op === "wearPick" && w.locked) {
      r.undo = structuredClone(w);
      w.pick = w.pick === n ? -1 : n;
      r.dirty = true;
      render('[data-do="' + focus + '"]');
      return;
    }
    if (op === "wearUndo" && w.locked && r.undo) {
      r.data = r.undo;
      r.undo = undefined;
      r.dirty = true;
      render('[data-do="wearPick:0"]');
      return;
    }
    if (
      w.locked &&
      !w.source &&
      [
        "wearPrepare",
        "wearPair",
        "wearContext",
        "wearDismiss",
        "wearAgain",
      ].includes(op)
    ) {
      if (op === "wearPrepare") {
        pair = [];
        context = 0;
      }
      if (op === "wearPair") {
        if (pair.includes(n)) pair = pair.filter((i) => i !== n);
        else if (pair.length < 2) pair.push(n);
        else {
          ui.announce(t("ألغِ اختيار عينة أولًا", "Deselect a sample first"));
          return;
        }
      }
      if (op === "wearContext") context = n;
      const setup = !["wearDismiss", "wearAgain"].includes(op);
      history.replaceState({ ...history.state, setup }, "");
      if (op === "wearAgain" && pair.length === 2) {
        const first = r.order;
        const created = {
          ...createWear(
            pair.map((i) => first[i]),
            Date.now(),
            w.id,
            context,
          ),
          prior: null,
          dirty: true,
        };
        rounds.set(created.data.id, created);
        enter(created);
        return;
      }
      render();
      const dest =
        op === "wearPrepare"
          ? "wearPair:0"
          : op === "wearDismiss"
            ? "wearPrepare"
            : focus;
      document.querySelector<HTMLElement>('[data-do="' + dest + '"]')?.focus();
      return;
    }
    if (op === "wearReview" || op === "wearCancel") {
      prompt = op === "wearReview";
      render(prompt ? '[data-do="wearConfirm"]' : '[data-do="wearReview"]');
      return;
    }
    if (
      op === "wearConfirm" &&
      prompt &&
      !w.locked &&
      w.cells.every((row) => row.some(complete))
    ) {
      const locked = { ...w, locked: true };
      if (r.prior) {
        try {
          r.prior = persistWear(localStorage, locked, r.order, r.prior);
        } catch (error) {
          prompt = false;
          feedback =
            error instanceof Error && error.message === "conflict"
              ? t(
                  "تغيّرت النسخة في نافذة أخرى. أوقفنا الكشف.",
                  "Another tab changed this round. Reveal blocked.",
                )
              : t(
                  "تعذّر حفظ القفل أو فُقد المفتاح. لم تُكشف الأسماء.",
                  "Cannot save the lock or read the key. Names remain hidden.",
                );
          render(".wearActions [role=status]");
          document
            .querySelector(".wearActions")
            ?.scrollIntoView({ block: "nearest" });
          return;
        }
      }
      r.data = locked;
      r.dirty = !r.prior;
      r.undo = undefined;
      prompt = false;
      render("main");
      window.scrollTo(0, 0);
      return;
    }
    prompt = false;
    if (op === "wearSave") {
      if (!r.dirty) return;
      try {
        r.prior = persistWear(localStorage, w, r.order, r.prior);
        r.dirty = false;
        feedback = t("حُفظت على هذا الجهاز", "Saved on this device");
      } catch (e) {
        feedback =
          e instanceof Error && e.message === "conflict"
            ? t(
                "تغيّرت النسخة في نافذة أخرى. لم تُستبدل.",
                "Another tab changed this round. Nothing overwritten.",
              )
            : t(
                "تعذّر الحفظ. احتفظ بالصفحة مفتوحة.",
                "Save failed. Keep this tab open.",
              );
      }
      focus = "";
    } else if (op === "wearPhase") phase = n;
    else if (op === "wearLetter") letter = n;
    else if (!w.locked) {
      if (op === "wearUndo" && r.undo) {
        r.data = r.undo;
        r.undo = undefined;
        focus = "wearLetter:" + letter;
      } else if (
        [
          "wearpresence",
          "wearstrength",
          "wearpreference",
          "wearClear",
        ].includes(op)
      ) {
        const old = w.cells[letter][phase];
        const next =
          op === "wearClear"
            ? blankReading()
            : editReading(w.cells[letter][phase], op.slice(4), n);
        if (
          old.presence === next.presence &&
          old.strength === next.strength &&
          old.preference === next.preference
        )
          return;
        r.undo = structuredClone(w);
        w.cells[letter][phase] = next;
        if (op === "wearClear") focus = "wearLetter:" + letter;
      } else return;
      r.dirty = true;
    }
    render(focus ? '[data-do="' + focus + '"]' : ".wearActions [role=status]");
  }
  return {
    entry,
    resume,
    view,
    start,
    action,
    reminder,
    reset() {
      rounds.clear();
      load();
      pair = [];
      context = 0;
      prompt = false;
      feedback = "";
    },
  };
}
