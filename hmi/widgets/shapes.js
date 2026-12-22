// Static widgets (no tag): Scale, Label, Rectangle, Image
import { registerWidget, cssColor, ALIGN, div, fmtNumber, turnWithOrientation } from "./registry.js";

// Scale (FTView's Scale): major / minor ticks and numbers, to put beside a Slider or a Fill bar.
// "Line up with" a Slider / Fill bar: its range, orientation and end insets (measured: the Slider's track
// with or without its value) are used, so a Scale with the same X and width (Y and height) lines up.
const linked = (p, env) => Boolean(p.link && env.objById(p.link));
registerWidget({
  type: "scale", label: "Scale", base: "Scale", tagType: null,
  size: { w: 260, h: 36 },
  props: [
    { key: "link", label: "Line up with", type: "objref", types: ["slider", "fillbar"], def: "", basic: true,
      hint: "A Slider or Fill bar: the Scale takes its range and goes next to it. Keep the same X and width." },
    { key: "min", label: "Scale min", type: "number", def: 0, basic: true, hiddenWhen: linked },
    { key: "max", label: "Scale max", type: "number", def: 100, basic: true, hiddenWhen: linked },
    { key: "major", label: "Major ticks (count, ends included)", type: "number", def: 5, min: 2, max: 101, step: 1, basic: true },
    { key: "minor", label: "Minor ticks between two major", type: "number", def: 4, min: 0, max: 20, step: 1, basic: true },
    { key: "numbers", label: "Numbers", type: "enum", def: "major", options: [["major", "On the major ticks"], ["all", "On every tick"], ["none", "None"]], basic: true },
    { key: "orientation", label: "Orientation", type: "enum", def: "h", options: [["h", "Horizontal"], ["v", "Vertical"]], hiddenWhen: linked },
    { key: "side", label: "Ticks on the", type: "enum", def: "start", options: [["start", "Top / left side"], ["end", "Bottom / right side"]] },
    { key: "decimals", label: "Decimals", type: "number", def: 0, min: 0, max: 6 },
    { key: "line", label: "Show the base line", type: "bool", def: true },
    { key: "margin", label: "Space at each end (px)", type: "number", def: 16, min: 0, max: 500, hiddenWhen: linked },
    { key: "fontSize", label: "Font size", type: "number", def: 12, min: 6, max: 200 },
    { key: "color", label: "Colour", type: "color", def: "#111111" }
  ],
  propChanged(o, key, v, env) {
    turnWithOrientation(o, key, v);
    // linked: same orientation, next to it (below / right of the Slider's track), same X and width (Y and height)
    const t = key === "link" && v ? env.objById(v) : null;
    if (!t) return;
    const tp = t.props || {};
    const vertical = t.type === "slider" ? tp.orientation === "v" : tp.direction === "btt" || tp.direction === "ttb";
    const near = t.type === "slider" ? 0.5 : 1;   // Slider: the track is in the middle; Fill bar: its edge
    o.props = { ...o.props, side: "start", orientation: vertical ? "v" : "h" };
    const thick = Math.min(o.w, o.h);   // the Scale's thickness stays
    if (vertical) { o.y = t.y; o.h = t.h; o.w = Math.max(thick, 40); o.x = env.snap(t.x + t.w * near + (near < 1 ? 12 : 0)); }
    else { o.x = t.x; o.w = t.w; o.h = Math.max(thick, 30); o.y = env.snap(t.y + t.h * near + (near < 1 ? 12 : 0)); }
  },
  create(ctx) {
    const p = ctx.p, o = ctx.obj;
    const box = div("w hmi-scale" + (p.side === "end" ? " end" : ""), { color: p.color, fontSize: p.fontSize + "px" });
    const nMajor = Math.max(2, Math.min(101, Math.round(Number(p.major)) || 2));
    const nMinor = Math.max(0, Math.min(20, Math.round(Number(p.minor)) || 0));
    const steps = (nMajor - 1) * (nMinor + 1);
    let last = "";
    // a / b: px in from the start (left / bottom) and the end (right / top) of the Scale for the end ticks
    const build = () => {
      let lo = Number(p.min) || 0, hi = Number.isFinite(Number(p.max)) ? Number(p.max) : lo + 100;
      let vertical = p.orientation === "v", a = Math.max(0, Number(p.margin) || 0), b = a, reversed = false;
      const t = ctx.peer?.(p.link);
      if (t && t.obj.type === "slider") {
        lo = Number(t.p.min) || 0;
        const h = Number(t.p.max); hi = Number.isFinite(h) && h > lo ? h : lo + 100;
        vertical = t.p.orientation === "v";
        const input = t.box.querySelector("input");
        if (input && input.offsetWidth) {   // the thumb's centre: 10 px in from the track ends
          if (vertical) { b = input.offsetTop + 10; a = t.obj.h - (input.offsetTop + input.offsetHeight) + 10; }
          else { a = input.offsetLeft + 10; b = t.obj.w - (input.offsetLeft + input.offsetWidth) + 10; }
        } else a = b = 16;
      } else if (t && t.obj.type === "fillbar") {
        lo = Number(t.p.min) || 0;
        const h = Number(t.p.max); hi = Number.isFinite(h) && h !== lo ? h : lo + 100;
        vertical = t.p.direction === "btt" || t.p.direction === "ttb";
        reversed = t.p.direction === "rtl" || t.p.direction === "ttb";
        const fb = t.box.querySelector(".hmi-fill");
        a = b = fb ? fb.clientLeft : 0;   // inside the border
      }
      const key = [lo, hi, vertical, a, b, reversed].join();
      if (key === last) return;
      last = key;
      box.textContent = "";
      box.classList.toggle("vertical", vertical);
      const place = (e, f) => { e.style[vertical ? "bottom" : "left"] = `calc(${a}px + ${reversed ? 1 - f : f} * (100% - ${a + b}px))`; box.append(e); };
      if (p.line !== false) {
        const base = div("base");
        base.style[vertical ? "bottom" : "left"] = a + "px";
        base.style[vertical ? "top" : "right"] = b + "px";
        box.append(base);
      }
      for (let i = 0; i <= steps; i++) {
        const f = i / steps, major = i % (nMinor + 1) === 0;
        place(div("tick" + (major ? " major" : "")), f);
        if (p.numbers === "all" || (p.numbers !== "none" && major)) {
          const n = div("num");
          n.textContent = fmtNumber(lo + f * (hi - lo), p.decimals);
          place(n, f);
        }
      }
    };
    build();
    return { el: box, update() {}, relayout: build };
  }
});

registerWidget({
  type: "label", label: "Label", base: "Label", tagType: null,
  size: { w: 160, h: 32 },
  props: [
    { key: "text", label: "Text", type: "text", def: "Label", basic: true },
    { key: "fontSize", label: "Font size", type: "number", def: 18, min: 6, max: 300, basic: true },
    { key: "bold", label: "Bold", type: "bool", def: false },
    { key: "align", label: "Alignment", type: "enum", def: "left", options: ALIGN },
    { key: "textColor", label: "Text colour", type: "color", def: "#111111" },
    { key: "background", label: "Background", type: "color", def: null, allowNone: true }
  ],
  create(ctx) {
    const p = ctx.p;
    const box = div("w hmi-label", {
      fontSize: p.fontSize + "px", color: p.textColor, background: cssColor(p.background),
      fontWeight: p.bold ? "bold" : "normal",
      justifyContent: p.align === "left" ? "flex-start" : p.align === "center" ? "center" : "flex-end",
      textAlign: p.align
    });
    box.textContent = p.text;
    return { el: box, update() {} };
  }
});

registerWidget({
  type: "rect", label: "Rectangle", base: "Rect", tagType: null,
  size: { w: 200, h: 120 },
  props: [
    { key: "fill", label: "Fill colour", type: "color", def: "#e2e6ea", allowNone: true, basic: true },
    { key: "borderColor", label: "Border colour", type: "color", def: "#a0a5a9", basic: true },
    { key: "borderWidth", label: "Border width", type: "number", def: 1, min: 0, max: 50 },
    { key: "radius", label: "Corner radius", type: "number", def: 6, min: 0, max: 500 }
  ],
  create(ctx) {
    const p = ctx.p;
    const box = div("w hmi-rect", {
      background: cssColor(p.fill),
      border: `${Math.max(0, Number(p.borderWidth) || 0)}px solid ${p.borderColor}`,
      borderRadius: p.radius + "px"
    });
    return { el: box, update() {} };
  }
});

registerWidget({
  type: "image", label: "Image", base: "Image", tagType: null,
  size: { w: 160, h: 120 },
  props: [
    { key: "asset", label: "Picture", type: "asset", def: null, basic: true },
    { key: "fit", label: "Fit", type: "enum", def: "contain", basic: true,
      options: [["contain", "Contain (whole picture)"], ["cover", "Cover (cut the edges)"], ["fill", "Stretch"]] }
  ],
  create(ctx) {
    const p = ctx.p;
    const src = p.asset ? ctx.asset(p.asset) : null;
    if (!src) {
      const box = div("w hmi-image-empty");
      box.textContent = "Image: choose a picture";
      return { el: box, update() {} };
    }
    const img = document.createElement("img");
    img.className = "w hmi-image";
    img.draggable = false;
    img.src = src;
    img.style.objectFit = p.fit;
    return { el: img, update() {} };
  }
});
