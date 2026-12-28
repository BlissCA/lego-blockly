// Blockly is global (loaded from blockly.min.js)

registerFieldColour();

// Multi-line text field class, or null when the plugin (@blockly/field-multilineinput, see index.html) is not available.
// Looks in every place the plugin may expose itself; never throws. Checks hasItem() before getClass() because Blockly logs a
// console warning for every lookup of something that is not registered. A found class is cached.
function getMultilineFieldClass() {
  if (typeof getMultilineFieldClass.cache === "function") return getMultilineFieldClass.cache;
  const found = cls => (getMultilineFieldClass.cache = cls);
  try {
    if (typeof Blockly.FieldMultilineInput === "function") return found(Blockly.FieldMultilineInput);
    const FIELD = Blockly.registry?.Type?.FIELD;
    const fromRegistry = () => (Blockly.registry?.hasItem?.(FIELD, "field_multilinetext") ? Blockly.registry.getClass(FIELD, "field_multilinetext", false) : null);
    let cls = fromRegistry();
    if (typeof cls === "function") return found(cls);
    // the plugin's UMD global: a namespace object (BlocklyFieldMultilineinput...) or a bare registerFieldMultilineInput function
    if (typeof registerFieldMultilineInput === "function") registerFieldMultilineInput();
    for (const k of Object.keys(window)) {
      if (!/^BlocklyField.*Multiline/i.test(k)) continue;
      const m = window[k];
      if (typeof m?.registerFieldMultilineInput === "function") m.registerFieldMultilineInput();
      if (typeof m?.FieldMultilineInput === "function") return found(m.FieldMultilineInput);
    }
    cls = fromRegistry();
    if (typeof cls === "function") return found(cls);
  } catch (e) { console.warn("Multiline text field not available:", e); }
  return null;
}

class FieldInteractiveButton extends Blockly.FieldTextInput {
  static TYPE = 'field_interactive_button';
  static SERIALIZABLE = true;

  constructor(text = "Click me") {
    super(text);
    this.EDITABLE = false;
  }

  static fromJson(options) {
    return new FieldInteractiveButton(options.text);
  }

  initView() {
    super.initView();   // ⭐ IMPORTANT — gives us this.clickTarget_

    const group = Blockly.utils.dom.createSvgElement('g', {}, this.fieldGroup_);

    this.rect_ = Blockly.utils.dom.createSvgElement('rect', {
      rx: 6,
      ry: 6,
      fill: '#F4D800',
      stroke: '#C4A000',
      'stroke-width': 1
    }, group);

    this.textElement_ = Blockly.utils.dom.createSvgElement('text', {
      'class': 'blocklyText',
      x: 0,
      y: 0,
      'dominant-baseline': 'middle',
      'text-anchor': 'middle'
    }, group);

    this.textElement_.textContent = this.getValue();
    this.textElement_.style.fill = '#000';

    group.style.cursor = 'pointer';
    this.group_ = group;

    // ⭐ Correct way to attach interactive field events
    Blockly.browserEvents.conditionalBind(
      this.group_,
      "pointerdown",
      this,
      this.onClick_
    );
  }

  render_() {
    const paddingX = 10;
    const paddingY = 6;

    const textWidth = Blockly.utils.dom.getTextWidth(this.textElement_);
    const textHeight = 16;

    const width = textWidth + paddingX * 2;
    const height = textHeight + paddingY * 2;

    this.rect_.setAttribute('width', width);
    this.rect_.setAttribute('height', height);

    this.textElement_.setAttribute('x', width / 2);
    this.textElement_.setAttribute('y', height / 2 + 1);

    this.size_.width = width;
    this.size_.height = height;
  }

  setValue(newValue) {
    super.setValue(newValue);

    if (this.textElement_) {
      this.textElement_.textContent = newValue;
    }

    this.forceRerender();
  }

  onClick_(e) {
    e.preventDefault();
    e.stopPropagation();

    const block = this.getSourceBlock();
    if (!block) return;

    window.BlocklyButtonEvents[block.id] = true;
  }

  showEditor_() {
    return; // disable text editor
  }

  isClickable_() {
    return false;
  }

  isEditable() {
    return false;
  }
}

Blockly.fieldRegistry.register('field_interactive_button', FieldInteractiveButton);

window.BlocklyButtonEvents = {};


Blockly.Extensions.register('lego_button_event_edit', function() {
  const wrap = this.getInput('EDIT_WRAP');
  const buttonField = this.getField('BTN');

  const pencil = new Blockly.FieldImage(
    "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iMTIiIHZpZXdCb3g9IjAgMCAxMiAxMiIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cGF0aCBkPSJNOC4zMzMzIDJMMTAgMy42NjY2N0wzLjY2NjY3IDEwSDIgVjguMzMzMzNMOCAyWiIgc3Ryb2tlPSIjZmZmIiBzdHJva2Utd2lkdGg9IjIiLz48L3N2Zz4=",
    12, 12, "*"
  );

  wrap.appendField(pencil, "EDIT");

  // Wait for SVG to exist
  setTimeout(() => {
    const svg = pencil.getSvgRoot();
    if (!svg) return;

    svg.style.cursor = "pointer";

    svg.addEventListener("click", () => {
      // --- Simple HTML overlay editor (no WidgetDiv) ---

      const overlay = document.createElement("div");
      overlay.style.position = "fixed";
      overlay.style.top = "0";
      overlay.style.left = "0";
      overlay.style.width = "100%";
      overlay.style.height = "100%";
      overlay.style.background = "rgba(0,0,0,0.2)";
      overlay.style.display = "flex";
      overlay.style.alignItems = "center";
      overlay.style.justifyContent = "center";
      overlay.style.zIndex = "9999";

      const panel = document.createElement("div");
      panel.style.background = "#fff";
      panel.style.padding = "8px 12px";
      panel.style.borderRadius = "4px";
      panel.style.boxShadow = "0 2px 6px rgba(0,0,0,0.3)";
      panel.style.display = "flex";
      panel.style.gap = "8px";
      panel.style.alignItems = "center";

      const label = document.createElement("span");
      label.textContent = "Button label:";
      label.style.fontFamily = "sans-serif";
      label.style.fontSize = "13px";

      const input = document.createElement("input");
      input.type = "text";
      input.value = buttonField.getValue();
      input.style.fontSize = "13px";
      input.style.padding = "3px 5px";
      input.style.minWidth = "140px";

      panel.appendChild(label);
      panel.appendChild(input);
      overlay.appendChild(panel);
      document.body.appendChild(overlay);

      input.focus();
      input.select();

      let closed = false;

      const close = () => {
        if (closed) return;
        closed = true;
        overlay.remove();
      };

      const apply = () => {
        buttonField.setValue(input.value);
        close();
      };

      // Enter = apply
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") apply();
        if (e.key === "Escape") close();
      });

      // Clicking outside = close
      overlay.addEventListener("mousedown", (e) => {
        if (!panel.contains(e.target)) close();
      });
    });

  });
});

const counterMutator = {
  autoReset: true,

  // Save mutation to XML
  mutationToDom: function() {
    const container = document.createElement("mutation");
    container.setAttribute("autoreset", this.autoReset ? "true" : "false");
    return container;
  },

  // Load mutation from XML
  domToMutation: function(xmlElement) {
    const val = xmlElement.getAttribute("autoreset");
    this.autoReset = (val !== "false"); // default true
  },

  // Save to JSON (Blockly 12+)
  saveExtraState: function() {
    return { autoreset: this.autoReset };
  },

  // Load from JSON
  loadExtraState: function(state) {
    this.autoReset = state.autoreset !== false;
  },

  // Build mutator UI
  decompose: function(workspace) {
    const containerBlock = workspace.newBlock("counter_mutator_container");
    containerBlock.initSvg();
    containerBlock.render();

    containerBlock.getField("AUTORESET")
      .setValue(this.autoReset ? "TRUE" : "FALSE");

    return containerBlock;
  },

  // Apply mutator UI changes
  compose: function(containerBlock) {
    this.autoReset =
      containerBlock.getField("AUTORESET").getValue() === "TRUE";
  }
};

Blockly.Extensions.registerMutator(
  "counter_mutator",
  counterMutator,
  null,
  []
);


const interactiveValueMutator = {

  mode: "NUMBER",
  options: ["A", "B", "C"],

  mutationToDom: function() {
    const container = document.createElement("mutation");
    container.setAttribute("mode", this.mode);
    container.setAttribute("options", this.options.join(","));
    return container;
  },

  domToMutation: function(xmlElement) {
    this.mode = xmlElement.getAttribute("mode") || "NUMBER";
    const opt = xmlElement.getAttribute("options");
    this.options = opt ? opt.split(",").map(s => s.trim()).filter(Boolean) : ["A","B","C"];
    this.updateShape_();
  },

  saveExtraState: function() {
    return { mode: this.mode, options: this.options };
  },

  loadExtraState: function(state) {
    this.mode = state.mode || "NUMBER";
    this.options = (state.options || ["A","B","C"]).map(s => s.trim()).filter(Boolean);
    this.updateShape_();
  },

  decompose: function(workspace) {
    const containerBlock = workspace.newBlock("interactive_value_mutator_container");
    containerBlock.initSvg();

    containerBlock.getField("MODE").setValue(this.mode);

    // Add OPTIONS row dynamically
    const optionsRow = containerBlock.appendDummyInput("OPTIONS_ROW")
      .appendField("Options (comma separated)")
      .appendField(new Blockly.FieldTextInput(this.options.join(",")), "OPTIONS");

    optionsRow.setVisible(this.mode === "DROPDOWN");

    containerBlock.render();
    return containerBlock;
  },

  compose: function(containerBlock) {
    this.mode = containerBlock.getField("MODE").getValue();

    const optionsField = containerBlock.getField("OPTIONS");
    if (optionsField) {
      this.options = optionsField.getValue()
        .split(",")
        .map(s => s.trim())
        .filter(Boolean);
    }

    const optionsRow = containerBlock.getInput("OPTIONS_ROW");
    if (optionsRow) {
      optionsRow.setVisible(this.mode === "DROPDOWN");
      containerBlock.render();
    }

    this.updateShape_();
  },

  updateShape_: function() {
    if (this.getInput("VALUE_INPUT")) {
      this.removeInput("VALUE_INPUT");
    }
    this.appendDummyInput("VALUE_INPUT");

    // Ensure we have a committedValue per block
    if (this.committedValue === undefined) {
      if (this.mode === "NUMBER") this.committedValue = 0;
      else if (this.mode === "TEXT") this.committedValue = "text";
      else if (this.mode === "DROPDOWN") this.committedValue = this.options[0] || "";
    }

    switch (this.mode) {

      case "NUMBER": {
        const field = new Blockly.FieldNumber(this.committedValue || 0);
        field.onFinishEditing_ = function(finalValue) {
          const block = this.getSourceBlock();
          if (block) block.committedValue = finalValue;
        };
        this.getInput("VALUE_INPUT").appendField(field, "VALUE");
        this.setOutput(true, "Number");
        this.setFieldValue("Number", "VALUE_LABEL");
        break;
      }

      case "TEXT": {
        const field = new Blockly.FieldTextInput(this.committedValue || "text");
        field.onFinishEditing_ = function(finalValue) {
          const block = this.getSourceBlock();
          if (block) block.committedValue = finalValue;
        };
        this.getInput("VALUE_INPUT").appendField(field, "VALUE");
        this.setOutput(true, "String");
        this.setFieldValue("Text", "VALUE_LABEL");
        break;
      }

      case "BOOLEAN": {
        const field = new Blockly.FieldCheckbox(
          this.committedValue === "FALSE" ? "FALSE" : "TRUE"
        );
        field.setValidator(function(newValue) {
          const block = this.getSourceBlock();
          if (block) block.committedValue = newValue;
          return newValue;
        });
        this.getInput("VALUE_INPUT").appendField(field, "VALUE");
        this.setOutput(true, "Boolean");
        this.setFieldValue("Boolean", "VALUE_LABEL");
        break;
      }

      case "DROPDOWN": {
        const opts = this.options.map(o => [o, o]);
        const field = new Blockly.FieldDropdown(opts, function(newValue) {
          const block = this.getSourceBlock();
          if (block) block.committedValue = newValue;
          return newValue;
        });
        // Initialize dropdown to committedValue if possible
        if (this.committedValue && this.options.includes(this.committedValue)) {
          field.setValue(this.committedValue);
        }
        this.getInput("VALUE_INPUT").appendField(field, "VALUE");
        this.setOutput(true, null);
        this.setFieldValue("Choice", "VALUE_LABEL");
        break;
      }
    }
  }

};

Blockly.Extensions.registerMutator(
  "interactive_value_mutator",
  interactiveValueMutator,
  null,
  []
);



class FieldSlider extends Blockly.FieldNumber {

  showEditor_() {
    const block = this.getSourceBlock();
    const min = block.min ?? 0;
    const max = block.max ?? 100;
    const step = block.step ?? 1;

    // Popup container
    const div = document.createElement("div");
    div.style.position = "absolute";
    div.style.background = "white";
    div.style.border = "1px solid #ccc";
    div.style.padding = "8px";
    div.style.borderRadius = "6px";
    div.style.boxShadow = "0 2px 6px rgba(0,0,0,0.2)";
    div.style.zIndex = 9999;

    // Position near block
    const rect = this.getClickTarget_().getBoundingClientRect();
    div.style.left = rect.left + "px";
    div.style.top = (rect.bottom + 4) + "px";

    // Value label
    const valueLabel = document.createElement("div");
    valueLabel.textContent = "Value: " + block.value;
    valueLabel.style.marginBottom = "6px";
    div.appendChild(valueLabel);

    // Slider
    const slider = document.createElement("input");
    slider.type = "range";
    slider.min = min;
    slider.max = max;
    slider.step = step;
    slider.value = block.value;
    slider.style.width = "200px";
    div.appendChild(slider);

    // Min/Max labels
    const mm = document.createElement("div");
    mm.textContent = `Min: ${min}    Max: ${max}`;
    mm.style.marginTop = "6px";
    div.appendChild(mm);

    // Live update
    slider.addEventListener("input", () => {
      const v = Number(slider.value);
      block.value = v;
      block.setFieldValue(String(v), "SLIDER");
      valueLabel.textContent = "Value: " + v;
    });

    // --- Close logic ---

    let isClosed = false;
    const workspaceSvg = block.workspace.getParentSvg();

    const close = (event) => {
      if (isClosed) return;

      // Ignore clicks inside popup
      if (div.contains(event.target)) return;

      isClosed = true;

      if (div.parentNode) {
        div.parentNode.removeChild(div);
      }

      document.removeEventListener("pointerdown", close, true);
      workspaceSvg.removeEventListener("pointerdown", close, true);
    };

    // Capture phase so Blockly can't swallow the event
    document.addEventListener("pointerdown", close, true);
    workspaceSvg.addEventListener("pointerdown", close, true);

    document.body.appendChild(div);
  }
}


const interactiveSliderMutator = {

  min: 0,
  max: 100,
  step: 1,
  value: 0,

  mutationToDom: function() {
    const container = document.createElement("mutation");
    container.setAttribute("min", this.min);
    container.setAttribute("max", this.max);
    container.setAttribute("step", this.step);
    container.setAttribute("value", this.value);
    return container;
  },

  domToMutation: function(xml) {
    this.min = Number(xml.getAttribute("min")) || 0;
    this.max = Number(xml.getAttribute("max")) || 100;
    this.step = Number(xml.getAttribute("step")) || 1;
    this.value = Number(xml.getAttribute("value")) || 0;
    this.updateShape_();
  },

  saveExtraState: function() {
    return {
      min: this.min,
      max: this.max,
      step: this.step,
      value: this.value
    };
  },

  loadExtraState: function(state) {
    this.min = state.min ?? 0;
    this.max = state.max ?? 100;
    this.step = state.step ?? 1;
    this.value = state.value ?? 0;
    this.updateShape_();
  },

  decompose: function(ws) {
    const block = ws.newBlock("interactive_slider_mutator_container");
    block.initSvg();

    block.getField("MIN").setValue(this.min);
    block.getField("MAX").setValue(this.max);
    block.getField("STEP").setValue(this.step);

    block.render();
    return block;
  },

  compose: function(containerBlock) {
    this.min = Number(containerBlock.getField("MIN").getValue());
    this.max = Number(containerBlock.getField("MAX").getValue());
    this.step = Number(containerBlock.getField("STEP").getValue());

    // Clamp current value
    this.value = Math.min(this.max, Math.max(this.min, this.value));

    this.updateShape_();
  },

  updateShape_: function() {
   // Replace label with slider field
    if (this.getField("SLIDER")) {
      this.removeInput("SLIDER_INPUT");
    }

    const input = this.appendDummyInput("SLIDER_INPUT");
    input.appendField(new FieldSlider(this.value), "SLIDER");
  }

};

Blockly.Extensions.registerMutator(
  "interactive_slider_mutator",
  interactiveSliderMutator,
  null,
  []
);


// ---------------- RGB SLIDER FIELD ----------------
class FieldRGBSlider extends Blockly.Field {
  constructor(r = 255, g = 255, b = 255) {
    // We store the value as a string "r,g,b"
    super(`${r},${g},${b}`);
    this.value_ = { r: Number(r), g: Number(g), b: Number(b) };
  }

  static fromJson(options) {
    return new FieldRGBSlider(
      options['r'] !== undefined ? options['r'] : 255,
      options['g'] !== undefined ? options['g'] : 255,
      options['b'] !== undefined ? options['b'] : 255
    );
  }

  // Tells Blockly 12 this field has state to save
  isSerializable() { return true; }
  saveState() { return this.getValue(); }
  loadState(state) { this.setValue(state); }

  // Reserves space on the block
  updateSize_() {
    this.size_.width = 30;
    this.size_.height = 18;
  }

  // Return the value as a string "r,g,b" so that applyColour() gets the right format
  getValue() {
    if (this.value_) {
      return `${this.value_.r},${this.value_.g},${this.value_.b}`;
    }
    return super.getValue();
  }

  // FIX: This is the official hook for styling fields in v12.
  // This is called EVERY time the block re-renders.
  applyColour() {
    if (!this.sourceBlock_ || !this.fieldGroup_) return;

    // We create or update our own color box that stays ON TOP of everything
    // If the field's SVG group was recreated by Blockly (re-render), our
    // previous previewRect_ may have been detached. Recreate it when missing
    // or when it's not a child of the current fieldGroup_.
    if (!this.previewRect_ || this.previewRect_.parentNode !== this.fieldGroup_) {
      // If an old rect exists, try to remove it
      try {
        if (this.previewRect_ && this.previewRect_.parentNode) {
          this.previewRect_.parentNode.removeChild(this.previewRect_);
        }
      } catch (e) {
        // ignore
      }

      this.previewRect_ = Blockly.utils.dom.createSvgElement('rect', {
        'height': '14',
        'width': '26',
        'rx': '3', 'ry': '3',
        'stroke': '#444',
        'stroke-width': '1',
        'y': '2' // Slight offset to look centered
      }, this.fieldGroup_);
    }

    const color = `rgb(${this.getValue()})`;
    // Ensure the visible fill is applied both as an attribute and a CSS style.
    // Some Blockly themes or re-renders may override CSS but setting the
    // attribute is more robust — do both and enforce opacity.
    try {
      this.previewRect_.setAttribute('fill', color);
      this.previewRect_.setAttribute('fill-opacity', '1');
    } catch (e) {}
    // Also set inline style with !important to override theme rules
    this.previewRect_.style.setProperty('fill', color, 'important');
    this.previewRect_.style.setProperty('fill-opacity', '1', 'important');
  }

  // Runs when block is created
  initView() {
    // We call applyColour immediately to draw our box
    this.applyColour();
  }

  // Handles value changes
  doValueUpdate_(newValue) {
    if (!newValue || typeof newValue !== 'string') return this.getValue();
    const parts = newValue.split(',');
    if (parts.length === 3) {
      this.value_ = {
        r: Math.max(0, Math.min(255, parseInt(parts[0]) || 0)),
        g: Math.max(0, Math.min(255, parseInt(parts[1]) || 0)),
        b: Math.max(0, Math.min(255, parseInt(parts[2]) || 0))
      };
      
      // Update our custom box
      this.applyColour();
      return `${this.value_.r},${this.value_.g},${this.value_.b}`;
    }
    return this.getValue();
  }

  showEditor_() {
    const div = Blockly.DropDownDiv.getContentDiv();
    const { r, g, b } = this.value_;

    div.innerHTML = `
      <div style="padding:10px; display:flex; flex-direction:column; gap:8px; min-width:170px; background:white; border-radius:4px; box-shadow: 0 2px 6px rgba(0,0,0,0.3);">
        <div style="display:flex; align-items:center; gap:8px;">
          <label style="font:bold 11px sans-serif; width:12px; color:#333;">R</label>
          <input type="range" id="sR" min="0" max="255" value="${r}" style="flex-grow:1; cursor:pointer;">
          <span id="sRValue" style="min-width:32px; text-align:right; font:11px sans-serif; color:#333;">${r}</span>
        </div>
        <div style="display:flex; align-items:center; gap:8px;">
          <label style="font:bold 11px sans-serif; width:12px; color:#333;">G</label>
          <input type="range" id="sG" min="0" max="255" value="${g}" style="flex-grow:1; cursor:pointer;">
          <span id="sGValue" style="min-width:32px; text-align:right; font:11px sans-serif; color:#333;">${g}</span>
        </div>
        <div style="display:flex; align-items:center; gap:8px;">
          <label style="font:bold 11px sans-serif; width:12px; color:#333;">B</label>
          <input type="range" id="sB" min="0" max="255" value="${b}" style="flex-grow:1; cursor:pointer;">
          <span id="sBValue" style="min-width:32px; text-align:right; font:11px sans-serif; color:#333;">${b}</span>
        </div>
        <div id="rgbPreview" style="height:12px; border:1px solid #999; border-radius:3px; background:rgb(${r},${g},${b})"></div>
      </div>
    `;

    const update = () => {
      const rv = document.getElementById('sR').value;
      const gv = document.getElementById('sG').value;
      const bv = document.getElementById('sB').value;

      document.getElementById('sRValue').textContent = rv;
      document.getElementById('sGValue').textContent = gv;
      document.getElementById('sBValue').textContent = bv;
      document.getElementById('rgbPreview').style.background = `rgb(${rv},${gv},${bv})`;

      // Update field value
      this.setValue(`${rv},${gv},${bv}`);

      // CRITICAL: Force a visual refresh
      this.applyColour();
      if (this.getSourceBlock()) {
        this.getSourceBlock().render();
      }
    };

    div.querySelectorAll('input').forEach(i => i.addEventListener('input', update));
    Blockly.DropDownDiv.setColour('#ffffff', '#bbb');
    Blockly.DropDownDiv.showPositionedByField(this);
  }
}

// Ensure the field is recognized as serializable in UMD
FieldRGBSlider.prototype.SERIALIZABLE = true;
Blockly.fieldRegistry.register('field_rgb_slider', FieldRGBSlider);




// ---------------- DEVICE DROPDOWNS ----------------

// Device dropdown options: the connected devices of the family, plus the name the block already has
// (or is being given by a loaded project / paste / undo), even if that device is not connected now.
// Without it, a project loaded before connecting its devices lost every device name ("No LPF2").
function deviceOptions(field, list, emptyLabel) {
  const opts = list.map(d => [d.name, d.name]);
  for (const v of [field?._wantedDevice, field?.getValue?.()]) {
    if (typeof v === "string" && v && v !== "NONE" && !opts.some(o => o[1] === v)) opts.push([v, v]);
  }
  return opts.length ? opts : [[emptyLabel, 'NONE']];
}
window.deviceOptions = deviceOptions;   // gamepad_blocks.js

// Blockly checks a new dropdown value against options it built (and cached) when the block was created,
// before the value was known. For device dropdowns, rebuild them with the wanted value first.
(function keepSavedDeviceNames() {
  const proto = Blockly.FieldDropdown?.prototype;
  if (!proto || proto._keepsSavedDevices) return;
  const validate = proto.doClassValidation_;
  proto.doClassValidation_ = function (value) {
    if (!this.menuGenerator_?.isDeviceDropdown) return validate.call(this, value);
    this._wantedDevice = value;
    this.generatedOptions = null;
    try { return validate.call(this, value); }
    finally { this._wantedDevice = undefined; }
  };
  proto._keepsSavedDevices = true;
})();

// All devices (if you still need it somewhere)
function getDeviceDropdown() {
  const devices = window.deviceManager?.listedDevices?.() || [];
  return deviceOptions(this, devices, 'No devices');
}

// Only LEGO Interface A devices
function getLegoADropdown() {
  const devices = window.deviceManager?.listedDevices?.() || [];
  const list = devices.filter(d => d.name.startsWith("LegoA"));

  return deviceOptions(this, list, 'No Lego A');
}

// Only LEGO Interface B devices
function getLegoBDropdown() {
  const devices = window.deviceManager?.listedDevices?.() || [];
  const list = devices.filter(d => d.name.startsWith("LegoB"));

  return deviceOptions(this, list, 'No Lego B');
}

// RCX (Serial or USB) devices with RCX Bricks Detected
function getRcxDropdown() {
  const devices = window.deviceManager?.listedDevices?.() || [];

  // Accept "Rcx" and "CM" prefixes, but exclude "RcxTw"
  const list = devices.filter(d =>
    (d.name.startsWith("Rcx") || d.name.startsWith("CM")) &&
    !d.name.startsWith("RcxTw")
  );

  return deviceOptions(this, list, 'No RCX/CM');
}

// RCX (Serial or USB) devices
function getRcxTwDropdown() {
  const devices = window.deviceManager?.listedDevices?.() || [];

  // Accept both "Rcx" and "RcxTw" prefixes
  const list = devices.filter(d =>
    d.name.startsWith("Rcx") ||
    d.name.startsWith("RcxTw")
  );

  return deviceOptions(this, list, 'No RCX IR');
}

// CyberMaster devices
function getCMDropdown() {
  const devices = window.deviceManager?.listedDevices?.() || [];

  // Accept both "Rcx" and "CM" prefixes
  const list = devices.filter(d => d.name.startsWith("CM"));

  return deviceOptions(this, list, 'No CyberMaster');
}

// NXT devices
function getNxtDropdown() {
  const devices = window.deviceManager?.listedDevices?.() || [];
  const list = devices.filter(d => d.name.startsWith("Nxt"));

  return deviceOptions(this, list, 'No NXT');
}

// Only WeDo 1.0 devices
function getWedo1Dropdown() {
  const devices = window.deviceManager?.listedDevices?.() || [];
  const list = devices.filter(d => d.name.startsWith("WD1_"));

  return deviceOptions(this, list, 'No WeDo 1.0');
}

// Only VLL devices
function getVLLDropdown() {
  const devices = window.deviceManager?.listedDevices?.() || [];
  const list = devices.filter(d => d.name.startsWith("VLL"));

  return deviceOptions(this, list, 'No VLL');
}

// Only LEGO LPF2 devices
function getLPF2Dropdown() {
  const devices = window.deviceManager?.listedDevices?.() || [];
  const list = devices.filter(d => d.constructor.name === "LegoLPF2");

  return deviceOptions(this, list, 'No LPF2');
}

// Only LEGO SPIKE (LegoSpike3) hubs
function getSpike3Dropdown() {
  const devices = window.deviceManager?.listedDevices?.() || [];
  const list = devices.filter(d => d.constructor.name === "LegoSpike3");

  return deviceOptions(this, list, 'No SPIKE');
}

// LPF2 Technic Move devices only
function getTechnicMoveDropdown() {
  const devices = window.deviceManager?.listedDevices?.() || [];
  const list = devices.filter(d => d.namePrefix==="TechM");

  return deviceOptions(this, list, 'No Technic Move');
}

// Only LEGO Super Mario figures (LPF2 driver: Mario / Luigi / Peach)
function getMarioDropdown() {
  const devices = window.deviceManager?.listedDevices?.() || [];
  const list = devices.filter(d => d.constructor.name === "LegoLPF2" && ["Mario", "Luigi", "Peach"].includes(d.namePrefix));

  return deviceOptions(this, list, 'No Mario');
}

// Only LEGO WeDo 2.0 devices
function getWeDo2Dropdown() {
  const devices = window.deviceManager?.listedDevices?.() || [];
  const list = devices.filter(d => d.constructor.name === "LegoWeDo2");

  return deviceOptions(this, list, 'No WeDo 2.0');
}

// Only LEGO Toy Pad devices
function getTPadDropdown() {
  const devices = window.deviceManager?.listedDevices?.() || [];
  const list = devices.filter(d => d.constructor.name === "LegoToyPad");

  return deviceOptions(this, list, 'No ToyPad');
}

// Only SBrick devices
function getSBrickDropdown() {
  const devices = window.deviceManager?.listedDevices?.() || [];
  const list = devices.filter(d => d.constructor.name === "SBrick");

  return deviceOptions(this, list, 'No SBrick');
}

// Only LEGO PF IR devices
function getLegoPFIRDropdown() {
  const devices = window.deviceManager?.listedDevices?.() || [];
  const list = devices.filter(d => d.name.startsWith("PFIR"));

  return deviceOptions(this, list, 'No Lego PF IR');
}

// Only Circuit Cubes ESP32 devices
function getCCubesESP32Dropdown() {
  const devices = window.deviceManager?.listedDevices?.() || [];
  const list = devices.filter(d => d.name.startsWith("Cubesp"));

  return deviceOptions(this, list, 'No Cube');
}

// Only ESP32io boards
function getESP32ioDropdown() {
  const devices = window.deviceManager?.listedDevices?.() || [];
  const list = devices.filter(d => d.constructor.name === "ESP32io");

  return deviceOptions(this, list, 'No ESP32io');
}

// Any device, for the generic blocks (device ... is optional / connected?): the connected devices,
// the device names the program's blocks use, the block's own name, and "other name..." to type any name.
const DEVICE_OTHER = "__OTHER__";
function getAnyDeviceDropdown() {
  const names = new Set((window.deviceManager?.listedDevices?.() || []).map(d => d.name));
  const workspaces = new Set([this?.getSourceBlock?.()?.workspace, Blockly.getMainWorkspace?.()]);
  for (const ws of workspaces) {
    for (const b of ws?.getAllBlocks?.(false) || []) {
      for (const input of b.inputList) {
        for (const f of input.fieldRow) {
          if (f === this || !f.menuGenerator_?.isDeviceDropdown) continue;
          const v = f.getValue();
          if (typeof v === "string" && v && v !== "NONE" && v !== DEVICE_OTHER) names.add(v);
        }
      }
    }
  }
  const opts = deviceOptions(this, [...names].sort().map(name => ({ name })), "No devices");
  return [...opts.filter(o => o[1] !== DEVICE_OTHER), ["other name...", DEVICE_OTHER]];
}

// "other name...": ask for the name, keep whatever is typed
if (!Blockly.Extensions.isRegistered("device_name_other")) {
  Blockly.Extensions.register("device_name_other", function () {
    this.getField("NAME")?.setValidator(function (value) {
      if (value !== DEVICE_OTHER) return value;
      const field = this;
      const current = field.getValue();
      Blockly.dialog.prompt("Device name (as shown in the Devices panel):",
        current && current !== "NONE" && current !== DEVICE_OTHER ? current : "", name => {
          name = String(name ?? "").trim();
          if (name) field.setValue(name);
        });
      return null;   // keep the current value until a name is typed
    });
  });
}

// Device dropdowns keep a saved device name (see deviceOptions)
getAnyDeviceDropdown.isDeviceDropdown = true;
getDeviceDropdown.isDeviceDropdown = true;
getLegoADropdown.isDeviceDropdown = true;
getLegoBDropdown.isDeviceDropdown = true;
getRcxDropdown.isDeviceDropdown = true;
getRcxTwDropdown.isDeviceDropdown = true;
getCMDropdown.isDeviceDropdown = true;
getNxtDropdown.isDeviceDropdown = true;
getWedo1Dropdown.isDeviceDropdown = true;
getVLLDropdown.isDeviceDropdown = true;
getLPF2Dropdown.isDeviceDropdown = true;
getSpike3Dropdown.isDeviceDropdown = true;
getTechnicMoveDropdown.isDeviceDropdown = true;
getMarioDropdown.isDeviceDropdown = true;
getWeDo2Dropdown.isDeviceDropdown = true;
getTPadDropdown.isDeviceDropdown = true;
getSBrickDropdown.isDeviceDropdown = true;
getLegoPFIRDropdown.isDeviceDropdown = true;
getCCubesESP32Dropdown.isDeviceDropdown = true;
getESP32ioDropdown.isDeviceDropdown = true;

// ESP-WROOM-32 pins, same list as PIN_CAPS in SketchArduino/ESP32io/ESP32io.ino
// (I input, O output, A analog in, D DAC, P internal pull-up/down)
const ESP32IO_PINS_WROOM32 = [
  [4, "IOP"], [13, "IOP"], [14, "IOP"], [16, "IOP"], [17, "IOP"], [18, "IOP"], [19, "IOP"],
  [21, "IOP"], [22, "IOP"], [23, "IOP"], [25, "IODP"], [26, "IODP"], [27, "IOP"],
  [32, "IOAP"], [33, "IOAP"], [34, "IA"], [35, "IA"], [36, "IA"], [39, "IA"]
];

// Pin dropdown options. need: "" (any pin), "out", "adc" or "dac"
function esp32ioPinOptions(need) {
  const flag = { out: "O", adc: "A", dac: "D" }[need] || "";
  return ESP32IO_PINS_WROOM32
    .filter(([, f]) => !flag || f.includes(flag))
    .map(([pin, f]) => {
      const notes = [];
      if (!f.includes("O")) notes.push("input only");
      if (f.includes("A")) notes.push("analog");
      if (f.includes("D")) notes.push("DAC");
      return [`GPIO${pin}${notes.length ? " (" + notes.join(", ") + ")" : ""}`, String(pin)];
    });
}

window.addEventListener("load", () => {

  Blockly.defineBlocksWithJsonArray([
    {
      "type": "lego_button_event",
      "message0": "when button %1 %2 clicked %3 Do %4",
      "args0": [
        { "type": "field_interactive_button", "name": "BTN", "text": "Click me" },

        /* Inline dummy to hold the pencil */
        { "type": "input_dummy", "name": "EDIT_WRAP", "align": "RIGHT" },

        { "type": "input_dummy" },
        { "type": "input_statement", "name": "DO" }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 180,
      "tooltip": "Runs the DO section when this block's button is clicked.",
      "helpUrl": "",
      "extensions": ["lego_button_event_edit"]
    }
  ]);


  Blockly.defineBlocksWithJsonArray([

    // ---------------- INPUT BLOCKS ----------------

    {
      "type": "lego_inp_on",
      "message0": "%1 inp %2 ON",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoBDropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "output": "Boolean",
      "colour": 60,
      "tooltip": "Returns true if the input port is ON"
    },

    {
      "type": "lego_inp_val",
      "message0": "%1 inp %2 value",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoBDropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 60,
      "tooltip": "Returns the 10‑bit analog value"
    },

    {
      "type": "lego_inp_tempf",
      "message0": "%1 inp %2 temp.°F",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoBDropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 60,
      "tooltip": "Returns temperature in Fahrenheit"
    },

    {
      "type": "lego_inp_tempc",
      "message0": "%1 inp %2 temp.°C",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoBDropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 60,
      "tooltip": "Returns temperature in Celsius"
    },

    {
      "type": "lego_inp_rot",
      "message0": "%1 inp %2 rotation count",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoBDropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 60,
      "tooltip": "Returns rotation counter"
    },

    {
      "type": "lego_inp_count",
      "message0": "%1 inp %2 counter",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoBDropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 60,
      "tooltip": "Returns raising edge count"
    },


    // ---------------- OUTPUT BLOCKS ----------------

    {
      "type": "lego_out",
      "message0": "%1 out %2 %3",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoBDropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number",
        },
        { "type": "field_dropdown", "name": "CMD", "options": [["ON", "outOn"],["ON LEFT", "outOnL"], ["ON RIGHT", "outOnR"], ["OFF", "outOff"], ["FLOAT", "outFloat"], ["SET LEFT", "outL"], ["SET RIGHT", "outR"], ["REVERSE", "outRev"] ]}
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20
    },

    {
      "type": "lego_out_on",
      "message0": "%1 out %2 ON",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoBDropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20
    },

    {
      "type": "lego_out_onl",
      "message0": "%1 out %2 ON Left",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoBDropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20
    },

    {
      "type": "lego_out_onr",
      "message0": "%1 out %2 ON Right",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoBDropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20
    },

    {
      "type": "lego_out_off",
      "message0": "%1 out %2 OFF",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoBDropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20
    },

    {
      "type": "lego_out_offall",
      "message0": "%1 out ALL OFF",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoBDropdown }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20
    },

    {
      "type": "lego_out_float",
      "message0": "%1 out %2 FLOAT",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoBDropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20
    },

    {
      "type": "lego_out_rev",
      "message0": "%1 out %2 REVERSE",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoBDropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20
    },

    {
      "type": "lego_out_l",
      "message0": "%1 out %2 SET LEFT",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoBDropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20
    },

    {
      "type": "lego_out_r",
      "message0": "%1 out %2 SET RIGHT",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoBDropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20
    },

    {
      "type": "lego_out_pow",
      "message0": "%1 out %2 set power %3",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoBDropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number",
        },
        {
          "type": "input_value",
          "name": "PWR",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 7 }
          }
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20,
      "tooltip": "Power must be from 0 to 7"
    },

    {
      "type": "lego_out_onfor",
      "message0": "%1 out %2 ON FOR %3 x 0.1s",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoBDropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number",
        },
        {
          "type": "input_value",
          "name": "TIME",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20
    },

    {
      "type": "lego_out_resetrot",
      "message0": "%1 inp %2 set rot.count to %3",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getLegoBDropdown
        },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number"
        },
        {
          "type": "input_value",
          "name": "COUNT",
          "check": "Number"
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20
    },

    {
      "type": "lego_inp_count_reset",
      "message0": "%1 inp %2 set counter to %3",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getLegoBDropdown
        },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number"
        },
        {
          "type": "input_value",
          "name": "COUNT",
          "check": "Number"
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20
    },
  
// Lego Interface B VLL blocks
    {
      "type": "legob_vll_senddata",
      "message0": "%1 out %2 send VLL code(s) %3",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoBDropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number",
        },
        {
          "type": "input_value",
          "name": "DATA",
          "check": ["Number", "String", "Array"],
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20,
      "tooltip": "VLL code input can be one number, a string with comma delimited numbers, or a list of numbers."
    },
    {
      "type": "legob_vll_preamblems",
      "message0": "%1 VLL set preamble (ms) %2",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoBDropdown },
        {
          "type": "input_value",
          "name": "MS",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20,
      "tooltip": "Set the preamble duration in milliseconds for the VLL code input. The preamble is the time the signal is held high before sending the data. The default preamble duration is 1000 ms."
    },
    {
      "type": "legob_vll_unitms",
      "message0": "%1 VLL set unit (ms) %2",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoBDropdown },
        {
          "type": "input_value",
          "name": "MS",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20,
      "tooltip": "Set the unit duration for VLL minimum pulse width."
    },


    {
      "type": "lego_wait_until",
      "message0": "wait until %1",
      "args0": [
        {
          "type": "input_value",
          "name": "COND",
          "check": "Boolean"
        }
      ],
      "previousStatement": null,
      "nextStatement": null,
      "colour": 180
    },

    {
      "type": "device_optional",
      "message0": "device %1 is optional",
      "args0": [
        { "type": "field_dropdown", "name": "NAME", "options": getAnyDeviceDropdown }
      ],
      "extensions": ["device_name_other"],
      "previousStatement": null,
      "nextStatement": null,
      "colour": 180,
      "tooltip": "Put it at the start of the program. Pick the device (connected, or used by blocks of the program), " +
                 "or \"other name...\" to type it as shown in the Devices panel (any device type). " +
                 "If this device is not connected, its blocks do nothing and its values read 0 / false, " +
                 "and losing it during the program does not stop the program. When it connects again with the same name, " +
                 "its blocks work again. Careful: \"wait until\" one of its buttons then waits forever."
    },

    {
      "type": "device_connected",
      "message0": "device %1 connected?",
      "args0": [
        { "type": "field_dropdown", "name": "NAME", "options": getAnyDeviceDropdown }
      ],
      "extensions": ["device_name_other"],
      "output": "Boolean",
      "colour": 180,
      "tooltip": "True when this device is connected (in the Devices panel). Any device type. " +
                 "\"other name...\" to type a name that is not in the list."
    },

    // ---------------- Topics: messages between apps (tabs / windows of this browser) ----------------
    {
      "type": "topic_publish",
      "message0": "publish %1 on topic %2",
      "args0": [
        { "type": "input_value", "name": "PAYLOAD" },
        { "type": "input_value", "name": "TOPIC" }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 180,
      "tooltip": "Sends the value (text, number, true / false or a list) on this topic to every LEGO Blockly app " +
                 "open in this browser, this one included. Each app keeps the latest message of each topic " +
                 "with a 'new' flag, and only while its program runs. Topic: any text (case and spaces at the ends are ignored), not empty, no + or #."
    },
    {
      "type": "topic_has_new",
      "message0": "new message on topic %1 ?",
      "args0": [
        { "type": "input_value", "name": "TOPIC" }
      ],
      "inputsInline": true,
      "output": "Boolean",
      "colour": 180,
      "tooltip": "True when a message arrived on this topic since it was last read (every message counts, even the same text again). Topic: any text (case and spaces at the ends are ignored), not empty, no + or #."
    },
    {
      "type": "topic_read",
      "message0": "read topic %1",
      "args0": [
        { "type": "input_value", "name": "TOPIC" }
      ],
      "inputsInline": true,
      "output": null,
      "colour": 180,
      "tooltip": "The latest message on this topic, exactly as sent; it stays available (read it again at any time) " +
                 "and the 'new message' flag is cleared. \"\" when nothing arrived yet. Topic: any text (case and spaces at the ends are ignored), not empty, no + or #."
    },
    {
      "type": "topic_wait",
      "message0": "wait for topic %1 timeout %2 ms",
      "args0": [
        { "type": "input_value", "name": "TOPIC" },
        { "type": "input_value", "name": "MS", "check": "Number" }
      ],
      "inputsInline": true,
      "output": null,
      "colour": 180,
      "tooltip": "Waits for a new message on this topic (returns at once if one is already new), then reads it " +
                 "(flag cleared, like 'read topic'). " +
                 "Timeout in milliseconds, 0 = wait forever; gives \"\" when the time is up. Topic: any text (case and spaces at the ends are ignored), not empty, no + or #."
    },
    {
      "type": "topic_clear",
      "message0": "clear topic %1",
      "args0": [
        { "type": "input_value", "name": "TOPIC" }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 180,
      "tooltip": "Forgets the message of this topic and its 'new' flag (for example before 'wait for topic', " +
                 "to take only a fresh one). Topic: any text (case and spaces at the ends are ignored), not empty, no + or #."
    },
    {
      "type": "topic_clear_all",
      "message0": "clear all topics",
      "previousStatement": null,
      "nextStatement": null,
      "colour": 180,
      "tooltip": "Forgets the messages of every topic in this app."
    },

    // ---------------- MQTT (mqttClient.js) ----------------
    {
      "type": "mqtt_connect",
      "message0": "MQTT connect to %1 user %2 optional %3",
      "args0": [
        { "type": "input_value", "name": "ADDRESS" },
        { "type": "input_value", "name": "USER" },
        { "type": "field_checkbox", "name": "OPTIONAL", "checked": false }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 200,
      "extensions": ["mqtt_connect_menu"],
      "tooltip": "Connects to an MQTT server over WebSocket (wss://host:port) and waits for it (10 s at most). " +
                 "Already connected to this server with this user: done at once. The password is asked once " +
                 "(empty user = no login); right-click to forget the saved passwords. Fails = program stopped, " +
                 "unless 'optional': then the program goes on (reported once), publish does nothing while not connected, " +
                 "and a lost connection is restored in the background. The connection stays open after the program."
    },
    {
      "type": "mqtt_disconnect",
      "message0": "MQTT disconnect",
      "previousStatement": null,
      "nextStatement": null,
      "colour": 200,
      "tooltip": "Closes the connection to the MQTT server."
    },
    {
      "type": "mqtt_connected",
      "message0": "MQTT connected?",
      "output": "Boolean",
      "colour": 200,
      "tooltip": "True while the app is connected to the MQTT server."
    },
    {
      "type": "mqtt_subscribe",
      "message0": "MQTT subscribe to %1",
      "args0": [
        { "type": "input_value", "name": "TOPIC" }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 200,
      "tooltip": "Receive the messages of this topic from now on. + = any one level (home/+/state), # = every level " +
                 "below (zigbee2mqtt/#). Each message is kept under its real topic. A retained value (the current state " +
                 "of a device) arrives right away and counts as new. Every Run starts with no subscriptions."
    },
    {
      "type": "mqtt_unsubscribe",
      "message0": "MQTT unsubscribe from %1",
      "args0": [
        { "type": "input_value", "name": "TOPIC" }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 200,
      "tooltip": "Stop receiving this topic (the same text as in 'subscribe'). The values already received stay."
    },
    {
      "type": "mqtt_publish",
      "message0": "MQTT publish %1 on topic %2 retain %3",
      "args0": [
        { "type": "input_value", "name": "PAYLOAD" },
        { "type": "input_value", "name": "TOPIC" },
        { "type": "field_checkbox", "name": "RETAIN", "checked": false }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 200,
      "tooltip": "Sends the value on this topic. Text as is, numbers and true / false as text, lists as JSON. " +
                 "Retain: the server keeps it as the topic's current value for later subscribers. " +
                 "Does nothing while an optional connection is down (never sent later). Topic: exact text (case-sensitive), no + or #."
    },
    {
      "type": "mqtt_has_new",
      "message0": "MQTT new message on %1 ?",
      "args0": [
        { "type": "input_value", "name": "TOPIC" }
      ],
      "inputsInline": true,
      "output": "Boolean",
      "colour": 200,
      "tooltip": "True when a message arrived on this topic since it was last read (every message counts, even the " +
                 "same value again: a button pressed twice). Topic: exact text (case-sensitive), no + or #."
    },
    {
      "type": "mqtt_read",
      "message0": "MQTT read %1",
      "args0": [
        { "type": "input_value", "name": "TOPIC" }
      ],
      "inputsInline": true,
      "output": null,
      "colour": 200,
      "tooltip": "The latest value of this topic (a number when the text is a number); it stays available and the " +
                 "'new message' flag is cleared. \"\" when nothing arrived yet. Topic: exact text (case-sensitive), no + or #."
    },
    {
      "type": "mqtt_wait",
      "message0": "MQTT wait for %1 timeout %2 ms",
      "args0": [
        { "type": "input_value", "name": "TOPIC" },
        { "type": "input_value", "name": "MS", "check": "Number" }
      ],
      "inputsInline": true,
      "output": null,
      "colour": 200,
      "tooltip": "Waits for a new message on this topic (returns at once if one is already new), then reads it " +
                 "(flag cleared). Timeout in milliseconds, 0 = wait forever; gives \"\" when the time is up. Topic: exact text (case-sensitive), no + or #."
    },
    {
      "type": "mqtt_last_topic",
      "message0": "MQTT last topic received",
      "output": "String",
      "colour": 200,
      "tooltip": "The topic of the latest message received (useful with a + or # subscription); \"\" before any."
    },
    {
      "type": "mqtt_json_field",
      "message0": "get field %1 from JSON %2",
      "args0": [
        { "type": "input_value", "name": "FIELD" },
        { "type": "input_value", "name": "JSON" }
      ],
      "inputsInline": true,
      "output": null,
      "colour": 200,
      "tooltip": "One field of a JSON text, for example 'temperature' from {\"temperature\":21.5} gives 21.5. " +
                 "Inner fields with dots: color.x; list items by number from 0: items.0. " +
                 "\"\" when the field is missing or the text is not JSON."
    },
    {
      "type": "mqtt_clear",
      "message0": "MQTT clear topic %1",
      "args0": [
        { "type": "input_value", "name": "TOPIC" }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 200,
      "tooltip": "Forgets the value of this topic and its 'new' flag. Topic: exact text (case-sensitive), no + or #."
    },
    {
      "type": "mqtt_clear_all",
      "message0": "MQTT clear all topics",
      "previousStatement": null,
      "nextStatement": null,
      "colour": 200,
      "tooltip": "Forgets the values of every MQTT topic received."
    },

    {
      "type": "lego_wait_time",
      "message0": "wait %1 seconds",
      "args0": [
        {
          "type": "input_value",
          "name": "SECS",
          "check": "Number"
        }
      ],
      "previousStatement": null,
      "nextStatement": null,
      "colour": 180
    },

    {
      "type": "lego_print_value",
      "message0": "print value %1",
      "args0": [
        {
          "type": "input_value",
          "name": "VALUE"
        }
      ],
      "previousStatement": null,
      "nextStatement": null,
      "colour": 180
    },

    {
      "type": "ons_rising",
      "message0": "one-shot rising of %1",
      "args0": [
        { "type": "input_value", "name": "BOOL", "check": "Boolean" }
      ],
      "output": "Boolean",
      "colour": 180
    },

    {
      "type": "ons_falling",
      "message0": "one-shot falling of %1",
      "args0": [
        { "type": "input_value", "name": "BOOL", "check": "Boolean" }
      ],
      "output": "Boolean",
      "colour": 180
    },
    {
      "type": "val_changed",
      "message0": "Value changed? %1",
      "args0": [
        { "type": "input_value", "name": "VALUE", "check": null }
      ],
      "output": "Boolean",
      "colour": 180
    },

    {
      "type": "after_time_do",
      "message0": "after %1 sec\nDo %2",
      "args0": [
        {
          "type": "input_value",
          "name": "TIME",
          "check": "Number"
        },
        {
          "type": "input_statement",
          "name": "DO"
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 180,
      "tooltip": "Executes code after a delay without blocking other blocks.",
    },
    
    {
      "type": "after_named_time_do",
      "message0": "%1 after %2 sec\nDo %3",
      "args0": [
        {
          "type": "field_input",
          "name": "TIMER_NAME",
          "text": "T1",
          "spellcheck": false
        },
        {
          "type": "input_value",
          "name": "TIME",
          "check": "Number"
        },
        {
          "type": "input_statement",
          "name": "DO"
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 180,
      "tooltip": "Executes code after a delay without blocking other blocks.",
    },

    {
      "type": "cancel_named_timer",
      "message0": "%1 Cancel Timer",
      "args0": [
        {
          "type": "field_input",
          "name": "TIMER_NAME",
          "text": "T1",
          "spellcheck": false
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 180,
      "tooltip": "Cancels Named Timer",
    },

    {
      "type": "named_timer_done",
      "message0": "%1 Done?",
      "args0": [
        {
          "type": "field_input",
          "name": "TIMER_NAME",
          "text": "T1",
          "spellcheck": false
        }
      ],
      "inputsInline": true,
      "output": "Boolean",
      "colour": 180,
      "tooltip": "Check if Timer is Done",
    },

    {
      "type": "named_timer_running",
      "message0": "%1 Running?",
      "args0": [
        {
          "type": "field_input",
          "name": "TIMER_NAME",
          "text": "T1",
          "spellcheck": false
        }
      ],
      "inputsInline": true,
      "output": "Boolean",
      "colour": 180,
      "tooltip": "Check if Timer is Running",
    },

    {
      "type": "named_timer_elapsed",
      "message0": "%1 Elapsed time?",
      "args0": [
        {
          "type": "field_input",
          "name": "TIMER_NAME",
          "text": "T1",
          "spellcheck": false
        }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 180,
      "tooltip": "Time Elapsed in Seconds",
    },

    {
      "type": "named_timer_remaining",
      "message0": "%1 Remain time?",
      "args0": [
        {
          "type": "field_input",
          "name": "TIMER_NAME",
          "text": "T1",
          "spellcheck": false
        }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 180,
      "tooltip": "Time Remaining in Seconds",
    },

    {
      "type": "rcx_snd",
      "message0": "%1 sound %2",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getRcxDropdown },
        {
          "type": "input_value",
          "name": "SOUND",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20
    },
    {
      "type": "rcx_prog",
      "message0": "%1 program %2",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getRcxDropdown },
        {
          "type": "input_value",
          "name": "PROG",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20
    },
    {
      "type": "rcx_starttask",
      "message0": "%1 start task %2",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getRcxDropdown },
        {
          "type": "input_value",
          "name": "TASK",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20
    },
    {
      "type": "rcx_stoptask",
      "message0": "%1 stop task %2",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getRcxDropdown },
        {
          "type": "input_value",
          "name": "TASK",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20
    },
    {
      "type": "rcx_stopall",
      "message0": "%1 stop all tasks",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getRcxDropdown }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20
    },
    {
      "type": "rcx_msg",
      "message0": "%1 send message %2",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getRcxDropdown },
        {
          "type": "input_value",
          "name": "MSG",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20,
      "tooltip": "Broadcasts a message byte (1-255) to every RCX in sight (IR opcode 0xF7, no reply)."
    },
    {
      "type": "rcx_msg_send_wait",
      "message0": "%1 send message %2 and wait for reply, timeout %3 ms",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getRcxDropdown },
        { "type": "input_value", "name": "MSG", "check": "Number" },
        { "type": "input_value", "name": "TIMEOUT", "check": "Number" }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 20,
      "tooltip": "Broadcasts a message byte, then returns the first message an RCX sends back (a message equal to the one sent is ignored). 0 = no reply within the timeout (0 ms = no limit). Serial tower: it hears only for about 5 s after it sent something."
    },
    {
      "type": "rcx_msg_wait",
      "message0": "%1 wait for message, timeout %2 ms",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getRcxDropdown },
        { "type": "input_value", "name": "TIMEOUT", "check": "Number" }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 20,
      "tooltip": "Returns a new message heard by the tower (from an RCX or the handset's Msg keys) at once if there is one, else waits for the next. 0 = timeout (0 ms = no limit). Serial tower: keeps its receiver on while waiting."
    },
    {
      "type": "rcx_msg_received",
      "message0": "%1 message received?",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getRcxDropdown }
      ],
      "inputsInline": true,
      "output": "Boolean",
      "colour": 20,
      "tooltip": "True when the tower heard a message that was not read yet. Serial tower: it hears only for about 5 s after it sent something."
    },
    {
      "type": "rcx_msg_read",
      "message0": "%1 received message",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getRcxDropdown }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 20,
      "tooltip": "The latest message heard by the tower (0 = none since Run). Reading it clears 'message received?'."
    },
    {
      "type": "rcx_msg_clear",
      "message0": "%1 clear message",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getRcxDropdown }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20,
      "tooltip": "Forget the latest message: 'received message' gives 0 and 'message received?' false until a new one comes. Run already does this."
    },
    {
      "type": "rcx_pwroff",
      "message0": "%1 power off",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getRcxDropdown }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20
    },
    {
      "type": "rcx_alive",
      "message0": "%1 alive?",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getRcxDropdown }
      ],
      "inputsInline": true,
      "output": "Boolean",
      "colour": 20
    },
    {
      "type": "rcx_ishandsetkeypressed",
      "message0": "%1 handset %2 pressed?",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getRcxTwDropdown },
        { "type": "field_dropdown", "name": "RCXKEY", "options": [
          ["Msg1", "Msg1"],
          ["Msg2", "Msg2"],
          ["Msg3", "Msg3"],
          ["A Fwd", "A Fwd"],
          ["A Rev", "A Rev"],
          ["B Fwd", "B Fwd"],
          ["B Rev", "B Rev"],
          ["C Fwd", "C Fwd"],
          ["C Rev", "C Rev"],
          ["P1", "P1"],
          ["P2", "P2"],
          ["P3", "P3"],
          ["P4", "P4"],
          ["P5", "P5"],
          ["Stop", "Stop"],
          ["Beep", "Beep"]
          ]
        },
      ],
      "inputsInline": true,
      "output": "Boolean",
      "colour": 20
    },

    // ---------------- RCX OUTPUT BLOCKS ----------------

    {
      "type": "rcx_mot_on",
      "message0": "%1 Motors %2 ON",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getRcxDropdown },
        {
          "type": "input_value",
          "name": "PORTS",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20
    },

    {
      "type": "rcx_mot_off",
      "message0": "%1 Motors %2 OFF",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getRcxDropdown },
        {
          "type": "input_value",
          "name": "PORTS",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20
    },

    {
      "type": "rcx_mot_float",
      "message0": "%1 Motors %2 FLOAT",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getRcxDropdown },
        {
          "type": "input_value",
          "name": "PORTS",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20
    },

    {
      "type": "rcx_mot_flip",
      "message0": "%1 Motors %2 Flip",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getRcxDropdown },
        {
          "type": "input_value",
          "name": "PORTS",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20
    },

    {
      "type": "rcx_mot_f",
      "message0": "%1 Motors %2 Set forward",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getRcxDropdown },
        {
          "type": "input_value",
          "name": "PORTS",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20
    },

    {
      "type": "rcx_mot_r",
      "message0": "%1 Motors %2 Set reverse",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getRcxDropdown },
        {
          "type": "input_value",
          "name": "PORTS",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20
    },

    {
      "type": "rcx_mot_pow",
      "message0": "%1 Motors %2 set power %3",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getRcxDropdown },
        {
          "type": "input_value",
          "name": "PORTS",
          "check": "Number",
        },
        {
          "type": "input_value",
          "name": "PWR",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 7 }
          }
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20,
      "tooltip": "Power must be from 0 to 7"
    },
    {
      "type": "rcx_send_vll",
      "message0": "%1 send vll code(s) %2 delay (ms) %3",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getRcxTwDropdown },
        {
          "type": "input_value",
          "name": "VLLCODE",
          "check": ["Number", "String", "Array"]
        },
        {
          "type": "input_value",
          "name": "DELAY",
          "check": "Number",
          // "shadow": {
          //   "type": "math_number",
          //   "fields": { "NUM": 150 }
          // }
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20,
      "tooltip": "VLL code input can be one number, a string with comma delimited numbers, or a list of numbers. Delay between codes is in milliseconds."
    },

    {
      "type": "logic_is_between",
      "message0": "%1 %2 %3 %4 %5",
      "args0": [
        {
          "type": "input_value",
          "name": "A",
          "check": "Number"
        },
        {
          "type": "field_dropdown",
          "name": "OP1",
          "options": [
            ["<=", "LEQ"],
            ["<", "LT"]
          ]
        },
        {
          "type": "input_value",
          "name": "X",
          "check": "Number"
        },
        {
          "type": "field_dropdown",
          "name": "OP2",
          "options": [
            ["<=", "LEQ"],
            ["<", "LT"]
          ]
        },
        {
          "type": "input_value",
          "name": "B",
          "check": "Number"
        }
      ],
      "inputsInline": true,
      "output": "Boolean",
      "colour": 210,
      "tooltip": "Checks if X is between A and B. If A > B, the logic flips automatically.",
      "helpUrl": ""
    },
    {
      "type": "legoa_inp_on",
      "message0": "%1 inp %2 ON",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoADropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "output": "Boolean",
      "colour": 35,
      "tooltip": "Returns true if the input port is ON, false if OFF"
    },
    {
      "type": "legoa_inp_val",
      "message0": "%1 inp %2 value",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoADropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 35,
      "tooltip": "Returns the Input value 0-1023"
    },
    {
      "type": "legoa_out",
      "message0": "%1 out %2 %3",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoADropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number",
        },
        { "type": "field_dropdown", "name": "CMD", "options": [["ON", "outOn"], ["OFF", "outOff"] ]}
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 30,
      "tooltip": "Turn ON (max speed) or OFF the output port. For variable speed use the PWM block."
    },
    {
      "type": "legoa_out_on",
      "message0": "%1 out %2 ON",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoADropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 30
    },
    {
      "type": "legoa_out_off",
      "message0": "%1 out %2 OFF",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoADropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20
    },

    {
      "type": "legoa_out_offall",
      "message0": "%1 out ALL OFF",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoADropdown }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20,
      "tooltip": "Turn off all output ports"
    },
    {
      "type": "legoa_out_pwm",
      "message0": "%1 out %2 power %3",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoADropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number",
        },
        {
          "type": "input_value",
          "name": "PWR",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 255 }
          }
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 30,
      "tooltip": "Turn ON using PWM value from 0 to 255 (0=OFF)"
    },

    {
      "type": "legoa_combo",
      "message0": "%1 combo %2 %3",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoADropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number",
        },
        { "type": "field_dropdown", "name": "CMD", "options": [["ON Left", "comboL"],["ON Right", "comboR"], ["OFF", "comboOff"] ]}
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 30,
      "tooltip": "Turn ON (Left/Right) at max speed or turn OFF the motor using combo port."
    },

    {
      "type": "legoa_combo_l",
      "message0": "%1 combo %2 ON Left",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoADropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 30
    },

    {
      "type": "legoa_combo_r",
      "message0": "%1 combo %2 ON Right",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoADropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 30
    },

    {
      "type": "legoa_combo_off",
      "message0": "%1 combo %2 OFF",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoADropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 30,
      "tooltip": "Turn off both sides of the motor"
    },
    {
      "type": "legoa_combo_pwml",
      "message0": "%1 combo %2 L power %3",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoADropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number",
        },
        {
          "type": "input_value",
          "name": "PWR",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 255 }
          }
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 30,
      "tooltip": "Power the motor using PWM value from 0 to 255 (0=Stop)"
    },
    {
      "type": "legoa_combo_pwmr",
      "message0": "%1 combo %2 R power %3",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoADropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number",
        },
        {
          "type": "input_value",
          "name": "PWR",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 255 }
          }
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 30,
      "tooltip": "Power the motor using PWM value from 0 to 255 (0=Stop)"
    },


    {
      "type": "legoa2_inp_on",
      "message0": "%1 inp %2 ON?",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoADropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "output": "Boolean",
      "colour": 35,
      "tooltip": "Returns true if the input port is ON, false if OFF"
    },
    {
      "type": "legoa2_inp_rot",
      "message0": "%1 inp %2 rotation count?",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoADropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 35,
      "tooltip": "Returns the Input Rotation Count"
    },
    {
      "type": "legoa2_out_resetrot",
      "message0": "%1 inp %2 set rot.count to %3",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getLegoADropdown
        },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number"
        },
        {
          "type": "input_value",
          "name": "COUNT",
          "check": "Number"
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 35
    },    
    {
      "type": "legoa2_inp_count",
      "message0": "%1 inp %2 count",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoADropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 35,
      "tooltip": "Returns the Input Count"
    },
    {
      "type": "legoa2_inp_count_reset",
      "message0": "%1 inp %2 set count to %3",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getLegoADropdown
        },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number"
        },
        {
          "type": "input_value",
          "name": "COUNT",
          "check": "Number"
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 35
    },    
    {
      "type": "legoa2_out",
      "message0": "%1 out %2 %3",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoADropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number",
        },
        {
          "type": "input_value",
          "name": "STATE",
          "check": "Boolean"
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 35,
      "tooltip": "Turn ON (true, max speed) or OFF (false) the output port. Accepts a Boolean variable. For variable speed use the PWM block."
    },
    {
      "type": "legoa2_out_offall",
      "message0": "%1 out ALL OFF",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoADropdown }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 35,
      "tooltip": "Turn off all output ports"
    },
    {
      "type": "legoa2_out_pwm",
      "message0": "%1 out %2 power %3",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoADropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number",
        },
        {
          "type": "input_value",
          "name": "PWR",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 255 }
          }
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 35,
      "tooltip": "Turn ON using PWM value from 0 to 255 (0=OFF)"
    },

    {
      "type": "legoa2_combo_pwm",
      "message0": "%1 combo %2 power %3 dir %4",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoADropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number",
        },
        {
          "type": "input_value",
          "name": "PWR",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 255 }
          }
        },
        {
          "type": "input_value",
          "name": "DIR",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 0 }
          }
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 35,
      "tooltip": "Power the motor (combo port) using PWM value from 0 to 255 (0=Stop) at specified direction (0=Left, 1=Right)"
    },
    {
      "type": "legopf_single",
      "message0": "%1 PF %2 out %3 pwr %4",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoADropdown },
        {
          "type": "input_value",
          "name": "CHANNEL",
          "check": "Number",
        },
        {
          "type": "input_value",
          "name": "OUTPUT",
          "check": "Number",
        },
        {
          "type": "input_value",
          "name": "PWM",
          "check": "Number",
        },
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 35,
      "tooltip": "PF IR Single Output Command to 7"
    },    
    {
      "type": "legopf_combo",
      "message0": "%1 PF %2 Blue %3 Red %4",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoADropdown },
        {
          "type": "input_value",
          "name": "CHANNEL",
          "check": "Number",
        },
        {
          "type": "input_value",
          "name": "PWM_B",
          "check": "Number",
        },
        {
          "type": "input_value",
          "name": "PWM_R",
          "check": "Number",
        },
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 35,
      "tooltip": "PF IR Single Output Command to 7"
    },    

  ]);

  // ---------------- LPF2 BLOCKS ----------------
  Blockly.defineBlocksWithJsonArray([
    {
      "type": "lpf2_get_distance",
      "message0": "%1 port %2 Distance",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLPF2Dropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": ["Number", "String"]
        }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 80,
      "tooltip": "Returns the Distance approx. 0-10 cm"
    },
    {
      "type": "lpf2_get_color",
      "message0": "%1 port %2 Color",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLPF2Dropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": ["Number", "String"]
        }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 80,
      "tooltip": "Returns the Color: 0=Black, 3=Blue, 5=Green, 7=Yellow, 9=Red, 10=White"
    },
    {
      "type": "lpf2_get_tilt",
      "message0": "%1 port %2 Tilt axis %3",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLPF2Dropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": ["Number", "String"]
        },
        {
          "type": "input_value",
          "name": "AXIS",
          "check": ["Number"]
        }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 80,
      "tooltip": "Returns the Tilt: -90 to +90 degrees"
    },
    {
      "type": "lpf2_get_color",
      "message0": "%1 port %2 Color",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLPF2Dropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": ["Number", "String"]
        }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 80,
      "tooltip": "Returns the Color: 0=Black, 3=Blue, 5=Green, 7=Yellow, 9=Red, 10=White"
    },
    {
      "type": "lpf2_get_rot",
      "message0": "%1 port %2 tacho rel.Pos",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLPF2Dropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": ["Number", "String"]
        }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 80,
      "tooltip": "Returns the motor encoder relative position in degrees since last reset. Use lpf2_reset_rot block to set current position."
    },
    {
      "type": "lpf2_reset_rot",
      "message0": "%1 port %2 set rot.count to %3",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getLPF2Dropdown
        },
        {
          "type": "input_value",
          "name": "PORT",
          "check": ["Number", "String"]
        },
        {
          "type": "input_value",
          "name": "COUNT",
          "check": "Number"
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 80
    },
    {
      "type": "lpf2_mot_power",
      "message0": "%1 mot %2 pwr %3",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLPF2Dropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": ["Number", "String"]
        },
        {
          "type": "input_value",
          "name": "PWR",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 50 }
          }
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 80,
      "tooltip": "Turn ON when power = -100 - +100, 0=FLOAT, 127=BRAKE"
    },
    {
      "type": "lpf2_mot_stop",
      "message0": "%1 mot %2 stop brake %3 dec %4",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLPF2Dropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": ["Number", "String"]
        },
        {
          "type": "input_value",
          "name": "BRAKE",
          "check": ["Number", "Boolean"]
        },
        { "type": "field_checkbox", "name": "DEC", "checked": false }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 80,
      "tooltip": "Stop Motor, Brake: 0=FLOAT, >0=BRAKE. dec: slow down with the deceleration time set for this port, then float / brake (tacho motors only; ignored on other motors)."
    },
    {
      "type": "lpf2_mot_speed",
      "message0": "%1 mot %2 speed %3 max pwr %4 acc %5 dec %6",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLPF2Dropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": ["Number", "String"]
        },
        {
          "type": "input_value",
          "name": "SPEED",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 50 }
          }
        },
        {
          "type": "input_value",
          "name": "MAXPWR",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 100 }
          }
        },
        { "type": "field_checkbox", "name": "ACC", "checked": false },
        { "type": "field_checkbox", "name": "DEC", "checked": false }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 80,
      "tooltip": "Turn ON at constant speed = -100 - +100, 0=HOLD. acc / dec: use the acceleration / deceleration time set for this port (tacho motors only)."
    },
    {
      "type": "lpf2_mot_goto",
      "message0": "%1 mot %2 pos %3 speed %4 brake %5 acc %6 dec %7 wait %8",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLPF2Dropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": ["Number", "String"]
        },
        {
          "type": "input_value",
          "name": "POS",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 100 }
          }
        },
        {
          "type": "input_value",
          "name": "SPEED",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 50 }
          }
        },
        {
          "type": "input_value",
          "name": "ENDSTATE",
          "check": ["Number"],
        },
        { "type": "field_checkbox", "name": "ACC", "checked": false },
        { "type": "field_checkbox", "name": "DEC", "checked": false },
        { "type": "field_checkbox", "name": "WAIT", "checked": true },
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 80,
      "tooltip": "Goto absolute position. acc / dec: use the acceleration / deceleration time set for this port (tacho motors only). wait: the block ends when the motor is done (unchecked: the program goes on at once; a new command on the port replaces this one)."
    },
    {
      "type": "lpf2_mot_angle",
      "message0": "%1 mot %2 angle %3 speed %4 brake %5 acc %6 dec %7 wait %8",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLPF2Dropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": ["Number", "String"]
        },
        {
          "type": "input_value",
          "name": "ANGLE",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 360 }
          }
        },
        {
          "type": "input_value",
          "name": "SPEED",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 50 }
          }
        },
        {
          "type": "input_value",
          "name": "ENDSTATE",
          "check": ["Number"],
        },
        { "type": "field_checkbox", "name": "ACC", "checked": false },
        { "type": "field_checkbox", "name": "DEC", "checked": false },
        { "type": "field_checkbox", "name": "WAIT", "checked": true },
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 80,
      "tooltip": "Goto relative position (degrees). acc / dec: use the acceleration / deceleration time set for this port (tacho motors only). wait: the block ends when the motor is done (unchecked: the program goes on at once; a new command on the port replaces this one)."
    },
    {
      "type": "lpf2_mot_time",
      "message0": "%1 mot %2 ms %3 speed %4 brake %5 acc %6 dec %7 wait %8",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLPF2Dropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": ["Number", "String"]
        },
        {
          "type": "input_value",
          "name": "TIME",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 1000 }
          }
        },
        {
          "type": "input_value",
          "name": "SPEED",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 50 }
          }
        },
        {
          "type": "input_value",
          "name": "ENDSTATE",
          "check": ["Number"],
        },
        { "type": "field_checkbox", "name": "ACC", "checked": false },
        { "type": "field_checkbox", "name": "DEC", "checked": false },
        { "type": "field_checkbox", "name": "WAIT", "checked": true },
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 80,
      "tooltip": "run motor for specified time in milliseconds. acc / dec: use the acceleration / deceleration time set for this port (tacho motors only). wait: the block ends when the motor is done (unchecked: the program goes on at once; a new command on the port replaces this one)."
    },
    {
      "type": "lpf2_mot_ramp",
      "message0": "%1 mot %2 set %3 time %4 ms",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLPF2Dropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": ["Number", "String"]
        },
        { "type": "field_dropdown", "name": "RAMP", "options": [["accel", "acc"], ["decel", "dec"]] },
        {
          "type": "input_value",
          "name": "MS",
          "check": "Number"
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 80,
      "tooltip": "Acceleration time (0 to full speed) or deceleration time (full speed to 0) of this port, 0 - 10000 ms. Used by the motor blocks with acc / dec checked. Tacho motors only."
    },
    {
      "type": "lpf2_sync_port",
      "message0": "%1 make sync port %2",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLPF2Dropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": ["Number", "String"]
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 80,
      "tooltip": "Sync two motor ports, so one block drives both. The 2 motors must be identical. Boost makes AB / CD by itself. Technic Hub: any pair (AB, AC, AD, BC, BD, CD); a pair that uses one of these ports replaces the old one (AC drops AB). City hub, Technic Move hub: AB. Boost: AB and CD exist already."
    },
    {
      "type": "lpf2_tank_power",
      "message0": "%1 sync %2 pwr1 %3 pwr2 %4",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLPF2Dropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": ["Number", "String"]
        },
        {
          "type": "input_value",
          "name": "PWR1",
          "check": "Number",
          "shadow": { "type": "math_number", "fields": { "NUM": 50 } }
        },
        {
          "type": "input_value",
          "name": "PWR2",
          "check": "Number",
          "shadow": { "type": "math_number", "fields": { "NUM": 50 } }
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 80,
      "tooltip": "Sync port (AB, CD...): power -100 - +100 for each motor, any motor. 1 = first port of the pair (A of AB), 2 = second."
    },
    {
      "type": "lpf2_tank_speed",
      "message0": "%1 sync %2 speed1 %3 speed2 %4 max pwr %5 acc %6 dec %7",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLPF2Dropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": ["Number", "String"]
        },
        {
          "type": "input_value",
          "name": "SPEED1",
          "check": "Number",
          "shadow": { "type": "math_number", "fields": { "NUM": 50 } }
        },
        {
          "type": "input_value",
          "name": "SPEED2",
          "check": "Number",
          "shadow": { "type": "math_number", "fields": { "NUM": 50 } }
        },
        {
          "type": "input_value",
          "name": "MAXPWR",
          "check": "Number",
          "shadow": { "type": "math_number", "fields": { "NUM": 100 } }
        },
        { "type": "field_checkbox", "name": "ACC", "checked": false },
        { "type": "field_checkbox", "name": "DEC", "checked": false }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 80,
      "tooltip": "Sync port (AB, CD...): constant speed -100 - +100 for each motor (tacho motors). 1 = first port of the pair (A of AB), 2 = second. acc / dec: use the acceleration / deceleration time set for this port."
    },
    {
      "type": "lpf2_tank_angle",
      "message0": "%1 sync %2 angle %3 speed1 %4 speed2 %5 brake %6 acc %7 dec %8 wait %9",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLPF2Dropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": ["Number", "String"]
        },
        {
          "type": "input_value",
          "name": "ANGLE",
          "check": "Number",
          "shadow": { "type": "math_number", "fields": { "NUM": 360 } }
        },
        {
          "type": "input_value",
          "name": "SPEED1",
          "check": "Number",
          "shadow": { "type": "math_number", "fields": { "NUM": 50 } }
        },
        {
          "type": "input_value",
          "name": "SPEED2",
          "check": "Number",
          "shadow": { "type": "math_number", "fields": { "NUM": 50 } }
        },
        {
          "type": "input_value",
          "name": "ENDSTATE",
          "check": ["Number"]
        },
        { "type": "field_checkbox", "name": "ACC", "checked": false },
        { "type": "field_checkbox", "name": "DEC", "checked": false },
        { "type": "field_checkbox", "name": "WAIT", "checked": true }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 80,
      "tooltip": "Sync port (AB, CD...): move by degrees with a speed for each motor (tacho motors); the hub decides how the degrees are counted for the pair. 1 = first port of the pair (A of AB), 2 = second. acc / dec: use the acceleration / deceleration time set for this port. wait: the block ends when the motor is done (unchecked: the program goes on at once; a new command on the port replaces this one)."
    },
    {
      "type": "lpf2_tank_time",
      "message0": "%1 sync %2 ms %3 speed1 %4 speed2 %5 brake %6 acc %7 dec %8 wait %9",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLPF2Dropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": ["Number", "String"]
        },
        {
          "type": "input_value",
          "name": "TIME",
          "check": "Number",
          "shadow": { "type": "math_number", "fields": { "NUM": 1000 } }
        },
        {
          "type": "input_value",
          "name": "SPEED1",
          "check": "Number",
          "shadow": { "type": "math_number", "fields": { "NUM": 50 } }
        },
        {
          "type": "input_value",
          "name": "SPEED2",
          "check": "Number",
          "shadow": { "type": "math_number", "fields": { "NUM": 50 } }
        },
        {
          "type": "input_value",
          "name": "ENDSTATE",
          "check": ["Number"]
        },
        { "type": "field_checkbox", "name": "ACC", "checked": false },
        { "type": "field_checkbox", "name": "DEC", "checked": false },
        { "type": "field_checkbox", "name": "WAIT", "checked": true }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 80,
      "tooltip": "Sync port (AB, CD...): run for a time in milliseconds with a speed for each motor (tacho motors). 1 = first port of the pair (A of AB), 2 = second. acc / dec: use the acceleration / deceleration time set for this port. wait: the block ends when the motor is done (unchecked: the program goes on at once; a new command on the port replaces this one)."
    },
    {
      "type": "lpf2_tank_goto",
      "message0": "%1 sync %2 pos1 %3 pos2 %4 speed %5 brake %6 acc %7 dec %8 wait %9",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLPF2Dropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": ["Number", "String"]
        },
        {
          "type": "input_value",
          "name": "POS1",
          "check": "Number",
          "shadow": { "type": "math_number", "fields": { "NUM": 100 } }
        },
        {
          "type": "input_value",
          "name": "POS2",
          "check": "Number",
          "shadow": { "type": "math_number", "fields": { "NUM": 100 } }
        },
        {
          "type": "input_value",
          "name": "SPEED",
          "check": "Number",
          "shadow": { "type": "math_number", "fields": { "NUM": 50 } }
        },
        {
          "type": "input_value",
          "name": "ENDSTATE",
          "check": ["Number"]
        },
        { "type": "field_checkbox", "name": "ACC", "checked": false },
        { "type": "field_checkbox", "name": "DEC", "checked": false },
        { "type": "field_checkbox", "name": "WAIT", "checked": true }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 80,
      "tooltip": "Sync port (AB, CD...): go to an absolute position for each motor (tacho motors). 1 = first port of the pair (A of AB), 2 = second. acc / dec: use the acceleration / deceleration time set for this port. wait: the block ends when the motor is done (unchecked: the program goes on at once; a new command on the port replaces this one)."
    },
    {
      "type": "lpf2_tank_reset_rot",
      "message0": "%1 sync %2 set rot.count 1 %3 2 %4",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLPF2Dropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": ["Number", "String"]
        },
        {
          "type": "input_value",
          "name": "POS1",
          "check": "Number"
        },
        {
          "type": "input_value",
          "name": "POS2",
          "check": "Number"
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 80,
      "tooltip": "Sync port (AB, CD...): set the rotation count (degrees) of each motor in one command (LWP3 PresetEncoder). 1 = first port of the pair (A of AB), 2 = second."
    },
    {
      "type": "lpf2_ishandsetkeypressed",
      "message0": "%1 handset %2 %3 ?",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLPF2Dropdown },
        { "type": "field_dropdown", "name": "LPF2KEY", "options": [
          ["A +", "A_PLUS"],
          ["A Red", "A_RED"],
          ["A -", "A_MINUS"],
          ["B +", "B_PLUS"],
          ["B Red", "B_RED"],
          ["B -", "B_MINUS"],
          ["Green", "GREEN"]
          ]
        },
        {
          "type": "field_dropdown",
          "name": "MODE",
          "options": [
            ["is held", "HELD"],
            ["was pressed", "PRESSED"]
          ]
        }
      ],
      "inputsInline": true,
      "output": "Boolean",
      "colour": 80
    },
    {
      "type": "lpf2_hubled",
      "message0": "%1 Hub LED Color %2",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLPF2Dropdown },
        {
          "type": "input_value",
          "name": "COLOR",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 10 }
          }
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 80,
      "tooltip": "Hub LED Color: 0 off, 1 pink, 2 purple, 3 blue, 4 lightblue, 5 cyan, 6 green, 7 yellow, 8 orange, 9 red, 10 white)"
    },
    {
      "type": "lpf2_techm_light",
      "message0": "%1 Light %2 Brightness %3",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getTechnicMoveDropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": "Number"
        },
        {
          "type": "input_value",
          "name": "PWR",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 100 }
          }
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 80,
      "tooltip": "Technic Move Hub Light 1-6, Brightness: 0 off, 1-100 brightness"
    },
    {
      "type": "lpf2_techm_lights",
      "message0": "%1 Lights %2 Brightness %3",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getTechnicMoveDropdown },
        {
          "type": "input_value",
          "name": "PORTS",
          "check": "Array"
        },
        {
          "type": "input_value",
          "name": "PWR",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 100 }
          }
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 80,
      "tooltip": "Technic Move Hub Light 1-6, Brightness: 0 off, 1-100 brightness"
    },
    {
      "type": "lpf2_techm_lightsoff",
      "message0": "%1 Lights All OFF",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getTechnicMoveDropdown }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 80,
      "tooltip": "Technic Move Hub ALL Lights OFF"
    },
    {
      "type": "lpf2_sethubname",
      "message0": "%1 Set Hub Name %2",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLPF2Dropdown },
        {
          "type": "input_value",
          "name": "HUBNAME",
          "check": "String"
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 80,
      "tooltip": "Set the hub's advertising name"
    },

    // ---------------- LPF2 → Mario (LEGO Super Mario / Luigi / Peach figures) ----------------
    {
      "type": "lpf2_mario_accel",
      "message0": "%1 Mario accel axis %2",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getMarioDropdown },
        { "type": "input_value", "name": "AXIS", "check": "Number" }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 80,
      "tooltip": "Raw accelerometer value of the axis (X=0, Y=1, Z=2)."
    },
    {
      "type": "lpf2_mario_gesture_check",
      "message0": "%1 Mario gesture %2 seen?",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getMarioDropdown },
        { "type": "field_dropdown", "name": "GESTURE", "options": [
          ["turn left", "LEFT"], ["turn right", "RIGHT"], ["kick (quick tilt)", "4"], ["flip", "8"],
          ["fall on the back", "32"], ["small jump", "1"], ["knock (1024)", "1024"], ["move (32768)", "32768"],
          ["bit 1 (2)", "2"], ["shake (16)", "16"], ["bit 12 (4096)", "4096"]
        ] }
      ],
      "output": "Boolean",
      "colour": 80,
      "tooltip": "True once if Mario made this gesture since the last check of this same gesture (or Run), then false until he makes it again. Each gesture is kept apart, so several checks in one loop all work. Switches the accelerometer to gesture mode (accel values stop until an accel block)."
    },
    {
      "type": "lpf2_mario_gesture",
      "message0": "%1 Mario gesture",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getMarioDropdown }
      ],
      "output": "Number",
      "colour": 80,
      "tooltip": "All gesture bits seen since the last read of this block (0 = none), then cleared: a gesture lasts only ~60 ms. To test several gestures in one loop, use 'Mario gesture ... seen?' (each gesture is kept apart). Bits: 1 = small jump, 4 = quick tilt (kick), 8 = flip, 32 = fall on the back, 256 = turn left, 8192 (8448) = turn right, 1024 = knock on the table, 16 = shake, 32768 = many moves (jumps...). Switches the accelerometer to gesture mode: accel values are not updated until an accel block switches it back."
    },
    {
      "type": "lpf2_mario_barcode",
      "message0": "%1 Mario barcode",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getMarioDropdown }
      ],
      "output": "Number",
      "colour": 80,
      "tooltip": "Barcode tile under Mario now (1-210), 0 = none."
    },
    {
      "type": "lpf2_mario_last_barcode",
      "message0": "%1 Mario last barcode",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getMarioDropdown }
      ],
      "output": "Number",
      "colour": 80,
      "tooltip": "Last barcode tile scanned (kept after Mario leaves the tile), 0 = none yet."
    },
    {
      "type": "lpf2_mario_barcode_new",
      "message0": "%1 Mario new barcode scanned?",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getMarioDropdown }
      ],
      "output": "Boolean",
      "colour": 80,
      "tooltip": "True once for each new scan (the same tile scanned again after leaving it counts too), then false until the next scan. Read the number with 'last barcode'."
    },
    {
      "type": "lpf2_mario_color",
      "message0": "%1 Mario color",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getMarioDropdown }
      ],
      "output": "Number",
      "colour": 80,
      "tooltip": "Color code under Mario, 0 = none (or a barcode). Compare it with the Mario color block."
    },
    {
      "type": "lpf2_mario_color_check",
      "message0": "%1 Mario color %2 %3 ?",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getMarioDropdown },
        { "type": "field_dropdown", "name": "WHEN", "options": [["was", "WAS"], ["is", "IS"]] },
        { "type": "input_value", "name": "COLOR", "check": "Number" }
      ],
      "inputsInline": true,
      "output": "Boolean",
      "colour": 80,
      "tooltip": "is: the color under Mario now is this one. was: true once each time Mario scanned this color (it went onto it from another color or none), then false until the next time; each color is kept apart."
    },
    {
      "type": "lpf2_mario_rgb",
      "message0": "%1 Mario RGB %2",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getMarioDropdown },
        { "type": "input_value", "name": "CH", "check": "Number" }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 80,
      "tooltip": "Raw red / green / blue value 0-255. Switches the sensor to RGB mode: no barcodes / colors are seen until a barcode or color block switches it back."
    },
    {
      "type": "lpf2_mario_pants",
      "message0": "%1 Mario pants",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getMarioDropdown }
      ],
      "output": "Number",
      "colour": 80,
      "tooltip": "Pants code, 0 = none. Compare it with the Mario pants block."
    }

  ]);

  // ---------------- SPIKE (LegoSpike3) BLOCKS ----------------
  Blockly.defineBlocksWithJsonArray([
    {
      "type": "spike_get_color",
      "message0": "%1 port %2 color",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        },
        {
          "type": "input_value",
          "name": "PORT",
          "check": [
            "Number",
            "String"
          ],
          "shadow": {
            "type": "spike_ports",
            "fields": {
              "SPIKEPORTS": "A"
            }
          }
        }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 200,
      "tooltip": "Color sensor: 0 black, 1 magenta, 2 purple, 3 blue, 4 azure, 5 turquoise, 6 green, 7 yellow, 8 orange, 9 red, 10 white, -1 none."
    },
    {
      "type": "spike_get_colorname",
      "message0": "%1 port %2 color name",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        },
        {
          "type": "input_value",
          "name": "PORT",
          "check": [
            "Number",
            "String"
          ],
          "shadow": {
            "type": "spike_ports",
            "fields": {
              "SPIKEPORTS": "A"
            }
          }
        }
      ],
      "inputsInline": true,
      "output": "String",
      "colour": 200,
      "tooltip": "Color sensor: the color as a word (black, blue, green, ...)."
    },
    {
      "type": "spike_get_reflection",
      "message0": "%1 port %2 reflection",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        },
        {
          "type": "input_value",
          "name": "PORT",
          "check": [
            "Number",
            "String"
          ],
          "shadow": {
            "type": "spike_ports",
            "fields": {
              "SPIKEPORTS": "A"
            }
          }
        }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 200,
      "tooltip": "Color sensor: reflected light 0-100. The hub sends it as an extra byte that LEGO does not document, so check it against your sensor."
    },
    {
      "type": "spike_get_rgb",
      "message0": "%1 port %2 RGB %3",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        },
        {
          "type": "input_value",
          "name": "PORT",
          "check": [
            "Number",
            "String"
          ],
          "shadow": {
            "type": "spike_ports",
            "fields": {
              "SPIKEPORTS": "A"
            }
          }
        },
        {
          "type": "field_dropdown",
          "name": "CHANNEL",
          "options": [
            [
              "red",
              "0"
            ],
            [
              "green",
              "1"
            ],
            [
              "blue",
              "2"
            ]
          ]
        }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 200,
      "tooltip": "Color sensor: raw red / green / blue value (0-1024)."
    },
    {
      "type": "spike_get_distance",
      "message0": "%1 port %2 distance (mm)",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        },
        {
          "type": "input_value",
          "name": "PORT",
          "check": [
            "Number",
            "String"
          ],
          "shadow": {
            "type": "spike_ports",
            "fields": {
              "SPIKEPORTS": "A"
            }
          }
        }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 200,
      "tooltip": "Distance sensor in millimetres. -1 means nothing in range."
    },
    {
      "type": "spike_get_force",
      "message0": "%1 port %2 force",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        },
        {
          "type": "input_value",
          "name": "PORT",
          "check": [
            "Number",
            "String"
          ],
          "shadow": {
            "type": "spike_ports",
            "fields": {
              "SPIKEPORTS": "A"
            }
          }
        }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 200,
      "tooltip": "Force sensor: the force value reported by the hub."
    },
    {
      "type": "spike_force_pressed",
      "message0": "%1 port %2 force sensor pressed?",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        },
        {
          "type": "input_value",
          "name": "PORT",
          "check": [
            "Number",
            "String"
          ],
          "shadow": {
            "type": "spike_ports",
            "fields": {
              "SPIKEPORTS": "A"
            }
          }
        }
      ],
      "inputsInline": true,
      "output": "Boolean",
      "colour": 200,
      "tooltip": "Force sensor: true while the button is pressed."
    },
    {
      "type": "spike_get_rot",
      "message0": "%1 mot %2 rel.Pos",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        },
        {
          "type": "input_value",
          "name": "PORT",
          "check": [
            "Number",
            "String"
          ],
          "shadow": {
            "type": "spike_ports",
            "fields": {
              "SPIKEPORTS": "A"
            }
          }
        }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 200,
      "tooltip": "Motor relative position in degrees since the last reset (use the 'set rel.pos' block to reset it)."
    },
    {
      "type": "spike_get_motor",
      "message0": "%1 mot %2 %3",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        },
        {
          "type": "input_value",
          "name": "PORT",
          "check": [
            "Number",
            "String"
          ],
          "shadow": {
            "type": "spike_ports",
            "fields": {
              "SPIKEPORTS": "A"
            }
          }
        },
        {
          "type": "field_dropdown",
          "name": "QTY",
          "options": [
            [
              "abs.Pos (-180..179)",
              "ABS"
            ],
            [
              "speed (deg/s)",
              "SPEED"
            ],
            [
              "power",
              "POWER"
            ]
          ]
        }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 200,
      "tooltip": "Motor: absolute position (-180 to 179, the motor's own zero mark), speed in degrees per second, or power."
    },
    {
      "type": "spike_is_attached",
      "message0": "%1 port %2 has %3",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        },
        {
          "type": "input_value",
          "name": "PORT",
          "check": [
            "Number",
            "String"
          ],
          "shadow": {
            "type": "spike_ports",
            "fields": {
              "SPIKEPORTS": "A"
            }
          }
        },
        {
          "type": "field_dropdown",
          "name": "KIND",
          "options": [
            [
              "anything",
              "ANY"
            ],
            [
              "motor",
              "motor"
            ],
            [
              "color sensor",
              "color"
            ],
            [
              "distance sensor",
              "distance"
            ],
            [
              "force sensor",
              "force"
            ],
            [
              "3x3 matrix",
              "matrix3x3"
            ]
          ]
        }
      ],
      "inputsInline": true,
      "output": "Boolean",
      "colour": 200,
      "tooltip": "True if the hub currently reports this kind of device on the port."
    },
    {
      "type": "spike_get_tilt",
      "message0": "%1 tilt %2",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        },
        {
          "type": "input_value",
          "name": "AXIS",
          "check": [
            "Number"
          ],
          "shadow": {
            "type": "spike_tiltaxis",
            "fields": {
              "SPIKETILT": "0"
            }
          }
        }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 200,
      "tooltip": "Hub angle in degrees: Pitch=0, Roll=1, Yaw=2."
    },
    {
      "type": "spike_get_accel",
      "message0": "%1 acceleration %2",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        },
        {
          "type": "input_value",
          "name": "AXIS",
          "check": [
            "Number"
          ],
          "shadow": {
            "type": "spike_axis",
            "fields": {
              "SPIKEAXIS": "0"
            }
          }
        }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 200,
      "tooltip": "Hub accelerometer: X=0, Y=1, Z=2."
    },
    {
      "type": "spike_get_gyro",
      "message0": "%1 gyro rate %2",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        },
        {
          "type": "input_value",
          "name": "AXIS",
          "check": [
            "Number"
          ],
          "shadow": {
            "type": "spike_axis",
            "fields": {
              "SPIKEAXIS": "0"
            }
          }
        }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 200,
      "tooltip": "Hub gyroscope rotation rate: X=0, Y=1, Z=2."
    },
    {
      "type": "spike_get_battery",
      "message0": "%1 battery %%",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 200,
      "tooltip": "Battery level 0-100 %."
    },
    {
      "type": "spike_helper_upload",
      "message0": "%1 Upload Motor Helper slot %2",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        },
        {
          "type": "input_value",
          "name": "SLOT",
          "check": [
            "Number"
          ],
          "shadow": {
            "type": "math_number",
            "fields": {
              "NUM": 19
            }
          }
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 200,
      "tooltip": "Uploads the motor helper program to a hub slot and starts it. Required once before any motor block (the helper also drives the matrix, speaker and hub light). It replaces whatever program is in that slot."
    },
    {
      "type": "spike_helper_stop",
      "message0": "%1 Stop Motor Helper",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 200,
      "tooltip": "Stops the motors and the helper program on the hub."
    },
    {
      "type": "spike_mot_power",
      "message0": "%1 mot %2 pwr %3",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        },
        {
          "type": "input_value",
          "name": "PORT",
          "check": [
            "Number",
            "String"
          ],
          "shadow": {
            "type": "spike_ports",
            "fields": {
              "SPIKEPORTS": "A"
            }
          }
        },
        {
          "type": "input_value",
          "name": "PWR",
          "check": [
            "Number"
          ],
          "shadow": {
            "type": "math_number",
            "fields": {
              "NUM": 50
            }
          }
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 200,
      "tooltip": "Raw power -100..100 % (no speed regulation)."
    },
    {
      "type": "spike_mot_speed",
      "message0": "%1 mot %2 speed %3",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        },
        {
          "type": "input_value",
          "name": "PORT",
          "check": [
            "Number",
            "String"
          ],
          "shadow": {
            "type": "spike_ports",
            "fields": {
              "SPIKEPORTS": "A"
            }
          }
        },
        {
          "type": "input_value",
          "name": "SPEED",
          "check": [
            "Number"
          ],
          "shadow": {
            "type": "math_number",
            "fields": {
              "NUM": 50
            }
          }
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 200,
      "tooltip": "Run at a regulated speed, -100..100 % (100 % is about 1000 deg/s). Keeps running until another motor block or stop."
    },
    {
      "type": "spike_mot_angle",
      "message0": "%1 mot %2 angle %3 speed %4 stop %5 wait %6",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        },
        {
          "type": "input_value",
          "name": "PORT",
          "check": [
            "Number",
            "String"
          ],
          "shadow": {
            "type": "spike_ports",
            "fields": {
              "SPIKEPORTS": "A"
            }
          }
        },
        {
          "type": "input_value",
          "name": "ANGLE",
          "check": [
            "Number"
          ],
          "shadow": {
            "type": "math_number",
            "fields": {
              "NUM": 360
            }
          }
        },
        {
          "type": "input_value",
          "name": "SPEED",
          "check": [
            "Number"
          ],
          "shadow": {
            "type": "math_number",
            "fields": {
              "NUM": 50
            }
          }
        },
        {
          "type": "input_value",
          "name": "STOP",
          "check": [
            "Number"
          ],
          "shadow": {
            "type": "spike_stopmode",
            "fields": {
              "SPIKESTOP": "1"
            }
          }
        },
        {
          "type": "field_checkbox",
          "name": "WAIT",
          "checked": true
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 200,
      "tooltip": "Turn by a number of degrees (negative = reverse). 'wait' unchecked: continue right away so several motors can move together."
    },
    {
      "type": "spike_mot_time",
      "message0": "%1 mot %2 ms %3 speed %4 stop %5 wait %6",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        },
        {
          "type": "input_value",
          "name": "PORT",
          "check": [
            "Number",
            "String"
          ],
          "shadow": {
            "type": "spike_ports",
            "fields": {
              "SPIKEPORTS": "A"
            }
          }
        },
        {
          "type": "input_value",
          "name": "TIME",
          "check": [
            "Number"
          ],
          "shadow": {
            "type": "math_number",
            "fields": {
              "NUM": 1000
            }
          }
        },
        {
          "type": "input_value",
          "name": "SPEED",
          "check": [
            "Number"
          ],
          "shadow": {
            "type": "math_number",
            "fields": {
              "NUM": 50
            }
          }
        },
        {
          "type": "input_value",
          "name": "STOP",
          "check": [
            "Number"
          ],
          "shadow": {
            "type": "spike_stopmode",
            "fields": {
              "SPIKESTOP": "1"
            }
          }
        },
        {
          "type": "field_checkbox",
          "name": "WAIT",
          "checked": true
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 200,
      "tooltip": "Run for a time in milliseconds. 'wait' unchecked: continue right away."
    },
    {
      "type": "spike_mot_goto",
      "message0": "%1 mot %2 abs.pos %3 speed %4 dir %5 stop %6 wait %7",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        },
        {
          "type": "input_value",
          "name": "PORT",
          "check": [
            "Number",
            "String"
          ],
          "shadow": {
            "type": "spike_ports",
            "fields": {
              "SPIKEPORTS": "A"
            }
          }
        },
        {
          "type": "input_value",
          "name": "POS",
          "check": [
            "Number"
          ],
          "shadow": {
            "type": "math_number",
            "fields": {
              "NUM": 0
            }
          }
        },
        {
          "type": "input_value",
          "name": "SPEED",
          "check": [
            "Number"
          ],
          "shadow": {
            "type": "math_number",
            "fields": {
              "NUM": 50
            }
          }
        },
        {
          "type": "input_value",
          "name": "DIR",
          "check": [
            "Number"
          ],
          "shadow": {
            "type": "spike_direction",
            "fields": {
              "SPIKEDIR": "2"
            }
          }
        },
        {
          "type": "input_value",
          "name": "STOP",
          "check": [
            "Number"
          ],
          "shadow": {
            "type": "spike_stopmode",
            "fields": {
              "SPIKESTOP": "2"
            }
          }
        },
        {
          "type": "field_checkbox",
          "name": "WAIT",
          "checked": true
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 200,
      "tooltip": "Go to an ABSOLUTE position (-180..179, the motor's own zero mark) and hold it."
    },
    {
      "type": "spike_mot_gotorel",
      "message0": "%1 mot %2 rel.pos %3 speed %4 stop %5 wait %6",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        },
        {
          "type": "input_value",
          "name": "PORT",
          "check": [
            "Number",
            "String"
          ],
          "shadow": {
            "type": "spike_ports",
            "fields": {
              "SPIKEPORTS": "A"
            }
          }
        },
        {
          "type": "input_value",
          "name": "POS",
          "check": [
            "Number"
          ],
          "shadow": {
            "type": "math_number",
            "fields": {
              "NUM": 0
            }
          }
        },
        {
          "type": "input_value",
          "name": "SPEED",
          "check": [
            "Number"
          ],
          "shadow": {
            "type": "math_number",
            "fields": {
              "NUM": 50
            }
          }
        },
        {
          "type": "input_value",
          "name": "STOP",
          "check": [
            "Number"
          ],
          "shadow": {
            "type": "spike_stopmode",
            "fields": {
              "SPIKESTOP": "2"
            }
          }
        },
        {
          "type": "field_checkbox",
          "name": "WAIT",
          "checked": true
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 200,
      "tooltip": "Go to a position on the RELATIVE counter (see 'rel.Pos' and 'set rel.pos')."
    },
    {
      "type": "spike_mot_stop",
      "message0": "%1 mot %2 stop %3",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        },
        {
          "type": "input_value",
          "name": "PORT",
          "check": [
            "Number",
            "String"
          ],
          "shadow": {
            "type": "spike_ports",
            "fields": {
              "SPIKEPORTS": "A"
            }
          }
        },
        {
          "type": "input_value",
          "name": "STOP",
          "check": [
            "Number"
          ],
          "shadow": {
            "type": "spike_stopmode",
            "fields": {
              "SPIKESTOP": "1"
            }
          }
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 200,
      "tooltip": "Stop a motor: COAST=0, BRAKE=1, HOLD=2, ..."
    },
    {
      "type": "spike_mot_reset",
      "message0": "%1 mot %2 set rel.pos to %3",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        },
        {
          "type": "input_value",
          "name": "PORT",
          "check": [
            "Number",
            "String"
          ],
          "shadow": {
            "type": "spike_ports",
            "fields": {
              "SPIKEPORTS": "A"
            }
          }
        },
        {
          "type": "input_value",
          "name": "COUNT",
          "check": [
            "Number"
          ],
          "shadow": {
            "type": "math_number",
            "fields": {
              "NUM": 0
            }
          }
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 200,
      "tooltip": "Set the motor's relative position counter (usually 0)."
    },
    {
      "type": "spike_mot_stopall",
      "message0": "%1 all motors stop",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 200,
      "tooltip": "Stops every motor (coast)."
    },
    {
      "type": "spike_mot_accel",
      "message0": "%1 motor accel %2 deg/s²",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        },
        {
          "type": "input_value",
          "name": "ACCEL",
          "check": [
            "Number"
          ],
          "shadow": {
            "type": "math_number",
            "fields": {
              "NUM": 10000
            }
          }
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 200,
      "tooltip": "Acceleration and deceleration used by the motor blocks that follow (default 10000; LEGO's own default of 1000 feels sluggish)."
    },
    {
      "type": "spike_mot_watchdog",
      "message0": "%1 motor watchdog %2 ms",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        },
        {
          "type": "input_value",
          "name": "MS",
          "check": [
            "Number"
          ],
          "shadow": {
            "type": "math_number",
            "fields": {
              "NUM": 1000
            }
          }
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 200,
      "tooltip": "Safety: the helper stops every motor if it receives nothing for this time. 0 switches it off."
    },
    {
      "type": "spike_matrix_pixel",
      "message0": "%1 matrix x %2 y %3 brightness %4",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        },
        {
          "type": "input_value",
          "name": "X",
          "check": [
            "Number"
          ],
          "shadow": {
            "type": "math_number",
            "fields": {
              "NUM": 2
            }
          }
        },
        {
          "type": "input_value",
          "name": "Y",
          "check": [
            "Number"
          ],
          "shadow": {
            "type": "math_number",
            "fields": {
              "NUM": 2
            }
          }
        },
        {
          "type": "input_value",
          "name": "BRIGHT",
          "check": [
            "Number"
          ],
          "shadow": {
            "type": "math_number",
            "fields": {
              "NUM": 100
            }
          }
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 200,
      "tooltip": "Light one pixel of the hub's 5x5 matrix. x = 0..4 (left to right), y = 0..4 (top to bottom), brightness 0..100. Needs the motor helper."
    },
    {
      "type": "spike_matrix_clear",
      "message0": "%1 matrix clear",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 200,
      "tooltip": "Turn all matrix pixels off. Needs the motor helper."
    },
    {
      "type": "spike_matrix_image",
      "message0": "%1 matrix image %2 %3 %4 %5 %6",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        },
        {
          "type": "field_input",
          "name": "ROW0",
          "text": "09090"
        },
        {
          "type": "field_input",
          "name": "ROW1",
          "text": "99999"
        },
        {
          "type": "field_input",
          "name": "ROW2",
          "text": "99999"
        },
        {
          "type": "field_input",
          "name": "ROW3",
          "text": "09990"
        },
        {
          "type": "field_input",
          "name": "ROW4",
          "text": "00900"
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 200,
      "tooltip": "Show a 5x5 image. Each row is 5 digits, 0 (off) to 9 (brightest). Needs the motor helper."
    },
    {
      "type": "spike_matrix_text",
      "message0": "%1 matrix text %2 wait %3",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        },
        {
          "type": "input_value",
          "name": "TEXT",
          "check": [
            "String",
            "Number"
          ],
          "shadow": {
            "type": "text",
            "fields": {
              "TEXT": "Hi"
            }
          }
        },
        {
          "type": "field_checkbox",
          "name": "WAIT",
          "checked": true
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 200,
      "tooltip": "Scroll text on the matrix. 'wait' checked: continue when the text is finished. Needs the motor helper."
    },
    {
      "type": "spike_beep",
      "message0": "%1 beep %2 Hz %3 ms vol %4 wait %5",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        },
        {
          "type": "input_value",
          "name": "FREQ",
          "check": [
            "Number"
          ],
          "shadow": {
            "type": "math_number",
            "fields": {
              "NUM": 880
            }
          }
        },
        {
          "type": "input_value",
          "name": "MS",
          "check": [
            "Number"
          ],
          "shadow": {
            "type": "math_number",
            "fields": {
              "NUM": 200
            }
          }
        },
        {
          "type": "input_value",
          "name": "VOL",
          "check": [
            "Number"
          ],
          "shadow": {
            "type": "math_number",
            "fields": {
              "NUM": 50
            }
          }
        },
        {
          "type": "field_checkbox",
          "name": "WAIT",
          "checked": true
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 200,
      "tooltip": "Play a tone on the hub speaker. Needs the motor helper."
    },
    {
      "type": "spike_hublight",
      "message0": "%1 hub light color %2",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        },
        {
          "type": "input_value",
          "name": "COLOR",
          "check": [
            "Number"
          ],
          "shadow": {
            "type": "spike_colors",
            "fields": {
              "SPIKECOLOR": "6"
            }
          }
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 200,
      "tooltip": "Color of the hub's power-button light: 0 black, 1 magenta, 2 purple, 3 blue, 4 azure, 5 turquoise, 6 green, 7 yellow, 8 orange, 9 red, 10 white. Needs the motor helper."
    },
    {
      "type": "spike_start_slot",
      "message0": "%1 start program in slot %2",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        },
        {
          "type": "input_value",
          "name": "SLOT",
          "check": [
            "Number"
          ],
          "shadow": {
            "type": "math_number",
            "fields": {
              "NUM": 0
            }
          }
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 200,
      "tooltip": "Start the program stored in a hub slot (0-19)."
    },
    {
      "type": "spike_stop_slot",
      "message0": "%1 stop program in slot %2",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        },
        {
          "type": "input_value",
          "name": "SLOT",
          "check": [
            "Number"
          ],
          "shadow": {
            "type": "math_number",
            "fields": {
              "NUM": 0
            }
          }
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 200,
      "tooltip": "Stop the program running in a hub slot (0-19)."
    },
    {
      "type": "spike_msg_send",
      "message0": "%1 send message %2",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        },
        {
          "type": "input_value",
          "name": "MSG",
          "check": [
            "String",
            "Number"
          ],
          "shadow": {
            "type": "text",
            "fields": {
              "TEXT": "Ping"
            }
          }
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 200,
      "tooltip": "Send a text message to the program running on the hub (numbers are sent as text). The hub program must register a tunnel callback (hub.config[\"module_tunnel\"].callback(fn)). The motor helper does not read messages."
    },
    {
      "type": "spike_msg_available",
      "message0": "%1 message received?",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        }
      ],
      "inputsInline": true,
      "output": "Boolean",
      "colour": 200,
      "tooltip": "True if the hub program has sent a message that has not been read yet."
    },
    {
      "type": "spike_msg_read",
      "message0": "%1 read message",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        }
      ],
      "inputsInline": true,
      "output": "String",
      "colour": 200,
      "tooltip": "Returns the oldest unread message from the hub program (text), or an empty text if there is none."
    },
    {
      "type": "spike_msg_wait",
      "message0": "%1 wait message starting with %2 timeout (s) %3",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        },
        {
          "type": "input_value",
          "name": "PREFIX",
          "check": [
            "String"
          ],
          "shadow": {
            "type": "text",
            "fields": {
              "TEXT": ""
            }
          }
        },
        {
          "type": "input_value",
          "name": "TIMEOUT",
          "check": [
            "Number"
          ],
          "shadow": {
            "type": "math_number",
            "fields": {
              "NUM": 5
            }
          }
        }
      ],
      "inputsInline": true,
      "output": "String",
      "colour": 200,
      "tooltip": "Waits for the next unread message that starts with the given text (empty text = any message). Returns the message, or an empty text on timeout."
    },
    {
      "type": "spike_msg_clear",
      "message0": "%1 clear messages",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 200,
      "tooltip": "Forget all unread messages."
    },
    {
      "type": "spike_sethubname",
      "message0": "%1 Set Hub Name %2",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        },
        {
          "type": "input_value",
          "name": "HUBNAME",
          "check": [
            "String"
          ],
          "shadow": {
            "type": "text",
            "fields": {
              "TEXT": "MySpike"
            }
          }
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 200,
      "tooltip": "Set the hub's Bluetooth name (max 29 characters)."
    },
    {
      "type": "spike_upload_program",
      "message0": "%1 upload program to slot %2 code %3 start %4",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        },
        {
          "type": "input_value",
          "name": "SLOT",
          "check": [
            "Number"
          ],
          "shadow": {
            "type": "math_number",
            "fields": {
              "NUM": 1
            }
          }
        },
        {
          "type": "input_value",
          "name": "CODE",
          "check": [
            "String"
          ],
          "shadow": {
            "type": "text",
            "fields": {
              "TEXT": "print('Hello')"
            }
          }
        },
        {
          "type": "field_checkbox",
          "name": "START",
          "checked": false
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 200,
      "tooltip": "Upload MicroPython source code to a hub slot (it is stored as program.py) and optionally start it. It replaces what is in that slot."
    },
    {
      "type": "spike_program_running",
      "message0": "%1 hub program running?",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        }
      ],
      "inputsInline": true,
      "output": "Boolean",
      "colour": 200,
      "tooltip": "True while a program is running on the hub."
    },
    {
      "type": "spike_helper_ready",
      "message0": "%1 motor helper ready?",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        }
      ],
      "inputsInline": true,
      "output": "Boolean",
      "colour": 200,
      "tooltip": "True when the motor helper is running on the hub."
    },
    {
      "type": "spike_set_interval",
      "message0": "%1 sensor update interval %2 ms",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "DEVICE",
          "options": getSpike3Dropdown
        },
        {
          "type": "input_value",
          "name": "MS",
          "check": [
            "Number"
          ],
          "shadow": {
            "type": "math_number",
            "fields": {
              "NUM": 50
            }
          }
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 200,
      "tooltip": "How often the hub sends its sensor values (default 50 ms). Longer = less Bluetooth traffic."
    },
    {
      "type": "spike_ports",
      "message0": "%1",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "SPIKEPORTS",
          "options": [
            [
              "A",
              "A"
            ],
            [
              "B",
              "B"
            ],
            [
              "C",
              "C"
            ],
            [
              "D",
              "D"
            ],
            [
              "E",
              "E"
            ],
            [
              "F",
              "F"
            ]
          ]
        }
      ],
      "output": "String",
      "colour": 200,
      "tooltip": "Returns a SPIKE port letter (A-F)."
    },
    {
      "type": "spike_stopmode",
      "message0": "%1",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "SPIKESTOP",
          "options": [
            [
              "COAST",
              "0"
            ],
            [
              "BRAKE",
              "1"
            ],
            [
              "HOLD",
              "2"
            ],
            [
              "CONTINUE",
              "3"
            ],
            [
              "SMART COAST",
              "4"
            ],
            [
              "SMART BRAKE",
              "5"
            ]
          ]
        }
      ],
      "output": "Number",
      "colour": 200,
      "tooltip": "Motor stop mode: COAST=0 (free), BRAKE=1, HOLD=2 (actively holds the position), CONTINUE=3 (keep going), SMART COAST=4, SMART BRAKE=5."
    },
    {
      "type": "spike_direction",
      "message0": "%1",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "SPIKEDIR",
          "options": [
            [
              "SHORTEST",
              "2"
            ],
            [
              "CLOCKWISE",
              "0"
            ],
            [
              "COUNTER-CLOCKWISE",
              "1"
            ],
            [
              "LONGEST",
              "3"
            ]
          ]
        }
      ],
      "output": "Number",
      "colour": 200,
      "tooltip": "Direction to reach an absolute position: SHORTEST=2, CLOCKWISE=0, COUNTER-CLOCKWISE=1, LONGEST=3."
    },
    {
      "type": "spike_axis",
      "message0": "%1",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "SPIKEAXIS",
          "options": [
            [
              "X",
              "0"
            ],
            [
              "Y",
              "1"
            ],
            [
              "Z",
              "2"
            ]
          ]
        }
      ],
      "output": "Number",
      "colour": 200,
      "tooltip": "Returns an axis number (X=0, Y=1, Z=2)."
    },
    {
      "type": "spike_tiltaxis",
      "message0": "%1",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "SPIKETILT",
          "options": [
            [
              "Pitch",
              "0"
            ],
            [
              "Roll",
              "1"
            ],
            [
              "Yaw",
              "2"
            ]
          ]
        }
      ],
      "output": "Number",
      "colour": 200,
      "tooltip": "Returns a hub angle number (Pitch=0, Roll=1, Yaw=2)."
    },
    {
      "type": "spike_colors",
      "message0": "%1",
      "args0": [
        {
          "type": "field_dropdown",
          "name": "SPIKECOLOR",
          "options": [
            [
              "black",
              "0"
            ],
            [
              "magenta",
              "1"
            ],
            [
              "purple",
              "2"
            ],
            [
              "blue",
              "3"
            ],
            [
              "azure",
              "4"
            ],
            [
              "turquoise",
              "5"
            ],
            [
              "green",
              "6"
            ],
            [
              "yellow",
              "7"
            ],
            [
              "orange",
              "8"
            ],
            [
              "red",
              "9"
            ],
            [
              "white",
              "10"
            ]
          ]
        }
      ],
      "output": "Number",
      "colour": 200,
      "tooltip": "Returns a SPIKE color number (0 black, 1 magenta, 2 purple, 3 blue, 4 azure, 5 turquoise, 6 green, 7 yellow, 8 orange, 9 red, 10 white). Use it to compare with the color sensor or to set the hub light."
    }
  ]);

  // Multi-line text for MicroPython code (the standard text block is single-line). Falls back to a single-line field if the
  // multi-line field plugin is not loaded, so a missing field type can never break the toolbox.
  Blockly.Blocks['spike_code'] = {
    init: function () {
      const FieldClass = getMultilineFieldClass() || Blockly.FieldTextInput;
      this.appendDummyInput().appendField(new FieldClass("print('Hello')"), "CODE");
      this.setOutput(true, "String");
      this.setColour(200);
      this.setTooltip("Multi-line text, meant for MicroPython code (keeps line breaks and indentation). Plug it into 'upload program'.");
    }
  };

  // Generic multi-line text (Text category). Same field as spike_code; outputs a normal String, so every text block accepts it.
  Blockly.Blocks['lego_text_multiline'] = {
    init: function () {
      const FieldClass = getMultilineFieldClass() || Blockly.FieldTextInput;
      this.appendDummyInput().appendField(new FieldClass(""), "TEXT");
      this.setOutput(true, "String");
      this.setStyle("text_blocks");
      this.setTooltip("Multi-line text: press Enter inside it for a new line. Works with all the text blocks.");
    }
  };

  // Hub buttons: reported by the motor helper (v3+), they are not part of the hub's Bluetooth sensor stream.
  Blockly.defineBlocksWithJsonArray([
    {
      "type": "spike_button",
      "message0": "%1 button %2 %3",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getSpike3Dropdown },
        { "type": "field_dropdown", "name": "SIDE", "options": [["left", "left"], ["right", "right"]] },
        { "type": "field_dropdown", "name": "MODE", "options": [["is held", "held"], ["is released", "released"], ["was pressed", "waspressed"], ["was released", "wasreleased"]] }
      ],
      "inputsInline": true,
      "output": "Boolean",
      "colour": 200,
      "tooltip": "Left or right hub button. NEEDS the motor helper to be uploaded and running on the hub (Spike > Output > Upload Motor Helper): the buttons are not part of the hub's Bluetooth sensor data, the helper watches them. 'is held' / 'is released' = the state right now. 'was pressed' / 'was released' = it happened since the last time this block was checked (then it resets), so a quick tap is not missed."
    }
  ]);

  // ---------------- WeDo 2.0 BLOCKS ----------------
  Blockly.defineBlocksWithJsonArray([
    {
      "type": "wedo2_get_distance",
      "message0": "%1 port %2 Distance",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getWeDo2Dropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": ["Number", "String"]
        }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 90,
      "tooltip": "Returns the Distance approx. 0-8 cm"
    },
    {
      "type": "wedo2_get_tilt",
      "message0": "%1 port %2 Tilt axis %3",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getWeDo2Dropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": ["Number", "String"]
        },
        { "type": "field_dropdown", "name": "AXIS", "options": [["x", "x"],["y", "y"]] }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 90,
      "tooltip": "Returns the Tilt -45 to +45 degrees"
    },
    {
      "type": "wedo2_isButtonPressed",
      "message0": "%1 Button Pressed?",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getWeDo2Dropdown }
      ],
      "inputsInline": true,
      "output": "Boolean",
      "colour": 90,
      "tooltip": "Returns the Button status: false=Not Pressed, true=Pressed"
    },
    {
      "type": "wedo2_mot_power",
      "message0": "%1 mot %2 pwr %3",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getWeDo2Dropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": ["Number", "String"]
        },
        {
          "type": "input_value",
          "name": "PWR",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 50 }
          }
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 90,
      "tooltip": "Turn ON when power = -100 - +100, 0=FLOAT, 127=BRAKE"
    },
    {
      "type": "wedo2_mot_stop",
      "message0": "%1 mot %2 stop brake %3",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getWeDo2Dropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": ["Number", "String"]
        },
        {
          "type": "input_value",
          "name": "BRAKE",
          "check": ["Number", "Boolean"]
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 90,
      "tooltip": "Stop Motor, Brake: 0=FLOAT, >0=BRAKE"
    },
    {
      "type": "wedo2_mot_time",
      "message0": "%1 mot %2 ms %3 power %4 brake %5 wait %6",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getWeDo2Dropdown },
        {
          "type": "input_value",
          "name": "PORT",
          "check": ["Number", "String"]
        },
        {
          "type": "input_value",
          "name": "TIME",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 1000 }
          }
        },
        {
          "type": "input_value",
          "name": "POWER",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 50 }
          }
        },
        {
          "type": "input_value",
          "name": "BRAKE",
          "check": ["Number"],
        },
        {
          "type": "field_checkbox",
          "name": "WAIT",
          "checked": true
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 90,
      "tooltip": "Run the motor for a time in milliseconds, then float (brake 0) or brake (>0). Wait unchecked: the program goes on at once, the motor stops by itself."
    },
    {
      "type": "wedo2_led",
      "message0": "%1 LED Color %2",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getWeDo2Dropdown },
        {
          "type": "input_value",
          "name": "COLOR",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 10 }
          }
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 90,
      "tooltip": "Hub LED Color: 0=Off, 1 to 10 (3=Blue, 5=Green, 7=Yellow, 9=Red, 10=White)"
    }

  ]);  

  // ---------------- Lego ToyPad BLOCKS ----------------
  Blockly.defineBlocksWithJsonArray([
    {
      "type": "tpad_get_taghex",
      "message0": "%1 Tag Hex Region %2",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getTPadDropdown },
        {
          "type": "input_value",
          "name": "REGION",
          "check": "Number"
        }
      ],
      "inputsInline": true,
      "output": "String",
      "colour": 140,
      "tooltip": "Returns Tag UID Hex string OR 'NOTAG' if no tag is detected."
    },
    {
      "type": "tpad_set_led",
      "message0": "%1 set color %2 R:%3 G:%4 B:%5",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getTPadDropdown },
        {
          "type": "input_value",
          "name": "REGION",
          "check": "Number"
        },
        {
          "type": "input_value",
          "name": "ColorR",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 255 }
          }
        },
        {
          "type": "input_value",
          "name": "ColorG",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 255 }
          }
        },
        {
          "type": "input_value",
          "name": "ColorB",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 255 }
          }
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 140,
      "tooltip": "Set Led Color for a given Region"
    },
    {
      "type": "tpad_set_led_cp",
      "message0": "%1 set color %2 %3",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getTPadDropdown },
        {
          "type": "input_value",
          "name": "REGION",
          "check": "Number"
        },
        {
          "type": "field_colour",
          "name": "COLOR",
          "default": "#ffffff"
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 140,
      "tooltip": "Set Led Color for a given Region"
    },
    {
      "type": "tpad_set_led_sliders",
      "message0": "%1 set color %2 %3",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getTPadDropdown },
        { "type": "input_value", "name": "REGION", "check": "Number" },
        { "type": "field_rgb_slider", "name": "RGB_VALUE", "r": 255, "g": 255, "b": 255 }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 140,
      "tooltip": "Set Led Color for a given Region"
    },
    {
      "type": "tpad_set_leds_sliders",
      "message0": "%1 set color C:%2 L:%3 R:%4",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getTPadDropdown },
        { "type": "field_rgb_slider", "name": "RGB_VALUE_C", "r": 255, "g": 0, "b": 0 },
        { "type": "field_rgb_slider", "name": "RGB_VALUE_L", "r": 0, "g": 255, "b": 0 },
        { "type": "field_rgb_slider", "name": "RGB_VALUE_R", "r": 0, "g": 0, "b": 255 }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 140,
      "tooltip": "Set Led Color for all Region"
    },    
    {
      "type": "tpad_led_off",
      "message0": "%1 LED off %2",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getTPadDropdown },
        {
          "type": "input_value",
          "name": "REGION",
          "check": "Number"
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 140,
      "tooltip": "Turn off LED for a given Region"
    },
    {
      "type": "tpad_flash_led",
      "message0": "%1 flash %2 R:%3 G:%4 B:%5\nt1:%6 t2:%7 cnt:%8",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getTPadDropdown },
        {
          "type": "input_value",
          "name": "REGION",
          "check": "Number"
        },
        {
          "type": "input_value",
          "name": "ColorR",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 255 }
          }
        },
        {
          "type": "input_value",
          "name": "ColorG",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 255 }
          }
        },
        {
          "type": "input_value",
          "name": "ColorB",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 255 }
          }
        },
        {
          "type": "input_value",
          "name": "T1",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 10 }
          }
        },
        {
          "type": "input_value",
          "name": "T2",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 10 }
          }
        },
        {
          "type": "input_value",
          "name": "CNT",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 255 }
          }
        }

      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 140,
      "tooltip": "Flash LED for a given Region, cnt=255 means flash forever"
    },
    {
      "type": "tpad_flash_led_sliders",
      "message0": "%1 flash %2 %3\nt1:%4 t2:%5 cnt:%6",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getTPadDropdown },
        {
          "type": "input_value",
          "name": "REGION",
          "check": "Number"
        },
        { "type": "field_rgb_slider", "name": "RGB_VALUE", "r": 255, "g": 255, "b": 255 },
        {
          "type": "input_value",
          "name": "T1",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 10 }
          }
        },
        {
          "type": "input_value",
          "name": "T2",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 10 }
          }
        },
        {
          "type": "input_value",
          "name": "CNT",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 255 }
          }
        }

      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 140,
      "tooltip": "Flash LED for a given Region, cnt=255 means flash forever"
    },
    {
      "type": "tpad_flash_leds_sliders",
      "message0": "%1 flash Leds\nC:%2 t1:%3 t2:%4 cnt:%5\nL:%6 t1:%7 t2:%8 cnt:%9\nR:%10 t1:%11 t2:%12 cnt:%13",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getTPadDropdown },
        { "type": "field_rgb_slider", "name": "RGB_VALUE_C", "r": 255, "g": 0, "b": 0 },
        { "type": "input_value", "name": "T1_C", "check": "Number", "shadow": {"type": "math_number", "fields": { "NUM": 10 }}},
        { "type": "input_value", "name": "T2_C", "check": "Number", "shadow": {"type": "math_number", "fields": { "NUM": 10 }}},
        { "type": "input_value", "name": "CNT_C", "check": "Number", "shadow": {"type": "math_number", "fields": { "NUM": 255 }}},
        { "type": "field_rgb_slider", "name": "RGB_VALUE_L", "r": 0, "g": 255, "b": 0 },
        { "type": "input_value", "name": "T1_L", "check": "Number", "shadow": {"type": "math_number", "fields": { "NUM": 10 }}},
        { "type": "input_value", "name": "T2_L", "check": "Number", "shadow": {"type": "math_number", "fields": { "NUM": 10 }}},
        { "type": "input_value", "name": "CNT_L", "check": "Number", "shadow": {"type": "math_number", "fields": { "NUM": 255 }}},
        { "type": "field_rgb_slider", "name": "RGB_VALUE_R", "r": 0, "g": 0, "b": 255 },
        { "type": "input_value", "name": "T1_R", "check": "Number", "shadow": {"type": "math_number", "fields": { "NUM": 10 }}},
        { "type": "input_value", "name": "T2_R", "check": "Number", "shadow": {"type": "math_number", "fields": { "NUM": 10 }}},
        { "type": "input_value", "name": "CNT_R", "check": "Number", "shadow": {"type": "math_number", "fields": { "NUM": 255 }}}

      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 140,
      "tooltip": "Flash LEDS for all Region Independently, cnt=255 means flash forever"
    },
    {
      "type": "tpad_fade_led",
      "message0": "%1 fade %2 R:%3 G:%4 B:%5\nt1:%6 cnt:%7",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getTPadDropdown },
        {
          "type": "input_value",
          "name": "REGION",
          "check": "Number"
        },
        {
          "type": "input_value",
          "name": "ColorR",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 255 }
          }
        },
        {
          "type": "input_value",
          "name": "ColorG",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 255 }
          }
        },
        {
          "type": "input_value",
          "name": "ColorB",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 255 }
          }
        },
        {
          "type": "input_value",
          "name": "T1",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 20 }
          }
        },
        {
          "type": "input_value",
          "name": "CNT",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 2 }
          }
        }

      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 140,
      "tooltip": "Fade LED for a given Region, cnt=0 means flash/fade forever"
    },
    {
      "type": "tpad_fade_led_sliders",
      "message0": "%1 fade %2 %3\nt1:%4 cnt:%5",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getTPadDropdown },
        {
          "type": "input_value",
          "name": "REGION",
          "check": "Number"
        },
        { "type": "field_rgb_slider", "name": "RGB_VALUE", "r": 255, "g": 255, "b": 255 },
        {
          "type": "input_value",
          "name": "T1",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 20 }
          }
        },
        {
          "type": "input_value",
          "name": "CNT",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 2 }
          }
        }

      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 140,
      "tooltip": "Fade LED for a given Region, cnt=0/255 means flash/fade forever"
    },
    {
      "type": "tpad_fade_leds_sliders",
      "message0": "%1 fade Leds\nC:%2 t:%3 cnt:%4\nL:%5 t:%6 cnt:%7\nR:%8 t:%9 cnt:%10",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getTPadDropdown },
        { "type": "field_rgb_slider", "name": "RGB_VALUE_C", "r": 255, "g": 0, "b": 0 },
        { "type": "input_value", "name": "T1_C", "check": "Number", "shadow": {"type": "math_number", "fields": { "NUM": 20 }}},
        { "type": "input_value", "name": "CNT_C", "check": "Number", "shadow": {"type": "math_number", "fields": { "NUM": 2 }}},
        { "type": "field_rgb_slider", "name": "RGB_VALUE_L", "r": 0, "g": 255, "b": 0 },
        { "type": "input_value", "name": "T1_L", "check": "Number", "shadow": {"type": "math_number", "fields": { "NUM": 20 }}},
        { "type": "input_value", "name": "CNT_L", "check": "Number", "shadow": {"type": "math_number", "fields": { "NUM": 2 }}},
        { "type": "field_rgb_slider", "name": "RGB_VALUE_R", "r": 0, "g": 0, "b": 255 },
        { "type": "input_value", "name": "T1_R", "check": "Number", "shadow": {"type": "math_number", "fields": { "NUM": 20 }}},
        { "type": "input_value", "name": "CNT_R", "check": "Number", "shadow": {"type": "math_number", "fields": { "NUM": 2 }}}

      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 140,
      "tooltip": "Fade LEDS for all Region Independently, cnt=0/255 means FlashFade forever"
    }    

  ]);  
  

  // ---------------- LEGO NXT BLOCKS ----------------
  Blockly.defineBlocksWithJsonArray([

    {
      "type": "nxt_mot_pow",
      "message0": "%1 Motor %2 Pwr %3 mode %4",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getNxtDropdown },
        {
          "type": "input_value",
          "name": "PORTS",
          "check": "Number",
        },
        {
          "type": "input_value",
          "name": "PWR",
          "check": "Number",
         },
        {
          "type": "field_dropdown",
          "name": "MODE",
          "options": [
            ["FLOAT", "1"],
            ["BRAKE", "3"]
          ]
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": "#0040d6",
      "tooltip": "NXT Motor, Port A=0, B=1, C=2, Power: -100 to +100, Stop Mode at Power 0: FLOAT, BRAKE"
    },

    {
      "type": "nxt_mot_speed",
      "message0": "%1 Motor %2 Speed %3 mode %4",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getNxtDropdown },
        {
          "type": "input_value",
          "name": "PORTS",
          "check": "Number",
        },
        {
          "type": "input_value",
          "name": "SPEED",
          "check": "Number",
         },
        {
          "type": "field_dropdown",
          "name": "MODE",
          "options": [
            ["FLOAT", "1"],
            ["BRAKE", "3"]
          ]
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": "#0040d6",
      "tooltip": "NXT Motor, Port A=0, B=1, C=2, Speed: -100 to +100, Stop Mode at Speed 0: FLOAT, BRAKE"
    },

        {
      "type": "nxt_mot_gotopos",
      "message0": "%1 Motor %2 Speed %3 Goto %4 mode %5",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getNxtDropdown },
        {
          "type": "input_value",
          "name": "PORTS",
          "check": "Number",
        },
        {
          "type": "input_value",
          "name": "SPEED",
          "check": "Number",
         },
        {
          "type": "input_value",
          "name": "GOTO",
          "check": "Number"
        },
        {
          "type": "field_dropdown",
          "name": "MODE",
          "options": [
            ["Idle", "0x00"],
            ["RampUp", "0x10"],
            ["Running", "0x20"],
            ["RampDown", "0x40"]
          ]
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": "#0040d6",
      "tooltip": "NXT Motor, Port A=0, B=1, C=2, Speed: -100 to +100, Go to Position degree: 0 to ? , RunState: Idle, RampUp, Running, RampDown"
    },

    {
      "type": "nxt_reset_motor_position",
      "message0": "%1 Motor %2 Reset Position, Relative? %3",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getNxtDropdown },
        {
          "type": "input_value",
          "name": "PORTS",
          "check": "Number",
        },
        {
          "type": "field_checkbox",
          "name": "RELATIVE",
          "checked": false
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": "#0040d6",
      "tooltip": "NXT Reset Motor Position"
    },
    {
      "type": "nxt_get_output_state",
      "message0": "%1 Motor %2 Get State %3",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getNxtDropdown },
        {
          "type": "input_value",
          "name": "PORTS",
          "check": "Number"
        },
        {
          "type": "field_dropdown",
          "name": "STATE",
          "options": [
            ["PowerSetPoint", "0"],
            ["Mode", "1"],
            ["RegulationMode", "2"],
            ["TurnRatio", "3"],
            ["RunState", "4"],
            ["TachoLimit", "5"],
            ["TachoCount", "6"],
            ["BlockTachoCount", "7"],
            ["RotationCount", "8"]
          ]
        }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": "#0040d6",
      "tooltip": "Returns the Output State. Choose the state to return"
    },

    {
      "type": "nxt_set_input_mode",
      "message0": "%1 Input %2 Type %3 mode %4",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getNxtDropdown },
        {
          "type": "input_value",
          "name": "PORTS",
          "check": "Number"
        },
        {
          "type": "input_value",
          "name": "INPUTTYPE",
          "check": "Number"
         },
        {
          "type": "input_value",
          "name": "INPUTMODE",
          "check": "Number"
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": "#0040d6",
      "tooltip": "NXT Set Sensor Mode"
    },

    {
      "type": "nxt_reset_input_scaled_value",
      "message0": "%1 Input %2 Reset Scaled Value",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getNxtDropdown },
        {
          "type": "input_value",
          "name": "PORTS",
          "check": "Number"
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": "#0040d6",
      "tooltip": "NXT Reset Scaled Value like switch pulse counter"
    },

    {
      "type": "nxt_get_input_values",
      "message0": "%1 Input %2 Value %3",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getNxtDropdown },
        {
          "type": "input_value",
          "name": "PORTS",
          "check": "Number"
        },
        {
          "type": "field_dropdown",
          "name": "FORMAT",
          "options": [
            ["SCALED", "0"],
            ["RAW", "1"],
            ["NORMALISED", "2"]
          ]
        }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": "#0040d6",
      "tooltip": "Returns the Value of the Sensor. Choose the format"
    },

    {
      "type": "nxt_get_ultrasonic_cm",
      "message0": "%1 Input %2 Ultrasonic (cm)",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getNxtDropdown },
        {
          "type": "input_value",
          "name": "PORTS",
          "check": "Number"
        }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": "#0040d6",
      "tooltip": "Returns the Value of the Ultrasonic Sensor (cm)."
    },

    {
      "type": "nxt_lstransaction",
      "message0": "%1 Input %2 I2C rx length %3 tx bytes %4",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getNxtDropdown },
        {
          "type": "input_value",
          "name": "PORTS",
          "check": "Number"
        },
        {
          "type": "input_value",
          "name": "RX_LENGTH",
          "check": "Number"
        },
        {
          "type": "input_value",
          "name": "TX_BYTES",
          "check": "Array"
        }
      ],
      "inputsInline": true,
      "output": "Array",
      "colour": "#0040d6",
      "tooltip": "Returns the Value (List) of the I2C (Low Speed Protocol) Transaction."
    },

    {
      "type": "nxt_playtone",
      "message0": "%1 TONE %2 Hz %3 ms",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getNxtDropdown },
        {
          "type": "input_value",
          "name": "FREQ",
          "check": "Number"
        },
        {
          "type": "input_value",
          "name": "DURATION",
          "check": "Number"
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": "#0040d6",
      "tooltip": "NXT PLAY TONE: Frequency range 200-14000 Hz, Duration in ms"
    },

    {
      "type": "nxt_playsoundfile",
      "message0": "%1 Play sound file %2 Loop %3",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getNxtDropdown },
        {
          "type": "input_value",
          "name": "FILENAME",
          "check": "String"
        },
        {
          "type": "field_checkbox",
          "name": "LOOP",
          "checked": false
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": "#0040d6",
      "tooltip": "NXT Play a sound file"
    },

    {
      "type": "nxt_stopplaysound",
      "message0": "%1 Stop playing sound file",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getNxtDropdown }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": "#0040d6",
      "tooltip": "NXT Stop playing sound file"
    },

    {
      "type": "nxt_keepalive",
      "message0": "%1 Keep Alive",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getNxtDropdown }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": "#0040d6",
      "tooltip": "NXT Keep Alive"
    },

    {
      "type": "nxt_startstopprogram",
      "message0": "%1 %2 Program %3",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getNxtDropdown },
        {
          "type": "field_dropdown",
          "name": "ACTION",
          "options": [
            ["Start", "START"],
            ["Stop", "STOP"]
          ]
        },
        {
          "type": "input_value",
          "name": "FILENAME",
          "check": "String"
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": "#0040d6",
      "tooltip": "NXT Start a program"
    },

    {
      "type": "nxt_get_battery_level",
      "message0": "%1 Battery Level (mV)",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getNxtDropdown }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": "#0040d6",
      "tooltip": "Returns the battery level of the NXT brick in mv"
    },

    {
      "type": "nxt_message_write",
      "message0": "%1 WRITE mailbox %2 number? %3 value %4",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getNxtDropdown },
        {
          "type": "input_value",
          "name": "MAILBOX",
          "check": "Number"
        },
        {
          "type": "field_checkbox",
          "name": "IS_NUMBER",
          "checked": false
        },
        {
          "type": "input_value",
          "name": "VALUE",
          "check": ["Number", "String"]
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": "#0040d6",
      "tooltip": "NXT Write a value to the NXT mailbox (Default is Text, check Number? if you want to write a number)."
    },

    {
      "type": "nxt_message_read",
      "message0": "%1 READ mailbox %2 number? %3",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getNxtDropdown },
        {
          "type": "input_value",
          "name": "MAILBOX",
          "check": "Number"
        },
        {
          "type": "field_checkbox",
          "name": "IS_NUMBER",
          "checked": false
        }
      ],
      "inputsInline": true,
      "output": ["Number", "String"],
      "colour": "#0040d6",
      "tooltip": "Returns the Message Read value from the NXT mailbox (Default is Text, check Number? if you want to read a number)."
    }

  ]);


  // ---------------- PF IR BLOCKS ----------------
  Blockly.defineBlocksWithJsonArray([
    {
      "type": "legopfir_single",
      "message0": "%1 mot %2 port %3 pwr %4",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoPFIRDropdown },
        {
          "type": "input_value",
          "name": "CHANNEL",
          "check": "Number",
        },
        {
          "type": "input_value",
          "name": "OUTPUT",
          "check": "Number",
        },
        {
          "type": "input_value",
          "name": "PWM",
          "check": "Number",
        },
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": "#00c4d6",
      "tooltip": "PF IR Single Output Command"
    },    
    {
      "type": "legopfir_combo",
      "message0": "%1 mot %2 Blue %3 Red %4",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoPFIRDropdown },
        {
          "type": "input_value",
          "name": "CHANNEL",
          "check": "Number",
        },
        {
          "type": "input_value",
          "name": "PWM_B",
          "check": "Number",
        },
        {
          "type": "input_value",
          "name": "PWM_R",
          "check": "Number",
        },
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": "#00c4d6",
      "tooltip": "PF IR Combo Output Command to Both ports.  This command has timeout so you need to send it repeatedly to keep the motors running."
    },
    {
      "type": "legopfir_readhandset",
      "message0": "%1 Read Handset %2 Port %3",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoPFIRDropdown },
        {
          "type": "input_value",
          "name": "CHANNEL",
          "check": "Number",
        },
        {
          "type": "input_value",
          "name": "OUTPUT",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "output": "String",
      "colour": "#00c4d6",
      "tooltip": "PF IR Handset: Returns \"none\", \"fwd\", \"rev\", \"inc\" (train), \"dec\" (train), \"stop\""
    },
    {
      "type": "legopfir_readgeneric",
      "message0": "%1 Read Generic IR",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getLegoPFIRDropdown }
       ],
      "inputsInline": true,
      "output": "Number",
      "colour": "#00c4d6",
      "tooltip": "Generic IR Remote.  Returns a Code Number"
    }

  ]);

  // ---------------- Circuit Cubes BLOCKS ----------------
  Blockly.defineBlocksWithJsonArray([
    {
      "type": "cube_mot_power",
      "message0": "%1 cube %2 port %3 pwr %4",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getCCubesESP32Dropdown },
				{ "type": "field_dropdown", "name": "CUBE", "options": [["1", "1"],["2", "2"]]},
				{ "type": "field_dropdown", "name": "PORT", "options": [["A", "1"],["B", "2"], ["C", "3"]]},
        {
          "type": "input_value",
          "name": "PWR",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 200 }
          }
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": "#007dd6",
      "tooltip": "Turn ON when power = -255 to +255, 0=Stop"
    },
    {
      "type": "cube_stop_all",
      "message0": "%1 cube %2 Stop all",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getCCubesESP32Dropdown },
				{ "type": "field_dropdown", "name": "CUBE", "options": [["1", "1"],["2", "2"]]}
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": "#007dd6",
      "tooltip": "Stop All Motors of a Cube"
    },
    {
      "type": "cube_assign",
      "message0": "%1 cube %2 MAC %3 optional %4",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getCCubesESP32Dropdown },
				{ "type": "field_dropdown", "name": "CUBE", "options": [["1", "1"],["2", "2"]]},
        {
          "type": "input_value",
          "name": "MAC",
          "check": "String"
        },
        { "type": "field_checkbox", "name": "OPTIONAL", "checked": false }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": "#007dd6",
      "tooltip": "Connect a Cube (MAC address) to the gateway. Optional unchecked: a failure, or losing the cube later, stops the program. Optional checked: the program goes on (see 'cube connected?')."
    },
    {
      "type": "cube_connected",
      "message0": "%1 cube %2 connected?",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getCCubesESP32Dropdown },
        { "type": "field_dropdown", "name": "CUBE", "options": [["1", "1"],["2", "2"]]}
      ],
      "inputsInline": true,
      "output": "Boolean",
      "colour": "#007dd6",
      "tooltip": "True when this Cube is connected to the gateway"
    },
    {
      "type": "cube_scan",
      "message0": "%1 get MAC list",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getCCubesESP32Dropdown }
      ],
      "inputsInline": true,
			"output": "Array",
      "colour": "#007dd6",
      "tooltip": "Get available Cubes MAC address into a list"
    }

  ]);  

  
  // ---------------- ESP32io BLOCKS ----------------
  // A port is named by its first pin: H-bridge = IN1 (or EN), encoder = A.
  const ESP32IO_COLOUR = "#00897b";
  const espDevice = () => ({ "type": "field_dropdown", "name": "DEVICE", "options": getESP32ioDropdown });
  const espPin = (name, shadow, pin) => ({ "type": "input_value", "name": name, "check": ["Number", "String"], "shadow": { "type": shadow, "fields": { "ESPPIN": pin } } });
  const espNum = (name, num) => ({ "type": "input_value", "name": name, "check": "Number", "shadow": { "type": "math_number", "fields": { "NUM": num } } });
  const espChoice = (name, options) => ({ "type": "field_dropdown", "name": name, "options": options });
  const espStatement = { "inputsInline": true, "previousStatement": null, "nextStatement": null, "colour": ESP32IO_COLOUR };
  const espMotor = () => espPin("MOTOR", "esp32io_pin_out", "16");   // closed-loop motor = its H-bridge port, stepper = IN1 / STEP
  const espStopChoice = (first) => espChoice("STOP", first === "hold"
    ? [["hold", "hold"], ["brake", "brake"], ["coast", "coast"]]
    : [["brake", "brake"], ["coast", "coast"], ["hold", "hold"]]);
  const espWait = () => ({ "type": "field_checkbox", "name": "WAIT", "checked": true });
  const ESP32IO_LOOP_TIP = " For a motor with encoder (\"motor with encoder\", calibrated) or a stepper (its IN1 / STEP pin).";

  Blockly.defineBlocksWithJsonArray([
    // Pin constants (toolbox shadows)
    {
      "type": "esp32io_pin",
      "message0": "%1",
      "args0": [ espChoice("ESPPIN", esp32ioPinOptions("")) ],
      "output": "Number",
      "colour": ESP32IO_COLOUR,
      "tooltip": "ESP32 pin. Input-only pins (34, 35, 36, 39) have no internal pull-up/down."
    },
    {
      "type": "esp32io_pin_out",
      "message0": "%1",
      "args0": [ espChoice("ESPPIN", esp32ioPinOptions("out")) ],
      "output": "Number",
      "colour": ESP32IO_COLOUR,
      "tooltip": "ESP32 pin that can be an output (every output pin can do PWM)."
    },
    {
      "type": "esp32io_pin_adc",
      "message0": "%1",
      "args0": [ espChoice("ESPPIN", esp32ioPinOptions("adc")) ],
      "output": "Number",
      "colour": ESP32IO_COLOUR,
      "tooltip": "ESP32 pin that can read analog values (ADC1)."
    },
    {
      "type": "esp32io_pin_dac",
      "message0": "%1",
      "args0": [ espChoice("ESPPIN", esp32ioPinOptions("dac")) ],
      "output": "Number",
      "colour": ESP32IO_COLOUR,
      "tooltip": "ESP32 pin with a true analog output (DAC)."
    },

    // Config
    {
      "type": "esp32io_cfg_input",
      "message0": "%1 GPIO %2 input %3",
      "args0": [ espDevice(), espPin("PIN", "esp32io_pin", "4"),
        espChoice("PRESET", [["switch NO", "switch_no"], ["switch NC", "switch_nc"], ["IR light barrier / fork (1 = beam blocked)", "ir_barrier"],
                             ["IR obstacle / TCRT5000 (1 = object seen)", "tcrt5000"], ["digital", "digital"]]) ],
      ...espStatement,
      "tooltip": "Digital input. Switch NO / NC: contact between the pin and GND (internal pull-up). " +
                 "IR light barrier: active when the beam is blocked. TCRT5000: active when it sees a reflecting surface. " +
                 "Power sensors from 3.3 V: ESP32 pins are not 5 V tolerant."
    },
    {
      "type": "esp32io_cfg_din",
      "message0": "%1 GPIO %2 input pull %3 active %4 debounce %5 ms",
      "args0": [ espDevice(), espPin("PIN", "esp32io_pin", "4"),
        espChoice("PULL", [["up", "UP"], ["down", "DOWN"], ["none", "NONE"]]),
        espChoice("ACTIVE", [["LOW", "LOW"], ["HIGH", "HIGH"]]),
        espNum("DEBOUNCE", 10) ],
      ...espStatement,
      "tooltip": "Digital input with your own settings. Active: the level that reads as true. " +
                 "Input-only pins (34, 35, 36, 39) need pull 'none' and an external resistor."
    },
    {
      "type": "esp32io_cfg_ain",
      "message0": "%1 GPIO %2 analog input",
      "args0": [ espDevice(), espPin("PIN", "esp32io_pin_adc", "34") ],
      ...espStatement,
      "tooltip": "Analog input 0-3.3 V (potentiometer, TCRT5000 A0...)."
    },
    {
      "type": "esp32io_cfg_dout",
      "message0": "%1 GPIO %2 digital output %3",
      "args0": [ espDevice(), espPin("PIN", "esp32io_pin_out", "13"),
        espChoice("INVERT", [["normal", "0"], ["inverted", "1"]]) ],
      ...espStatement,
      "tooltip": "Digital output (LED, relay, buzzer). Inverted: 'on' drives the pin LOW (active-low relay boards)."
    },
    {
      "type": "esp32io_cfg_pwm",
      "message0": "%1 GPIO %2 PWM output freq %3 Hz",
      "args0": [ espDevice(), espPin("PIN", "esp32io_pin_out", "13"), espNum("FREQ", 1000) ],
      ...espStatement,
      "tooltip": "PWM output 0-100 % (LED brightness...). Frequency 10-40000 Hz."
    },
    {
      "type": "esp32io_cfg_dac",
      "message0": "%1 GPIO %2 DAC output",
      "args0": [ espDevice(), espPin("PIN", "esp32io_pin_dac", "25") ],
      ...espStatement,
      "tooltip": "True analog output 0-100 % of 3.3 V (GPIO 25 and 26)."
    },
    {
      "type": "esp32io_cfg_servo",
      "message0": "%1 GPIO %2 servo %3",
      "args0": [ espDevice(), espPin("PIN", "esp32io_pin_out", "14"),
        espChoice("TYPE", [["180°", "180"], ["360° (continuous)", "360"]]) ],
      ...espStatement,
      "tooltip": "Hobby servo (SG90...). 180°: set its angle. 360°: set its speed. The servo stays relaxed until the first angle / speed."
    },
    {
      "type": "esp32io_cfg_hb2",
      "message0": "%1 H-bridge %2 IN1 %3 IN2 %4",
      "args0": [ espDevice(), espChoice("BOARD", [["DRV8833", "DRV8833"], ["DRV8835 (IN/IN)", "DRV8835"], ["MX1508 / 1508S", "MX1508"], ["L9110S", "L9110S"], ["ZK-5AD", "ZK-5AD"]]),
        espPin("IN1", "esp32io_pin_out", "16"), espPin("IN2", "esp32io_pin_out", "17") ],
      ...espStatement,
      "tooltip": "H-bridge with 2 inputs. The motor port is the IN1 pin. The L9110S cannot brake (brake = coast). " +
                 "DRV8833: its sleep pin (nSLEEP / SLP / EEP) must be HIGH. " +
                 "DRV8835: MODE pin LOW (IN/IN mode, the chip default when MODE is not connected) and VCC on the ESP32 3.3 V; " +
                 "its PHASE/ENABLE mode is not supported."
    },
    {
      "type": "esp32io_cfg_hb3",
      "message0": "%1 H-bridge %2 EN %3 IN1 %4 IN2 %5",
      "args0": [ espDevice(), espChoice("BOARD", [["L298N", "L298N"], ["L293D", "L293D"], ["TB6612", "TB6612"]]),
        espPin("EN", "esp32io_pin_out", "25"), espPin("IN1", "esp32io_pin_out", "26"), espPin("IN2", "esp32io_pin_out", "27") ],
      ...espStatement,
      "tooltip": "H-bridge with enable (PWM) + 2 direction pins. The motor port is the EN pin. " +
                 "L298N: remove the ENA/ENB jumper and wire EN to the ESP32. L293D: EN = 1,2EN, IN1 = 1A, IN2 = 2A. " +
                 "TB6612: EN = PWMA, its STBY pin must be HIGH."
    },
    {
      "type": "esp32io_cfg_enc",
      "message0": "%1 encoder A %2 B %3 mode %4 pulses/turn %5 gear %6 reverse %7",
      "args0": [ espDevice(), espPin("A", "esp32io_pin", "18"), espPin("B", "esp32io_pin", "19"),
        espChoice("MODE", [["X4", "X4"], ["X2", "X2"], ["X1", "X1"]]),
        espNum("PPR", 7), espNum("GEAR", 1),
        { "type": "field_checkbox", "name": "REVERSE", "checked": false } ],
      ...espStatement,
      "tooltip": "Quadrature encoder (rotary knob, N20 motor). The port is the A pin. " +
                 "X4 = 4 counts per pulse (motors), X1 = 1 count per click (knobs). " +
                 "Pulses/turn: 7 for most N20 encoders, the number of clicks for a knob. Gear: 100 for a 1:100 gearbox."
    },
    {
      "type": "esp32io_mot_link",
      "message0": "%1 motor %2 with encoder %3",
      "args0": [ espDevice(), espMotor(), espPin("ENC", "esp32io_pin", "18") ],
      ...espStatement,
      "tooltip": "Closed loop: the ESP32 controls this motor (H-bridge port) with its encoder (A pin), for speed, " +
                 "degrees, position and hold. Put it after the H-bridge and encoder setup blocks. " +
                 "The motor uses the calibration saved on the board (see \"calibrate motor\")."
    },
    {
      "type": "esp32io_mot_calibrate",
      "message0": "%1 calibrate motor %2",
      "args0": [ espDevice(), espMotor() ],
      ...espStatement,
      "tooltip": "Measures the motor: it turns for about 6 s, up to full power (lift the wheels!). " +
                 "The result is saved on the board for this motor pin: do it once (again if you change the motor, " +
                 "the gearbox or the battery voltage). The log shows the numbers for the \"motor profile\" block."
    },
    {
      "type": "esp32io_mot_profile",
      "message0": "%1 motor %2 profile: top speed %3 RPM keeps turning from %4 %% starts at %5 %% response %6 ms encoder %7",
      "args0": [ espDevice(), espMotor(), espNum("RPM", 120), espNum("MINPWR", 15), espNum("STARTPWR", 20), espNum("RESP", 45),
        espChoice("DIR", [["normal", "1"], ["backwards", "-1"]]) ],
      ...espStatement,
      "tooltip": "Instead of calibrating: the numbers that \"calibrate motor\" printed in the log. " +
                 "Used by this program only (not saved on the board), so the program works on any board. After \"motor with encoder\"."
    },
    {
      "type": "esp32io_cfg_step4",
      "message0": "%1 stepper ULN2003 IN1 %2 IN2 %3 IN3 %4 IN4 %5 %6 steps/turn %7 max speed %8 RPM reverse %9",
      "args0": [ espDevice(), espPin("IN1", "esp32io_pin_out", "16"), espPin("IN2", "esp32io_pin_out", "17"),
        espPin("IN3", "esp32io_pin_out", "18"), espPin("IN4", "esp32io_pin_out", "19"),
        espChoice("MODE", [["half step", "HALF"], ["full step", "FULL"], ["wave", "WAVE"]]),
        espNum("SPT", 2048), espNum("RPM", 12),
        { "type": "field_checkbox", "name": "REVERSE", "checked": false } ],
      ...espStatement,
      "tooltip": "Stepper on a ULN2003 board (28BYJ-48). The motor port is the IN1 pin: then use the motor blocks " +
                 "(run for degrees, go to position, speed...), speed in % of the max speed. " +
                 "Steps/turn: full steps per turn of the shaft (28BYJ-48: 2048, most are closer to 2038). " +
                 "Half step: smoother. Full step: stronger. Wave: less current. A 28BYJ-48 on 5 V reaches about 12-15 RPM. " +
                 "Brake / hold keep the coils on (the motor holds, and gets warm), coast turns them off."
    },
    {
      "type": "esp32io_cfg_stepdir",
      "message0": "%1 stepper driver STEP %2 DIR %3 EN %4 steps/turn %5 microsteps %6 max speed %7 RPM reverse %8",
      "args0": [ espDevice(), espPin("STEP", "esp32io_pin_out", "25"), espPin("DIR", "esp32io_pin_out", "26"),
        espChoice("EN", [["none", "NONE"], ...esp32ioPinOptions("out")]),
        espNum("SPT", 200),
        espChoice("MICRO", [["1", "1"], ["2", "2"], ["4", "4"], ["8", "8"], ["16", "16"], ["32", "32"]]),
        espNum("RPM", 60),
        { "type": "field_checkbox", "name": "REVERSE", "checked": false } ],
      ...espStatement,
      "tooltip": "Stepper driver board with STEP / DIR inputs (A4988, DRV8825, TMC2208). The motor port is the STEP pin. " +
                 "Microsteps: as set on the board (A4988 / DRV8825 with nothing on MS1-3: 1; TMC2208 with nothing on MS1-2: 8). " +
                 "Steps/turn: 200 for most NEMA 17 motors. EN (optional): coast turns the driver off. " +
                 "At most 10000 steps per second."
    },

    // Input
    {
      "type": "esp32io_get_digital",
      "message0": "%1 GPIO %2 active",
      "args0": [ espDevice(), espPin("PIN", "esp32io_pin", "4") ],
      "inputsInline": true,
      "output": "Boolean",
      "colour": ESP32IO_COLOUR,
      "tooltip": "True when the input is active (switch pressed, beam blocked, surface seen)."
    },
    {
      "type": "esp32io_get_analog",
      "message0": "%1 GPIO %2 analog %3",
      "args0": [ espDevice(), espPin("PIN", "esp32io_pin_adc", "34"),
        espChoice("UNIT", [["raw (0-4095)", "raw"], ["%", "pct"], ["volts", "volts"]]) ],
      "inputsInline": true,
      "output": "Number",
      "colour": ESP32IO_COLOUR,
      "tooltip": "Analog input value. Volts are approximate (the ESP32 ADC is not linear near 0 and 3.3 V)."
    },
    {
      "type": "esp32io_get_encoder",
      "message0": "%1 encoder %2 %3",
      "args0": [ espDevice(), espPin("PIN", "esp32io_pin", "18"),
        espChoice("UNIT", [["count", "count"], ["degrees", "deg"], ["turns", "turns"]]) ],
      "inputsInline": true,
      "output": "Number",
      "colour": ESP32IO_COLOUR,
      "tooltip": "Encoder position (port = A pin). Degrees and turns use the pulses/turn and gear of the encoder setup."
    },
    {
      "type": "esp32io_set_encoder",
      "message0": "%1 set encoder %2 to %3 %4",
      "args0": [ espDevice(), espPin("PIN", "esp32io_pin", "18"), espNum("VALUE", 0),
        espChoice("UNIT", [["count", "count"], ["degrees", "deg"]]) ],
      ...espStatement,
      "tooltip": "Set the encoder position (0 by default)."
    },
    {
      "type": "esp32io_wait_digital",
      "message0": "%1 wait until GPIO %2 is %3",
      "args0": [ espDevice(), espPin("PIN", "esp32io_pin", "4"),
        espChoice("STATE", [["active", "1"], ["inactive", "0"]]) ],
      ...espStatement,
      "tooltip": "Wait until a digital input is active / inactive."
    },
    {
      "type": "esp32io_mot_position",
      "message0": "%1 motor %2 position (°)",
      "args0": [ espDevice(), espMotor() ],
      "inputsInline": true,
      "output": "Number",
      "colour": ESP32IO_COLOUR,
      "tooltip": "Position of the output shaft in degrees, positive = the direction of a positive speed." + ESP32IO_LOOP_TIP
    },
    {
      "type": "esp32io_mot_get_speed",
      "message0": "%1 motor %2 speed (%%)",
      "args0": [ espDevice(), espMotor() ],
      "inputsInline": true,
      "output": "Number",
      "colour": ESP32IO_COLOUR,
      "tooltip": "Measured speed, % of the calibrated top speed (asks the board: about 30 ms)." + ESP32IO_LOOP_TIP
    },
    {
      "type": "esp32io_mot_done",
      "message0": "%1 motor %2 done?",
      "args0": [ espDevice(), espMotor() ],
      "inputsInline": true,
      "output": "Boolean",
      "colour": ESP32IO_COLOUR,
      "tooltip": "True when the last \"run for\" / \"go to position\" started without waiting has ended." + ESP32IO_LOOP_TIP
    },
    {
      "type": "esp32io_mot_stalled",
      "message0": "%1 motor %2 stalled?",
      "args0": [ espDevice(), espMotor() ],
      "inputsInline": true,
      "output": "Boolean",
      "colour": ESP32IO_COLOUR,
      "tooltip": "True when the motor was blocked (pushing hard without moving for 0.6 s): it was stopped. " +
                 "Cleared by the next motor block." + ESP32IO_LOOP_TIP
    },

    // Output
    {
      "type": "esp32io_dout_set",
      "message0": "%1 GPIO %2 %3",
      "args0": [ espDevice(), espPin("PIN", "esp32io_pin_out", "13"),
        espChoice("STATE", [["on", "1"], ["off", "0"]]) ],
      ...espStatement,
      "tooltip": "Digital output on / off."
    },
    {
      "type": "esp32io_pwm_set",
      "message0": "%1 GPIO %2 PWM %3 %%",
      "args0": [ espDevice(), espPin("PIN", "esp32io_pin_out", "13"), espNum("VALUE", 50) ],
      ...espStatement,
      "tooltip": "PWM output 0-100 %."
    },
    {
      "type": "esp32io_dac_set",
      "message0": "%1 GPIO %2 DAC %3 %%",
      "args0": [ espDevice(), espPin("PIN", "esp32io_pin_dac", "25"), espNum("VALUE", 50) ],
      ...espStatement,
      "tooltip": "DAC output 0-100 % of 3.3 V."
    },
    {
      "type": "esp32io_servo_angle",
      "message0": "%1 servo 180° %2 angle %3",
      "args0": [ espDevice(), espPin("PIN", "esp32io_pin_out", "14"), espNum("VALUE", 90) ],
      ...espStatement,
      "tooltip": "180° servo: angle 0-180."
    },
    {
      "type": "esp32io_servo_speed",
      "message0": "%1 servo 360° %2 speed %3",
      "args0": [ espDevice(), espPin("PIN", "esp32io_pin_out", "14"), espNum("VALUE", 50) ],
      ...espStatement,
      "tooltip": "360° (continuous) servo: speed -100..100, 0 = stop."
    },
    {
      "type": "esp32io_mot_power",
      "message0": "%1 motor %2 power %3",
      "args0": [ espDevice(), espPin("PIN", "esp32io_pin_out", "16"), espNum("PWR", 50) ],
      ...espStatement,
      "tooltip": "H-bridge motor power -100..100 (port = IN1 pin, or EN pin for L298N / TB6612)."
    },
    {
      "type": "esp32io_mot_stop",
      "message0": "%1 motor %2 stop %3",
      "args0": [ espDevice(), espPin("PIN", "esp32io_pin_out", "16"),
        espChoice("MODE", [["coast", "0"], ["brake", "1"], ["hold", "2"]]) ],
      ...espStatement,
      "tooltip": "Stop a motor. Brake stops it faster. Hold keeps the position, pushing back when it is turned " +
                 "(motor with encoder only: brake otherwise)."
    },
    {
      "type": "esp32io_mot_speed",
      "message0": "%1 motor %2 run at speed %3 %%",
      "args0": [ espDevice(), espMotor(), espNum("SPEED", 50) ],
      ...espStatement,
      "tooltip": "Keep a speed, -100..100 % of the top speed, whatever the load (0 = stop). " +
                 "Use up to 80-90 %: a weaker battery cannot reach 100 %." + ESP32IO_LOOP_TIP
    },
    {
      "type": "esp32io_mot_angle",
      "message0": "%1 motor %2 run for %3 %4 at speed %5 %% then %6 wait %7",
      "args0": [ espDevice(), espMotor(), espNum("VALUE", 360), espChoice("UNIT", [["degrees", "deg"], ["turns", "turns"]]),
        espNum("SPEED", 50), espStopChoice("brake"), espWait() ],
      ...espStatement,
      "tooltip": "Turn the output shaft by an angle (negative angle or negative speed = backwards), then brake, coast or hold. " +
                 "Wait unchecked: the program goes on at once (to move several motors together)." + ESP32IO_LOOP_TIP
    },
    {
      "type": "esp32io_mot_goto",
      "message0": "%1 motor %2 go to position %3 ° at speed %4 %% then %5 wait %6",
      "args0": [ espDevice(), espMotor(), espNum("POS", 0), espNum("SPEED", 50), espStopChoice("hold"), espWait() ],
      ...espStatement,
      "tooltip": "Go to a position in degrees (see \"set motor position\") (it can be several turns away: 720 = two turns)." + ESP32IO_LOOP_TIP
    },
    {
      "type": "esp32io_mot_time",
      "message0": "%1 motor %2 run for %3 seconds at speed %4 %% then %5 wait %6",
      "args0": [ espDevice(), espMotor(), espNum("SECS", 1), espNum("SPEED", 50), espStopChoice("brake"), espWait() ],
      ...espStatement,
      "tooltip": "Keep a speed for a time, then brake, coast or hold." + ESP32IO_LOOP_TIP
    },
    {
      "type": "esp32io_mot_wait",
      "message0": "%1 wait until motor %2 done",
      "args0": [ espDevice(), espMotor() ],
      ...espStatement,
      "tooltip": "Wait for a \"run for\" / \"go to position\" started without waiting." + ESP32IO_LOOP_TIP
    },
    {
      "type": "esp32io_mot_set_pos",
      "message0": "%1 set motor %2 position to %3 °",
      "args0": [ espDevice(), espMotor(), espNum("POS", 0) ],
      ...espStatement,
      "tooltip": "Say that the present position is this many degrees (0 by default). A holding motor stays where it is." + ESP32IO_LOOP_TIP
    },
    {
      "type": "esp32io_stop_all",
      "message0": "%1 stop all outputs",
      "args0": [ espDevice() ],
      ...espStatement,
      "tooltip": "All outputs off: motors coast, PWM / DAC 0, servos relaxed. The setup is kept."
    },

    // Misc
    {
      "type": "esp32io_reset",
      "message0": "%1 reset all pins",
      "args0": [ espDevice() ],
      ...espStatement,
      "tooltip": "Release every pin (outputs off). Each device needs its setup block again."
    },
    {
      "type": "esp32io_set_name",
      "message0": "%1 set board name %2",
      "args0": [ espDevice(), { "type": "input_value", "name": "NAME", "check": "String", "shadow": { "type": "text", "fields": { "TEXT": "RobotA" } } } ],
      ...espStatement,
      "tooltip": "Rename the board (1-20 characters A-Z a-z 0-9 _ -). Visible after the next disconnect / connect."
    },
    {
      "type": "esp32io_watchdog",
      "message0": "%1 watchdog %2 ms",
      "args0": [ espDevice(), espNum("MS", 1000) ],
      ...espStatement,
      "tooltip": "The board stops all outputs if it hears nothing from the PC for this time (0 = off)."
    }
  ]);


  // ---------------- LEGO SBrick/SBrick+/SBrick Light BLOCKS ----------------
  Blockly.defineBlocksWithJsonArray([

    {
      "type": "sbrick_mot_drive",
      "message0": "%1 Motor %2 Pwr %3 Dir %4",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getSBrickDropdown },
        {
          "type": "input_value",
          "name": "PORTS",
          "check": "Number",
        },
        {
          "type": "input_value",
          "name": "PWR",
          "check": "Number",
        },
        {
          "type": "input_value",
          "name": "DIR",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": "#d68700",
      "tooltip": "SBrick Motor, Port A=0, B=2, C=1, D=3, Power: 0 to 255 (0 = Stop Free Wheel), Dir: 0=Reverse, 1=Forward"
    },

    {
      "type": "sbrick_mot_power",
      "message0": "%1 Motor %2 Pwr %3",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getSBrickDropdown },
        {
          "type": "input_value",
          "name": "PORTS",
          "check": "Number",
        },
        {
          "type": "input_value",
          "name": "PWR",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": "#d68700",
      "tooltip": "SBrick Motor, Port A=0, B=2, C=1, D=3, Power: -255 to 255, 0 = Stop Free Wheel"
    },

    {
      "type": "sbrick_mot_stop",
      "message0": "%1 Motor %2 stop",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getSBrickDropdown },
        {
          "type": "input_value",
          "name": "PORTS",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": "#d68700",
      "tooltip": "SBrick Motor Stop free wheel, Port A=0, B=2, C=1, D=3"
    },

    {
      "type": "sbrick_mot_brake",
      "message0": "%1 Motor %2 brake",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getSBrickDropdown },
        {
          "type": "input_value",
          "name": "PORTS",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": "#d68700",
      "tooltip": "SBrick Motor Brake, Port A=0, B=2, C=1, D=3"
    },

    {
      "type": "sbrick_stop_all",
      "message0": "%1 Stop All Motors/Lights",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getSBrickDropdown }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": "#d68700",
      "tooltip": "SBrick Stop All Motors/Lights"
    },

    {
      "type": "sbrick_read_adc",
      "message0": "%1 Channel %2 Raw value?",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getSBrickDropdown },
        {
          "type": "input_value",
          "name": "CHANNEL",
          "check": "Number"
        }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": "#d68700",
      "tooltip": "Returns the Raw value of the Sensor"
    },

    {
      "type": "sbrick_setup_adc_channels",
      "message0": "%1 Setup ports for Sensors %2",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getSBrickDropdown },
        {
          "type": "input_value",
          "name": "CHANNELS",
          "check": "Array"
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": "#d68700",
      "tooltip": "Set SBrick+ port for Sensor (periodic adc reading)"
    },

    {
      "type": "sbrick_read_wedo_dist_sensor",
      "message0": "%1 Read port %2 Distance?",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getSBrickDropdown },
        {
          "type": "input_value",
          "name": "CHANNEL",
          "check": "Number"
        }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": "#d68700",
      "tooltip": "Returns the Wedo 1.0 Distance Sensor value"
    },

    {
      "type": "sbrick_read_wedo_dist_sensor_v2",
      "message0": "%1 Read port %2 Distance? V2",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getSBrickDropdown },
        {
          "type": "input_value",
          "name": "CHANNEL",
          "check": "Number"
        }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": "#d68700",
      "tooltip": "Returns the Wedo 1.0 Distance Sensor value"
    },

    {
      "type": "sbrick_set_light_rgb",
      "message0": "%1 Light %2 R %3 G %4 B %5",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getSBrickDropdown },
        {
          "type": "input_value",
          "name": "PORTS",
          "check": "Number",
        },
        {
          "type": "input_value",
          "name": "R",
          "check": "Number",
        },
        {
          "type": "input_value",
          "name": "G",
          "check": "Number",
        },
        {
          "type": "input_value",
          "name": "B",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": "#d68700",
      "tooltip": "Set Light Color, Port A-H=0-7, RGB: 0 to 255"
    },
    {
      "type": "sbrick_set_light_rgb_cp",
      "message0": "%1 Light %2 set color %3",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getSBrickDropdown },
        {
          "type": "input_value",
          "name": "PORTS",
          "check": "Number",
        },
        {
          "type": "field_colour",
          "name": "COLOR",
          "default": "#ffffff"
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": "#d68700",
      "tooltip": "Set Light Color, Port A-H=0-7, using Color Picker"
    },
    {
      "type": "sbrick_set_light_rgb_sliders",
      "message0": "%1 Light %2 set color %3",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getSBrickDropdown },
        { "type": "input_value", "name": "PORTS", "check": "Number" },
        { "type": "field_rgb_slider", "name": "RGB_VALUE", "r": 255, "g": 255, "b": 255 }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": "#d68700",
      "tooltip": "Set Light Color, Port A-H=0-7, using RGB Sliders"
    },

    {
      "type": "sbrick_set_light_brightness",
      "message0": "%1 Light %2 Brightness %3",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getSBrickDropdown },
        {
          "type": "input_value",
          "name": "CHANNEL",
          "check": "Number",
        },
        {
          "type": "input_value",
          "name": "BRIGHTNESS",
          "check": "Number",
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": "#d68700",
      "tooltip": "SBrick Light, Channel 0-23, RGB: 0 to 255"
    },
    {
      "type": "sbrick_get_name",
      "message0": "%1 Get SBrick Name",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getSBrickDropdown }
      ],
      "inputsInline": true,
      "output": "String",
      "colour": "#d68700",
      "tooltip": "Returns SBrick Name."
    },

    {
      "type": "sbrick_set_name",
      "message0": "%1 Set SBrick Name to %2",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getSBrickDropdown },
        {
          "type": "input_value",
          "name": "SBRICKNAME",
          "check": "String"
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": "#d68700",
      "tooltip": "Set SBrick Name"
    },

    {
      "type": "sbrick_get_voltage",
      "message0": "%1 Get SBrick Voltage",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getSBrickDropdown }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": "#d68700",
      "tooltip": "Returns SBrick Voltage."
    },

  ]);




  // Bitwise Operators
  Blockly.defineBlocksWithJsonArray([
    {
      "type": "bitwise_operation",
      "message0": "%1 %2 %3",
      "args0": [
        { "type": "input_value", "name": "A", "check": "Number" },
        {
          "type": "field_dropdown",
          "name": "OP",
          "options": [
            ["AND (&)", "&"],
            ["OR (|)", "|"],
            ["XOR (^)", "^"],
            ["LEFT SHIFT (<<)", "<<"],
            ["RIGHT SHIFT (>>)", ">>"]
          ]
        },
        { "type": "input_value", "name": "B", "check": "Number" }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": "#999999",
      "tooltip": "Bitwise operation between two numbers",
      "helpUrl": ""
    },
    {
      "type": "bitwise_not",
      "message0": "NOT ~ %1",
      "args0": [
        { "type": "input_value", "name": "A", "check": "Number" }
      ],
      "output": "Number",
      "colour": "#999999",
      "tooltip": "Bitwise NOT (~)",
      "helpUrl": ""
    },
    {
      "type": "bitwise_testbit",
      "message0": "bit %1 of %2",
      "args0": [
        { "type": "input_value", "name": "BIT", "check": "Number" },
        { "type": "input_value", "name": "A", "check": "Number" }
      ],
      "inputsInline": true,
      "output": "Boolean",
      "colour": "#999999",
      "tooltip": "Test if a specific bit is set",
      "helpUrl": ""
    },
    {
      "type": "bitwise_setbit",
      "message0": "set bit %1 of %2",
      "args0": [
        { "type": "input_value", "name": "BIT", "check": "Number" },
        { "type": "input_value", "name": "A", "check": "Number" }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": "#999999",
      "tooltip": "Set a specific bit",
      "helpUrl": ""
    },
    {
      "type": "bitwise_clearbit",
      "message0": "clear bit %1 of %2",
      "args0": [
        { "type": "input_value", "name": "BIT", "check": "Number" },
        { "type": "input_value", "name": "A", "check": "Number" }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": "#999999",
      "tooltip": "Clear a specific bit",
      "helpUrl": ""
    },
    {
      "type": "bitwise_togglebit",
      "message0": "toggle bit %1 of %2",
      "args0": [
        { "type": "input_value", "name": "BIT", "check": "Number" },
        { "type": "input_value", "name": "A", "check": "Number" }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": "#999999",
      "tooltip": "Toggle a specific bit",
      "helpUrl": ""
    },
    {
      "type": "bitwise_mask",
      "message0": "%1 masked with %2",
      "args0": [
        { "type": "input_value", "name": "A", "check": "Number" },
        { "type": "input_value", "name": "MASK", "check": "Number" }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": "#999999",
      "tooltip": "Apply a bit mask",
      "helpUrl": ""
    },
    {
      "type": "bitwise_rotate",
      "message0": "rotate %1 %2 by %3 bits",
      "args0": [
        { "type": "input_value", "name": "A", "check": "Number" },
        {
          "type": "field_dropdown",
          "name": "DIR",
          "options": [
            ["left", "LEFT"],
            ["right", "RIGHT"]
          ]
        },
        { "type": "input_value", "name": "BITS", "check": "Number" }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": "#999999",
      "tooltip": "Rotate bits left or right",
      "helpUrl": ""
    },
    {
      "type": "bitwise_extract",
      "message0": "extract bits %1 to %2 of %3",
      "args0": [
        { "type": "input_value", "name": "START", "check": "Number" },
        { "type": "input_value", "name": "END", "check": "Number" },
        { "type": "input_value", "name": "A", "check": "Number" }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": "#999999",
      "tooltip": "Extract a range of bits",
      "helpUrl": ""
    }

  ]);

  // Format number
  Blockly.defineBlocksWithJsonArray([
    {
      "type": "format_number",
      "message0": "format %1 as %2",
      "args0": [
        { "type": "input_value", "name": "VALUE", "check": "Number" },
        {
          "type": "field_dropdown",
          "name": "RADIX",
          "options": [
            ["decimal", "DEC"],
            ["hex", "HEX"],
            ["binary", "BIN"]
          ]
        }
      ],
      "inputsInline": true,
      "output": "String",
      "colour": 180,
      "tooltip": "Format a number as decimal, hex, or binary"
    }
  ]);



  // ---------------- Counter BLOCKS ----------------
  Blockly.defineBlocksWithJsonArray([
    {
      "type": "counter_block",
      "message0": "%1 Count %2 Pre: %3 Acc: %4 on: %5",
      "args0": [
        {
          "type": "field_input",
          "name": "NAME",
          "text": "C1"
        },
        {
          "type": "input_value",
          "name": "DIR",
          "check": "String"
        },
        {
          "type": "input_value",
          "name": "PRESET",
          "check": "Number"
        },
        {
          "type": "field_label",
          "name": "ACC",
          "text": "0"
        },
        {
          "type": "input_value",
          "name": "TRIGGER",
          "check": "Boolean"
        }
      ],
      "mutator": "counter_mutator",
      "inputsInline": true,
      "output": "Boolean",
      "colour": 190,
      "tooltip": "Counts on false→true transitions. Returns true when accumulated count reaches preset.",
      "helpUrl": ""
    },
    {
      "type": "counter_reset",
      "message0": "%1 Reset",
      "args0": [
        {
          "type": "field_input",
          "name": "NAME",
          "text": "C1"
        }
      ],
      "previousStatement": null,
      "nextStatement": null,
      "colour": 190,
      "tooltip": "Reset the counter accumulated value to 0.",
      "helpUrl": ""
    },
    {
      "type": "counter_set",
      "message0": "Set %1 acc to %2",
      "args0": [
        {
          "type": "field_input",
          "name": "NAME",
          "text": "C1"
        },
        {
          "type": "input_value",
          "name": "VALUE",
          "check": "Number"
        }
      ],
      "previousStatement": null,
      "nextStatement": null,
      "colour": 190,
      "tooltip": "Set the counter accumulated value.",
      "helpUrl": ""
    },
    {
      "type": "counter_get",
      "message0": "Get %1 acc value",
      "args0": [
        {
          "type": "field_input",
          "name": "NAME",
          "text": "C1"
        }
      ],
      "output": "Number",
      "colour": 190,
      "tooltip": "Get the counter accumulated value.",
      "helpUrl": ""
    }
  ]);

  Blockly.defineBlocksWithJsonArray([{
    "type": "counter_mutator_container",
    "message0": "Auto-reset when done %1",
    "args0": [
      {
        "type": "field_checkbox",
        "name": "AUTORESET",
        "checked": true
      }
    ],
    "colour": 190,
    "tooltip": "Automatically reset accumulator after DONE is reached.",
    "helpUrl": ""
  }]);

});

Blockly.Blocks['counter_dir'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([
            ["▲", "UP"],
            ["▼", "DOWN"]
          ]), "COUNTDIR");

    this.setOutput(true, "String");
    this.setColour(230);
    this.setTooltip("Returns a predefined string for Counter Direction.");
  }
};

Blockly.Blocks["lego_multi_out"] = {
  init: function () {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown(getLegoBDropdown), "DEVICE")
      .appendField("Multi Out ")
      .appendField(new Blockly.FieldDropdown([
        ["ON", "multiOutOn"], ["OFF", "multiOutOff"], ["FLOAT", "multiOutFloat"],["SET LEFT", "multiOutL"], ["SET RIGHT", "multiOutR"], ["REVERSE", "multiOutRev"]
      ]), "CMD");

    this.appendDummyInput()
      .appendField("A")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P1")
      .appendField("B")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P2")
      .appendField("C")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P3")
      .appendField("D")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P4");

    this.appendDummyInput()
      .appendField("E")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P5")
      .appendField("F")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P6")
      .appendField("G")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P7")
      .appendField("H")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P8");

    this.setPreviousStatement(true);
    this.setNextStatement(true);
    this.setColour(20);
  }
};

Blockly.Blocks["lego_multi_out_on"] = {
  init: function () {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown(getLegoBDropdown), "DEVICE")
      .appendField("Multi Out ON");

    this.appendDummyInput()
      .appendField("A")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P1")
      .appendField("B")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P2")
      .appendField("C")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P3")
      .appendField("D")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P4");

    this.appendDummyInput()
      .appendField("E")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P5")
      .appendField("F")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P6")
      .appendField("G")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P7")
      .appendField("H")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P8");

    this.setPreviousStatement(true);
    this.setNextStatement(true);
    this.setColour(20);
  }
};

Blockly.Blocks["lego_multi_out_off"] = {
  init: function () {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown(getLegoBDropdown), "DEVICE")
      .appendField("Multi Out OFF");

    this.appendDummyInput()
      .appendField("A")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P1")
      .appendField("B")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P2")
      .appendField("C")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P3")
      .appendField("D")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P4");

    this.appendDummyInput()
      .appendField("E")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P5")
      .appendField("F")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P6")
      .appendField("G")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P7")
      .appendField("H")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P8");

    this.setPreviousStatement(true);
    this.setNextStatement(true);
    this.setColour(20);
  }
};

Blockly.Blocks["lego_multi_out_float"] = {
  init: function () {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown(getLegoBDropdown), "DEVICE")
      .appendField("Multi Out Float");

    this.appendDummyInput()
      .appendField("A")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P1")
      .appendField("B")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P2")
      .appendField("C")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P3")
      .appendField("D")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P4");

    this.appendDummyInput()
      .appendField("E")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P5")
      .appendField("F")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P6")
      .appendField("G")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P7")
      .appendField("H")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P8");

    this.setPreviousStatement(true);
    this.setNextStatement(true);
    this.setColour(20);
  }
};

Blockly.Blocks["lego_multi_out_Rev"] = {
  init: function () {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown(getLegoBDropdown), "DEVICE")
      .appendField("Multi Out Reverse");

    this.appendDummyInput()
      .appendField("A")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P1")
      .appendField("B")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P2")
      .appendField("C")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P3")
      .appendField("D")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P4");

    this.appendDummyInput()
      .appendField("E")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P5")
      .appendField("F")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P6")
      .appendField("G")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P7")
      .appendField("H")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P8");

    this.setPreviousStatement(true);
    this.setNextStatement(true);
    this.setColour(20);
  }
};

Blockly.Blocks["lego_multi_out_L"] = {
  init: function () {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown(getLegoBDropdown), "DEVICE")
      .appendField("Multi Out Set Left");

    this.appendDummyInput()
      .appendField("A")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P1")
      .appendField("B")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P2")
      .appendField("C")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P3")
      .appendField("D")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P4");

    this.appendDummyInput()
      .appendField("E")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P5")
      .appendField("F")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P6")
      .appendField("G")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P7")
      .appendField("H")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P8");

    this.setPreviousStatement(true);
    this.setNextStatement(true);
    this.setColour(20);
  }
};

Blockly.Blocks["lego_multi_out_R"] = {
  init: function () {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown(getLegoBDropdown), "DEVICE")
      .appendField("Multi Out Set Right");

    this.appendDummyInput()
      .appendField("A")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P1")
      .appendField("B")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P2")
      .appendField("C")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P3")
      .appendField("D")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P4");

    this.appendDummyInput()
      .appendField("E")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P5")
      .appendField("F")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P6")
      .appendField("G")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P7")
      .appendField("H")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P8");

    this.setPreviousStatement(true);
    this.setNextStatement(true);
    this.setColour(20);
  }
};

Blockly.Blocks["lego_multi_pow"] = {
  init: function () {
    this.appendDummyInput("ROW1")
      .appendField(new Blockly.FieldDropdown(getLegoBDropdown), "DEVICE")
      .appendField("Multi Out Set Pwr");

    this.appendValueInput("PWR")
      .setCheck("Number")
    this.setInputsInline(true);
    this.appendEndRowInput();

    this.appendDummyInput("ROW2")
      .appendField("A")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P1")
      .appendField("B")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P2")
      .appendField("C")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P3")
      .appendField("D")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P4");
    this.appendEndRowInput();

    this.appendDummyInput("ROW3")
      .appendField("E")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P5")
      .appendField("F")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P6")
      .appendField("G")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P7")
      .appendField("H")
      .appendField(new Blockly.FieldCheckbox("FALSE"), "P8");

    this.setPreviousStatement(true);
    this.setNextStatement(true);
    this.setColour(20);
    this.setTooltip("Power must be from 0 to 7");
  }
};

Blockly.Blocks['Legoa_outportnum'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([
        ["0", "0"], ["1", "1"], ["2", "2"], ["3", "3"],
        ["4", "4"], ["5", "5"]
      ]), "NUM");

    this.setOutput(true, "Number");
    this.setColour(230);
    this.setTooltip("Returns a predefined constant value for Lego A output ports.");
  }
};

// ON / OFF shown to the user, Boolean behind (ON = true, OFF = false): shadow of legoa2_out STATE
Blockly.Blocks['Legoa_onoff'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([
        ["ON", "TRUE"], ["OFF", "FALSE"]
      ]), "STATE");

    this.setOutput(true, "Boolean");
    this.setColour(230);
    this.setTooltip("ON = true, OFF = false. Can be replaced by a Boolean variable.");
  }
};

Blockly.Blocks['Legoa_comboalpha'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([
        ["A", "0"], ["B", "1"], ["C", "2"]
      ]), "LETTER");

    this.setOutput(true, "Number");
    this.setColour(230);
    this.setTooltip("Returns a predefined constant value for Lego A Combo ports.");
  }
};

Blockly.Blocks['Legoa_inputnum'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([
        ["6", "6"], ["7", "7"]
      ]), "NUM");

    this.setOutput(true, "Number");
    this.setColour(230);
    this.setTooltip("Returns a predefined constant value for Lego A input ports.");
  }
};

Blockly.Blocks['Legoa_dir'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([
        ["L", "0"], ["R", "1"]
      ]), "NUM");

    this.setOutput(true, "Number");
    this.setColour(230);
    this.setTooltip("Returns a predefined constant value for Lego A Combo ports direction.");
  }
};

Blockly.Blocks['Legopf_channel'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([
        ["CH1", "0"], ["CH2", "1"], ["CH3", "2"], ["CH4", "3"]
      ]), "CHANNEL");

    this.setOutput(true, "Number");
    this.setColour(230);
    this.setTooltip("Returns a predefined constant value for Lego PF IR Channel");
  }
};

Blockly.Blocks['Legopf_pwm'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([
        ["Float", "0"], ["Fwd1", "1"], ["Fwd2", "2"], ["Fwd3", "3"], ["Fwd4", "4"], ["Fwd5", "5"], ["Fwd6", "6"], ["Fwd7", "7"], ["Brake", "8"], ["Rev7", "9"], ["Rev6", "10"], ["Rev5", "11"], ["Rev4", "12"], ["Rev3", "13"], ["Rev2", "14"], ["Rev1", "15"]
      ]), "PWM");

    this.setOutput(true, "Number");
    this.setColour(230);
    this.setTooltip("Returns a predefined constant value for Lego PF IR pwm values");
  }
};

Blockly.Blocks['Legopf_output'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([
        ["RED", "0"], ["BLUE", "1"]
      ]), "OUTPUT");

    this.setOutput(true, "Number");
    this.setColour(230);
    this.setTooltip("Returns a predefined constant value for Lego PF IR Output");
  }
};

Blockly.Blocks['Legopf_handsetvalue'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([
        ["none", "none"], ["fwd", "fwd"], ["rev", "rev"], ["stop", "stop"], ["inc", "inc"], ["dec", "dec"]
      ]), "HANDSETVALUE");

    this.setOutput(true, "String");
    this.setColour("#00c4d6");
    this.setTooltip("Returns a predefined constant string value to be used with comparison logic to Lego PF IR Hanset value");
  }
};

Blockly.Blocks['Legob_outportalpha'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([
        ["A", "1"], ["B", "2"], ["C", "3"], ["D", "4"],
        ["E", "5"], ["F", "6"], ["G", "7"], ["H", "8"]
      ]), "LETTER");

    this.setOutput(true, "Number");
    this.setColour(230);
    this.setTooltip("Returns a predefined constant value for Lego B output ports.");
  }
};

Blockly.Blocks['Rcx_MotPort'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([
        ["A", "1"], ["B", "2"], ["C", "4"], ["A+B", "3"], ["A+C", "5"], ["B+C", "6"], ["A+B+C", "7"]
      ]), "LETTER");

    this.setOutput(true, "Number");
    this.setColour(230);
    this.setTooltip("Returns a predefined constant value for RCX output ports.");
  }
};

Blockly.Blocks['Rcx_InpPort'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([
        ["1", "0"], ["2", "1"], ["3", "2"]
      ]), "INPPORT");

    this.setOutput(true, "Number");
    this.setColour(230);
    this.setTooltip("Returns a predefined constant value for RCX input ports.");
  }
};


// ---------------- VLL named codes (LEGO Scout SDK, "VLL Command Set" table) ----------------
// (VLL named codes begin)
// Each option VALUE is the 7-bit VLL code (0-127); the label shows the SDK name and the code.
// Use these as blocks of their own, or as the (shadow) input of "send vll code(s)" (rcx_send_vll).
// MicroScout: "D:" = Direct command, "S:" = Scripting command.
const RCX_VLL_MICROSCOUT_CODES = [
  [0, "D: Motor Forward"], [1, "D: Motor Reverse"],
  [4, "D: Beep 1"], [5, "D: Beep 2"], [6, "D: Beep 3"], [7, "D: Beep 4"], [8, "D: Beep 5"],
  [10, "D: Motor Stop"],
  [16, "S: Motor Forward 0.5"], [17, "S: Motor Forward 1.0"], [18, "S: Motor Forward 2.0"], [19, "S: Motor Forward 5.0"],
  [20, "S: Motor Reverse 0.5"], [21, "S: Motor Reverse 1.0"], [22, "S: Motor Reverse 2.0"], [23, "S: Motor Reverse 5.0"],
  [24, "S: Beep 1"], [25, "S: Beep 2"], [26, "S: Beep 3"], [27, "S: Beep 4"], [28, "S: Beep 5"],
  [29, "S: Wait for Light"], [30, "S: Seek Light"], [31, "S: Code"], [32, "S: Keep Alive"],
  [33, "D: Run"], [34, "D: Delete Script"],
  [70, "D: Next"], [71, "D: Reset"]
];

const RCX_VLL_CODEPILOT_CODES = [
  [0, "Motor Forward"], [1, "Motor Reverse"],
  [4, "Sound (Valve)"], [5, "Sound (Helicopter)"], [6, "Sound (Truck)"], [7, "Sound (Robot)"], [8, "Sound (Machine)"],
  [9, "Sound Mute"], [10, "Motor Stop"], [11, "Motor & Sound"],
  [12, "Fixed Prgm Truck"], [13, "Fixed Prgm Wheel Driver"], [14, "Fixed Prgm Crash Buggy"], [15, "Fixed Prgm Robot"],
  [96, "Touch In"], [97, "Touch Out"],
  [99, "Tone C"], [100, "Tone C#"], [101, "Tone D"], [102, "Tone D#"], [103, "Tone E"], [104, "Tone F"],
  [105, "Tone F#"], [106, "Tone G"], [107, "Tone G#"], [108, "Tone A"], [109, "Tone A#"], [110, "Tone H (B)"],
  [111, "Tone C (high)"],
  [112, "Number 0"], [113, "Number 1"], [114, "Number 2"], [115, "Number 3"], [116, "Number 4"],
  [117, "Number 5"], [118, "Number 6"], [119, "Number 7"], [120, "Number 8"], [121, "Number 9"],
  [122, "Decimal dot"], [123, "Random"],
  [124, "Speed/Torque Low (20)"], [125, "Speed/Torque Med (40)"], [126, "Speed/Torque High (60)"], [127, "Tacho"]
];

// [label, value] pairs for FieldDropdown, e.g. ["D: Beep 1 [4]", "4"]
const rcxVllOptions = (list) => list.map(([code, name]) => [name + " [" + code + "]", String(code)]);

Blockly.Blocks['Rcx_VllMicroScout'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown(rcxVllOptions(RCX_VLL_MICROSCOUT_CODES)), "CODE");

    this.setOutput(true, "Number");
    this.setColour(230);
    this.setTooltip("Returns the VLL code number of a MicroScout command (LEGO Scout SDK table). D = Direct command, S = Scripting command.");
  }
};

Blockly.Blocks['Rcx_VllCodePilot'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown(rcxVllOptions(RCX_VLL_CODEPILOT_CODES)), "CODE");

    this.setOutput(true, "Number");
    this.setColour(230);
    this.setTooltip("Returns the VLL code number of a Code Pilot command (LEGO Scout SDK table).");
  }
};
// (VLL named codes end)

// ---------------- USB Tower blocks (mode / range / reset / power) ----------------
// (USB tower blocks begin)
// These only work with the LEGO USB IR Tower (WebUSB); with a serial tower the blocks stop the
// program with an explanatory error (action blocks) or return empty text (value blocks).
Blockly.Blocks['rcx_tower_setmode'] = {
  init: function () {
    this.jsonInit({
      "message0": "%1 USB tower mode %2",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getRcxTwDropdown },
        {
          "type": "field_dropdown",
          "name": "MODE",
          "options": [
            ["IR (RCX)", "ir"],
            ["VLL (MicroScout, Code Pilot)", "vll"],
            ["IRC (Technic cars)", "irc"]
          ]
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20
    });
    this.setTooltip(
      "Sets the mode of the LEGO USB IR Tower. IR = RCX communication (the default). " +
      "VLL = Visible Light Link: the tower can only transmit. IRC = Technic car remote protocol. " +
      "RCX blocks are skipped while the tower is not in IR mode. 'send vll code(s)' switches to VLL by itself and back to IR afterwards."
    );
  }
};

Blockly.Blocks['rcx_tower_setrange'] = {
  init: function () {
    this.jsonInit({
      "message0": "%1 USB tower range %2",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getRcxTwDropdown },
        {
          "type": "field_dropdown",
          "name": "RANGE",
          "options": [
            ["short", "short"],
            ["medium", "medium"],
            ["long (needs high power)", "long"]
          ]
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20
    });
    this.setTooltip(
      "Sets the transmission range of the LEGO USB IR Tower. Long range only works when the tower " +
      "is in its high-power USB configuration: otherwise the program stops with an explanatory error."
    );
  }
};

Blockly.Blocks['rcx_tower_reset'] = {
  init: function () {
    this.jsonInit({
      "message0": "reset %1 USB tower",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getRcxTwDropdown }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20
    });
    this.setTooltip("Resets the LEGO USB IR Tower to its default settings (IR mode, default range) and clears its buffers.");
  }
};

Blockly.Blocks['rcx_tower_getmode'] = {
  init: function () {
    this.jsonInit({
      "message0": "%1 USB tower mode",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getRcxTwDropdown }
      ],
      "inputsInline": true,
      "output": "String",
      "colour": 20
    });
    this.setTooltip("Current mode of the LEGO USB IR Tower: ir, vll or irc. Empty text when it cannot be read.");
  }
};

Blockly.Blocks['rcx_tower_getrange'] = {
  init: function () {
    this.jsonInit({
      "message0": "%1 USB tower range",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getRcxTwDropdown }
      ],
      "inputsInline": true,
      "output": "String",
      "colour": 20
    });
    this.setTooltip("Current range of the LEGO USB IR Tower: short, medium or long. Empty text when it cannot be read.");
  }
};

Blockly.Blocks['rcx_tower_power'] = {
  init: function () {
    this.jsonInit({
      "message0": "%1 USB tower power",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getRcxTwDropdown }
      ],
      "inputsInline": true,
      "output": "String",
      "colour": 20
    });
    this.setTooltip("USB power configuration of the LEGO USB IR Tower: low (100 mA) or high (500 mA). Long range needs high. Empty text when it cannot be read.");
  }
};
// (USB tower blocks end)

Blockly.Blocks['Nxt_MotPort'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([
        ["A", "0"], ["B", "1"], ["C", "2"], ["ALL", "255"]
      ]), "LETTER");

    this.setOutput(true, "Number");
    this.setColour("#0040d6");
    this.setTooltip("Returns a predefined constant value for NXT output ports.");
  }
};

Blockly.Blocks['Nxt_InpPort'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([
        ["1", "0"], ["2", "1"], ["3", "2"], ["4","3"]
      ]), "INPPORT");

    this.setOutput(true, "Number");
    this.setColour("#0040d6");
    this.setTooltip("Returns a predefined constant value for NXT input ports.");
  }
};

Blockly.Blocks['Nxt_SensorType'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([
        ["No Sensor", "0"], ["Switch", "1"], ["Temperature", "2"], ["Reflection","3"], ["Angle", "4"], ["Light Active", "5"], ["Light Inactive", "6"], ["Sound DB", "7"], ["Sound DBA", "8"], ["Custom", "9"], ["Low Speed", "10"], ["Low Speed 9V", "11"],
        ["High Speed", "12"], ["Color Full", "13"], ["Color Red", "14"], ["Color Green", "15"], ["Color Blue", "16"], ["Color None", "17"]
      ]), "SENSORTYPE");

    this.setOutput(true, "Number");
    this.setColour("#0040d6");
    this.setTooltip("Returns a predefined constant value for NXT Sensor Types.");
  }
};

Blockly.Blocks['Nxt_SensorMode'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([
        ["Raw", "0"], ["Boolean", "32"], ["Transition-count", "64"], ["Period-counter", "96"], ["Raw-percent", "128"], ["Celcius", "160"], ["Fahrenheit", "192"], ["Angle step", "224"]
      ]), "SENSORMODE");

    this.setOutput(true, "Number");
    this.setColour("#0040d6");
    this.setTooltip("Returns a predefined constant value for NXT Sensor Modes.");
  }
};

Blockly.Blocks['Nxt_SensorStdColor'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([
        ["Black", "1"], ["Blue", "2"], ["Green", "3"], ["Yellow", "4"], ["Red", "5"], ["White", "6"]
      ]), "COLORCODE");

    this.setOutput(true, "Number");
    this.setColour("#0040d6");
    this.setTooltip("Returns a predefined constant value for NXT Color Sensor Standard Colors.");
  }
};

Blockly.Blocks['Nxt_SoundFiles'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([
        ["! Startup.rso", "! Startup.rso"], ["! Click.rso", "! Click.rso"], ["! Attention.rso", "! Attention.rso"], ["Woops.rso","Woops.rso"]
      ]), "SOUNDFILE");

    this.setOutput(true, "String");
    this.setColour("#0040d6");
    this.setTooltip("Returns a predefined constant value for NXT built-insound files.");
  }
};

Blockly.Blocks['Nxt_Mailbox'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([
        ["1", "0"], ["2", "1"], ["3", "2"], ["4","3"], ["5", "4"], ["6", "5"], ["7", "6"], ["8","7"], ["9", "8"], ["10","9"]
      ]), "NXTMAILBOX");

    this.setOutput(true, "Number");
    this.setColour("#0040d6");
    this.setTooltip("Returns a predefined constant value for NXT mailbox (Nxt 1-10 = PC 0-9 ).");
  }
};


Blockly.Blocks['SB_MotPort'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([
        ["A", "0"], ["B", "2"], ["C", "1"], ["D", "3"]
      ]), "LETTER");

    this.setOutput(true, "Number");
    this.setColour("#d68700");
    this.setTooltip("Returns a predefined constant value for SBrick/SBrick+ ports (A=0, B=2, C=1, D=3).");
  }
};

Blockly.Blocks['SB_LightPort'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([
        ["A", "0"], ["B", "2"], ["C", "1"], ["D", "3"], ["E", "4"], ["F", "5"], ["G", "6"], ["H", "7"]
      ]), "LETTER");

    this.setOutput(true, "Number");
    this.setColour("#d68700");
    this.setTooltip("Returns a predefined constant value for SBrick Light ports. (A-H = 0-7)");
  }
};

Blockly.Blocks['SB_AdcChannel'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([
        ["A-C1", "0"], ["A-C2", "1"], ["B-C1", "4"], ["B-C2", "5"], ["C-C1", "2"], ["C-C2", "3"], ["D-C1", "6"], ["D-C2", "7"], ["Volt", "8"], ["Temp.", "9"]
      ]), "LETTER");

    this.setOutput(true, "Number");
    this.setColour("#d68700");
    this.setTooltip("Returns a predefined constant value for SBrick/SBrick+/SBrick Light Sensor ADC channels.");
  }
};

Blockly.Blocks['SB_dir'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([
        ["Fwd", "1"], ["Rev", "0"]
      ]), "NUM");

    this.setOutput(true, "Number");
    this.setColour(230);
    this.setTooltip("Returns a predefined constant value for SBrick/SBrick+ output ports direction.");
  }
};


Blockly.Blocks['wedo1_portinp'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([
        ["A", "1"], ["B", "2"]
      ]), "LETTER");

    this.setOutput(true, "Number");
    this.setColour(230);
    this.setTooltip("Returns a predefined constant value for WeDo 1.0 ports.");
  }
};

Blockly.Blocks['wedo1_motport'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([
        ["A", "1"], ["B", "2"], ["A+B", "3"]
      ]), "LETTER");

    this.setOutput(true, "Number");
    this.setColour(230);
    this.setTooltip("Returns a predefined constant value for WeDo 1.0 ports.");
  }
};

Blockly.Blocks['wedo1_tiltval'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([
        ["FLAT", "0"], ["FWD", "1"], ["LEFT", "2"], ["RIGHT", "3"], ["BACK", "4"]
      ]), "TILTVAL");

    this.setOutput(true, "Number");
    this.setColour(230);
    this.setTooltip("Returns a predefined constant value for WeDo 1.0 Tilt Sensor values.");
  }
};

Blockly.Blocks['rcx_getval'] = {
  init: function() {
    this.jsonInit({
      "message0": "%1 get val. Source: %2 Arg: %3",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getRcxDropdown },
        { "type": "field_dropdown", "name": "SOURCE", "options": [["VAR", "0"], ["TMR", "1"], ["MOT", "3"], ["PRG", "8"], ["SV", "9"], ["ST", "10"], ["SM", "11"], ["SR", "12"], ["SB", "13"], ["CLK", "14"], ["MSG", "15"] ]},
        {
          "type": "field_number",
          "name": "ARG",
          "value": 0,
          "min": 0,
          "max": 31,
          "precision": 1,
        }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 20,
      "tooltip": "Asks the RCX for a value (opcode 0x12). Source MSG reads the RCX's own message buffer: for one RCX only (several RCX would all answer); for messages between several RCX use the Messages blocks."
    });

    this.setFieldValue("9", "SOURCE");
    this.setTooltip("Sources: SV=Sensor Value, SR=Raw Value, SB=Boolean Value");
  }
};

// ---------------- RCX firmware upload blocks ----------------
// The file picker needs a real user click, so the "Choose firmware file" button lives ON the block.
// The chosen file is cached in LegoRcx.firmwareImage and used when the program reaches the block.

const RCX_FW_CHOOSE_BTN = "data:image/svg+xml;utf8," + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="156" height="24">' +
  '<rect x="0.5" y="0.5" width="155" height="23" rx="6" fill="#F4D800" stroke="#C4A000"/>' +
  '<text x="78" y="16" font-family="sans-serif" font-size="12" text-anchor="middle" fill="#000">Choose firmware file...</text>' +
  '</svg>'
);

function rcxFirmwareFileLabel() {
  const rcx = window.LegoRcx;
  const img = rcx && rcx.firmwareImage;
  if (img) return (img.fileName || "firmware") + " (" + img.length + " bytes)";
  if (rcx && rcx.defaultFirmwareUrl) return "(built-in firmware file)";
  return "(no file chosen)";
}

async function rcxChooseFirmwareFile(sourceBlock) {
  try {
    const rcx = window.LegoRcx;
    if (!rcx) throw new Error("RCX driver not loaded.");
    const file = await rcx.pickFirmwareFile();
    const img = await rcx.loadFirmware(file);
    window.logStatus?.("Firmware file loaded: " + (img.fileName || "firmware") + " (" + img.length + " bytes, " + img.blocks + " blocks)");
    const ws = sourceBlock && sourceBlock.workspace;
    if (ws) ws.getBlocksByType("rcx_fw_upload", false).forEach(b => b.updateFirmwareLabel());
  } catch (err) {
    window.logStatus?.("Firmware file: " + (err && err.message ? err.message : err));
  }
}

Blockly.Blocks['rcx_fw_upload'] = {
  init: function () {
    this.appendDummyInput("HEAD")
      .appendField(new Blockly.FieldDropdown(getRcxTwDropdown), "DEVICE")
      .appendField("upload firmware (takes about 4 min)");
    this.appendDummyInput("FILE")
      .appendField(
        new Blockly.FieldImage(
          RCX_FW_CHOOSE_BTN, 156, 24, "Choose firmware file",
          (field) => rcxChooseFirmwareFile(field.getSourceBlock())
        ),
        "CHOOSE"
      )
      .appendField(new Blockly.FieldLabel(rcxFirmwareFileLabel()), "FILE_NAME");
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour(20);
    this.setTooltip(
      "Installs the RCX firmware (.lgo) - needed after every battery change. " +
      "Turn the RCX on and keep it 10-20 cm in front of the IR tower. " +
      "The program stops with an error if the upload fails; the Stop button cancels it."
    );
  },
  updateFirmwareLabel: function () {
    this.setFieldValue(rcxFirmwareFileLabel(), "FILE_NAME");
  }
};

Blockly.Blocks['rcx_fw_installed'] = {
  init: function () {
    this.jsonInit({
      "message0": "%1 firmware installed?",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getRcxTwDropdown }
      ],
      "inputsInline": true,
      "output": "Boolean",
      "colour": 20
    });
    this.setTooltip("True when the RCX has a firmware. False for a blank RCX (batteries were removed) or when the RCX does not answer.");
  }
};

Blockly.Blocks['rcx_fw_version'] = {
  init: function () {
    this.jsonInit({
      "message0": "%1 firmware version",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getRcxTwDropdown }
      ],
      "inputsInline": true,
      "output": "String",
      "colour": 20
    });
    this.setTooltip("Installed firmware version, e.g. 3.3.2 (firm0332.lgo). Empty text when there is no firmware or no answer.");
  }
};

Blockly.Blocks['rcx_fw_progress'] = {
  init: function () {
    this.jsonInit({
      "message0": "%1 firmware upload progress %",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getRcxTwDropdown }
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 20
    });
    this.setTooltip("Progress of a running firmware upload, 0 to 100 (read it from a parallel task).");
  }
};

/*
    # TypeRaw = 0
    # TypeTouch = 1
    # TypeTemp = 2
    # TypeLight = 3
    # TypeRot = 4
*/
Blockly.Blocks['rcx_sensortype'] = {
  init: function() {
    this.jsonInit({
      "message0": "%1 input: %2 type: %3",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getRcxDropdown },
        { "type": "input_value", "name": "PORT", "check": "Number" },
        { "type": "field_dropdown", "name": "TYPE", "options": [["RAW", "0"], ["TOUCH", "1"], ["TEMP", "2"], ["LIGHT", "3"], ["ROT", "4"] ]}
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20
    });

    this.setFieldValue("1", "TYPE");
    this.setTooltip("Sensor Types");
  }
};

/*
    #    ModeRaw = 0x00		Value in 0...1023.
    #    ModeBool = 0x20	Either 0 or 1. (default for Touch sensor type)
    #    ModeEdge = 0x40	Number of boolean transitions.
    #    ModePulse = 0x60	Number of boolean transitions divided by two. 
    #    ModePct = 0x80		Raw value scaled to 0..100. (default for Light sensor type)
    #    ModeTempC = 0xA0	1/10ths of a degree, -19.8..69.5. (default for Temperature sensor type)
    #    ModeTempF = 0xC0	1/10ths of a degree, -3.6..157.1.
    #    ModeAngle = 0xE0	1/16ths of a rotation, represented as a signed short.  (Default for Rotation sensor type)

    # 	 Ex.: >>> rcx.sensor(rcx.inp1).mode(rcx.ModeRaw) # configures input 1 for raw value. (Slope 0)
    # 	 Ex.: with slope >>> rcx.sensor(inp1).mode(rcx.ModeBool + 15) # configures input 1 for boolean value with slope of 15.
*/
Blockly.Blocks['rcx_sensormode'] = {
  init: function() {
    this.jsonInit({
      "message0": "%1 input: %2 mode: %3",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getRcxDropdown },
        { "type": "input_value", "name": "PORT", "check": "Number" },
        { "type": "field_dropdown", "name": "MODE", "options": [["RAW", "0x00"], ["BOOL", "0x20"], ["EDGE", "0x40"], ["PULSE", "0x60"], ["PCT", "0x80"], ["TEMP_C", "0xA0"], ["TEMP_F", "0xC0"], ["ANGLE", "0xE0"] ]}
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20
    });

    this.setFieldValue("0x00", "MODE");
    this.setTooltip("Sensor Modes");
  }
};

Blockly.Blocks['rcx_sensorclear'] = {
  init: function() {
    this.jsonInit({
      "message0": "%1 input: %2 clrear rot.count",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getRcxDropdown },
        { "type": "input_value", "name": "PORT", "check": "Number" }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 20
    });

    this.setTooltip("Rotation clear count to 0");
  }
};

Blockly.Blocks['rcx_getinpval'] = {
  init: function() {
    this.jsonInit({
      "message0": "%1 inp %2 value",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getRcxDropdown },
        { "type": "input_value", "name": "PORT", "check": "Number" },
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 20
    });

    this.setTooltip("Get Value of Input Port");
  }
};

Blockly.Blocks['wedo1_tilt'] = {
  init: function() {
    this.jsonInit({
      "message0": "%1 inp %2 tilt value",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getWedo1Dropdown },
        { "type": "input_value", "name": "PORT", "check": "Number" },
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 40
    });

    this.setTooltip("Get Tilt Value of Input Port (0=Flat, 1=fwd, 2=left, 3=right, 4=back)");
  }
};

Blockly.Blocks['wedo1_tiltraw'] = {
  init: function() {
    this.jsonInit({
      "message0": "%1 inp %2 tilt raw val",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getWedo1Dropdown },
        { "type": "input_value", "name": "PORT", "check": "Number" },
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 40
    });

    this.setTooltip("Get Tilt Raw Value of Input Port");
  }
};

Blockly.Blocks['wedo1_distance'] = {
  init: function() {
    this.jsonInit({
      "message0": "%1 inp %2 distance value",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getWedo1Dropdown },
        { "type": "input_value", "name": "PORT", "check": "Number" },
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 40
    });

    this.setTooltip("Get Distance Value of Input Port");
  }
};

Blockly.Blocks['wedo1_distanceraw'] = {
  init: function() {
    this.jsonInit({
      "message0": "%1 inp %2 distance raw value",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getWedo1Dropdown },
        { "type": "input_value", "name": "PORT", "check": "Number" },
      ],
      "inputsInline": true,
      "output": "Number",
      "colour": 40
    });

    this.setTooltip("Get Distance Raw Value of Input Port");
  }
};

Blockly.Blocks['wedo1_motor'] = {
  init: function() {
    this.jsonInit({
      "message0": "%1 motor %2 speed %3",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getWedo1Dropdown },
        { "type": "input_value", "name": "PORT", "check": "Number" },
        {
          "type": "input_value",
          "name": "SPEED",
          "check": "Number",
          "shadow": {
            "type": "math_number",
            "fields": { "NUM": 100 }
          }
        }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 40,
     });

    this.setTooltip("Speed must be from -100 to 100, 0=Stop");
  }
};

Blockly.Blocks['wedo1_motorstop'] = {
  init: function() {
    this.jsonInit({
      "message0": "%1 stop motors",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getWedo1Dropdown }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 40,
     });

    this.setTooltip("Stops all motors on the selected device");
  }
};

Blockly.Blocks['vll_senddata'] = {
  init: function() {
    this.jsonInit({
      "message0": "%1 send VLL code(s) %2",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getVLLDropdown },
        { "type": "input_value", "name": "DATA", "check": ["Number", "String", "Array"] }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 50,
     });

    this.setTooltip("Send data via VLL serial connection DTR pin, VLL code input can be one number, a string with comma delimited numbers, or a list of numbers.");
  }
};
Blockly.Blocks['vll_preamblems'] = {
  init: function() {
    this.jsonInit({
      "message0": "%1 VLL set preamble (ms) %2",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getVLLDropdown },
        { "type": "input_value", "name": "MS", "check": "Number" }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 50,
     });

    this.setTooltip("Set the preamble duration");
  }
};
Blockly.Blocks['vll_unitms'] = {
  init: function() {
    this.jsonInit({
      "message0": "%1 VLL set unit (ms) %2",
      "args0": [
        { "type": "field_dropdown", "name": "DEVICE", "options": getVLLDropdown },
        { "type": "input_value", "name": "MS", "check": "Number" }
      ],
      "inputsInline": true,
      "previousStatement": null,
      "nextStatement": null,
      "colour": 50,
     });

    this.setTooltip("Set the unit duration for VLL min pulse width");
  }
};


Blockly.Blocks['lpf2_ports'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([["A","A"],["B","B"],["C","C"],["D","D"],["E","E"],["F","F"],["AB","AB"],["AC","AC"],["AD","AD"],["BC","BC"],["BD","BD"],["CD","CD"],["TILT","TILT"]]), "LPF2PORTS");

    this.setOutput(true, "String");
    this.setColour(80);
    this.setTooltip("Returns a predefined constant value for LPF2 ports.");
  }
};

Blockly.Blocks['lpf2_endstate'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([["FLOAT","0"],["HOLD","126"],["BRAKE","127"]]), "LPF2ENDSTATE");

    this.setOutput(true, "Number");
    this.setColour(80);
    this.setTooltip("Returns a predefined constant value for LPF2 brake types (Float=0, Hold=126, Brake=127).");
  }
};

Blockly.Blocks['lpf2_axis'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([["X", "0"], ["Y", "1"], ["Z", "2"]]), "LPF2AXIS");

    this.setOutput(true, "Number");
    this.setColour(80);
    this.setTooltip("Returns a predefined constant value for LPF2 axis (X=0, Y=1, Z=2).");
  }
};

// Mario color codes (TAG mode, second 16-bit value; bricklife/LEGO-Mario-Reveng)
Blockly.Blocks['lpf2_mario_colors'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([
        ["Red", "21"], ["Blue", "23"], ["Yellow", "24"], ["Green", "37"], ["White", "19"], ["Black", "26"],
        ["Brown", "106"], ["Purple", "268"], ["Nougat", "312"], ["Cyan", "322"], ["None", "0"]
      ]), "MARIOCOLOR");

    this.setOutput(true, "Number");
    this.setColour(80);
    this.setTooltip("Mario color code: Red 21, Blue 23, Yellow 24, Green 37, White 19, Black 26, Brown 106, Purple 268, Nougat 312, Cyan 322, None 0.");
  }
};

// Mario pants codes (bricklife/LEGO-Mario-Reveng)
Blockly.Blocks['lpf2_mario_pants_type'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([
        ["Mario", "33"], ["Luigi", "5"], ["Peach", "24"], ["Fire", "18"], ["Ice", "35"], ["Cat", "17"],
        ["Propeller", "12"], ["Tanooki", "10"], ["Bee", "3"], ["Frog", "6"], ["Penguin", "20"], ["Builder", "34"],
        ["None", "0"]
      ]), "MARIOPANTS");

    this.setOutput(true, "Number");
    this.setColour(80);
    this.setTooltip("Mario pants code: Mario 33, Luigi 5, Peach 24, Fire 18, Ice 35, Cat 17, Propeller 12, Tanooki 10, Bee 3, Frog 6, Penguin 20, Builder 34, None 0.");
  }
};

// Mario RGB channel
Blockly.Blocks['lpf2_mario_rgb_ch'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([["R", "0"], ["G", "1"], ["B", "2"]]), "MARIORGB");

    this.setOutput(true, "Number");
    this.setColour(80);
    this.setTooltip("RGB channel (R=0, G=1, B=2).");
  }
};

Blockly.Blocks['wedo2_ports'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([["R","1"],["L","2"]]), "WEDO2PORTS");

    this.setOutput(true, "String");
    this.setColour(90);
    this.setTooltip("Returns a predefined constant value for WeDo 2.0 ports.");
  }
};

Blockly.Blocks['tpad_region'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([["Center", "1"], ["Left", "2"], ["Right", "3"]]), "TPADREGION");

    this.setOutput(true, "Number");
    this.setColour(140);
    this.setTooltip("Returns a predefined constant value for Lego ToyPad regions. (Center=1, Left=2, Right=3)");
  }
};

Blockly.Blocks['tpad_regionled'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([["All", "0"],["Center", "1"], ["Left", "2"], ["Right", "3"]]), "TPADREGIONLED");

    this.setOutput(true, "Number");
    this.setColour(140);
    this.setTooltip("Returns a predefined constant value for Lego ToyPad LED regions. (All=0, Center=1, Left=2, Right=3)");
  }
};

//  LOOP WHILE / UNTIL WITH YIELD (for cooperative multitasking)
Blockly.Blocks['loop_forever'] = {
  init: function() {
    this.appendValueInput("COND")
      .setCheck("Boolean")
      .appendField("loop")
      .appendField(new Blockly.FieldDropdown([
          ["while", "WHILE"],
          ["until", "UNTIL"]
      ]), 'MODE');
    this.appendStatementInput("DO")
      .setCheck(null);

    //this.setInputsInline(true);
    this.setPreviousStatement(true);
    this.setNextStatement(true);
    this.setColour(180);
    this.setTooltip("Repeat while/until the condition is met with an implicit yield at each iteration.");
  }
};

// YIELD CONTROL (for cooperative multitasking)
Blockly.Blocks['yield'] = {
  init: function() {
    this.appendDummyInput()
      .appendField("yield");

    this.setPreviousStatement(true);
    this.setNextStatement(true);
    this.setColour(180);
    this.setTooltip("Yield control to allow other tasks and the UI to run.");
  }
};


// ---------------- TASK BLOCKS ----------------

// Utility: dynamic dropdown with fallback
function taskDropdown() {
  const list = window.TaskRegistry;
  return list.length ? list.map(t => [t, t]) : [["<no tasks>", "__none__"]];
}

// TASK DEFINITION
Blockly.Blocks['task_definition'] = {
  init: function() {
    this.appendDummyInput()
      .appendField("task")
      .appendField(new Blockly.FieldTextInput("Task1"), "TASK")
      .appendField("do");

    this.appendStatementInput("DO")
      .setCheck(null);

    this.setColour(290);

    // FIX: Store the actual initial name, not a hardcoded one
    this.oldTaskName = this.getFieldValue("TASK");
  },

  onchange: function(event) {
    if (!event || event.type !== Blockly.Events.BLOCK_CHANGE) return;
    if (event.blockId !== this.id) return;
    if (event.name !== "TASK") return;

    const oldName = this.oldTaskName;
    const newName = this.getFieldValue("TASK");

    if (oldName === newName) return;

    // --- 1. Prevent duplicate names ---
    if (window.TaskRegistry.includes(newName)) {
      this.setFieldValue(oldName, "TASK");
      return;
    }

    // --- 2. Update registry ---
    const idx = window.TaskRegistry.indexOf(oldName);
    if (idx !== -1) {
      window.TaskRegistry[idx] = newName;
    } else {
      window.TaskRegistry.push(newName);
    }

    // --- 3. Update other blocks referencing this task ---
    const blocks = workspace.getAllBlocks(false);
    for (const block of blocks) {
      if (block.type === "task_definition" || block.type === "task_loop_definition") {
        continue;
      }

      const field = block.getField("TASK");
      if (field && field.getValue() === oldName) {
        field.getOptions(false);
        field.setValue(newName);
      }
    }

    this.oldTaskName = newName;
  }
  
};

// START TASK
Blockly.Blocks['task_start'] = {
  init: function() {
    this.appendDummyInput()
      .appendField("start task")
      .appendField(new Blockly.FieldDropdown(taskDropdown), "TASK");

    this.setPreviousStatement(true);
    this.setNextStatement(true);
    this.setColour(290);
  }
};

// STOP TASK
Blockly.Blocks['task_stop'] = {
  init: function() {
    this.appendDummyInput()
      .appendField("stop task")
      .appendField(new Blockly.FieldDropdown(taskDropdown), "TASK");

    this.setPreviousStatement(true);
    this.setNextStatement(true);
    this.setColour(290);
  }
};

// TASK IS RUNNING
Blockly.Blocks['task_is_running'] = {
  init: function() {
    this.appendDummyInput()
      .appendField("task")
      .appendField(new Blockly.FieldDropdown(taskDropdown), "TASK")
      .appendField("is running");

    this.setOutput(true, "Boolean");
    this.setColour(290);
  }
};

// TASK IS DONE
Blockly.Blocks['task_is_done'] = {
  init: function() {
    this.appendDummyInput()
      .appendField("task")
      .appendField(new Blockly.FieldDropdown(taskDropdown), "TASK")
      .appendField("is done");

    this.setOutput(true, "Boolean");
    this.setColour(290);
  }
};

// TASK HAS ERROR
Blockly.Blocks['task_has_error'] = {
  init: function() {
    this.appendDummyInput()
      .appendField("task")
      .appendField(new Blockly.FieldDropdown(taskDropdown), "TASK")
      .appendField("has error");

    this.setOutput(true, "Boolean");
    this.setColour(290);
  }
};

// STOP ALL TASKS
Blockly.Blocks['task_stop_all'] = {
  init: function() {
    this.appendDummyInput()
      .appendField("stop all tasks");

    this.setPreviousStatement(true);
    this.setNextStatement(true);
    this.setColour(290);
    this.setTooltip("Stops all running tasks");
  }
};

// TASK LOOP DEFINITION
Blockly.Blocks['task_loop_definition'] = {
  init: function() {
    this.appendDummyInput()
      .appendField("task loop")
      .appendField(new Blockly.FieldTextInput("Task1"), "TASK")
      .appendField("do");

    this.appendStatementInput("DO")
      .setCheck(null);

    this.setColour(290);

    // Store initial name
    this.oldTaskName = "Task1";
  },

  onchange: function(event) {
    if (!event || event.type !== Blockly.Events.BLOCK_CHANGE) return;
    if (event.blockId !== this.id) return;
    if (event.name !== "TASK") return;

    const oldName = this.oldTaskName;
    const newName = this.getFieldValue("TASK");

    if (oldName === newName) return;

    // --- 1. Prevent duplicate names ---
    if (window.TaskRegistry.includes(newName)) {
      this.setFieldValue(oldName, "TASK");
      return;
    }

    // --- 2. Update registry ---
    const idx = window.TaskRegistry.indexOf(oldName);
    if (idx !== -1) {
      window.TaskRegistry[idx] = newName;
    } else {
      window.TaskRegistry.push(newName);
    }

    // --- 3. Refresh ALL dropdowns BEFORE updating references ---
    const blocks = workspace.getAllBlocks(false);

    // --- 4. Update other blocks referencing this task ---
    for (const block of blocks) {
      // Skip task definition blocks
      if (block.type === "task_definition" || block.type === "task_loop_definition") {
        continue;
      }

      const field = block.getField("TASK");
      if (field && field.getValue() === oldName) {
        field.getOptions(false);   // refresh dropdown options
        field.setValue(newName);   // safe now
      }
    }


    this.oldTaskName = newName;
  }

};

// TASK SLEEP
Blockly.Blocks['task_sleep'] = {
  init: function() {
    this.appendDummyInput()
      .appendField("sleep")
      .appendField(new Blockly.FieldNumber(100, 0), "MS")
      .appendField("ms");

    this.setPreviousStatement(true);
    this.setNextStatement(true);
    this.setColour(290);
    this.setTooltip("Pause this task for a number of milliseconds without blocking.");
  }
};

Blockly.Blocks['display_value'] = {
  init: function() {
    // 1. Create a simple label
    const displayField = new Blockly.FieldLabel("?", "blockly-watch-display");
    
    this.appendDummyInput()
        .appendField("display")
        .appendField(displayField, "DISPLAY_FIELD")
        .appendField("←");

    // 3. Keep it inline for the single-row look
    this.appendValueInput("VALUE").setCheck(null);
    this.setInputsInline(true);
    
    this.setPreviousStatement(true);
    this.setNextStatement(true);
    this.setColour("#191970");
  }
};

Blockly.defineBlocksWithJsonArray([{
  "type": "interactive_value",
  "message0": "Interactive %1",
  "args0": [
    { "type": "field_label", "name": "VALUE_LABEL", "text": "" }
  ],
  "inputsInline": true,
  "output": null,
  "colour": 180,
  "mutator": "interactive_value_mutator",
  "tooltip": "A live-editable value that updates during program execution.",
  "helpUrl": ""
}]);


Blockly.defineBlocksWithJsonArray([{
  "type": "interactive_value_mutator_container",
  "message0": "Mode %1",
  "args0": [
    {
      "type": "field_dropdown",
      "name": "MODE",
      "options": [
        ["Number", "NUMBER"],
        ["Text", "TEXT"],
        ["Boolean", "BOOLEAN"],
        ["Dropdown", "DROPDOWN"]
      ]
    }
  ],
  "colour": 180
}]);

Blockly.defineBlocksWithJsonArray([{
  "type": "interactive_slider",
  "message0": "Slider",
  "inputsInline": true,
  "output": "Number",
  "colour": 180,
  "mutator": "interactive_slider_mutator",
  "tooltip": "Interactive slider",
  "helpUrl": ""
}]);

Blockly.defineBlocksWithJsonArray([{
  "type": "interactive_slider_mutator_container",
  "message0": "Min %1",
  "args0": [
    { "type": "field_number", "name": "MIN", "value": 0 }
  ],
  "message1": "Max %1",
  "args1": [
    { "type": "field_number", "name": "MAX", "value": 100 }
  ],
  "message2": "Step %1",
  "args2": [
    { "type": "field_number", "name": "STEP", "value": 1 }
  ],
  "colour": 200
}]);

Blockly.defineBlocksWithJsonArray([
  {
    "type": "procedures_return_value",
    "message0": "return %1",
    "args0": [
      {
        "type": "input_value",
        "name": "VALUE"
      }
    ],
    "previousStatement": null, // Can attach below other blocks
    // Omit nextStatement completely so no blocks can snap underneath an unconditional return
    "colour": 290,
    "tooltip": "Returns a value from a function without a condition.",
    "helpUrl": ""
  },
  {
    "type": "procedures_return_void",
    "message0": "return",
    "previousStatement": null,
    "colour": 290,
    "tooltip": "Returns immediately out of the current function.",
    "helpUrl": ""
  }
]);


Blockly.Blocks['math_number_constrained'] = {
  init: function() {
    // 1. Initialize a vanilla FieldNumber
    this.fieldNumber = new Blockly.FieldNumber(0);
    
    this.appendDummyInput()
        .appendField(this.fieldNumber, 'NUM');
    this.setOutput(true, 'Number');
    this.setColour('%{BKY_MATH_HUE}');
  },

  // 2. EXTREMELY IMPORTANT FOR V12+: Captures and saves the limits
  saveExtraState: function() {
    return {
      'min': this.fieldNumber.getMin(),
      'max': this.fieldNumber.getMax(),
      'precision': this.fieldNumber.getPrecision()
    };
  },

  // 3. Re-applies boundaries when rendering on the workspace canvas
  loadExtraState: function(state) {
    if (state) {
      // Use standard FieldNumber constraint methods
      if (state.min !== undefined && state.min !== -Infinity) this.fieldNumber.setMin(state.min);
      if (state.max !== undefined && state.max !== Infinity) this.fieldNumber.setMax(state.max);
      if (state.precision !== undefined && state.precision !== 0) this.fieldNumber.setPrecision(state.precision);
    }
  }
};

// Map your code generator logic over to this block so it behaves like math_number
Blockly.JavaScript.forBlock['math_number_constrained'] = Blockly.JavaScript.forBlock['math_number'];



// ---------------- MQTT connect block: right-click "Forget saved MQTT passwords" ----------------
if (!Blockly.Extensions.isRegistered("mqtt_connect_menu")) {
  Blockly.Extensions.registerMixin("mqtt_connect_menu", {
    customContextMenu: function (options) {
      if (this.isInFlyout) return;
      options.push({
        text: "Forget saved MQTT passwords",
        enabled: true,
        callback: () => {
          const n = window.mqttClient?.forgetPasswords?.() ?? 0;
          window.logStatus?.(n ? `MQTT: ${n} saved password(s) forgotten` : "MQTT: no saved password");
        }
      });
    }
  });
}