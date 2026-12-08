// Sample data for tests and screenshots (made-up stores and numbers).
// Everything is relative to a fixed "today" so results don't depend on when
// the tests run.

// Friday, November 20, 2026, noon (local time).
const FIXED_NOW = new Date(2026, 10, 20, 12, 0, 0).getTime();
const DAY = 86400000;
const ago = d => FIXED_NOW - d * DAY;

function makeData() {
  return {
    version: 1,
    cards: [
      { id: "c1", store: "Juniper Books", start: 5000, format: "code128", color: "teal", notes: "Birthday from Sam", created: ago(60), used: ago(2),
        log: [{ id: "x1", cents: -1299, kind: "spend", ts: ago(30) }, { id: "x2", cents: -876, kind: "spend", note: "Notebook", ts: ago(2) }] },
      { id: "c2", store: "Harbor Coffee", start: 2500, format: "qrcode", color: "brown", notes: "", created: ago(20), used: ago(1),
        log: [{ id: "x3", cents: -575, kind: "spend", ts: ago(1) }] },
      { id: "c3", store: "Home Depot Supply", start: 10000, format: "pdf417", color: "orange", notes: "Use for garden stuff", created: ago(10), used: ago(10), log: [] },
      { id: "c4", store: "Lantern Cinema", start: 3000, format: "none", color: "indigo", notes: "", created: ago(5), used: ago(5),
        log: [{ id: "x4", cents: -1800, kind: "spend", ts: ago(4) }] },
      { id: "c5", store: "Pine Market", start: 2000, format: "code128", color: "green", notes: "", created: ago(90), used: ago(40), archived: ago(40),
        log: [{ id: "x5", cents: -2000, kind: "spend", ts: ago(40) }] },
    ],
    settings: {},
  };
}
// The Keychain: card numbers and PINs.
function makeKeychain() {
  const k = {
    c1: { number: "6006491234567890", pin: "4821" },
    c2: { number: "HC-2290-7781" },
    c3: { number: "98123400017766542", pin: "1357" },
    c4: { number: "LC88812345", pin: "0099" },
    c5: { number: "7777000011112222" },
  };
  return Object.fromEntries(Object.entries(k).map(([id, v]) => ["goucher.card." + id, JSON.stringify(v)]));
}

module.exports = { FIXED_NOW, makeData, makeKeychain };
