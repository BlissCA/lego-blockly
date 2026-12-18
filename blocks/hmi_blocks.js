// HMI blocks: the program side of the HMI screen (tags in hmiTags.js, screen in hmi/hmi.html).
// Every block names a TAG (not a widget): a deleted widget never breaks the program.
// The tag dropdown lists the project's tags, then "New tag..." / "Rename tag..."; it keeps a name that is
// not defined (yet), shown with a warning icon and a right-click "Create tag" item.

const HMI_COLOUR = 260;
const HMI_NONE = "__HMI_NONE__";
const HMI_NEW = "__HMI_NEW__";
const HMI_RENAME = "__HMI_RENAME__";

function hmiTagOptions(field, names) {
  const opts = names.map(n => [n, n]);
  const has = v => opts.some(o => o[1].toLowerCase() === String(v).toLowerCase());
  for (const v of [field?._wantedDevice, field?.getValue?.()]) {
    if (typeof v === "string" && v && ![HMI_NONE, HMI_NEW, HMI_RENAME].includes(v) && !has(v)) opts.push([v, v]);
  }
  if (!opts.length) opts.push(["(no HMI tag)", HMI_NONE]);
  opts.push(["New tag...", HMI_NEW]);
  if (field?.getValue?.() && field.getValue() !== HMI_NONE) opts.push(["Rename tag...", HMI_RENAME]);
  return opts;
}

// Tags the program may write
function getHmiTagDropdown() {
  return hmiTagOptions(this, window.hmiTags?.names() || []);
}

// Tags the program may read: the system tags too
function getHmiAnyTagDropdown() {
  const sys = (window.hmiTags?.systemList() || []).map(t => t.name);
  return hmiTagOptions(this, [...(window.hmiTags?.names() || []), ...sys]);
}

// isDeviceDropdown: the hook in lego_blocks.js keeps a value that is not in the list (a project loaded or
// pasted before its tags exist)
for (const f of [getHmiTagDropdown, getHmiAnyTagDropdown]) {
  f.isDeviceDropdown = true;
  f.isHmiTagDropdown = true;
}

function hmiTagTypeFor(block) {
  return block.type === "hmi_button" ? "boolean" : "number";
}

// Asks for a name and creates the tag; calls done(name) when created
function hmiCreateTagDialog(block, suggested, done) {
  Blockly.dialog.prompt("New HMI tag name (letters, digits, _ and .):", suggested || "", name => {
    name = String(name ?? "").trim();
    if (!name) return;
    const err = window.hmiHost ? window.hmiHost.createTag({ name, type: hmiTagTypeFor(block) })
                               : window.hmiTags?.define({ name, type: hmiTagTypeFor(block) });
    if (err) { Blockly.dialog.alert(err); return; }
    done?.(window.hmiTags.find(name)?.name || name);
  });
}

if (!Blockly.Extensions.isRegistered("hmi_tag_field")) {
  Blockly.Extensions.register("hmi_tag_field", function () {
    const block = this;
    const field = this.getField("TAG");

    field?.setValidator(function (value) {
      if (value === HMI_NEW) {
        hmiCreateTagDialog(block, "", name => field.setValue(name));
        return null;
      }
      if (value === HMI_RENAME) {
        const old = field.getValue();
        if (!old || old === HMI_NONE) return null;
        if (window.hmiTags?.isSystem(old)) { Blockly.dialog.alert("System tags cannot be renamed."); return null; }
        if (!window.hmiTags?.find(old)) { Blockly.dialog.alert(`HMI tag ${old} is not defined: there is nothing to rename.`); return null; }
        Blockly.dialog.prompt(`Rename HMI tag ${old} everywhere (blocks and screen) to:`, old, name => {
          name = String(name ?? "").trim();
          if (!name || name === old) return;
          const err = window.hmiHost?.renameTag(old, name);
          if (err) Blockly.dialog.alert(err);
        });
        return null;
      }
      return value;
    });

    // Warning icon when the tag is not defined
    this._hmiCheck = function () {
      if (this.isInFlyout || !this.workspace || this.isDeadOrDying?.()) return;
      const v = this.getFieldValue("TAG");
      let text = null;
      if (!v || v === HMI_NONE) text = "Choose an HMI tag (or \"New tag...\").";
      else if (!window.hmiTags?.has(v)) text = `HMI tag ${v} is not defined. Right-click: "Create tag ${v}".`;
      if (text !== this._hmiWarning) {
        this._hmiWarning = text;
        this.setWarningText(text);
      }
    };
    this.setOnChange(function (e) {
      if (e && e.isUiEvent) return;
      this._hmiCheck();
    });

    this.customContextMenu = function (options) {
      if (this.isInFlyout) return;
      const v = this.getFieldValue("TAG");
      if (v && v !== HMI_NONE && !window.hmiTags?.has(v)) {
        options.unshift({
          text: `Create tag ${v}`,
          enabled: true,
          callback: () => {
            const err = window.hmiHost ? window.hmiHost.createTag({ name: v, type: hmiTagTypeFor(this) })
                                       : window.hmiTags?.define({ name: v, type: hmiTagTypeFor(this) });
            if (err) Blockly.dialog.alert(err);
            window.hmiHost?.refreshBlockWarnings();
          }
        });
      }
    };
  });
}

Blockly.defineBlocksWithJsonArray([
  {
    "type": "hmi_set",
    "message0": "set HMI tag %1 to %2",
    "args0": [
      { "type": "field_dropdown", "name": "TAG", "options": getHmiTagDropdown },
      { "type": "input_value", "name": "VALUE" }
    ],
    "inputsInline": true,
    "previousStatement": null,
    "nextStatement": null,
    "colour": HMI_COLOUR,
    "extensions": ["hmi_tag_field"],
    "tooltip": "Writes the tag: the HMI screen shows the new value. A number tag takes a number (or a text that is a number), " +
               "a true / false tag takes true / false (or 0 / 1), a text tag takes anything. " +
               "The program's own writes do not make 'changed?' true (only the operator's do)."
  },
  {
    "type": "hmi_change",
    "message0": "change HMI tag %1 by %2",
    "args0": [
      { "type": "field_dropdown", "name": "TAG", "options": getHmiTagDropdown },
      { "type": "input_value", "name": "DELTA", "check": "Number" }
    ],
    "inputsInline": true,
    "previousStatement": null,
    "nextStatement": null,
    "colour": HMI_COLOUR,
    "extensions": ["hmi_tag_field"],
    "tooltip": "Adds the number to a number tag (a negative number subtracts)."
  },
  {
    "type": "hmi_get",
    "message0": "HMI tag %1",
    "args0": [
      { "type": "field_dropdown", "name": "TAG", "options": getHmiAnyTagDropdown }
    ],
    "output": null,
    "colour": HMI_COLOUR,
    "extensions": ["hmi_tag_field"],
    "tooltip": "The tag's current value (set by the operator on the screen or by the program). " +
               "System.running: true while the program or one of its tasks runs; System.state: stopped / running / stopped by an error."
  },
  {
    "type": "hmi_changed",
    "message0": "HMI tag %1 changed?",
    "args0": [
      { "type": "field_dropdown", "name": "TAG", "options": getHmiTagDropdown }
    ],
    "output": "Boolean",
    "colour": HMI_COLOUR,
    "extensions": ["hmi_tag_field"],
    "tooltip": "True once after the operator changed the tag on the screen (then false until the next change). " +
               "The program's own writes do not count. Run clears it."
  },
  {
    "type": "hmi_wait",
    "message0": "wait for HMI tag %1 change, timeout %2 ms",
    "args0": [
      { "type": "field_dropdown", "name": "TAG", "options": getHmiTagDropdown },
      { "type": "input_value", "name": "MS", "check": "Number" }
    ],
    "inputsInline": true,
    "output": null,
    "colour": HMI_COLOUR,
    "extensions": ["hmi_tag_field"],
    "tooltip": "Waits until the operator changes the tag (returns at once if it already changed since the last read), " +
               "and gives its new value. Timeout in milliseconds, 0 = wait forever; gives \"\" when the time is up. STOP ends it."
  },
  {
    "type": "hmi_button",
    "message0": "HMI button %1 %2",
    "args0": [
      { "type": "field_dropdown", "name": "TAG", "options": getHmiTagDropdown },
      { "type": "field_dropdown", "name": "MODE", "options": [["was pressed", "PRESSED"], ["was released", "RELEASED"], ["is held", "HELD"]] }
    ],
    "output": "Boolean",
    "colour": HMI_COLOUR,
    "extensions": ["hmi_tag_field"],
    "tooltip": "Push (momentary) button: 'was pressed' / 'was released' = true once per press / per release (even a " +
               "press shorter than one pass of the loop counts), then false until the next one; 'is held' = true while " +
               "the operator holds it. On / Off (maintained) button: 'was pressed' / 'was released' = true once each time " +
               "the operator switches it on / off; 'is held' = true while it is on. Only the operator's actions count " +
               "(not the program's writes); read each one in one place of the program (the first read clears it). Run clears them."
  }
]);

window.getHmiTagDropdown = getHmiTagDropdown;
window.HMI_TAG_PLACEHOLDERS = [HMI_NONE, HMI_NEW, HMI_RENAME];
