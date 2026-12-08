// A card's sheet: its barcode to scan at the till, the number and PIN, the
// balance, Spend / Add Money, and its history.
import { balanceOf, formatById, topOf } from "../shared/rules.js";
import { amountSheet } from "./amount-sheet.js";
import { barcodeSVG } from "./barcode.js";
import { post, save } from "./bridge.js";
import { cardForm } from "./card-form.js";
import { $, day, esc, fmt, groups } from "./helpers.js";
import { I } from "./icons.js";
import { cardById, numberOf, pinOf, undo } from "./model.js";
import { meter, render, tile } from "./render.js";
import { openSheet, toast } from "./sheets.js";

const KIND = { spend: "Spent", add: "Added", fix: "Balance corrected" };

/** @param {string} id */
export function cardSheet(id) {
  const c = cardById(id); if (!c) return;
  const { sheet, close, live } = openSheet(`
      <div class="sheet-head"><button class="link" id="edit">Edit</button><div class="sheet-title" id="cstore"></div><button class="link bold" id="done">Done</button></div>
      <div id="cbarcode"></div>
      <div id="cbody"></div>`);
  let showPin = false;

  // The barcode only changes when the card is edited.
  let drawn = "";
  const drawBarcode = () => {
    const num = numberOf(c), key = c.format + "|" + num;
    if (key === drawn) return;
    drawn = key;
    const bc = barcodeSVG(c.format, num);
    $("#cbarcode", sheet).innerHTML = !num ? ""
      : `<div class="bc-panel${bc && bc.svg ? "" : " plain"}">${bc && bc.svg ? bc.svg : ""}
          ${bc && bc.error ? `<div class="bc-err">${esc(bc.error)}</div>` : ""}
          <button class="bc-num" id="copynum" aria-label="Copy card number">${esc(groups(num))}${I.copy}</button></div>`;
  };

  const draw = () => {
    if (!cardById(id)) { close(); return; }   // deleted
    $("#cstore", sheet).textContent = c.store;
    drawBarcode();
    const bal = balanceOf(c), num = numberOf(c), pin = pinOf(c);   // num: for the barcode type line
    const hist = [...c.log].reverse();
    $("#cbody", sheet).innerHTML = `
      ${pin ? `<div class="group cs-secrets">
        <button class="set-row" id="pin"><span>PIN</span><span class="val mono">${showPin ? esc(pin) : "•".repeat(Math.min(pin.length, 8))}</span>${I.eye}</button>
      </div>` : ""}
      <div class="hero cs-bal">
        <div class="cs-top">${tile(c)}<div><div class="hero-label">${c.archived ? "Archived" : "Balance"}</div>
          <div class="hero-amt">${fmt(bal)}</div></div></div>
        <div class="hero-sub">of ${fmt(topOf(c))}${formatById(c.format).id === "none" || !num ? "" : ` · ${esc(formatById(c.format).name)}`}</div>
        ${meter(c)}
      </div>
      <div class="cs-acts">
        ${c.archived && bal <= 0 ? "" : `<button class="act" id="spend">${I.minus}<span>Spend</span></button>`}
        <button class="act" id="add">${I.plus}<span>Add Money</span></button>
      </div>
      ${c.notes ? `<div class="form-title">Notes</div><div class="notes">${esc(c.notes)}</div>` : ""}
      <div class="form-title">History</div>
      <div class="group hist">
        ${hist.map(x => `<button class="h-row" data-x="${x.id}"><div class="main"><div>${KIND[x.kind]}</div>
          <div class="meta">${day(x.ts)}${x.note ? ` · ${esc(x.note)}` : ""}</div></div>
          <div class="amt ${x.cents > 0 ? "plus" : ""}">${x.cents > 0 ? "+" : ""}${fmt(x.cents)}</div></button>`).join("")}
        <div class="h-row first"><div class="main"><div>Added card</div><div class="meta">${day(c.created)}</div></div><div class="amt">${fmt(c.start)}</div></div>
      </div>`;
  };
  draw();
  live(draw);

  $("#done", sheet).onclick = close;
  $("#edit", sheet).onclick = () => cardForm(c);
  sheet.addEventListener("click", e => {
    const t = e.target;
    if (t.closest("#spend")) amountSheet(c, "spend", close);
    else if (t.closest("#add")) amountSheet(c, "add", close);
    else if (t.closest("#copynum")) { post({ type: "copy", text: numberOf(c).replace(/\s+/g, "") }); toast("Card number copied"); }
    else if (t.closest("#pin")) { showPin = !showPin; draw(); }
    else if (t.closest("[data-x]")) undoSheet(c, t.closest("[data-x]").dataset.x);
  });
}

// Tapping a history entry offers to undo it.
function undoSheet(c, xid) {
  const x = c.log.find(v => v.id === xid); if (!x) return;
  const { sheet, close } = openSheet(`
      <div class="as-group"><div class="as-msg"><b>${KIND[x.kind]} ${fmt(Math.abs(x.cents))}</b>${day(x.ts)}${x.note ? ` · ${esc(x.note)}` : ""}</div>
      <button class="as-btn danger" id="yes">Undo</button></div>
      <button class="as-btn cancel" id="no">Cancel</button>`, "as");
  $("#no", sheet).onclick = close;
  $("#yes", sheet).onclick = () => {
    const moved = undo(c, xid);
    save(); close(); render();
    toast(moved === "archived" ? "Undone · moved to Archive" : moved === "restored" ? "Undone · back in Cards" : `Undone · ${fmt(balanceOf(c))} left`);
  };
}
