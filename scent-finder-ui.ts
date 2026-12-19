import "./scent-finder.css";
import { families, notes, scents } from "./domain.ts";
import {
  initial,
  searchKey,
  decodeSearch,
  encodeSearch,
  findScents,
  type Search,
} from "./scent-finder.ts";
import type { UI } from "./wear-ui.ts";

export function createFinder(ui: UI) {
  const { btn, t, tr, num, link, render, shortName, announce } = ui;
  let query = initial(),
    saved: Search | null = null,
    snapshot: string | null = null;
  let state: "idle" | "saved" | "error" | "corrupt" | "conflict" = "idle";
  let confirm = false;
  function read() {
    saved = null;
    try {
      snapshot = localStorage.getItem(searchKey);
      saved = decodeSearch(snapshot);
      state = "idle";
    } catch {
      state = snapshot ? "corrupt" : "error";
    }
  }
  function enter() {
    const slug = new URLSearchParams(location.search).get("from");
    const id = scents.findIndex((s) => s.id.toLowerCase() === slug);
    read();
    confirm = false;
    let draft = null;
    try {
      draft = decodeSearch(history.state?.scentQuery ?? null);
    } catch {
      /* Ignore obsolete history. */
    }
    query = draft ?? (id >= 0 ? initial(id) : (saved ?? initial()));
  }
  enter();
  function persist() {
    try {
      const raw = localStorage.getItem(searchKey);
      if (snapshot !== raw) {
        read();
        if (saved || raw === null) state = "conflict";
        confirm = false;
        return;
      }
      if (raw && !confirm) {
        confirm = true;
        return;
      }
      const next = encodeSearch(query);
      localStorage.setItem(searchKey, next);
      saved = query;
      snapshot = next;
      state = "saved";
    } catch {
      state = "error";
    }
    confirm = false;
  }
  const stage = (k: number) =>
    tr(
      [
        ["المقدّمة", "Top"],
        ["القلب", "Heart"],
        ["القاعدة", "Base"],
      ][k],
    );
  function filters() {
    const { base, keep, omit } = query;
    const s = scents[base];
    return `<div class="sfControls">
      <div class="sfBase" style="--tone:${s.color}">
        <div class="sfVessel" data-art="${base}" data-flacon></div>
        <label>${t("العطر المرجعي", "Reference scent")}
        <select id="sfBase" data-sf="base">${scents.map((v, i) => `<option value="${i}" ${i === base ? "selected" : ""}>${shortName(i)} · ${tr(families[v.family])}</option>`).join("")}</select></label>
      </div>
      <div class="sfFilters">
      <fieldset><legend>${t("نوتة أريد الاحتفاظ بها", "Keep a note")}</legend>
      <div>${[-1, ...s.layers].map((n, k) => `<button data-do="sfKeep:${n}" aria-pressed="${n === keep}" ${n >= 0 && n === omit ? "disabled" : ""}>${k ? `<span>${stage(k - 1)}</span>${tr(notes[n])}` : t("أي نوتة", "Any")}</button>`).join("")}</div></fieldset>
      <label>${t("استبعاد نوتة", "Exclude a note")}<select id="sfOmit" data-sf="omit">
        <option value="-1">${t("دون استبعاد", "None")}</option>
        ${notes.map((a, i) => `<option value="${i}" ${i === omit ? "selected" : ""} ${i === keep ? "disabled" : ""}>${tr(a)}</option>`).join("")}
      </select></label>
      </div></div>`;
  }
  function savedBar() {
    const same = saved && encodeSearch(saved) === encodeSearch(query);
    const message =
      state === "error"
        ? t(
            "تعذّر الحفظ على الجهاز. بحثك متاح في هذه الصفحة.",
            "Storage unavailable. Your current search remains here.",
          )
        : state === "corrupt"
          ? t(
              "تعذّرت قراءة البحث السابق. يمكنك استبداله بتأكيد.",
              "Saved search unreadable. Confirm to replace it.",
            )
          : state === "conflict"
            ? t(
                "تغيّر الحفظ في نافذة أخرى. أبقينا بحثك الحالي.",
                "Another tab changed the saved search. Your current filters are unchanged.",
              )
            : same
              ? t("محفوظ على هذا الجهاز", "Saved on this device")
              : t("بحث واحد على هذا الجهاز", "One saved search on this device");
    return `<div class="sfBar">${
      confirm
        ? `<span>${t("استبدال البحث المحفوظ؟", "Replace the saved search?")}</span>${btn("sfSave", t("تأكيد الاستبدال", "Confirm replacement"), "primary")}${btn("sfCancel", t("إلغاء", "Cancel"))}`
        : `${btn("sfSave", same ? t("محفوظ", "Saved") : t("حفظ البحث", "Save search"), "primary", !!same)}${saved && !same ? btn("sfRestore", t("فتح", "Load") + " · " + shortName(saved.base)) : ""}<span role="status">${message}</span>`
    }
      ${btn("sfReset", t("مسح القيود", "Clear filters"), "plain", query.keep < 0 && query.omit < 0)}
    </div>`;
  }
  function view() {
    const rows = findScents(query),
      s = scents[query.base];
    const list = (ids: number[]) =>
      ids.map((n) => tr(notes[n])).join(t("، ", ", "));
    const results = rows
      .map((row, k) => {
        const alt = scents[row.id],
          href = "fragrance/" + alt.id.toLowerCase();
        const why = [
          row.same
            ? t("من العائلة نفسها", "Same family")
            : tr(families[alt.family]),
          row.shared.length
            ? t("يشتركان في ", "Shares ") + list(row.shared)
            : t("النوتات الثلاث مختلفة", "All three notes differ"),
        ];
        return `<article data-result="${row.id}">
        <a href="/${href}" class="sfArt" style="--tone:${alt.color}" aria-label="${shortName(row.id)}">
          <span aria-hidden="true" dir="ltr">0${k + 1}</span>
          <div data-art="${row.id}" data-flacon></div>
        </a>
        <div class="sfDetail">
          <h3>${shortName(row.id)}</h3>
          <p>${why.join(" · ")}</p>
          <dl>${s.layers
            .map(
              (
                n,
                i,
              ) => `<div class="${n === alt.layers[i] ? "sfMatch" : ""}"><dt>${stage(i)}</dt>
            <dd>${n === alt.layers[i] ? tr(notes[n]) + " ✓" : tr(notes[n]) + ' <span aria-hidden="true">' + t("←", "→") + '</span><span class="sr">' + t(" إلى ", " to ") + "</span> " + tr(notes[alt.layers[i]])}</dd>
          </div>`,
            )
            .join("")}</dl>
          ${link(href, t("بطاقة العطر", "View scent"), "under")}
        </div></article>`;
      })
      .join("");
    return `<section id="scentFinder"><div class="sectionTitle"><h1>${t("بدائل العطور", "Scent finder")}</h1>${link("collection", t("مجموعة العطور", "Collection"), "under")}</div>
      ${filters()}${savedBar()}
      <div class="sfSummary"><h2 tabindex="-1" id="sfCount">${t("بدائل ", "Alternatives to ")}${shortName(query.base)} · ${num(rows.length)}</h2>
      <p>${t("نرتّب حسب النوتات المشتركة، ثم تطابق مرحلتها، ثم العائلة.", "Ranked by shared notes, then their stage, then family.")}</p></div>
      <div id="scentResults">${results || `<div class="sfEmpty"><h3>${t("لا عطر يطابق هذه القيود", "No scents match these filters")}</h3><p>${t("جرّب نوتة أخرى أو ألغِ الاستبعاد.", "Choose a different note or remove the exclusion.")}</p>${btn("sfReset", t("عرض كل البدائل", "Show all alternatives"), "primary")}</div>`}</div>
      <p class="sfHint">${t("الاستبعاد حسب الذوق فقط ولا يضمن السلامة من الحساسية.", "Exclusions reflect taste only and do not guarantee allergy safety.")}</p>
    </section>`;
  }
  function action(op: string, n: number) {
    let focus = '[data-do="' + op + '"]';
    if (op === "sfSave") persist();
    else if (op === "sfCancel") {
      confirm = false;
      focus = '[data-do="sfSave"]';
    } else {
      confirm = false;
      if (state === "saved") state = "idle";
      if (op === "base") {
        query = initial(n);
        focus = "#sfBase";
      }
      if (op === "omit" && (n === -1 || n !== query.keep)) {
        query = { ...query, omit: n };
        focus = "#sfOmit";
      }
      if (op === "sfKeep" && (n === -1 || n !== query.omit)) {
        query = { ...query, keep: n };
        focus = '[data-do="sfKeep:' + n + '"]';
      }
      if (op === "sfReset") {
        query = initial(query.base);
        focus = "#sfCount";
      }
      if (op === "sfRestore") {
        read();
        if (saved) query = saved;
        focus = "#sfBase";
      }
    }
    history.replaceState(
      { ...history.state, scentQuery: encodeSearch(query) },
      "",
    );
    if (state === "saved" || state === "conflict") focus = "#sfCount";
    render(focus);
    const count = document.querySelector<HTMLElement>("#sfCount")!;
    if (focus === "#sfBase")
      document.querySelector("#sfBase")?.scrollIntoView({ block: "nearest" });
    announce(
      count.textContent! +
        " · " +
        (document.querySelector(".sfBar [role=status]")?.textContent ?? ""),
    );
  }
  return { enter, view, action };
}
