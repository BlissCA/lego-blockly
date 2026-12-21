// Widget registry of the HMI page. A widget type is one registerWidget() call (a new widget = a new file
// imported by hmi.js); the property panel is built from its "props" list.
//
// registerWidget({
//   type: "slider", label: "Slider", base: "Slider",      // base: start of the automatic names (Slider1...)
//   tagType: "number" | "boolean" | "text" | null,         // null: no tag (Label, Rectangle, Image)
//   tagTypes: ["number", "boolean"],                       // optional: other tag types accepted without a warning
//   normalize(p, stored) -> p,                             // optional: fix up props (old saved forms)
//   propChanged(obj, key, value),                          // optional: designer hook after a property edit (e.g. swap w / h)
//   output: true,                                          // a display: dimmed when no program runs (screen option)
//   size: { w, h },
//   props: [{ key, label, type, def, basic, options, min, max, step, allowNone, allowEmpty }],
//       type: text | number | color | enum | bool | states | asset
//   create(ctx) -> { el, update(value), release?() }
// })
//
// ctx: { obj, p (props with defaults), value(), set(v), press(), release(), action(a), isRun(), asset(id), bound }

const widgets = new Map();

export function registerWidget(def) {
  widgets.set(def.type, def);
}

export function getWidget(type) {
  return widgets.get(type) || null;
}

export function allWidgets() {
  return [...widgets.values()];
}

// The object's props with the defaults filled in
export function propsOf(def, obj) {
  const p = {};
  for (const d of def.props) p[d.key] = obj.props && obj.props[d.key] !== undefined ? obj.props[d.key] : d.def;
  return def.normalize ? def.normalize(p, obj.props || {}) : p;
}

// Tag types a widget accepts without a warning (the first one is the type of its automatic tag)
export function tagTypesOf(def) {
  return def.tagTypes || (def.tagType ? [def.tagType] : []);
}

// Shared helpers for the widgets
export function fmtNumber(v, decimals) {
  const n = Number(v);
  if (typeof v === "boolean") return v ? "1" : "0";
  if (v === undefined || v === null || v === "" || !Number.isFinite(n)) return v === undefined ? "—" : String(v);
  const d = Math.max(0, Math.min(10, Math.round(Number(decimals) || 0)));
  return n.toFixed(d);
}

export function truthy(v) {
  if (typeof v === "string") {
    const s = v.trim().toLowerCase();
    return !(s === "" || s === "0" || s === "false" || s === "off");
  }
  return Boolean(v);
}

export function cssColor(c) {
  return c === null || c === "" || c === "none" ? "transparent" : c;
}

export const ALIGN = [["left", "Left"], ["center", "Centre"], ["right", "Right"]];

// propChanged hook of Slider / Scale: Horizontal <-> Vertical turns the object's box (width and height swap)
export function turnWithOrientation(o, key, v) {
  if (key !== "orientation") return;
  if ((v === "v" && o.w > o.h) || (v !== "v" && o.h > o.w)) [o.w, o.h] = [o.h, o.w];
}

export function div(cls, style) {
  const e = document.createElement("div");
  if (cls) e.className = cls;
  if (style) Object.assign(e.style, style);
  return e;
}
