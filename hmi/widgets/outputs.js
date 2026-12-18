// Output widgets: Numeric display, Text display, Indicator, Fill bar
import { registerWidget, fmtNumber, truthy, cssColor, ALIGN, div } from "./registry.js";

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
registerWidget({
  type: "indicator", label: "Indicator", base: "Led", tagType: "boolean", output: true,
  size: { w: 48, h: 48 },
  props: [
    { key: "shape", label: "Shape", type: "enum", def: "round", basic: true, options: [["round", "Round"], ["square", "Square"]] },
    { key: "colorOff", label: "Colour off", type: "color", def: "#8a949e", basic: true },
    { key: "colorOn", label: "Colour on", type: "color", def: "#2ecc40", basic: true },
    { key: "textOff", label: "Text off", type: "text", def: "" },
    { key: "textOn", label: "Text on", type: "text", def: "" },
    { key: "textColor", label: "Text colour", type: "color", def: "#ffffff" },
    { key: "fontSize", label: "Font size", type: "number", def: 14, min: 6, max: 200 },
    { key: "states", label: "States (a number tag: value -> colour + text; replaces off / on)", type: "states", def: [] }
  ],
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
      let color, text;
      if (Array.isArray(p.states) && p.states.length) {
        const n = typeof v === "boolean" ? (v ? 1 : 0) : Number(v);
        const s = p.states.find(st => Number(st.value) === n);
        color = s ? s.color : "#8a949e";
        text = s ? (s.text ?? "") : (v === undefined ? "" : String(v));
      } else {
        const on = truthy(v);
        color = on ? p.colorOn : p.colorOff;
        text = on ? p.textOn : p.textOff;
      }
      lamp.style.background = color;
      lamp.textContent = text || "";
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
    { key: "backColor", label: "Background", type: "color", def: "#e5e8ec" },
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
    const txt = div("hmi-fill-text", { fontSize: p.fontSize + "px", color: p.textColor });
    const anchor = { ltr: { left: 0, top: 0, bottom: 0 }, rtl: { right: 0, top: 0, bottom: 0 },
                     btt: { bottom: 0, left: 0, right: 0 }, ttb: { top: 0, left: 0, right: 0 } }[p.direction] || {};
    for (const k in anchor) fill.style[k] = "0";
    box.append(fill);
    if (p.showValue) box.append(txt);
    const show = () => {
      const v = Number(ctx.value());
      const lo = Number(p.min) || 0, hi = Number(p.max);
      const span = Number.isFinite(hi) && hi !== lo ? hi - lo : 100;
      const f = Number.isFinite(v) ? Math.max(0, Math.min(1, (v - lo) / span)) : 0;
      const pct = (f * 100).toFixed(2) + "%";
      if (p.direction === "btt" || p.direction === "ttb") { fill.style.height = pct; fill.style.width = ""; }
      else { fill.style.width = pct; fill.style.height = ""; }
      txt.textContent = fmtNumber(ctx.value(), p.decimals) + (p.units ? " " + p.units : "");
    };
    show();
    return { el: box, update: show };
  }
});
