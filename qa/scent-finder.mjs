// Run after npm run build. Route all requests to local production files.
import { chromium } from "playwright";
import { existsSync } from "node:fs";
import { resolve, sep } from "node:path";
import assert from "node:assert/strict";
const base = "http://127.0.0.1:5715/",
  dist = resolve("dist"),
  out = process.env.AURA_EVIDENCE;
const shell =
  process.env.LOCALAPPDATA +
  "/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-win64/chrome-headless-shell.exe";
const browser = await chromium.launch({
  executablePath: existsSync(shell) ? shell : undefined,
});
try {
  for (const width of [360, 390, 768, 1440])
    for (const en of [false, true]) {
      const lang = en ? "en" : "ar",
        touch = width < 500;
      const p = await browser.newPage({
        viewport: { width, height: touch ? 844 : 950 },
        hasTouch: touch,
        reducedMotion: "reduce",
      });
      p.setDefaultTimeout(4500);
      const errors = [],
        requests = [];
      let block = false;
      p.on("pageerror", (e) => errors.push(e.message));
      await p.route("**/*", (route) => {
        const url = new URL(route.request().url());
        requests.push(url.pathname);
        if (
          url.origin !== new URL(base).origin ||
          url.pathname.startsWith("/api/") ||
          (block && url.pathname.includes("scent-finder-ui"))
        )
          return route.abort();
        const path = resolve(
          dist,
          url.pathname.includes(".") ? url.pathname.slice(1) : "index.html",
        );
        return path.startsWith(dist + sep)
          ? route.fulfill({ path })
          : route.abort();
      });
      await p.addInitScript((en) => {
        const read = Storage.prototype.getItem;
        window.privateReads = [];
        Storage.prototype.getItem = function (key) {
          if (/^aura-(wear|blind|tasting)/.test(key))
            window.privateReads.push(key);
          return read.call(this, key);
        };
        if (!localStorage.getItem("aura-v1")) {
          localStorage.setItem(
            "aura-v1",
            JSON.stringify({
              version: 1,
              en,
              answers: [[], [], [], [], []],
              fav: [0, 1, 2, 3],
            }),
          );
          localStorage.setItem(
            "aura-wardrobe-v1",
            JSON.stringify({
              version: 1,
              shelves: [
                { ids: [0, 4, 5], strength: 1, occasion: 0, excluded: [] },
              ],
            }),
          );
        }
      }, en);
      const btn = (a) => p.locator('[data-do="' + a + '"]').first();
      const act = async (l) => (touch ? l.tap() : l.press("Enter"));
      const press = (a) => act(btn(a));
      const shot = async (name) => {
        // Traverse all lazy slots before capturing a full page.
        for (const slot of await p
          .locator(".catalogCard .photo, .sfArt>div, .sfVessel")
          .all()) {
          await slot.scrollIntoViewIfNeeded();
          await slot.locator(".bottle").waitFor();
        }
        await p.evaluate(async () => {
          await document.fonts.ready;
          scrollTo(0, 0);
          await new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(r)),
          );
        });
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
        if (out)
          await p.screenshot({
            path: out + "/" + width + "-" + lang + "-" + name + ".png",
            fullPage: true,
          });
      };
      const results = p.locator("#scentResults article");
      const choose = (selector, v) => p.selectOption(selector, String(v));
      // Hold the app module so early actions can be exercised before hydration.
      let release;
      const gate = new Promise((r) => {
        release = r;
      });
      const main = "**/assets/index-*.js";
      await p.route(
        main,
        async (route) => {
          await gate;
          await route.fallback();
        },
        { times: 1 },
      );
      const landing = p.goto(base);
      await p.waitForSelector(".hero .bottle");
      assert.equal(await p.getAttribute("html", "lang"), lang);
      assert.equal(
        await p.locator(".hero a.primary").getAttribute("href"),
        "/finder",
      );
      await p.evaluate(() => {
        window.heroNode = document.querySelector(".hero .bottle");
      });
      await press("scene:1");
      release();
      await landing;
      assert(
        await p.evaluate(
          () => window.heroNode === document.querySelector(".hero .bottle"),
        ),
      );
      await p.waitForSelector("#labs-cloud");
      await p.waitForSelector(".hero .bottle");
      assert(!requests.some((n) => n.includes("scent-finder-ui")));
      await p.waitForSelector(".hero.s1 .plant");
      await press("scene:0");
      await act(p.locator('nav a[href="/collection"]'));
      await p.waitForSelector(".gallery");
      await shot("catalog");
      for (const i of [0, 1]) {
        const bottles = p.locator(".gArt a");
        const href = await bottles.nth(i).getAttribute("href");
        await act(bottles.nth(i));
        await p.waitForSelector(".product");
        assert.equal(new URL(p.url()).pathname, href);
        await p.goBack();
        await p.waitForSelector(".gallery");
        assert(
          await bottles.nth(i).evaluate((e) => document.activeElement === e),
        );
      }
      await act(p.locator(".atlasEntry .sfLink"));
      await p.waitForSelector("#scentFinder");
      assert.equal(await results.first().getAttribute("data-result"), "12");
      await shot("finder");
      await press("sfKeep:2");
      await choose("#sfOmit", 1);
      assert.equal(await results.count(), 1);
      assert.equal(await results.first().getAttribute("data-result"), "4");
      await press("sfSave");
      await shot("match");
      await act(results.locator(".sfArt"));
      await p.waitForSelector(".product");
      assert(p.url().endsWith("fragrance/brume"));
      await act(p.locator(".atlasAccess .sfLink"));
      assert.equal(await p.inputValue("#sfBase"), "4");
      await p.goBack();
      await p.waitForSelector(".product");
      await p.goBack();
      await p.waitForSelector("#scentFinder");
      assert.equal(await p.inputValue("#sfOmit"), "1");
      assert(
        await results
          .locator(".sfArt")
          .evaluate((e) => document.activeElement === e),
      );
      await p.goto(base + "scent-finder");
      await p.waitForSelector("#scentFinder");
      assert.equal(await p.inputValue("#sfOmit"), "1");
      assert.deepEqual(await p.evaluate(() => window.privateReads), []);
      await press("sfReset");
      await press("sfKeep:1");
      await choose("#sfOmit", 2);
      await p.waitForSelector(".sfEmpty");
      await shot("empty");
      await press("sfSave");
      await press("sfCancel");
      await press("sfRestore");
      assert.equal(await p.inputValue("#sfOmit"), "1");
      await choose("#sfBase", 3);
      await press("sfSave");
      await press("sfSave");
      await p.reload();
      await p.waitForSelector("#scentFinder");
      assert.equal(await p.inputValue("#sfBase"), "3");
      await press("lang");
      assert.equal(await p.getAttribute("html", "lang"), en ? "ar" : "en");
      assert.equal(await p.inputValue("#sfBase"), "3");
      if (width === 360) {
        await p.evaluate(() =>
          localStorage.setItem(
            "aura-scent-finder-v1",
            JSON.stringify({ version: 1, scent: "Flor", keep: 6, omit: -1 }),
          ),
        );
        await choose("#sfBase", 4);
        await press("sfSave");
        assert.equal(await p.inputValue("#sfBase"), "4");
        await press("sfRestore");
        assert.equal(await p.inputValue("#sfBase"), "2");
        await p.evaluate(() =>
          localStorage.setItem("aura-scent-finder-v1", "broken"),
        );
        await p.reload();
        await press("sfSave");
        await press("sfCancel");
        assert.equal(
          await p.evaluate(() => localStorage.getItem("aura-scent-finder-v1")),
          "broken",
        );
        await p.evaluate(() => {
          localStorage.removeItem("aura-scent-finder-v1");
        });
        await p.reload();
        await p.waitForSelector("#scentFinder");
        await p.evaluate(() => {
          Storage.prototype.setItem = () => {
            throw Error("quota");
          };
        });
        await press("sfSave");
        assert.match(await p.locator(".sfBar").innerText(), /تعذّر|unavailable/);
        block = true;
        await p.reload();
        await btn("reloadPage").waitFor();
        block = false;
        await press("reloadPage");
        await p.waitForSelector("#scentFinder");
      }
      assert(!requests.some((n) => /api\/|wear-ui/.test(n)));
      assert.deepEqual(errors, []);
      console.log(
        "PASS",
        width,
        lang,
        "home, catalog, bottle touch, finder, product, back, save, restore, reload, empty",
        width === 360 ? "conflict, corruption, quota, retry" : "",
      );
      await p.close();
    }
} finally {
  await browser.close();
}
