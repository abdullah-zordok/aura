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
            ? process.env.AURA_EVIDENCE + "/phase-"
            : "qa/round14/") +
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

    await go("discovery");
    for (const id of [0, 2, 5]) await click("sample:" + id);
    await el("wearStart:kit").press("Enter");
    assert.equal(new URL(p.url()).pathname, "/wear");
    await click("wearpresence:1");
    await click("wearstrength:1");
    await click("wearpreference:0");
    await click("wearPhase:1");
    assert.equal(
      await el("wearpresence:1").getAttribute("aria-pressed"),
      "false",
    );
    await click("wearPhase:0");
    assert.equal(
      await el("wearpreference:0").getAttribute("aria-pressed"),
      "true",
    );
    await p.goBack();
    await p.waitForSelector(".discovery");
    await click("add");
    await go("review");
    await click("confirm");
    await click("record:0");
    for (const a of [
      "time:0",
      "rate:2",
      "time:2",
      "rate:0",
      "slot:1",
      "time:2",
      "rate:2",
      "saveBook",
      "tasteOpen",
    ])
      await click(a);
    const names = () => p.locator(".tasteBox h3").allTextContents();
    const top = async (s) =>
      p
        .locator(s)
        .evaluate((e) =>
          e.scrollIntoView({ block: "start", behavior: "instant" }),
        );
    await click("tasteTime:0");
    const am = await names();
    await click("tasteTime:2");
    assert.deepEqual(await names(), am);
    console.log("map filter leaves set", am);
    if (mode === "before") {
      await top("#tasteSet");
      await shot("before");
    } else {
      const activate = async (a) =>
        width <= 390 ? el(a).tap() : el(a).press("Enter");
      const proposed = () => p.locator(".phaseRows h3 bdi").allTextContents();
      const state = () => p.locator("#phasePlan [role=status]").innerText();
      const book = () =>
        p.evaluate(() => localStorage.getItem("aura-tasting-v1"));
      const saved = await book();
      assert(saved);
      await activate("tasteJump:2");
      assert.equal((await proposed())[0], "Flor");
      assert(!(await proposed()).includes("Sylve"));
      await click("tastePhase:1");
      assert.match(await state(), /No ratings/);
      await click("tasteLog");
      assert.equal(await el("time:1").getAttribute("aria-pressed"), "true");
      await p.goBack();
      await p.waitForSelector("#tasteSet");
      await click("tastePin:0");
      await click("tastePhase:0");
      assert.equal((await proposed())[0], "Flor");
      await click("tasteFresh");
      assert.match(await state(), /conflict/);
      await click("tasteUnpin");
      assert.equal((await proposed()).length, 3);
      await click("tasteUndo");
      assert.match(await state(), /conflict/);
      await click("tasteUndo");
      await click("tasteUndo");
      assert.equal((await proposed())[0], "Sylve");
      await click("tastePhaseReview");
      await click("tasteOrigin:2");
      assert.match(await state(), /No ratings/);
      assert.equal(await el("tastePhaseApply").count(), 0);
      await click("tasteOrigin:1");
      await click("tasteFresh");
      assert(!(await proposed()).some((x) => ["Sylve", "Flor"].includes(x)));
      await click("tasteFresh");
      await click("tasteFilters");
      for (const id of [2, 5, 8, 11, 20]) await click("tasteSkip:" + id);
      assert.match(await state(), /Three distinct/);
      for (let j = 0; j < 5; j++) await click("tasteUndo");
      await click("tasteFilters");
      await click("tasteDismiss");
      assert.deepEqual(await names(), am);
      await go("discovery");
      await click("sample:7");
      await p.goBack();
      await p.waitForSelector("#tasteSet");
      await activate("tastePhase:0");
      const heights = await p
        .locator(".phasePicker button")
        .evaluateAll((btns) => btns.map((b) => b.offsetHeight));
      assert.equal(new Set(heights).size, 1);
      const ordered = await proposed();
      assert.equal(ordered[0], "Sylve");
      const key =
        width === 1440 ? "desktop" : width === 390 ? "mobile" : "view-" + width;
      await top("#phasePicker");
      if (width === 360) await shot(mode === "edge" ? "edge" : "after");
      if (mode === "final") await shot(key);
      await click("lang");
      await top("#phasePicker");
      if (mode === "final") await shot("ar-" + key);
      await click("lang");
      assert.deepEqual(await proposed(), ordered);
      await click("tastePhaseReview");
      await click("tasteCancel");
      assert.equal(await el("tastePhaseApply").count(), 0);
      await click("tastePhaseReview");
      await activate("tastePhaseApply");
      const tray = () => p.locator(".inlay .vial b").allTextContents();
      assert.deepEqual(await tray(), ordered);
      if (mode === "final") await shot("transfer-" + width);
      await click("tasteRestore");
      assert.deepEqual(await tray(), ["Nacre"]);
      await p.goBack();
      await p.waitForSelector("#tasteSet");
      assert.deepEqual(await names(), am);
      await click("tastePhase:2");
      await p.reload();
      await p.waitForSelector("#tasteSet");
      assert.equal(await p.locator("#phasePlan").count(), 0);
      assert.equal(await book(), saved);
      await click("tastePhase:0");
      assert.deepEqual(await proposed(), ordered);
    }
    assert.deepEqual(issues, []);
    console.log(mode, width, "OK");
    await p.close();
  }
} finally {
  await browser?.close();
  await new Promise((r) => server.httpServer.close(r));
}
