// What the Scriptable side put in the page (see script/page.js), with
// defaults filled in so files from older versions load.
const boot = window.__boot;
export const CUR = boot.cur;   // currency symbol
export const VER = boot.ver;   // version, for Settings
export const BUILD = boot.build;   // build stamp, under the version
/** @type {import("../shared/types").LoadedData} (once the defaults below are filled in) */
export const data = /** @type {any} */ (boot.data);
data.version = data.version || 1;
data.cards = data.cards || [];
for (const c of data.cards) { c.log = c.log || []; c.notes = c.notes || ""; c.used = c.used || c.created; }
data.settings = data.settings || {};
// Card numbers and PINs, from the Keychain. Only in memory: never saved
// with data (bridge.js setSecret sends them back to the Keychain).
/** @type {Record<string, import("../shared/types").Secret>} */
export const secrets = boot.secrets || {};
