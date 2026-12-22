// HMI page runtime: messages with the main page (hmiHost.js), the document copy, values, rendering of the
// screen and its view (Fit / Fit width / 100 %). The designer (hmiDesigner.js) builds on it.
import { getWidget, propsOf } from "./widgets/registry.js";

const APP = "lego-blockly-hmi";
const V = 1;

export const S = {
  design: null,          // { screen, pages, assets, readOnly }
  values: new Map(),     // lower-case tag name -> value
  tags: [],              // [{ name, type, value, initial, retain, description, momentary, blocks, objects }]
  system: [],            // [{ name, type, description, value, system }]
  undefinedNames: [],    // names used by blocks but not defined
  mode: "run",           // run | design
  placement: "docked",   // full | docked
  area: { w: 1280, h: 800 },
  visible: false,
  zoom: 1,               // design only, on top of the view
  scale: 1,              // display scale now
  pageId: "Main",
  started: false
};

const listeners = new Map();
export function on(type, fn) {
  if (!listeners.has(type)) listeners.set(type, new Set());
  listeners.get(type).add(fn);
}
function emit(type, data) {
  for (const fn of listeners.get(type) || []) {
    try { fn(data); } catch (e) { console.error("HMI", type, e); }
  }
}

export function post(type, data = {}) {
  if (window.parent === window) return;
  window.parent.postMessage({ app: APP, v: V, type, ...data }, location.origin);
}

// tagOp with an answer: Promise<error text | null>
let reqSeq = 0;
const pending = new Map();
export function tagOp(op, data = {}) {
  const reqId = ++reqSeq;
  return new Promise(resolve => {
    pending.set(reqId, resolve);
    post("tagOp", { reqId, op, ...data });
    setTimeout(() => { if (pending.has(reqId)) { pending.delete(reqId); resolve("No answer from the main page"); } }, 3000);
  });
}

const refsPending = new Map();
export function requestRefs(name) {
  return new Promise(resolve => {
    refsPending.set(name.toLowerCase(), resolve);
    post("refsRequest", { name });
  });
}

// ---------------- document helpers ----------------

export function screen() { return S.design.screen; }
export function page() {
  return S.design.pages.find(p => p.id === S.pageId) || S.design.pages[0];
}
export function allObjects() {
  return S.design.pages.flatMap(p => p.objects || []);
}
export function objById(id) {
  if (!id) return null;
  const lo = id.toLowerCase();
  return allObjects().find(o => o.id.toLowerCase() === lo) || null;
}
export function isRun() { return S.mode === "run"; }
export function tagValue(name) {
  return typeof name === "string" ? S.values.get(name.toLowerCase()) : undefined;
}
export function tagKnown(name) {
  if (typeof name !== "string" || !name) return false;
  const lo = name.toLowerCase();
  return S.tags.some(t => t.name.toLowerCase() === lo) || S.system.some(t => t.name.toLowerCase() === lo);
}
export function tagInfo(name) {
  const lo = String(name || "").toLowerCase();
  return S.tags.find(t => t.name.toLowerCase() === lo) || S.system.find(t => t.name.toLowerCase() === lo) || null;
}

function defaultScreen(area) {
  const w = Math.max(320, Math.floor(area.w / 10) * 10);
  const h = Math.max(240, Math.floor(area.h / 10) * 10);
  return { w, h, views: { full: "100", docked: "100" }, grid: 10, dimWhenStopped: false };
}

function ensureDocument() {
  let changed = false;
  if (!S.design.screen) { S.design.screen = defaultScreen(S.area); changed = true; }
  const sc = S.design.screen;
  sc.views = { full: "100", docked: "100", ...(sc.views || {}) };
  if (!(sc.grid >= 0)) sc.grid = 10;
  if (!Array.isArray(S.design.pages) || !S.design.pages.length) {
    S.design.pages = [{ id: "Main", kind: "page", background: { color: "#f4f6f8" }, objects: [] }];
    changed = true;
  }
  for (const p of S.design.pages) { p.objects ??= []; p.background ??= { color: "#f4f6f8" }; }
  S.design.assets ??= {};
  return changed;
}

// ---------------- sending the design (debounced) ----------------

let designTimer = null;
export function designChanged() {
  clearTimeout(designTimer);
  designTimer = setTimeout(flushDesign, 300);
}
export function flushDesign() {
  clearTimeout(designTimer);
  designTimer = null;
  post("design", { design: { screen: S.design.screen, pages: S.design.pages } });
}

// ---------------- rendering ----------------

const el = {};
const insts = new Map();   // object id (lower) -> { obj, def, inst, box, tagLo }

export function objectElement(id) {
  return insts.get(String(id).toLowerCase())?.box || null;
}

function backgroundStyle(target, bg, forStage) {
  target.style.backgroundColor = bg?.color || "#f4f6f8";
  const src = bg?.asset ? S.design.assets[bg.asset] : null;
  if (src && !forStage) {
    target.style.backgroundImage = `url("${src}")`;
    target.style.backgroundRepeat = "no-repeat";
    target.style.backgroundPosition = "center";
    target.style.backgroundSize = bg.fit === "fill" ? "100% 100%" : bg.fit === "contain" ? "contain" : "cover";
  } else {
    target.style.backgroundImage = "";
  }
}

export function render() {
  if (!S.design) return;
  const sc = screen(), pg = page();
  el.screen.style.width = sc.w + "px";
  el.screen.style.height = sc.h + "px";
  backgroundStyle(el.screen, pg.background, false);
  if (isRun()) backgroundStyle(el.stage, pg.background, true);
  else el.stage.style.backgroundColor = "";
  for (const i of insts.values()) i.inst?.release?.();
  insts.clear();
  el.screen.textContent = "";
  const objs = [...pg.objects].sort((a, b) => (a.z || 0) - (b.z || 0));
  for (const o of objs) renderObject(o);
  updateDim();
  layoutView();
  emit("rendered");
}

// (Re)builds one object
export function renderObject(obj) {
  const key = obj.id.toLowerCase();
  const old = [...insts.entries()].find(([, v]) => v.obj === obj);
  if (old) { old[1].inst?.release?.(); old[1].box.remove(); insts.delete(old[0]); }
  insts.delete(key);

  const def = getWidget(obj.type);
  const box = document.createElement("div");
  box.className = "obj";
  box.dataset.id = obj.id;
  Object.assign(box.style, { left: obj.x + "px", top: obj.y + "px", width: obj.w + "px", height: obj.h + "px", zIndex: String(obj.z || 0) });
  let inst = null;
  const tag = obj.bind?.value || null;
  if (!def) {
    box.classList.add("unknown");
    box.textContent = `Unknown widget "${obj.type}"`;
  } else {
    const ctx = {
      obj, p: propsOf(def, obj), bound: Boolean(tag),
      value: () => (tag ? tagValue(tag) : undefined),
      set: v => { if (isRun() && tag) post("set", { name: tag, value: v }); },
      press: () => { if (isRun() && tag) post("press", { name: tag }); },
      release: () => { if (tag) post("release", { name: tag }); },
      action: a => { if (isRun()) post("action", { action: a }); },
      isRun,
      asset: id => S.design.assets[id] || null,
      // another object of the page (a Scale lines up with a Slider / Fill bar): its data, props and element
      peer: id => {
        const i = id ? insts.get(String(id).toLowerCase()) : null;
        return i && i.def ? { obj: i.obj, p: propsOf(i.def, i.obj), box: i.box } : null;
      }
    };
    try {
      inst = def.create(ctx);
      box.append(inst.el);
    } catch (e) {
      console.error("HMI widget", obj.type, e);
      box.classList.add("unknown");
      box.textContent = `Widget error: ${e.message}`;
    }
    if (def.output) box.classList.add("output");
  }
  if (tag && !tagKnown(tag)) box.classList.add("dangling");
  // keep the z order: insert before the first object with a higher z
  const after = [...el.screen.children].find(c => Number(c.style.zIndex) > (obj.z || 0));
  el.screen.insertBefore(box, after || null);
  insts.set(key, { obj, def, inst, box, tagLo: tag ? tag.toLowerCase() : null });
  queueRelayout();
  emit("objectRendered", { obj, box });
  return box;
}

export function removeObjectElement(obj) {
  for (const [k, v] of insts) {
    if (v.obj === obj) { v.inst?.release?.(); v.box.remove(); insts.delete(k); }
  }
}

function updateDim() {
  const dim = Boolean(screen()?.dimWhenStopped) && tagValue("System.running") !== true;
  el.screen.classList.toggle("dim-outputs", dim);
}

export function refreshDangling() {
  for (const v of insts.values()) {
    v.box.classList.toggle("dangling", Boolean(v.tagLo) && !tagKnown(v.obj.bind?.value));
  }
}

function applyValues(values) {
  if (!values) return;
  const changed = new Set();
  for (const name in values) {
    const lo = name.toLowerCase();
    S.values.set(lo, values[name]);
    changed.add(lo);
  }
  for (const v of insts.values()) {
    if (v.tagLo && changed.has(v.tagLo)) {
      try { v.inst?.update(); } catch (e) { console.error("HMI widget update", e); }
    }
  }
  if (changed.has("system.running")) updateDim();
  emit("values", changed);
}

// ---------------- view ----------------

// Widgets that measure another object (Scale lined up with a Slider) redo it once the page is laid out
let relayoutQueued = false;
function queueRelayout() {
  if (relayoutQueued) return;
  relayoutQueued = true;
  requestAnimationFrame(() => {
    relayoutQueued = false;
    for (const v of insts.values()) { try { v.inst?.relayout?.(); } catch (e) { console.error("HMI relayout", e); } }
  });
}

export function currentView() {
  return screen()?.views?.[S.placement] || "100";
}

export function layoutView() {
  if (!S.design || !el.stage) return;
  const sc = screen();
  const pad = isRun() ? 0 : 24;
  const aw = Math.max(50, el.stage.clientWidth - pad * 2);
  const ah = Math.max(50, el.stage.clientHeight - pad * 2);
  const view = currentView();
  let s = view === "100" ? 1 : view === "fitWidth" ? aw / sc.w : Math.min(aw / sc.w, ah / sc.h);
  if (!isRun()) s *= S.zoom;
  s = Math.max(0.05, Math.min(8, s));
  S.scale = s;
  el.box.style.width = Math.round(sc.w * s) + "px";
  el.box.style.height = Math.round(sc.h * s) + "px";
  // Fit: centred; Fit width / 100 %: from the top (scroll down for the rest)
  el.box.style.margin = view === "fit" ? (pad ? `${pad}px auto` : "auto") : (pad ? `${pad}px auto` : "0 auto");
  el.screen.style.transform = `scale(${s})`;
  queueRelayout();
  emit("layout", s);
}

// ---------------- mode ----------------

export function setMode(mode) {
  if (S.design?.readOnly) mode = "run";
  if (mode === S.mode && S.started) return;
  releaseAllLocal();
  S.mode = mode;
  document.body.classList.toggle("mode-run", mode === "run");
  document.body.classList.toggle("mode-design", mode === "design");
  render();
  emit("mode", mode);
}

// Every held Push button / dragged slider lets go (focus lost, hidden, design...)
export function releaseAllLocal() {
  for (const v of insts.values()) v.inst?.release?.();
  post("releaseAll");
}

// ---------------- messages ----------------

function onMessage(e) {
  if (e.source !== window.parent || e.origin !== location.origin) return;
  const m = e.data;
  if (!m || m.app !== APP) return;
  switch (m.type) {
    case "init": {
      const first = !S.started;
      S.design = m.design ? { screen: m.design.screen, pages: m.design.pages, assets: { ...(m.design.assets || {}) }, readOnly: m.design.readOnly } : { screen: null, pages: [], assets: {} };
      if (m.area) S.area = m.area;
      if (m.placement) S.placement = m.placement;
      S.visible = Boolean(m.visible);
      S.values.clear();
      applyValues(m.values);
      const created = ensureDocument();
      if (created && !S.design.readOnly) post("design", { design: { screen: S.design.screen, pages: S.design.pages }, dirty: false });
      const hasObjects = allObjects().length > 0;
      const mode = S.design.readOnly ? "run" : hasObjects ? (first ? "run" : S.mode) : "design";
      S.started = true;
      S.mode = mode;
      document.body.classList.toggle("mode-run", mode === "run");
      document.body.classList.toggle("mode-design", mode === "design");
      render();
      emit("init");
      emit("mode", mode);
      break;
    }
    case "values": applyValues(m.values); break;
    case "tags":
      S.tags = m.tags || [];
      S.system = m.system || [];
      S.undefinedNames = m.undefinedNames || [];
      for (const t of S.system) if (!S.values.has(t.name.toLowerCase())) S.values.set(t.name.toLowerCase(), t.value);
      refreshDangling();
      emit("tags");
      break;
    case "design":
      if (!m.design) break;
      S.design.screen = m.design.screen || S.design.screen;
      S.design.pages = m.design.pages || S.design.pages;
      Object.assign(S.design.assets, m.design.assets || {});
      ensureDocument();
      render();
      emit("design");
      break;
    case "renamed": emit("renamed", m); break;
    case "visible":
      S.visible = Boolean(m.visible);
      if (!S.visible) releaseAllLocal();
      if (m.values) applyValues(m.values);
      requestAnimationFrame(layoutView);
      break;
    case "placement":
      if (m.area) S.area = m.area;
      if (m.placement && m.placement !== S.placement) { S.placement = m.placement; emit("placement"); }
      requestAnimationFrame(layoutView);
      break;
    case "tagOpResult": {
      const r = pending.get(m.reqId);
      if (r) { pending.delete(m.reqId); r(m.error || null); }
      break;
    }
    case "refs": {
      const r = refsPending.get(String(m.name).toLowerCase());
      if (r) { refsPending.delete(String(m.name).toLowerCase()); r(m); }
      break;
    }
  }
}

export function start() {
  el.stage = document.getElementById("stage");
  el.box = document.getElementById("screenBox");
  el.screen = document.getElementById("screen");
  window.addEventListener("message", onMessage);
  new ResizeObserver(() => layoutView()).observe(el.stage);

  // a Push button must never stay held
  window.addEventListener("blur", releaseAllLocal);
  window.addEventListener("pagehide", releaseAllLocal);
  document.addEventListener("visibilitychange", () => { if (document.hidden) releaseAllLocal(); });

  document.addEventListener("keydown", e => {
    if (e.key === "F9" && !e.ctrlKey && !e.altKey && !e.metaKey) { e.preventDefault(); post("key", { key: "F9" }); }
    else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "s") { e.preventDefault(); flushDesign(); post("key", { key: "save" }); }
    else if (e.key === "Escape") post("key", { key: "Escape" });
  }, { capture: true });
  document.addEventListener("pointerdown", () => post("pointer"), { capture: true });

  // The Keyboard block listens in the main page: the iframe's keys never get there, so the Run view sends them.
  // Not while typing in a field (same rule as the main page); a slider or a button keeps sending them.
  const typing = t => t && (t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable ||
    (t.tagName === "INPUT" && !["range", "checkbox", "radio", "button"].includes(t.type)));
  const kbd = kind => e => {
    if (!isRun() || typing(e.target)) return;
    post("kbd", { kind, code: e.code, repeat: e.repeat, ctrlKey: e.ctrlKey, altKey: e.altKey, shiftKey: e.shiftKey, metaKey: e.metaKey });
  };
  document.addEventListener("keydown", kbd("down"), { capture: true });
  document.addEventListener("keyup", e => { if (e.code) post("kbd", { kind: "up", code: e.code }); }, { capture: true });
  window.addEventListener("blur", () => post("kbd", { kind: "reset" }));

  post("ready");
}
