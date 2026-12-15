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
        path: "qa/round11/" + name + ".png",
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

    const buy = async (i, large = false, gift = false) => {
      await go("collection");
      await go("fragrance/" + i);
      if (large) await click("size:1");
      if (gift) {
        await p.fill("#gift", "TEST-ONLY");
        await click("wrap");
        await click("card:1");
        await p.fill("#message", "ورد TEST-ONLY");
      }
      await click("add");
    };
    const samples = async () => {
      await go("discovery");
      for (const i of [2, 5, 7]) await click("sample:" + i);
      await click("add");
    };
    const checkout = async () => {
      await go("review");
      await click("confirm");
    };
    await buy("sylve");
    await click("plus:0");
    await buy("rosea", false, true);
    await samples();
    if (mode !== "before") {
      await buy("sylve", true);
      await buy("maris");
      await buy("lumi");
    }
    await checkout();
    if (mode === "before") {
      await shot("before");
      console.log(
        "receipt actions",
        await p.locator("main button").allInnerTexts(),
      );
      await go("wardrobe");
      console.log("wardrobe", await p.locator("main").innerText());
    } else {
      const storage = () =>
        p.evaluate(() => localStorage.getItem("aura-wardrobe-v1"));
      const activate = (a) =>
        width <= 390 ? el(a).tap() : el(a).press("Enter");
      await click("receivePrivate");
      assert(!(await p.innerText("main")).includes("TEST-ONLY"));
      await activate("receiveStart");
      assert.equal(await p.locator(".purchased").count(), 4);
      assert.equal(
        await p.locator('.receive [aria-pressed="true"]').count(),
        0,
      );
      assert.equal(await p.locator(".variant").count(), 5);
      assert(!(await p.innerText("main")).includes("TEST-ONLY"));
      assert(await el("receiveApply").isDisabled());
      await activate("receiveOcc:0");
      await click("receiveLevel:1");
      await click("receiveFilters");
      await click("receiveSkip:8");
      assert(await el("receivePick:6").isDisabled());
      await click("receivePick:0");
      await click("lang");
      assert.equal(
        await el("receivePick:0").getAttribute("aria-pressed"),
        "true",
      );
      await click("lang");
      await p.goBack();
      await p.waitForSelector('[data-do="receiveStart"]');
      await click("receiveStart");
      assert.equal(
        await p.locator('.receive [aria-pressed="true"]').count(),
        0,
      );
      await click("receiveOcc:0");
      await click("receiveLevel:1");
      await click("receivePick:0");
      await click("receiveCancel");
      assert.equal(await storage(), null);
      await go("wardrobe");
      assert.equal(await p.locator(".cabinet").count(), 0);
      await click("receiveStart");
      await click("receiveOcc:0");
      await click("receiveLevel:1");
      await click("receivePick:0");
      await activate("receiveApply");
      assert.equal(await storage(), null);
      assert.equal(await p.locator(".displayBottle").count(), 1);
      await click("shelfUndo");
      assert.equal(await p.locator(".cabinet").count(), 0);
      await click("shelfNew");
      await click("shelfOcc:0");
      await click("shelfSkip:8");
      await click("shelfApply");
      await click("shelfSave");
      assert.deepEqual(JSON.parse(await storage()).shelves[0].ids, []);
      await go("collection");
      await click("fav:0");
      await go("wardrobe");
      await click("shelfAdd:0");
      await click("shelfSave");
      await click("receiveStart");
      await click("receiveOcc:0");
      assert(await el("receivePick:0").isDisabled());
      assert(await el("receivePick:6").isDisabled());
      await activate("receivePick:13");
      await click("receivePick:14");
      await click("receivePick:14");
      await click("receivePick:14");
      assert.equal(await p.locator(".joining").count(), 2);
      if (mode === "edge") await shot("edge");
      if (mode === "final") {
        await activate("receivePreview");
        assert.equal(
          await p.evaluate(() => document.activeElement.id),
          "transferPreview",
        );
        await activate("receiveReturn");
        assert.equal(
          await p.evaluate(() => document.activeElement.id),
          "pickTitle",
        );
        assert.equal(await p.locator(".joining").count(), 2);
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
      await activate("receiveApply");
      assert.equal(await p.locator(".displayBottle").count(), 3);
      assert.deepEqual(JSON.parse(await storage()).shelves[0].ids, [0]);
      await click("shelfUndo");
      assert.equal(await p.locator(".displayBottle").count(), 1);
      await click("receiveStart");
      await click("receiveOcc:0");
      await click("receivePick:13");
      await click("receivePick:14");
      await click("receiveApply");
      await p.evaluate(() => {
        const original = Storage.prototype.setItem;
        Storage.prototype.setItem = function (k, v) {
          if (k === "aura-wardrobe-v1") {
            Storage.prototype.setItem = original;
            throw Error("test quota");
          }
          return original.call(this, k, v);
        };
      });
      await click("shelfSave");
      assert.match(
        await p.innerText(".shelfBar [role=status]"),
        /Storage unavailable/,
      );
      assert.deepEqual(JSON.parse(await storage()).shelves[0].ids, [0]);
      await click("shelfSave");
      assert.deepEqual(JSON.parse(await storage()).shelves, [
        { occasion: 0, strength: 1, ids: [0, 13, 14], excluded: [8] },
      ]);
      assert(
        !(
          await p.evaluate(() => JSON.stringify(localStorage) + location.href)
        ).includes("TEST-ONLY"),
      );
      await click("receiveStart");
      await click("receiveOcc:0");
      assert.equal(await p.locator(".purchased:enabled").count(), 0);
      assert(await el("receiveApply").isDisabled());
      await click("receiveOcc:1");
      await click("receiveLevel:2");
      assert.equal(
        await el("receivePick:6").getAttribute("aria-pressed"),
        "false",
      );
      await click("receivePick:6");
      await click("receiveFilters");
      await click("receiveSkip:8");
      assert.equal(
        await el("receivePick:6").getAttribute("aria-pressed"),
        "false",
      );
      assert(await el("receiveApply").isDisabled());
      await p.reload();
      await p.waitForSelector("main");
      assert.equal(await p.locator(".purchased").count(), 0);
      await go("wardrobe");
      assert.equal(await p.locator(".displayBottle").count(), 3);
      await samples();
      await checkout();
      assert.equal(await el("receiveStart").count(), 0);
      await click("record:0");
      await p.waitForSelector(".journal");
    }
    assert.deepEqual(issues, []);
    console.log(mode, width, "OK");
    await p.close();
  }
} finally {
  await browser?.close();
  await new Promise((r) => server.httpServer.close(r));
}
