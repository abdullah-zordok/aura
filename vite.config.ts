import { parse } from "postcss";
import { defineConfig } from "vite";
import { navigationBar, opening } from "./opening.ts";

// Generate both locales with the same templates as client-side navigation.
// Only the home route mounts this markup. No user data enters the generated HTML.
function firstView() {
  // Arabic is ready to render. Comments mark the adjacent text nodes
  // for saved English visits, without adding elements to the layout.
  const t = (ar: string, en: string) => {
    if (!ar || !en || en.includes("--") || /[<>]/.test(ar + en))
      throw new Error("Opening translations must be plain text");
    return `<!--${en}-->${ar}<!---->`;
  };
  return (
    navigationBar(t, t("٠", "0")) +
    '<main tabindex="-1">' +
    opening(t).replaceAll(/g\d+-/g, "o-") +
    "</main>"
  )
    .replaceAll("<!----><", "<")
    .replaceAll(' class=""', "")
    // Keep quoted values before "/>" so the slash never joins an SVG value.
    .replace(/="([\w#.%:-]+)"(?=[ >])/g, "=$1");
}

// Take the opening rules from Vite's compiled CSS so asset hashes, responsive
// overrides and reduced-motion settings stay in sync with the full stylesheet.
function openingStyles(css: string) {
  const sheet = parse(css);
  const shell = /^(?:\*|:root|:focus-visible|body|main|header|nav|h[12]|p|a|button|small|\.(?:logo|crest|closetLink|hero|actions|visual|flacon|bottle|copy|stages|primary|plain|under))(?=\W|$)/;
  sheet.walkRules((rule) => {
    if (rule.parent?.type === "atrule" && rule.parent.name === "keyframes") return;
    // Keep only selectors present before hydration. Other scenes and the
    // cloud toolbar use the unchanged main sheet when the app takes over.
    const keep = rule.selectors.filter(s =>
      (shell.test(s) || s.includes(" header") || s.includes(" .visual")) &&
      !/\.(plant|layers|choices)\b|#labs-cloud|:disabled/.test(s),
    );
    if (keep.length) rule.selector = keep.join(",");
    else rule.remove();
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
        const openingHtml = `<template id="opening">${firstView()}</template>
        <script>if(location.pathname==="/"){
          const d=document,r=d.getElementById("app"),h=d.documentElement;
          let en=false;
          try{en=JSON.parse(localStorage.getItem("aura-v1"))?.en===true}catch{}
          const v=d.getElementById("opening").content;
          if(en){
            h.dir="ltr";h.lang="en";
            let w=d.createTreeWalker(v,128),n;
            while(n=w.nextNode())if(n.data)n.nextSibling.data=n.data;
          }
          r.dataset.opening=h.lang;
          r.replaceChildren(v);
          r.onclick=e=>{
            const b=e.target.closest("button[data-do]");
            if(b)r.dataset.pending=b.dataset.do;
          };
        }</script>
        ${style[0]}`.replace(/\n +/g, " ");
        return html.replace(style[0], () => head).replace("</body>", () => openingHtml + "</body>");
      },
    },
  ],
});
