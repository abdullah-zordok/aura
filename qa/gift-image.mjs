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
        scrollTo(0, 0);
      });
      await p.screenshot({
        path: "qa/round13/" + name + ".png",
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
    await p.fill("#gift", "نُور A");
    await click("ribbon:2");
    await click("card:2");
    await p.fill("#message", "إلى نُور · With love");
    await click("preview");
    if (mode === "before") {
      await click("unbox");
      console.log("buyer preview", await p.locator("#app dialog[open]").innerText());
      await shot("before");
    } else {
      const ready = () => p.waitForSelector('canvas[data-ready="true"]');
      const flip = async (a) => {
        await click(a);
        await ready();
      };
      const enter = async () => {
        if (width <= 390) await el("guestStart").tap();
        else await el("guestStart").press("Enter");
        await ready();
        assert.doesNotMatch(
          await p.locator("#app dialog[open]").innerText(),
          /SAR|Bag|ر.س|480/,
        );
      };
      const exp = async (file) => {
        const pending = p.waitForEvent("download", { timeout: 12000 });
        await click("guestSave");
        const dl = await pending.catch(async (e) => {
          console.log(
            issues,
            await p.locator("#app dialog[open]").innerText(),
            await p.evaluate(
              () => document.querySelector("canvas").toDataURL().length,
            ),
          );
          throw e;
        });
        assert.match(dl.suggestedFilename(), /^AURA-(open|wrapped)\.png$/);
        const dest = "qa/round13/" + mode + "-" + file + ".png";
        await dl.saveAs(dest);
        const b = await (await import("node:fs/promises")).readFile(dest);
        assert.equal(b.readUInt32BE(16), 1600);
        assert.equal(b.readUInt32BE(20), 2000);
        assert(
          await p.evaluate(async (data) => {
            const im = new Image();
            im.src = "data:image/png;base64," + data;
            await im.decode();
            const c = document.createElement("canvas");
            c.width = im.width;
            c.height = im.height;
            c.getContext("2d").drawImage(im, 0, 0);
            return (
              c.toDataURL() === document.querySelector("canvas").toDataURL()
            );
          }, b.toString("base64")),
        );
        return b;
      };
      await click("close");
      const note = "نُور ABC ".repeat(14),
        etch = "نُور ABC ".repeat(3);
      await p.fill("#gift", etch);
      await p.fill("#message", note);
      const value = (s) => p.inputValue(s);
      const original = await value("#message"),
        text = await value("#gift"),
        price = await p.innerText("#price");
      assert.equal(
        await p.evaluate(
          (v) => Array.from(new Intl.Segmenter().segment(v)).length,
          original,
        ),
        80,
      );
      assert.equal(
        await p.evaluate(
          (v) => Array.from(new Intl.Segmenter().segment(v)).length,
          text,
        ),
        14,
      );
      assert.match(price, /480/);
      await click("preview");
      await enter();
      assert(await el("guestEtch").isDisabled());
      if (width === 360) {
        await shot(mode + "-closed");
        await exp("wrapped");
        await click("guestManual");
        await p.waitForSelector("#guestStatus img");
      }
      await flip("guestFlip");
      for (const a of ["guestEtch", "guestNote"])
        assert.equal(await el(a).getAttribute("aria-pressed"), "false");
      const hidden = width === 360 ? await exp("hidden") : null;
      await flip("guestNote");
      await flip("guestEtch");
      if (width === 360) {
        await shot(mode === "edge" ? "edge" : "after");
        assert(!hidden.equals(await exp("open")));
      }
      const key =
        width === 1440 ? "desktop" : width === 390 ? "mobile" : "view-" + width;
      if (mode === "final") await shot(key);
      await flip("guestLang");
      if (mode === "final") await shot("ar-" + key);
      await flip("guestPresent");
      if (mode === "final") await shot("present-" + width);
      assert.equal(await el("guestSave").count(), 0);
      await flip("guestFlip");
      await flip("guestPresent");
      assert(await el("guestEtch").isDisabled());
      await flip("guestLang");
      await p.locator("canvas").evaluate((c) => (c.toBlob = (cb) => cb(null)));
      await click("guestSave");
      await p.waitForSelector("#guestStatus img");
      await click("guestExit");
      await click("close");
      assert.equal(await value("#gift"), text);
      assert.equal(await value("#message"), original);
      assert.equal(await p.innerText("#price"), price);
      await click("add");
      await go("gift");
      await click("giftitem:0");
      await p.fill("#gift", "Second");
      await click("ribbon:2");
      await click("card:2");
      await p.fill("#message", "Second private");
      await click("preview");
      await enter();
      await flip("guestFlip");
      if (hidden) assert(hidden.equals(await exp("second")));
      await click("guestExit");
      await click("close");
      await click("add");
      await click("edit:0");
      assert.equal(await value("#message"), original);
      await p.fill("#message", "Edited");
      await click("preview");
      await enter();
      await flip("guestFlip");
      await flip("guestNote");
      assert.match(
        await p.locator("canvas").getAttribute("aria-label"),
        /Edited/,
      );
      await click("guestExit");
      await click("close");
      await click("add");
      await click("edit:0");
      assert.equal(await value("#message"), "Second private");
      await go("gift");
      await click("giftset");
      for (const i of [2, 5, 7]) await click("sample:" + i);
      await click("ribbon:1");
      await click("card:1");
      await p.fill("#message", "Second private");
      await click("preview");
      await enter();
      await flip("guestFlip");
      assert.equal(await el("guestEtch").count(), 0);
      assert.match(
        await p.locator("canvas").getAttribute("aria-label"),
        /^Flor · Zeste · Nacre · Silver/,
      );
      await flip("guestLang");
      if (width === 360) await exp("samples");
      if (mode === "final") await shot("samples-" + width);
      assert.doesNotMatch(
        await p.evaluate(
          () =>
            JSON.stringify(localStorage) +
            JSON.stringify(sessionStorage) +
            decodeURI(location.href),
        ),
        /Second|Edited|نُور/,
      );
      await p.goBack();
      await p.reload();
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
