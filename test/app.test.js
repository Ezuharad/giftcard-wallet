// App behaviour: the card list, a card's sheet, spending and adding money,
// archiving at $0, new and edited cards (numbers in the Keychain), photo
// scanning, search and settings. Today is fixed to Nov 20, 2026 (fixtures.js).

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const bwipjs = require("bwip-js");
const { launchBrowser, openApp, sleep } = require("./harness");
const { makeData, makeKeychain } = require("./fixtures");

let browser;
before(async () => { browser = await launchBrowser(); });
after(async () => { await browser.close(); });

// Open the app with fresh sample data; fail the test on any page error.
async function withApp(fn, opts = {}) {
  const app = await openApp(browser, { data: makeData(), keychain: makeKeychain(), ...opts });
  try {
    await fn(app);
    assert.deepEqual(app.errors, [], "page errors");
    assert.equal(app.ctx.scriptError, undefined, "script error");
  } finally {
    await app.close();
  }
}
const tapKeys = async (sheet, digits) => { for (const k of digits) await sheet.locator(`[data-k="${k}"]`).click(); };
const names = page => page.$$eval("#cardList .gc .name", els => els.map(e => e.textContent.trim()));
const sheetOpen = async () => sleep(420);

test("cards: active cards with balances and bars; total; used-up cards only in the Archive", () => withApp(async ({ page }) => {
  const rows = await page.$$eval("#cardList .gc", els => els.map(r => ({
    id: r.dataset.id, amt: r.querySelector(".amt").textContent,
    bar: parseFloat(r.querySelector(".meter i").style.width), meta: r.querySelector(".meta").textContent,
    l4: r.querySelector(".l4") && r.querySelector(".l4").textContent })));
  // Most recently used first.
  assert.deepEqual(rows.map(r => r.id), ["c2", "c1", "c4", "c3"]);
  const c1 = rows.find(r => r.id === "c1");
  assert.equal(c1.amt, "$28.25");
  assert.equal(c1.meta, "••7890 · of $50.00");
  assert.equal(c1.bar, 56.5);
  assert.equal(c1.l4, "••7890");
  assert.equal(rows.find(r => r.id === "c3").bar, 100);
  assert.equal(await page.textContent(".hero-amt"), "$159.50");
  await page.click('[data-act="tab"][data-id="archive"]');
  assert.deepEqual(await names(page), ["Pine Market"]);
  assert.match(await page.textContent(".gc .meta"), /Used up Oct 11, 2026/);
}));

test("card sheet: barcode, number to copy, PIN hidden until tapped, history", () => withApp(async ({ page, sheet, ctx }) => {
  await page.click('.gc[data-id="c1"]'); await sheetOpen();
  const s = sheet();
  assert.equal(await s.locator("svg.bc").count(), 1, "a barcode is drawn");
  assert.equal(await s.locator(".bc-num").textContent(), "6006 4912 3456 7890");
  await s.locator("#copynum").click();
  await sleep(150);
  assert.deepEqual(ctx.copied, ["6006491234567890"]);
  assert.equal(await s.locator("#pin .val").textContent(), "••••");
  await s.locator("#pin").click();
  assert.equal(await s.locator("#pin .val").textContent(), "4821");
  assert.deepEqual(await s.locator(".hist .h-row .main > div:first-child").allTextContents(), ["Spent", "Spent", "Added card"]);
  assert.match(await s.locator(".hist .h-row").first().textContent(), /Notebook/);
}));

test("card sheet: every barcode type draws; 'none' shows just the number", () => withApp(async ({ page, sheet }) => {
  for (const [id, cls] of [["c2", "sq"], ["c3", "pdf"]]) {
    await page.click(`.gc[data-id="${id}"]`); await sheetOpen();
    assert.equal(await sheet().locator(`svg.bc.${cls}`).count(), 1, id);
    await sheet().locator("#done").click(); await sleep(400);
  }
  await page.click('.gc[data-id="c4"]'); await sheetOpen();
  assert.equal(await sheet().locator("svg.bc").count(), 0);
  assert.equal(await sheet().locator(".bc-num").textContent(), "LC88812345", "letters: as typed");
}));

test("spend: lowers the balance, logs it with its note, and can't go below $0", () => withApp(async ({ page, sheet, saved, lastToast }) => {
  await page.click('.gc[data-id="c1"]'); await sheetOpen();
  await sheet().locator("#spend").click(); await sheetOpen();
  await tapKeys(sheet(), "30");
  assert.match(await sheet().locator("#after").textContent(), /More than the \$28.25/);
  assert.equal(await sheet().locator("#ok").isDisabled(), true);
  await tapKeys(sheet(), "⌫⌫");
  await tapKeys(sheet(), "10.25");
  assert.equal(await sheet().locator("#after").textContent(), "$18.00 left after this");
  await sheet().locator("#note").fill("Two paperbacks");
  await sheet().locator("#ok").click(); await sleep(400);
  assert.equal(lastToast(), "Spent $10.25 · $18.00 left");
  assert.equal(await page.textContent('.gc[data-id="c1"] .amt'), "$18.00");
  const d = await saved();
  const c1 = d.cards.find(c => c.id === "c1");
  assert.deepEqual(c1.log.at(-1).cents, -1025);
  assert.equal(c1.log.at(-1).note, "Two paperbacks");
  assert.equal(await sheet().locator(".hero-amt").textContent(), "$18.00", "the card's sheet updates too");
}));

test("spend to $0: the card goes to the Archive; adding money brings it back", () => withApp(async ({ page, sheet, saved, lastToast }) => {
  await page.click('.gc[data-id="c4"]'); await sheetOpen();
  await sheet().locator("#spend").click(); await sheetOpen();
  await sheet().locator("#all").click();
  await sheet().locator("#ok").click(); await sleep(500);
  assert.equal(lastToast(), "Lantern Cinema is used up · moved to Archive");
  assert.equal(await page.locator(".layer:not(.closing)").count(), 0, "the card's sheet closed too");
  assert.ok(!(await names(page)).includes("Lantern Cinema"));
  assert.ok((await saved()).cards.find(c => c.id === "c4").archived);

  await page.click('[data-act="tab"][data-id="archive"]');
  assert.deepEqual(await names(page), ["Lantern Cinema", "Pine Market"]);
  await page.click('.gc[data-id="c4"]'); await sheetOpen();
  assert.equal(await sheet().locator("#spend").count(), 0, "nothing to spend");
  await sheet().locator("#add").click(); await sheetOpen();
  await tapKeys(sheet(), "15");
  await sheet().locator("#ok").click(); await sleep(400);
  assert.equal(lastToast(), "Added $15.00 · Lantern Cinema is back in Cards");
  assert.deepEqual(await names(page), ["Pine Market"]);
  assert.equal((await saved()).cards.find(c => c.id === "c4").archived, undefined);
}));

test("history: undoing a change puts the money back", () => withApp(async ({ page, sheet, saved }) => {
  await page.click('.gc[data-id="c2"]'); await sheetOpen();
  await sheet().locator("[data-x=x3]").click(); await sheetOpen();
  await sheet().locator("#yes").click(); await sleep(400);
  assert.equal(await page.textContent('.gc[data-id="c2"] .amt'), "$25.00");
  assert.deepEqual((await saved()).cards.find(c => c.id === "c2").log, []);
}));

test("new card: number and PIN go to the Keychain, never data.json", () => withApp(async ({ page, sheet, saved, ctx, lastToast }) => {
  await page.click(".add-btn[data-act=add]"); await sheetOpen();
  const s = sheet();
  assert.equal(await s.locator("#savecard").isDisabled(), true);
  await s.locator("#fstore").fill("Maple Hardware");
  await s.locator("#fnum").fill("5050 1234 9999");
  await s.locator("#fpin").fill("2468");
  await s.locator("#fbal").fill("40");
  await s.locator("#fnotes").fill("From work");
  assert.equal(await s.locator("#fpreview svg.bc").count(), 1, "the barcode is previewed");
  await s.locator("[data-color=red]").click();
  await s.locator("#savecard").click(); await sleep(400);
  assert.equal(lastToast(), "Added Maple Hardware · $40.00");
  const d = await saved();
  const c = d.cards.find(x => x.store === "Maple Hardware");
  assert.deepEqual({ start: c.start, color: c.color, notes: c.notes, format: c.format }, { start: 4000, color: "red", notes: "From work", format: "code128" });
  assert.ok(!JSON.stringify(d).includes("5050") && !JSON.stringify(d).includes("2468"), "no number or PIN in data.json");
  assert.deepEqual(JSON.parse(ctx.keychain["goucher.card." + c.id]), { number: "5050 1234 9999", pin: "2468" });
  assert.equal(await page.textContent(`.gc[data-id="${c.id}"] .l4`), "••9999");
}));

test("edit card: changing the balance logs a correction; setting $0 archives it", () => withApp(async ({ page, sheet, saved }) => {
  await page.click('.gc[data-id="c3"]'); await sheetOpen();
  await sheet().locator("#edit").click(); await sheetOpen();
  await sheet().locator("#fbal").fill("92.50");
  await sheet().locator("#fstore").fill("Home Depot");
  await sheet().locator("#savecard").click(); await sleep(400);
  let c3 = (await saved()).cards.find(c => c.id === "c3");
  assert.equal(c3.store, "Home Depot");
  assert.deepEqual([c3.log[0].kind, c3.log[0].cents], ["fix", -750]);
  assert.equal(await sheet().locator(".hero-amt").textContent(), "$92.50");
  await sheet().locator("#edit").click(); await sheetOpen();
  await sheet().locator("#fbal").fill("0");
  await sheet().locator("#savecard").click(); await sleep(500);
  c3 = (await saved()).cards.find(c => c.id === "c3");
  assert.ok(c3.archived);
}));

test("edit card: delete removes it and its Keychain item", () => withApp(async ({ page, sheet, saved, ctx }) => {
  await page.click('.gc[data-id="c1"]'); await sheetOpen();
  await sheet().locator("#edit").click(); await sheetOpen();
  await sheet().locator("#delete").click(); await sheetOpen();
  await sheet().locator("#yes").click(); await sleep(500);
  assert.equal((await saved()).cards.find(c => c.id === "c1"), undefined);
  assert.equal("goucher.card.c1" in ctx.keychain, false);
  assert.equal(await page.locator(".layer:not(.closing)").count(), 0, "every sheet of the card closed");
}));

test("scan: a photo's barcode fills in the number and type", async () => {
  const png = await bwipjs.toBuffer({ bcid: "pdf417", text: "77001234567890123", scale: 3, paddingwidth: 30, paddingheight: 30, backgroundcolor: "FFFFFF" });
  const photo = { b64: png.toString("base64"), width: 600, height: 300 };
  await withApp(async ({ page, sheet, ctx, lastToast }) => {
    await page.click(".add-btn[data-act=add]"); await sheetOpen();
    await sheet().locator("#scan").click(); await sheetOpen();
    await sheet().locator("#library").click();
    for (let i = 0; i < 50 && !(await page.locator("#fnum").inputValue()); i++) await sleep(100);
    assert.deepEqual(ctx.photosAsked, ["library"]);
    assert.equal(await page.locator("#fnum").inputValue(), "77001234567890123");
    assert.equal(await page.locator("#fformat").inputValue(), "pdf417");
    assert.equal(lastToast(), "Barcode found");
  }, { photo });
});

test("scan: no barcode in the photo says so; cancelling the camera does nothing", async () => {
  // A blank picture: one white pixel.
  const blank = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGP4DwABAQEAG7buVgAAAABJRU5ErkJggg==";
  await withApp(async ({ page, sheet }) => {
    await page.click(".add-btn[data-act=add]"); await sheetOpen();
    await sheet().locator("#scan").click(); await sheetOpen();
    await sheet().locator("#camera").click();
    for (let i = 0; i < 50 && !(await page.locator("text=No barcode found").count()); i++) await sleep(100);
    assert.equal(await page.locator("text=No barcode found").count(), 1);
  }, { photo: { b64: blank, width: 1, height: 1 } });
  await withApp(async ({ page, sheet, ctx }) => {
    await page.click(".add-btn[data-act=add]"); await sheetOpen();
    await sheet().locator("#scan").click(); await sheetOpen();
    await sheet().locator("#camera").click(); await sleep(400);
    assert.deepEqual(ctx.photosAsked, ["camera"]);
    assert.equal(await page.locator("#fnum").inputValue(), "");
    assert.equal(await page.locator(".layer:not(.closing)").count(), 1, "back on the form");
  }, { photo: null });
});

test("search: fuzzy matches on store, notes, number and balance", () => withApp(async ({ page }) => {
  const q = async text => { await page.fill("#q", text); return names(page); };
  assert.deepEqual(await q("juniper"), ["Juniper Books"]);
  assert.deepEqual(await q("jun"), ["Juniper Books"]);
  assert.deepEqual(await q("hmdpt"), ["Home Depot Supply"], "letters in order");
  assert.deepEqual(await q("homedepot"), ["Home Depot Supply"], "without the space");
  assert.deepEqual(await q("cinmea"), ["Lantern Cinema"], "a typo");
  assert.deepEqual(await q("garden"), ["Home Depot Supply"], "notes");
  assert.deepEqual(await q("7890"), ["Juniper Books"], "end of the number");
  assert.deepEqual(await q("$12"), ["Lantern Cinema"], "balance");
  assert.equal(await page.locator(".hero").isHidden(), true, "the total hides while searching");
  await page.fill("#q", "zzzz");
  assert.match(await page.textContent("#cardList"), /No matches/);
  await page.click(".search .clear");
  assert.equal((await names(page)).length, 4);
}));

test("settings: sort by store or balance", () => withApp(async ({ page, saved }) => {
  await page.click('[data-act="settings"]'); await sheetOpen();
  await page.click('[data-sort="store"]');
  assert.deepEqual(await names(page), ["Harbor Coffee", "Home Depot Supply", "Juniper Books", "Lantern Cinema"]);
  await page.click('[data-sort="balance"]');
  assert.deepEqual(await names(page), ["Home Depot Supply", "Juniper Books", "Harbor Coffee", "Lantern Cinema"]);
  assert.equal((await saved()).settings.sort, "balance");
}));

test("empty: a first run has no cards and offers to add one", () => withApp(async ({ page }) => {
  assert.match(await page.textContent(".empty"), /No gift cards yet/);
  await page.click(".pill[data-act=add]"); await sheetOpen();
  assert.equal(await page.locator("#fstore").count(), 1);
}, { data: null, keychain: {} }));

test("sort by store: a store's cards sit together, with a space before the next store", async () => {
  const data = makeData();
  // A second Juniper Books card, typed a little differently, used most recently.
  data.cards.push({ id: "c6", store: "juniper  books ", start: 1000, format: "code128", color: "blue", notes: "", created: Date.now(), used: Date.now(), log: [] });
  data.settings.sort = "store";
  await withApp(async ({ page }) => {
    const rows = () => page.$$eval("#cardList .gc", els => els.map(r => [r.dataset.id, r.classList.contains("next-store")]));
    assert.deepEqual(await rows(), [["c2", false], ["c3", true], ["c6", true], ["c1", false], ["c4", true]],
      "Harbor, Home Depot, then both Juniper Books cards (most recently used first) together, then Lantern");
    const gap = await page.$eval("#cardList", l => [l.classList.contains("by-store"), getComputedStyle(l).rowGap]);
    assert.deepEqual(gap, [true, "4px"]);
    const tops = await page.$$eval("#cardList .gc", els => els.map(r => r.getBoundingClientRect()));
    assert.ok(tops[3].top - tops[2].bottom < tops[2].top - tops[1].bottom, "same store closer than a new store");
    // Searching ranks by match instead: no groups.
    await page.fill("#q", "juniper");
    assert.equal(await page.$eval("#cardList", l => l.classList.contains("by-store")), false);
    assert.equal(await page.locator("#cardList .next-store").count(), 0);
    await page.fill("#q", ""); await page.dispatchEvent("#q", "input");
    assert.equal(await page.locator("#cardList .next-store").count(), 3);
  }, { data });
  // Other sorts aren't grouped.
  await withApp(async ({ page }) => {
    assert.equal(await page.locator("#cardList .next-store").count(), 0);
    assert.equal(await page.$eval("#cardList", l => l.classList.contains("by-store")), false);
  });
});

test("store map: one rectangle per store sized by money; tapping one shows only its cards", async () => {
  const data = makeData();
  data.cards.push({ id: "c6", store: "Juniper Books", start: 2500, format: "code128", color: "blue", notes: "", created: Date.now(), used: Date.now(), log: [] });
  await withApp(async ({ page }) => {
    const tiles = await page.$$eval("#storeMap .tm", els => els.map(t => [t.dataset.id, t.getBoundingClientRect().width * t.getBoundingClientRect().height]));
    assert.deepEqual(tiles.map(t => t[0]), ["home depot supply", "juniper books", "harbor coffee", "lantern cinema"], "most money first; both Juniper Books cards are one store");
    const ratio = tiles[1][1] / tiles[0][1];
    assert.ok(Math.abs(ratio - 5325 / 10000) < 0.03, `Juniper's area is 53% of Home Depot's (got ${ratio.toFixed(3)})`);
    assert.match(await page.locator('#storeMap [data-id="home depot supply"]').innerText(), /Home Depot Supply\s+\$100\.00/);

    await page.click('#storeMap [data-id="juniper books"]');
    assert.equal(await page.textContent(".hero-amt"), "$53.25");
    assert.equal(await page.textContent(".hero-sub"), "2 cards at Juniper Books");
    assert.deepEqual(await page.$$eval("#cardList .gc", els => els.map(r => r.dataset.id)), ["c6", "c1"]);
    assert.equal(await page.locator("#storeMap.picked .tm.on").count(), 1);

    // Searching looks through every card; clearing it brings the pick back.
    await page.fill("#q", "harbor");
    assert.deepEqual(await page.$$eval("#cardList .gc", els => els.map(r => r.dataset.id)), ["c2"]);
    await page.click("[data-act=qclear]");
    assert.deepEqual(await page.$$eval("#cardList .gc", els => els.map(r => r.dataset.id)), ["c6", "c1"]);

    // Tapping it again shows everything.
    await page.click('#storeMap [data-id="juniper books"]');
    assert.equal(await page.textContent(".hero-amt"), "$184.50");
    assert.equal(await page.locator("#cardList .gc").count(), 5);
    assert.equal(await page.locator("#storeMap.picked").count(), 0);

    // Another tab forgets the pick.
    await page.click('#storeMap [data-id="lantern cinema"]');
    assert.equal(await page.locator("#cardList .gc").count(), 1);
    await page.click("[data-act=tab][data-id=archive]");
    await page.click("[data-act=tab][data-id=cards]");
    assert.equal(await page.locator("#cardList .gc").count(), 5);
  }, { data });
});

test("store map: a picked store's last card used up shows every card again; one store, no map", async () => {
  const data = makeData();
  data.cards = data.cards.filter(c => c.id === "c4" || c.id === "c2");
  await withApp(async ({ page, sheet }) => {
    await page.click('#storeMap [data-id="lantern cinema"]');
    assert.equal(await page.locator("#cardList .gc").count(), 1);
    await page.click(".gc[data-id=c4]"); await sheetOpen();
    await sheet().locator("#spend").click(); await sheetOpen();
    await sheet().locator("#all").click();
    await sheet().locator("#ok").click(); await sleep(500);
    assert.deepEqual(await page.$$eval("#cardList .gc", els => els.map(r => r.dataset.id)), ["c2"]);
    assert.equal(await page.textContent(".hero-sub"), "1 card");
    assert.equal(await page.locator("#storeMap").count(), 0, "one store left: no map");
  }, { data });
});
