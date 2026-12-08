// New Gift Card / Edit Card: store, number, PIN, balance, barcode type,
// colour and notes. Scan Barcode reads the number and type from a photo of
// the card (taken or picked on the Scriptable side, read in scan.js); the
// balance is always typed in. The number and PIN go to the Keychain
// (bridge.js setSecret), everything else to data.json.
import { COLORS, FORMATS, balanceOf } from "../shared/rules.js";
import { ask, save, setSecret } from "./bridge.js";
import { data } from "./data.js";
import { barcodeSVG } from "./barcode.js";
import { $, esc, fmt, parseCents, uid } from "./helpers.js";
import { I } from "./icons.js";
import { change, numberOf, pinOf, settle } from "./model.js";
import { render, state } from "./render.js";
import { readBarcode } from "./scan.js";
import { openSheet, toast } from "./sheets.js";

/** @param {import("../shared/types").Card | null} card null for a new card */
export function cardForm(card) {
  const editing = !!card;
  const used = new Set(data.cards.filter(c => !c.archived).map(c => c.color));
  let color = editing ? card.color : COLORS.find(c => !used.has(c)) || COLORS[data.cards.length % COLORS.length];
  const amt = c => (c / 100).toFixed(2);
  const { sheet, close } = openSheet(`
      <div class="sheet-head"><button class="link" id="cancel">Cancel</button>
        <div class="sheet-title">${editing ? "Edit Card" : "New Gift Card"}</div>
        <button class="link bold" id="savecard" disabled>${editing ? "Save" : "Add"}</button></div>
      <button class="add-btn scan-btn" id="scan">${I.camera}<span>Scan Barcode</span></button>
      <div class="form">
        <label><span>Store</span><input id="fstore" placeholder="Required" maxlength="40" autocomplete="off" enterkeyhint="next" value="${editing ? esc(card.store) : ""}"></label>
        <label><span>Card Number</span><input id="fnum" class="mono" placeholder="Optional" maxlength="80" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="next" value="${editing ? esc(numberOf(card)) : ""}"></label>
        <label><span>PIN</span><input id="fpin" class="mono" placeholder="Optional" maxlength="20" autocomplete="off" autocorrect="off" spellcheck="false" inputmode="numeric" enterkeyhint="next" value="${editing ? esc(pinOf(card)) : ""}"></label>
        <label><span>Balance</span><input id="fbal" placeholder="Required" inputmode="decimal" autocomplete="off" enterkeyhint="done" value="${editing ? amt(balanceOf(card)) : ""}"></label>
      </div>
      <div class="form-title">Barcode</div>
      <label class="pick"><select id="fformat">${FORMATS.map(f => `<option value="${f.id}"${(editing ? card.format : "code128") === f.id ? " selected" : ""}>${esc(f.name)}</option>`).join("")}</select><span class="chevdown">${I.disc}</span></label>
      <div id="fpreview"></div>
      <div class="form-title">Colour</div>
      <div class="group swatches">${COLORS.map(c => `<button class="swatch${c === color ? " on" : ""}" data-color="${c}" style="background:var(--c-${c})" aria-label="${c}"></button>`).join("")}</div>
      <div class="form-title">Notes</div>
      <textarea id="fnotes" class="notes-in" maxlength="500" placeholder="Optional" rows="3">${editing ? esc(card.notes) : ""}</textarea>
      ${editing ? `<div class="form-btns">
        ${card.archived ? "" : `<button class="danger-btn plain-danger" id="archive">Move to Archive</button>`}
        <button class="danger-btn" id="delete">Delete Card</button></div>` : ""}`);

  const f = id => $("#" + id, sheet);
  const saveBtn = f("savecard");
  const update = () => {
    const cents = parseCents(f("fbal").value);
    saveBtn.disabled = !f("fstore").value.trim() || cents === null || (!editing && cents <= 0);
    const bc = barcodeSVG(f("fformat").value, f("fnum").value);
    f("fpreview").innerHTML = bc ? `<div class="bc-panel small${bc.svg ? "" : " plain"}">${bc.svg || ""}${bc.error ? `<div class="bc-err">${esc(bc.error)}</div>` : ""}</div>` : "";
  };
  update();
  sheet.addEventListener("input", update);
  f("fformat").addEventListener("change", update);
  // Enter moves to the next field, and leaves the last one.
  const order = ["fstore", "fnum", "fpin", "fbal"];
  sheet.addEventListener("keydown", e => {
    const i = order.indexOf(e.target.id);
    if (e.key !== "Enter" || i < 0) return;
    e.preventDefault();
    if (i < order.length - 1) f(order[i + 1]).focus(); else e.target.blur();
  });
  sheet.addEventListener("click", e => {
    const sw = e.target.closest("[data-color]"); if (!sw) return;
    color = sw.dataset.color;
    sheet.querySelectorAll("[data-color]").forEach(b => b.classList.toggle("on", b === sw));
  });
  f("cancel").onclick = close;
  f("scan").onclick = () => scanSheet(found => {
    f("fnum").value = found.text;
    f("fformat").value = found.format;
    update();
    if (!f("fstore").value.trim()) f("fstore").focus();
    else if (!f("fbal").value.trim()) f("fbal").focus();
  });

  saveBtn.onclick = () => {
    if (saveBtn.disabled) return;
    const store = f("fstore").value.trim(), cents = parseCents(f("fbal").value) || 0;
    const secret = { number: f("fnum").value.trim(), pin: f("fpin").value.trim() };
    const fields = { store, format: f("fformat").value, color, notes: f("fnotes").value.trim() };
    let c = card, msg;
    if (c) {
      Object.assign(c, fields);
      const diff = cents - balanceOf(c);
      const moved = diff ? change(c, diff, "fix") : settle(c);
      msg = moved === "archived" ? `${store} moved to Archive` : moved === "restored" ? `${store} is back in Cards` : "Saved";
    } else {
      const now = Date.now();
      c = { id: uid(), store, start: cents, ...fields, created: now, used: now, log: [] };
      data.cards.push(c);
      state.tab = "cards"; state.q = "";
      msg = `Added ${store} · ${fmt(cents)}`;
    }
    if (secret.number !== numberOf(c) || secret.pin !== pinOf(c)) setSecret(c.id, secret).catch(() => toast("Couldn't save the number to the Keychain"));
    save(); close(); render(); toast(msg);
  };

  if (!editing) return;
  if (!card.archived) f("archive").onclick = () => confirm(`Move ${card.store} to the Archive?`, `It still has ${fmt(balanceOf(card))} on it.`, "Move to Archive", () => {
    card.archived = Date.now();
    save(); close(); render(); toast(`${card.store} moved to Archive`);
  });
  f("delete").onclick = () => confirm(`Delete ${card.store}?`, "Its number, PIN and history are removed from this phone. This can't be undone.", "Delete Card", () => {
    data.cards = data.cards.filter(x => x !== card);
    setSecret(card.id, null).catch(() => {});
    save(); close(); render(); toast(`${card.store} deleted`);
  });
}

function confirm(title, msg, label, yes) {
  const { sheet, close } = openSheet(`
      <div class="as-group"><div class="as-msg"><b>${esc(title)}</b>${esc(msg)}</div>
      <button class="as-btn danger" id="yes">${esc(label)}</button></div>
      <button class="as-btn cancel" id="no">Cancel</button>`, "as");
  $("#no", sheet).onclick = close;
  $("#yes", sheet).onclick = () => { close(); yes(); };
}

// Take or pick a photo, then read its barcode; `found` gets { text, format }.
function scanSheet(found) {
  const { sheet, close } = openSheet(`
      <div class="as-group">
      <button class="as-btn" id="camera">Take Photo</button>
      <button class="as-btn" id="library">Choose Photo</button></div>
      <button class="as-btn cancel" id="no">Cancel</button>`, "as");
  $("#no", sheet).onclick = close;
  const go = async op => {
    close();
    let b64;
    try { b64 = await ask("photo", op); } catch (e) { toast("Couldn't open the camera"); return; }
    if (!b64) return;   // cancelled
    const busy = openSheet(`<div class="as-group"><div class="as-msg scanning">${I.spinner}<b>Reading barcode…</b></div></div>`, "as");
    let r = null;
    try { r = await readBarcode(b64); } catch (e) { console.error(e); }
    busy.close();
    if (r) { found(r); toast("Barcode found"); return; }
    setTimeout(() => {
      const { sheet: s, close: c } = openSheet(`
        <div class="as-group"><div class="as-msg"><b>No barcode found</b>Try again with the barcode filling more of the photo, in good light, or type the number in.</div>
        <button class="as-btn" id="again">Try Again</button></div>
        <button class="as-btn cancel" id="ok">OK</button>`, "as");
      $("#ok", s).onclick = c;
      $("#again", s).onclick = () => { c(); scanSheet(found); };
    }, 320);
  };
  $("#camera", sheet).onclick = () => go("camera");
  $("#library", sheet).onclick = () => go("library");
}
