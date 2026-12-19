import {
  createWear,
  decodeWear,
  dueAt,
  readOrder,
  recordPrefix,
  type Wear,
} from "./wear.ts";
import type { UI } from "./wear-ui.ts";

export type Round = {
  data: Wear;
  order: number[] | null;
  prior: string | null;
  dirty: boolean;
  undo?: Wear;
};
export function createWearStore({ path, render, t, btn, link }: UI) {
  const rounds = new Map<string, Round>();
  let failed = false;
  let historyLoaded = false,
    initialized = false;
  function load(remindersOnly = false) {
    initialized = true;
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
  function ensureHistory() {
    if (!historyLoaded) load();
  }

  const entry = (source: string, ready: boolean) =>
    `<div class="wearEntry">${ready ? btn("wearStart:" + source, t("تجربة الارتداء", "Wear test"), "under plain") : ""}${link("wear/history", t("كمّل تجربتك", "Continue your test"), "under")}</div>`;

  function tick() {
    const banner = document.getElementById("wearAlarm");
    if (banner) {
      const msg = reminder();
      if (banner.textContent !== msg) banner.textContent = msg;
    }
  }
  function reminder() {
    if (
      ["wear", "wear/history", "rematch", "blind", "rotation", "scent-finder"].includes(path())
    )
      return "";
    if (!initialized) load(true);
    for (const r of rounds.values()) {
      if (
        !r.data.locked &&
        r.order &&
        dueAt(r.data).some((v, i) => i > 0 && v !== null && v <= Date.now())
      ) {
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

  return {
    rounds,
    start(ids: number[]) {
      const round = { ...createWear(ids), prior: null, dirty: true };
      rounds.set(round.data.id, round);
      return round.data.id;
    },
    reminder,
    entry,
    ensureHistory,
    get failed() {
      return failed;
    },
    reset() {
      rounds.clear();
      load(true);
    },
  };
}
export type WearStore = ReturnType<typeof createWearStore>;
