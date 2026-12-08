// dist/Goucher.js (the copy Scriptable runs) is src/ bundled with the page
// minified and comments removed: it must be up to date and behave exactly
// like the bundle with comments that the other tests run.

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const { launchBrowser, openApp, sleep, SCRIPT_PATH, DIST_PATH, readScript } = require("./harness");
const { makeData, makeKeychain } = require("./fixtures");
const { build } = require("../scripts/build");

let browser;
before(async () => { browser = await launchBrowser(); });
after(async () => { await browser.close(); });

test("dist: up to date with the source, and has no comments", () => {
  const dist = fs.readFileSync(DIST_PATH, "utf8");
  assert.equal(dist, build(), "run npm run build");
  assert.ok(!/^\s*\/\/(?! icon-| Goucher \d)/m.test(dist), "no comment lines but the icon and stamp lines");
  assert.ok(dist.length < readScript(SCRIPT_PATH).length);
});

// Every screen's HTML, from the given copy of the app.
async function screens(script) {
  const app = await openApp(browser, { data: makeData(), keychain: makeKeychain(), script });
  const { page, sheet } = app, out = {};
  try {
    const grab = async k => { await sleep(450); out[k] = await page.evaluate(() => {
      const b = document.body.cloneNode(true);
      b.querySelectorAll("script").forEach(x => x.remove());
      return b.innerHTML.replace(/ style="[^"]*transform[^"]*"/g, "");
    }); };
    await grab("cards");
    for (const id of ["c1", "c2", "c3", "c4"]) {
      await page.click(`.gc[data-id="${id}"]`); await grab("card-" + id);
      await sheet().locator("#done").click(); await sleep(400);
    }
    await page.fill("#q", "hmdpt"); await grab("search");
    await page.fill("#q", ""); await page.dispatchEvent("#q", "input");
    await page.click(".add-btn[data-act=add]"); await grab("new-card");
    await sheet().locator("#cancel").click(); await sleep(400);
    await page.click('[data-act="tab"][data-id="archive"]'); await grab("archive");
    assert.deepEqual(app.errors, []);
  } finally { await app.close(); }
  return out;
}

test("dist: every screen comes out exactly the same as from the source", async () => {
  const [a, b] = [await screens(SCRIPT_PATH), await screens(DIST_PATH)];
  for (const k of Object.keys(a)) assert.equal(b[k], a[k], k);
});
