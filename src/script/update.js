// Software Update (Settings → About): fetch the newest release from GitHub
// and put it in place of this script. Runs on the Scriptable side.
//
// Every built copy starts with its stamp on the second line,
//   // Goucher 1.0.0 · build 7 · ae1ee46
// (scripts/build.js), which is how a download is checked: it must be a
// Goucher script, and only a higher build number counts as newer. Before
// installing, the current script is copied to Goucher/script-backup.js.
import { BUILD } from "./config.js";
import { DIR, fm } from "./storage.js";

export const UPDATE_URL = "https://github.com/Ezuharad/giftcard-wallet/releases/latest/download/Goucher.js";
const STAMP = /^\/\/ Goucher (\d+\.\d+\.\d+) · build (\d+) · ([0-9a-f]{7})$/m;

/** The stamp at the top of a built script, or null if it isn't one. @param {string} code */
export function readStamp(code) {
  const m = String(code || "").slice(0, 300).match(STAMP);
  return m && { version: m[1], build: Number(m[2]), hash: m[3] };
}

const fail = msg => ({ error_code: "UPDATE", error_message: msg });
/** @type {null | { code: string, version: string, build: number, hash: string }} */
let fetched = null;

export const UPDATE = {
  /** @param {string} op @param {object} [args] unused */
  async handle(op, args) {
    if (op === "check") {
      const req = new Request(UPDATE_URL);
      req.timeoutInterval = 30;
      let code;
      try { code = await req.loadString(); } catch (e) { throw fail("Couldn't reach GitHub."); }
      const status = req.response && req.response.statusCode;
      if (status && status !== 200) throw fail(status === 404 ? "No release found." : `GitHub answered ${status}.`);
      const s = readStamp(code);
      if (!s) throw fail("The download isn't a Goucher script.");
      fetched = { code, ...s };
      const mine = Number(BUILD.split(" ")[0]);   // NaN for a build made outside git: anything counts as newer
      return { version: s.version, build: s.build, hash: s.hash, newer: !(s.build <= mine) };
    }
    if (op === "install") {
      if (!fetched) throw fail("Check for an update first.");
      const path = fm.joinPath(fm.documentsDirectory(), Script.name() + ".js");
      if (!fm.fileExists(path)) throw fail("Couldn't find this script's file.");
      if (fm.isFileStoredIniCloud(path)) await fm.downloadFileFromiCloud(path);
      if (!fm.fileExists(DIR)) fm.createDirectory(DIR, true);
      fm.writeString(fm.joinPath(DIR, "script-backup.js"), fm.readString(path));
      fm.writeString(path, fetched.code);
      return { version: fetched.version, build: fetched.build };
    }
    throw fail(`Unknown request: ${op}`);
  },
};
