// Output widgets: Numeric display, Text display, Indicator, Fill bar
import { registerWidget, fmtNumber, cssColor, ALIGN, div } from "./registry.js";

// ---------------- Numeric display ----------------
registerWidget({
  type: "numdisplay", label: "Numeric display", base: "Display", tagType: "number", output: true,
  size: { w: 140, h: 44 },
  props: [
    { key: "decimals", label: "Decimals", type: "number", def: 0, min: 0, max: 10, basic: true },
    { key: "units", label: "Units", type: "text", def: "", basic: true },
    { key: "prefix", label: "Text before", type: "text", def: "" },
    { key: "fontSize", label: "Font size", type: "number", def: 24, min: 6, max: 300 },
    { key: "align", label: "Alignment", type: "enum", def: "right", options: ALIGN },
    { key: "textColor", label: "Text colour", type: "color", def: "#111111" },
    { key: "background", label: "Background", type: "color", def: "#ffffff", allowNone: true },
    { key: "border", label: "Border", type: "bool", def: true }
  ],
  create(ctx) {
    const p = ctx.p;
    const box = div("w hmi-display" + (p.border ? " bordered" : ""), {
      fontSize: p.fontSize + "px", color: p.textColor, background: cssColor(p.background),
      justifyContent: p.align === "left" ? "flex-start" : p.align === "center" ? "center" : "flex-end"
    });
    const show = () => {
      const v = ctx.value();
      box.textContent = (p.prefix ? p.prefix + " " : "") + fmtNumber(v, p.decimals) + (p.units ? " " + p.units : "");
    };
    show();
    return { el: box, update: show };
  }
});

// ---------------- Text display ----------------
registerWidget({
  type: "textdisplay", label: "Text display", base: "Text", tagType: "text", output: true,
  size: { w: 240, h: 40 },
  props: [
    { key: "fontSize", label: "Font size", type: "number", def: 18, min: 6, max: 300, basic: true },
    { key: "align", label: "Alignment", type: "enum", def: "left", options: ALIGN },
    { key: "textColor", label: "Text colour", type: "color", def: "#111111" },
    { key: "background", label: "Background", type: "color", def: "#ffffff", allowNone: true },
    { key: "border", label: "Border", type: "bool", def: true }
  ],
  create(ctx) {
    const p = ctx.p;
    const box = div("w hmi-display" + (p.border ? " bordered" : ""), {
      fontSize: p.fontSize + "px", color: p.textColor, background: cssColor(p.background),
      justifyContent: p.align === "left" ? "flex-start" : p.align === "center" ? "center" : "flex-end"
    });
    const show = () => {
      const v = ctx.value();
      box.textContent = v === undefined || v === null ? "" : String(v);
    };
    show();
    return { el: box, update: show };
  }
});

// ---------------- Indicator (LED, multi-state colour) ----------------
// The states table is the only definition: rows { value, color, text } with unique numbers, plus one
// { other: true, color, text } row for any value no row has (text "" = show the value).
// A boolean (tag or value) is read as false = 0, true = 1.
// every default is one of the quick colours (colorPicker.js): Button off grey, Button on green, LEGO dark grey
export const INDICATOR_OFF = "#e2e6ea", INDICATOR_ON = "#2ecc40", INDICATOR_OTHER = "#6c6e68";
export const INDICATOR_STATE_COLORS = [INDICATOR_OFF, INDICATOR_ON, "#fe8a18", "#ff0000", "#2f80ed", "#f2cd37", "#ac78ba", "#36aebf"];

export function indicatorNumber(v) {
  if (typeof v === "boolean") return v ? 1 : 0;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string") {
    const s = v.trim().toLowerCase();
    if (s === "true" || s === "on") return 1;
    if (s === "false" || s === "off") return 0;
    if (s !== "" && Number.isFinite(Number(s))) return Number(s);
  }
  return null;
}

registerWidget({
  type: "indicator", label: "Indicator", base: "Led", tagType: "number", tagTypes: ["number", "boolean"], output: true,
  size: { w: 48, h: 48 },
  props: [
    { key: "shape", label: "Shape", type: "enum", def: "round", basic: true, options: [["round", "Round"], ["square", "Square"]] },
    { key: "states", label: "States (tag value -> colour + text)", type: "states", basic: true,
      def: [{ value: 0, color: INDICATOR_OFF, text: "" }, { value: 1, color: INDICATOR_ON, text: "" }, { other: true, color: INDICATOR_OTHER, text: "" }] },
    { key: "textColor", label: "Text colour", type: "color", def: "#ffffff" },
    { key: "fontSize", label: "Font size", type: "number", def: 14, min: 6, max: 200 }
  ],
  // Indicators saved before 2026-12-18 had colorOff / colorOn / textOff / textOn, and a states list
  // used only when it was not empty: they become the rows 0 / 1.
  normalize(p, stored) {
    // new format = the stored list has its "other" row (the user may have removed every value row)
    if (Array.isArray(stored.states) && stored.states.some(s => s && s.other)) return p;
    if (stored.states === undefined && !["colorOff", "colorOn", "textOff", "textOn"].some(k => stored[k] !== undefined)) return p;
    let list = (Array.isArray(stored.states) ? stored.states : []).filter(s => s && !s.other).map(s => ({ ...s }));
    if (!list.length) {
      list = [{ value: 0, color: stored.colorOff ?? INDICATOR_OFF, text: stored.textOff ?? "" },
              { value: 1, color: stored.colorOn ?? INDICATOR_ON, text: stored.textOn ?? "" }];
    }
    // old multi-state lists showed unmatched values in grey with the value as text
    list.push({ other: true, color: stored.states?.length ? INDICATOR_OFF : INDICATOR_OTHER, text: "" });
    return { ...p, states: list };
  },
  create(ctx) {
    const p = ctx.p;
    const box = div("w hmi-indicator");
    const lamp = div("hmi-lamp" + (p.shape === "round" ? " round" : ""), { fontSize: p.fontSize + "px", color: p.textColor });
    if (p.shape === "round") {
      const d = Math.min(ctx.obj.w, ctx.obj.h);
      Object.assign(lamp.style, { width: d + "px", height: d + "px" });
    }
    box.append(lamp);
    const show = () => {
      const v = ctx.value();
      const n = indicatorNumber(v);
      const s = n === null ? null : p.states.find(st => !st.other && Number(st.value) === n);
      const other = p.states.find(st => st.other) || { color: INDICATOR_OTHER, text: "" };
      // no value yet (no tag, nothing written): the "0" row, or the other row
      const row = s || (v === undefined ? (p.states.find(st => !st.other && Number(st.value) === 0) || other) : other);
      lamp.style.background = row.color || INDICATOR_OTHER;
      lamp.textContent = row === other && !other.text ? (v === undefined || v === null ? "" : String(v)) : (row.text || "");
    };
    show();
    return { el: box, update: show };
  }
});

// ---------------- Fill bar ----------------
registerWidget({
  type: "fillbar", label: "Fill bar", base: "Bar", tagType: "number", output: true,
  size: { w: 240, h: 36 },
  props: [
    { key: "min", label: "Min", type: "number", def: 0, basic: true },
    { key: "max", label: "Max", type: "number", def: 100, basic: true },
    { key: "direction", label: "Direction", type: "enum", def: "ltr", basic: true,
      options: [["ltr", "Left to right"], ["rtl", "Right to left"], ["btt", "Bottom to top"], ["ttb", "Top to bottom"]] },
    { key: "fillColor", label: "Fill colour", type: "color", def: "#2f80ed" },
    { key: "fillFrom", label: "Fill from (value)", type: "number", def: 0 },
    { key: "fillMark", label: "Mark the Fill from point", type: "bool", def: true },
    { key: "backColor", label: "Background", type: "color", def: "#e2e6ea" },
    { key: "showValue", label: "Show the value", type: "bool", def: true },
    { key: "decimals", label: "Decimals", type: "number", def: 0, min: 0, max: 6 },
    { key: "units", label: "Units", type: "text", def: "" },
    { key: "fontSize", label: "Font size", type: "number", def: 14, min: 6, max: 200 },
    { key: "textColor", label: "Text colour", type: "color", def: "#111111" },
    { key: "border", label: "Border", type: "bool", def: true }
  ],
  create(ctx) {
    const p = ctx.p;
    const box = div("w hmi-fill" + (p.border ? " bordered" : ""), { background: p.backColor });
    const fill = div("hmi-fill-bar", { background: p.fillColor });
    // halo in the background colour: the value stays readable over the Fill from mark (centred for -7 ... 7)
    const txt = div("hmi-fill-text", { fontSize: p.fontSize + "px", color: p.textColor,
      textShadow: `0 0 2px ${p.backColor}, 0 0 2px ${p.backColor}, 0 0 3px ${p.backColor}` });
    // start edge of the direction, the edge the length is measured along, the two cross edges
    const [startEdge, cross] = { ltr: ["left", ["top", "bottom"]], rtl: ["right", ["top", "bottom"]],
      btt: ["bottom", ["left", "right"]], ttb: ["top", ["left", "right"]] }[p.direction] || ["left", ["top", "bottom"]];
    const along = startEdge === "left" || startEdge === "right" ? "width" : "height";
    for (const k of cross) fill.style[k] = "0";
    box.append(fill);
    const lo = Number(p.min) || 0, hi = Number(p.max);
    const span = Number.isFinite(hi) && hi !== lo ? hi - lo : 100;
    const frac = v => Math.max(0, Math.min(1, (v - lo) / span));
    // fill between "Fill from" (0; outside the range: the nearest end) and the value
    const from = frac(Number(p.fillFrom) || 0);
    if (p.fillMark !== false && from > 0 && from < 1) {
      const mark = div("hmi-fill-mark");
      for (const k of cross) mark.style[k] = "0";
      mark.style[startEdge] = `calc(${(from * 100).toFixed(2)}% - 1px)`;
      mark.style[along] = "2px";
      box.append(mark);
    }
    if (p.showValue) box.append(txt);
    const show = () => {
      const v = Number(ctx.value());
      const f = Number.isFinite(v) ? frac(v) : from;
      const a = Math.min(f, from), b = Math.max(f, from);
      fill.style[startEdge] = (a * 100).toFixed(2) + "%";
      fill.style[along] = ((b - a) * 100).toFixed(2) + "%";
      txt.textContent = fmtNumber(ctx.value(), p.decimals) + (p.units ? " " + p.units : "");
    };
    show();
    return { el: box, update: show };
  }
});
