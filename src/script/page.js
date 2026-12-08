// The web page the app runs in: its styles, the data, the cards' numbers and
// PINs (from the Keychain; the page keeps them in memory only), and the app's
// code (src/page/, built separately; the build puts it in __PAGE_JS__).
import CSS from "../page/styles.css";
import { BUILD, CURRENCY, VERSION } from "./config.js";
import { loadSecrets } from "./secrets.js";

/** @param {import("../shared/types").Data} d */
export function buildHTML(d) {
  const boot = JSON.stringify({ data: d, secrets: loadSecrets(d), cur: CURRENCY, ver: VERSION, build: BUILD }).replace(/</g, "\\u003c");
  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<style>${CSS}</style></head>
<body><main id="view"></main>
<nav class="tabbar" id="tabbar"></nav>
<script>window.__boot = ${boot};</script>
<script id="app">
${__PAGE_JS__}</script>
</body></html>`;
}
