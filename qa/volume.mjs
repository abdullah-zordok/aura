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
        path: "qa/round15/" + name + ".png",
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

    await go("gift");
    await click("giftitem:0");
    await p.fill("#gift", "نُور");
    await click("card:1");
    await p.fill("#message", "Test secret");
    const top = async (s) =>
      p
        .locator(s)
        .evaluate((e) =>
          e.scrollIntoView({ block: "start", behavior: "instant" }),
        );
    if (mode === "before") {
      await click("size:1");
      await top(".product .choices:has([data-do='size:0'])");
      console.log(await p.locator(".product").innerText());
      await shot("before");
      await click("add");
      await click("plus:0");
      console.log(await p.locator(".row").innerText());
    } else {
      const activate = async (a) =>
        width <= 390 ? el(a).tap() : el(a).press("Enter");
      const set = (v) => p.fill("#volInput", v);
      const quote = () => p.innerText("#volInfo");
      const total = () =>
        p.locator("main h2").filter({ hasText: "Total" }).innerText();
      await activate("volStart");
      for (const v of ["", "٠", "-1", "١٠٫٥", "1e3", "5001", "12 ml"]) {
        await set(v);
        assert.equal(await el("volReview").count(), 0);
        assert(await p.locator(".volError").isVisible());
      }
      await set("1");
      assert.match(await quote(), /49 ml/);
      await set("٥٠٠٠");
      assert.match(await quote(), /32,000 SAR/);
      await set("١٧٥");
      await click("volEdit");
      assert.equal(await p.evaluate(() => document.activeElement.id), "gift");
      await p.fill("#gift", "");
      await activate("volStart");
      assert.equal(await p.inputValue("#volInput"), "١٧٥");
      assert.match(await quote(), /1,220 SAR/);
      await click("volEdit");
      await p.fill("#gift", "نُور");
      await activate("volStart");
      await set("١٢٠");
      assert.match(await quote(), /1,120 SAR/);
      await click("volReview");
      await click("volCancel");
      await click("volClose");
      assert.equal(await p.inputValue("#message"), "Test secret");
      await click("add");
      assert.match(await total(), /480 SAR/);
      await go("gift");
      await click("giftitem:0");
      await p.fill("#gift", "نُور");
      await click("card:1");
      await p.fill("#message", "Test secret");
      await activate("volStart");
      await set("١٢٠");
      assert.match(await quote(), /1,600 SAR/);
      assert.match(await quote(), /1 \+ 1 = 2/);
      const dimensions = await p
        .locator(".volGlass .bottle")
        .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width));
      assert(dimensions[0] < dimensions[1]);
      const key =
        width === 1440 ? "desktop" : width === 390 ? "mobile" : "view-" + width;
      if (width === 360) await shot(mode === "edge" ? "edge" : "after");
      if (mode === "final") await shot(key);
      await click("volLang");
      assert.equal(await p.inputValue("#volInput"), "١٢٠");
      assert.equal(await p.locator("html").getAttribute("dir"), "rtl");
      if (mode === "final") await shot("ar-" + key);
      await click("volLang");
      await click("volPreset:150");
      assert.match(await quote(), /Surplus · 0 ml/);
      await set("١٢٠");
      await click("volReview");
      assert((await p.locator("#volInput").isEditable()) === false);
      if (mode === "final") await shot("review-" + width);
      if (width === 360)
        await el("volConfirm").evaluate((e) => {
          e.click();
          e.click();
        });
      else await activate("volConfirm");
      assert.match(await total(), /1,600 SAR/);
      assert.equal(await p.locator(".row").count(), 2);
      assert.match(
        await p.locator(".row").first().innerText(),
        /2 × 480 SAR = 960 SAR/,
      );
      assert.doesNotMatch(
        await p.evaluate(
          () =>
            location.href +
            JSON.stringify(localStorage) +
            JSON.stringify(sessionStorage),
        ),
        /Test secret|نُور/,
      );
      await click("edit:0");
      assert.equal(await el("volStart").count(), 0);
      await p.goBack();
      await go("gift");
      await click("giftitem:6");
      assert(await el("size:1").isDisabled());
      await activate("volStart");
      await set("۱۲۰");
      assert.match(await quote(), /100 ml unavailable/);
      assert.match(await quote(), /1,380 SAR/);
      await click("volReview");
      await p.goBack();
      await p.waitForURL("**/gift");
      await p.reload();
      assert.equal(await p.locator("dialog[open]").count(), 0);
      await click("giftitem:6");
      await activate("volStart");
      assert.equal(await el("volConfirm").count(), 0);
      await p.keyboard.press("Escape");
      assert.equal(await p.locator("dialog[open]").count(), 0);
    }
    assert.deepEqual(issues, []);
    console.log(mode, width, "OK");
    await p.close();
  }
} finally {
  await browser?.close();
  await new Promise((r) => server.httpServer.close(r));
}
