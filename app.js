/* NUBS v0.1 — client: one state machine, one gesture, no chrome.
   The server holds the truth; this file only renders it. */

const $ = (s) => document.querySelector(s);
const CIRC = 213.6; // ring circumference

let state = null;
let clockTimer = null;

async function api(path, body) {
  const opts = body
    ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
    : undefined;
  const r = await fetch("/api/" + path, opts);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "the presence cannot be reached");
  return j;
}

function err(msg) { $("#err").textContent = msg || ""; }

/* ------------------------------------------------------------ rendering */

function show(phase) {
  document.body.classList.toggle("dark", phase === "dark");
  for (const el of document.querySelectorAll(".phase"))
    el.classList.toggle("on", el.id === phase);
}

function render() {
  if (!state) return;
  err("");
  stopClock();
  $("#stage").classList.remove("arriving");

  const wrap = $("#pane-wrap");
  if (state.presence) wrap.dataset.thin = state.presence.thinning;
  $("#essence").textContent = state.essence || "";
  renderWall(state.waiting, state.phase);

  if (state.phase === "empty") { show("empty"); }
  else if (state.phase === "glass") { show("glass"); resetPress(); }
  else if (state.phase === "corridor") {
    show("corridor");
    $("#crack").textContent = state.corridor.crack;
    startClock(state.corridor.ends_at);
  }
  else if (state.phase === "dark") { show("dark"); stopClock(); }
}

function renderWall(waiting, phase) {
  const wall = $("#wall");
  wall.innerHTML = "";
  if (phase !== "empty" && phase !== "glass") return;
  for (const w of waiting) {
    const el = document.createElement("span");
    el.className = "wshape";
    el.textContent = w.words;
    el.title = "waiting since " + new Date(w.created * 1000).toLocaleDateString() +
      (phase === "empty" ? " — bring it back" : "");
    if (phase === "empty") {
      el.onclick = async () => {
        try { state = await api("recall", { id: w.id }); render(); }
        catch (e) { err(e.message); }
      };
    }
    wall.appendChild(el);
  }
}

/* ------------------------------------------------------- the switch */

let pressTimer = null, pressDone = false, holdActive = false, holdT0 = 0;

function beacon(detail) {  // flight recorder: every press attempt phones home
  try {
    fetch("/api/debug", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event: "press", detail: detail }),
    });
  } catch (_) {}
}

function resetPress() {
  pressDone = false; holdActive = false;
  if (pressTimer) { clearInterval(pressTimer); pressTimer = null; }
  $("#ring").style.strokeDashoffset = CIRC;
  $("#press-word").textContent = "hold to press";
}

function holdBegin() {
  beacon("holdBegin gate: done=" + pressDone + " active=" + holdActive +
    " state=" + (state ? "set/" + state.phase : "NULL"));
  if (pressDone || holdActive || !state) return;
  holdActive = true;
  $("#press-word").textContent = "keep holding…";
  holdT0 = performance.now();
  const total = (state && state.press_ms) || 3000;
  pressTimer = setInterval(() => {   // interval, not rAF: immune to tab throttling
    const k = Math.min((performance.now() - holdT0) / total, 1);
    $("#ring").style.strokeDashoffset = CIRC * (1 - k);
    if (k >= 1) {
      if (pressTimer) { clearInterval(pressTimer); pressTimer = null; }
      pressDone = true; holdActive = false;
      beacon("hold complete -> doPress");
      doPress();
    }
  }, 40);
}

function holdAbort() {
  if (pressDone || !holdActive) return;
  holdActive = false;
  if (pressTimer) { clearInterval(pressTimer); pressTimer = null; }
  $("#ring").style.strokeDashoffset = CIRC;
  $("#press-word").textContent = "hold to press";
  const held = performance.now() - holdT0;
  beacon("holdAbort held=" + Math.round(held) + "ms");
  if (held > 300) err("hold interrupted - keep holding the full three seconds");
}

async function doPress() {
  beacon("doPress: calling /api/press");
  $("#press-word").textContent = "the glass ripples…";
  $("#stage").classList.add("rippling");
  try {
    state = await api("press", {});
    beacon("doPress: ok, phase=" + (state && state.phase));
    render();
  }
  catch (e) { beacon("doPress FAILED: " + e.message); err(e.message); resetPress(); }
}

/* ------------------------------------------------------- the corridor */

function startClock(endsAt) {
  stopClock();
  const tick = () => {
    const left = Math.max(0, endsAt * 1000 - Date.now());
    const m = Math.floor(left / 60000), s = Math.floor((left % 60000) / 1000);
    $("#clock").textContent =
      left > 0 ? (m + ":" + String(s).padStart(2, "0")).padStart(5, "0") + " left"
                 : "the corridor is open as long as you need";
  };
  tick();
  clockTimer = setInterval(tick, 1000);
}

function stopClock() { if (clockTimer) { clearInterval(clockTimer); clockTimer = null; } }

/* ---------------------------------------------------------- the loop */

async function refresh() {
  try {
    state = await api("state");
    beacon("refresh: phase=" + state.phase + " presence=" + (state.presence ? "on glass" : "none"));
    render();
  }
  catch (e) { err(e.message); }
}

$("#btn-name").onclick = async () => {
  const text = $("#name-it").value.trim();
  if (!text) { err("say what is behind the glass"); return; }
  $("#btn-name").disabled = true;
  $("#stage").classList.add("arriving");   // the presence is forming
  err("");
  try { state = await api("name", { text }); $("#name-it").value = ""; render(); }
  catch (e) { err(e.message); }
  $("#btn-name").disabled = false;
};

$("#btn-wait").onclick = async () => {
  try { state = await api("wait"); render(); } catch (e) { err(e.message); }
};

$("#btn-going").onclick = async () => {
  beacon("btn-going onclick fired");
  try { state = await api("going", {}); render(); } catch (e) { err(e.message); }
};

$("#btn-back").onclick = () => show("return");

async function confirmAct(done) {
  $("#btn-yes").disabled = $("#btn-no").disabled = true;
  try {
    const out = await api("return", { done });
    $("#door-three").textContent = out.door_three || "";
    $("#after").textContent = (out.essence || "");
    state = out; show("return");
  } catch (e) { err(e.message); }
  $("#btn-yes").disabled = $("#btn-no").disabled = false;
}
$("#btn-yes").onclick = () => confirmAct(true);
$("#btn-no").onclick = () => confirmAct(false);

$("#btn-glass").onclick = () => {
  $("#after").textContent = "";
  $("#door-three").textContent = "";
  refresh();
};

/* press gesture: pointer only, no clicks — the hand must stay */
const press = $("#press");

function pressPointerDown(ev) {
  ev.preventDefault();
  beacon("pointerdown on press, type=" + (ev.pointerType || "?"));
  try { press.setPointerCapture(ev.pointerId); } catch (_) {}
  holdBegin();
}
function pressMouseFallback(ev) {
  beacon("mousedown on press");
  holdBegin();
}

press.addEventListener("pointerdown", pressPointerDown);
press.addEventListener("pointerup", holdAbort);
press.addEventListener("pointerleave", holdAbort);
press.addEventListener("pointercancel", holdAbort);
/* fallback for browsers without pointer events */
press.addEventListener("mousedown", pressMouseFallback);
press.addEventListener("mouseup", holdAbort);
press.addEventListener("mouseleave", holdAbort);

/* the second switch: hold the spacebar — bypasses the mouse entirely */
window.addEventListener("keydown", (e) => {
  if (e.code !== "Space") return;
  const tag = document.activeElement && document.activeElement.tagName;
  if (tag === "TEXTAREA" || tag === "INPUT") return;  // never hijack typing
  e.preventDefault();
  if (!e.repeat) { beacon("space keydown"); holdBegin(); }
});
window.addEventListener("keyup", (e) => { if (e.code === "Space") holdAbort(); });

/* global capture: log every click anywhere, and where it landed */
document.addEventListener("pointerdown", (e) =>
  beacon("global pointerdown target=" + (e.target.id || e.target.tagName)), true);
document.addEventListener("mousedown", (e) =>
  beacon("global mousedown target=" + (e.target.id || e.target.tagName)), true);

/* never fail silently again */
window.addEventListener("error", (e) => err("script error: " + e.message));
window.addEventListener("unhandledrejection", (e) =>
  err("request failed: " + ((e.reason && e.reason.message) || e.reason)));

refresh();