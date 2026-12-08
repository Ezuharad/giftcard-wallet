// Fuzzy search over cards: by store, notes, card number or balance.
// Every word typed has to match something; each scores how closely:
//   exact word 4, start of a word 3, inside a word 2,
//   letters in order within a word ("hmdpt" → Home Depot) 1.5,
//   a typo (1 for 4+ letters, 2 for 8+; swapped letters count as one) 1.
// Digits match the card number (anywhere; its end counts most) or the
// balance in whole dollars. Store names also match with their spaces
// taken out ("homedepot").
import { balanceOf } from "../shared/rules.js";
import { numberOf } from "./model.js";

// Typos between two words: letters added, left out, changed, or two
// neighbours swapped ("cinmea") each count as one.
function lev(a, b) {
  const m = a.length, n = b.length;
  const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 0; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[m][n];
}
// t's letters appear in w in order, starting at w's first letter.
function inOrder(t, w) {
  if (t[0] !== w[0]) return false;
  let i = 0;
  for (const ch of w) if (ch === t[i]) i++;
  return i === t.length;
}
const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’']/g, "");
const wordsOf = s => norm(s).split(/[^a-z0-9&]+/).filter(Boolean);

/** @param {import("../shared/types").Card} c */
function fields(c) {
  const store = wordsOf(c.store);
  return {
    words: [...store, store.join(""), ...wordsOf(c.notes)],
    number: numberOf(c).replace(/\s+/g, "").toLowerCase(),
    dollars: String(Math.floor(Math.max(0, balanceOf(c)) / 100)),
  };
}

export function tokenScore(t, f) {
  t = t.replace(/^\$/, "").replace(/,/g, "");
  if (!t) return 1;
  if (/^\d+(\.\d*)?$/.test(t)) {
    const whole = t.split(".")[0];
    if (f.number && f.number.endsWith(t)) return 4;
    if (f.number && t.length >= 3 && f.number.includes(t)) return 3;
    if (f.dollars === whole) return 3;
    if (f.words.includes(t)) return 4;
    return 0;
  }
  let best = 0;
  for (const w of f.words) best = Math.max(best, w === t ? 4 : w.startsWith(t) ? 3 : t.length >= 2 && w.includes(t) ? 2 : 0);
  if (best) return best;
  if (t.length >= 2 && f.words.some(w => inOrder(t, w))) return 1.5;
  if (t.length >= 4) {
    const tol = t.length >= 8 ? 2 : 1;
    for (const w of f.words) if (lev(t, w) <= tol || (w.length > t.length && lev(t, w.slice(0, t.length)) <= tol)) return 1;
  }
  if (f.number && /^[a-z0-9]+$/.test(t) && t.length >= 3 && f.number.includes(t)) return 2;
  return 0;
}

/** 0 if any word doesn't match; otherwise the sum of the words' scores. */
export function searchScore(card, q) {
  const f = fields(card), toks = norm(q).split(/\s+/).filter(Boolean);
  let total = 0;
  for (const t of toks) { const v = tokenScore(t, f); if (!v) return 0; total += v; }
  return total;
}
/** The cards matching `q`, best first (ties keep their order). */
export function search(cards, q) {
  if (!q.trim()) return cards;
  return cards.map((c, i) => ({ c, i, s: searchScore(c, q) })).filter(x => x.s > 0)
    .sort((a, b) => b.s - a.s || a.i - b.i).map(x => x.c);
}
