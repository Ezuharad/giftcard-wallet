// Page ↔ Scriptable bridge.
// Messages to the Scriptable side queue up here until it asks for the next
// one (by calling __wait). Only the latest save needs to be kept. With nothing
// to send, the page answers "" after 2 s anyway, so the Scriptable side knows
// it's still alive (see script/main.js).
import { data, secrets } from "./data.js";

let waiter = null;
const outq = [];
window.__wait = function () {
  if (outq.length) { completion(outq.shift()); return; }
  const done = completion;
  waiter = done;
  setTimeout(() => { if (waiter === done) { waiter = null; done(""); } }, 2000);
};
export function post(obj, isSave) {
  const m = JSON.stringify(obj);
  if (waiter) { const w = waiter; waiter = null; w(m); return; }
  if (isSave) { const k = outq.findIndex(x => x.startsWith('{"type":"save"')); if (k >= 0) { outq[k] = m; return; } }
  outq.push(m);
}
export function save() { post({ type: "save", data }, true); }
// Ask the Scriptable side to do something ("secret", "photo" or "update");
// resolves with its reply.
const calls = {};
let callSeq = 0;
export function ask(type, op, args) {
  return new Promise((resolve, reject) => {
    const id = ++callSeq;
    calls[id] = { resolve, reject };
    post({ type, id, op, args });
  });
}
window.__reply = r => {
  const c = calls[r.id]; if (!c) return;
  delete calls[r.id];
  r.ok ? c.resolve(r.result) : c.reject(r.error);
};

// A card's number and PIN: kept here and in the Keychain.
/** @param {string} id @param {import("../shared/types").Secret | null} s */
export function setSecret(id, s) {
  if (s && (s.number || s.pin)) { secrets[id] = s; return ask("secret", "set", { id, number: s.number, pin: s.pin || "" }); }
  delete secrets[id];
  return ask("secret", "remove", { id });
}
