import { parseMl, limitMl, bundle, commitBundle } from "./volume.ts";
import { scents, type Item, type Line } from "./domain.ts";
import { plant, bottle } from "./art.ts";
import type { UI } from "./wear-ui.ts";

type Context = {
  app: HTMLElement;
  current: () => number;
  money: (v: number) => string;
  ml: (v: number) => string;
  esc: (text: string) => string;
  readonly draft: Item;
  readonly bag: Line[];
  switchLanguage: () => void;
  checkout: (next: Line[]) => void;
};

// One controller per product visit. Read the latest customisation on every quote.
export function createVolume(
  { t, num, btn, choice, shortName }: UI,
  ctx: Context,
) {
  const { app, current, money, ml, esc } = ctx;
  const volumeTitle = () => t("كم مل تحتاج؟", "How much do you need?");
  let requestedMl = "120",
    optionIndex = 0,
    approval: ReturnType<typeof bundle> | undefined;
  function volumeResults() {
    const { draft, bag } = ctx;
    const target = parseMl(requestedMl);
    if (!target)
      return (
        '<p class="volError" role="alert">' +
        t(
          "اكتب عددًا صحيحًا من ١ إلى ٥٬٠٠٠ مل.",
          "Enter a whole number from 1 to 5,000 ml.",
        ) +
        "</p>"
      );
    try {
      const data = bundle(draft, target, bag, optionIndex);
      const { plan, plans, rows, before, after } = data;
      const s = scents[current()];
      const extra = rows[0].price - s.sizes[rows[0].size].price;
      const plus = [
        draft.text.trim() ? t("النقش", "engraving") : "",
        draft.wrap ? t("التغليف", "wrap") : "",
        draft.card ? t("البطاقة", "card") : "",
      ]
        .filter(Boolean)
        .join(" + ");
      const choices =
        plans.length === 2 && !approval
          ? `<div class="volChoices">${plans.map((q, k) => choice("volPick:" + k, (k ? t("أقل فائض", "Least surplus") : t("أقل تكلفة", "Lowest cost")) + " · " + ml(q.volume) + " · " + money(q.cost), optionIndex === k)).join("")}</div>`
          : "";
      return `${choices}<div class="volBoard" style="--tone:${s.color}"><div class="volFigures" aria-hidden="true" dir="${t("rtl", "ltr")}">${plant(s.layers[1])}${rows.map((r) => `<div class="volGlass size${r.size}">${bottle(current(), r.size)}<bdi>${num(r.qty)} × ${ml(r.ml)}</bdi></div>`).join("")}</div>
 <div class="volSummary"><small>${optionIndex ? t("أقل فائض", "Least surplus") : t("أقل تكلفة", "Lowest cost")}</small><strong>${ml(plan.volume)}</strong>
 <span>${t("الفائض", "Surplus")} · ${ml(plan.volume - target)}</span><span>${t("عدد الزجاجات", "Bottles")} · ${num(plan.count)}</span></div></div>
 ${!s.sizes[1].available ? `<p>${t("سعة ١٠٠ مل غير متاحة. حُسبت زجاجات ٥٠ مل فقط.", "100 ml unavailable. Using 50 ml bottles only.")}</p>` : ""}
 <div class="volRows">${rows.map((r) => `<div><bdi>${num(r.qty)} × ${ml(r.ml)} · ${money(r.price)} ${t("للواحدة", "each")}</bdi><strong>${money(r.price * r.qty)}</strong></div>${r.existing ? `<small>${t("بعد الدمج مع السلة", "Merged quantity")} · ${ml(r.ml)} · <bdi>${num(r.existing)} + ${num(r.qty)} = ${num(r.existing + r.qty)}</bdi></small>` : ""}`).join("")}</div>
 <p class="volExtras">${extra ? t("يشمل سعر كل زجاجة ", "Each bottle includes ") + plus + " · " + money(extra) + t(" للواحدة. يتكرر التخصيص نفسه.", " each. Same details on every bottle.") : t("بدون إضافات", "No extras")} ${!approval ? btn("volEdit", t("تعديل التخصيص", "Edit details"), "plain") : ""}</p>
 <div class="volBill"><span>${t("تكلفة المجموعة", "Set total")}</span><strong>${money(plan.cost)}</strong></div>
 <div class="volDelta">${t("السلة قبل الإضافة", "Bag before")} ${money(before)} · ${t("بعدها", "After")} ${money(after)}</div>
 <div class="volButtons">${approval ? btn("volCancel", t("إلغاء", "Cancel")) + btn("volConfirm", t("تأكيد إضافة المجموعة", "Confirm add to bag"), "primary") : btn("volReview", t("مراجعة المجموعة", "Review bottles"), "primary")}</div>`;
    } catch {
      return volumeFailure();
    }
  }
  const volumeFailure = () =>
    '<p role="alert">' +
    t(
      "تعذّر التحقق. لم تتغير السلة. أعد اختيار الكمية.",
      "Could not verify. Bag unchanged. Choose the volume again.",
    ) +
    "</p>";
  function volumeDialog(focus = "volInput") {
    const modal = app.querySelector<HTMLDialogElement>("dialog")!;
    modal.className = "volModal";
    modal.removeAttribute("dir");
    modal.removeAttribute("lang");
    modal.innerHTML = `<div class="volHead"><h2 id="preview-title">${shortName(current())}</h2>${btn("volLang", t("EN", "عربي"), "plain")}${btn("volClose", t("إغلاق", "Close"))}</div>
 <label for="volInput">${approval ? t("تأكيد الكمية المطلوبة", "Confirm requested volume") : volumeTitle()} · ${ml(1)} – ${ml(limitMl)}</label>
 <div class="volControls"><input id="volInput" inputmode="numeric" dir="ltr" autocomplete="off" value="${esc(requestedMl)}" ${approval ? "readonly" : ""} aria-describedby="volInfo">${!approval ? [100, 120, 150].map((n) => btn("volPreset:" + n, ml(n))).join("") : ""}</div>
 <div id="volInfo" aria-live="polite">${volumeResults()}</div>`;
    if (!modal.open) modal.showModal();
    modal.onclose = () => {
      if (!modal.open && modal.classList.contains("volModal")) {
        approval = undefined;
        modal.innerHTML = "";
      }
    };
    modal
      .querySelector<HTMLElement>(
        focus === "volInput" ? "#volInput" : '[data-do="' + focus + '"]',
      )
      ?.focus();
  }
  function volumeAction(action: string, op: string, n: number) {
    const modal = app.querySelector<HTMLDialogElement>("dialog");
    if (current() < 0 || !modal) return;
    if (op === "volStart") {
      approval = undefined;
      optionIndex = 0;
      volumeDialog();
      return;
    }
    if (!modal.open || !modal.classList.contains("volModal")) return;
    try {
      switch (op) {
        case "volClose":
        case "volEdit":
          modal.close();
          if (op === "volEdit")
            app.querySelector<HTMLElement>("#gift")?.focus();
          return;
        case "volLang":
          ctx.switchLanguage();
          volumeDialog(action);
          return;
        case "volPreset":
          if (approval) return;
          requestedMl = String(n);
          optionIndex = 0;
          break;
        case "volPick":
          if (approval) return;
          optionIndex = n;
          break;
        case "volReview":
          approval = bundle(
            ctx.draft,
            parseMl(requestedMl)!,
            ctx.bag,
            optionIndex,
          );
          volumeDialog("volCancel");
          return;
        case "volCancel":
          approval = undefined;
          volumeDialog("volReview");
          return;
        case "volConfirm": {
          const approved = approval;
          if (!approved) return;
          approval = undefined;
          const next = commitBundle(
            ctx.draft,
            parseMl(requestedMl)!,
            ctx.bag,
            optionIndex,
            approved,
          );
          ctx.checkout(next);
          return;
        }
      }
      volumeDialog(action);
    } catch {
      approval = undefined;
      volumeDialog();
      app.querySelector("#volInfo")!.innerHTML = volumeFailure();
    }
  }

  return {
    action: volumeAction,
    input(value: string) {
      if (approval) return;
      requestedMl = value;
      optionIndex = 0;
      app.querySelector("#volInfo")!.innerHTML = volumeResults();
    },
  };
}
