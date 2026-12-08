// Goucher for Scriptable: a wallet for gift cards.
//
// Copy dist/Goucher.js into Scriptable (or use Settings → Software Update).
// It's built from the files in src/ (npm run build), starting here (the
// Scriptable side) and at src/page/main.js (the app inside the web view).
//
// Cards tab
//   • Each card with its balance and a bar of what's left. Tap one for its
//     barcode, number and PIN, and to spend from it or add money.
//   • A card that reaches $0 moves to the Archive.
//   • New Card under the list: scan the barcode from a photo, or type it in.
//   • Search finds cards by store, notes or number, allowing for typos.
// Archive tab
//   • Used-up cards. Adding money to one brings it back.
// Settings (gear on the title line)
//   • Sort cards; Software Update.
//
// Data: iCloud Drive/Scriptable/Goucher/data.json (a copy is kept as
// data-backup.json on every launch). Card numbers and PINs are in the
// Keychain, not in data.json.

import { buildHTML } from "./page.js";
import { PHOTO } from "./photo.js";
import { SECRETS } from "./secrets.js";
import { PATH, fm, loadData } from "./storage.js";
import { UPDATE } from "./update.js";

// Requests the page can make and wait for (page/bridge.js ask()).
const HANDLERS = { secret: SECRETS, photo: PHOTO, update: UPDATE };

const wv = new WebView();
await wv.loadHTML(buildHTML(await loadData()));
let open = true;
const closed = wv.present(true).then(() => { open = false; });
const pause = ms => new Promise(r => Timer.schedule(ms, false, () => r(null)));

// One quick question to the page (asking without waiting for an answer
// (false) is safe at any time). GONE if it doesn't answer within `ms`: iOS
// shut its page down.
const GONE = {}, SLOW = {};
async function probe(js, ms) {
  try { return await Promise.race([wv.evaluateJavaScript(js, false), pause(ms).then(() => GONE)]); }
  catch (e) { return GONE; }
}

// Wait until the page is on screen: talking to it while it was still
// appearing left the screen black. False if the page is gone instead (it
// can be shut down even before it's shown, e.g. when opened from the
// widget), so it's drawn again at once rather than after a long wait.
async function untilPainted() {
  await pause(300);
  for (let i = 0; i < 150 && open; i++) {   // up to ~15 s, then go on anyway
    const painted = await probe("window.__painted === true", 2000);
    if (painted === true) return true;
    if (painted === GONE) return false;
    await pause(100);
  }
  return true;
}

// iOS sometimes shuts down the page (while Goucher sits in the background,
// or as it opens), leaving a black screen. Draw it again from the saved data.
async function redraw() {
  try { await Promise.race([wv.loadHTML(buildHTML(await loadData(false))), pause(10000)]); } catch (e) { console.error(e); }
  return untilPainted();
}

// The page hands us messages by calling the `completion` callback of a
// pending evaluateJavaScript call; we immediately wait for the next one.
(async () => {
  let failed = 0;
  while (open && !(await untilPainted()) && ++failed <= 5) await redraw();
  failed = 0;
  let pending = null, slow = 0;
  while (open) {
    // The page answers __wait at least every 2 s (page/bridge.js). After a
    // while in the background our timer can run out before the page has
    // caught up, so with no answer in 6 s, check it's really gone before
    // drawing it again (a redraw takes time and loses your place), and keep
    // waiting for the same answer so no message is lost.
    if (!pending) pending = wv.evaluateJavaScript("__wait()", true).catch(() => GONE);
    let msg = await Promise.race([pending, pause(6000).then(() => SLOW)]);
    if (!open) break;
    if (msg === SLOW) {
      if (await probe("typeof __wait", 2000) !== GONE) {
        if (++slow >= 3) { pending = null; slow = 0; }   // alive but that answer got lost: ask again
        continue;
      }
      msg = GONE;
    }
    pending = null; slow = 0;
    if (msg === GONE) {
      if (++failed > 5) break;   // it keeps failing: stop rather than loop
      while (open && !(await redraw()) && ++failed <= 5);
      continue;
    }
    failed = 0;
    if (!msg) continue;   // "still here"
    let m;
    try { m = JSON.parse(msg); } catch (e) { console.error(e); continue; }
    if (m.type === "save") {
      try { fm.writeString(PATH, JSON.stringify(m.data)); } catch (e) { console.error(e); }
    } else if (m.type === "copy") {
      try { Pasteboard.copy(m.text); } catch (e) { console.error(e); }
    } else if (HANDLERS[m.type]) {
      // A request the page waits for (see ask() in page/bridge.js).
      let reply;
      try { reply = { id: m.id, ok: true, result: await HANDLERS[m.type].handle(m.op, m.args || {}) }; }
      catch (e) {
        const err = e && e.error_code ? { error_code: e.error_code, error_message: e.error_message }
          : { error_code: "SCRIPT", error_message: String((e && e.message) || e) };
        reply = { id: m.id, ok: false, error: err };
      }
      try { await wv.evaluateJavaScript(`__reply(${JSON.stringify(reply).replace(/</g, "\\u003c")})`, false); }
      catch (e) { console.error(e); }
    }
  }
})();

await closed;
Script.complete();
