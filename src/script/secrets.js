// Card numbers and PINs live in the Keychain, one item per card:
//   goucher.card.<id> → {"number":"…","pin":"…"}
// so they're never in data.json (which sits in iCloud Drive as plain text).
const KEY = id => `goucher.card.${id}`;

/**
 * Every card's number and PIN, for the page to show (it keeps them in memory only).
 * @param {import("../shared/types").Data} data
 * @returns {Record<string, import("../shared/types").Secret>}
 */
export function loadSecrets(data) {
  /** @type {Record<string, import("../shared/types").Secret>} */
  const out = {};
  for (const c of data.cards || []) {
    try { if (Keychain.contains(KEY(c.id))) out[c.id] = JSON.parse(Keychain.get(KEY(c.id))); }
    catch (e) { console.error(e); }
  }
  return out;
}

export const SECRETS = {
  /** @param {string} op @param {any} args */
  async handle(op, args) {
    const id = String(args.id || "");
    if (!/^[a-z0-9]+$/.test(id)) throw { error_code: "SECRET", error_message: "Bad card id." };
    if (op === "set") {
      const v = { number: String(args.number || "") };
      if (args.pin) v.pin = String(args.pin);
      Keychain.set(KEY(id), JSON.stringify(v));
      return true;
    }
    if (op === "remove") {
      if (Keychain.contains(KEY(id))) Keychain.remove(KEY(id));
      return true;
    }
    throw { error_code: "SECRET", error_message: `Unknown request: ${op}` };
  },
};
