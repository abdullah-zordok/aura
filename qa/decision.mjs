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
        path: "qa/round10/" + name + ".png",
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
    await go("collection");
    await click("fav:6");
    await click("fav:0");
    await click("expand");
    await click("liked");
    assert.equal(await p.locator("article").count(), 2);
    if (mode === "before") {
      await go("discovery");
      await click("sample:1");
      await click("sample:3");
      await go("collection");
      await go("fragrance/rosea");
      await p.fill("#gift", "ندى");
      await click("wrap");
      await click("card:1");
      await shot("before");
      console.log(
        "100 sold out",
        await el("size:1").isDisabled(),
        "total",
        await p.innerText("#price"),
        "unit cost shown",
        (await p.innerText("main")).includes("/ ml"),
      );
      await click("add");
      await go("discovery");
      console.log(
        "samples after adding Rosea",
        await p.locator(".slot .vial b").allTextContents(),
      );
    } else {
      await go("discovery");
      await click("sample:1");
      await click("sample:3");
      await go("collection");
      await go("fragrance/rosea");
      await p.fill("#gift", "ندى");
      await click("wrap");
      await click("card:1");
      await click("add");
      await go("discovery");
      const kept = async () =>
        assert.deepEqual(await p.locator(".slot .vial b").allTextContents(), [
          "Sola",
          "Rive",
        ]);
      await kept();
      await go("collection");
      if (width <= 390) await el("costStart:0").tap();
      else await el("costStart:0").press("Enter");
      assert(await el("costSize:0:1").isDisabled());
      assert.match(await p.innerText("#sum0"), /8.80 SAR/);
      const select = (k, id) =>
        p.selectOption('[data-cost="' + k + '"]', String(id));
      await select(0, 1);
      await click("costSize:0:1");
      await select(1, 13);
      assert.match(await p.innerText("#costDecision"), /Same total/);
      await select(1, 0);
      await select(0, 6);
      await p.fill("#ceiling", "٤٧٠٫٠٠");
      await p.fill("#costText", "ندى A");
      assert(await el("costReview").isEnabled());
      await click("costWrap");
      assert(await el("costReview").isDisabled());
      await click("costCard:2");
      await p.fill("#costMessage", "TEST ONLY · ندى");
      await click("lang");
      assert.equal(await p.inputValue("#costText"), "ندى A");
      assert.equal(await p.inputValue("#costMessage"), "TEST ONLY · ندى");
      if (mode === "edge") await shot("edge");
      else {
        if (width === 360) await shot("after");
        for (const row of await p
          .locator('.costCard button[aria-pressed="true"] small')
          .all()) {
          assert(
            await row.evaluate((n) => {
              const style = getComputedStyle(n);
              const b = getComputedStyle(n.parentElement);
              return (
                style.color === b.color && style.color !== b.backgroundColor
              );
            }),
          );
        }
        assert.equal(
          await p
            .locator('.costCard button[aria-pressed="true"] small')
            .count(),
          2,
        );
      }
      await click("lang");
      await p.fill("#ceiling", "499.99");
      assert.match(await p.innerText(".limitHint"), /0.01/);
      await p.fill("#ceiling", "٤٧٠٫٠٠");
      await click("costAlt");
      await click("costUndo");
      assert.equal(await p.inputValue('[data-cost="0"]'), "6");
      assert.equal(await p.inputValue('[data-cost="1"]'), "0");
      await click("costAlt");
      assert(await el("costReview").isEnabled());
      await click("costReview");
      await click("costCancel");
      await p.fill("#ceiling", "-1");
      assert(await el("costReview").isDisabled());
      await p.fill("#ceiling", "0");
      assert.equal(await el("costAlt").count(), 0);
      await p.goBack();
      await p.waitForSelector("#query");
      await p.goForward();
      await p.waitForSelector("#ceiling");
      assert.equal(await p.inputValue("#ceiling"), "0");
      assert(
        !(
          await p.evaluate(() => location.href + JSON.stringify(localStorage))
        ).includes("TEST ONLY"),
      );
      await p.reload();
      await click("costStart:0");
      assert.equal(await p.inputValue("#costText"), "");
      await go("discovery");
      await click("sample:1");
      await click("sample:3");
      await go("collection");
      await click("costStart:0");
      await p.fill("#ceiling", "500");
      await p.fill("#costText", "N · ندى");
      await click("costWrap");
      await click("costCard:2");
      await p.fill("#costMessage", "TEST ONLY · ندى");
      if (mode === "final") {
        const key =
          width === 1440
            ? "desktop"
            : width === 390
              ? "mobile"
              : "view-" + width;
        await shot(key);
        await click("lang");
        await shot("ar-" + key);
        await click("lang");
      }
      await click("costReview");
      assert.match(await p.innerText(".costReview"), /500 SAR/);
      if (mode === "final") await shot("review-" + width);
      await click("costConfirm");
      assert.equal(await p.locator(".row").count(), 1);
      assert(
        !(
          await p.evaluate(() => location.href + JSON.stringify(localStorage))
        ).includes("TEST ONLY"),
      );
      await go("discovery");
      await kept();
      console.log("price and privacy", width, "OK");
    }
    assert.deepEqual(issues, []);
    await p.close();
    console.log(mode, width, "OK");
  }
} finally {
  await browser?.close();
  await new Promise((r) => server.httpServer.close(r));
}
