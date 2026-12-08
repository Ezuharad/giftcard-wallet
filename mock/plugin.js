// What the shared Scriptable mock (../scriptable-mock) needs to know about
// Goucher. See ../scriptable-mock/README.md for everything a plugin can give.
import { makeSample } from "/app/sample-data.js";

export default {
  title: "Goucher",
  script: "Goucher",                    // Script.name(); its file is Goucher.js
  dataPath: "Goucher/data.json",        // in Scriptable's documents folder
  keychainPrefix: "goucher.",           // sample / empty data replace these items
  tile: ["#7d7aff", "#5e5ce6"],
  note: "Data and Keychain stay in this browser. Card numbers and PINs are only in the Keychain.",
  sampleLabel: "Load sample cards",
  sampleLog: "Loaded sample cards",
  sample: now => makeSample(now),
  empty: () => ({ data: { version: 1, cards: [] }, keychain: {} }),
  stats(d, kc) {
    const cards = d.cards || [], arch = cards.filter(c => c.archived).length;
    const secrets = Object.keys(kc).filter(k => k.startsWith("goucher.card.")).length;
    return `${cards.length - arch} cards · ${arch} archived · ${secrets} numbers in the Keychain`;
  },
  // The pretend camera's sample photos (made by mock/server.js).
  photos: [
    { label: "Code 128 card", url: "/sample/code128.png" },
    { label: "PDF417 card", url: "/sample/pdf417.png" },
    { label: "QR code", url: "/sample/qrcode.png" },
    { label: "No barcode", url: "/sample/blank.png" },
  ],
};
