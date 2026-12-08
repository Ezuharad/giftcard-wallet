// Spending from a card, or adding money to it: an amount on a keypad, and
// an optional note. Spending can't go below $0; a card that reaches $0
// goes to the Archive (and its sheet closes: `closeCard`).
import { balanceOf, commas } from "../shared/rules.js";
import { save } from "./bridge.js";
import { CUR } from "./data.js";
import { $, esc, fmt } from "./helpers.js";
import { change } from "./model.js";
import { render } from "./render.js";
import { openSheet, toast } from "./sheets.js";

/**
 * @param {import("../shared/types").Card} c
 * @param {"spend" | "add"} kind
 * @param {() => void} [closeCard]
 */
export function amountSheet(c, kind, closeCard) {
  const spend = kind === "spend", bal = balanceOf(c);
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "⌫"];
  const { sheet, close } = openSheet(`
      <div class="sheet-head"><button class="link" id="cancel">Cancel</button>
        <div class="sheet-title">${esc(c.store)}</div>
        <button class="link bold" id="ok" disabled>${spend ? "Spend" : "Add Money"}</button></div>
      <div class="amount zero" id="amt">${CUR}0</div>
      <div class="after" id="after"></div>
      ${spend ? `<div class="all-row"><button class="chip" id="all">Whole balance · ${fmt(bal)}</button></div>` : ""}
      <div class="fields"><input id="note" placeholder="Note (optional)" maxlength="60" autocomplete="off" enterkeyhint="done"></div>
      <div class="keypad">${keys.map(k => `<button data-k="${k}" aria-label="${k === "⌫" ? "Delete" : k}">${k}</button>`).join("")}</div>`);
  let amt = "";
  const ok = $("#ok", sheet);
  const cents = () => Math.round(parseFloat(amt || "0") * 100);
  const update = () => {
    const [ip, dp] = amt.split(".");
    const a = $("#amt", sheet), v = cents();
    a.textContent = (spend ? "" : "+") + CUR + commas(ip ? String(Number(ip)) : "0") + (dp !== undefined ? "." + dp : "");
    a.classList.toggle("zero", !v);
    const after = bal + (spend ? -v : v), over = spend && after < 0;
    a.classList.toggle("over", over);
    $("#after", sheet).innerHTML = !v ? `${fmt(bal)} on ${esc(c.store)}`
      : over ? `<span class="neg">More than the ${fmt(bal)} on the card</span>`
      : `${fmt(after)} left after this`;
    ok.disabled = !v || over;
  };
  update();
  sheet.addEventListener("click", e => {
    const k = e.target.closest("[data-k]");
    if (!k) return;
    const v = k.dataset.k;
    if (v === "⌫") amt = amt.slice(0, -1);
    else if (v === ".") { if (!amt.includes(".")) amt = (amt || "0") + "."; }
    else {
      if (amt.includes(".") && amt.split(".")[1].length >= 2) return;
      if (amt.replace(".", "").length >= 7) return;
      amt = amt === "0" ? v : amt + v;
    }
    update();
  });
  if (spend) $("#all", sheet).onclick = () => { amt = (bal / 100).toFixed(2); update(); };
  $("#note", sheet).addEventListener("keydown", e => { if (e.key === "Enter") e.target.blur(); });
  $("#cancel", sheet).onclick = close;
  ok.onclick = () => {
    const v = cents(); if (ok.disabled || !v) return;
    const moved = change(c, spend ? -v : v, kind, $("#note", sheet).value.trim());
    save(); close();
    if (moved === "archived" && closeCard) closeCard();
    render();
    toast(moved === "archived" ? `${c.store} is used up · moved to Archive`
      : moved === "restored" ? `Added ${fmt(v)} · ${c.store} is back in Cards`
      : `${spend ? "Spent" : "Added"} ${fmt(v)} · ${fmt(balanceOf(c))} left`);
  };
}
