import { parse } from "postcss";
import { defineConfig } from "vite";
import { navigationBar, opening } from "./opening.ts";

// Generate both locales with the same templates as client-side navigation.
// Only the home route mounts this markup. No user data enters the generated HTML.
function firstView(en: boolean) {
  const t = (ar: string, eng: string) => (en ? eng : ar);
  return (
    navigationBar(t, en ? "0" : "٠") +
    '<main tabindex="-1">' +
    opening(t).replaceAll(/g\d+-/g, "opening-") +
    "</main>"
  );
}

// Take the opening rules from Vite's compiled CSS so asset hashes, responsive
// overrides and reduced-motion settings stay in sync with the full stylesheet.
function openingStyles(css: string) {
  const sheet = parse(css);
  const shell = /^(?:\*|:root|:focus-visible|body|main|header|nav|h[12]|p|a|button|small|\.(?:logo|crest|closetLink|hero|actions|visual|flacon|bottle|copy|stages|primary|plain|under))(?=\W|$)/;
  sheet.walkRules((rule) => {
    if (rule.parent?.type === "atrule" && rule.parent.name === "keyframes") return;
    if (!rule.selectors.some(s => shell.test(s) || s.includes(" header") || s.includes(" .visual"))) rule.remove();
  });
  sheet.walkAtRules((rule) => {
    if (rule.name === "font-face") {
      if (!/-(?:latin|arabic-arabic)-(?:500|wght)-normal-/.test(rule.toString())) rule.remove();
    } else if (!rule.nodes?.length || (rule.name === "keyframes" && rule.params !== "come")) rule.remove();
  });
  return sheet.toString();
}

export default defineConfig({
  plugins: [
    {
      name: "aura-opening",
      apply: "build",
      transformIndexHtml(html, { bundle }) {
        const style = html.match(/<link rel="stylesheet"[^>]*href="\/([^"]+\.css)"[^>]*>/);
        const asset = style && bundle?.[style[1]];
        if (!style || asset?.type !== "asset" || typeof asset.source !== "string")
          throw Error("Missing AURA entry stylesheet");

        // Start fetching the full sheet in the head, but let the first scene
        // mount before that sheet blocks scripts. Keep the normal body link.
        const head = `<link rel="preload" as="style" href="/${style[1]}" crossorigin>
          <style>${openingStyles(asset.source)}</style>`;
        const openingHtml = `<template id="opening-ar">${firstView(false)}</template>
          <template id="opening-en">${firstView(true)}</template>
          <script>if(location.pathname==="/"){
          const root=document.getElementById("app");
          let english=false;
          try{english=JSON.parse(localStorage.getItem("aura-v1"))?.en===true}catch{}
          document.documentElement.dir=english?"ltr":"rtl";
          root.dataset.opening=document.documentElement.lang=english?"en":"ar";
          root.replaceChildren(document.getElementById("opening-"+root.dataset.opening).content);
          root.onclick=e=>{
            const button=e.target.closest("button[data-do]");
            if(button)root.dataset.pending=button.dataset.do;
          };
        }</script>
        ${style[0]}`;
        return html.replace(style[0], () => head).replace("</body>", () => openingHtml + "</body>");
      },
    },
  ],
});
