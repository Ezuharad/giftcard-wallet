// Sheets (openSheet) and toasts.
// While a sheet is open the page behind it is frozen, so scrolling can't
// drag the page (and the sheet with it).
import { suppressTaps } from "./actions.js";
import { $ } from "./helpers.js";
import { liveSheets } from "./render.js";

let lockY = 0;
const lockPage = () => {
  if (document.querySelectorAll(".layer:not(.closing)").length) return;
  lockY = scrollY; document.body.style.top = `-${lockY}px`; document.body.classList.add("locked");
};
const unlockPage = () => {
  if (document.querySelectorAll(".layer:not(.closing)").length) return;
  document.body.classList.remove("locked"); document.body.style.top = ""; scrollTo(0, lockY);
};
export function openSheet(inner, cls = "") {
  lockPage();
  const layer = document.createElement("div");
  layer.className = "layer " + cls;
  layer.innerHTML = `<div class="backdrop"></div><div class="sheet">${cls ? "" : '<div class="grabber"></div>'}${inner}</div>`;
  document.body.appendChild(layer);
  const sheet = $(".sheet", layer);
  requestAnimationFrame(() => requestAnimationFrame(() => layer.classList.add("open")));
  const vv = window.visualViewport;
  const fit = () => {
    if (!vv) return;
    layer.style.top = vv.offsetTop + "px";
    layer.style.height = vv.height + "px";
    layer.classList.toggle("kb", vv.height < innerHeight * 0.8);
  };
  if (vv) { vv.addEventListener("resize", fit); vv.addEventListener("scroll", fit); }
  const hooks = [];
  const close = () => {
    hooks.splice(0).forEach(f => f());
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    // While it slides away, touches go to the screen behind it.
    layer.classList.remove("open"); layer.classList.add("closing");
    unlockPage();
    if (vv) { vv.removeEventListener("resize", fit); vv.removeEventListener("scroll", fit); }
    setTimeout(() => layer.remove(), 320);
  };
  // guard(fn): while fn() is false, Done-style closing (the backdrop, swiping
  // down) is refused; the sheet springs back and onRefuse() runs.
  let guard = null, onRefuse = null;
  const dismiss = () => {
    if (guard && !guard()) { if (onRefuse) onRefuse(); return; }
    close();
  };
  $(".backdrop", layer).addEventListener("click", dismiss);
  $(".backdrop", layer).addEventListener("touchmove", e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  // Swipe down anywhere on the sheet to dismiss it. If it's scrolled, it
  // scrolls back to the top first; sideways swipes (sliding a row) are left alone.
  let drag = null;
  sheet.addEventListener("touchstart", e => {
    if (cls || e.touches.length > 1) return;
    drag = { x: e.touches[0].clientX, y: e.touches[0].clientY, on: false, dy: 0 };
  }, { passive: true });
  sheet.addEventListener("touchmove", e => {
    if (!drag) return;
    const t = e.touches[0], dx = t.clientX - drag.x, dy = t.clientY - drag.y;
    if (!drag.on) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dx) > Math.abs(dy) || dy < 0 || sheet.scrollTop > 0) { drag = null; return; }
      drag.on = true; drag.y = t.clientY; sheet.style.transition = "none";
      if (document.activeElement instanceof HTMLElement && sheet.contains(document.activeElement)) document.activeElement.blur();
    }
    drag.dy = Math.max(0, t.clientY - drag.y);
    sheet.style.transform = `translateY(${drag.dy}px)`;
    if (e.cancelable) e.preventDefault();
  }, { passive: false });
  const endDrag = () => {
    if (!drag) return;
    const d = drag; drag = null;
    if (!d.on) return;
    sheet.style.transition = ""; sheet.style.transform = "";
    suppressTaps(Date.now() + 300);
    if (d.dy > 110) dismiss();
  };
  sheet.addEventListener("touchend", endDrag);
  sheet.addEventListener("touchcancel", endDrag);
  // live(fn): fn runs after every render while the sheet is open.
  const live = fn => { liveSheets.add(fn); hooks.push(() => liveSheets.delete(fn)); };
  return { sheet, close, live, dismiss, guard: (fn, refused) => { guard = fn; onRefuse = refused; } };
}

export function toast(msg) {
  document.querySelectorAll(".toast").forEach(t => t.remove());   // newest replaces any still showing
  const t = document.createElement("div");
  t.className = "toast"; t.textContent = msg;
  document.body.appendChild(t);
  requestAnimationFrame(() => requestAnimationFrame(() => t.classList.add("show")));
  setTimeout(() => { t.classList.remove("show"); setTimeout(() => t.remove(), 300); }, 1600);
}
