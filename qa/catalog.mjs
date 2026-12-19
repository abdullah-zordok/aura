// Run after npm run build. Fulfil requests from dist inside Chromium, without
// starting a listener or contacting the guest API.
import { chromium } from "playwright";
import { existsSync } from "node:fs";
import { resolve, sep } from "node:path";
import assert from "node:assert/strict";
import { fixture } from "./fixture.mjs";
const base = "http://127.0.0.1:5715/";
const dist = resolve("dist");
const shell =
  process.env.LOCALAPPDATA +
  "/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-win64/chrome-headless-shell.exe";
const browser = await chromium.launch({
  executablePath: existsSync(shell) ? shell : undefined,
});
try {
  for (const [width, en] of [
    [390, false],
    [1440, true],
    [360, true],
    [768, false],
  ]) {
    const p = await browser.newPage({
      viewport: { width, height: width < 500 ? 844 : 900 },
      hasTouch: width < 500,
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(4000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    let uploads = [];
    await p.route("**/*", async (route) => {
      const request = route.request(),
        url = new URL(request.url());
      if (url.origin !== new URL(base).origin) return route.abort();
      if (url.pathname.startsWith("/api/")) {
        if (request.method() === "PUT") uploads.push(request.postDataJSON());
        return route.fulfill({ status: 503, json: { error: "offline" } });
      }
      const path = resolve(
        dist,
        url.pathname.includes(".") ? url.pathname.slice(1) : "index.html",
      );
      return path.startsWith(dist + sep)
        ? route.fulfill({ path })
        : route.abort();
    });
    await p.addInitScript(
      ({ en, book }) => {
        const get = Storage.prototype.getItem;
        window.reads = [];
        Storage.prototype.getItem = function (key) {
          window.reads.push(key);
          return get.call(this, key);
        };
        if (localStorage.getItem("seeded")) return;
        localStorage.setItem("seeded", "1");
        localStorage.setItem(
          "aura-v1",
          JSON.stringify({
            version: 1,
            en,
            answers: [[], [], [], [], []],
            fav: [],
          }),
        );
        localStorage.setItem(
          "aura-tasting-v1",
          JSON.stringify({ version: 1, books: [book] }),
        );
        localStorage.setItem(
          "aura-blind-v1",
          JSON.stringify({
            version: 1,
            books: [{ ...book, stage: 0, cursor: 1, time: 0, pick: -1 }],
          }),
        );
        for (const locked of [true, false]) {
          const id = crypto.randomUUID();
          const cells = book.ids.map(() =>
            [0, 1, 2].map((j) =>
              locked || !j
                ? { presence: 1, strength: 1, preference: 0 }
                : { presence: -1, strength: -1, preference: -1 },
            ),
          );
          localStorage.setItem(
            "aura-wear-v1:" + id,
            JSON.stringify({
              id,
              started: Date.now() - (locked ? 9000000 : 3700000),
              locked,
              pick: -1,
              cells,
            }),
          );
          localStorage.setItem(
            "aura-wear-key-v1:" + id,
            JSON.stringify({ id, order: book.ids }),
          );
        }
      },
      { en, book: fixture().journal[0] },
    );
    const el = (a) => p.locator('[data-do="' + a + '"]').first();
    const press = async (a) =>
      width < 500 ? el(a).tap() : el(a).press("Enter");
    const cards = p.locator(".catalogCard");
    await p.goto(base + "collection");
    await p.waitForSelector(".gallery .bottle");
    assert.equal(await cards.count(), 16);
    assert((await p.locator(".catalogCard .bottle").count()) < 16);
    assert(await p.locator("#wearAlarm").isVisible());
    assert(await p.locator(".catalogCard h2").last().innerText());
    assert.equal(uploads.length, 0);
    const keys = await p.evaluate(() => window.reads);
    assert.equal(keys.filter((key) => key.startsWith("aura-wear-key-v1:")).length, 1);
    assert(!keys.includes("aura-blind-v1"));
    assert(!keys.includes("aura-tasting-v1"));
    p.on("dialog", (d) => d.accept());
    await p.locator("#launch").click();
    const put = p.waitForRequest((r) => r.method() === "PUT");
    await p.getByRole("button", { name: /Save now|حفظ الآن/ }).click();
    const data = (await put).postDataJSON().state;
    assert.equal(data.journal.length, 1);
    assert.equal(data.trials.length, 1);
    assert.equal(data.trials[0].ids, null);
    assert(!JSON.stringify(data).includes("aura-wear"));
    await p.locator("dialog footer button").click();
    await p.locator("dialog").waitFor({ state: "hidden" });
    // Resume from a fresh catalog, before a guest snapshot loads the library.
    await p.reload();
    await p.locator("#wearAlarm").click();
    await p.waitForSelector(".wearRow");
    assert.equal(await p.locator(".wearRow").count(), 2);
    await press("wearOpen:0");
    assert.equal(await el("wearPhase:1").getAttribute("aria-pressed"), "true");
    await press("wearpresence:2");
    await press("wearUndo");
    assert.equal(
      await el("wearpresence:2").getAttribute("aria-pressed"),
      "false",
    );
    await p.goBack();
    await p.waitForSelector(".wearRow");
    await p.goBack();
    await p.waitForSelector(".gallery");
    for (const i of [0, 3, 8, 15]) {
      await cards.nth(i).scrollIntoViewIfNeeded();
      await cards.nth(i).locator(".photo .bottle").waitFor();
      assert.equal(await cards.nth(i).locator(".photo .plant").count(), 1);
    }
    const target = cards.last().locator(".under");
    await target.press("Enter");
    await p.waitForSelector(".product");
    await p.goBack();
    await p.waitForSelector(".catalogCard:last-child .bottle");
    assert(await target.evaluate((e) => e === document.activeElement));
    await press("fav:15");
    await press("fav:15");
    await p.fill("#query", "zzz");
    await p.press("#query", "Enter");
    await press("showAll");
    await press("expand");
    await p.selectOption('[data-index="4"]', "2");
    await p.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
    assert.equal(await p.locator(".catalogCard .bottle").count(), 16);
    await press("duoFamily");
    await p.waitForSelector(".pairSelect");
    await press("noteStep:2");
    await p.goto(base + "blind");
    assert.equal(await el("code:1").getAttribute("aria-pressed"), "true");
    await p.goto(base + "journal");
    await p.waitForSelector(".journal");
    await p.goto(base + "wear/history");
    await press("wearOpen:1");
    await p.waitForSelector(".wearResults");
    await p.addInitScript(() => {
      Object.defineProperty(window, "IntersectionObserver", {
        value: undefined,
      });
      Object.defineProperty(window, "localStorage", {
        get() {
          throw Error("blocked");
        },
      });
    });
    await p.goto(base + "collection");
    await p.waitForSelector(".catalogCard .bottle");
    assert.equal(await p.locator(".catalogCard .bottle").count(), 16);
    await press("fav:0");
    assert.match(await p.innerText(".actionNote"), /temporary|مؤقت/);
    assert.deepEqual(errors, []);
    console.log(
      width,
      en ? "EN" : "AR",
      "PASS catalog, guest capture, alarm, undo, filters, comparison, history, fallback",
    );
    await p.close();
  }
} finally {
  await browser.close();
}
