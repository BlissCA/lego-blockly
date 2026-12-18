# LEGO Blockly HMI: phase 1 plan

Status: approved 2026-12-17; phase 1 implemented the same day (headless-tested, not yet tested by
the owner). Implementation notes: CLAUDE.md, section "HMI". Differences from the text below: the
widgets are grouped in 3 files (`hmi/widgets/inputs.js`, `outputs.js`, `shapes.js`, one
`registerWidget()` each, so a new widget can still be its own file); the view bar's dock control is a
checkbox "HMI beside the program".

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

1. Click **HMI** in the "Program | HMI" bar above the work area. An empty screen (sized to the
   available area) opens in Design mode, with the widget list on the left and the property panel on the right.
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
- Shortcut to switch Program / HMI: **F9** (owner OK; free on Windows 11, to check on Linux /
  macOS, where it could be changed).
- **Full**: the HMI covers the **whole app window**: the top bar, the Blockly area with its
  toolbox, and the Devices / Status panel. Blockly stays loaded underneath (hidden, not
  destroyed); coming back calls `Blockly.svgResize` so the switch is instant. What stays
  reachable is a thin **HMI bar** (section 3.4).
- **Docked**: the HMI is a pane between the Blockly area and the Devices / Status panel, with a
  splitter (width saved in localStorage) and a collapse button like the right panel's
  (collapsed = a thin strip with ◀; the iframe then gets no updates). Program and HMI are
  visible together.

### 3.4 HMI bar (Full mode)
Covering the whole window hides the app's Run / STOP buttons and the Status messages, so a
thin bar (28 px) stays at the top of the HMI in Full mode:

`[◀ Program]  [Design | Run]  [▶ Run] [■ STOP]  ● program running   last Status line…`

- STOP is always one click away (safety), whatever is on the screen.
- The last Status line is shown (errors in red, e.g. "device lost"); clicking it opens the
  Devices / Status panel as an overlay on the right, closed by a click outside or Escape.
- In Docked mode the app's own bar and panel are visible, so the HMI pane only has its
  Design | Run switch.

### 3.5 Design mode vs Run mode
- **Design**: widget list (left), property panel (right), designer toolbar.
- **Run**: the widget list, property panel and designer toolbar go away; only the screen is
  shown (plus the HMI bar in Full mode). The view (section 9.1) uses the whole area.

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
- Defaults: every tag is retained (slider, numeric input, On / Off button, and the outputs:
  display, indicator, fill), except the Push (momentary) button's tag: never retained (always
  false at load; its Retain box is disabled). Tags are like variables: the program is
  responsible for initialising and writing its outputs; a display shows the last value written
  until the program writes a new one. Without Retain, the tag starts at its initial value
  after Load.

### 4.9 System tags (read-only)
So the operator can tell "live" values from old ones, the store provides read-only tags under
the reserved prefix `System.` (refused for user tags; listed greyed in the Tags tab, usable in
widgets and blocks):
- `System.running` (boolean): the main program or one of its tasks runs;
- `System.state` (text): "stopped", "running", "stopped by an error".

A ready-made use: an Indicator bound to `System.running` (green "running" / grey "stopped").
Screen option (More…): **"Dim outputs when no program runs"** (default off): display, indicator
and fill widgets are drawn at 50 % opacity while `System.running` is false.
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

- Toolbar: Design / Run switch, screen size (section 9.1), background, view (Fit / Fit width /
  100 % with scroll bars), zoom (−, 100 %, +), grid on / off, undo, redo, Tags tab.
- Widget list on the left (drag onto the screen, or click = add at the centre).
- Property panel on the right (basic fields, then "More…").
- Single selection; 8 resize handles; drag to move; grid snap 10 px (Alt held = no snap);
  arrows nudge 1 px, Shift+arrows 10 px; Delete key; Ctrl+D duplicate (new name, new auto tag
  for widgets that had an auto tag, the same tag otherwise); Ctrl+Z / Ctrl+Y (snapshots of the
  page, 50 steps). Keys act only when the HMI has the focus, never in Blockly.
- Background image: on upload "Screen takes the image size" or "Image fits the screen"
  (stretch / contain / cover). Images are scaled down to 4096 px at most and converted to WebP
  (JPEG if not supported); over 1 MB after conversion: a warning.
- Design while a program runs: allowed; widgets keep showing live values and ignore input.

### 9.1 Screen size and scaling rules

Two separate things:
- the **screen size** (W x H, in design pixels): the coordinate space of the screen, saved in
  the project; every object's x, y, width, height and font size are in design pixels;
- the **view**: how that screen is shown in the area available right now (window size, Full or
  Docked, Run or Design). The view only computes a display scale; it never changes the
  project.

**Initial screen size.** When an HMI is created (first Design of a project without HMI), the
screen size is the area the screen gets in **Full + Run** mode at that moment (the window
minus the HMI bar), rounded down to 10 px; e.g. a maximised window on a 1920 x 1080 display at
100 % Windows scaling gives about 1910 x 950. Shown in the toolbar, editable at any time.
(Sizes are CSS pixels: with Windows scaling at 150 % the same display gives about 1270 x 630.)

**Views** (chosen separately for Full and Docked, saved in the project; defaults: Full = Fit,
Docked = Fit width):
| View | Display scale | Space left over |
|---|---|---|
| Fit | `min(areaW / W, areaH / H)`: the whole screen visible, proportions kept | centred, background colour around |
| Fit width | `areaW / W` | vertical scroll bar if the screen is taller |
| 100 % | 1 | scroll bars to pan when the area is smaller |

Plus a zoom in Design mode (−, 100 %, +, Ctrl+wheel) on top of the view. Stretching with
distortion (different X and Y scales) is not offered as a view: circles would become ellipses
and text would be squashed.

**At run time (any change of the available area):** maximising or resizing the window,
switching Full / Docked, moving the splitter, collapsing the right panel: only the display
scale is recomputed (one CSS `transform: scale()` on the screen element; text, borders and
images follow). Objects never move relative to each other, nothing is saved, no event reaches
the program.

**Changing the screen size (Design mode only).** Toolbar "Screen size…": presets (800 x 480,
1024 x 600, 1280 x 800, 1920 x 1080), custom W x H, and **"Use the available area"** (the
current Full + Run area, as for the initial size). Then one of:

1. **Keep objects as they are** (default when only one side changes): positions and sizes
   unchanged.
   - Bigger screen: more empty room at the right / bottom.
   - Smaller screen: objects that end up partly or wholly outside are kept, not deleted. In
     Design the area outside the screen is drawn hatched and those objects stay visible and
     selectable there; in Run they are cut off. A warning lists them: "3 objects are outside
     the new screen" [Move them inside] [Keep]. "Move inside" shifts each one in (and shrinks
     it only if it is larger than the screen).
2. **Scale proportionally** (recommended when both sides change): one factor
   `s = min(newW / W, newH / H)` for everything: x, y, width, height, font sizes, border
   widths, corner radius; the content keeps its proportions and sits at the top left, the
   leftover strip (right or bottom) stays empty.
3. **Scale to fill**: `sx = newW / W` for x and width, `sy = newH / H` for y and height (the
   layout uses the whole new screen), while what must not be distorted uses `min(sx, sy)`:
   font sizes, border widths, corner radius, and round shapes (a round Indicator keeps its
   centre and gets a diameter `min(w, h)`). An Image keeps its own fit rule (contain / cover /
   stretch) inside its new box.

Common rules for 2 and 3: values rounded to whole pixels, font size at least 6 px, borders at
least 1 px when they were at least 1 px, widths / heights at least 8 px; grid snap is not
re-applied (it would move objects); the background image is re-fitted with its own fit rule;
the whole change is one undo step. Scaling down then up again is not exactly the original
(rounding): undo is the way back.

Background image and screen size: "Screen takes the image size" sets W x H to the image size
(scaled down to at most 4096 px on its longer side), then the same 3 choices apply to the
objects already placed; "Image fits the screen" keeps W x H.

## 10. Save format (in the project JSON, next to `legoDevices`)

```json
"legoHmi": {
  "version": 1,
  "screen": { "w": 1910, "h": 950, "views": { "full": "fit", "docked": "fitWidth" }, "grid": 10, "dimWhenStopped": false },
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
3. Background image both ways; views Fit / Fit width / 100 % with a small window; maximise /
   restore the window in Run (only the scale changes); screen size changes with the 3 choices
   (bigger and smaller, objects outside the screen, undo).
3b. Full mode: the HMI bar's STOP, Run, status line (an error shows in red, click opens the
   panel); `System.running` indicator.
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

## 14. Decisions (owner, 2026-12-17)

1. Shortcut **F9** for Program / HMI.
2. "changed?" / "wait for change" react to **operator** changes only.
3. Docked pane between Blockly and the Devices / Status panel, collapsible like it.
4. Output tags retained by default too; `System.running` / `System.state` show whether the
   values are live.
5. Initial screen size = the available Full + Run area; grid 10 px; scaling rules in 9.1.
6. Full mode covers the whole window, with the HMI bar (Program, Design | Run, Run, STOP,
   status line).

Still open: the HMI bar contents (section 3.4) and the "Dim outputs" option (section 4.9) are
proposals.
