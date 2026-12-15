import { letters, scents, type Item } from "./domain.ts";
import { bottle, plant } from "./art.ts";
export function giftFace(
  i: Item,
  open: boolean,
  message: boolean,
  engrave: boolean,
) {
  return {
    ids: i.ids.slice(),
    size: i.size,
    open,
    ribbon: i.ribbon,
    card: i.card,
    message:
      message && i.card ? letters(i.message.trim()).slice(0, 80).join("") : "",
    text:
      open && engrave && i.ids.length === 1
        ? letters(i.text.trim()).slice(0, 14).join("")
        : "",
  };
}
export type Face = ReturnType<typeof giftFace>;
export const fileName = (open: boolean) =>
  open ? "AURA-open.png" : "AURA-wrapped.png";
export function wrapMessage(
  message: string,
  width: (s: string) => number,
  max: number,
) {
  const lines: string[] = [];
  for (const paragraph of message.split(/\r?\n/)) {
    let line = "";
    for (const part of paragraph.split(/(\s+)/)) {
      if (!part) continue;
      if (width(line + part) > max && line.trim()) {
        lines.push(line.trim());
        line = "";
      }
      for (const g of letters(part)) {
        if (width(line + g) > max && line) {
          lines.push(line.trim());
          line = "";
        }
        line += g;
      }
    }
    if (line.trim()) lines.push(line.trim());
  }
  return lines;
}
async function picture(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}
function svg(markup: string) {
  const xml = markup.replace(
    "<svg ",
    '<svg width="1600" height="2040" preserveAspectRatio="none" ' +
      (markup.includes("xmlns=") ? "" : 'xmlns="http://www.w3.org/2000/svg" '),
  );
  return picture("data:image/svg+xml;charset=utf-8," + encodeURIComponent(xml));
}
export async function drawGift(
  canvas: HTMLCanvasElement,
  f: Face,
  en: boolean,
) {
  const first = scents[f.ids[0]],
    set = f.ids.length === 3;
  const [crest, botanic, glass] = await Promise.all([
    picture("/brand/inverse.svg"),
    svg(plant(first.layers[1])),
    f.open && !set ? svg(bottle(first.index, f.size)) : null,
    document.fonts.load('500 54px "Cormorant Garamond"', "AURA"),
    document.fonts.load('400 32px "Noto Sans Arabic Variable"', "أهلاً ABC"),
    document.fonts.ready,
  ]);
  canvas.width = 1600;
  canvas.height = 2000;
  const c = canvas.getContext("2d")!;
  c.scale(2, 2);
  const light = "#f8fafb",
    dark = "#071d18",
    silk = ["#008e65", "#b8c4c7", "#ba283a"][f.ribbon];
  const rect = (
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    color: string | CanvasGradient,
  ) => {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fillStyle = color;
    c.fill();
  };
  const ramp = (
    x: number,
    y: number,
    w: number,
    h: number,
    colors: string[],
  ) => {
    const g = c.createLinearGradient(x, y, x + w, y + h);
    colors.forEach((color, k) =>
      g.addColorStop(k / (colors.length - 1), color),
    );
    return g;
  };
  const shadow = (blur = 26, y = 18) => {
    c.shadowColor = "#0009";
    c.shadowBlur = blur * 2;
    c.shadowOffsetY = y * 2;
  };
  const label = (
    s: string,
    x: number,
    y: number,
    size: number,
    color = light,
    max = 700,
    serif = false,
  ) => {
    c.save();
    c.font = serif
      ? "500 " + size + 'px "Cormorant Garamond",serif'
      : "400 " + size + 'px "Noto Sans Arabic Variable",sans-serif';
    c.direction = /^[^a-zA-Z\p{Script=Arabic}]*\p{Script=Arabic}/u.test(s)
      ? "rtl"
      : "ltr";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = color;
    c.fillText(s, x, y, max);
    c.restore();
  };
  const bg = c.createRadialGradient(380, 390, 40, 400, 390, 700);
  bg.addColorStop(0, "#27755e");
  bg.addColorStop(0.6, "#063c31");
  bg.addColorStop(1, "#031813");
  rect(0, 0, 800, 1000, 0, bg);
  c.save();
  c.globalAlpha = 0.26;
  c.drawImage(botanic, -180, 92, 450, 450);
  c.drawImage(botanic, 540, 442, 420, 420);
  c.restore();
  c.strokeStyle = "#b8e6d558";
  c.lineWidth = 1.5;
  c.strokeRect(22, 22, 756, 956);
  c.save();
  c.beginPath();
  c.rect(0, 0, 273, 1000);
  c.rect(527, 0, 273, 1000);
  c.clip();
  for (const r of [284, 302, 358]) {
    c.beginPath();
    c.arc(400, 425, r, 0, Math.PI * 2);
    c.stroke();
  }
  c.restore();
  c.drawImage(crest, 365, 38, 70, 70);
  label("A U R A", 400, 140, 44, light, 440, true);
  const satin = (
    x: number,
    y: number,
    w: number,
    h: number,
    vertical: boolean,
  ) => {
    rect(
      x,
      y,
      w,
      h,
      0,
      ramp(x, y, vertical ? w : 0, vertical ? 0 : h, [
        "#142d29",
        silk,
        silk,
        "#e8ffff",
        silk,
        "#1b2b28",
      ]),
    );
    rect(x + 2, y + 2, w - 4, h - 4, 0, silk + "8c");
  };
  c.save();
  shadow();
  rect(
    156,
    200,
    488,
    488,
    20,
    ramp(156, 200, 488, 488, ["#0d4b3e", "#001410", "#135341"]),
  );
  c.restore();
  if (!f.open) {
    rect(
      152,
      186,
      496,
      490,
      16,
      ramp(152, 186, 496, 490, ["#237761", "#064137", "#02261d"]),
    );
    c.strokeStyle = "#acd5c885";
    c.strokeRect(170, 204, 460, 454);
    label("A U R A", 465, 310, 52, light, 330, true);
    satin(152, 410, 496, 62, false);
    satin(257, 186, 58, 490, true);
    c.save();
    c.translate(284, 440);
    c.rotate(-0.25);
    for (const flip of [-1, 1]) {
      c.save();
      c.scale(flip, 1);
      shadow(9, 7);
      const loop = new Path2D(
        "M0 0 Q123 -122 124 -33 Q147 43 0 8 L64 113 L30 98 L8 124 Z",
      );
      c.fillStyle = ramp(0, -68, 35, 152, [
        silk,
        "#f1fafb",
        silk,
        "#152523",
        silk,
      ]);
      c.fill(loop);
      c.restore();
    }
    rect(-24, -26, 50, 54, 10, ramp(-24, 0, 50, 0, [silk, "#ecffff", silk]));
    c.restore();
  } else {
    rect(
      169,
      213,
      462,
      456,
      12,
      ramp(169, 213, 462, 456, ["#031411", "#12503f", "#021310"]),
    );
    satin(169, 633, 462, 16, false);
    if (glass) {
      const w = f.size ? 346 : 316,
        h = (w * 510) / 400,
        y = 425 - h / 2;
      c.save();
      shadow(16, 10);
      c.drawImage(glass, 400 - w / 2, y, w, h);
      c.restore();
      if (f.text) label(f.text, 400, y + h * 0.768, 19, light, w * 0.56);
    } else
      f.ids.forEach((id, k) => {
        const s = scents[id],
          x = 400 + (en ? 1 : -1) * (k - 1) * 145;
        rect(x - 48, 254, 96, 288, 44, "#001410");
        rect(
          x - 35,
          310,
          70,
          222,
          17,
          ramp(x - 35, 0, 70, 0, [
            "#052922",
            s.color,
            "#caede6",
            s.color,
            "#062c22",
          ]),
        );
        rect(x - 33, 340, 66, 170, 8, s.color + "dd");
        rect(
          x - 37,
          267,
          74,
          63,
          8,
          ramp(x - 37, 0, 74, 0, ["#031511", "#81928d", "#0a201b", "#030806"]),
        );
        rect(x - 36, 324, 72, 9, 1, "#c4dddd");
        rect(x - 33, 392, 66, 80, 2, "#06261edf");
        label("AURA", x, 416, 17, light, 56, true);
        label("2 ml", x, 448, 13);
        label(en ? s.id : s.ar, x, 582, en ? 31 : 25, light, 132, en);
      });
  }
  label(
    !f.open
      ? en
        ? "A gift for you"
        : "هدية لك"
      : set
        ? en
          ? "Discovery set"
          : "مجموعة العيّنات"
        : (en ? first.id : first.ar) +
          "  ·  " +
          (f.size ? 100 : 50) +
          (en ? " ml" : " مل"),
    400,
    735,
    en ? 44 : 35,
    light,
    640,
    en,
  );
  if (f.card) {
    const ink = f.card === 1 ? dark : light;
    c.save();
    shadow(18, 9);
    rect(72, 790, 656, 154, 6, f.card === 1 ? light : "#10221b");
    c.restore();
    c.strokeStyle = f.card === 1 ? "#08634c60" : "#d8f6f75e";
    c.strokeRect(82, 800, 636, 134);
    const copy = f.message || (en ? "With love" : "بكلّ حبّ");
    let size = 31,
      lines: string[] = [];
    do {
      c.font = "400 " + size + 'px "Noto Sans Arabic Variable",sans-serif';
      lines = wrapMessage(copy, (s) => c.measureText(s).width, 586);
      if (lines.length * size * 1.52 <= 122) break;
      size--;
    } while (size >= 17);
    if (size < 17) {
      size = 20;
      lines = wrapMessage(
        copy.replace(/\s+/g, " "),
        (s) => c.measureText(s).width,
        586,
      );
    }
    lines.forEach((s, k) =>
      label(
        s,
        400,
        866 +
          (k - (lines.length - 1) / 2) *
            Math.min(122 / lines.length, size * 1.5),
        size,
        ink,
        586,
      ),
    );
  } else {
    c.drawImage(crest, 368, 835, 64, 64);
  }
}
