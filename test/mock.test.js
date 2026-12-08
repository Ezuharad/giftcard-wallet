// The interactive mock (npm run mock) starts, runs the app, and its pretend
// camera's sample photo can be scanned into a new card.

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("child_process");
const path = require("path");
const { launchBrowser, sleep } = require("./harness");

let browser, server, url;
before(async () => {
  browser = await launchBrowser();
  server = spawn(process.execPath, [path.join(__dirname, "..", "mock", "server.js")], { env: { ...process.env, PORT: "0" } });
  url = await new Promise((resolve, reject) => {
    server.stdout.on("data", d => { const m = String(d).match(/http:\/\/localhost:\d+/); if (m) resolve(m[0]); });
    server.on("exit", c => reject(new Error("mock server exited " + c)));
  });
});
after(async () => { await browser.close(); server.kill(); });

test("mock: runs the app with sample cards, and the pretend camera's photo scans", async () => {
  const page = await browser.newPage({ viewport: { width: 1200, height: 950 } });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  try {
    await page.goto(url);
    const app = page.frameLocator("#screen iframe");
    await app.locator(".gc").first().waitFor({ timeout: 15000 });
    assert.equal(await app.locator(".gc").count(), 4);
    await app.locator(".add-btn[data-act=add]").click(); await sleep(450);
    await app.locator("#scan").click(); await sleep(450);
    await app.locator("#camera").click();
    await page.locator("#camSample").click();
    await app.locator("#fnum[value]").waitFor();
    for (let i = 0; i < 60 && !(await app.locator("#fnum").inputValue()); i++) await sleep(100);
    assert.equal(await app.locator("#fnum").inputValue(), "6006491299990001");
    assert.equal(await page.locator("#errors").isHidden(), true, await page.locator("#errors").textContent());
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});
