// App state, drawing the current tab and the tab bar.
import { barFrac, balanceOf, topOf } from "../shared/rules.js";
import { data } from "./data.js";
import { $, esc, fmt } from "./helpers.js";
import { I } from "./icons.js";
import { activeCards, archivedCards, last4, sameStore, storeGroups, storeId } from "./model.js";
import { search } from "./search.js";
import { squarify } from "./treemap.js";

// `store`: the store picked in the summary's map (its storeId), or null.
/** @type {{ tab: "cards" | "archive", q: string, store: string | null }} */
export const state = { tab: "cards", q: "", store: null };
export const view = $("#view");

const gearBtn = () => `<button class="icon" data-act="settings" aria-label="Settings">${I.gear}</button>`;
// Large title at the top of each tab, with the Settings gear on the same line.
export const title = name => `<div class="title-row"><h1 class="large">${name}</h1><span class="title-acts">${gearBtn()}</span></div>`;

// A card's coloured tile with the store's first letter.
export const tile = c => `<span class="tile" style="background:var(--c-${esc(c.color)})">${esc((c.store.trim()[0] || "?").toUpperCase())}</span>`;
export const meter = (c, cls = "") => `<div class="meter ${cls}"><i style="width:${(barFrac(c) * 100).toFixed(1)}%;background:var(--c-${esc(c.color)})"></i></div>`;

// Open sheets that show app data refresh themselves after every change.
export const liveSheets = new Set();
export function render() {
  liveSheets.forEach(f => f());
  view.innerHTML = state.tab === "archive" ? archiveHTML() : cardsHTML();
  renderTabbar();
}
function renderTabbar() {
  $("#tabbar").innerHTML =
    `<button data-act="tab" data-id="cards" class="${state.tab === "cards" ? "on" : ""}">${I.gift}<span>Cards</span></button>` +
    `<button data-act="tab" data-id="archive" class="${state.tab === "archive" ? "on" : ""}">${I.box}<span>Archive</span></button>`;
}

const searchBar = () => `
      <div class="search">${I.search}<input id="q" type="search" placeholder="Search" value="${esc(state.q)}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search">
        <button class="clear" data-act="qclear" aria-label="Clear"${state.q ? "" : " hidden"}>${I.xcircle}</button></div>`;

const tabCards = () => state.tab === "archive" ? archivedCards() : activeCards();

function cardsHTML() {
  const cards = activeCards(), total = cards.reduce((t, c) => t + balanceOf(c), 0);
  const nav = title("Cards");
  if (!cards.length) return nav + `<div class="empty">${I.gift}<b>No gift cards yet</b>Add one to keep its barcode and balance here.<br><button class="pill" data-act="add">Add Gift Card</button></div>`;
  const groups = storeGroups(), picked = groups.find(g => g.id === state.store);
  if (!picked) state.store = null;
  const n = picked ? picked.cards.length : cards.length;
  return nav + searchBar() + `
      <section class="hero" id="hero"${state.q.trim() ? " hidden" : ""}>
        <div class="hero-label">On your cards</div>
        <div class="hero-amt">${fmt(picked ? picked.cents : total)}</div>
        <div class="hero-sub">${n} card${n === 1 ? "" : "s"}${picked ? ` at ${esc(picked.name)}` : ""}</div>
        ${storeMap(groups)}
      </section>
      <div class="list${data.settings.sort === "store" && !state.q.trim() ? " by-store" : ""}" id="cardList">${listHTML()}</div>
      <button class="add-btn" data-act="add">New Gift Card</button>`;
}

// The map's size in points on a 375 pt screen (the CSS keeps this shape on
// others), used to decide which rectangles have room for words.
const MAP_W = 311, MAP_H = 132;

// The store map: tap a store to see only its cards, tap it again for all.
function storeMap(groups) {
  const shown = groups.filter(g => g.cents > 0);
  if (shown.length < 2) return "";
  const rects = squarify(shown.map(g => g.cents), MAP_W, MAP_H);
  const pct = (v, of) => `${((v / of) * 100).toFixed(3)}%`;
  return `<div class="tmap${state.store ? " picked" : ""}" id="storeMap">${shown.map((g, i) => {
    const r = rects[i];
    const words = r.w >= 64 && r.h >= 40 ? `<b>${esc(g.name)}</b><span>${fmt(g.cents)}</span>`
      : r.w >= 40 && r.h >= 38 ? `<b>${esc(g.name.trim()[0].toUpperCase())}</b><span>${fmt(g.cents, true)}</span>`
      : r.w >= 24 && r.h >= 22 ? `<b>${esc(g.name.trim()[0].toUpperCase())}</b>` : "";
    return `<button class="tm${g.id === state.store ? " on" : ""}" data-act="store" data-id="${esc(g.id)}" aria-label="${esc(g.name)}, ${fmt(g.cents)}"
          style="left:${pct(r.x, MAP_W)};top:${pct(r.y, MAP_H)};width:${pct(r.w, MAP_W)};height:${pct(r.h, MAP_H)}"><i style="background:var(--c-${esc(g.color)})">${words}</i></button>`;
  }).join("")}</div>`;
}
function archiveHTML() {
  const nav = title("Archive");
  if (!archivedCards().length) return nav + `<div class="empty">${I.box}<b>Nothing here yet</b>Cards move here once they're used up.</div>`;
  return nav + searchBar() + `<div class="list" id="cardList">${listHTML()}</div>`;
}

// The rows on the current tab, filtered by the search (search.js). Sorted
// by store, a store's cards sit close together with a wider space before the
// next store (not while searching: results are in order of best match).
export function listHTML() {
  const arch = state.tab === "archive";
  // While searching, the search covers every card; otherwise only the
  // store picked in the map, if one is.
  const pickedOnly = !arch && state.store && !state.q.trim();
  const cards = search(tabCards(), state.q).filter(c => !pickedOnly || storeId(c) === state.store);
  if (!cards.length) return `<div class="none">No matches</div>`;
  const grouped = !arch && data.settings.sort === "store" && !state.q.trim();
  const list = $("#cardList"); if (list) list.classList.toggle("by-store", grouped);
  return cards.map((c, i) => {
    const next = grouped && i > 0 && !sameStore(c, cards[i - 1]) ? " next-store" : "";
    const bal = balanceOf(c), l4 = last4(c);
    const meta = arch ? `Used up ${new Date(c.archived).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
      : `of ${fmt(topOf(c))}`;
    return `
        <div class="row gc${arch ? " arch" : ""}${next}" data-act="card" data-id="${c.id}">
          ${tile(c)}
          <div class="main">
            <div class="name">${esc(c.store)}</div>
            ${arch ? "" : meter(c)}
            <div class="meta">${l4 ? `<span class="l4">••${esc(l4)}</span> · ` : ""}${meta}</div>
          </div>
          <div class="amt">${fmt(bal)}</div>
        </div>`;
  }).join("");
}
