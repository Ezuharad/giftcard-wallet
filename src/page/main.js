// The app inside the web view: the page bundle starts here (the build puts
// it into the page as text; see script/page.js). It can't use anything from
// the Scriptable side; data comes in through window.__boot (page/data.js).
// Modules only define things, apart from data.js (fills in defaults) and
// render.js (finds #view); event listeners are added below.
import "./data.js";
import "./bridge.js";
import { initSearchKeys, initTaps } from "./actions.js";
import { render } from "./render.js";

initTaps();
initSearchKeys();
render();
// Tell the Scriptable side the page is on screen (animation frames only run
// once it's visible and drawn); it waits for this before talking to the page.
requestAnimationFrame(() => requestAnimationFrame(() => { window.__painted = true; }));
