// Colour button + popup for the HMI property panel: LEGO-like palette, recent colours,
// a HEX field (copy / paste), "Other..." = the browser's own picker (pipette...).
// colorButton(value, onPick) returns the swatch button; onPick("#rrggbb") is called once per choice.

// Common LEGO colours (Rebrickable / BrickLink RGB). Order = rows of the grid.
// Avoid giving meaning to pairs that colour-blind people mix up: red / green of the same
// lightness, light green / yellow, blue / purple, cyan / light grey.
export const LEGO_COLORS = [
  ["White", "#FFFFFF"], ["Light grey", "#A0A5A9"], ["Dark grey", "#6C6E68"], ["Black", "#05131D"],
  ["Red", "#C91A09"], ["Orange", "#FE8A18"], ["Yellow", "#F2CD37"], ["Tan", "#E4CD9E"],
  ["Light green", "#BBE90B"], ["Green", "#237841"], ["Cyan", "#36AEBF"], ["Light blue", "#9FC3E9"],
  ["Blue", "#0055BF"], ["Dark blue", "#0A3463"], ["Purple", "#81007B"], ["Violet", "#AC78BA"],
  ["Pink", "#E4ADC8"], ["Magenta", "#923978"], ["Brown", "#582A12"], ["Dark red", "#720E0F"]
];

const RECENT_KEY = "hmiRecentColors", RECENT_MAX = 8;
let popup = null;          // { el, anchor, close }
let nativeInput = null;    // shared <input type=color> for "Other..."

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const k in attrs) {
    const v = attrs[k];
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") e.className = v;
    else if (k === "style") Object.assign(e.style, v);
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "text") e.textContent = v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c)));
  return e;
}

// "#abc", "abc", "#aabbcc", "aabbcc", "rgb(1, 2, 3)" -> "#aabbcc", else null.
export function parseColor(s) {
  s = String(s ?? "").trim().toLowerCase();
  let m = s.match(/^#?([0-9a-f]{3})$/);
  if (m) return "#" + [...m[1]].map(c => c + c).join("");
  m = s.match(/^#?([0-9a-f]{6})$/);
  if (m) return "#" + m[1];
  m = s.match(/^rgba?\(\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})/);
  if (m && m.slice(1, 4).every(n => Number(n) <= 255)) return "#" + m.slice(1, 4).map(n => Number(n).toString(16).padStart(2, "0")).join("");
  return null;
}

function nameOf(c) {
  const f = LEGO_COLORS.find(([, x]) => x.toLowerCase() === c.toLowerCase());
  return f ? f[0] : "";
}

function recent() {
  try { const a = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]"); return Array.isArray(a) ? a.filter(parseColor).slice(0, RECENT_MAX) : []; }
  catch (e) { return []; }
}
function addRecent(c) {
  const list = [c, ...recent().filter(x => x.toLowerCase() !== c.toLowerCase())].slice(0, RECENT_MAX);
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(list)); } catch (e) {}
}

export function closeColorPopup() {
  if (!popup) return;
  const p = popup; popup = null;
  p.close();
}

export function colorButton(value, onPick, { title } = {}) {
  const b = el("button", { type: "button", class: "color-btn", title: title || "Colour: click to choose" });
  const show = v => { b.style.background = v; b.dataset.value = v; };
  show(parseColor(value) || "#ffffff");
  const pick = c => {
    c = parseColor(c);
    if (!c) return;
    addRecent(c);
    show(c);
    closeColorPopup();
    onPick(c);
  };
  b.addEventListener("click", e => {
    e.preventDefault();
    if (popup && popup.anchor === b) return closeColorPopup();   // click again = close
    closeColorPopup();
    openPopup(b, b.dataset.value, pick);
  });
  return b;
}

function swatch(name, c, pick, current, head) {
  const say = () => { head.textContent = name ? `${name}  ${c}` : c; };
  return el("button", { onmouseenter: say, onfocus: say, onmouseleave: () => { head.textContent = "Colour"; }, type: "button", class: "cp-sw" + (current && c.toLowerCase() === current.toLowerCase() ? " cur" : ""),
    title: name ? `${name} ${c}` : c, style: { background: c }, onclick: () => pick(c) });
}

function openPopup(anchor, current, pick) {
  const hex = el("input", { type: "text", class: "cp-hex", value: current, spellcheck: "false", maxlength: "24",
    title: "HEX colour: copy it, or paste / type one and press Enter" });
  const preview = el("span", { class: "cp-preview", style: { background: current } });
  hex.addEventListener("input", () => {
    const c = parseColor(hex.value);
    hex.classList.toggle("bad", !c && hex.value.trim() !== "");
    if (c) preview.style.background = c;
  });
  hex.addEventListener("keydown", e => {
    if (e.key === "Enter") { e.preventDefault(); const c = parseColor(hex.value); if (c) pick(c); else hex.classList.add("bad"); }
    else if (e.key === "Escape") { e.preventDefault(); closeColorPopup(); }
  });
  const rec = recent();
  const head = el("span", { class: "cp-name", text: "Colour" });
  const box = el("div", { class: "cp-popup", role: "dialog" },
    el("div", { class: "cp-head" }, head,
      el("button", { type: "button", class: "cp-x", title: "Close (Esc)", text: "✕", onclick: closeColorPopup })),
    el("div", { class: "cp-grid" }, LEGO_COLORS.map(([n, c]) => swatch(n, c, pick, current, head))),
    rec.length ? el("div", { class: "cp-label", text: "Recent" }) : null,
    rec.length ? el("div", { class: "cp-grid cp-recent" }, rec.map(c => swatch(nameOf(c), c, pick, current, head))) : null,
    el("div", { class: "cp-row" }, preview, hex,
      el("button", { type: "button", text: "OK", title: "Use this HEX colour", onclick: () => { const c = parseColor(hex.value); if (c) pick(c); else hex.classList.add("bad"); } })),
    el("button", { type: "button", class: "cp-other", text: "Other...", title: "The browser's colour picker (pipette, RGB / HSL)",
      onclick: () => {
        if (!nativeInput) {
          nativeInput = el("input", { type: "color", class: "cp-native", tabindex: "-1" });
          document.body.append(nativeInput);
        }
        const n = nativeInput;
        n.value = parseColor(hex.value) || current;
        n.onchange = () => pick(n.value);
        // place it under the swatch, so the browser opens its window there
        const r = anchor.getBoundingClientRect();
        Object.assign(n.style, { left: r.left + "px", top: r.bottom + "px" });
        closeColorPopup();
        try { n.showPicker(); } catch (e) { n.click(); }
      } }));
  document.body.append(box);
  place(box, anchor);

  const outside = e => { if (!box.contains(e.target) && e.target !== anchor) closeColorPopup(); };
  const onKey = e => { if (e.key === "Escape") { e.stopPropagation(); closeColorPopup(); } };
  const onScroll = e => { if (!box.contains(e.target)) closeColorPopup(); };
  document.addEventListener("pointerdown", outside, true);
  document.addEventListener("keydown", onKey, true);
  document.addEventListener("scroll", onScroll, true);
  window.addEventListener("resize", closeColorPopup);
  anchor.classList.add("open");
  popup = { el: box, anchor, close: () => {
    document.removeEventListener("pointerdown", outside, true);
    document.removeEventListener("keydown", onKey, true);
    document.removeEventListener("scroll", onScroll, true);
    window.removeEventListener("resize", closeColorPopup);
    anchor.classList.remove("open");
    box.remove();
  } };
}

function place(box, anchor) {
  const r = anchor.getBoundingClientRect(), bw = box.offsetWidth, bh = box.offsetHeight;
  const W = window.innerWidth, H = window.innerHeight;
  let x = Math.min(r.left, W - bw - 4), y = r.bottom + 4;
  if (y + bh > H - 4) y = Math.max(4, r.top - bh - 4);
  box.style.left = Math.max(4, x) + "px";
  box.style.top = y + "px";
}
