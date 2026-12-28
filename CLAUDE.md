# LEGO Blockly — notes for Claude

Browser app (Chrome) that programs LEGO hardware from Blockly blocks. No build step: plain ES modules, Blockly loaded as a global.
Hardware is reached through Web Bluetooth / Web Serial / WebUSB / WebSocket. Claude cannot reach any hardware: the owner tests in the browser and pastes console output.

## Layout
- `index.html`: connect dropdown (`<option value="SPIKE">…`), run / stop buttons.
- `main.js`: imports every driver and block file, the connect `switch` (`case "SPIKE": … connectLegoSpike3()`), run-program wrapper, STOP logic. Devices panel (rows, Connect / Disconnect, grey known devices): `docs/claude/reconnection.md`. Save / Load pickers open in the folder of the last project file, kept between sessions in IndexedDB (`lego-blockly-files`, `rememberProjectFolder`).
- `device/deviceManager.js`: `DeviceManager` (names like `Prefix1`, `getDeviceByName`, `connectXxx()` per driver, wake lock).
- `device/DeviceXxx.js`: one driver class per hardware family.
- `blocks/lego_blocks.js`, `generators/lego_generators.js`, `toolbox/toolbox.js`: block definitions, JavaScript generators, toolbox.
- `service-worker.js` (asset list + network-first; same-origin GETs fetched with `cache: "no-cache"`: a plain fetch took an old main.js from the HTTP cache with a new index.html, "Unknown device type: NXTUSB"); owner OK after a publish), `version.js` (bump `LEGO_BLOCKLY_VERSION` to force a cache refresh).
- `SketchArduino/<Name>/<Name>.ino`: Arduino sketches for the ESP32 bridges / boards.
- Docs: `README.md`, `LEGO_BLOCKLY_CONNECTIONS.md` (neither mentions SPIKE or ESP32io yet).

## Checking work without hardware
- Sketches compile with the IDE's own CLI (owner: Arduino IDE 2.3.10, esp32 core 3.3.12, NimBLE-Arduino 2.5.1):
  `"/c/Program Files/Arduino IDE/resources/app/lib/backend/resources/arduino-cli.exe" compile --config-file /c/Users/Lenovo/.arduinoIDE/arduino-cli.yaml --fqbn esp32:esp32:esp32 --build-path <scratchpad> SketchArduino/<Name>` (`esp32:esp32:esp32s3` for the S3).
- Types used in function signatures of a `.ino` must live in a header next to it: the Arduino IDE writes the function prototypes above any type defined in the `.ino`.
- Blocks can be tested headless: `npm install blockly@12.4.1` in the scratchpad, stub the globals (`registerFieldColour`, `javascript = { javascriptGenerator }`, `window.addEventListener("load")`), run `lego_blocks.js` / `lego_generators.js` with `vm.runInThisContext`, build each toolbox entry with `Blockly.serialization.blocks.append` and run its generated code against a fake device.

## Adding or extending a driver (checklist)
1. `device/DeviceXxx.js`: `export class Xxx { constructor(name, manager) … async connect() … async disconnect() }`. Use the manager hooks the other drivers use: `manager._allocateName(prefix)`, `updateDeviceEntry`, `appendLog`, `_removeDevice`, and `handleDeviceLost` on unexpected disconnect.
2. `deviceManager.js`: import the class, add `async connectXxx()` (copy `connectLegoLPF2`: try/catch, `_addDevice`, `_freeName` on failure).
3. `main.js`: `import "./device/DeviceXxx.js"`, a `case` in the connect switch. `index.html`: an `<option>`.
4. STOP: `main.js` has an if/else chain over device methods (`portsOff`, `stopMotor`, `stopAllMotors`…). A new driver must be reachable from it (SPIKE and LPF2 use `stopAllMotors`). The STOP button sets `window.stopRequested` BEFORE stopping the devices: otherwise a loop still sends a motor command while the stop awaits its reply, and the motor restarts. The same routine (`stopProgramAndDevices`) runs when a device that is not optional is lost.
5. `service-worker.js`: add the file to `ASSETS`.
6. Blocks (below), then docs.

## Blocks, generators, toolbox conventions
- One dropdown helper per family at top level of `lego_blocks.js`, filtering `window.deviceManager.devices` by `d.constructor.name` (see `getLPF2Dropdown`, `getSpike3Dropdown`). Each helper returns `deviceOptions(this, list, 'No …')` (empty list: a `['No …','NONE']` placeholder) and is marked `getXxxDropdown.isDeviceDropdown = true`: the dropdown then keeps a device name that is not connected (a project loaded before connecting its devices), through a `FieldDropdown.prototype.doClassValidation_` hook that rebuilds the cached options with the wanted value. A new helper needs both.
- Block JSON arrays live inside the `window.addEventListener("load", …)` handler; first argument of every block is the `DEVICE` dropdown (`"options": getXxxDropdown`). Prefix block types per family (`lpf2_*`, `spike_*`).
- Port / mode / axis choices are small constant blocks (`lpf2_ports`, `spike_stopmode`…) used as toolbox shadows so users can replace them with variables. Every value input gets a default shadow in `toolbox.js` (math_number, text, or a constant block). Toolbox categories are nested: family → Input / Output / Message / Misc. A category holds either blocks or sub-categories, never both (owner, 2026-12-28: the open flyout pushed the program aside, and it took two clicks to open it again).
- Generators (`javascriptGenerator.forBlock["type"]`): statements wrap in `{ shouldStop(); const dev = deviceManager.getDeviceByName("…"); if (!dev) throw new Error("Device lost"); await dev.method(...); }`. Reporters return `[ "(await deviceManager.getDeviceByName(\"…\").getX(port))", ORDER ]`. Always provide fallbacks for empty inputs.
- Optional devices: `deviceManager.setOptional(name)`; a missing optional device returns a stand-in (every call gives 0). A reporter that reads a flag must compare `=== true`, and a generator that throws on a failed result must add `&& !dev.isAbsent`. Details: `docs/claude/optional-devices.md`.
- When a block's field becomes an input, `upgradeOldBlocks(json)` in main.js must rewrite old projects (on Load and in the "Copy all / stack" paster); example: `legoa2_out` (`docs/claude/interface-a.md`).
- Generated code runs in an async wrapper in `main.js` with `deviceManager`, `getDeviceByName`, `shouldStop`. STOP sets `window.stopRequested`: any long wait inside a driver must poll it and return. Waits use `window.programSleep(ms)`. Each Run has a number and an older Run stays silent. Details: `docs/claude/run-stop-tasks.md`.
- Tasks keep running after the main flow ends, until they end or STOP. Each `NamedTask.start` gets its own `__task` (its own `shouldStop` / `programSleep`). Details: same file.

## File format
- Line endings change with the owner's checkouts (all LF on 2026-11-26, CRLF again on 2026-11-28 for main.js, index.html, styles.css, deviceManager.js, the LPF2 driver, lego_blocks.js; the hmi/ files and CLAUDE.md are CRLF too). Count the CRLF and LF bytes with node or `py` before patching (Git Bash `sed` / `cat -A` hide the CR; `sed -i` strips it) and keep each file's style. Python 3.14 is installed: use `py`, because `python` / `python3` open the Microsoft Store alias stub.
- Git stores LF; on a machine without `core.autocrlf`, `git diff` looks like every line changed (use `--ignore-cr-at-eol`).

## Blockly 12.4.1 gotchas (loaded from unpkg in index.html)
- The core build has NO `text_multiline` block and no `Blockly.FieldMultilineInput`. Using `text_multiline` in the toolbox crashes every flyout. Multi-line text comes from the plugin `@blockly/field-multilineinput@6.0.2` (script tag in index.html) through the custom `spike_code` block (`getMultilineFieldClass()` in lego_blocks.js, with a safe single-line fallback).
- `Blockly.registry.getClass()` logs a console warning for anything not registered: check `hasItem()` first.
- Never put a block type in the toolbox before checking it is defined: one unknown type empties the whole toolbox.
- `Blockly.inject` sets `media: "https://unpkg.com/blockly@12.4.1/media/"` (zoom buttons, trash can, sounds): the default, blockly-demo.appspot.com, answers 404 since Nov 2026. Update its version together with the blockly script tag.
- Copy / paste: `@blockly/plugin-cross-tab-copy-paste@8.0.8` (script tag in index.html, `init` right after `Blockly.inject` in main.js, guarded so the app works without it) replaces Ctrl+C / X / V with versions that keep the copy in localStorage (`blocklyStash`, shared by tabs of the same origin) and adds Copy (block menu) / Paste (workspace menu). It copies a block and its inner blocks, not the blocks below. 13.x needs Blockly 13. No multi-select plugin exists for Blockly 12. Owner OK across tabs ("works very well").
- "Copy all" (workspace menu: every top block stack, workspace comment and variable) and "Copy stack" (block menu: the block + the blocks below) in main.js store `{ paster: "lego-multi", blocks, comments, variables }` in the plugin's localStorage key; the paster registered with `Blockly.clipboard.registry` pastes them, so the plugin's Paste / Ctrl+V need no change (menu: at the click point; Ctrl+V: original positions in an empty workspace, else like any Ctrl+V below; one undo group). Blocks saved with `doFullSerialization` so variables resolve by name in another tab; a pasted procedure with an existing name is renamed by Blockly (`doit2`). Headless-tested, not yet tested by the owner.
- Ctrl+V (owner, 2026-12-26): main.js re-registers the plugin's PASTE shortcut (same keys / precondition, `legoAtPointer`) so it pastes at the mouse pointer when it is over the program area (`legoPastePoint`, pointer tracked by a `pointermove` listener; not over the toolbox / flyout / zoom / trash), else at the top-left of the visible area. The plugin pasted next to the original and the focus scrolled back there. A plugin update may change `getCopyData()`: re-check this.
- Delete far from the top-left (owner, 2026-12-26): Blockly 12 gave the focus to the first top block (`WorkspaceSvg.getRestoredFocusableNode` with no previous node) and `onNodeFocus` scrolled it into view: the view jumped to the top-left. main.js sets `workspace.getRestoredFocusableNode = () => null` (the workspace keeps the focus). Any block focus scrolls it into view (`scrollBoundsIntoView`).
- Workspace comments (free-floating notes): `Blockly.ContextMenuItems.registerCommentOptions()` after inject (not on by default since Blockly 11); saved in the JSON (`workspaceComments`).

## Topic notes (read the one for the task)
- LPF2 hubs (connect, sync ports, Mario / Luigi / Peach, acc / dec ramps, firmware): `docs/claude/lpf2.md`
- SPIKE hub (framing, programs, the motor helper): `docs/claude/spike.md`
- ESP32io board (pins, H-bridges, closed-loop motors, steppers, sketch): `docs/claude/esp32io.md`
- RCX tower, STOP and IR messages: `docs/claude/rcx.md`
- Interface A gateways (board ID, keep-alive standby, TC Logo legacy mode in the sketches): `docs/claude/interface-a.md`
- Devices panel, grey known devices, reconnect without picker (BLE, serial, USB, HID): `docs/claude/reconnection.md`
- Optional devices, Circuit Cubes bridge V3: `docs/claude/optional-devices.md`
- Messaging category (Between apps, MQTT): `docs/claude/messaging-mqtt.md`
- Run / STOP / Run again, tasks: `docs/claude/run-stop-tasks.md`
- HMI (operator screen; plan and decisions: `HMI_PLAN.md`): `docs/claude/hmi.md`
- Gamepads (drivers, stale data, full mode, device loss = STOP; plan: `GAMEPAD_PLAN.md`): `docs/claude/gamepad.md`
