import { bottle, plant } from "./art.ts";
import { scents } from "./domain.ts";

export const link = (path: string, label: string, c = "") =>
  `<a href="/${path}" class="${c}">${label}</a>`;
export const btn = (action: string, label: string, c = "", off = false) =>
  `<button type="button" data-do="${action}" class="${c}" ${off ? "disabled" : ""}>${label}</button>`;
export const choice = (a: string, l: string, on: boolean) =>
  `<button data-do="${a}" aria-pressed="${on}">${l}</button>`;

export const mark = (variant: string) =>
  `<img class="crest" src="/brand/${variant}.svg" alt="" width="36" height="36">`;

type Translator = (ar: string, eng: string) => string;
export function navigationBar(t: Translator, count: string) {
  const closetLink = () =>
    link(
      "wardrobe",
      `<svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45"><rect x="3" y="2" width="18" height="20" rx="2"/><path d="M3 17H21M6 17V10H11V17M7 10V7H10V10M14 17V8H18V17M15 8V5H17V8"/></svg><span>${t("خزانتي", "Wardrobe")}</span>`,
      "closetLink",
    );

  return `<header>${link("", mark("inverse") + "AURA", "logo")}<nav>${link("collection", t("العطور", "Collection"))}${link("finder", t("اكتشف عطرك", "Finder"))}${link("discovery", t("مجموعة العينات", "Discovery set"))}${link("gift", t("صمّم هدية", "Design a gift"))}</nav><div>${closetLink()}${btn("lang", t("EN", "عربي"), "plain")}${link("bag", `<svg width="20" height="23" viewBox="0 0 20 23" fill="none" stroke="currentColor"><path d="M2 7H18L19 22H1ZM6 9V5a4 4 0 0 1 8 0V9"/></svg> ${t("السلة", "Bag")} (${count})`)} </div></header>`;
}
export function opening(t: Translator, scene = 0, layer = 0, detail = "") {
  const tr = (s: string[]) => t(s[0], s[1]);
  const find = () =>
    link(
      "finder",
      t("اكتشف عطرك", "Find your scent") + " <span>↗</span>",
      "primary",
    );

  const titles = [
    t("ظلّ الغابة", "Forest shade"),
    t("قلب أخضر", "A green heart"),
    t("طبقات العطر", "Scent layers"),
  ];
  return `<section class="hero s${scene}"><div class="visual"><div class="flacon">${bottle(0)}</div>${scene ? plant(scene === 1 ? 1 : [0, 1, 2][layer]) : ""}</div>
 <div class="copy"><small>01 &nbsp; / &nbsp; EAU DE PARFUM</small><h1 lang="en">Sylve</h1><h2>${titles[scene]}</h2>
 ${scene === 2 ? detail : `<p>${scene ? detail : tr(scents[0].story)}</p><div class="actions">${find()}${link("fragrance/sylve", t("تسوّق", "Shop") + " Sylve", "under")}</div>`}</div>
 <div class="stages">${[
   ["الزجاج", "Glass"],
   ["القلب", "Heart"],
   ["المكوّنات", "Notes"],
 ]
   .map((a, i) =>
     choice("scene:" + i, "0" + (i + 1) + "　" + tr(a), scene === i),
   )
   .join("")}</div></section>`;
}
