// HMI designer (Design mode): widget list, selection, move / resize, property panel, undo / redo,
// screen size and scaling, background picture, Tags tab. See HMI_PLAN.md sections 5, 6, 9.
import {
  S, on, post, tagOp, requestRefs, screen, page, allObjects, objById, isRun, tagKnown, tagInfo,
  render, renderObject, removeObjectElement, objectElement, layoutView, setMode, designChanged, flushDesign, currentView
} from "./hmiRuntime.js";
import { allWidgets, getWidget, propsOf, tagTypesOf } from "./widgets/registry.js";
import { INDICATOR_OFF, INDICATOR_OTHER, INDICATOR_STATE_COLORS } from "./widgets/outputs.js";
import { colorButton, closeColorPopup } from "./colorPicker.js";

const NAME_RE = /^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z0-9_]+)*$/;
const SCALE_KEYS = ["fontSize", "borderWidth", "radius"];
const VIEWS = [["fit", "Fit"], ["fitWidth", "Fit width"], ["100", "100 %"]];
const PRESETS = [[800, 480], [1024, 600], [1280, 800], [1920, 1080]];

let sel = null;          // selected object id
let snapOn = true;
const $ = id => document.getElementById(id);

function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const k in attrs) {
    const v = attrs[k];
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") e.className = v;
    else if (k === "style") Object.assign(e.style, v);
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "text") e.textContent = v;
    else if (v === true) e.setAttribute(k, "");
    else e.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c)));
  return e;
}

function readOnly() { return Boolean(S.design?.readOnly); }
function selObj() { return objById(sel); }
function grid() { return snapOn ? Math.max(0, Number(screen().grid) || 0) : 0; }
function snapV(v, alt) { const g = alt ? 0 : grid(); return g ? Math.round(v / g) * g : Math.round(v); }

// ---------------- dialogs ----------------

function ask({ title, message, content, buttons = [["ok", "OK", true], ["cancel", "Cancel"]] }) {
  return new Promise(resolve => {
    const d = h("dialog", { class: "hmi-dialog" });
    const form = h("form", { method: "dialog" },
      title ? h("h3", { text: title }) : null,
      message ? h("p", { class: "msg", text: message }) : null,
      content || null,
      h("div", { class: "dialog-buttons" }, buttons.map(([v, label, primary]) => h("button", { value: v, class: primary ? "primary" : "" , text: label })))
    );
    d.append(form);
    document.body.append(d);
    d.addEventListener("close", () => { const v = d.returnValue || "cancel"; d.remove(); resolve(v); });
    d.addEventListener("cancel", () => { d.returnValue = "cancel"; });
    d.showModal();
    const first = d.querySelector("input, select");
    if (first) { first.focus(); first.select?.(); }
  });
}

async function promptText(title, value = "", message) {
  const input = h("input", { type: "text", value, spellcheck: "false" });
  input.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); input.closest("dialog").close("ok"); } });
  const r = await ask({ title, message, content: input });
  return r === "ok" ? input.value.trim() : null;
}

function alertMsg(message, title = "HMI") {
  return ask({ title, message, buttons: [["ok", "OK", true]] });
}

// ---------------- undo / redo ----------------

const H = { stack: [], index: -1 };
function snap() { return JSON.stringify({ screen: S.design.screen, pages: S.design.pages }); }
function resetHistory() { H.stack = [snap()]; H.index = 0; updateToolbar(); }
function commit() {
  const s = snap();
  if (s === H.stack[H.index]) return;
  H.stack.length = H.index + 1;
  H.stack.push(s);
  if (H.stack.length > 51) H.stack.shift();
  H.index = H.stack.length - 1;
  designChanged();
  updateToolbar();
}
let nudgeTimer = null;
function commitSoon() { clearTimeout(nudgeTimer); nudgeTimer = setTimeout(commit, 500); }
function restore(s) {
  const d = JSON.parse(s);
  S.design.screen = d.screen;
  S.design.pages = d.pages;
  if (!selObj()) sel = null;
  render();
  designChanged();
  refreshProps();
  updateToolbar();
}
function undo() { clearTimeout(nudgeTimer); commit(); if (H.index > 0) { H.index--; restore(H.stack[H.index]); } }
function redo() { if (H.index < H.stack.length - 1) { H.index++; restore(H.stack[H.index]); } }

function renameInSnapshots(old, now) {
  const lo = old.toLowerCase();
  H.stack = H.stack.map(s => {
    const d = JSON.parse(s);
    for (const p of d.pages || []) for (const o of p.objects || []) for (const k in o.bind || {}) {
      if (String(o.bind[k]).toLowerCase() === lo) o.bind[k] = now;
    }
    return JSON.stringify(d);
  });
}

// ---------------- names ----------------

function nameTaken(name, except) {
  const lo = name.toLowerCase();
  return allObjects().some(o => o !== except && o.id.toLowerCase() === lo);
}
function tagTaken(name) {
  const lo = name.toLowerCase();
  return S.tags.some(t => t.name.toLowerCase() === lo) || S.undefinedNames.some(n => n.toLowerCase() === lo) ||
         lo.startsWith("system.");
}
function nextName(base) {
  for (let n = 1; ; n++) {
    const c = base + n;
    if (!nameTaken(c) && !tagTaken(c)) return c;
  }
}
function nameError(name, obj) {
  if (!name) return "The name is empty";
  if (name.length > 40) return "40 characters at most";
  if (!NAME_RE.test(name)) return "Letters, digits, _ and . only, starting with a letter (no spaces)";
  if (nameTaken(name, obj)) return "Another object already has this name";
  return null;
}

// ---------------- objects ----------------

function maxZ() { return Math.max(0, ...page().objects.map(o => o.z || 0)); }

async function addWidget(type, cx, cy) {
  if (readOnly()) return;
  const def = getWidget(type);
  if (!def) return;
  const id = nextName(def.base || def.label.replace(/\W/g, ""));
  const obj = {
    id, type,
    x: snapV(Math.max(0, cx - def.size.w / 2)), y: snapV(Math.max(0, cy - def.size.h / 2)),
    w: def.size.w, h: def.size.h, z: maxZ() + 1,
    bind: {}, props: {}, actions: {}
  };
  if (def.tagType) {
    const err = await tagOp("new", { spec: { name: id, type: def.tagType, retain: true } });
    if (!err) { obj.bind.value = id; obj.autoTag = true; }
    else post("log", { text: `HMI: tag ${id} not created: ${err}` });
  }
  page().objects.push(obj);
  renderObject(obj);
  select(obj.id);
  commit();
  flushDesign();
}

async function duplicate() {
  const o = selObj();
  if (!o || readOnly()) return;
  const def = getWidget(o.type);
  const copy = JSON.parse(JSON.stringify(o));
  copy.id = nextName(def?.base || o.type);
  const g = grid() || 10;
  copy.x = o.x + g; copy.y = o.y + g; copy.z = maxZ() + 1;
  if (o.autoTag && def?.tagType) {
    const src = tagInfo(o.bind?.value);
    const err = await tagOp("new", { spec: { name: copy.id, type: src?.type || def.tagType, retain: src ? src.retain : true,
                                            initial: src?.initial, description: src?.description } });
    if (!err) { copy.bind = { ...copy.bind, value: copy.id }; copy.autoTag = true; }
    else copy.autoTag = false;
  }
  page().objects.push(copy);
  renderObject(copy);
  select(copy.id);
  commit();
  flushDesign();
}

function deleteSelected() {
  const o = selObj();
  if (!o || readOnly()) return;
  const pg = page();
  pg.objects = pg.objects.filter(x => x !== o);
  removeObjectElement(o);
  sel = null;
  refreshProps();
  commit();
}

function toFront(o, front) {
  if (front) o.z = maxZ() + 1;
  else { const min = Math.min(0, ...page().objects.map(x => x.z || 0)); o.z = min - 1; }
  render();
  select(o.id);
  commit();
}

async function renameObject(o, name, input) {
  const err = nameError(name, o);
  if (err) {
    input.classList.add("bad");
    input.title = err;
    return;
  }
  input.classList.remove("bad");
  input.title = "";
  if (name === o.id) return;
  const old = o.id;
  o.id = name;
  // objects that point at it ("Line up with" of a Scale: the object's name is its id) follow
  for (const x of allObjects()) {
    const xd = getWidget(x.type);
    for (const d of xd?.props || []) if (d.type === "objref" && String(x.props?.[d.key] || "").toLowerCase() === old.toLowerCase()) x.props = { ...x.props, [d.key]: name };
  }
  sel = name;
  const b = objectElement(old);
  if (b) b.dataset.id = name;
  render();
  select(name);
  // its automatic tag follows (renamed everywhere: blocks and screen)
  const tag = o.bind?.value;
  if (o.autoTag && tag && tag.toLowerCase() === old.toLowerCase() && name.toLowerCase() !== tag.toLowerCase()) {
    flushDesign();
    const terr = await tagOp("rename", { old: tag, now: name });
    if (terr) { const cur = objById(name); if (cur) cur.autoTag = false; }
  }
  commit();
}

// ---------------- selection + handles ----------------

function select(id) {
  sel = id;
  for (const e of document.querySelectorAll("#screen .obj.sel")) e.classList.remove("sel");
  for (const e of document.querySelectorAll("#screen .handle")) e.remove();
  const box = id ? objectElement(id) : null;
  if (box && !isRun()) {
    box.classList.add("sel");
    for (const d of ["nw", "n", "ne", "e", "se", "s", "sw", "w"]) box.append(h("div", { class: "handle h-" + d, "data-dir": d }));   // h-w, not w: .w is the widget class
  }
  refreshProps();
}

function toDesign(clientX, clientY) {
  const r = $("screen").getBoundingClientRect();
  return { x: (clientX - r.left) / S.scale, y: (clientY - r.top) / S.scale };
}

function startStagePointer() {
  const stage = $("stage");
  stage.addEventListener("pointerdown", e => {
    if (isRun() || readOnly() || e.button !== 0) return;
    const handle = e.target.closest(".handle");
    const box = e.target.closest(".obj");
    if (!box) { if (sel) select(null); return; }
    const o = objById(box.dataset.id);
    if (!o) return;
    if (sel !== o.id) select(o.id);
    e.preventDefault();
    stage.setPointerCapture(e.pointerId);
    const p0 = toDesign(e.clientX, e.clientY);
    const start = { x: o.x, y: o.y, w: o.w, h: o.h };
    const dir = handle?.dataset.dir || null;
    let moved = false;
    const b = objectElement(o.id);
    const move = ev => {
      const p = toDesign(ev.clientX, ev.clientY);
      const dx = p.x - p0.x, dy = p.y - p0.y;
      if (!moved && Math.abs(dx) * S.scale < 3 && Math.abs(dy) * S.scale < 3) return;
      moved = true;
      if (!dir) {
        o.x = snapV(start.x + dx, ev.altKey);
        o.y = snapV(start.y + dy, ev.altKey);
      } else {
        let { x, y, w, h: hh } = start;
        let r = x + w, bt = y + hh;
        if (dir.includes("e")) r = snapV(start.x + start.w + dx, ev.altKey);
        if (dir.includes("s")) bt = snapV(start.y + start.h + dy, ev.altKey);
        if (dir.includes("w")) x = snapV(start.x + dx, ev.altKey);
        if (dir.includes("n")) y = snapV(start.y + dy, ev.altKey);
        if (r - x < 8) { if (dir.includes("w")) x = r - 8; else r = x + 8; }
        if (bt - y < 8) { if (dir.includes("n")) y = bt - 8; else bt = y + 8; }
        o.x = x; o.y = y; o.w = r - x; o.h = bt - y;
      }
      Object.assign(b.style, { left: o.x + "px", top: o.y + "px", width: o.w + "px", height: o.h + "px" });
      showGeometry(o);
    };
    const up = () => {
      stage.removeEventListener("pointermove", move);
      stage.removeEventListener("pointerup", up);
      stage.removeEventListener("pointercancel", up);
      if (moved) {
        if (dir) { renderObject(o); select(o.id); }
        else refreshProps();
        commit();
      }
    };
    stage.addEventListener("pointermove", move);
    stage.addEventListener("pointerup", up);
    stage.addEventListener("pointercancel", up);
  });

  // Ctrl + wheel = zoom (Design)
  stage.addEventListener("wheel", e => {
    if (isRun() || !e.ctrlKey) return;
    e.preventDefault();
    setZoom(S.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1));
  }, { passive: false });
}

function showGeometry(o) {
  for (const k of ["x", "y", "w", "h"]) {
    const i = document.querySelector(`#props input[data-geo="${k}"]`);
    if (i && document.activeElement !== i) i.value = String(o[k]);
  }
}

// ---------------- palette ----------------

function buildPalette() {
  const pal = $("palette");
  pal.textContent = "";
  pal.append(h("div", { class: "pal-title", text: "Widgets" }));
  for (const def of allWidgets()) {
    const item = h("div", { class: "pal-item", text: def.label, title: "Drag onto the screen, or click to add it in the middle" });
    item.addEventListener("pointerdown", e => {
      if (readOnly() || e.button !== 0) return;
      e.preventDefault();
      item.setPointerCapture(e.pointerId);
      const ghost = h("div", { class: "pal-ghost", text: def.label });
      document.body.append(ghost);
      let moved = false;
      const sx = e.clientX, sy = e.clientY;
      const mv = ev => {
        if (Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) > 4) moved = true;
        Object.assign(ghost.style, { left: ev.clientX + 8 + "px", top: ev.clientY + 8 + "px", display: moved ? "block" : "none" });
      };
      const up = ev => {
        item.removeEventListener("pointermove", mv);
        item.removeEventListener("pointerup", up);
        item.removeEventListener("pointercancel", up);
        ghost.remove();
        const sr = $("stage").getBoundingClientRect();
        const inStage = ev.clientX >= sr.left && ev.clientX <= sr.right && ev.clientY >= sr.top && ev.clientY <= sr.bottom;
        if (moved && inStage && ev.type === "pointerup") {
          const p = toDesign(ev.clientX, ev.clientY);
          addWidget(def.type, p.x, p.y);
        } else if (!moved) {
          // click: middle of the visible part of the screen
          const p = toDesign(sr.left + sr.width / 2, sr.top + sr.height / 2);
          const sc = screen();
          addWidget(def.type, Math.min(Math.max(p.x, 0), sc.w), Math.min(Math.max(p.y, 0), sc.h));
        }
      };
      item.addEventListener("pointermove", mv);
      item.addEventListener("pointerup", up);
      item.addEventListener("pointercancel", up);
    });
    pal.append(item);
  }
  const tips = [
    "Click an object to edit it.",
    "Drag to move it, drag a handle to resize it.",
    "Arrows: move it one grid step.",
    "Hold Alt (mouse or arrows): no snap, 1 px.",
    "Del: delete. Ctrl+D: duplicate.",
    "Ctrl+Z / Ctrl+Y: undo / redo.",
    "F9: switch Program / HMI."
  ];
  pal.append(h("ul", { class: "pal-help" }, tips.map(t => h("li", { text: t }))));
}

// ---------------- property panel ----------------

function field(label, input, hint) {
  return h("label", { class: "prop" }, h("span", { class: "prop-label", text: label }), input, hint ? h("span", { class: "prop-hint", text: hint }) : null);
}

function propInput(def, d, obj, value, onSet) {
  switch (d.type) {
    case "text": {
      const i = h("input", { type: "text", value: value ?? "" });
      i.addEventListener("change", () => onSet(i.value));
      return i;
    }
    case "number": {
      const i = h("input", { type: "number", value: value === "" || value === null || value === undefined ? "" : String(value), step: d.step ?? "any" });
      if (d.min !== undefined) i.min = String(d.min);
      if (d.max !== undefined) i.max = String(d.max);
      i.addEventListener("change", () => {
        if (i.value.trim() === "" && d.allowEmpty) return onSet("");
        let n = Number(i.value);
        if (!Number.isFinite(n)) { i.value = String(value ?? ""); return; }
        if (d.min !== undefined) n = Math.max(d.min, n);
        if (d.max !== undefined) n = Math.min(d.max, n);
        i.value = String(n);
        onSet(n);
      });
      return i;
    }
    case "color": {
      const none = value === null || value === "" || value === "none";
      let chk = null;
      const c = colorButton(none ? "#ffffff" : value, v => { if (chk) chk.checked = false; onSet(v); });
      if (d.allowNone) {
        chk = h("input", { type: "checkbox", checked: none });
        chk.addEventListener("change", () => onSet(chk.checked ? null : c.dataset.value));
        return h("span", { class: "color-row" }, c, h("label", { class: "none" }, chk, "none"));
      }
      return c;
    }
    case "enum": {
      const s = h("select", {}, d.options.map(([v, l]) => h("option", { value: v, text: l, selected: v === value })));
      s.addEventListener("change", () => onSet(s.value));
      return s;
    }
    case "bool": {
      const c = h("input", { type: "checkbox", checked: Boolean(value) });
      c.addEventListener("change", () => onSet(c.checked));
      return c;
    }
    case "asset": {
      const has = value && S.design.assets[value];
      return h("span", { class: "asset-row" },
        h("button", { type: "button", text: has ? "Change picture..." : "Choose picture...", onclick: async () => {
          const a = await pickImage();
          if (a) onSet(a.id);
        } }),
        has ? h("button", { type: "button", text: "Remove", onclick: () => onSet(null) }) : null);
    }
    case "objref": {   // another object of this page, of the types d.types (stored: its id)
      const list = page().objects.filter(x => x !== obj && d.types.includes(x.type));
      const s = h("select", {}, [h("option", { value: "", text: "(none)" }),
        ...list.map(x => h("option", { value: x.id, text: `${x.id} (${getWidget(x.type)?.label || x.type})`, selected: x.id === value }))]);
      if (value && !list.some(x => x.id === value)) s.append(h("option", { value, text: "(deleted object)", selected: true }));
      s.addEventListener("change", () => onSet(s.value));
      return s;
    }
    case "states": return statesEditor(Array.isArray(value) ? value : [], onSet);
  }
  return h("span", { text: "?" });
}

// Indicator states table: one row per value (unique numbers) + the fixed "Other values" row.
function statesEditor(states, onSet) {
  const rows = states.filter(s => !s.other).map(s => ({ ...s }));
  const other = { color: INDICATOR_OTHER, text: "", ...(states.find(s => s.other) || {}), other: true };
  const box = h("div", { class: "states" });
  // the table lives inside the property's <label>: keep clicks on its free space from
  // activating the first control of the label
  box.addEventListener("click", e => { if (e.target === box || e.target.classList.contains("state-head")) e.preventDefault(); });
  const send = () => onSet([...rows.map(x => ({ ...x })), { ...other }]);
  const hint = h("div", { class: "states-hint" });
  const draw = () => {
    box.textContent = "";
    box.append(h("div", { class: "state-row state-head" }, h("span", { text: "Value" }), h("span", { text: "Colour" }), h("span", { text: "Text" }), h("span")));
    rows.forEach((s, i) => {
      const v = h("input", { type: "number", value: String(s.value), step: "any", title: "Tag value (unique)" });
      const c = colorButton(s.color || INDICATOR_OFF, col => { rows[i].color = col; send(); }, { title: "Colour" });
      const t = h("input", { type: "text", value: s.text || "", placeholder: "text", title: "Text shown on the indicator" });
      v.addEventListener("change", () => {
        const n = v.value.trim() === "" ? NaN : Number(v.value);
        const dup = rows.some((r, j) => j !== i && Number(r.value) === n);
        if (!Number.isFinite(n) || dup) {
          hint.textContent = dup ? `Value ${n} is already used by another state.` : "The value must be a number.";
          hint.classList.add("bad");
          v.classList.add("bad");
          v.value = String(s.value);
          setTimeout(() => { v.classList.remove("bad"); hint.classList.remove("bad"); hint.textContent = NOTE; }, 2500);
          return;
        }
        rows[i].value = n; send();
      });
      t.addEventListener("change", () => { rows[i].text = t.value; send(); });
      box.append(h("div", { class: "state-row" }, v, c, t,
        h("button", { type: "button", text: "✕", title: "Remove this state", onclick: e => { e.preventDefault(); rows.splice(i, 1); send(); draw(); } })));
    });
    const oc = colorButton(other.color, col => { other.color = col; send(); }, { title: "Colour for any value no row has" });
    const ot = h("input", { type: "text", value: other.text || "", placeholder: "(the value)", title: "Text for any value no row has (empty: the value itself)" });
    ot.addEventListener("change", () => { other.text = ot.value; send(); });
    box.append(h("div", { class: "state-row state-other" }, h("span", { class: "other-label", text: "Other", title: "Any value no row has" }), oc, ot, h("span")));
    box.append(h("button", { type: "button", text: "+ state", onclick: e => {
      e.preventDefault();
      const next = rows.length ? Math.max(...rows.map(s => Math.floor(Number(s.value) || 0))) + 1 : 0;
      rows.push({ value: next, color: INDICATOR_STATE_COLORS[rows.length % INDICATOR_STATE_COLORS.length], text: "" });
      send();
      draw();
    } }));
    hint.textContent = NOTE;
    box.append(hint);
  };
  const NOTE = "A Boolean tag or value: false = 0, true = 1.";
  draw();
  return box;
}

function tagSelect(o, def) {
  const s = h("select", { "data-tagselect": "1" });
  fillTagSelect(s, o, def);
  s.addEventListener("change", async () => {
    const v = s.value;
    if (v === "__new") {
      const name = await newTagDialog(def.tagType, nextName(def.base || "Tag"));
      if (name) setBinding(o, name);
      else fillTagSelect(s, o, def);
      return;
    }
    setBinding(o, v || null);
  });
  return s;
}

function fillTagSelect(s, o, def) {
  const cur = o.bind?.value || "";
  s.textContent = "";
  s.append(h("option", { value: "", text: "(none)", selected: !cur }));
  for (const t of S.tags) s.append(h("option", { value: t.name, text: `${t.name}  (${t.type})`, selected: t.name.toLowerCase() === cur.toLowerCase() }));
  if (def.output || def.type === "indicator") {
    for (const t of S.system) s.append(h("option", { value: t.name, text: `${t.name}  (system)`, selected: t.name.toLowerCase() === cur.toLowerCase() }));
  }
  if (cur && !tagKnown(cur)) s.append(h("option", { value: cur, text: `⚠ ${cur} (not defined)`, selected: true }));
  s.append(h("option", { value: "__new", text: "New tag..." }));
}

function setBinding(o, name) {
  o.bind = { ...(o.bind || {}) };
  if (name) o.bind.value = name; else delete o.bind.value;
  o.autoTag = false;
  renderObject(o);
  select(o.id);
  commit();
  flushDesign();
}

// "More..." stays open once opened (the panel is rebuilt after every change),
// and the panel keeps its scroll position while the same object is shown.
let propsMoreOpen = false, propsShownId = null;

function refreshProps() {
  const panel = $("props");
  if (!panel) return;
  const o0 = isRun() ? null : selObj();
  const sameId = o0 ? o0.id : "";
  const keepScroll = sameId === propsShownId ? panel.scrollTop : 0;
  propsShownId = sameId;
  closeColorPopup();
  panel.textContent = "";
  if (isRun()) return;
  refreshPropsInto(panel);
  panel.scrollTop = keepScroll;
}

function refreshPropsInto(panel) {
  const o = selObj();
  if (!o) return screenProps(panel);
  const def = getWidget(o.type);
  panel.append(h("div", { class: "props-title", text: def ? def.label : o.type }));

  const nameIn = h("input", { type: "text", value: o.id, spellcheck: "false" });
  nameIn.addEventListener("change", () => renameObject(o, nameIn.value.trim(), nameIn));
  panel.append(field("Name", nameIn));

  if (def?.tagType) {
    const t = tagInfo(o.bind?.value);
    let hint = null;
    if (o.bind?.value && !t) hint = "This tag is not defined (Tags tab: create it, or pick another).";
    else if (t && !tagTypesOf(def).includes(t.type) && !t.system) hint = `The tag is ${t.type}; this widget is made for a ${tagTypesOf(def).join(" or ")} tag.`;
    else if (t && !t.system) hint = `Value now: ${fmtTagValue(t)}`;
    panel.append(field("Tag", tagSelect(o, def), hint));
  }

  const geo = h("div", { class: "geo" });
  for (const k of ["x", "y", "w", "h"]) {
    const i = h("input", { type: "number", value: String(o[k]), "data-geo": k, step: "1" });
    i.addEventListener("change", () => {
      let n = Math.round(Number(i.value));
      if (!Number.isFinite(n)) { i.value = String(o[k]); return; }
      if ((k === "w" || k === "h") && n < 8) n = 8;
      o[k] = n;
      renderObject(o); select(o.id); commit();
    });
    geo.append(h("label", {}, h("span", { text: { x: "X", y: "Y", w: "Width", h: "Height" }[k] }), i));
  }
  panel.append(geo);

  if (def) {
    const p = propsOf(def, o);
    const set = key => v => {
      o.props = { ...(o.props || {}), [key]: v };
      def.propChanged?.(o, key, v, { objById, snap: n => { const g = grid(); return g ? Math.round(n / g) * g : Math.round(n); } });
      renderObject(o);
      select(o.id);
      commit();
    };
    const shown = def.props.filter(d => !d.hiddenWhen?.(p, { objById }));
    const basic = shown.filter(d => d.basic), more = shown.filter(d => !d.basic);
    for (const d of basic) panel.append(field(d.label, propInput(def, d, o, p[d.key], set(d.key)), d.hint));
    if (more.length) {
      const det = h("details", { class: "more" }, h("summary", { text: "More..." }));
      det.open = propsMoreOpen;
      det.addEventListener("toggle", () => { propsMoreOpen = det.open; });
      for (const d of more) det.append(field(d.label, propInput(def, d, o, p[d.key], set(d.key)), d.hint));
      panel.append(det);
    }
  }

  panel.append(h("div", { class: "props-buttons" },
    h("button", { type: "button", text: "Duplicate", title: "Ctrl+D", onclick: duplicate }),
    h("button", { type: "button", text: "To front", onclick: () => toFront(o, true) }),
    h("button", { type: "button", text: "To back", onclick: () => toFront(o, false) }),
    h("button", { type: "button", class: "danger", text: "Delete", title: "Del", onclick: deleteSelected })));
}

function fmtTagValue(t) {
  const v = S.values.get(t.name.toLowerCase());
  return v === undefined ? "—" : typeof v === "string" ? JSON.stringify(v) : String(v);
}

function screenProps(panel) {
  const sc = screen(), pg = page();
  panel.append(h("div", { class: "props-title", text: "Screen" }));
  panel.append(field("Size", h("span", { class: "size-row" }, `${sc.w} × ${sc.h}`,
    h("button", { type: "button", text: "Change...", onclick: screenSizeDialog }))));
  const bg = pg.background || {};
  panel.append(field("Background colour", propInput(null, { type: "color" }, null, bg.color || "#f4f6f8", v => {
    pg.background = { ...bg, color: v }; render(); commit();
  })));
  const has = bg.asset && S.design.assets[bg.asset];
  panel.append(field("Background picture", h("span", { class: "asset-row" },
    h("button", { type: "button", text: has ? "Change..." : "Choose...", onclick: backgroundDialog }),
    has ? h("button", { type: "button", text: "Remove", onclick: () => { pg.background = { color: bg.color }; render(); commit(); refreshProps(); } }) : null)));
  if (has) {
    panel.append(field("Picture fit", propInput(null, { type: "enum", options: [["cover", "Cover (cut the edges)"], ["contain", "Contain (whole picture)"], ["fill", "Stretch"]] },
      null, bg.fit || "cover", v => { pg.background = { ...bg, fit: v }; render(); commit(); })));
  }
  for (const [pl, label] of [["full", "View in Full mode"], ["docked", "View when docked"]]) {
    panel.append(field(label, propInput(null, { type: "enum", options: VIEWS }, null, sc.views?.[pl] || "100", v => {
      sc.views = { ...(sc.views || {}), [pl]: v }; layoutView(); commit(); updateToolbar();
    })));
  }
  panel.append(field("Grid (px, 0 = off)", propInput(null, { type: "number", min: 0, max: 200, step: 1 }, null, sc.grid ?? 10, v => {
    sc.grid = v; commit(); updateGridBg();
  })));
  panel.append(field("Dim outputs when no program runs", propInput(null, { type: "bool" }, null, sc.dimWhenStopped, v => {
    sc.dimWhenStopped = v; render(); commit();
  }), "Displays, indicators and fill bars at half opacity while System.running is false."));
  panel.append(h("p", { class: "props-help", text: "Drag a widget from the list on the left onto the screen. " +
    "Each input / output widget gets its own tag, named like the widget: the program uses it with the HMI blocks." }));
}

// ---------------- screen size + scaling (HMI_PLAN.md 9.1) ----------------

function outsideObjects(w, hh) {
  return allObjects().filter(o => o.x + o.w > w || o.y + o.h > hh || o.x < 0 || o.y < 0);
}

function scaleObjects(sx, sy, rule) {
  const fx = rule === "proportional" ? Math.min(sx, sy) : sx;
  const fy = rule === "proportional" ? Math.min(sx, sy) : sy;
  const fs = Math.min(fx, fy);
  for (const o of allObjects()) {
    o.x = Math.round(o.x * fx); o.y = Math.round(o.y * fy);
    o.w = Math.max(8, Math.round(o.w * fx)); o.h = Math.max(8, Math.round(o.h * fy));
    const def = getWidget(o.type);
    if (def) {
      const p = propsOf(def, o);
      o.props = { ...(o.props || {}) };
      for (const k of SCALE_KEYS) {
        if (!def.props.some(d => d.key === k)) continue;
        const v = Number(p[k]);
        if (!Number.isFinite(v)) continue;
        let n = Math.round(v * fs);
        if (k === "fontSize") n = Math.max(6, n);
        if (k === "borderWidth" && v >= 1) n = Math.max(1, n);
        o.props[k] = Math.max(0, n);
      }
      if (rule === "fill" && o.type === "indicator" && (p.shape ?? "round") === "round") {
        const d = Math.min(o.w, o.h), cx = o.x + o.w / 2, cy = o.y + o.h / 2;
        o.w = o.h = d; o.x = Math.round(cx - d / 2); o.y = Math.round(cy - d / 2);
      }
    }
  }
}

async function applyScreenSize(w, hh, rule) {
  const sc = screen();
  const sx = w / sc.w, sy = hh / sc.h;
  if (rule === "proportional" || rule === "fill") scaleObjects(sx, sy, rule);
  sc.w = w; sc.h = hh;
  render();
  if (rule === "keep") {
    const out = outsideObjects(w, hh);
    if (out.length) {
      const r = await ask({ title: "Objects outside the screen",
        message: `${out.length} object(s) are outside the new screen (${out.map(o => o.id).slice(0, 8).join(", ")}${out.length > 8 ? "..." : ""}). ` +
                 "They are kept: in Design they stay visible in the hatched area, in Run they are cut off.",
        buttons: [["move", "Move them inside", true], ["keep", "Keep"]] });
      if (r === "move") {
        for (const o of out) {
          o.w = Math.min(o.w, w); o.h = Math.min(o.h, hh);
          o.x = Math.max(0, Math.min(o.x, w - o.w)); o.y = Math.max(0, Math.min(o.y, hh - o.h));
        }
        render();
      }
    }
  }
  if (sel) select(sel);
  commit();
  refreshProps();
  updateToolbar();
}

async function screenSizeDialog() {
  const sc = screen();
  const hasObjects = allObjects().length > 0;
  const wIn = h("input", { type: "number", min: "100", max: "8192", value: String(sc.w) });
  const hIn = h("input", { type: "number", min: "100", max: "8192", value: String(sc.h) });
  const preset = h("select", {}, h("option", { value: "", text: "Custom" }),
    PRESETS.map(([pw, ph]) => h("option", { value: `${pw}x${ph}`, text: `${pw} × ${ph}`, selected: pw === sc.w && ph === sc.h })));
  preset.addEventListener("change", () => { if (preset.value) { const [pw, ph] = preset.value.split("x"); wIn.value = pw; hIn.value = ph; autoRule(); } });
  const area = S.area;
  const aw = Math.floor(area.w / 10) * 10, ah = Math.floor(area.h / 10) * 10;
  const useArea = h("button", { type: "button", text: `Use the available area (${aw} × ${ah})`, onclick: () => { wIn.value = String(aw); hIn.value = String(ah); preset.value = ""; autoRule(); } });
  const rules = [["keep", "Keep objects as they are"], ["proportional", "Scale proportionally (same factor for everything)"], ["fill", "Scale to fill (separate X / Y factors)"]];
  let picked = false;
  const radios = rules.map(([v, l]) => {
    const r = h("input", { type: "radio", name: "rule", value: v, checked: v === "keep" });
    r.addEventListener("change", () => { picked = true; });
    return h("label", { class: "radio" }, r, l);
  });
  const autoRule = () => {
    if (picked) return;
    const nw = Number(wIn.value), nh = Number(hIn.value);
    const both = nw !== sc.w && nh !== sc.h;
    for (const lab of radios) { const r = lab.querySelector("input"); r.checked = r.value === (both ? "proportional" : "keep"); }
  };
  wIn.addEventListener("input", () => { preset.value = ""; autoRule(); });
  hIn.addEventListener("input", () => { preset.value = ""; autoRule(); });
  const content = h("div", { class: "size-dialog" },
    h("div", { class: "row" }, "Preset ", preset),
    h("div", { class: "row" }, "Width ", wIn, " Height ", hIn, " px"),
    h("div", { class: "row" }, useArea),
    hasObjects ? h("fieldset", {}, h("legend", { text: "Objects already placed" }), radios) : null);
  const r = await ask({ title: "Screen size", content });
  if (r !== "ok") return;
  const nw = Math.round(Number(wIn.value)), nh = Math.round(Number(hIn.value));
  if (!(nw >= 100 && nw <= 8192 && nh >= 100 && nh <= 8192)) { await alertMsg("Width and height: 100 to 8192 px."); return; }
  if (nw === sc.w && nh === sc.h) return;
  const rule = hasObjects ? content.querySelector("input[name=rule]:checked")?.value || "keep" : "keep";
  await applyScreenSize(nw, nh, rule);
}

// ---------------- pictures ----------------

function pickFile() {
  return new Promise(resolve => {
    const i = h("input", { type: "file", accept: "image/*", style: { display: "none" } });
    i.addEventListener("change", () => { resolve(i.files?.[0] || null); i.remove(); });
    i.addEventListener("cancel", () => { resolve(null); i.remove(); });
    document.body.append(i);
    i.click();
  });
}

// { id, w, h } or null. Scaled down to 4096 px at most, WebP (JPEG when WebP is not available)
async function pickImage() {
  const file = await pickFile();
  if (!file) return null;
  let bmp;
  try { bmp = await createImageBitmap(file); }
  catch (e) { await alertMsg("This file is not a picture the browser can read."); return null; }
  const k = Math.min(1, 4096 / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * k)), hh = Math.max(1, Math.round(bmp.height * k));
  const c = document.createElement("canvas");
  c.width = w; c.height = hh;
  c.getContext("2d").drawImage(bmp, 0, 0, w, hh);
  let data = c.toDataURL("image/webp", 0.85);
  if (!data.startsWith("data:image/webp")) data = c.toDataURL("image/jpeg", 0.85);
  const bytes = Math.round((data.length - data.indexOf(",") - 1) * 3 / 4);
  if (bytes > 1024 * 1024) {
    const r = await ask({ title: "Large picture", message: `This picture takes ${(bytes / 1048576).toFixed(1)} MB in the project file. Use it anyway?`,
      buttons: [["ok", "Use it", true], ["cancel", "Cancel"]] });
    if (r !== "ok") return null;
  }
  const id = "img" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  S.design.assets[id] = data;
  post("asset", { id, data });
  return { id, w, h: hh };
}

async function backgroundDialog() {
  const a = await pickImage();
  if (!a) return;
  const pg = page(), sc = screen();
  const r = await ask({ title: "Background picture", message: `The picture is ${a.w} × ${a.h} px; the screen is ${sc.w} × ${sc.h}.`,
    buttons: [["size", `Screen takes the picture size`, true], ["fit", "Picture fits the screen"], ["cancel", "Cancel"]] });
  if (r === "cancel") return;
  pg.background = { ...(pg.background || {}), asset: a.id, fit: r === "size" ? "fill" : (pg.background?.fit || "cover") };
  if (r === "size" && (a.w !== sc.w || a.h !== sc.h)) {
    let rule = "keep";
    if (allObjects().length) {
      rule = await ask({ title: "Objects already placed", message: `The screen becomes ${a.w} × ${a.h}.`,
        buttons: [["keep", "Keep as they are"], ["proportional", "Scale proportionally", true], ["fill", "Scale to fill"]] });
      if (rule === "cancel") rule = "keep";
    }
    await applyScreenSize(Math.max(100, a.w), Math.max(100, a.h), rule);
  } else {
    render();
    commit();
  }
  refreshProps();
}

// ---------------- toolbar ----------------

function setZoom(z) {
  S.zoom = Math.max(0.1, Math.min(8, z));
  layoutView();
  updateToolbar();
}

function buildToolbar() {
  const tb = $("toolbar");
  tb.textContent = "";
  const viewSel = h("select", { id: "tbView", title: "How the screen fits the HMI area (saved for Full and Docked separately)" },
    VIEWS.map(([v, l]) => h("option", { value: v, text: l })));
  viewSel.addEventListener("change", () => {
    const sc = screen();
    sc.views = { ...(sc.views || {}), [S.placement]: viewSel.value };
    layoutView(); commit();
  });
  const snapChk = h("input", { type: "checkbox", id: "tbSnap", checked: snapOn });
  snapChk.addEventListener("change", () => { snapOn = snapChk.checked; updateGridBg(); });
  tb.append(
    h("button", { type: "button", class: "primary", id: "tbRun", text: "▶ Run mode", title: "Use the screen (Design: edit it)", onclick: () => setMode("run") }),
    h("span", { class: "sep" }),
    h("span", { id: "tbSize", class: "tb-text" }),
    h("button", { type: "button", text: "Size...", onclick: screenSizeDialog }),
    h("button", { type: "button", text: "Background...", onclick: backgroundDialog }),
    h("span", { class: "sep" }),
    h("label", { class: "tb-text" }, "View ", viewSel),
    h("button", { type: "button", text: "−", title: "Zoom out (Ctrl + wheel)", onclick: () => setZoom(S.zoom / 1.25) }),
    h("button", { type: "button", id: "tbZoom", title: "Zoom 100 %", onclick: () => setZoom(1) }),
    h("button", { type: "button", text: "+", title: "Zoom in (Ctrl + wheel)", onclick: () => setZoom(S.zoom * 1.25) }),
    h("label", { class: "tb-text", title: "Snap to the grid (Alt while dragging: no snap)" }, snapChk, " Grid"),
    h("span", { class: "sep" }),
    h("button", { type: "button", id: "tbUndo", text: "↶", title: "Undo (Ctrl+Z)", onclick: undo }),
    h("button", { type: "button", id: "tbRedo", text: "↷", title: "Redo (Ctrl+Y)", onclick: redo }),
    h("span", { class: "sep" }),
    h("button", { type: "button", id: "tbTags", text: "Tags", title: "Tags: create, rename, delete; see where they are used (click again: back to the screen)",
      onclick: () => { if ($("tagsPanel").hidden) openTags(); else closeTags(); } })
  );
  updateToolbar();
}

function updateToolbar() {
  if (!S.design?.screen) return;
  const sc = screen();
  const size = $("tbSize"); if (size) size.textContent = `Screen ${sc.w} × ${sc.h}`;
  const v = $("tbView"); if (v) v.value = currentView();
  const z = $("tbZoom"); if (z) z.textContent = Math.round(S.zoom * 100) + " %";
  const u = $("tbUndo"); if (u) u.disabled = H.index <= 0;
  const r = $("tbRedo"); if (r) r.disabled = H.index >= H.stack.length - 1;
}

function updateGridBg() {
  const g = grid();
  const scr = $("screen");
  scr.classList.toggle("show-grid", !isRun() && g >= 4);
  scr.style.setProperty("--grid", g + "px");
}

// ---------------- Tags tab ----------------

let tagsFilter = "all", tagsText = "", tagsSelected = null, tagsStale = false;

async function newTagDialog(type = "number", suggested = "") {
  const nameIn = h("input", { type: "text", value: suggested, spellcheck: "false" });
  const typeSel = h("select", {}, ["number", "boolean", "text"].map(t => h("option", { value: t, text: t === "boolean" ? "boolean (true / false)" : t === "number" ? "number (false = 0, true = 1)" : t, selected: t === type })));
  const retain = h("input", { type: "checkbox", checked: true });
  const desc = h("input", { type: "text", value: "" });
  const content = h("div", { class: "form" }, field("Name", nameIn), field("Type", typeSel), field("Retain (keep the value in the project file)", retain), field("Description", desc));
  while (true) {
    const r = await ask({ title: "New tag", content });
    if (r !== "ok") return null;
    const err = await tagOp("new", { spec: { name: nameIn.value.trim(), type: typeSel.value, retain: retain.checked, description: desc.value } });
    if (!err) return nameIn.value.trim();
    await alertMsg(err);
  }
}

async function renameTagDialog(name) {
  if (readOnly()) return;
  const now = await promptText(`Rename tag ${name}`, name, "Renamed everywhere: blocks and screen.");
  if (!now || now === name) return;
  flushDesign();
  const err = await tagOp("rename", { old: name, now });
  if (err) await alertMsg(err);
}

function refsList(refs, closeDialog) {
  const box = h("div", { class: "refs" });
  if (refs.blocks.length) {
    box.append(h("div", { class: "refs-title", text: `Blocks (${refs.blocks.length})` }));
    for (const b of refs.blocks) {
      box.append(h("a", { href: "#", class: "ref", text: b.label + (b.enabled ? "" : " (disabled)"), title: "Show this block in the program",
        onclick: e => { e.preventDefault(); closeDialog?.(); closeTags(); post("jump", { block: b.id }); } }));
    }
  }
  if (refs.objects.length) {
    box.append(h("div", { class: "refs-title", text: `Screen objects (${refs.objects.length})` }));
    for (const o of refs.objects) {
      box.append(h("a", { href: "#", class: "ref", text: o.id, title: "Select this object",
        onclick: e => { e.preventDefault(); closeDialog?.(); closeTags(); if (isRun()) setMode("design"); select(o.id); } }));
    }
  }
  if (!refs.blocks.length && !refs.objects.length) box.append(h("p", { text: "Not used anywhere." }));
  return box;
}

async function showRefs(name) {
  const refs = await requestRefs(name);
  let dlg = null;
  const content = refsList(refs, () => dlg?.close("cancel"));
  const p = ask({ title: `Where ${name} is used`, content, buttons: [["ok", "Close", true]] });
  dlg = content.closest("dialog");
  await p;
}

async function deleteTagDialog(name) {
  if (readOnly()) return;
  const refs = await requestRefs(name);
  const n = refs.blocks.length + refs.objects.length;
  if (n) {
    let dlg = null;
    const content = refsList(refs, () => dlg?.close("cancel"));
    const p = ask({ title: `Delete tag ${name}?`,
      message: `${name} is used by ${refs.blocks.length} block(s) and ${refs.objects.length} object(s). ` +
               "If you delete it anyway, they keep the name and are marked (warning icon, red outline).",
      content, buttons: [["cancel", "Cancel", true], ["delete", "Delete anyway", false]] });
    dlg = content.closest("dialog");
    if (await p !== "delete") return;
  }
  const err = await tagOp("delete", { name });
  if (err) await alertMsg(err);
  if (tagsSelected === name) tagsSelected = null;
}

function openTags() {
  $("tagsPanel").hidden = false;
  $("tbTags")?.classList.add("active");
  drawTags();
}
function closeTags() {
  $("tagsPanel").hidden = true;
  $("tbTags")?.classList.remove("active");
}

function drawTags() {
  const panel = $("tagsPanel");
  if (panel.hidden) return;
  if (panel.contains(document.activeElement) && document.activeElement.matches("input, select") && !document.activeElement.closest(".tags-tools")) {
    tagsStale = true;   // redrawn when the field is left
    return;
  }
  tagsStale = false;
  panel.textContent = "";
  const text = h("input", { type: "search", placeholder: "Filter by name", value: tagsText });
  text.addEventListener("input", () => { tagsText = text.value; drawTagRows(); });
  const filter = h("select", {}, [["all", "All tags"], ["unused", "Unused"], ["undefined", "Not defined (used but missing)"]]
    .map(([v, l]) => h("option", { value: v, text: l, selected: v === tagsFilter })));
  filter.addEventListener("change", () => { tagsFilter = filter.value; drawTagRows(); });
  const ro = readOnly();
  panel.append(h("div", { class: "tags-tools" },
    h("strong", { text: "Tags" }),
    h("button", { type: "button", text: "New...", disabled: ro, onclick: () => newTagDialog() }),
    h("button", { type: "button", text: "Rename...", disabled: ro, onclick: () => { if (tagsSelected) renameTagDialog(tagsSelected); else alertMsg("Click a tag's row first."); } }),
    h("button", { type: "button", text: "Delete...", disabled: ro, onclick: () => { if (tagsSelected) deleteTagDialog(tagsSelected); else alertMsg("Click a tag's row first."); } }),
    h("button", { type: "button", text: "Delete unused", disabled: ro, onclick: async () => {
      const unused = S.tags.filter(t => !t.blocks && !t.objects);
      if (!unused.length) return alertMsg("Every tag is used.");
      const r = await ask({ title: "Delete unused tags", message: `Delete ${unused.length} tag(s) used by no block and no object: ${unused.map(t => t.name).join(", ")}?`,
        buttons: [["ok", "Delete", true], ["cancel", "Cancel"]] });
      if (r === "ok") await tagOp("deleteUnused");
    } }),
    text, filter,
    h("span", { class: "grow" }),
    h("button", { type: "button", text: "Close", onclick: closeTags })));
  panel.append(h("div", { class: "tags-table-wrap" }, h("table", { class: "tags-table", id: "tagsTable" })));
  drawTagRows();
}

function drawTagRows() {
  const table = $("tagsTable");
  if (!table) return;
  table.textContent = "";
  table.append(h("thead", {}, h("tr", {}, ["Name", "Type", "Value", "Initial", "Retain", "Used by", "Description"].map(t => h("th", { text: t })))));
  const body = h("tbody");
  const ro = readOnly();
  const q = tagsText.trim().toLowerCase();
  if (tagsFilter === "undefined") {
    const names = [...S.undefinedNames];
    for (const o of allObjects()) { const t = o.bind?.value; if (t && !tagKnown(t) && !names.some(n => n.toLowerCase() === t.toLowerCase())) names.push(t); }
    for (const n of names.filter(n => !q || n.toLowerCase().includes(q))) {
      body.append(h("tr", { class: "undef" },
        h("td", { text: "⚠ " + n }),
        h("td", { colspan: "4", text: "not defined" }),
        h("td", {}, h("a", { href: "#", text: "where?", onclick: e => { e.preventDefault(); showRefs(n); } })),
        h("td", {}, h("button", { type: "button", text: "Create", disabled: ro, onclick: async () => {
          const err = await tagOp("new", { spec: { name: n, type: "number" } });
          if (err) alertMsg(err);
        } }))));
    }
    if (!names.length) body.append(h("tr", {}, h("td", { colspan: "7", text: "Every tag used by the blocks and the screen is defined." })));
    table.append(body);
    return;
  }
  let lastGroup = null;
  const rows = S.tags.filter(t => (!q || t.name.toLowerCase().includes(q)) && (tagsFilter !== "unused" || (!t.blocks && !t.objects)));
  for (const t of rows) {
    const dot = t.name.indexOf(".");
    const group = dot > 0 ? t.name.slice(0, dot) : null;
    if (group && group.toLowerCase() !== lastGroup?.toLowerCase()) body.append(h("tr", { class: "group" }, h("td", { colspan: "7", text: "▸ " + group })));
    lastGroup = group;
    const tr = h("tr", { class: t.name === tagsSelected ? "selected" : "", "data-tag": t.name });
    tr.addEventListener("click", () => { tagsSelected = t.name; for (const r of body.querySelectorAll("tr.selected")) r.classList.remove("selected"); tr.classList.add("selected"); });
    const typeSel = h("select", { disabled: ro, title: "number: a program writing false / true stores 0 / 1" }, ["number", "boolean", "text"].map(x => h("option", { value: x, text: x, selected: x === t.type })));
    typeSel.addEventListener("change", async () => { const err = await tagOp("edit", { name: t.name, patch: { type: typeSel.value } }); if (err) alertMsg(err); });
    const val = h("input", { type: "text", value: fmtValue(S.values.get(t.name.toLowerCase())), "data-value": t.name.toLowerCase(), title: "Enter: sets the value (like the operator)" });
    val.addEventListener("keydown", async e => {
      if (e.key !== "Enter") return;
      e.preventDefault();
      const err = await tagOp("edit", { name: t.name, patch: { value: parseInput(val.value, t.type) } });
      if (err) { alertMsg(err); } else val.blur();
    });
    val.addEventListener("blur", () => { val.value = fmtValue(S.values.get(t.name.toLowerCase())); if (tagsStale) drawTags(); });
    const init = h("input", { type: "text", value: fmtValue(t.initial), disabled: ro, title: "Value after Load when Retain is off" });
    init.addEventListener("change", async () => { const err = await tagOp("edit", { name: t.name, patch: { initial: parseInput(init.value, t.type) } }); if (err) alertMsg(err); });
    init.addEventListener("blur", () => { if (tagsStale) drawTags(); });
    const ret = h("input", { type: "checkbox", checked: t.momentary ? false : t.retain, disabled: ro || t.momentary,
      title: t.momentary ? "A Push (momentary) button's tag is never retained" : "Keep the value in the project file (else: Initial value after Load)" });
    ret.addEventListener("change", async () => { const err = await tagOp("edit", { name: t.name, patch: { retain: ret.checked } }); if (err) alertMsg(err); });
    const used = t.blocks || t.objects
      ? h("a", { href: "#", text: [t.blocks ? `${t.blocks} block${t.blocks > 1 ? "s" : ""}` : "", t.objects ? `${t.objects} object${t.objects > 1 ? "s" : ""}` : ""].filter(Boolean).join(", "),
                 onclick: e => { e.preventDefault(); showRefs(t.name); } })
      : h("span", { class: "unused", text: "unused" });
    const desc = h("input", { type: "text", value: t.description || "", disabled: ro });
    desc.addEventListener("change", async () => { const err = await tagOp("edit", { name: t.name, patch: { description: desc.value } }); if (err) alertMsg(err); });
    desc.addEventListener("blur", () => { if (tagsStale) drawTags(); });
    tr.append(h("td", { class: group ? "in-group" : "", text: group ? t.name.slice(dot + 1) : t.name, title: t.name }),
      h("td", {}, typeSel), h("td", {}, val), h("td", {}, init), h("td", { class: "c" }, ret), h("td", {}, used), h("td", {}, desc));
    body.append(tr);
  }
  if (!rows.length) body.append(h("tr", {}, h("td", { colspan: "7", text: S.tags.length ? "No tag matches." : "No tag yet: add a widget, or New..." })));
  if (tagsFilter === "all" && !q) {
    body.append(h("tr", { class: "group" }, h("td", { colspan: "7", text: "▸ System (read-only)" })));
    for (const t of S.system) {
      body.append(h("tr", { class: "system" }, h("td", { class: "in-group", text: t.name.slice(7), title: t.name }), h("td", { text: t.type }),
        h("td", {}, h("span", { "data-value": t.name.toLowerCase(), text: fmtValue(S.values.get(t.name.toLowerCase())) })),
        h("td", { text: "" }), h("td", { text: "" }), h("td", { text: "" }), h("td", { text: t.description })));
    }
  }
  table.append(body);
}

function fmtValue(v) {
  if (v === undefined) return "";
  return typeof v === "string" ? v : String(v);
}
function parseInput(s, type) {
  if (type === "text") return s;
  if (type === "boolean") return s;
  const n = Number(String(s).trim().replace(",", "."));
  return Number.isFinite(n) && String(s).trim() !== "" ? n : s;
}

function updateTagValues(changed) {
  const panel = $("tagsPanel");
  if (panel.hidden) return;
  for (const lo of changed) {
    for (const e of panel.querySelectorAll(`[data-value="${CSS.escape(lo)}"]`)) {
      const v = fmtValue(S.values.get(lo));
      if (e.tagName === "INPUT") { if (document.activeElement !== e) e.value = v; }
      else e.textContent = v;
    }
  }
}

// ---------------- keyboard ----------------

function onKey(e) {
  if (isRun()) return;
  if (document.querySelector("dialog[open]")) return;
  const t = e.target;
  if (t.matches?.("input, select, textarea") || t.isContentEditable) return;
  const k = e.key, ctrl = e.ctrlKey || e.metaKey;
  if (ctrl && k.toLowerCase() === "z" && !e.shiftKey) { e.preventDefault(); undo(); return; }
  if (ctrl && (k.toLowerCase() === "y" || (k.toLowerCase() === "z" && e.shiftKey))) { e.preventDefault(); redo(); return; }
  if (k === "Escape") { if (!$("tagsPanel").hidden) closeTags(); else select(null); return; }
  const o = selObj();
  if (!o || readOnly()) return;
  if (ctrl && k.toLowerCase() === "d") { e.preventDefault(); duplicate(); return; }
  if (k === "Delete" || k === "Backspace") { e.preventDefault(); deleteSelected(); return; }
  // Arrows work like the mouse: to the next grid line (an object off the grid lands on it first);
  // Alt (or the grid off) = 1 px. preventDefault also keeps Alt+Left / Right from going back / forward.
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
  if (d) {
    e.preventDefault();
    const g = e.altKey ? 0 : grid();
    const next = (v, dir) => !dir ? v : !g ? v + dir : dir > 0 ? (Math.floor(v / g) + 1) * g : (Math.ceil(v / g) - 1) * g;
    o.x = next(o.x, d[0]); o.y = next(o.y, d[1]);
    const b = objectElement(o.id);
    if (b) { b.style.left = o.x + "px"; b.style.top = o.y + "px"; }
    showGeometry(o);
    commitSoon();
  }
}

// ---------------- start ----------------

export function startDesigner() {
  buildToolbar();
  buildPalette();
  startStagePointer();
  document.addEventListener("keydown", onKey);
  $("designBtn").addEventListener("click", () => setMode("design"));

  on("init", () => { sel = null; S.zoom = 1; resetHistory(); closeTags(); refreshProps(); updateGridBg(); updateBanner(); });
  on("mode", () => { if (isRun()) closeTags(); select(isRun() ? null : sel); updateGridBg(); updateToolbar(); });
  on("rendered", () => { if (sel && !isRun()) { const b = objectElement(sel); if (b && !b.classList.contains("sel")) select(sel); } updateGridBg(); });
  on("design", () => {
    if (sel && !selObj()) sel = null;
    H.stack[H.index] = snap();   // the main page's copy (after a tag rename) is the current state
    if (sel) select(sel); else refreshProps();
    updateToolbar();
  });
  on("renamed", m => renameInSnapshots(m.old, m.now));
  on("tags", () => {
    for (const s of document.querySelectorAll("#props select[data-tagselect]")) {
      const o = selObj();
      const def = o && getWidget(o.type);
      if (o && def && document.activeElement !== s) fillTagSelect(s, o, def);
    }
    drawTags();
  });
  on("values", changed => updateTagValues(changed));
  on("placement", () => { updateToolbar(); });
}

function updateBanner() {
  const b = $("banner");
  b.hidden = !readOnly();
  b.textContent = readOnly() ? "This HMI was made by a newer version of LEGO Blockly: it is shown read-only." : "";
}
