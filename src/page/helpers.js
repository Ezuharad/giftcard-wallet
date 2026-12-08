// Small helpers: money, escaping, looking things up.
import { money } from "../shared/rules.js";
import { CUR } from "./data.js";

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
/**
 * The element an event happened on. Typed loosely, like $.
 * @param {Event} e @returns {any}
 */
export const targetOf = e => /** @type {any} */ (e.target);
/**
 * The first element matching `s`, in `r` (default: the whole page).
 * Typed loosely: callers know which kind of element they asked for.
 * @param {string} s @param {ParentNode} [r] @returns {any}
 */
export const $ = (s, r = document) => r.querySelector(s);

export const fmt = (c, whole) => money(c, whole, CUR);
export function parseCents(s) {
  s = String(s || "").replace(/[^0-9.,]/g, "");
  // A final "." or "," followed by 1–2 digits is the decimal point; any other
  // separators are thousands separators ("1,500" → 1500, "12,50" → 12.50).
  const dec = s.match(/[.,](\d{1,2})$/);
  s = dec ? s.slice(0, -dec[0].length).replace(/[.,]/g, "") + "." + dec[1] : s.replace(/[.,]/g, "");
  const n = parseFloat(s);
  return isNaN(n) ? null : Math.round(n * 100);
}
// A card number of digits only in groups of four, for reading out at a
// till; anything else (letters, dashes) as it was typed.
export function groups(n) {
  const d = String(n || "").replace(/\s+/g, "");
  return /^\d+$/.test(d) ? d.replace(/(\d{4})(?=\d)/g, "$1 ") : String(n || "").trim();
}
// "Nov 20" (this year) or "Nov 20, 2025".
export function day(ts) {
  const d = new Date(ts), now = new Date();
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(d.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}) });
}
