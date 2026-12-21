// Static widgets (no tag): Scale, Label, Rectangle, Image
import { registerWidget, cssColor, ALIGN, div, fmtNumber, turnWithOrientation } from "./registry.js";

// Scale (FTView's Scale): major / minor ticks and numbers, to put beside a Slider or a Fill bar.
// Same width as a Slider without "Show the value": the end ticks line up with the cursor at Min / Max.
registerWidget({
  type: "scale", label: "Scale", base: "Scale", tagType: null,
  size: { w: 260, h: 36 },
  props: [
    { key: "min", label: "Scale min", type: "number", def: 0, basic: true },
    { key: "max", label: "Scale max", type: "number", def: 100, basic: true },
    { key: "major", label: "Major ticks (count, ends included)", type: "number", def: 5, min: 2, max: 101, step: 1, basic: true },
    { key: "minor", label: "Minor ticks between two major", type: "number", def: 4, min: 0, max: 20, step: 1, basic: true },
    { key: "numbers", label: "Numbers", type: "enum", def: "major", options: [["major", "On the major ticks"], ["all", "On every tick"], ["none", "None"]], basic: true },
    { key: "orientation", label: "Orientation", type: "enum", def: "h", options: [["h", "Horizontal"], ["v", "Vertical"]] },
    { key: "side", label: "Ticks on the", type: "enum", def: "start", options: [["start", "Top / left side"], ["end", "Bottom / right side"]] },
    { key: "decimals", label: "Decimals", type: "number", def: 0, min: 0, max: 6 },
    { key: "line", label: "Show the base line", type: "bool", def: true },
    { key: "margin", label: "Space at each end (px)", type: "number", def: 16, min: 0, max: 500 },
    { key: "fontSize", label: "Font size", type: "number", def: 12, min: 6, max: 200 },
    { key: "color", label: "Colour", type: "color", def: "#111111" }
  ],
  propChanged: turnWithOrientation,
  create(ctx) {
    const p = ctx.p;
    const vertical = p.orientation === "v";
    const box = div("w hmi-scale" + (vertical ? " vertical" : "") + (p.side === "end" ? " end" : ""), { color: p.color, fontSize: p.fontSize + "px" });
    box.style.setProperty("--m", Math.max(0, Number(p.margin) || 0) + "px");
    const lo = Number(p.min) || 0, hi = Number.isFinite(Number(p.max)) ? Number(p.max) : lo + 100;
    const nMajor = Math.max(2, Math.min(101, Math.round(Number(p.major)) || 2));
    const nMinor = Math.max(0, Math.min(20, Math.round(Number(p.minor)) || 0));
    const steps = (nMajor - 1) * (nMinor + 1);
    const place = (e, f) => { e.style[vertical ? "bottom" : "left"] = `calc(var(--m) + ${f} * (100% - 2 * var(--m)))`; box.append(e); };
    if (p.line !== false) box.append(div("base"));
    for (let i = 0; i <= steps; i++) {
      const f = i / steps, major = i % (nMinor + 1) === 0;
      place(div("tick" + (major ? " major" : "")), f);
      if (p.numbers === "all" || (p.numbers !== "none" && major)) {
        const n = div("num");
        n.textContent = fmtNumber(lo + f * (hi - lo), p.decimals);
        place(n, f);
      }
    }
    return { el: box, update() {} };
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
