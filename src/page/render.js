// App state, drawing the current tab and the tab bar.
import { barFrac, balanceOf, topOf } from "../shared/rules.js";
import { $, esc, fmt } from "./helpers.js";
import { I } from "./icons.js";
import { activeCards, archivedCards, last4 } from "./model.js";
import { search } from "./search.js";

/** @type {{ tab: "cards" | "archive", q: string }} */
export const state = { tab: "cards", q: "" };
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
  return nav + searchBar() + `
      <section class="hero" id="hero"${state.q.trim() ? " hidden" : ""}>
        <div class="hero-label">On your cards</div>
        <div class="hero-amt">${fmt(total)}</div>
        <div class="hero-sub">${cards.length} card${cards.length === 1 ? "" : "s"}</div>
      </section>
      <div class="list" id="cardList">${listHTML()}</div>
      <button class="add-btn" data-act="add">New Gift Card</button>`;
}

function archiveHTML() {
  const nav = title("Archive");
  if (!archivedCards().length) return nav + `<div class="empty">${I.box}<b>Nothing here yet</b>Cards move here once they're used up.</div>`;
  return nav + searchBar() + `<div class="list" id="cardList">${listHTML()}</div>`;
}

// The rows on the current tab, filtered by the search (search.js).
export function listHTML() {
  const cards = search(tabCards(), state.q);
  if (!cards.length) return `<div class="none">No matches</div>`;
  const arch = state.tab === "archive";
  return cards.map(c => {
    const bal = balanceOf(c), l4 = last4(c);
    const meta = arch ? `Used up ${new Date(c.archived).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
      : `of ${fmt(topOf(c))}`;
    return `
        <div class="row gc${arch ? " arch" : ""}" data-act="card" data-id="${c.id}">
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
