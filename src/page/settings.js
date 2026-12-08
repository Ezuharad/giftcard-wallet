// Settings: how cards are sorted, and About (version, Software Update).
import { save } from "./bridge.js";
import { data } from "./data.js";
import { $ } from "./helpers.js";
import { render } from "./render.js";
import { openSheet } from "./sheets.js";
import { aboutHTML, mountAbout } from "./update.js";

const SORTS = [["", "Recent"], ["store", "Store"], ["balance", "Balance"]];

export function settingsSheet() {
  const cur = data.settings.sort || "";
  const { sheet, close } = openSheet(`
      <div class="sheet-head"><span></span><div class="sheet-title">Settings</div><button class="link bold" id="done">Done</button></div>
      <div class="form-title" style="margin-top:6px">Sort cards by</div>
      <div class="seg" style="margin:0">${SORTS.map(([k, n]) => `<button data-sort="${k}" class="${cur === k ? "on" : ""}">${n}</button>`).join("")}</div>
      ${aboutHTML()}`);
  mountAbout(sheet);
  $("#done", sheet).onclick = close;
  sheet.addEventListener("click", e => {
    const b = e.target.closest("[data-sort]"); if (!b) return;
    const k = /** @type {"store" | "balance" | ""} */ (b.dataset.sort);
    if (k) data.settings.sort = k; else delete data.settings.sort;
    sheet.querySelectorAll("[data-sort]").forEach(x => x.classList.toggle("on", x === b));
    save(); render();
  });
}
