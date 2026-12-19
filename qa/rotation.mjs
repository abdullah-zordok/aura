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
          (block && url.pathname.includes("rotation-ui"))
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
          if (/^aura-(wear|blind|tasting)/.test(key)) window.privateReads.push(key);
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
      const days = () =>
        p.evaluate(
          () => JSON.parse(localStorage.getItem("aura-rotation-v1")).days,
        );
      const shot = async (name) => {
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
      await p.goto(base);
      await p.waitForSelector(".hero");
      assert(!requests.some((n) => /rotation-ui|wear-ui/.test(n)));
      await act(p.locator(".closetLink"));
      await p.waitForSelector(".closetActions");
      await shot("wardrobe");
      await act(p.locator('a[href="/rotation"]'));
      await p.waitForSelector("#weekRack");
      assert.equal(await p.locator(".weekPool button").count(), 6);
      assert.equal(await p.locator("[data-day]").count(), 7);
      await act(p.locator('.weekPool [data-do="weekSet:5"]'));
      assert.equal((await days())[0], "Zeste");
      await press("weekUndo");
      await press("weekFill");
      await p.waitForSelector("#weekRack .bottle");
      const first = await days();
      assert.equal(new Set(first).size, 6);
      await shot("rotation");
      assert.equal(await p.locator("#weekRack .bottle").count(), 7);
      assert.equal(await p.locator(".weekPool [aria-pressed=true]").count(), 1);
      await press("weekSwap");
      await press("weekDay:2");
      assert.equal((await days())[0], first[2]);
      await press("weekUndo");
      assert.deepEqual(await days(), first);
      await act(p.locator(".weekSuggest"));
      assert.notEqual((await days())[0], first[0]);
      await press("weekUndo");
      await p.reload();
      await p.waitForSelector("#weekRack");
      assert.deepEqual(await p.evaluate(() => window.privateReads), []);
      assert.deepEqual(await days(), first);
      assert.equal(
        await p.locator("[data-day='0'] small").innerText(),
        en ? "Repeat" : "متكرر",
      );
      await press("lang");
      assert.equal(await p.getAttribute("html", "lang"), en ? "ar" : "en");
      await press("lang");
      await p.goBack();
      await p.waitForSelector(".closetActions");
      await p.goForward();
      await p.waitForSelector("#weekRack");
      await act(p.locator('.weekHead a[href="/collection"]'));
      await press("fav:0"); // also on the shelf
      await press("fav:1");
      await press("expand");
      await press("liked");
      await act(p.locator('.catalogSummary a[href="/rotation"]'));
      await p.waitForSelector(".weekWarn");
      assert.equal(
        await p.locator("[data-day='1'] small").innerText(),
        en ? "Removed" : "خارج القائمة",
      );
      assert.deepEqual(await days(), first);
      await press("weekDay:1");
      await shot("missing");
      await press("weekClear");
      assert.equal((await days())[1], null);
      await press("weekUndo");
      assert.deepEqual(await days(), first);
      if (width === 360) {
        await p.evaluate(() => {
          localStorage.removeItem("aura-rotation-v1");
          localStorage.removeItem("aura-wardrobe-v1");
          const data = JSON.parse(localStorage.getItem("aura-v1"));
          data.fav = [];
          localStorage.setItem("aura-v1", JSON.stringify(data));
        });
        await p.goto(base + "rotation/");
        await p.waitForSelector("#weekRack");
        assert.equal(await btn("weekFill").count(), 0);
        await shot("empty");
        await p.evaluate(() => {
          const data = JSON.parse(localStorage.getItem("aura-v1"));
          data.fav = [2, 3];
          localStorage.setItem("aura-v1", JSON.stringify(data));
          localStorage.setItem("aura-rotation-v1", "broken");
        });
        await p.reload();
        await press("weekFill");
        assert.equal(
          await p.evaluate(() => localStorage.getItem("aura-rotation-v1")),
          "broken",
        );
        await p.evaluate(() => localStorage.removeItem("aura-rotation-v1"));
        await p.reload();
        await p.waitForSelector("#rotation");
        await p.evaluate(() => {
          Storage.prototype.setItem = function () {
            throw Error("quota");
          };
        });
        await press("weekFill");
        await btn("weekRetry").waitFor();
        await press("weekUndo");
        assert.equal(await p.locator(".vacant").count(), 7);
        await p.reload();
        await p.waitForSelector("#rotation");
        await p.evaluate(() =>
          localStorage.setItem(
            "aura-rotation-v1",
            JSON.stringify({ version: 1, days: Array(7).fill("Sylve") }),
          ),
        );
        await press("weekFill");
        await press("weekRead");
        assert.deepEqual(await days(), Array(7).fill("Sylve"));
        assert.equal(
          await p.locator("[data-day] small").first().innerText(),
          en ? "Removed" : "خارج القائمة",
        );
        block = true;
        await p.reload();
        await btn("reloadPage").waitFor();
        block = false;
        await press("reloadPage");
        await p.waitForSelector("#rotation");
      }
      assert.deepEqual(errors, []);
      assert(!requests.some((n) => /api\/|wear-ui/.test(n)));
      await p.close();
      console.log(
        "PASS",
        width,
        lang,
        "rotation, select, swap, undo, reload, navigation, missing source",
        width === 360 ? "empty, corrupt, blocked, conflict, chunk retry" : "",
      );
    }
} finally {
  await browser.close();
}
