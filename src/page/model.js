// Cards: looking them up, their order, and moving them to and from the Archive.
import { balanceOf } from "../shared/rules.js";
import { data, secrets } from "./data.js";
import { uid } from "./helpers.js";

/** @typedef {import("../shared/types").Card} Card */

/** @returns {Card | undefined} */
export const cardById = id => data.cards.find(c => c.id === id);
export const numberOf = c => (secrets[c.id] && secrets[c.id].number) || "";
export const pinOf = c => (secrets[c.id] && secrets[c.id].pin) || "";
export const last4 = c => numberOf(c).replace(/\s+/g, "").slice(-4);

// Cards on the Cards tab, in the order from Settings (recently used first,
// by store, or by balance), and the Archive (most recently archived first).
export function activeCards() {
  const list = data.cards.filter(c => !c.archived);
  const s = data.settings.sort;
  if (s === "store") return list.sort((a, b) => storeKey(a).localeCompare(storeKey(b), undefined, { sensitivity: "base" }) || b.used - a.used);
  if (s === "balance") return list.sort((a, b) => balanceOf(b) - balanceOf(a));
  return list.sort((a, b) => b.used - a.used);
}
// A card's store for sorting and grouping: case, accents and extra spaces
// don't count ("Juniper Books" and "juniper  books " are one store).
export const storeKey = c => c.store.trim().replace(/\s+/g, " ");
export const storeId = c => storeKey(c).normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase();
export const sameStore = (a, b) => storeId(a) === storeId(b);

/**
 * The stores the active cards are from, with what's on their cards, most
 * money first. Named and coloured after the store's most recently used card.
 * @returns {{ id: string, name: string, color: string, cents: number, cards: Card[] }[]}
 */
export function storeGroups() {
  /** @type {Map<string, { id: string, name: string, color: string, cents: number, cards: Card[] }>} */
  const groups = new Map();
  for (const c of [...data.cards].filter(c => !c.archived).sort((a, b) => b.used - a.used)) {
    const id = storeId(c);
    if (!groups.has(id)) groups.set(id, { id, name: storeKey(c), color: c.color, cents: 0, cards: [] });
    const g = groups.get(id); g.cents += balanceOf(c); g.cards.push(c);
  }
  return [...groups.values()].sort((a, b) => b.cents - a.cents || a.name.localeCompare(b.name));
}
export const archivedCards = () => data.cards.filter(c => c.archived).sort((a, b) => b.archived - a.archived);

/**
 * Change a card's balance by `cents` (negative = spent). A card that reaches
 * $0 goes to the Archive; money added to an archived card brings it back.
 * Returns "archived", "restored" or "".
 * @param {Card} card @param {number} cents @param {"spend" | "add" | "fix"} kind @param {string} [note]
 */
export function change(card, cents, kind, note) {
  const x = { id: uid(), cents, kind, ts: Date.now() };
  if (note) x.note = note;
  card.log.push(x);
  card.used = x.ts;
  return settle(card);
}
/** Undo one change. @param {Card} card @param {string} id */
export function undo(card, id) {
  card.log = card.log.filter(x => x.id !== id);
  card.used = Date.now();
  return settle(card);
}
/** Put a card where its balance says it belongs. @param {Card} card */
export function settle(card) {
  const bal = balanceOf(card);
  if (bal <= 0 && !card.archived) { card.archived = Date.now(); return "archived"; }
  if (bal > 0 && card.archived) { delete card.archived; return "restored"; }
  return "";
}
