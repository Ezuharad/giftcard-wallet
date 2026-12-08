// Removes comments from JavaScript, keeping Scriptable's icon line
// (icon-color / icon-glyph) and the Goucher stamp line (see build.js). Used for dist/, so the file pasted into
// Scriptable is just code.
//
// Comments are found with a small tokenizer that knows about strings,
// template literals (including ${…} inside them) and regular expressions, so
// "//" or "/*" inside any of those is left alone.

// Ranges [start, end) of every comment in `src`.
function findComments(src) {
  const out = [];
  const n = src.length;
  let i = 0;
  // After these, "/" starts a regular expression rather than dividing.
  const REGEX_AFTER_WORDS = new Set(["return", "typeof", "instanceof", "in", "of", "new", "delete", "void", "throw", "case", "do", "else", "yield", "await"]);
  let prev = "";        // last significant token: "word", "num", ")", "]", "}", or a punctuator
  let prevWord = "";
  const braces = [];    // for each open "{": true if it was a template's "${"

  const regexAllowed = () => {
    if (prev === "word") return REGEX_AFTER_WORDS.has(prevWord);
    return !(prev === "num" || prev === ")" || prev === "]" || prev === "}" || prev === "str");
  };

  function skipString(q) {
    i++;
    while (i < n && src[i] !== q) { if (src[i] === "\\") i++; i++; }
    i++;
  }
  // From just after "`" (or after the "}" closing a "${"), to the end of the
  // template or the next "${".
  function skipTemplate() {
    while (i < n) {
      const c = src[i];
      if (c === "\\") { i += 2; continue; }
      if (c === "`") { i++; return; }
      if (c === "$" && src[i + 1] === "{") { i += 2; braces.push(true); prev = "("; return; }
      i++;
    }
  }
  function skipRegex() {
    i++;
    let inClass = false;
    while (i < n) {
      const c = src[i];
      if (c === "\\") { i += 2; continue; }
      if (c === "[") inClass = true;
      else if (c === "]") inClass = false;
      else if (c === "/" && !inClass) { i++; break; }
      else if (c === "\n") throw new Error(`Unterminated regular expression near offset ${i}`);
      i++;
    }
    while (i < n && /[a-z]/i.test(src[i])) i++;   // flags
  }

  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === "/" && d === "/") {
      const s = i; i = src.indexOf("\n", i); if (i < 0) i = n;
      out.push([s, i]); continue;
    }
    if (c === "/" && d === "*") {
      const s = i, e = src.indexOf("*/", i + 2);
      if (e < 0) throw new Error(`Unterminated comment at offset ${s}`);
      i = e + 2; out.push([s, i]); continue;
    }
    if (/\s/.test(c)) { i++; continue; }
    if (c === '"' || c === "'") { skipString(c); prev = "str"; continue; }
    if (c === "`") { i++; skipTemplate(); if (src[i - 1] === "`") prev = "str"; continue; }
    if (c === "/") { if (regexAllowed()) { skipRegex(); prev = "str"; } else { i++; prev = "/"; } continue; }
    if (/[A-Za-z_$]/.test(c)) {
      const s = i; while (i < n && /[\w$]/.test(src[i])) i++;
      prev = "word"; prevWord = src.slice(s, i); continue;
    }
    if (/[0-9]/.test(c) || (c === "." && /[0-9]/.test(d))) {
      while (i < n && /[\w.]/.test(src[i])) i++;
      prev = "num"; continue;
    }
    if (c === "{") { braces.push(false); i++; prev = "{"; continue; }
    if (c === "}") {
      i++;
      if (braces.pop()) { skipTemplate(); if (src[i - 1] === "`") prev = "str"; }
      else prev = "}";
      continue;
    }
    i++; prev = c;
  }
  return out;
}

function strip(src) {
  const keep = /icon-color|icon-glyph|^\/\/ Goucher \d+\.\d+\.\d+ · build /;
  let out = src;
  for (const [s, e] of findComments(src).reverse()) {
    if (keep.test(src.slice(s, e))) continue;
    const ls = out.lastIndexOf("\n", s - 1) + 1;
    let le = out.indexOf("\n", e); if (le < 0) le = out.length;
    const before = out.slice(ls, s), after = out.slice(e, le);
    if (!before.trim() && !after.trim()) out = out.slice(0, ls) + out.slice(Math.min(le + 1, out.length));   // the whole line
    else out = out.slice(0, s - (before.length - before.trimEnd().length)) + out.slice(e);
  }
  return out.replace(/[ \t]+$/gm, "").replace(/\n{3,}/g, "\n\n").replace(/^\s*\n/, "");
}

module.exports = { strip, findComments };
