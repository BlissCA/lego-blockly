// Input widgets: Button, Slider, Numeric input
import { registerWidget, fmtNumber, truthy, cssColor, ALIGN, div, turnWithOrientation } from "./registry.js";

// ---------------- Button ----------------
registerWidget({
  type: "button", label: "Button", base: "Button", tagType: "boolean",
  size: { w: 140, h: 56 },
  props: [
    { key: "label", label: "Label", type: "text", def: "Button", basic: true },
    { key: "mode", label: "Mode", type: "enum", def: "push", basic: true,
      options: [["push", "Push (momentary)"], ["toggle", "On / Off (maintained)"]] },
    { key: "labelOn", label: "Label when on", type: "text", def: "" },
    { key: "colorOff", label: "Colour off", type: "color", def: "#e2e6ea" },
    { key: "colorOn", label: "Colour on", type: "color", def: "#2ecc40" },
    { key: "textColor", label: "Text colour", type: "color", def: "#111111" },
    { key: "fontSize", label: "Font size", type: "number", def: 18, min: 6, max: 200 },
    { key: "radius", label: "Corner radius", type: "number", def: 8, min: 0, max: 200 },
    { key: "action", label: "Action", type: "enum", def: "tag",
      options: [["tag", "Set its tag"], ["run", "Run program"], ["stop", "Stop program"]] }
  ],
  create(ctx) {
    const p = ctx.p;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "w hmi-button";
    Object.assign(b.style, { fontSize: p.fontSize + "px", borderRadius: p.radius + "px", color: p.textColor });
    let held = false;
    const isAction = p.action === "run" || p.action === "stop";
    if (isAction) b.classList.add(p.action === "stop" ? "action-stop" : "action-run");

    const show = () => {
      const on = isAction ? held : p.mode === "push" ? held || truthy(ctx.value()) : truthy(ctx.value());
      b.style.background = on ? p.colorOn : p.colorOff;
      b.textContent = on && p.labelOn ? p.labelOn : p.label;
      b.classList.toggle("on", on);
    };

    const down = e => {
      if (!ctx.isRun() || held) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      held = true;
      try { b.setPointerCapture(e.pointerId); } catch (err) {}
      if (!isAction && p.mode === "push") ctx.press();
      show();
    };
    const up = () => {
      if (!held) return;
      held = false;
      if (!isAction && p.mode === "push") ctx.release();
      show();
    };
    b.addEventListener("pointerdown", down);
    b.addEventListener("pointerup", up);
    b.addEventListener("pointercancel", up);
    b.addEventListener("lostpointercapture", up);
    // keyboard: Space / Enter
    b.addEventListener("keydown", e => {
      if (!ctx.isRun() || e.repeat || (e.key !== " " && e.key !== "Enter")) return;
      e.preventDefault();
      if (!isAction && p.mode === "push") { held = true; ctx.press(); show(); }
      else b.click();
    });
    b.addEventListener("keyup", e => { if ((e.key === " " || e.key === "Enter") && !isAction && p.mode === "push") up(); });
    b.addEventListener("click", () => {
      if (!ctx.isRun()) return;
      if (isAction) ctx.action(p.action);
      else if (p.mode === "toggle") ctx.set(!truthy(ctx.value()));
    });

    show();
    return { el: b, update: show, release: up };
  }
});

// ---------------- Slider ----------------
registerWidget({
  type: "slider", label: "Slider", base: "Slider", tagType: "number",
  size: { w: 260, h: 48 },
  props: [
    { key: "min", label: "Min", type: "number", def: 0, basic: true },
    { key: "max", label: "Max", type: "number", def: 100, basic: true },
    { key: "step", label: "Step", type: "number", def: 1, basic: true, min: 0 },
    { key: "orientation", label: "Orientation", type: "enum", def: "h", options: [["h", "Horizontal"], ["v", "Vertical"]] },
    { key: "fill", label: "Fill up to the cursor", type: "bool", def: true },
    { key: "fillFrom", label: "Fill from (value)", type: "number", def: 0 },
    { key: "fillMark", label: "Mark the Fill from point", type: "bool", def: true },
    { key: "showValue", label: "Show the value", type: "bool", def: true },
    { key: "decimals", label: "Decimals", type: "number", def: 0, min: 0, max: 6 },
    { key: "color", label: "Colour", type: "color", def: "#2f80ed" },
    { key: "fontSize", label: "Font size", type: "number", def: 16, min: 6, max: 200 },
    { key: "textColor", label: "Text colour", type: "color", def: "#111111" }
  ],
  propChanged: turnWithOrientation,
  create(ctx) {
    const p = ctx.p;
    const vertical = p.orientation === "v";
    const box = div("w hmi-slider" + (vertical ? " vertical" : "") + (p.fill === false ? " nofill" : ""));
    const input = document.createElement("input");
    input.type = "range";
    const lo = Number(p.min) || 0, hi = Number(p.max);
    input.min = String(lo);
    input.max = String(Number.isFinite(hi) && hi > lo ? hi : lo + 100);
    input.step = Number(p.step) > 0 ? String(p.step) : "any";
    // no value yet: at 0 (a new tag's value), not Chrome's default (50 clamped: Max for -7 ... 7)
    input.value = String(Math.max(Number(input.min), Math.min(Number(input.max), 0)));
    input.style.setProperty("--c", p.color);
    // fill between "Fill from" (0 by default; outside the range: the nearest end) and the cursor.
    // A position on the track = the thumb's centre: 10 px (thumb radius) in from each end.
    const min = Number(input.min), max = Number(input.max);
    const frac = v => Math.max(0, Math.min(1, (v - min) / (max - min)));
    const at = f => f <= 0 ? "0%" : f >= 1 ? "100%" : `calc(10px + ${f} * (100% - 20px))`;
    const from = frac(Number(p.fillFrom) || 0);
    if (p.fillMark !== false && from > 0 && from < 1) {
      box.classList.add("mark");
      input.style.setProperty("--mp", vertical ? `calc(100% - 9px - ${from} * (100% - 18px))` : `calc(9px + ${from} * (100% - 18px))`);   // in background-position, 100% = size - 2 px
    }
    const fillTo = () => {
      const f = frac(Number(input.value));
      input.style.setProperty("--a", at(Math.min(f, from)));
      input.style.setProperty("--b", at(Math.max(f, from)));
    };
    const txt = div("hmi-slider-value", { fontSize: p.fontSize + "px", color: p.textColor });
    box.append(input);
    if (p.showValue) box.append(txt);

    let dragging = false, sendTimer = null, lastSent = 0;
    const show = () => {
      const v = ctx.value();
      if (!dragging && v !== undefined) input.value = String(Number(v) || 0);
      fillTo();
      txt.textContent = fmtNumber(dragging ? Number(input.value) : v, p.decimals);
    };
    const sendNow = () => { clearTimeout(sendTimer); sendTimer = null; lastSent = performance.now(); ctx.set(Number(input.value)); };
    const end = () => { if (!dragging) return; dragging = false; sendNow(); show(); };
    input.addEventListener("pointerdown", () => {
      if (!ctx.isRun()) return;
      dragging = true;
      // released anywhere (outside the slider too)
      document.addEventListener("pointerup", end, { once: true });
      document.addEventListener("pointercancel", end, { once: true });
    });
    input.addEventListener("pointerup", end);
    input.addEventListener("pointercancel", end);
    input.addEventListener("lostpointercapture", end);
    input.addEventListener("input", () => {
      if (!ctx.isRun()) return;
      txt.textContent = fmtNumber(Number(input.value), p.decimals);
      fillTo();
      // about 20 values per second while dragging, the last one always
      const wait = 50 - (performance.now() - lastSent);
      if (wait <= 0) sendNow();
      else if (!sendTimer) sendTimer = setTimeout(sendNow, wait);
    });
    input.addEventListener("change", () => { if (ctx.isRun()) { sendNow(); dragging = false; show(); } });
    show();
    return { el: box, update: show, release: end };
  }
});

// ---------------- Numeric input ----------------
registerWidget({
  type: "numinput", label: "Numeric input", base: "Input", tagType: "number",
  size: { w: 140, h: 44 },
  props: [
    { key: "min", label: "Min", type: "number", def: "", allowEmpty: true, basic: true },
    { key: "max", label: "Max", type: "number", def: "", allowEmpty: true, basic: true },
    { key: "decimals", label: "Decimals", type: "number", def: 0, min: 0, max: 6, basic: true },
    { key: "step", label: "Step (arrow keys)", type: "number", def: 1, min: 0 },
    { key: "units", label: "Units", type: "text", def: "" },
    { key: "fontSize", label: "Font size", type: "number", def: 20, min: 6, max: 200 },
    { key: "align", label: "Alignment", type: "enum", def: "right", options: ALIGN },
    { key: "textColor", label: "Text colour", type: "color", def: "#111111" },
    { key: "background", label: "Background", type: "color", def: "#ffffff", allowNone: true }
  ],
  create(ctx) {
    const p = ctx.p;
    const box = div("w hmi-numinput", { fontSize: p.fontSize + "px", color: p.textColor, background: cssColor(p.background) });
    const input = document.createElement("input");
    input.type = "text";
    input.inputMode = "decimal";
    input.spellcheck = false;
    input.style.textAlign = p.align;
    box.append(input);
    if (p.units) { const u = div("hmi-units"); u.textContent = p.units; box.append(u); }

    let editing = false;
    const show = () => { if (!editing) input.value = fmtNumber(ctx.value(), p.decimals); };
    const lo = p.min === "" || p.min === null ? -Infinity : Number(p.min);
    const hi = p.max === "" || p.max === null ? Infinity : Number(p.max);
    const flash = () => { box.classList.remove("refused"); void box.offsetWidth; box.classList.add("refused"); };
    const commit = text => {
      const n = Number(String(text).trim().replace(",", "."));
      if (String(text).trim() === "" || !Number.isFinite(n) || n < lo || n > hi) { flash(); return false; }
      const d = Math.max(0, Math.round(Number(p.decimals) || 0));
      ctx.set(Number(n.toFixed(d)));
      return true;
    };
    input.addEventListener("focus", () => { if (ctx.isRun()) { editing = true; input.select(); } });
    input.addEventListener("blur", () => { editing = false; show(); });   // leaving without Enter = cancel
    input.addEventListener("keydown", e => {
      if (!ctx.isRun()) return;
      if (e.key === "Enter") { e.preventDefault(); if (commit(input.value)) { editing = false; input.blur(); } }
      else if (e.key === "Escape") { e.preventDefault(); editing = false; show(); input.blur(); }
      else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        e.preventDefault();
        const step = Number(p.step) || 1;
        const cur = Number(ctx.value()) || 0;
        const n = Math.min(hi, Math.max(lo, cur + (e.key === "ArrowUp" ? step : -step)));
        if (commit(String(n))) { input.value = fmtNumber(n, p.decimals); input.select(); }
      }
    });
    input.readOnly = !ctx.isRun();
    show();
    return { el: box, update: show, release: () => { if (editing) input.blur(); } };
  }
});
