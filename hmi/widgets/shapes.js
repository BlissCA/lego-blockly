// Static widgets (no tag): Label, Rectangle, Image
import { registerWidget, cssColor, ALIGN, div } from "./registry.js";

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
    { key: "fill", label: "Fill colour", type: "color", def: "#dfe6ee", allowNone: true, basic: true },
    { key: "borderColor", label: "Border colour", type: "color", def: "#7a8799", basic: true },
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
