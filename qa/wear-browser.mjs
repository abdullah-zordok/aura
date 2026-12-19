import { preview } from "vite";
import { chromium } from "playwright";
import { existsSync } from "node:fs";
const out = process.env.AURA_EVIDENCE,
  mode = process.argv[2];
const exe =
  process.env.LOCALAPPDATA +
  "/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-win64/chrome-headless-shell.exe";
const server = await preview({
  build: { outDir: process.env.AURA_BUILD || "dist" },
  preview: { host: "127.0.0.1", port: 5715, strictPort: false },
});
let browser;
try {
  const base = server.resolvedUrls.local[0];
  browser = await chromium.launch({
    executablePath: existsSync(exe) ? exe : undefined,
  });
  const p = await browser.newPage({
    viewport: { width: 360, height: 800 },
    reducedMotion: "reduce",
  });
  const cdp = await p.context().newCDPSession(p);
  await cdp.send("Network.enable");
  let bytes = 0;
  cdp.on("Network.loadingFinished", (e) => {
    bytes += e.encodedDataLength;
  });
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  for (const path of [
    "discovery",
    "blind",
    "collection",
    ...(mode === "after" ? ["wear", "wear/history", "rematch"] : []),
  ]) {
    const runs = [];
    for (let i = 0; i < 3; i++) {
      bytes = 0;
      await p.goto(base + path);
      await p.waitForSelector("main");
      const ms = await p.evaluate(async () => {
        await document.fonts.ready;
        return Math.round(performance.now());
      });
      await p.waitForTimeout(60);
      runs.push([ms, bytes]);
    }
    console.log(path, runs.sort((a, b) => a[0] - b[0])[1]);
    if (out)
      await p.screenshot({
        path: out + "/" + mode + "-" + path.replace("/", "-") + ".png",
      });
  }
  await p.close();
} finally {
  await browser?.close();
  await new Promise((r) => server.httpServer.close(r));
}
