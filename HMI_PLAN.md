# LEGO Blockly HMI: phase 1 plan

Status: proposal for the owner's approval (2026-12-17). No code yet.

## 1. Goal and scope

An operator screen, designed by the user, that runs next to the Blockly program:
the program and the screen share **tags** (named values). The screen never slows the
program or the drivers, and the main page is never throttled while the HMI is used.

Phase 1 delivers:
- the tag store, the tag editor (create, rename everywhere, "Used by", delete with warning);
- the HMI blocks (set / get / change by / changed? / wait for change / button was pressed or is held);
- the HMI view inside the main page: Program | HMI switch and a docked pane;
- the designer: Design / Run, screen size, background image, views (fit / fit width / 100 %),
  move, resize, grid, duplicate, delete, undo / redo, property panel;
- 10 widgets (section 6);
- saving in the project JSON, with the pages structure of later phases already in the format.

Not in phase 1 (later phases): pop-out window (phase 2, after a throttling test), copy / paste
between projects, multi-select, align tools, interlocked (Choice) and multi-state buttons,
multi-state images, gauge, joystick, image position, pages, popups, template popups with `{m}`
placeholders, "set object property" block, remote HMI over MQTT.

The existing Interactive Control blocks stay unchanged. The old, commented-out HMI code
(`blocks/hmi_blocks.js`, `generators/hmi_generators.js`, `window.hmi` in main.js, the commented
"HMI" toolbox category) is not loaded by any project and is replaced.

## 2. What the user sees (walkthrough)

1. Click **HMI** in the "Program | HMI" bar above the work area. An empty screen (1280 x 800)
   opens in Design mode, with the widget list on the left and the property panel on the right.
2. Drag a **Slider** onto the screen. It is named `Slider1` and its tag `Slider1` is created
   automatically (0..100, step 1, retained).
3. Click **Program**, add `set motor speed to (HMI tag [Slider1])` in a loop. The tag dropdown
   already lists `Slider1`.
4. Click **Run**, switch to HMI, switch the HMI to **Run** mode, move the slider: the motor
   follows. The program can also write `Slider1`: the slider moves.
5. STOP, edit the program, Run again: the slider keeps its value. Save: the screen, the tags
   and their current values are in the project file.

A user who needs more opens the **Tags** tab: renames `Slider1` to `Train.speed`, sees where
it is used, adds a description.

## 3. Layout and view switching

### 3.1 The Program | HMI bar
- A bar above the work area: `[Program] [HMI]` and a view button `[Full | Docked]`.
- Shortcut to switch Program / HMI: **F9** (to confirm: Ctrl+H is Chrome's history, F2 is
  often "rename").
- **Full**: the HMI covers the Blockly area; the Devices / Status panel stays at the right.
  Blockly stays loaded underneath (hidden, not destroyed); coming back calls
  `Blockly.svgResize` so the switch is instant.
- **Docked**: the HMI is a pane between the Blockly area and the right panel, with a splitter
  (width saved in localStorage). Program and HMI are visible together.

### 3.2 Why inside the page
The program runs in the main page. When the HMI is visible, the main page is visible, so Chrome
never slows its timers. This matters: the `yield` block and the Loop block use
`setTimeout(…, 0)`, which Chrome slows to about once a second in a hidden or fully covered window.

### 3.3 The HMI page is an iframe
`hmi/hmi.html` runs in an `<iframe>` inside the main page (same origin):
- its CSS cannot clash with Blockly's, and Blockly's cannot clash with it;
- the same page will later run in a pop-out window (phase 2) with no change, because it only
  talks to the main page through messages (section 8).

A same-origin iframe inside a visible page is never throttled. When the HMI is hidden
(Program view in Full mode) the iframe gets no updates; on show, the main page sends a full
snapshot.

## 4. Tags

### 4.1 Where they live
The tag store is a module of the main app: **`hmiTags.js`**, `window.hmiTags`. It belongs to
the project (saved, loaded, cleared by New), like the greyed-out devices. The HMI page holds a
copy for display and sends operator changes back. Consequences:
- a block reads or writes a tag at once (a `Map` lookup), no message, no await;
- reloading or hiding the HMI loses nothing;
- the program works with the HMI never opened.

### 4.2 A tag
```
{ name: "Train.speed", type: "number" | "boolean" | "text",
  value: 35, initial: 0, retain: true, description: "" }
```
Runtime state, not saved: `changed` (operator changed it since the last read),
`pressed` (rising-edge latch for "was pressed"), `held` (momentary button currently held).

### 4.3 Names
- Letters, digits, `_` and `.`; starts with a letter; at most 40 characters; no spaces.
- Unique **without regard to case** (as in Logix): `Speed` and `speed` cannot both exist; the
  name is shown as typed.
- Dots group tags in the editor (`Train ▸ speed`, `Train ▸ dir`) and prepare template popups.

### 4.4 Types and conversion (what a write stores)
| Tag type | Written value | Stored |
|---|---|---|
| number | number | as is |
| number | text that is a number ("12.5") | 12.5 |
| number | anything else | unchanged, warning logged once per Run |
| boolean | true / false | as is |
| boolean | number | `!= 0` |
| boolean | text | "", "0", "false", "off" (any case) = false, else true |
| text | anything | `String(value)` (lists: items joined by ",") |

A read always returns the tag's type. An undefined tag reads as 0 (and logs once per Run
"HMI tag X is not defined"); a write to an undefined tag is ignored with the same log.
A dangling tag never stops a program.

### 4.5 Auto tags
Dropping an input or output widget creates a tag with the widget's name (`Slider1`), of the
widget's type, retain per section 4.7. While that tag is used only by its widget, renaming the
widget renames the tag. The binding field of every widget offers the existing tags and
"New tag…". Static widgets (Label, Rectangle, Image) have no tag.

### 4.6 Who sets "changed"
`changed` and `pressed` are set by the **operator** (the HMI), not by the program's own writes:
"tag changed?" means "the operator touched it". A program writing a tag does not see its own write
as a change. The HMI always displays the latest value, whoever wrote it.

### 4.7 Retain and Run / STOP
- Tags keep their values across STOP / Run (never reset by Run).
- Run clears `changed` and `pressed` (events from before Run are dropped, as for the device
  "was pressed" memories), through main.js's existing `programStarting` point.
- Saved file: every tag's `value`. On Load, a tag with **Retain** gets its saved value, a tag
  without Retain gets its `initial` value.
- Defaults: slider, numeric input, On / Off button: retained. Push (momentary) button: never
  retained (its value is always false at load; the Retain box is disabled for its tag).
  Output tags (display, indicator, fill): retained too (a display shows its last value after
  load; untick Retain to start from the initial value).
- Values moving does **not** mark the project as modified; design and tag-list changes do.
  Save writes the current values.

### 4.8 Momentary safety
A held Push button is released when: the pointer is released or cancelled, the pointer capture
is lost, the HMI is hidden, the HMI switches to Design, the iframe is reloaded or closed, or the
main window loses focus. (A button must never stay "held" because a mouse-up was missed.)

## 5. Tag editor and references

### 5.1 Tags tab (in the designer)
Table: Name | Type | Value | Initial | Retain | Used by | Description, grouped by the dotted
prefix, a filter box and a filter "Unused" / "Undefined". Buttons: New, Rename, Delete.
Value can be edited there (a quick way to set a parameter).

### 5.2 Used by
Always computed, never stored:
- **blocks**: the main workspace's blocks with an HMI tag field holding that name (disabled
  blocks included, flyout excluded);
- **objects**: the widgets bound to it.

Clicking the count opens the list. A block entry switches to Program, centres the workspace
on the block and selects it. An object entry selects the widget in the designer.

### 5.3 Rename
From the Tags tab or from a block's dropdown ("Rename tag…"). The new name is checked
(section 4.3), then changed in the store, in every widget binding and in every block field
(one Blockly event group, so a single Ctrl+Z on the Blockly side; the HMI side has its own undo
entry).

### 5.4 Delete
"`Train.speed` is used by 3 blocks and 2 objects": [Show references] [Delete anyway] [Cancel].
With no references: deleted at once. After "Delete anyway":
- blocks keep the name, with a warning icon "HMI tag Train.speed is not defined" and a
  right-click item "Create tag Train.speed";
- widgets keep their binding and get a red dashed outline in Design mode.

The same marks appear for blocks pasted from another project or an old file.

### 5.5 Block dropdown
`getHmiTagDropdown`: the tags sorted by name, then "New tag…" and "Rename tag…" (they use the
app's existing prompt dialog). Marked `isDeviceDropdown = true` to reuse the existing hook:
a name that is not (yet) defined is kept, not replaced.

## 6. Widgets (phase 1)

Every widget has: **Name** (unique, case-insensitive, auto `Slider1`, `Slider2`…; a duplicate
is refused with a red field), x, y, width, height, and a few basic properties; the rest is
folded under "More…". Defaults make every widget work as soon as it is dropped.

| Widget | Tag | Basic properties | More… |
|---|---|---|---|
| **Button** | boolean | Label, Mode: Push (momentary) / On-Off (maintained) | Label when on, colours off / on, font size, Action: tag (default) / Run program / Stop program |
| **Slider** | number | Min 0, Max 100, Step 1 | Orientation (h / v), show value, decimals, colours |
| **Numeric input** | number | Min, Max, Decimals 0 | Step for ↑ / ↓ keys, units, font size |
| **Numeric display** | number | Decimals 0, Units | Font size, alignment, colours, prefix |
| **Text display** | text | — | Font size, alignment, colours |
| **Indicator** (LED) | boolean or number | Shape (round / square), Off grey / On green | States table: value → colour + text (multi-state colour) |
| **Fill bar** | number | Min 0, Max 100, Direction (left→right, bottom→top…) | Colours, show value, decimals |
| **Label** | — | Text | Font size, alignment, colours |
| **Rectangle** | — | Fill colour, border | Corner radius, border width |
| **Image** | — | Picture (upload) | Fit (contain / cover / stretch) |

Behaviour details:
- **Slider** while dragged: the operator has the hand, program writes are not shown until
  release; values sent throttled (about 20 per second) plus the final value on release.
- **Numeric input**: click to edit, Enter commits, Escape cancels, a value out of Min..Max is
  refused (field flashes red, value unchanged). Incoming values do not overwrite a field being
  edited.
- **Button Push**: true while held, `pressed` latch set on each press (section 7).
  **On-Off**: each click toggles the tag. Action Run / Stop calls the same code as the main
  Run / STOP buttons (handy on a touch screen; Stop never needs a confirmation).
- **Indicator** with a number tag: the states table maps values to colour + text; an unlisted
  value shows the "other" state (grey, value as text).

Widget code: one module per type in `hmi/widgets/`, registered in a registry:
```js
registerWidget({
  type: "slider", label: "Slider", tagType: "number",
  props:    { min: { type: "number", def: 0, basic: true }, …, orientation: { type: "enum", values: ["h","v"], def: "h" } },
  bindings: ["value"],          // later: joystick ["x","y"], indicator ["value","color"]
  size:     { w: 240, h: 40 },
  render(el, props), update(el, values, props), input(el, props, send)
});
```
The property panel is generated from `props`, so a new widget is one file.

## 7. Blocks (toolbox category "HMI", after Messaging, no sub-category in phase 1)

| Block | Kind | Generated call | Notes |
|---|---|---|---|
| `hmi_set` "set HMI tag [▾] to (…)" | statement | `hmiTags.set(name, v)` | shadow math_number 0 |
| `hmi_change` "change HMI tag [▾] by (…)" | statement | `hmiTags.change(name, d)` | number tags; shadow 1 |
| `hmi_get` "HMI tag [▾]" | reporter | `hmiTags.get(name)` | |
| `hmi_changed` "HMI tag [▾] changed?" | Boolean | `hmiTags.takeChanged(name)` | true once per operator change |
| `hmi_wait` "wait for HMI tag [▾] change, timeout (ms)" | reporter | `await hmiTags.waitChange(name, ms, shouldStop)` | shadow 0 = forever; returns the new value, or "" on timeout; returns at once if already changed; STOP ends it |
| `hmi_button` "HMI button [▾] [was pressed ▾ / is held]" | Boolean | `hmiTags.takePressed(name)` / `hmiTags.isHeld(name)` | was pressed: true once per press, a press shorter than one loop pass still counts; one shared latch per button (tooltip: handle a button in one place) |

- All synchronous except the wait, so a loop of HMI blocks needs the Loop block or `yield`
  (as for any loop today).
- A `set` of the same value does nothing (no message to the HMI).
- Works in tasks; the wait ends on STOP and at the end of the block for "stop task" (same
  limitation as the topic / MQTT waits, documented in CLAUDE.md).
- Every block gets its toolbox shadow; headless test: every HMI toolbox block generates and runs
  against the store.

## 8. Main page ↔ HMI page messages

`postMessage`, same origin checked, `{ app: "lego-blockly-hmi", v: 1, type, … }`.

Main → HMI:
- `init { doc, values, mode }`: the whole HMI document and all values (on load / show);
- `values { name: value, … }`: changed tags, **batched once per animation frame** in the main
  page (a loop writing a tag 10 000 times a second sends at most 60 messages a second, each with
  the latest value only);
- `tags { list }`: the tag list changed (rename, new, delete);
- `refs { … }`: answers a "Used by" request.

HMI → main:
- `set { name, value }`, `press { name }`, `release { name }`, `releaseAll`;
- `doc { pages, screen }`: the designer committed an edit (debounced 300 ms); images travel
  once, as `asset { id, data }`;
- `tagOp { op: "new" | "rename" | "delete" | "edit", … }`: the main page applies it (it owns
  the store and the workspace) and answers with `tags`;
- `jump { block: id }`, `refsRequest { name }`, `action { run | stop }`.

The main page owns the whole HMI document (tags + pages + assets), so rename, "Used by", save
and load all happen in one place; the iframe is a view and an editor.

## 9. Designer

- Toolbar: Design / Run switch, screen size (presets 800x480, 1024x600, 1280x800,
  1920x1080, custom), background, view (Fit / Fit width / 100 % with scroll bars), zoom
  (−, 100 %, +), grid on / off, undo, redo, Tags tab.
- Widget list on the left (drag onto the screen, or click = add at the centre).
- Property panel on the right (basic fields, then "More…").
- Single selection; 8 resize handles; drag to move; grid snap 10 px (Alt held = no snap);
  arrows nudge 1 px, Shift+arrows 10 px; Delete key; Ctrl+D duplicate (new name, new auto tag
  for widgets that had an auto tag, the same tag otherwise); Ctrl+Z / Ctrl+Y (snapshots of the
  page, 50 steps). Keys act only when the HMI has the focus, never in Blockly.
- Background image: on upload "Screen takes the image size" or "Image fits the screen"
  (stretch / contain / cover). Images are scaled down to 4096 px at most and converted to WebP
  (JPEG if not supported); over 1 MB after conversion: a warning.
- Scaling: the screen is one element of the design size with `transform: scale()`; text,
  borders and images scale with it.
- Design while a program runs: allowed; widgets keep showing live values and ignore input.

## 10. Save format (in the project JSON, next to `legoDevices`)

```json
"legoHmi": {
  "version": 1,
  "screen": { "w": 1280, "h": 800, "view": "fit", "grid": 10 },
  "tags": [ { "name": "Train.speed", "type": "number", "value": 35, "initial": 0, "retain": true, "description": "" } ],
  "pages": [
    { "id": "Main", "kind": "page", "background": { "asset": "img1", "fit": "cover", "color": "#20242a" },
      "objects": [
        { "id": "Slider1", "type": "slider", "x": 40, "y": 60, "w": 240, "h": 40, "z": 1,
          "bind": { "value": "Train.speed" }, "props": { "min": 0, "max": 100, "step": 1 },
          "actions": {} } ] } ],
  "assets": { "img1": "data:image/webp;base64,…" }
}
```
- Written only when the HMI has at least one tag or object (projects without HMI unchanged).
- Blockly ignores the key (already the case for `legoDevices`).
- Phase 1 creates one page `Main`; `kind: "popup"` and `actions` are reserved for phase 3, so
  files will not need conversion.
- Load of a file with a higher `version`: the HMI opens read-only with a message.
- New: empty HMI.

## 11. Files

New:
- `hmiTags.js`: the store (main page).
- `hmiHost.js`: the Program | HMI bar, docked pane + splitter, iframe, messages, references,
  rename / delete in the workspace, save / load glue.
- `hmi/hmi.html`, `hmi/hmi.css`, `hmi/hmiRuntime.js` (Run mode, value updates, input),
  `hmi/hmiDesigner.js` (Design mode, property panel, tag editor, undo), `hmi/widgets/index.js`
  (registry) and one file per widget.

Changed:
- `blocks/hmi_blocks.js`, `generators/hmi_generators.js`: replaced (old content removed).
- `main.js`: imports; `projectJson()` adds `legoHmi`; Load / New; Run calls
  `hmiTags.programStarting()`; the old commented HMI state removed.
- `toolbox/toolbox.js`: the HMI category (the commented one removed).
- `index.html`: the Program | HMI bar and the pane container. `styles.css`: their styles.
- `service-worker.js`: every new file in `ASSETS`; `version.js` bumped.
- `CLAUDE.md` (HMI section), later `README.md`.

## 12. Tests

Headless (Node, as for the other features):
- store: types and conversions, case-insensitive names, rename, delete, retain on load,
  changed / pressed / held, programStarting, waitChange (value, timeout, STOP), batching of
  values (many writes = one message with the last value);
- blocks: every HMI toolbox block generates and runs against the store; dropdown keeps an
  undefined name; rename updates block fields; "Used by" counts;
- document: save → load round trip, auto tag naming, duplicate names refused, Ctrl+D naming,
  undo / redo snapshots;
- messages: a fake iframe end to end (operator set, press / release, releaseAll on hide).

Owner in the browser:
1. Program | HMI switch (button and F9), Full and Docked, splitter; Blockly intact after
   switching.
2. Drop each widget, move, resize, grid, nudge, duplicate, delete, undo / redo.
3. Background image both ways; views Fit / Fit width / 100 % with a small window.
4. Slider → motor speed in a Loop; the program writes the tag → the slider moves.
5. Push button "was pressed" in a slow loop (1 s wait): one quick click = one true; held =
   "is held" true until release; release when switching to Program or the window losing focus.
6. On-Off button and slider kept after STOP / Run, after Save / Load; untick Retain → initial
   value after Load.
7. Rename a tag used by blocks and widgets; delete it (warning, Show references, Delete anyway,
   warning icons, "Create tag").
8. Run / Stop action buttons on the HMI.
9. Performance: a loop writing a display tag as fast as possible next to a motor program; the
   motor commands keep their timing; CPU in Chrome's Task Manager.

## 13. Order of work

1. `hmiTags.js` + blocks + generators + toolbox (usable from the program with no screen;
   values editable in a minimal Tags table) — headless tests.
2. `hmiHost.js` + `hmi.html` Run mode with the 10 widgets placed from a test document.
3. Designer (place, move, resize, properties, undo, background, views).
4. Tag editor with Used by, rename, delete; save / load.
5. Owner tests, fixes, CLAUDE.md.

## 14. Points to confirm

1. Shortcut **F9** for Program / HMI?
2. "changed?" / "wait for change" react to **operator** changes only (section 4.6)?
3. Docked pane **between Blockly and the right panel** (the right panel can still be collapsed)?
4. Output tags (display, indicator, fill) **retained by default** too, or not?
5. Default screen **1280 x 800**, grid **10 px**?
