// What every tap does (data-act), and typing in the search bar.
import { cardForm } from "./card-form.js";
import { cardSheet } from "./card-sheet.js";
import { $, targetOf } from "./helpers.js";
import { listHTML, render, state } from "./render.js";
import { settingsSheet } from "./settings.js";

// Taps are ignored until this time (just after swiping a sheet away).
let suppressUntil = 0;
export const suppressTaps = until => { suppressUntil = until; };

export const actions = {
  tab: id => { if (state.tab !== id) { state.q = ""; state.store = null; } state.tab = id; render(); scrollTo(0, 0); },
  store: id => { state.store = state.store === id ? null : id; render(); },
  card: id => cardSheet(id),
  add: () => cardForm(null),
  settings: () => settingsSheet(),
  qclear: () => { state.q = ""; render(); },
};
// Every tap goes through here (called once at start).
export function initTaps() {
  document.addEventListener("click", e => {
    if (Date.now() < suppressUntil) { e.preventDefault(); e.stopPropagation(); return; }
    if (targetOf(e).closest(".layer")) return;
    const el = targetOf(e).closest("[data-act]");
    if (el && actions[el.dataset.act]) actions[el.dataset.act](el.dataset.id, el);
  }, true);
}
// The list follows the search as you type (the bar itself isn't redrawn,
// so the keyboard stays up). Called once at start.
export function initSearchKeys() {
  document.addEventListener("input", e => {
    if (targetOf(e).id !== "q") return;
    state.q = targetOf(e).value;
    const c = $(".search .clear"); if (c) c.hidden = !state.q;
    const hero = $("#hero"); if (hero) hero.hidden = !!state.q.trim();
    $("#cardList").innerHTML = listHTML();
  });
  document.addEventListener("keydown", e => { if (targetOf(e).id === "q" && e.key === "Enter") targetOf(e).blur(); });
}
