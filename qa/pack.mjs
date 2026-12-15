import { preview } from "vite";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const start = (port) =>
  preview({ preview: { host: "127.0.0.1", port, strictPort: true } });
const server = await start(4715).catch((e) => {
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
      hasTouch: width <= 390,
      reducedMotion: width === 1440 ? "no-preference" : "reduce",
    });
    p.setDefaultTimeout(4000);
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
        scrollTo(0, 0);
      });
      await p.screenshot({
        path: "qa/round12/" + name + ".png",
        fullPage: true,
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

    const shelf = async (o, l, ids) => {
      await click("shelfNew");
      await click("shelfOcc:" + o);
      await click("shelfLevel:" + l);
      await click("shelfApply");
      for (const i of ids) await click("shelfAdd:" + i);
    };
    await go("collection");
    for (const i of [0, 1, 3, 5, 6, 8]) await click("fav:" + i);
    await go("wardrobe");
    await shelf(0, 0, [1, 3, 5]);
    await shelf(2, 0, [1, 8]);
    if (mode === "before") {
      await shot("before");
      console.log(
        "wardrobe controls",
        await p.locator("main button").allInnerTexts(),
      );
      await click("shelfSwitch:0");
      console.log(
        "other shelf",
        await p.locator(".displayBottle .name").allInnerTexts(),
      );
    } else {
      const act = (a) => (width <= 390 ? el(a).tap() : el(a).press("Enter"));
      const saved = () => p.evaluate(() => JSON.stringify(localStorage));
      await shelf(1, 1, []);
      await shelf(3, 2, [0, 6]);
      await click("shelfSave");
      const untouched = await saved();
      await act("packOpen");
      await act("packEvent:0");
      await click("packEvent:2");
      const list = () =>
        p
          .locator(".packingList button")
          .evaluateAll((nodes) => nodes.map((el) => el.dataset.do));
      assert.deepEqual(await list(), ["packTick:1"]);
      assert.match(await el("packTick:1").innerText(), /Work.*Everyday/);
      await click("packEvent:1");
      await click("packEvent:3");
      assert.equal(await p.locator(".packMatch").count(), 4);
      assert.equal(await p.locator(".packGap").count(), 0);
      assert.match(await p.innerText(".packCoverage"), /Empty shelf/);
      assert.deepEqual(await list(), ["packTick:0", "packTick:1"]);
      if (mode === "edge") await shot("edge");
      else {
        const key =
          width === 1440
            ? "desktop"
            : width === 390
              ? "mobile"
              : "view-" + width;
        await shot(key);
        if (width === 360) await shot("after");
        await click("lang");
        await shot("ar-" + key);
        await click("lang");
      }
      await act("packTick:1");
      await click("lang");
      assert.equal(await el("packTick:1").getAttribute("aria-pressed"), "true");
      await click("lang");
      await click("packTry:1");
      await click("packCancel");
      assert.equal(await el("packTick:1").getAttribute("aria-pressed"), "true");
      await click("packTry:1");
      if (mode === "final") await shot("alternative-" + width);
      await click("packUse");
      assert(!(await list()).includes("packTick:1"));
      await click("packUndo");
      assert.equal(await el("packTick:1").getAttribute("aria-pressed"), "true");
      await click("packPin:0");
      await click("packPin:1");
      await click("packLimit:1");
      assert.equal(await p.locator(".packPrompt").count(), 1);
      await click("packUndo");
      await click("packPin:0");
      await click("packPin:1");
      await click("packLimit:1");
      assert.equal(await p.locator(".packGap").count(), 2);
      await click("packLimit:3");
      assert.equal((await list()).length, 2);
      await click("packBan:1");
      assert(!(await list()).includes("packTick:1"));
      await click("packUndo");
      await act("packJump");
      assert.equal(
        await p.evaluate(() => document.activeElement.id),
        "packOutput",
      );
      await click("packPin:1");
      await click("packPin:3");
      await click("packPin:0");
      assert.equal((await list()).length, 3);
      if (mode === "final") await shot("three-" + width);
      for (let j = 0; j < 3; j++) await click("packUndo");
      assert.equal(await saved(), untouched);
      await go("wardrobe");
      await click("shelfRemove:0");
      await p.goBack();
      await p.waitForSelector(".travel");
      assert.equal(await el("packBan:0").count(), 0);
      assert(!(await list()).includes("packTick:0"));
      assert(await el("packUndo").isDisabled());
      await p.reload();
      await p.waitForSelector(".travel");
      assert.equal(await p.locator(".packingList").count(), 0);
      await click("packEvent:1");
      await click("packEvent:3");
      assert.deepEqual(await list(), ["packTick:0"]);
      assert.equal(await saved(), untouched);
      await go("wardrobe");
      await click("shelfSwitch:3");
      await click("shelfEdit");
      await click("shelfSkip:2");
      await click("shelfApply");
      await click("packOpen");
      assert(!(await list()).includes("packTick:1"));
      assert.equal((await list()).length, 2);
      await go("wardrobe");
      await click("shelfSwitch:3");
      await click("shelfRemove:0");
      await click("shelfRemove:6");
      await click("packOpen");
      assert.equal(await p.locator(".packGap").count(), 1);
      await go("bag");
      assert.equal(await p.locator(".row").count(), 0);
    }
    assert.deepEqual(issues, []);
    console.log(mode, width, "OK");
    await p.close();
  }
} finally {
  await browser?.close();
  await new Promise((r) => server.httpServer.close(r));
}
