// Software Update (Settings → About): checks GitHub for a newer build and
// installs it over this script, keeping a backup.

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { launchBrowser, openApp, sleep, SCRIPT_FILE } = require("./harness");
const { makeData, makeKeychain } = require("./fixtures");

let browser;
before(async () => { browser = await launchBrowser(); });
after(async () => { await browser.close(); });

async function withApp(fn, opts = {}) {
  const app = await openApp(browser, { data: makeData(), keychain: makeKeychain(), ...opts });
  try { await fn(app); assert.deepEqual(app.errors, []); }
  finally { await app.close(); }
}
// A built script whose stamp line says this version and build.
const release = (version, build, extra = "") => ({ code: `// icon-color: deep-purple; icon-glyph: gift;\n// Goucher ${version} · build ${build} · abcdef1\n${extra}` });
const openAbout = async (page, sheet) => {
  await page.click('[data-act="settings"]');
  await sleep(600);
  return sheet().locator("#updval");
};

test("software update: up to date when GitHub has the same or an older build", () => withApp(async ({ page, sheet, ctx }) => {
  assert.equal(await (await openAbout(page, sheet)).innerText(), "Up to date");
  assert.equal(ctx.files[SCRIPT_FILE], "// the script as installed");
}, { release: release("0.9.0", 0) }));

test("software update: no internet, no release, or not a Goucher script: couldn't check", async () => {
  for (const r of [null, { status: 404, code: "Not Found" }, { code: "<html>not a script</html>" }, release("9.9.9", 999).code.replace("Goucher", "Gudget")].map(x => typeof x === "string" ? { code: x } : x))
    await withApp(async ({ page, sheet }) => assert.equal(await (await openAbout(page, sheet)).innerText(), "Couldn't check"), { release: r });
});

test("software update: a newer build is offered, and installing replaces the script (keeping a backup)", () => withApp(async ({ page, sheet, ctx }) => {
  assert.equal(await (await openAbout(page, sheet)).innerText(), "9.9.9 available");
  await sheet().locator("#update").click();
  await sleep(450);
  assert.match(await sheet().locator(".as-msg").innerText(), /Update to Goucher 9\.9\.9\?/);
  await sheet().locator("#yes").click();
  await sleep(700);
  assert.match(await sheet().locator(".as-msg").innerText(), /Goucher 9\.9\.9 is installed/);
  assert.equal(ctx.files[SCRIPT_FILE], release("9.9.9", 99999, "new code").code);
  assert.equal(ctx.files["/docs/Goucher/script-backup.js"], "// the script as installed");
}, { release: release("9.9.9", 99999, "new code") }));
