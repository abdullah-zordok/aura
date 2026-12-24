import { preview } from "vite";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const start = (port) =>
  preview({ preview: { host: "127.0.0.1", port, strictPort: true } });
const server = await start(5715).catch((e) => {
  if (!["EACCES", "EADDRINUSE"].includes(e.code)) throw e;
  console.log("4715 reserved; using 14715");
  return start(14715);
});
let browser;
try {
  const { existsSync } = await import("node:fs");
  const local =
    process.env.LOCALAPPDATA +
    "/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-win64/chrome-headless-shell.exe";
  browser = await chromium.launch({
    executablePath: existsSync(local) ? local : undefined,
  });

  const mode = process.argv[2];
  for (const width of mode === "final"
    ? [360, 1440, 390, 768]
    : [mode === "before" ? 390 : 360]) {
    const p = await browser.newPage({
      viewport: { width, height: width === 1440 ? 900 : 844 },
      acceptDownloads: true,
      hasTouch: width <= 390,
      reducedMotion: width === 1440 ? "no-preference" : "reduce",
    });
    p.setDefaultTimeout(7500);
    p.on("console", (msg) => console.log(msg.text()));
    const issues = [];
    p.on("pageerror", (e) => issues.push(String(e)));
    p.on("response", (r) => {
      if (r.status() >= 400) issues.push(r.url());
    });
    const el = (a) => p.locator('[data-do="' + a + '"]').first(),
      click = (a) => el(a).click();
    const go = (s) =>
      p
        .locator('a[href="/' + s + '"]')
        .first()
        .click();
    const shot = async (name) => {
      await p.mouse.move(1, 1);
      await p.evaluate(async () => {
        await document.fonts.ready;
        await Promise.allSettled(
          document.getAnimations().map((a) => a.finished),
        );
      });
      await p.screenshot({
        path:
          (process.env.AURA_EVIDENCE
            ? process.env.AURA_EVIDENCE + "/reflection-"
            : "qa/round16/") +
          name +
          ".png",
        fullPage: false,
      });
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        name,
      );
    };
    await p.goto(server.resolvedUrls.local[0]);
    await click("lang");

    const top = async (s) =>
      p
        .locator(s)
        .evaluate((e) =>
          e.scrollIntoView({ block: "start", behavior: "instant" }),
        );
    const perform = async (...steps) => {
      for (const a of steps) await click(a);
    };
    await go("discovery");
    await perform("sample:0", "sample:2", "sample:5", "add");
    await go("review");
    await perform("confirm", "record:0");
    await perform(
      "mood:0",
      "rate:0",
      "time:1",
      "mood:2",
      "rate:2",
      "time:0",
      "slot:1",
      "mood:2",
      "rate:2",
      "slot:2",
      "mood:1",
      "rate:1",
      "saveBook",
      "blindBook",
    );
    const hidden = async () => {
      const html = await p.locator("main").innerHTML();
      assert.doesNotMatch(
        html,
        /Sylve|Flor|Zeste|سيلف|فلور|زيست|#007654|#ba2043|--tone|--juice|revealArt|crossOpen|class="bottle"/i,
      );
    };
    await hidden();
    await el("wearStart:blind").press("Enter");
    await hidden();
    await p.goBack();
    await p.waitForSelector(".blindRate");
    await el("feel:1").press("Space");
    await el("score:1").press("Enter");
    await el("nextVial").press("Enter");
    assert(
      await p
        .locator(".blindRate h2")
        .evaluate((e) => document.activeElement === e),
    );
    await el("code:0").press("Enter");
    await el("feel:1").press("Space");
    await el("score:1").press("Enter");
    await hidden();
    await perform(
      "phase:1",
      "feel:2",
      "score:1",
      "phase:0",
      "feel:0",
      "score:0",
      "code:1",
      "feel:1",
      "score:2",
      "code:2",
      "feel:4",
      "score:1",
      "advance",
    );
    await hidden();
    await click("lang");
    await hidden();
    await click("lang");
    await click("advance");
    if (mode === "before") {
      await top(".revealed");
      console.log(await p.locator(".revealed").innerText());
      await shot("before");
    } else {
      const activate = async (a) =>
        width <= 390 ? el(a).tap() : el(a).press("Enter");
      const stored = () =>
        p.evaluate(() => [
          localStorage.getItem("aura-blind-v1"),
          localStorage.getItem("aura-tasting-v1"),
        ]);
      const count = async (n) =>
        assert.equal(await p.innerText(".refCount bdi"), n + " / 3");
      const cards = () => p.locator(".refCard");
      const names = ["Sylve", "", "Flor", "", "", "Zeste"];
      const journal = {
        0: ["Fresh", "Pass"],
        2: ["Soft", "Love it"],
        5: ["Warm", "Try again"],
      };
      const check = async () => {
        await count(3);
        assert.equal(await p.getByRole("table").count(), 3);
        assert.equal(await p.locator(".refMatches bdi").count(), 2);
        for (let k = 0; k < 3; k++) {
          const card = cards().nth(k),
            title = await card.locator("h3").innerText();
          const id = names.indexOf(title.split(" · ")[1]);
          assert(id >= 0, title);
          assert.deepEqual(await card.locator(".refLine b").allTextContents(), [
            ["Fresh", "Warm", "Quiet"][k],
            ["Pass", "Love it", "Try again"][k],
            ...journal[id],
          ]);
        }
      };
      const more = () => p.locator(".resultMore > summary").press("Enter");
      await more();
      await go("gift");
      await perform("giftitem:0", "add");
      await go("blind");
      const fingerprint = async () => {
        await click("tasteOpen");
        const data = await p
          .locator(".tasteStats,.audit,.tasteBox")
          .allTextContents();
        await p.goBack();
        await p.waitForSelector(".revealed");
        return data;
      };
      const snapshot = await stored(),
        taste = await fingerprint();
      await activate("crossOpen");
      await check();
      const key =
        width === 1440 ? "desktop" : width === 390 ? "mobile" : "view-" + width;
      await top("#reflection");
      if (width === 360) await shot(mode === "edge" ? "edge" : "after");
      if (mode === "final") await shot(key);
      await click("lang");
      await top("#reflection");
      if (mode === "final") await shot("ar-" + key);
      await click("lang");
      await click("crossTime:2");
      await count(0);
      assert.deepEqual(await p.locator(".refMatches bdi").allTextContents(), [
        "—",
        "—",
      ]);
      assert.equal(await p.locator(".noEntry").count(), 12);
      await click("crossTime:1");
      const first = JSON.parse(snapshot[0]).books[0].ids[0];
      await count(first === 0 ? 1 : 0);
      if (mode === "final") await shot("partial-" + width);
      await click("crossLog:2");
      assert.equal(await el("time:1").getAttribute("aria-pressed"), "true");
      assert.equal(await el("slot:1").getAttribute("aria-pressed"), "true");
      await p.goBack();
      await p.waitForSelector(".reflection");
      await click("crossTime:0");
      await check();
      await click("crossClose");
      assert.deepEqual(await fingerprint(), taste);
      assert.deepEqual(await stored(), snapshot);
      await go("bag");
      assert.equal(await p.locator(".row").count(), 1);
      await go("blind");
      await perform(
        "crossOpen",
        "crossTime:1",
        "crossLog:2",
        "mood:0",
        "rate:0",
      );
      await p.goBack();
      await p.waitForSelector(".reflection");
      assert.match(await p.innerText(".reflection"), /Current draft/);
      await count(first === 0 || first === 2 ? 1 : 0);
      assert.deepEqual(await stored(), snapshot);
      await p.reload();
      await more();
      await click("crossOpen");
      await check();
      const ids = JSON.parse(snapshot[0]).books[0].ids;
      const other = {
        ids: [0, 4, 7],
        entries: Array.from({ length: 3 }, () => [
          [4, 1],
          [-1, -1],
          [-1, -1],
        ]),
      };
      const source = JSON.parse(snapshot[1]).books[0];
      const order = [ids[2], ids[0], ids[1]];
      const rotated = {
        ids: order,
        entries: order.map((i) => source.entries[source.ids.indexOf(i)]),
      };
      const fixture = async (books) => {
        await p.evaluate(
          (books) =>
            localStorage.setItem(
              "aura-tasting-v1",
              JSON.stringify({ version: 1, books }),
            ),
          books,
        );
        await p.reload();
        await more();
        await click("crossOpen");
      };
      await fixture([other, rotated]);
      await check();
      await fixture([other]);
      await count(0);
      assert.match(await p.innerText(".reflection"), /No journal/);
      const unchanged = await stored();
      await click("crossLog:5");
      assert.equal(await el("slot:2").getAttribute("aria-pressed"), "true");
      assert.equal(await el("time:0").getAttribute("aria-pressed"), "true");
      await p.goBack();
      await p.waitForSelector(".reflection");
      assert.deepEqual(await stored(), unchanged);
    }
    assert.deepEqual(issues, []);
    console.log(mode, width, "OK");
    await p.close();
  }
} finally {
  await browser?.close();
  await new Promise((r) => server.httpServer.close(r));
}
