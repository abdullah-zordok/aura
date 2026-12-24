// Blind test flow: autosave, tabs, hidden names, favourite, picker and mobile cloud button.
import { preview } from "vite";
import { chromium } from "playwright";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";
const start = (port) =>
  preview({ preview: { host: "127.0.0.1", port, strictPort: true } });
const server = await start(4715).catch((e) => {
  if (e.code !== "EACCES") throw e;
  return start(14715);
});
const base = server.resolvedUrls.local[0];
const shell =
  process.env.LOCALAPPDATA +
  "/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-win64/chrome-headless-shell.exe";
const shots = process.env.AURA_EVIDENCE;
const browser = await chromium.launch({
  executablePath: existsSync(shell) ? shell : undefined,
});
try {
  for (const [width, en] of [
    [390, false],
    [1440, true],
    [390, true],
    [1440, false],
  ]) {
    const context = await browser.newContext({
      viewport: { width, height: width === 390 ? 844 : 900 },
      hasTouch: width === 390,
      reducedMotion: "reduce",
    });
    const issues = [];
    const open = async (path) => {
      const p = await context.newPage();
      p.setDefaultTimeout(4000);
      p.on("pageerror", (e) => issues.push(e.message));
      p.on("console", (m) => m.type() === "error" && issues.push(m.text()));
      p.on("response", (r) => r.status() >= 400 && issues.push(r.url()));
      await p.goto(base + path);
      return p;
    };
    const el = (p, a) => p.locator(`[data-do="${a}"]`).first();
    const press = (p, a) =>
      width === 390 ? el(p, a).tap() : el(p, a).press("Enter");
    const fits = async (p, name) => {
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        width + " overflow " + name,
      );
      if (!shots) return;
      await p.evaluate(() => {
        scrollTo(0, 0);
        return document.fonts.ready;
      });
      await p.screenshot({
        path: `${shots}/${name}-${en ? "en" : "ar"}-${width}.png`,
        fullPage: true,
      });
    };
    const names = /Sylve|Sola|Flor|Rive|Brume|Zeste|Rosea|Nacre|Fenn|Serein|Cendre/i;
    const hidden = async (p) => {
      const html = await p.locator("html").innerHTML();
      const main = await p.locator("main").innerHTML();
      assert.doesNotMatch(main + (await p.title()), names);
      assert.doesNotMatch(main, /--tone|class="bottle"/);
      assert(!html.includes("revealArt"));
    };

    // Opening the test without a set leads straight into choosing one.
    const a = await open("blind");
    if (en) await press(a, "lang");
    assert.equal(await a.locator(".shopFlow li").count(), 3);
    assert(await el(a, "blindKit").isDisabled());
    await fits(a, "start");
    for (const i of [0, 4, 7]) await press(a, "sample:" + i);
    await press(a, "blindKit");
    await a.waitForSelector(".blindRate");
    await hidden(a);

    // Nothing has to be pressed for a reload to bring everything back.
    await press(a, "feel:1");
    await press(a, "score:2");
    await press(a, "nextVial");
    await press(a, "feel:3");
    await a.reload();
    await a.waitForSelector(".blindRate");
    await hidden(a);
    assert.equal(await el(a, "code:1").getAttribute("aria-pressed"), "true");
    assert.equal(await el(a, "feel:3").getAttribute("aria-pressed"), "true");
    await fits(a, "rate");

    // A second tab opens the same test and both follow each other.
    const b = await open("blind");
    await b.waitForSelector(".blindRate");
    await press(b, "score:0");
    await a.waitForFunction(
      () =>
        document.querySelector('[data-do="score:0"]')?.ariaPressed === "true",
    );
    await press(a, "code:2");
    await press(a, "feel:0");
    await press(a, "score:1");
    await press(a, "advance");
    await b.waitForSelector(".blind .matrix");
    await hidden(a);
    await hidden(b);
    await a.reload();
    await a.waitForSelector(".blind .matrix");
    await press(a, "advance");
    await a.waitForSelector(".revealed");
    await b.waitForSelector(".revealed");
    const locked = await a.evaluate(() => localStorage.getItem("aura-blind-v1"));
    assert.equal(JSON.parse(locked).books[0].stage, 2);

    // One action keeps the favourite and says where it is.
    assert(await el(a, "keepWinner").isDisabled());
    assert.equal(await a.locator(".revealed .primary:visible").count(), 1);
    await fits(a, "revealed");
    await press(a, "winner:1");
    const kept = await a.locator('[data-do="winner:1"] .name').innerText();
    await fits(a, "picked");
    await press(a, "keepWinner");
    assert((await a.locator(".kept").innerText()).includes(kept));
    await fits(a, "saved");
    await a.reload();
    assert((await a.locator(".kept").innerText()).includes(kept));
    // An older tab must not overwrite the favourite with its own list.
    await press(b, "winner:1");
    await b.waitForSelector(".kept");
    await a.locator('.kept a[href="/wardrobe"]').click();
    await a.reload();
    assert((await a.locator(".keptShelf li").first().innerText()).includes(kept));
    await fits(a, "wardrobe");

    // A second test and a retest of the same set.
    await a.goto(base + "blind");
    await press(a, "chooseTrial");
    for (const i of [1, 5, 6]) await press(a, "sample:" + i);
    await press(a, "blindKit");
    await hidden(a);
    assert.equal(await a.locator('[data-do^="session:"]').count(), 2);
    await a.reload();
    await a.waitForSelector(".blindRate");
    await press(a, "session:0");
    await a.waitForSelector(".revealed");
    await press(a, "askRestart");
    await press(a, "restartTrial");
    await a.waitForSelector(".blindRate");
    await hidden(a);
    await a.reload();
    await a.waitForSelector(".blindRate");
    assert.equal(await a.locator('.blindRate [aria-pressed="true"]').count(), 1);

    // Deleting in one tab never comes back from the other.
    await b.waitForSelector(".blindRate");
    await press(a, "askErase");
    await press(a, "eraseTrial");
    await press(a, "askErase");
    await press(a, "eraseTrial");
    await b.waitForSelector(".blindStart");
    await b.reload();
    await b.waitForSelector(".blindStart");
    assert.equal(await b.locator("[data-do^='session:']").count(), 0);

    // On small screens the cloud button takes its own row.
    for (const path of ["", "bag", "discovery", "blind"]) {
      await a.goto(base + path);
      await a.locator("#launch").waitFor();
      const clash = await a.evaluate(() => {
        const box = (e) => e.getBoundingClientRect();
        const launch = box(
          document.querySelector("#labs-cloud").shadowRoot.querySelector("#launch"),
        );
        return [...document.querySelectorAll("header, header a, .buy, .startBar")].some((e) => {
          const r = box(e);
          return launch.left < r.right && launch.right > r.left && launch.top < r.bottom && launch.bottom > r.top;
        });
      });
      assert(!clash, width + " cloud button covers " + path);
      await fits(a, "cloud-" + (path || "home"));
    }
    assert.deepEqual(issues, []);
    await context.close();
    console.log(width, en ? "EN" : "AR", "PASS blind test flow");
  }
  // The server locks a revealed round by its identifier. Even with the same
  // letter order, a retest must be sent as a new round after a reload.
  const p = await browser.newPage();
  p.setDefaultTimeout(4000);
  const sent = [];
  await p.addInitScript(() => {
    crypto.getRandomValues = (list) => list.fill(0);
  });
  await p.route("**/api/workspace", (route) => {
    if (route.request().method() === "PUT")
      sent.push(route.request().postDataJSON().state.trials);
    return route.fulfill({ status: 503, json: { error: "offline" } });
  });
  p.on("dialog", (d) => d.accept());
  const click = (a) => p.locator(`[data-do="${a}"]`).first().click();
  const upload = async () => {
    const n = sent.length;
    await p.locator("#launch").click();
    await p.getByRole("button", { name: "حفظ الآن" }).click();
    while (sent.length === n) await p.waitForTimeout(50);
    await p.locator("dialog footer button").click();
  };
  await p.goto(base + "blind");
  for (const i of [0, 4, 7]) await click("sample:" + i);
  await click("blindKit");
  await p.reload();
  await upload();
  for (const i of [0, 1, 2]) {
    await click("code:" + i);
    await click("feel:0");
    await click("score:0");
  }
  await click("advance");
  await click("advance");
  await upload();
  await click("askRestart");
  await click("restartTrial");
  await p.reload();
  await upload();
  assert.equal(sent[0][0].ids, null);
  assert.equal(sent[1][0].token, sent[0][0].token);
  assert.equal(sent[2][0].ids, null);
  assert.notEqual(sent[2][0].token, sent[0][0].token);
  console.log("PASS cloud identifiers");
} finally {
  await browser.close();
  await server.close();
}
