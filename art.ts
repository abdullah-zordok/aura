import { scents } from "./domain.ts";
let count = 0;
export function bottle(id: number, size = 0, text = "", preview = false) {
  const s = scents[id],
    p = "g" + ++count + "-";
  const gradient = (name: string, colors: string, vertical = false) =>
    `<linearGradient id="@${name}" ${vertical ? 'x2="0" y2="1"' : ""}>${colors
      .split(" ")
      .map(
        (c, i, a) => `<stop offset="${i / (a.length - 1)}" stop-color="${c}"/>`,
      )
      .join("")}</linearGradient>`;
  const silhouettes = [
    "M128 135H272L326 194V452L298 490H102L74 452V194Z",
    "M154 134H246C255 185 380 173 380 332Q380 493 200 493T20 332C20 173 145 185 154 134Z",
    "M130 134H270L373 230L325 474L284 492H116L75 474L27 230Z",
    "M146 135H254Q344 135 344 225V444Q344 493 295 493H105Q56 493 56 444V225Q56 135 146 135Z",
    "M126 135H274Q342 152 350 216L307 489H93L50 216Q58 152 126 135Z",
    "M143 135H257Q272 190 319 209L328 453Q320 492 200 492T72 453L81 209Q128 190 143 135Z",
    "M121 135H279L361 207V423L286 490H114L39 423V207Z",
    "M124 135H276L316 215Q405 377 290 485H110Q-5 377 84 215Z",
    "M150 135H250L308 169V196L334 220V471L314 490H86L66 471V220L92 196V169Z",
    "M132 135H268Q384 181 363 320L328 470Q200 516 72 470L37 320Q16 181 132 135Z",
    "M143 135H257C258 201 369 179 369 326C369 465 266 492 200 492C134 492 31 465 31 326C31 179 142 201 143 135Z",
    "M114 135H286L370 290L308 488H92L30 290Z",
  ];
  const shape = silhouettes[id - 4];
  const cap =
    [1, 0.62, 1.2, 0.84, 0.68, 1.12, 0.96, 0.55, 0.76, 1.17, 0.64, 0.93][
      id - 4
    ] || 1;
  return (
    `<svg aria-hidden="true" class="bottle" viewBox="0 0 400 510" xmlns="http://www.w3.org/2000/svg">
 <defs>
 ${gradient("silver", "#081511 #90a09e #f8fafb #839594 #31413d #0a1210 #586966 #e0e8e9 #273631")}
 ${gradient("edge", "#091613 #f0fcff #496c63 #0d1d19 #020b09 #11362d #97d4c6 #0c211a #91aaa4 #000")}
 ${gradient("liquid", s.color + " #09251e #061512 #091310 #010806 " + s.color, true)}
 ${gradient("cap", "#030806 #192622 #475851 #1b2a24 #0a110f #030705 #0a120e #273631 #040805")}
 ${gradient("shine", "#fff #9ccdc4 #010907 #000 #000 #000 #709893 #fff")}
 <pattern id="@rib" width="4" height="1" patternUnits="userSpaceOnUse"><rect width="1.7" height="1" fill="#000" opacity=".7"/><rect x="2" width=".65" height="1" fill="#fff" opacity=".24"/></pattern>
 <radialGradient id="@light"><stop stop-color="${s.color}"/><stop offset="1" stop-color="${s.color}" stop-opacity="0"/></radialGradient>
 </defs>
 <g fill="url(#@silver)"><rect x="154" y="98" width="92" height="62" rx="7"/><rect x="145" y="122" width="110" height="14" rx="3" stroke="#04100b"/></g>
 <g transform="translate(200 0) scale(${cap} 1) translate(-200 0)"><rect x="101" y="14" width="198" height="101" rx="10" fill="url(#@cap)" stroke="#64706c"/>
 <rect x="104" y="18" width="192" height="93" rx="5" fill="url(#@rib)"/>
 <path d="M106 18H294M109 111H291" stroke="url(#@silver)" stroke-width="2"/>
 </g>
 ${
   shape
     ? `<defs><clipPath id="@cut"><path d="${shape}"/></clipPath></defs><g clip-path="url(#@cut)"><path d="${shape}" fill="url(#@liquid)"/><path d="${shape}" fill="url(#@shine)" opacity=".22"/><ellipse cx="200" cy="430" rx="176" ry="80" fill="url(#@light)"/><path d="${shape}" fill="none" stroke="url(#@silver)" stroke-width="19"/><path d="${shape}" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="4"/><path d="${shape}" transform="translate(14 22) scale(.93)" fill="none" stroke="url(#@shine)" stroke-width="4"/><path d="M50 147L142 142L70 452Z M335 142L314 482L378 164Z" fill="white" opacity=".13"/>${id === 6 ? '<path d="M24 230H376L200 490Z" fill="none" stroke="#fff4" stroke-width="3"/>' : ""}</g>`
     : `<rect x="32" y="136" width="336" height="358" rx="26" fill="url(#@edge)" stroke="#a0bcb3"/>
 <rect x="40" y="139" width="320" height="351" rx="22" fill="url(#@liquid)" stroke="url(#@silver)" stroke-width="4"/>
 <rect x="55" y="151" width="290" height="317" rx="24" fill="#000" opacity=".56"/>
 <ellipse cx="199" cy="418" rx="150" ry="63" fill="url(#@light)" opacity=".72"/>
 <rect x="49" y="146" width="302" height="329" rx="19" fill="url(#@shine)" opacity=".16" stroke="white"/>
 <path d="M49 166Q50 137 98 144H301Q340 141 350 165Q328 152 308 156H83Q62 156 49 166 M43 468Q83 481 200 479T357 468Q359 492 329 488H66Q44 491 43 468" fill="url(#@silver)" opacity=".8"/>
 <path d="M42 168V453M356 171V450M61 162H333M72 470H320" stroke="url(#@silver)" stroke-width="2"/>
 <path d="M52 158V442L60 181L175 151Z" fill="white" opacity=".28"/>
 `
 }
 <g text-anchor="middle" direction="ltr" fill="#f8fafb" font-family="Cormorant Garamond,serif">
 <text x="206" y="283" font-size="58" letter-spacing="12">AURA</text>
 <text x="203" y="327" font-size="19" letter-spacing="6">${s.id.toUpperCase()}</text>
 ${id >= 12 ? `<path d="M135 212H265 M155 375H245" stroke="white" opacity=".66"/><text x="200" y="358" direction="rtl" font-family="Noto Sans Arabic Variable, sans-serif" font-size="21">${s.ar}</text>` : ""}
 <text x="200" y="435" font-family="Arial" font-size="9" letter-spacing="2">EAU DE PARFUM  ·  ${size ? 100 : 50} ML</text>
 </g></svg>`.replaceAll("@", p) +
    (preview ? `<bdi class="engrave" dir="auto">${text}</bdi>` : "")
  );
}
export function plant(n: number) {
  if (n >= 21) {
    const forms = [
      '<path d="M0 129V-130" stroke="#8b5028" stroke-width="10"/>' +
        Array.from(
          { length: 17 },
          (_, i) =>
            `<path d="M0 ${119 - i * 13}l${96 - 4 * i} -78 M0 ${119 - i * 13}l-${96 - 4 * i} -78" stroke="#24825b" stroke-width="7"/>`,
        ).join(""),
      [-36, 0, 36]
        .map(
          (r) =>
            `<path transform="rotate(${r} 0 102)" d="M0 112Q-52 38 -23 -19T-28 -151Q57 -88 21 -12T0 112" fill="#127e76" stroke="#73cabc" stroke-width="3"/>`,
        )
        .join(""),
      '<path d="M0 -70Q81 -47 111 61Q118 142 0 145Q-118 142 -111 61Q-81 -47 0 -70" fill="#94b64c"/><path d="M0 -65L23 -126" stroke="#694224" stroke-width="9"/><path d="M16 -98Q-64 -185 -87 -105Q-41 -76 16 -98" fill="#288043"/>',
      [-55, -10, 47]
        .map(
          (r) =>
            `<rect transform="rotate(${r})" x="-43" y="-128" width="86" height="239" rx="40" fill="#c27828" stroke="#804117" stroke-width="4"/>`,
        )
        .join(""),
    ];
    return (
      '<svg class="plant" aria-hidden="true" viewBox="-180 -180 360 360">' +
      forms[n - 21] +
      "</svg>"
    );
  }
  if (n >= 16) {
    const motifs = [
      '<path d="M0 0Q-76 -73 0 -152Q76 -73 0 0" fill="#158557" stroke="#8de5b8"/><path d="M0 0V-144M0 -50L-27 -92M0 -50L27 -92M0 -90L-19 -119M0 -90L19 -119" stroke="#b1e3b3" fill="none" stroke-width="2"/>',
      '<path d="M0 0Q-68 -84 29 -158Q52 -68 0 0" fill="#386e2b" stroke="#a9d783"/><path d="M0 0Q0 -70 27 -155" stroke="#afdc8b" fill="none" stroke-width="3"/>',
      '<circle r="36" fill="#171d1b" stroke="#77817e"/><path d="M-24 15Q-40 -22 -7 -27L2 -15L20 -23Q33 1 16 17L-3 9Z" fill="#393e3a"/><path d="M-25 2L-15 -14L-2 -20" stroke="#b8c4c7" fill="none" stroke-width="4"/>',
      '<path d="M0 40Q-63 -44 13 -142L28 -135Q-46 -47 0 40" fill="#c93117" stroke="#ff592a" stroke-width="2"/>',
      '<path d="M-43 10L-30 -32L10 -47L45 -10L22 37L-20 33Z" fill="#984421" stroke="#c46335"/><path d="M-30 -32L17 -13L-20 33L-43 10Z" fill="#bb5930"/><path d="M10 -47L17 -13L45 -10" fill="#e48247"/>',
    ][n - 16];
    const count = [6, 7, 11, 23, 8][n - 16];
    return `<svg class="plant" aria-hidden="true" viewBox="-180 -180 360 360">${Array.from({ length: count }, (_, i) => `<g transform="rotate(${i * 137.5}) translate(0 ${n === 18 || n === 20 ? -10 * i : 0}) scale(${1 - (i % 4) * 0.07})">${motifs}</g>`).join("")}</svg>`;
  }
  if (n >= 12) {
    const motif = [
      '<ellipse rx="27" ry="67" fill="#4f7434" stroke="#98c176"/><path d="M0 -65Q-32 0 0 65Q32 0 0 -65M0 -65V65" stroke="#a6c574" fill="none"/>',
      '<path d="M0 0L-36 -107Q0 -120 36 -107Z" fill="#c73413" stroke="#f8fafb" stroke-width="3"/><path d="M0 -10V-103M0 -15L20 -94M0 -20L-18 -90" stroke="#f47b36" stroke-width="6"/>',
      '<path d="M0 0 Q-126 -117 -20 -149 Q49 -172 58 -95 Q65 -46 0 0" fill="#ab1133" stroke="#f04450"/><path d="M0 0Q-45 -80 -17 -141M0 0L34 -115M0 0L0 -120" fill="none" stroke="#ef465b"/>',
      '<circle r="43" fill="#124652" stroke="#b8c4c7"/><circle cx="-17" cy="-18" r="12" fill="#ffffff44"/><path d="M-10 0L0 10L10 -8L-8 -6Z" fill="#071916"/>',
    ][n - 12];
    return `<svg class="plant" aria-hidden="true" viewBox="-180 -180 360 360">${n === 13 ? '<circle r="123" fill="#e35417"/>' : ""}${Array.from({ length: n === 13 ? 10 : 8 }, (_, i) => `<g transform="rotate(${i * (n === 13 ? 36 : 45)}) translate(0 ${n === 12 ? -72 : n === 15 ? -86 : 0})">${motif}</g>`).join("")}${n === 14 ? '<circle r="25" fill="#580c1c"/>' : n === 15 ? motif : ""}</svg>`;
  }
  const vein = Array.from(
    { length: 18 },
    (_, i) =>
      `<path d="M0 ${-i * 7}q${28 - i} -8 ${Math.sin((i + 1) * 0.155) * 45} -32" fill="none" stroke="#b8c4c7" opacity=".32"/>`,
  ).join("");
  const leaf = `<path d="M0 0Q-80 -78 0 -154Q80 -78 0 0" fill="#00543b" stroke="#89ab9d"/>${vein}<g transform="scale(-1 1)">${vein}</g><path d="M0 0V-154" stroke="#b8c4c7"/>`;
  if (n === 9)
    return `<svg class="plant" aria-hidden="true" viewBox="-180 -180 360 360">${Array.from({ length: 22 }, (_, i) => `<g transform="rotate(${i * 137}) translate(0 ${i * 6}) scale(${1 - i * 0.025})"><path d="M-28 -22L0 -36L32 -14L26 20L-7 34L-30 15Z" fill="#b8c4c7" stroke="#6c928a"/><path d="M-28 -22L0 -36L32 -14L-4 1Z" fill="#f8fafb"/><path d="M-4 1L32 -14L26 20L-7 34Z" fill="#7e9d98"/></g>`).join("")}</svg>`;
  if (n === 2 || n === 8)
    return `<svg class="plant" aria-hidden="true" viewBox="-180 -180 360 360"><g transform="rotate(-29)">${[-68, 65, 0].map((x, i) => `<g transform="translate(${x} ${i === 2 ? 20 : -12}) rotate(${[10, -18, 0][i]})"><path d="M-32 95V-108Q0 -128 32 -108V95Z" fill="${n === 2 ? "#62392c" : "#834335"}" stroke="#48251e"/>${Array.from({ length: 22 }, (_, j) => `<path d="M${j * 2.85 - 30} -108q${(j % 6) - 3} 60 0 100t0 105" fill="none" stroke="${j % 3 ? "#281711" : "#c97751"}" opacity=".65" stroke-width="${(j % 4) * 0.65}"/>`).join("")}<ellipse cy="96" rx="32" ry="16" fill="#a75f44"/>${[3, 7, 11, 15].map((r) => `<ellipse cy="96" rx="${r * 2}" ry="${r}" fill="none" stroke="#4d291b"/>`).join("")}</g>`).join("")}</g></svg>`;
  const floral = [4, 6, 7].includes(n),
    wood = [2, 8, 11].includes(n);
  return `<svg class="plant" aria-hidden="true" viewBox="-180 -180 360 360">${Array.from({ length: floral ? 20 : 9 }, (_, i) => `<g transform="rotate(${i * 137 + n * 31}) scale(${1 - i * 0.032})">${floral ? `<ellipse cy="-65" rx="51" ry="88" fill="${n === 6 ? "#97273a" : "#d3e1e2"}" stroke="#f8fafb"/>` : wood ? `<path d="M-30 -149L15 -160L23 -8L-12 32Z" fill="#463430" stroke="#b8c4c7"/>` : leaf}</g>`).join("")}${[0, 3].includes(n) ? `<circle r="84" fill="#689935" stroke="white" stroke-width="5"/>${Array.from({ length: 10 }, (_, i) => `<path transform="rotate(${i * 36})" d="M0 0V80" stroke="white" stroke-width="3"/>`).join("")}` : ""}</svg>`;
}
