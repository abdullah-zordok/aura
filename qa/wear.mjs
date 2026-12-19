import { preview } from "vite";
import { chromium } from "playwright";
import { existsSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const out = process.env.AURA_EVIDENCE,
  mode = process.argv[2];
const exe =
  process.env.LOCALAPPDATA +
  "/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-win64/chrome-headless-shell.exe";
const server = await preview({
  preview: { host: "127.0.0.1", port: 5715, strictPort: false },
});
let browser;
try {
  const base = server.resolvedUrls.local[0];
  browser = await chromium.launch({
    executablePath: existsSync(exe) ? exe : undefined,
  });
  for (const width of mode === "final" ? [360, 390, 768, 1440] : [360])
    for (const lang of mode === "final" ? ["ar", "en"] : ["ar"]) {
      const ctx = await browser.newContext({
        viewport: { width, height: width === 1440 ? 900 : 844 },
        hasTouch: width <= 390,
        reducedMotion: "reduce",
      });
      let p = await ctx.newPage();
      const errors = [],
        requests = [];
      await ctx.route("**/*", (r) => {
        const req = r.request();
        if (req.url().includes("/api/")) {
          requests.push(req.postData());
          return r.fulfill({ status: 503, json: { error: "offline" } });
        }
        return req.url().startsWith(base) ? r.continue() : r.abort();
      });
      const init = async (time) => {
        p.setDefaultTimeout(4000);
        p.on("pageerror", (e) => errors.push(e.message));
        await p.clock.setFixedTime(new Date(time));
      };
      const start = "2026-01-12T05:30:00Z";
      await init(start);
      await (
        await ctx.newCDPSession(p)
      ).send("Emulation.setTimezoneOverride", { timezoneId: "Asia/Riyadh" });
      const el = (a) => p.locator('[data-do="' + a + '"]').first(),
        click = (a) => (width < 500 ? el(a).tap() : el(a).press("Enter"));
      const shot = async (name) => {
        await p.evaluate(async () => {
          await document.fonts.ready;
          scrollTo(0, 0);
        });
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          name,
        );
        if (out)
          await p.screenshot({
            path: out + "/" + width + "-" + lang + "-" + name + ".png",
          });
      };
      const hide = async () => {
        const leak =
          /Sylve|Flor\b|Zeste|سيلف|زيست|فلور|fragrance\/|--tone|<img|<svg/i;
        assert(!leak.test(await p.locator("main").innerHTML()));
        assert(!leak.test(await p.locator("main").ariaSnapshot()));
        assert(!leak.test((await p.title()) + p.url()));
      };
      await p.goto(base + "discovery");
      if (lang === "en") await click("lang");
      for (const i of [0, 2, 5]) await click("sample:" + i);
      await click("wearStart:kit");
      await hide();
      await click("wearpresence:1");
      await click("wearstrength:1");
      await click("wearpreference:0");
      await shot("wear");
      await click("wearLetter:1");
      await click("wearpresence:0");
      await click("wearLetter:2");
      await click("wearpresence:2");
      await click("wearUndo");
      await click("wearSave");
      const state = async () =>
        p.evaluate(() =>
          Object.keys(localStorage)
            .filter((k) => k.startsWith("aura-wear-v1:"))
            .map((k) => JSON.parse(localStorage[k])),
        );
      let w = (await state())[0];
      assert.deepEqual(
        w.cells.map((row) => row[0].presence),
        [1, 0, -1],
      );
      assert.equal(w.cells[0][0].preference, 0);
      assert.equal(requests.filter(Boolean).length, 0);
      assert(await el("wearSave").isDisabled());
      await p.close();
      p = await ctx.newPage();
      await init("2026-01-12T06:31:00Z");
      const cdp = await ctx.newCDPSession(p);
      await cdp.send("Emulation.setTimezoneOverride", {
        timezoneId: "America/New_York",
      });
      await p.goto(base + "wear");
      await click("wearOpen:0");
      assert.equal(
        await el("wearPhase:1").getAttribute("aria-pressed"),
        "true",
      );
      assert.equal((await state())[0].started, Date.parse(start));
      await hide();
      await shot("resume");
      await click("wearPhase:0");
      await click("wearLetter:0");
      assert.equal(
        await el("wearpreference:0").getAttribute("aria-pressed"),
        "true",
      );
      await p.evaluate(() => {
        const orig = Storage.prototype.setItem;
        Storage.prototype.setItem = function (k, v) {
          if (k.startsWith("aura-wear")) throw Error("quota");
          orig.call(this, k, v);
        };
      });
      await click("wearpreference:1");
      await click("wearSave");
      assert.match(await p.innerText(".wearActions"), /تعذّر|failed/);
      assert.deepEqual((await state())[0], w);
      await p.reload();
      await p.waitForSelector(".wearScene");
      assert.deepEqual(errors, []);
      await click("wearPhase:0");
      await click("wearLetter:2");
      await click("wearpresence:1");
      await click("wearstrength:2");
      await click("wearpreference:2");
      await click("wearPhase:1");
      await click("wearLetter:0");
      await click("wearpresence:1");
      await click("wearstrength:1");
      await click("wearpreference:2");
      await click("wearLetter:2");
      await click("wearpresence:1");
      await click("wearstrength:2");
      await click("wearpreference:0");
      await click("wearReview");
      await hide();
      await click("wearCancel");
      await click("wearReview");
      await click("wearConfirm");
      assert(await el("wearSave").isDisabled());
      await p.reload();
      await p.waitForSelector(".wearResults");
      assert.equal(await el("wearpreference:0").count(), 0);
      await shot("result");
      assert.equal(await p.locator(".wearResults article").count(), 3);
      assert.equal((await state())[0].locked, true);
      await p.locator('main a[href="/wear/history"]').click();
      await hide();
      await shot("history");
      await p.goBack();
      await p.waitForSelector(".wearResults");
      await click("wearLog:0");
      await p.waitForSelector('[data-do="time:0"]');
      await p.goBack();
      await p.waitForSelector(".wearResults");
      await click("wearPick:0");
      await click("wearSave");
      const first = (await state())[0];
      await click("wearPrepare");
      await click("wearPair:0");
      await click("wearPair:2");
      await click("wearContext:1");
      await click("wearAgain");
      await hide();
      await shot("rematch");
      for (let i = 0; i < 2; i++) {
        await click("wearLetter:" + i);
        await click("wearpresence:1");
        await click("wearstrength:2");
        await click("wearpreference:" + i);
      }
      await click("wearReview");
      await hide();
      await click("wearConfirm");
      await click("wearPick:1");
      await click("wearUndo");
      await click("wearPick:1");
      await click("wearSave");
      await p.reload();
      await p.waitForSelector(".wearResults");
      await shot("comparison");
      assert.equal(await p.locator(".wearResults article").count(), 2);
      assert.equal(await el("wearPick:1").getAttribute("aria-pressed"), "true");
      assert.deepEqual(
        (await state()).find((x) => x.id === first.id),
        first,
      );
      const second = (await state()).find((x) => x.source);
      assert.notEqual(first.id, second.id);
      const keys = await p.evaluate(() =>
        Object.keys(localStorage)
          .filter((k) => k.startsWith("aura-wear-key"))
          .map((k) => JSON.parse(localStorage[k])),
      );
      const oldKey = keys.find((k) => k.id === first.id),
        pairKey = keys.find((k) => k.id === second.id);
      for (let i = 0; i < 2; i++) {
        const j = oldKey.order.indexOf(pairKey.order[i]);
        const cell = await p
          .locator(".wearResults article")
          .nth(i)
          .locator(".wearPoint")
          .first()
          .innerText();
        assert(
          cell.includes(
            (lang === "en"
              ? ["Pass", "Try again", "Love it"]
              : ["لا يناسبني", "أجرّبه مجددًا", "أحببته"])[j],
          ),
        );
      }
      p.on("dialog", (d) => d.accept());
      await p.locator("#launch").click();
      await p.getByRole("button", { name: /Save now|حفظ الآن/ }).click();
      await p.waitForTimeout(120);
      const payload = requests.find(Boolean);
      assert(
        payload && !/wear|rematch|started|orderKey|dueAt|context/.test(payload),
      );
      assert(!payload.includes(first.id) && !payload.includes(second.id));
      await p.keyboard.press("Escape");
      await click("wearReturn");
      await p.waitForURL("**/fragrance/*");
      await p.goBack();
      await p.waitForSelector(".wearResults");
      await p.evaluate(
        (k) => localStorage.removeItem(k),
        "aura-wear-key-v1:" + second.id,
      );
      await p.reload();
      await p.waitForSelector("main [role=alert]");
      await hide();
      if (width === 360 && lang === "ar") {
        await p.goto(base + "discovery");
        for (const i of [0, 2, 5]) await click("sample:" + i);
        await p.evaluate((initial) => {
          // Deterministic second permutation for this isolated browser test only.
          const queue =
            initial.join() === "0,2,5" ? [0, 0] : [4294967295, 4294967295];
          const original = crypto.getRandomValues.bind(crypto);
          crypto.getRandomValues = (a) => {
            if (queue.length && a instanceof Uint32Array) {
              a[0] = queue.shift();
              return a;
            }
            return original(a);
          };
        }, oldKey.order);
        await click("wearStart:kit");
        await hide();
        await click("wearpresence:0");
        await click("wearSave");
        const id = await p.evaluate(() => history.state.wear);
        assert.notDeepEqual(
          await p.evaluate(
            (k) => JSON.parse(localStorage[k]).order,
            "aura-wear-key-v1:" + id,
          ),
          oldKey.order,
        );
        assert.deepEqual(
          (await state()).find((x) => x.id === first.id),
          first,
        );
        await p.evaluate((k) => {
          const x = JSON.parse(localStorage[k]);
          x.cells[1][0].presence = 2;
          localStorage[k] = JSON.stringify(x);
        }, "aura-wear-v1:" + id);
        await click("wearpresence:1");
        await click("wearSave");
        assert.match(await p.innerText(".wearActions"), /نافذة/);
        assert.equal(
          (await state()).find((x) => x.id === id).cells[1][0].presence,
          2,
        );
        await p.goto(base + "wear/history");
        await hide();
      }
      if (width === 360 && lang === "ar") {
        const startTrio = async () => {
          await p.goto(base + "discovery");
          for (const i of [0, 2, 5]) await click("sample:" + i);
          await click("wearStart:kit");
          return p.evaluate(() => history.state.wear);
        };
        const open = async (id) => {
          await p.locator("main a[href='/wear/history']").click();
          await p
            .locator(".wearRow")
            .filter({ hasText: id.slice(0, 6) })
            .click();
        };
        const backTwice = async () => {
          await p.goBack();
          await p.waitForSelector(".wearRow");
          await p.goBack();
          await p.waitForSelector(".wearScene");
        };
        const record = async (i) => {
          await click("wearLetter:" + i);
          await click("wearpresence:0");
        };
        const trio = await startTrio();
        await click("wearpresence:1");
        await click("wearstrength:1");
        for (const score of [2, 0, 0]) await click("wearpreference:" + score);
        await click("wearUndo");
        assert.equal(
          await el("wearpreference:2").getAttribute("aria-pressed"),
          "true",
        );
        await record(1);
        await record(2);
        await click("wearPhase:1");
        await record(0);
        await click("wearSave");
        await p.clock.setFixedTime(new Date("2026-01-12T07:32:00Z"));
        await p.reload();
        await p.waitForSelector(".wearScene");
        for (const a of ["wearPhase:1", "wearLetter:1"])
          assert.equal(await el(a).getAttribute("aria-pressed"), "true");
        const another = await startTrio();
        for (const i of [0, 1, 2]) await record(i);
        await click("wearSave");
        await open(trio);
        await open(another);
        await click("wearReview");
        await backTwice();
        assert.equal(await el("wearConfirm").count(), 0);
        await hide();
        await p.evaluate(() => {
          Storage.prototype.setItem = function () {
            throw Error("blocked");
          };
        });
        await click("wearReview");
        await click("wearConfirm");
        await hide();
        assert.equal((await state()).find((x) => x.id === trio).locked, false);
        await p.reload();
        await p.waitForSelector(".wearScene");
        await p.evaluate((k) => {
          const x = JSON.parse(localStorage[k]);
          x.cells[1][1].presence = 2;
          localStorage[k] = JSON.stringify(x);
        }, "aura-wear-v1:" + trio);
        await click("wearReview");
        await click("wearConfirm");
        await hide();
        assert.match(await p.innerText(".wearActions"), /نافذة/);
        await open(first.id);
        await click("wearPrepare");
        await click("wearPair:1");
        await click("wearPair:2");
        await click("wearAgain");
        await open(another);
        await click("wearLetter:2");
        await backTwice();
        assert.equal(await el("wearLetter:2").count(), 0);
        assert.equal(
          await el("wearLetter:0").getAttribute("aria-pressed"),
          "true",
        );
        await hide();
        assert.deepEqual(errors, []);
        console.log(
          "PASS locked reload, conflict, quota, direct hour, double undo, history C, prompt isolation",
        );
      }
      console.log("all stages OK");
      console.log(width, lang, "stage1 OK");
      await ctx.close();
    }
} finally {
  await browser?.close();
  await new Promise((r) => server.httpServer.close(r));
}
