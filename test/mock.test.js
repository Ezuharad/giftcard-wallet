// The interactive mock (npm run mock, built on ../scriptable-mock) runs the
// app, its pretend camera's photos scan, mouse drags work as touches, and
// the Keychain panel shows what the app stored. Uses the mouse, like a
// person at the computer.

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("child_process");
const path = require("path");
const { launchBrowser, sleep } = require("./harness");

let browser, server, url;
before(async () => {
  server = spawn(process.execPath, [path.join(__dirname, "..", "mock", "server.js")], { env: { ...process.env, PORT: "0" } });
  url = await new Promise((resolve, reject) => {
    let out = "", err = "";
    server.stdout.on("data", d => { out += d; const m = out.match(/http:\/\/localhost:\d+/); if (m) resolve(m[0]); });
    server.stderr.on("data", d => { err += d; });
    server.on("exit", c => reject(new Error("mock server exited " + c + "\n" + err)));
  });
  browser = await launchBrowser();
});
after(async () => { await browser.close(); server.kill(); });

test("mock: sample cards, scanning the camera's sample photos, swiping a sheet away, the Keychain", async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 950 } });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto(url + "/sim/sim.css");
  await page.evaluate(() => localStorage.setItem("sim.settings", JSON.stringify({ clock: "fixed", date: "2026-11-20", scheme: "light" })));
  await page.goto(url);
  const app = page.frameLocator(".app-frame");
  try {
    await app.locator(".gc").first().waitFor({ timeout: 15000 });
    assert.equal(await app.locator(".gc").count(), 4);
    assert.equal(await page.locator("#widgetsCol").isHidden(), true, "Goucher has no widgets");
    assert.match(await page.locator("#stats").innerText(), /4 cards · 1 archived · 5 numbers in the Keychain/);
    assert.match(await page.locator("#clockLabel").innerText(), /Nov 20, 2026/);

    // Each sample photo through Scan Barcode.
    const scan = async shot => {
      await app.locator("#scan").click(); await sleep(450);
      await app.locator("#camera").click();
      await page.locator(`#safari [data-shot="${shot}"]`).click();
    };
    await app.locator(".add-btn[data-act=add]").click(); await sleep(450);
    for (const [shot, num, format] of [[0, "6006491299990001", "code128"], [1, "77001234567890123", "pdf417"], [2, "HC-5531-0042", "qrcode"]]) {
      await scan(shot);
      await page.waitForFunction(n => document.querySelector(".app-frame").contentDocument.querySelector("#fnum").value === n, num, { timeout: 15000 });
      assert.equal(await app.locator("#fformat").inputValue(), format);
    }
    await scan(3);
    await app.getByText("No barcode found").waitFor({ timeout: 15000 });
    await app.locator(".layer:not(.closing) #ok").click(); await sleep(400);

    // Fill in the rest and add it: the number goes to the Keychain panel.
    await app.locator("#fstore").fill("Mock Market");
    await app.locator("#fbal").fill("20");
    await app.locator("#savecard").click(); await sleep(500);
    await page.locator("#keychain").getByText("HC-5531-0042").waitFor();

    // Drag a card's sheet down with the mouse: it closes, like a finger swipe.
    await app.locator(".gc").first().click(); await sleep(500);
    assert.equal(await app.locator(".layer:not(.closing)").count(), 1);
    const box = await page.locator(".app-frame").boundingBox();
    const x = box.x + 180, y = box.y + 420;
    await page.mouse.move(x, y); await page.mouse.down();
    for (let i = 1; i <= 12; i++) { await page.mouse.move(x, y + i * 18); await sleep(16); }
    await page.mouse.up(); await sleep(500);
    assert.equal(await app.locator(".layer:not(.closing)").count(), 0, "the sheet was swiped away");

    assert.deepEqual(errors, []);
    assert.equal(await page.locator("#banner").isVisible(), false, await page.locator("#bannerText").textContent());
  } finally {
    await page.close();
  }
});
