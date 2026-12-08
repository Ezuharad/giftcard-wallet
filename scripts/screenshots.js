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

    // Sorted by store, with two cards from one store.
    const data = makeData();
    data.settings.sort = "store";
    data.cards.push({ id: "c6", store: "Juniper Books", start: 2500, format: "code128", color: "blue", notes: "", created: data.cards[0].created, used: data.cards[0].used + 1, log: [] });
    const sorted = await openApp(browser, { data, keychain: { ...makeKeychain(), "goucher.card.c6": JSON.stringify({ number: "6006491200004444" }) }, colorScheme: scheme });
    await sleep(450);
    const file = path.join(OUT, `10-sorted-by-store-${scheme}.png`);
    await sorted.page.screenshot({ path: file });
    shots.push(file);
    // A store picked in the map: only its cards.
    await sorted.page.click('#storeMap [data-id="juniper books"]'); await sleep(300);
    const picked = path.join(OUT, `11-store-picked-${scheme}.png`);
    await sorted.page.screenshot({ path: picked });
    shots.push(picked);
    await sorted.close();
  }
  await browser.close();
  console.log(`Saved ${shots.length} screenshots to ${path.relative(process.cwd(), OUT) || OUT}/`);
})().catch(e => { console.error(e); process.exit(1); });
