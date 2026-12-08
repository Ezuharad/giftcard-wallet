// Saves screenshots of the main screens (light and dark, iPhone 13 mini
// size) to screenshots/, using the sample data from test/fixtures.js.
//
//   npm run screenshots

const fs = require("fs");
const path = require("path");
const { launchBrowser, openApp, sleep } = require("../test/harness");
const { makeData, makeKeychain } = require("../test/fixtures");

const OUT = path.join(__dirname, "..", "screenshots");

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await launchBrowser();
  const shots = [];
  for (const scheme of ["light", "dark"]) {
    const app = await openApp(browser, { data: makeData(), keychain: makeKeychain(), colorScheme: scheme });
    const { page, sheet } = app;
    const shot = async (name, fullPage = false) => {
      await sleep(450);
      const file = path.join(OUT, `${name}-${scheme}.png`);
      await page.screenshot({ path: file, fullPage });
      shots.push(file);
    };
    const closeSheet = async () => { await sheet().locator("#done, #cancel").first().click(); await sleep(400); };
    await shot("1-cards");
    await page.click('.gc[data-id="c1"]'); await shot("2-card-code128");
    await sheet().locator("#spend").click(); await sleep(400);
    for (const k of "12.5") await sheet().locator(`[data-k="${k}"]`).click();
    await shot("3-spend");
    await sheet().locator("#cancel").click(); await sleep(400);
    await closeSheet();
    await page.click('.gc[data-id="c3"]'); await shot("4-card-pdf417");
    await closeSheet();
    await page.click('.gc[data-id="c2"]'); await shot("5-card-qr");
    await closeSheet();
    await page.fill("#q", "hmdpt"); await shot("6-search");
    await page.fill("#q", ""); await page.dispatchEvent("#q", "input");
    await page.click('[data-act="add"].add-btn'); await shot("7-new-card");
    await closeSheet();
    await page.click('[data-act="tab"][data-id="archive"]'); await shot("8-archive");
    await page.click('[data-act="settings"]'); await shot("9-settings");
    await app.close();
  }
  await browser.close();
  console.log(`Saved ${shots.length} screenshots to ${path.relative(process.cwd(), OUT) || OUT}/`);
})().catch(e => { console.error(e); process.exit(1); });
