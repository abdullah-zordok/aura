import { letters, type Item } from "./domain.ts";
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
