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

export default defineConfig({
  plugins: [
    {
      name: "aura-opening",
      apply: "build",
      transformIndexHtml() {
        const views = JSON.stringify([
          firstView(false),
          firstView(true),
        ]).replaceAll("<", "\\u003c");
        return [
          {
            tag: "script",
            injectTo: "body",
            children: `if(location.pathname==="/"){
          const root=document.getElementById("app");
          let english=false;
          try{english=JSON.parse(localStorage.getItem("aura-v1"))?.en===true}catch{}
          document.documentElement.dir=english?"ltr":"rtl";
          root.dataset.opening=document.documentElement.lang=english?"en":"ar";
          root.innerHTML=${views}[+english];
          root.onclick=e=>{
            const button=e.target.closest("button[data-do]");
            if(button)root.dataset.pending=button.dataset.do;
          };
        }`,
          },
        ];
      },
    },
  ],
});
