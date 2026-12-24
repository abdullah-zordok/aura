import { preview } from "vite";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const start = (port) =>
  preview({ preview: { host: "127.0.0.1", port, strictPort: true } });
const server = await start(4715).catch((e) => {
  if (e.code !== "EACCES") throw e;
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
  const issues = [];
  for (const width of [390, 1440, 768, 360]) {
    const page = await browser.newPage({
      hasTouch: width <= 390,
      viewport: { width, height: width === 1440 ? 900 : 844 },
      reducedMotion: width === 1440 ? "no-preference" : "reduce",
    });
    page.setDefaultTimeout(3000);
    page.on("console", (m) => {
      if (m.type() === "error") issues.push(m.text());
    });
    page.on("pageerror", (e) => issues.push(String(e)));
    page.on("response", (r) => {
      if (r.status() >= 400) issues.push(r.url());
    });
    await page.addInitScript(() => {
      window.cls = 0;
      new PerformanceObserver((l) => {
        for (const x of l.getEntries())
          if (!x.hadRecentInput) window.cls += x.value;
      }).observe({ type: "layout-shift", buffered: true });
      new PerformanceObserver(
        (l) => (window.lcp = l.getEntries().at(-1).startTime),
      ).observe({ type: "largest-contentful-paint", buffered: true });
    });
    const el = (a) => page.locator('[data-do="' + a + '"]').first();
    const click = (a) => el(a).click();
    const go = (s) =>
      page
        .locator('a[href="/' + s + '"]')
        .first()
        .click();
    async function snap(n, fullPage = true) {
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.allSettled(
          document.getAnimations().map((a) => a.finished),
        );
      });
      const extra = await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      if (extra) issues.push([width, n, extra]);
      if (fullPage && (await page.locator(".product").count())) {
        const checks = await page.evaluate(() => {
          const bar = document.querySelector(".buy").getBoundingClientRect();
          const covers = [
            ...document.querySelectorAll(".personal button,.personal textarea"),
          ].some((b) => b.getBoundingClientRect().bottom > bar.top);
          const ratios = [
            ...document.querySelectorAll(".stage .slot .vial"),
          ].map(
            (v) =>
              v.getBoundingClientRect().width /
              v.parentElement.getBoundingClientRect().width,
          );
          return { covers, ratios };
        });
        if (checks.covers) issues.push([width, n, "price overlap"]);
        if (checks.ratios.some((r) => r < 0.69 || r > 0.79))
          issues.push([width, n, checks.ratios]);
        if (n === "discovery") console.log("vial/slot", width, checks);
      }
      await page.screenshot({
        path:
          process.env.AURA_ARCHIVE === "keep"
            ? undefined
            : "qa/" + width + "-" + n + ".png",
        fullPage,
      });
    }
    await page.goto(server.resolvedUrls.local[0]);
    await page.waitForTimeout(900);
    console.log(width, await page.evaluate(() => [window.lcp, window.cls]));
    const proof6 = async (name, fullPage = true) => {
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.allSettled(
          document.getAnimations().map((a) => a.finished),
        );
        scrollTo(0, 0);
      });
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        name,
      );
      assert(
        await page
          .locator(".logo img")
          .evaluate(
            (i) =>
              i.naturalWidth > 0 &&
              i.alt === "" &&
              i.width >= 26 &&
              getComputedStyle(i).transform === "none",
          ),
      );
      assert.equal(
        await page.getByRole("link", { name: "AURA", exact: true }).count(),
        1,
      );
      await page.screenshot({
        path:
          process.env.AURA_ARCHIVE === "keep"
            ? undefined
            : "qa/round6/" + name + ".png",
        fullPage,
      });
    };
    assert.equal(
      await page.locator("link[rel=icon]").getAttribute("href"),
      "/brand/favicon.svg",
    );
    assert(
      await page.evaluate(async () => {
        const img = new Image();
        img.src = "/brand/favicon.svg";
        await img.decode();
        return img.naturalWidth > 0;
      }),
    );
    await proof6(
      width === 1440
        ? "desktop"
        : width === 390
          ? "mobile"
          : "home-ar-" + width,
      false,
    );
    await click("lang");
    await proof6("home-en-" + width, false);
    await click("lang");
    await snap("home", false);
    await click("scene:1");
    await click("scene:2");
    await click("layer:2");
    await snap("layers");
    await click("lang");
    await click("scene:0");
    await snap("en", false);
    await click("lang");
    await go("finder");
    for (const n of [0, 1, 1, 2]) {
      await click("answer:" + n);
      await click("next");
    }
    await click("answer:5");
    await click("prev");
    await click("next");
    assert.equal(await el("answer:5").getAttribute("aria-pressed"), "true");
    await click("next");
    await snap("results");
    await click("fromFinder");
    assert.equal(await el("sample:1").count(), 0);
    assert.equal(await page.locator(".slot .vial").count(), 2);
    await snap("matched-set");
    await click("sample:3");
    assert(await el("add").isEnabled());
    await page.goBack();
    await go("fragrance/sylve");
    await click("layer:1");
    await click("size:1");
    await page.fill("#gift", "لِـنُور");
    await click("wrap");
    await click("lang");
    assert.equal(await page.inputValue("#gift"), "لِـنُور");
    assert.match(await page.innerText("#price"), /630/);
    await snap("product");
    await el("preview").focus();
    await page.keyboard.press("Enter");
    await page.waitForSelector("dialog[open]");
    await snap("preview", false);
    await click("unbox");
    await snap("opened", false);
    await click("unbox");
    await page.keyboard.press("Escape");
    assert(await el("preview").evaluate((b) => b === document.activeElement));
    await click("add");
    await go("finder");
    await click("reset");
    await go("bag");
    await click("edit:0");
    await page.fill("#gift", "For You");
    await snap("latin");
    await click("add");
    await go("discovery");
    await click("sample:0");
    await click("sample:0");
    await click("sample:1");
    await click("sample:2");
    assert(await el("add").isDisabled());
    await click("sample:3");
    assert(await el("sample:0").isDisabled());
    assert(
      await page
        .locator(".vial")
        .first()
        .evaluate((v) => v.clientWidth > 20),
    );
    assert.equal(await page.innerText("#cost"), "");
    assert.equal((await page.innerText("main")).match(/90 SAR/g)?.length, 1);
    await snap("discovery");
    await click("add");
    await go("review");
    await click("confirm");
    assert.match(await page.innerText("main"), /720/);
    assert(
      !(
        await page.evaluate(() => JSON.stringify(localStorage) + location.href)
      ).includes("For You"),
    );
    await snap("receipt");
    await go("bag");
    await go("receipt");
    assert.match(await page.innerText("main"), /720/);
    await go("gift");
    await snap("gift");
    await click("giftset");
    for (const j of [0, 1, 2]) await click("sample:" + j);
    await click("swap:1");
    await click("sample:3");
    assert.equal(
      await page.locator(".slot .vial b").nth(1).textContent(),
      "Rive",
    );
    await click("ribbon:1");
    await click("card:2");
    await page.fill("#message", "نور & Jo <3");
    await click("lang");
    assert.equal(await page.inputValue("#message"), "نور & Jo <3");
    await snap("set-gift");
    await click("preview");
    await snap("set-wrapped", false);
    await click("unbox");
    await snap("set-open", false);
    await click("close");
    await click("add");
    await click("edit:0");
    assert.equal(await page.inputValue("#message"), "نور & Jo <3");
    await page.fill("#message", "هديتي To Noor");
    await click("lang");
    assert.match(await page.innerText("#price"), /120/);
    await click("add");
    for (const message of ["نُور + Aya", "نُور + Layla"]) {
      await go("gift");
      await click("giftitem:0");
      await click("ribbon:2");
      await click("card:1");
      await page.fill("#message", message);
      await page.fill("#gift", "نُور • JO");
      assert.match(await page.innerText("#price"), /480/);
      await click("add");
    }
    assert.equal(await page.locator(".row").count(), 3);
    await click("edit:1");
    assert.equal(await page.inputValue("#message"), "نُور + Aya");
    await click("ribbon:1");
    await page.fill("#message", "For Aya <b>هدية</b>");
    await click("add");
    await go("review");
    await click("confirm");
    assert.match(await page.innerText("main"), /1,080/);
    assert.match(await page.innerText("main"), /For Aya <b>هدية/);
    assert.match(await page.innerText("main"), /هديتي To Noor/);
    assert(
      !(
        await page.evaluate(() => location.href + JSON.stringify(localStorage))
      ).includes("Aya"),
    );
    await snap("gift-receipt");
    await go("collection");
    await click("fav:1");
    await snap("collection");
    await go("fragrance/sola");
    await page.reload();
    await page.waitForSelector("#gift");
    await page.goBack();
    assert.equal(await el("fav:1").getAttribute("aria-pressed"), "true");
    await click("wipe");
    const shot = async (name) => {
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.allSettled(
          document.getAnimations().map((a) => a.finished),
        );
        scrollTo(0, 0);
      });
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await page.screenshot({
        path:
          process.env.AURA_ARCHIVE === "keep"
            ? undefined
            : "qa/round3/" + name + ".png",
        fullPage: true,
      });
    };
    await go("collection");
    await click("sceneFamily:3");
    await shot(
      width === 1440
        ? "desktop"
        : width === 390
          ? "mobile"
          : "gallery-" + width,
    );
    await click("sceneFamily:2");
    await click("familyOnly");
    assert.equal(await page.locator("article").count(), 3);
    await go("fragrance/rosea");
    assert(await el("size:1").isDisabled());
    await click("layer:2");
    await click("related:8");
    assert.equal(await page.locator("article").count(), 3);
    await click("clear");
    await go("gift");
    await click("giftitem:5");
    assert.match(await page.innerText("#price"), /400/);
    await go("discovery");
    for (const j of [4, 0, 7]) await click("sample:" + j);
    await click("wrap");
    await click("card:1");
    await page.fill("#message", "SECRET-NOTE");
    await click("add");
    await go("review");
    await click("confirm");
    await click("record:0");
    await click("mood:1");
    await click("rate:2");
    await click("time:1");
    await click("mood:2");
    await click("rate:1");
    assert.equal(
      await page.evaluate(() => localStorage.getItem("aura-tasting-v1")),
      null,
    );
    await click("slot:1");
    await click("mood:0");
    await click("slot:2");
    await click("time:2");
    await click("rate:2");
    await click("slot:0");
    await click("saveBook");
    assert(
      !(await page.evaluate(() => JSON.stringify(localStorage))).includes(
        "SECRET-NOTE",
      ),
    );
    await page.reload();
    await page.waitForSelector(".journal");
    assert.equal(await el("rate:2").getAttribute("aria-pressed"), "true");
    await click("rate:0");
    await click("undoBook");
    assert.equal(await el("rate:2").getAttribute("aria-pressed"), "true");
    await click("time:1");
    await shot(
      width === 1440
        ? "feature"
        : width === 390
          ? "feature-mobile"
          : "journal-" + width,
    );
    await click("compare");
    assert.equal(await page.locator(".shared").count(), 1);
    assert.equal(await page.locator(".loved").count(), 2);
    await shot(width === 1440 ? "result" : "result-" + width);
    await click("lang");
    await shot(width === 390 ? "arabic" : "arabic-" + width);
    await click("volume:1");
    await click("fullBottle");
    assert.match(page.url(), /brume/);
    await click("lang");
    assert.match(await page.innerText("#price"), /630/);
    await click("add");
    assert.match(await page.innerText("main"), /100 ml/);
    await go("collection");
    await go("journal");
    await click("askDelete");
    await click("deleteBook");
    assert.equal(await page.locator(".journal").count(), 0);
    await click("wipe");
    await page.evaluate(() =>
      localStorage.setItem("aura-tasting-v1", "broken"),
    );
    await page.reload();
    await go("collection");
    await go("journal");
    await click("retryJournal");
    assert.equal(
      await page.evaluate(() => localStorage.getItem("aura-tasting-v1")),
      "broken",
    );
    await page.evaluate(() => localStorage.removeItem("aura-tasting-v1"));
    await click("retryJournal");
    await go("finder");
    for (const n of [0, 0, 0, 0]) {
      await click("answer:" + n);
      await click("next");
    }
    for (const n of [2, 5, 8, 11, 20]) await click("answer:" + n);
    await click("next");
    assert.equal(await page.locator("article").count(), 0);
    await click("prev");
    await click("answer:2");
    await click("next");
    await click("fromFinder");
    assert(await el("add").isDisabled());
    await snap("limited");
    await go("finder");
    await click("reset");
    await page.evaluate(() => localStorage.setItem("aura-v1", "broken"));
    await page.reload();
    await page.waitForSelector('[data-do="answer:0"]');
    assert(await el("next").isDisabled());
    const proof = async (title, fullPage = true) => {
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.allSettled(
          document.getAnimations().map((a) => a.finished),
        );
        scrollTo(0, 0);
      });
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      if (await page.locator(".bStage").count())
        assert(
          await page.evaluate(() => {
            const title = document
              .querySelector(".bStage small")
              .getBoundingClientRect();
            return [...document.querySelectorAll(".spray")].every(
              (v) => v.getBoundingClientRect().top > title.bottom + 4,
            );
          }),
        );
      await page.screenshot({
        path:
          process.env.AURA_ARCHIVE === "keep"
            ? undefined
            : "qa/round4/" + title + ".png",
        fullPage,
      });
    };
    await click("wipe");
    await go("discovery");
    for (const i of [0, 4, 7]) await click("sample:" + i);
    await click("wrap");
    await click("card:1");
    await page.fill("#message", "SECRET-GIFT");
    await click("add");
    await go("discovery");
    for (const i of [2, 3, 5]) await click("sample:" + i);
    await click("add");
    await go("review");
    await click("confirm");
    await click("record:0");
    await click("mood:1");
    await page.goBack();
    await click("record:1");
    await click("mood:2");
    await page.goBack();
    await click("record:0");
    assert.equal(await el("mood:1").getAttribute("aria-pressed"), "true");
    await page.goBack();
    await click("blindReceipt:0");
    const concealed = async () =>
      assert(
        !/Brume|Sylve|Nacre|SECRET-GIFT/i.test(
          await page.locator("main").innerHTML(),
        ),
      );
    await concealed();
    await click("feel:0");
    assert(await el("nextVial").isDisabled());
    await click("score:2");
    await page.goBack();
    await click("blindReceipt:1");
    assert.equal(await el("feel:0").getAttribute("aria-pressed"), "false");
    await click("feel:4");
    await click("session:0");
    assert.equal(await el("feel:0").getAttribute("aria-pressed"), "true");
    await click("nextVial");
    await click("feel:2");
    await click("score:1");
    await click("lang");
    await proof(
      width === 1440 ? "desktop" : width === 390 ? "mobile" : "blind-" + width,
    );
    const original = await page.evaluate(() =>
      localStorage.getItem("aura-blind-v1"),
    );
    assert(!original.includes("SECRET-GIFT"));
    const order = JSON.parse(original).books[0].ids;
    await page.reload();
    await page.waitForSelector(".blindRate");
    assert.equal(await el("score:1").getAttribute("aria-pressed"), "true");
    await click("nextVial");
    await click("feel:1");
    await click("score:0");
    await click("phase:1");
    await click("feel:2");
    await click("score:2");
    await click("phase:0");
    await click("advance");
    await concealed();
    await proof(
      width === 1440
        ? "feature"
        : width === 390
          ? "feature-mobile"
          : "compare-" + width,
    );
    await click("revise");
    await click("advance");
    await click("lang");
    await concealed();
    if (width === 390) await proof("arabic");
    await click("advance");
    const names = [
      "Sylve",
      "Sola",
      "Flor",
      "Rive",
      "Brume",
      "Zeste",
      "Rosea",
      "Nacre",
    ];
    for (const [j, id] of order.entries())
      assert((await el("winner:" + j).innerText()).includes(names[id]));
    await click("winner:0");
    assert(
      await page.evaluate(
        () =>
          document.querySelectorAll(".revealArt")[0].getBoundingClientRect()
            .left <
          document.querySelectorAll(".revealArt")[2].getBoundingClientRect()
            .left,
      ),
    );
    await proof(width === 1440 ? "result" : "reveal-" + width);
    await click("winner:" + order.indexOf(4));
    await click("keepWinner");
    assert.match(await page.innerText(".kept"), /Brume/);
    await page.reload();
    await page.waitForSelector(".revealed");
    assert.equal(
      await el("winner:" + order.indexOf(4)).getAttribute("aria-pressed"),
      "true",
    );
    await click("blindSize:1");
    await click("toBottle");
    assert.match(page.url(), /brume/);
    await click("lang");
    assert.match(await page.innerText("#price"), /630/);
    await click("add");
    await go("blind");
    await click("askErase");
    await click("eraseTrial");
    assert.equal(await page.locator(".blind").count(), 1);
    await click("askErase");
    await click("eraseTrial");
    assert.equal(await page.locator(".blind").count(), 0);
    await go("wardrobe");
    assert.match(await page.innerText(".keptShelf"), /Brume/);
    await go("discovery");
    for (const i of [1, 4, 6]) await click("sample:" + i);
    await click("blindKit");
    assert.match(await page.innerText("h1"), /Blind scent test/);
    await click("wipe");
    const capture5 = async (name) => {
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.allSettled(
          document.getAnimations().map((a) => a.finished),
        );
        scrollTo(0, 0);
      });
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        name,
      );
      await page.screenshot({
        path:
          process.env.AURA_ARCHIVE === "keep"
            ? undefined
            : "qa/round5/" + name + ".png",
        fullPage: true,
      });
    };
    await page.evaluate(() => {
      const entries = Array.from({ length: 3 }, () => [
        [2, 1],
        [-1, -1],
        [-1, -1],
      ]);
      localStorage.setItem(
        "aura-tasting-v1",
        JSON.stringify({ version: 1, books: [{ ids: [4, 0, 7], entries }] }),
      );
    });
    await go("collection");
    await page.reload();
    await go("journal");
    assert.equal(await el("mood:2").getAttribute("aria-pressed"), "true");
    await go("collection");
    await click("sceneFamily:4");
    await capture5("green-" + width);
    await page.fill("#query", "green tea");
    await page.press("#query", "Enter");
    assert.equal(await page.locator("article").count(), 2);
    await page.fill("#query", "zzz");
    await page.press("#query", "Enter");
    assert.equal(await page.locator("article").count(), 0);
    await click("clear");
    await click("expand");
    await page.selectOption('[data-index="3"]', "2");
    await click("duoFamily");
    assert.equal(await page.locator("#third option[value='0']").count(), 0);
    assert.equal(await page.locator("#third option[value='11']").count(), 0);
    await page.selectOption('[data-duo="1"]', "11");
    assert.equal(await el("buildSet").count(), 0);
    await page.selectOption('[data-duo="1"]', "10");
    assert.equal(await page.locator(".pairNote").count(), 6);
    await capture5(
      width === 1440 ? "desktop" : width === 390 ? "mobile" : "duo-" + width,
    );
    await el("noteStep:1").focus();
    await page.keyboard.press("Enter");
    assert.match(await page.innerText(".duoArt"), /Green tea/);
    await click("toggleSkip");
    await click("omit:17");
    assert.equal(await el("buildSet").count(), 0);
    await click("omit:17");
    await click("toggleSkip");
    await page.selectOption("#third", "9");
    await capture5(
      width === 1440
        ? "feature"
        : width === 390
          ? "feature-mobile"
          : "heart-" + width,
    );
    await click("lang");
    await click("noteStep:2");
    await capture5(width === 390 ? "arabic" : "ar-" + width);
    await click("buildSet");
    if (await el("confirmReplace").count()) await click("confirmReplace");
    assert.equal(await el("sample:0").count(), 0);
    assert.equal(await el("sample:11").count(), 0);
    assert.deepEqual(await page.locator(".slot .vial b").allTextContents(), [
      "Fenn",
      "Cendre",
      "Serein",
    ]);
    await capture5("kit-" + width);
    await click("wrap");
    await click("card:2");
    await page.fill("#message", "GIFT-ONLY");
    await click("add");
    await go("review");
    await click("confirm");
    await click("lang");
    assert.match(await page.innerText("main"), /120 SAR/);
    await capture5(width === 1440 ? "result" : "order-" + width);
    await click("blindReceipt:0");
    assert(
      !/Fenn|Cendre|Serein|GIFT-ONLY/.test(
        await page.locator("main").innerHTML(),
      ),
    );
    await click("feel:1");
    await page.reload();
    await page.waitForSelector(".blindRate");
    assert.equal(await el("feel:1").getAttribute("aria-pressed"), "true");
    assert(
      !(await page.evaluate(() => JSON.stringify(localStorage))).includes(
        "GIFT-ONLY",
      ),
    );
    await go("collection");
    await go("journal");
    assert.equal(await el("mood:2").getAttribute("aria-pressed"), "true");
    await go("gift");
    await click("giftitem:11");
    assert.match(await page.innerText("main"), /Sample sold out/);
    assert.match(await page.innerText("#price"), /470/);
    await go("collection");
    await page.fill("#query", "شاي");
    await page.press("#query", "Enter");
    await go("fragrance/serein");
    assert(await el("size:1").isDisabled());
    await click("duoItem:9");
    await page.waitForSelector(".guide");
    await go("finder");
    for (const j of [3, 3, 1, 2]) {
      await click("answer:" + j);
      await click("next");
    }
    await click("answer:20");
    await click("next");
    await click("duoRank");
    assert.equal(await page.locator("#third option[value='10']").count(), 0);
    await go("blind");
    await go("wardrobe");
    await proof6("empty-" + width);
    await el("shelfNew").focus();
    await page.keyboard.press("Enter");
    await click("shelfLevel:0");
    await click("shelfSkip:15");
    await click("shelfApply");
    assert.equal(await el("shelfAdd:8").count(), 0);
    assert.equal(
      await page.evaluate(() => localStorage.getItem("aura-wardrobe-v1")),
      null,
    );
    await go("collection");
    await click("clear");
    for (const i of [1, 4, 7]) await click("fav:" + i);
    await go("wardrobe");
    await click("shelfAdd:1");
    await click("shelfAdd:4");
    await go("blind");
    await click("score:2");
    for (const i of [1, 2]) {
      await click("code:" + i);
      await click("feel:2");
      await click("score:1");
    }
    await click("advance");
    await click("advance");
    await page.locator('.lineup button:has-text("Fenn")').click();
    await click("keepWinner");
    await page.locator(".revealed a[href='/wardrobe']").click();
    assert.match(await page.innerText(".keptShelf li"), /Fenn/);
    await click("shelfAdd:8");
    assert(
      await page.evaluate(
        () => document.activeElement.getAttribute("href") === "/fragrance/fenn",
      ),
    );
    assert.equal(await page.locator(".displayBottle").count(), 3);
    assert.equal(await el("shelfAdd:8").count(), 0);
    assert(
      await page
        .locator(".closetTitle img")
        .evaluate((i) => i.naturalWidth > 0 && i.alt === ""),
    );
    await proof6(
      width === 1440
        ? "feature"
        : width === 390
          ? "feature-mobile"
          : "shelf-" + width,
    );
    await click("lang");
    await proof6(width === 390 ? "arabic" : "shelf-ar-" + width);
    await click("shelfRemove:4");
    await click("shelfUndo");
    assert.equal(await page.locator(".displayBottle").count(), 3);
    await click("shelfNew");
    await click("shelfOcc:3");
    await click("shelfLevel:2");
    await click("shelfApply");
    await click("shelfAdd:7");
    await click("shelfSuggest");
    await click("shelfEdit");
    await click("shelfLevel:1");
    await click("shelfApply");
    await click("shelfSave");
    const state = await page.evaluate(() =>
      localStorage.getItem("aura-wardrobe-v1"),
    );
    assert(!state.includes("GIFT-ONLY"));
    assert.equal(JSON.parse(state).shelves[1].strength, 1);
    await page.reload();
    await page.waitForSelector(".cabinet");
    await click("shelfSwitch:1");
    await proof6(width === 1440 ? "result" : "saved-" + width);
    await click("shelfAsk");
    await click("shelfDelete");
    assert.equal(await el("shelfSwitch:1").count(), 0);
    await click("shelfUndo");
    assert.equal(await el("shelfSwitch:1").count(), 1);
    await click("lang");
    await go("discovery");
    for (const i of [1, 2, 3]) await click("sample:" + i);
    await click("blindKit");
    await go("wardrobe");
    if (width <= 390) await el("mixShelf").tap();
    else await el("mixShelf").press("Enter");
    const proof7 = async (file) => {
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.allSettled(
          document.getAnimations().map((a) => a.finished),
        );
        scrollTo(0, 0);
      });
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        "overflow " + file,
      );
      await page.screenshot({
        path:
          process.env.AURA_ARCHIVE === "keep"
            ? undefined
            : "qa/round7/" + file + ".png",
        fullPage: true,
      });
    };
    assert.equal(await page.locator(".mixLight .bottle").count(), 2);
    await click("lang");
    await proof7("wardrobe-ar-" + width);
    await click("lang");
    await page.locator("#mixEvent").selectOption("0");
    const selectMix = (k, i) =>
      page.locator('[data-mix="' + k + '"]').selectOption(String(i));
    if ((await page.locator('[data-mix="1"]').inputValue()) === "8")
      await selectMix(1, 5);
    await selectMix(0, 8);
    await selectMix(1, 9);
    if (await el("mixApply").count()) await click("mixApply");
    assert.equal(await page.locator(".unison").count(), 2);
    await proof7(
      width === 1440 ? "desktop" : width === 390 ? "mobile" : "studio-" + width,
    );
    await selectMix(1, 0);
    await proof7(
      width === 1440
        ? "feature"
        : width === 390
          ? "feature-mobile"
          : "preview-" + width,
    );
    await click("lang");
    await proof7(width === 360 ? "arabic" : "preview-ar-" + width);
    await click("lang");
    await click("mixCancel");
    await click("mixName");
    await click("mixSave");
    assert.match(await page.locator(".mixStore p").innerText(), /32/);
    await page.fill("#pairName", "Green شاي");
    await click("mixSave");
    await page.fill("#pairName", "ندى Dawn");
    await click("mixSave");
    const stored = await page.evaluate(() =>
      localStorage.getItem("aura-pairs-v1"),
    );
    assert.deepEqual(JSON.parse(stored), [
      { title: "ندى Dawn", ids: [8, 9], event: 0 },
    ]);
    await page.locator(".mixSuggest button").first().click();
    await click("mixApply");
    await click("mixLoad:0");
    await click("mixAdd");
    await click("mixCancel");
    await click("mixAdd");
    await proof7("review-" + width);
    await click("mixKeep:1");
    assert.equal(await page.locator(".slot .vial").count(), 3);
    await proof7(width === 1440 ? "result" : "set-" + width);
    await page.goBack();
    await click("mixDelete");
    await click("mixConfirm");
    assert.equal(await el("mixLoad:0").count(), 0);
    await go("collection");
    await click("duoFamily");
    await click("mixGuide");
    assert.equal(await page.locator(".mixLight .bottle").count(), 2);
    await go("blind");
    await page.clock.install();
    await click("remind:1");
    await go("collection");
    await page.clock.fastForward(61000);
    await click("returnTrial");
    await page.waitForSelector(".blindRate");
    assert.equal(await page.locator(".alarm").count(), 0);
    await go("collection");
    await click("duoFamily");
    await click("mixGuide");
    await page.fill("#pairName", "After rain");
    await click("mixSave");
    await page.reload();
    await click("mixLoad:0");
    assert.equal(await page.inputValue("#pairName"), "After rain");
    const exclusions = page.locator(".mixIdeas details");
    if (!(await exclusions.evaluate((d) => d.open)))
      await exclusions.locator("summary").click();
    const firstId = Number(await page.locator('[data-mix="0"]').inputValue());
    const { scents } = await import("../domain.ts");
    const skipped = scents[firstId].layers[0];
    await click("mixSkip:" + skipped);
    assert(await el("mixAdd").isDisabled());
    for (const item of await page.locator(".mixSuggest button").all()) {
      const ids = (await item.getAttribute("data-do"))
        .split(":")
        .slice(1)
        .map(Number);
      assert(ids.every((i) => !scents[i].layers.includes(skipped)));
    }
    await click("mixSkip:" + skipped);
    await click("mixAdd");
    assert.equal(await page.locator(".slot .vial").count(), 2);
    await page.locator(".sampleList button:not(.picked)").first().click();
    assert.equal(await page.locator(".slot .vial").count(), 3);
    await click("wipe");
    if ((await page.locator("html").getAttribute("lang")) === "ar")
      await click("lang");
    const proof8 = async (file) => {
      await page.mouse.move(1, 1);
      if (await page.locator(".plane").count()) {
        assert.equal(
          await page.locator('.plane [aria-pressed="true"]').count(),
          1,
        );
      }
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.allSettled(
          document.getAnimations().map((a) => a.finished),
        );
        scrollTo(0, 0);
      });
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        "overflow " + file,
      );
      await page.screenshot({
        path:
          process.env.AURA_ARCHIVE === "keep"
            ? undefined
            : "qa/round8/" + file + ".png",
        fullPage: true,
      });
    };
    await go("discovery");
    for (const i of [12, 13, 14]) await click("sample:" + i);
    await go("collection");
    await click("galleryPick:12");
    await proof8("catalog-" + width);
    if (!(await page.locator('[data-index="0"]').isVisible()))
      await click("expand");
    await page.selectOption('[data-index="0"]', "0");
    await page.fill("#query", "Sylve");
    await page.press("#query", "Enter");
    if (width <= 390) await el("geoStart:0").tap();
    else await el("geoStart:0").press("Enter");
    const checkMap = async () => {
      const rects = await page
        .locator(".plane button")
        .evaluateAll((bs) => bs.map((b) => b.getBoundingClientRect().toJSON()));
      assert.equal(rects.length, 16);
      for (const [i, a] of rects.entries()) {
        assert(a.width >= 44 && a.height >= 44);
        for (const b of rects.slice(i + 1))
          assert(
            a.right <= b.left + 0.1 ||
              b.right <= a.left + 0.1 ||
              a.bottom <= b.top + 0.1 ||
              b.bottom <= a.top + 0.1,
          );
      }
      assert.equal(await page.locator(".atlasList button").count(), 15);
    };
    await checkMap();
    const suffix =
      width === 1440 ? "desktop" : width === 390 ? "mobile" : "map-" + width;
    await proof8(suffix);
    await click("lang");
    await checkMap();
    await proof8("ar-" + suffix);
    await click("geoFar");
    await proof8(width === 360 ? "arabic" : "contrast-ar-" + width);
    await click("lang");
    await click("geoNear");
    await click("geoFilter");
    for (const i of [2, 5, 8, 11, 20]) await click("geoSkip:" + i);
    assert.equal(await page.locator(".atlasList button").count(), 0);
    await click("geoReset");
    await click("geoList");
    await page.fill("#atlasText", "kelp");
    await page.press("#atlasText", "Enter");
    assert.equal(await page.locator(".atlasList button").count(), 1);
    await el("geoRow:13").press("Enter");
    await click("geoResetText");
    await page.selectOption("#origin", "13");
    if (width <= 390) await el("geoPick:15").tap();
    else await el("geoPick:15").press("Enter");
    await proof8(
      width === 1440
        ? "feature"
        : width === 390
          ? "feature-mobile"
          : "select-" + width,
    );
    await go("fragrance/faro");
    await proof8(width === 1440 ? "result" : "result-" + width);
    await click("geoStart:15");
    await click("geoPick:13");
    await click("geoCompare");
    await page.selectOption("#third", "0");
    await click("buildSet");
    await click("cancelReplace");
    await go("discovery");
    assert.deepEqual(await page.locator(".slot .vial b").allTextContents(), [
      "Arbor",
      "Maris",
      "Lumi",
    ]);
    await go("collection");
    assert.equal(await page.inputValue("#query"), "Sylve");
    await click("geoStart:0");
    await page.goBack();
    await page.waitForSelector("#query");
    assert.equal(await page.inputValue('[data-index="0"]'), "0");
    assert.equal(await page.inputValue("#query"), "Sylve");
    const proof9 = async (file) => {
      await page.mouse.move(1, 1);
      await page.evaluate(async () => {
        await document.fonts.ready;
        scrollTo(0, 0);
        await Promise.allSettled(
          document.getAnimations().map((a) => a.finished),
        );
      });
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        "overflow " + file,
      );
      await page.screenshot({
        path:
          process.env.AURA_ARCHIVE === "keep"
            ? undefined
            : "qa/round9/" + file + ".png",
        fullPage: true,
      });
    };
    await click("geoStart:0");
    await page.fill("#atlasText", "خشب cedar");
    await click("lang");
    assert.equal(await page.inputValue("#atlasText"), "خشب cedar");
    await click("lang");
    if (width <= 390) await el("tasteOpen").tap();
    else await el("tasteOpen").press("Enter");
    await click("tasteSource:1");
    assert.equal(await page.locator(".tasteBox").count(), 0);
    await go("discovery");
    await click("add");
    await go("review");
    await click("confirm");
    await click("record:0");
    await click("rate:2");
    await click("tasteOpen");
    await click("tasteSource:1");
    assert.equal(await page.locator(".tasteBox section").count(), 3);
    await page.goBack();
    await click("time:1");
    await click("rate:1");
    await click("slot:1");
    await click("rate:2");
    await click("time:2");
    await click("rate:0");
    await click("slot:2");
    await click("rate:2");
    await click("saveBook");
    await go("discovery");
    for (const i of [0, 5, 8]) await click("sample:" + i);
    await click("wrap");
    await click("card:2");
    await page.fill("#message", "Local رسالة");
    await click("blindKit");
    for (const i of [0, 1, 2]) {
      await click("code:" + i);
      await click("feel:2");
      await click("score:2");
    }
    await click("advance");
    assert.equal(await el("tasteOpen").count(), 0);
    await click("advance");
    await page.locator(".resultMore > summary").click();
    await click("tasteOpen");
    await click("tasteSource:2");
    assert.equal(await page.locator(".tasteField button").count(), 3);
    await click("tasteSource:0");
    assert.equal(await page.locator(".tasteField button").count(), 8);
    assert.equal(await el("tasteDot:4").count(), 1);
    assert.equal(await el("tasteDot:7").count(), 1);
    const key9 =
      width === 1440 ? "desktop" : width === 390 ? "mobile" : "view-" + width;
    await proof9(key9);
    await click("lang");
    await proof9("ar-" + key9);
    await click("tasteTime:2");
    await click("tasteDot:14");
    assert(await page.locator(".audit").evaluate((d) => d.open));
    await proof9(width === 360 ? "arabic" : "history-" + width);
    await click("lang");
    await click("tasteTime:-1");
    await click("tasteFresh");
    const current9 = () => page.locator(".tasteBox h3").allTextContents();
    const before9 = await current9();
    assert(
      before9.every(
        (n) =>
          ![
            "Arbor",
            "Maris",
            "Lumi",
            "Sylve",
            "Zeste",
            "Fenn",
            "Brume",
            "Nacre",
          ].includes(n),
      ),
    );
    await click("tastePin:0");
    assert(await el("tasteSwap:0").isDisabled());
    await click("tasteSwap:1");
    assert.equal((await current9())[0], before9[0]);
    assert.notEqual((await current9())[1], before9[1]);
    await click("tasteUndo");
    assert.deepEqual(await current9(), before9);
    await proof9(
      width === 1440
        ? "feature"
        : width === 390
          ? "feature-mobile"
          : "edit-" + width,
    );
    await click("tasteFilters");
    for (const i of [2, 5, 8, 11, 20]) await click("tasteSkip:" + i);
    assert.equal(await page.locator(".tasteBox").count(), 0);
    for (let i = 0; i < 5; i++) await click("tasteUndo");
    assert.deepEqual(await current9(), before9);
    await click("tasteSave");
    assert.deepEqual(
      await page.evaluate(() =>
        JSON.parse(localStorage.getItem("aura-taste-v1")),
      ),
      { source: 0, freshOnly: true },
    );
    assert.match(await el("tasteAdd").innerText(), /120/);
    await click("tasteAdd");
    await click("tasteCancel");
    await go("discovery");
    assert.deepEqual(await page.locator(".slot .vial b").allTextContents(), [
      "Sylve",
      "Zeste",
      "Fenn",
    ]);
    await page.goBack();
    await click("tasteAdd");
    await click("tasteReplace");
    assert.deepEqual(
      await page.locator(".slot .vial b").allTextContents(),
      before9,
    );
    assert.equal(await page.inputValue("#message"), "Local رسالة");
    assert.match(await page.innerText("#price"), /120/);
    assert(
      !(await page.evaluate(() => JSON.stringify(localStorage))).includes(
        "Local رسالة",
      ),
    );
    await proof9(width === 1440 ? "result" : "box-" + width);
    await page.goBack();
    await page.reload();
    await page.waitForSelector(".tasteBox");
    assert.equal(await el("tasteFresh").getAttribute("aria-pressed"), "true");
    await click("costStart:1");
    assert.equal(await page.locator(".costCard").count(), 2);
    assert.deepEqual(
      await page
        .locator("[data-cost]")
        .evaluateAll((nodes) => nodes.map((n) => n.value)),
      ["5", "8"],
    );
    await page.goBack();
    await click("tasteForget");
    assert.equal(
      await page.evaluate(() => localStorage.getItem("aura-taste-v1")),
      null,
    );
    await page.close();
  }
  assert.deepEqual(issues, []);
  console.log("OK");
} finally {
  await browser?.close();
  await new Promise((r) => server.httpServer.close(r));
}
