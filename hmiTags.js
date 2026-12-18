// HMI tag store (main page): named values shared by the Blockly program and the HMI screen.
//
// - The store owns the whole HMI document of the project: tags, screen settings, pages (widgets) and images.
//   The HMI page (hmi/hmi.html, in an iframe) only holds a copy; hmiHost.js passes messages between them.
// - The program reads / writes a tag at once (a Map lookup, no await). Operator changes come from the HMI.
// - "changed", "pressed" and "released" are set by the OPERATOR only (the program does not see its own writes as
//   changes). pressed / released = the tag went on / off: a Push button pressed / let go, an On / Off button
//   switched on / off.
// - Tag names: letters, digits, _ and . (groups: Train.speed), first a letter, 40 characters at most,
//   unique without regard to case (as in Logix). "System." is reserved for the read-only system tags.
// - Values reach the screen batched: once per animation frame, the latest value of each changed tag.
// See HMI_PLAN.md (sections 4, 7, 8, 10).

const FORMAT = 1;
const NAME_RE = /^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z0-9_]+)*$/;
const NAME_MAX = 40;
const TYPES = ["number", "boolean", "text"];
const SYSTEM_TAGS = [
  { name: "System.running", type: "boolean", description: "true while the main program or one of its tasks runs" },
  { name: "System.state", type: "text", description: "stopped, running or stopped by an error" }
];

export function defaultValue(type) {
  return type === "boolean" ? false : type === "text" ? "" : 0;
}

// Converts a value to a tag type: { ok, value }
export function convert(type, v) {
  if (type === "number") {
    if (typeof v === "number") return Number.isFinite(v) ? { ok: true, value: v } : { ok: false };
    if (typeof v === "boolean") return { ok: true, value: v ? 1 : 0 };
    if (typeof v === "string" && v.trim() !== "") {
      const n = Number(v.trim());
      if (Number.isFinite(n)) return { ok: true, value: n };
    }
    return { ok: false };
  }
  if (type === "boolean") {
    if (typeof v === "boolean") return { ok: true, value: v };
    if (typeof v === "number") return { ok: true, value: v !== 0 };
    if (typeof v === "string") {
      const s = v.trim().toLowerCase();
      return { ok: true, value: !(s === "" || s === "0" || s === "false" || s === "off") };
    }
    return { ok: true, value: Boolean(v) };
  }
  // text
  if (Array.isArray(v)) return { ok: true, value: v.map(x => String(x)).join(",") };
  if (v === undefined || v === null) return { ok: true, value: "" };
  return { ok: true, value: String(v) };
}

// Error text for a tag / object name, or null when it is valid (the format only; not uniqueness)
export function checkName(name, what = "Tag") {
  if (typeof name !== "string" || name === "") return `${what} name is empty`;
  if (name.length > NAME_MAX) return `${what} name is longer than ${NAME_MAX} characters`;
  if (!NAME_RE.test(name)) return `${what} name: letters, digits, _ and . only, starting with a letter (no spaces)`;
  return null;
}

// "on" for pressed / released / is held: true, a number other than 0, a text other than "", "0", "false", "off"
function isOn(v) {
  return convert("boolean", v).value === true;
}

function programActive() {
  if (window.stopRequested) return false;
  if (window.isProgramRunning) return true;
  return Object.values(window.NamedTaskState || {}).some(s => s?.running);
}

export class HmiTagStore {
  constructor() {
    this.tags = new Map();        // lower-case name -> { name, type, value, initial, retain, description, changed, pressed, released, held }
    this.screen = null;           // { w, h, views: { full, docked }, grid, dimWhenStopped }
    this.pages = [];              // [{ id, kind, background, objects: [...] }]
    this.assets = {};             // id -> data URL
    this.readOnly = false;        // a file of a newer format
    this._dirty = new Set();      // tag names (lower case) to send to the screen
    this._flushPending = false;
    this._valueListeners = new Set();
    this._waiters = new Set();    // { key, wake, timer }
    this._warned = new Set();
    this._outcome = "stopped";    // last end of the program: stopped / error
    this._system = { "system.running": false, "system.state": "stopped" };
  }

  // ---------------- tag list ----------------

  find(name) {
    if (typeof name !== "string") return null;
    return this.tags.get(name.toLowerCase()) || null;
  }

  has(name) {
    return this.find(name) !== null || this.isSystem(name);
  }

  isSystem(name) {
    return typeof name === "string" && SYSTEM_TAGS.some(t => t.name.toLowerCase() === name.toLowerCase());
  }

  // Plain copies for the HMI and the dropdowns, sorted by name
  list() {
    return [...this.tags.values()]
      .map(t => ({ name: t.name, type: t.type, value: t.value, initial: t.initial, retain: t.retain, description: t.description }))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
  }

  systemList() {
    return SYSTEM_TAGS.map(t => ({ ...t, value: this.get(t.name), system: true }));
  }

  names() {
    return this.list().map(t => t.name);
  }

  // Error text, or null. spec: { name, type, initial?, retain?, description?, value? }
  define(spec) {
    const name = String(spec?.name ?? "").trim();
    const err = checkName(name);
    if (err) return err;
    if (name.toLowerCase().startsWith("system.")) return "\"System.\" is reserved for the system tags";
    if (this.find(name)) return `A tag named ${this.find(name).name} already exists`;
    const type = TYPES.includes(spec.type) ? spec.type : "number";
    const initial = convert(type, spec.initial ?? defaultValue(type));
    const init = initial.ok ? initial.value : defaultValue(type);
    const val = spec.value !== undefined ? convert(type, spec.value) : { ok: false };
    this.tags.set(name.toLowerCase(), {
      name, type,
      value: val.ok ? val.value : init,
      initial: init,
      retain: spec.retain !== false,
      description: String(spec.description ?? ""),
      changed: false, pressed: false, released: false, held: false
    });
    this._markDirty(name);
    return null;
  }

  // Renames the tag and every widget binding to it (the blocks are renamed by hmiHost.js). Error text or null.
  rename(oldName, newName) {
    const t = this.find(oldName);
    if (!t) return `No tag named ${oldName}`;
    newName = String(newName ?? "").trim();
    const err = checkName(newName);
    if (err) return err;
    if (newName.toLowerCase().startsWith("system.")) return "\"System.\" is reserved for the system tags";
    const other = this.find(newName);
    if (other && other !== t) return `A tag named ${other.name} already exists`;
    const old = t.name;
    this.tags.delete(old.toLowerCase());
    t.name = newName;
    this.tags.set(newName.toLowerCase(), t);
    this.renameBindings(old, newName);
    this._markDirty(newName);
    return null;
  }

  renameBindings(oldName, newName) {
    const lo = oldName.toLowerCase();
    for (const p of this.pages) {
      for (const o of p.objects || []) {
        for (const k in o.bind || {}) {
          if (typeof o.bind[k] === "string" && o.bind[k].toLowerCase() === lo) o.bind[k] = newName;
        }
      }
    }
  }

  remove(name) {
    const t = this.find(name);
    if (!t) return `No tag named ${name}`;
    this.tags.delete(t.name.toLowerCase());
    return null;
  }

  // patch: { type, initial, retain, description, value }. Error text or null.
  edit(name, patch = {}) {
    const t = this.find(name);
    if (!t) return `No tag named ${name}`;
    if (patch.type !== undefined && patch.type !== t.type) {
      if (!TYPES.includes(patch.type)) return "Unknown type";
      t.type = patch.type;
      const v = convert(t.type, t.value), i = convert(t.type, t.initial);
      t.value = v.ok ? v.value : defaultValue(t.type);
      t.initial = i.ok ? i.value : defaultValue(t.type);
    }
    if (patch.initial !== undefined) {
      const i = convert(t.type, patch.initial);
      if (!i.ok) return `Initial value: not a ${t.type}`;
      t.initial = i.value;
    }
    if (patch.retain !== undefined) t.retain = Boolean(patch.retain);
    if (patch.description !== undefined) t.description = String(patch.description);
    if (patch.value !== undefined) {
      const v = convert(t.type, patch.value);
      if (!v.ok) return `Value: not a ${t.type}`;
      t.value = v.value;
    }
    this._markDirty(t.name);
    return null;
  }

  // Widgets bound to the tag: [{ page, id }]
  objectRefs(name) {
    const lo = String(name).toLowerCase();
    const refs = [];
    for (const p of this.pages) {
      for (const o of p.objects || []) {
        if (Object.values(o.bind || {}).some(v => typeof v === "string" && v.toLowerCase() === lo)) refs.push({ page: p.id, id: o.id });
      }
    }
    return refs;
  }

  // Bound to a Push (momentary) button: never retained
  isMomentary(name) {
    const lo = String(name).toLowerCase();
    return this.pages.some(p => (p.objects || []).some(o =>
      o.type === "button" && (o.props?.mode ?? "push") === "push" && String(o.bind?.value ?? "").toLowerCase() === lo));
  }

  // ---------------- values: program side ----------------

  get(name) {
    const sys = typeof name === "string" ? name.toLowerCase() : "";
    if (sys === "system.running") return programActive();
    if (sys === "system.state") return programActive() ? "running" : this._outcome === "error" ? "stopped by an error" : "stopped";
    const t = this.find(name);
    if (!t) { this._warn(name, `HMI tag ${name} is not defined (reads as 0)`); return 0; }
    return t.value;
  }

  set(name, v) {
    const t = this._writable(name);
    if (!t) return;
    const c = convert(t.type, v);
    if (!c.ok) { this._warn(t.name + "#type", `HMI tag ${t.name}: ${JSON.stringify(v)} is not a ${t.type} (value unchanged)`); return; }
    if (Object.is(c.value, t.value)) return;
    t.value = c.value;
    this._markDirty(t.name);
  }

  change(name, d) {
    const t = this._writable(name);
    if (!t) return;
    if (t.type !== "number") { this._warn(t.name + "#chg", `HMI tag ${t.name}: "change by" needs a number tag`); return; }
    const n = Number(d);
    if (!Number.isFinite(n)) return;
    this.set(t.name, t.value + n);
  }

  takeChanged(name) {
    const t = this.find(name);
    if (!t) { this._warn(name, `HMI tag ${name} is not defined`); return false; }
    const c = t.changed;
    t.changed = false;
    return c;
  }

  takePressed(name) {
    const t = this.find(name);
    if (!t) { this._warn(name, `HMI tag ${name} is not defined`); return false; }
    const p = t.pressed;
    t.pressed = false;
    return p;
  }

  takeReleased(name) {
    const t = this.find(name);
    if (!t) { this._warn(name, `HMI tag ${name} is not defined`); return false; }
    const r = t.released;
    t.released = false;
    return r;
  }

  // Push button: held now. On / Off button: on now (the program's own writes count: it may switch it off)
  isHeld(name) {
    const t = this.find(name);
    if (!t) { this._warn(name, `HMI tag ${name} is not defined`); return false; }
    return t.held === true || (!this.isMomentary(t.name) && isOn(t.value));
  }

  // Waits for an operator change of the tag (at once if it already changed); its value, or "" after the
  // timeout (ms, 0 = forever). STOP: stopCheck() throws (the Run's or the task's shouldStop).
  async waitChange(name, timeoutMs, stopCheck) {
    const ms = Math.max(0, Number(timeoutMs) || 0);
    const end = ms > 0 ? performance.now() + ms : Infinity;
    const key = String(name).toLowerCase();
    while (true) {
      const t = this.find(name);
      if (t?.changed) { t.changed = false; return t.value; }
      if (!t) this._warn(name, `HMI tag ${name} is not defined`);
      (stopCheck || window.shouldStop)?.();
      const left = end - performance.now();
      if (left <= 0) return "";
      await new Promise(resolve => {
        const w = { key, wake: null, timer: null };
        w.wake = () => { clearTimeout(w.timer); this._waiters.delete(w); resolve(); };
        w.timer = setTimeout(w.wake, Math.min(left, 100));   // also sees STOP every 100 ms
        this._waiters.add(w);
      });
    }
  }

  // ---------------- values: operator side (from the HMI) ----------------

  operatorSet(name, v) {
    const t = this.find(name);
    if (!t) return false;
    const c = convert(t.type, v);
    if (!c.ok || Object.is(c.value, t.value)) return false;
    const was = isOn(t.value);
    t.value = c.value;
    if (!was && isOn(t.value)) t.pressed = true;
    if (was && !isOn(t.value)) t.released = true;
    this._operatorChanged(t);
    return true;
  }

  press(name) {
    const t = this.find(name);
    if (!t || t.held) return;
    t.held = true;
    t.pressed = true;
    const v = convert(t.type, true);
    if (v.ok) t.value = v.value;
    this._operatorChanged(t);
  }

  release(name) {
    const t = this.find(name);
    if (!t || !t.held) return;
    t.held = false;
    t.released = true;
    const v = convert(t.type, false);
    if (v.ok) t.value = v.value;
    this._operatorChanged(t);
  }

  releaseAll() {
    for (const t of this.tags.values()) if (t.held) this.release(t.name);
  }

  _operatorChanged(t) {
    t.changed = true;
    this._markDirty(t.name);
    const key = t.name.toLowerCase();
    for (const w of [...this._waiters]) if (w.key === key) w.wake();
  }

  // ---------------- Run / STOP ----------------

  // Run: operator events from before Run are dropped (values are kept)
  programStarting() {
    for (const t of this.tags.values()) { t.changed = false; t.pressed = false; t.released = false; }
    this._warned.clear();
    this._outcome = "stopped";
  }

  // outcome: "stopped" (normal end or STOP) or "error"
  programEnded(outcome = "stopped") {
    this._outcome = outcome === "error" ? "error" : "stopped";
  }

  // The system tags that changed since the last call (hmiHost polls this while the screen is visible)
  systemChanges() {
    const out = {};
    for (const t of SYSTEM_TAGS) {
      const k = t.name.toLowerCase(), v = this.get(t.name);
      if (this._system[k] !== v) { this._system[k] = v; out[t.name] = v; }
    }
    return out;
  }

  // ---------------- screen updates (batched) ----------------

  // fn({ name: value, ... }) once per animation frame with the latest value of each changed tag
  onValues(fn) {
    this._valueListeners.add(fn);
    return () => this._valueListeners.delete(fn);
  }

  snapshot() {
    const out = {};
    for (const t of this.tags.values()) out[t.name] = t.value;
    for (const t of SYSTEM_TAGS) out[t.name] = this.get(t.name);
    return out;
  }

  _markDirty(name) {
    this._dirty.add(name.toLowerCase());
    if (this._flushPending || !this._valueListeners.size) return;
    this._flushPending = true;
    const raf = typeof requestAnimationFrame === "function" ? requestAnimationFrame : (f => setTimeout(f, 16));
    raf(() => this._flush());
  }

  _flush() {
    this._flushPending = false;
    if (!this._dirty.size) return;
    const out = {};
    for (const k of this._dirty) {
      const t = this.tags.get(k);
      if (t) out[t.name] = t.value;
    }
    this._dirty.clear();
    for (const fn of this._valueListeners) {
      try { fn(out); } catch (e) { console.warn("HMI value listener:", e); }
    }
  }

  _writable(name) {
    if (this.isSystem(name)) { this._warn(name + "#ro", `HMI tag ${name} is read-only`); return null; }
    const t = this.find(name);
    if (!t) { this._warn(name, `HMI tag ${name} is not defined (write ignored)`); return null; }
    return t;
  }

  // Logged once per Run
  _warn(key, msg) {
    const k = String(key).toLowerCase();
    if (this._warned.has(k)) return;
    this._warned.add(k);
    console.warn(msg);
    window.logStatus?.(msg);
  }

  // ---------------- document: design, save, load ----------------

  defaultScreen(w = 1280, h = 800) {
    return { w, h, views: { full: "fit", docked: "fitWidth" }, grid: 10, dimWhenStopped: false };
  }

  isEmpty() {
    return !this.tags.size && !this.pages.some(p => (p.objects || []).length || p.background?.asset);
  }

  // From the designer: { screen, pages }
  setDesign(design) {
    if (design.screen) this.screen = design.screen;
    if (Array.isArray(design.pages)) this.pages = design.pages;
  }

  setAsset(id, data) {
    if (typeof id === "string" && typeof data === "string") this.assets[id] = data;
  }

  design() {
    return { screen: this.screen, pages: this.pages, assets: this.assets, readOnly: this.readOnly };
  }

  // The "legoHmi" key of the project file, or null when the project has no HMI
  exportHmi() {
    if (this.isEmpty()) return null;
    const used = new Set();
    const scan = o => { if (o && typeof o === "object") for (const k in o) { if (k === "asset" && typeof o[k] === "string") used.add(o[k]); else scan(o[k]); } };
    scan(this.pages);
    const assets = {};
    for (const id of used) if (this.assets[id]) assets[id] = this.assets[id];
    return {
      version: FORMAT,
      screen: this.screen || this.defaultScreen(),
      tags: this.list().map(t => ({
        name: t.name, type: t.type,
        value: this.isMomentary(t.name) ? defaultValue(t.type) : t.value,
        initial: t.initial, retain: this.isMomentary(t.name) ? false : t.retain, description: t.description
      })),
      pages: this.pages,
      assets
    };
  }

  clear() {
    this.tags.clear();
    this.screen = null;
    this.pages = [];
    this.assets = {};
    this.readOnly = false;
    this._dirty.clear();
    for (const w of [...this._waiters]) w.wake();
  }

  importHmi(json) {
    this.clear();
    if (!json || typeof json !== "object") return;
    this.readOnly = Number(json.version) > FORMAT;
    this.screen = json.screen && json.screen.w > 0 && json.screen.h > 0 ? { ...this.defaultScreen(), ...json.screen } : null;
    this.pages = Array.isArray(json.pages) ? json.pages : [];
    this.assets = json.assets && typeof json.assets === "object" ? { ...json.assets } : {};
    for (const t of Array.isArray(json.tags) ? json.tags : []) {
      const keep = t.retain !== false && !this.isMomentary(t.name);
      const err = this.define({ name: t.name, type: t.type, initial: t.initial, retain: t.retain, description: t.description, value: keep ? t.value : undefined });
      if (err) console.warn(`HMI: tag ${t.name} skipped: ${err}`);
    }
  }
}

window.hmiTags = window.hmiTags || new HmiTagStore();
window.hmiTagsConvert = convert;
export default window.hmiTags;
