// HMI host (main page): shows the HMI page (hmi/hmi.html, one iframe, never reloaded when its place changes)
// Full (over the whole window, F9) or Docked (a pane next to the program), and passes messages between the
// iframe and the tag store (hmiTags.js). It also does what touches the Blockly workspace: rename a tag in
// every block, count / show the blocks that use a tag, warnings on blocks naming an undefined tag.
//
// The program runs in this page: when the HMI is visible this page is visible too, so Chrome never slows
// its timers (a separate window covering this one would). See HMI_PLAN.md sections 3 and 8.

const APP = "lego-blockly-hmi";
const V = 1;
const BAR_H = 30;   // height of the HMI bar in Full mode (px)

const store = window.hmiTags;

let ws = null;            // Blockly workspace
let frame = null;         // the iframe
let frameReady = false;
let full = false;         // HMI over the whole window
let docked = false;       // HMI pane next to the program
let collapsed = false;    // docked pane folded to a strip
let visibleSent = null;
let lastStatus = "";
let sysTimer = null;
let wsTimer = null;
let el = {};

function lsGet(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

function send(type, data = {}) {
  if (!frame?.contentWindow || !frameReady) return;
  frame.contentWindow.postMessage({ app: APP, v: V, type, ...data }, location.origin);
}

function isVisible() {
  return full || (docked && !collapsed);
}

function placement() {
  return full ? "full" : "docked";
}

function fullArea() {
  return { w: Math.max(200, window.innerWidth), h: Math.max(150, window.innerHeight - BAR_H) };
}

function markDirty() {
  window.markProjectDirty?.();
}

// ---------------- blocks ----------------

function isHmiField(f) {
  return f?.name === "TAG" && f.menuGenerator_?.isHmiTagDropdown;
}

function hmiBlocks() {
  if (!ws) return [];
  return ws.getAllBlocks(false).filter(b => isHmiField(b.getField?.("TAG")));
}

// lower-case tag name -> number of blocks
function blockCounts() {
  const counts = new Map();
  for (const b of hmiBlocks()) {
    const k = String(b.getFieldValue("TAG") || "").toLowerCase();
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  return counts;
}

function blockRefs(name) {
  const lo = String(name).toLowerCase();
  return hmiBlocks()
    .filter(b => String(b.getFieldValue("TAG") || "").toLowerCase() === lo)
    .map(b => {
      let label = b.type;
      try { label = b.toString(60); } catch (e) {}
      return { id: b.id, label, enabled: b.isEnabled?.() !== false };
    });
}

function refreshBlockWarnings() {
  for (const b of hmiBlocks()) b._hmiCheck?.();
}

// ---------------- tags (also called by the blocks) ----------------

function tagsMessage() {
  const counts = blockCounts();
  const tags = store.list().map(t => ({
    ...t,
    momentary: store.isMomentary(t.name),
    blocks: counts.get(t.name.toLowerCase()) || 0,
    objects: store.objectRefs(t.name).length
  }));
  // names used by blocks but not defined
  const undefinedNames = [];
  for (const b of hmiBlocks()) {
    const v = b.getFieldValue("TAG");
    if (v && !(window.HMI_TAG_PLACEHOLDERS || []).includes(v) && !store.has(v) &&
        !undefinedNames.some(n => n.toLowerCase() === v.toLowerCase())) undefinedNames.push(v);
  }
  return { tags, system: store.systemList(), undefinedNames };
}

function sendTags() {
  send("tags", tagsMessage());
}

function createTag(spec) {
  if (store.readOnly) return "This HMI was made by a newer version of LEGO Blockly: it is read-only.";
  const err = store.define(spec);
  if (err) return err;
  markDirty();
  sendTags();
  refreshBlockWarnings();
  return null;
}

function renameTag(oldName, newName) {
  if (store.readOnly) return "This HMI was made by a newer version of LEGO Blockly: it is read-only.";
  const t = store.find(oldName);
  if (!t) return `No tag named ${oldName}`;
  const old = t.name;
  const err = store.rename(old, newName);
  if (err) return err;
  const now = store.find(newName).name;
  const lo = old.toLowerCase();
  const blocks = hmiBlocks().filter(b => String(b.getFieldValue("TAG") || "").toLowerCase() === lo);
  if (blocks.length) {
    Blockly.Events.setGroup(true);
    try { for (const b of blocks) b.getField("TAG").setValue(now); }
    finally { Blockly.Events.setGroup(false); }
  }
  markDirty();
  send("renamed", { old, now });
  send("design", { design: store.design() });
  sendTags();
  refreshBlockWarnings();
  window.logStatus?.(`HMI tag ${old} renamed to ${now} (${blocks.length} block(s), ${store.objectRefs(now).length} object(s)).`);
  return null;
}

function deleteTag(name) {
  if (store.readOnly) return "read-only";
  const err = store.remove(name);
  if (err) return err;
  markDirty();
  sendTags();
  refreshBlockWarnings();
  return null;
}

function deleteUnused() {
  const counts = blockCounts();
  let n = 0;
  for (const t of store.list()) {
    if (!counts.get(t.name.toLowerCase()) && !store.objectRefs(t.name).length) { store.remove(t.name); n++; }
  }
  if (n) { markDirty(); sendTags(); }
  return n;
}

function tagOp(m) {
  switch (m.op) {
    case "new": return createTag(m.spec || {});
    case "rename": return renameTag(m.old, m.now);
    case "delete": return deleteTag(m.name);
    case "deleteUnused": deleteUnused(); return null;
    case "edit": {
      if (store.readOnly) return "read-only";
      const patch = m.patch || {};
      // a value typed in the Tags tab is an operator change; type / initial / retain / description are design
      if ("value" in patch && Object.keys(patch).length === 1) {
        const t = store.find(m.name);
        if (!t) return `No tag named ${m.name}`;
        const c = window.hmiTagsConvert(t.type, patch.value);
        if (!c.ok) return `Value: not a ${t.type}`;
        store.operatorSet(t.name, c.value);
        sendTags();
        return null;
      }
      const err = store.edit(m.name, patch);
      if (!err) { markDirty(); sendTags(); }
      return err;
    }
  }
  return "Unknown operation";
}

// ---------------- jump to a block ----------------

function jumpToBlock(id) {
  const b = ws?.getBlockById(id);
  if (!b) return;
  if (full) setFull(false);
  requestAnimationFrame(() => {
    Blockly.svgResize(ws);
    ws.centerOnBlock(id);
    try { b.select(); } catch (e) { try { Blockly.common.setSelected(b); } catch (e2) {} }
  });
}

// ---------------- layout ----------------

function applyLayout() {
  const pane = el.pane;
  if (!pane) return;
  pane.classList.toggle("full", full);
  pane.classList.toggle("docked", !full && docked);
  pane.classList.toggle("collapsed", !full && docked && collapsed);
  pane.classList.toggle("hidden", !full && !docked);
  pane.style.width = !full && docked && !collapsed ? (Number(lsGet("hmiDockWidth", 480)) || 480) + "px" : "";
  el.dockToggle.innerHTML = collapsed ? "&#9664;" : "&#9654;";
  el.dockToggle.title = collapsed ? "Show the HMI pane" : "Fold the HMI pane";
  el.programBtn.classList.toggle("active", !full);
  el.hmiBtn.classList.toggle("active", full);
  el.dockCheck.checked = docked;
  document.body.classList.toggle("hmi-full", full);
  if (!full) closeStatusOverlay();

  if (isVisible() && !frame.src) frame.src = "hmi/hmi.html";

  const vis = isVisible();
  if (vis !== visibleSent) {
    visibleSent = vis;
    if (!vis) store.releaseAll();   // a held Push button must not stay held while nobody sees it
    send("visible", { visible: vis, values: vis ? store.snapshot() : undefined });
    if (vis) sendTags();
    clearInterval(sysTimer);
    sysTimer = vis ? setInterval(pollSystem, 250) : null;
  }
  send("placement", { placement: placement(), area: fullArea() });
  updateBar();
  if (ws) requestAnimationFrame(() => Blockly.svgResize(ws));
}

function setFull(on) {
  full = Boolean(on);
  applyLayout();
  if (full) frame.focus();
}

function setDocked(on) {
  docked = Boolean(on);
  if (docked) collapsed = false;
  applyLayout();
}

function pollSystem() {
  const ch = store.systemChanges();
  if (Object.keys(ch).length) send("values", { values: ch });
  updateBar();
}

function updateBar() {
  if (!el.runDot) return;
  const running = store.get("System.running");
  el.runDot.classList.toggle("running", running);
  el.runText.textContent = running ? "running" : store.get("System.state");
}

function status(msg) {
  lastStatus = String(msg ?? "");
  if (!el.statusLine) return;
  el.statusLine.textContent = lastStatus;
  el.statusLine.title = lastStatus + "\n(click: show the Devices / Status panel)";
  el.statusLine.classList.toggle("error", /error|lost|fail|cannot|not defined|refused|no rcx replies/i.test(lastStatus));
}

function toggleStatusOverlay() {
  document.body.classList.toggle("hmi-status-overlay");
  const log = document.getElementById("statusLog");
  if (log) log.scrollTop = log.scrollHeight;
}

function closeStatusOverlay() {
  document.body.classList.remove("hmi-status-overlay");
}

function startSplitter() {
  el.splitter.addEventListener("pointerdown", e => {
    if (full || collapsed) return;
    e.preventDefault();
    el.splitter.setPointerCapture(e.pointerId);
    document.body.classList.add("hmi-resizing");   // the iframe would swallow the pointer moves
    const startX = e.clientX, startW = el.pane.getBoundingClientRect().width;
    const move = ev => {
      const w = Math.max(240, Math.min(window.innerWidth - 300, startW + (startX - ev.clientX)));
      el.pane.style.width = w + "px";
    };
    const up = () => {
      el.splitter.removeEventListener("pointermove", move);
      el.splitter.removeEventListener("pointerup", up);
      el.splitter.removeEventListener("pointercancel", up);
      document.body.classList.remove("hmi-resizing");
      lsSet("hmiDockWidth", String(Math.round(el.pane.getBoundingClientRect().width)));
      applyLayout();
    };
    el.splitter.addEventListener("pointermove", move);
    el.splitter.addEventListener("pointerup", up);
    el.splitter.addEventListener("pointercancel", up);
  });
}

// ---------------- messages from the iframe ----------------

function onMessage(e) {
  if (!frame || e.source !== frame.contentWindow || e.origin !== location.origin) return;
  const m = e.data;
  if (!m || m.app !== APP) return;
  switch (m.type) {
    case "ready":
      frameReady = true;
      visibleSent = isVisible();
      send("init", {
        design: store.design(),
        values: store.snapshot(),
        placement: placement(),
        area: fullArea(),
        visible: isVisible()
      });
      sendTags();
      break;
    case "set": store.operatorSet(m.name, m.value); break;
    case "press": store.press(m.name); break;
    case "release": store.release(m.name); break;
    case "releaseAll": store.releaseAll(); break;
    case "design":
      if (store.readOnly) break;
      store.setDesign(m.design || {});
      if (m.dirty !== false) markDirty();
      sendTags();   // bindings / Push buttons may have changed
      break;
    case "asset": store.setAsset(m.id, m.data); break;
    case "tagOp": {
      let error = null;
      try { error = tagOp(m); } catch (err) { error = String(err?.message || err); }
      send("tagOpResult", { reqId: m.reqId, error });
      break;
    }
    case "refsRequest":
      send("refs", { name: m.name, blocks: blockRefs(m.name), objects: store.objectRefs(m.name) });
      break;
    case "jump": jumpToBlock(m.block); break;
    case "action":
      if (m.action === "run") document.getElementById("runBtn")?.click();
      if (m.action === "stop") document.getElementById("stopBtn")?.click();
      break;
    case "key":
      if (m.key === "F9") setFull(!full);
      if (m.key === "save") document.getElementById("saveBtn")?.click();
      if (m.key === "Escape") closeStatusOverlay();
      break;
    case "pointer": closeStatusOverlay(); break;
    case "kbd": window.KeyboardInput?.feed(m.kind, m); break;   // keys pressed in the Run view -> Keyboard block
    case "log": window.logStatus?.(String(m.text ?? "")); break;
  }
}

// ---------------- project ----------------

// After Load / New: the iframe gets the new document (it resets its undo history)
function projectChanged() {
  store.releaseAll();
  send("init", { design: store.design(), values: store.snapshot(), placement: placement(), area: fullArea(), visible: isVisible() });
  sendTags();
  refreshBlockWarnings();
}

// ---------------- init ----------------

function init(workspace) {
  ws = workspace;
  el = {
    pane: document.getElementById("hmiPane"),
    splitter: document.getElementById("hmiSplitter"),
    dockToggle: document.getElementById("hmiDockToggle"),
    programBtn: document.getElementById("viewProgramBtn"),
    hmiBtn: document.getElementById("viewHmiBtn"),
    dockCheck: document.getElementById("hmiDockCheck"),
    runDot: document.getElementById("hmiRunDot"),
    runText: document.getElementById("hmiRunText"),
    statusLine: document.getElementById("hmiStatusLine")
  };
  frame = document.getElementById("hmiFrame");
  if (!el.pane || !frame) { console.warn("HMI: page elements missing"); return; }

  // The iframe is (re)loaded: nothing may stay held. Do NOT reset frameReady here: the page's "ready"
  // message can arrive BEFORE this load event (it did on the owner's PC), and resetting it then silenced
  // every later message (tag answers timed out after 3 s, no tags created). A reloaded page says "ready" again.
  frame.addEventListener("load", () => store.releaseAll());

  window.addEventListener("message", onMessage);
  store.onValues(values => { if (isVisible()) send("values", { values }); });

  el.programBtn.onclick = () => setFull(false);
  el.hmiBtn.onclick = () => setFull(true);
  el.dockCheck.onchange = () => setDocked(el.dockCheck.checked);
  el.dockToggle.onclick = () => { collapsed = !collapsed; applyLayout(); };
  document.getElementById("hmiBarProgram").onclick = () => setFull(false);
  document.getElementById("hmiBarRun").onclick = () => document.getElementById("runBtn")?.click();
  document.getElementById("hmiBarStop").onclick = () => document.getElementById("stopBtn")?.click();
  el.statusLine.onclick = toggleStatusOverlay;
  startSplitter();

  document.addEventListener("keydown", e => {
    if (e.key === "F9" && !e.ctrlKey && !e.altKey && !e.metaKey) { e.preventDefault(); setFull(!full); }
    else if (e.key === "Escape") closeStatusOverlay();
  }, { capture: true });
  document.addEventListener("pointerdown", e => {
    if (document.body.classList.contains("hmi-status-overlay") && !e.target.closest?.("#right-panel, #hmiStatusLine")) closeStatusOverlay();
  }, { capture: true });
  document.addEventListener("visibilitychange", () => { if (document.hidden) store.releaseAll(); });

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => send("placement", { placement: placement(), area: fullArea() }), 150);
  });

  // counts in the Tags tab, warnings: follow the workspace
  ws.addChangeListener(e => {
    if (e.isUiEvent) return;
    clearTimeout(wsTimer);
    wsTimer = setTimeout(() => { if (isVisible()) sendTags(); }, 400);
  });

  // Every start (F5, app reopened): Program view, no docked pane (owner). Only the pane's width is remembered.
  docked = false;
  collapsed = false;
  status(lastStatus);
  applyLayout();
}

window.hmiHost = { init, createTag, renameTag, deleteTag, refreshBlockWarnings, status, projectChanged, setFull, setDocked, isVisible };
export default window.hmiHost;
