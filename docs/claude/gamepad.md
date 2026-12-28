# Gamepads

Plan, owner's decisions, phase 0 results: `GAMEPAD_PLAN.md`. Phase 1 (2026-12-27): both drivers, common blocks, rumble.
Headless-tested (54 checks in the real app with simulated pads), not yet on a real gamepad.

- `device/gamepadCommon.js` `GamepadBase`: everything the blocks call (`button`, `stick`, `trigger`, `waitButton`,
  `rumble`, `setDeadZone`, `setResponse`, `stopGamepad`). A driver calls `_setInputs(buttons, axes, triggers)` and implements
  `_setRumble(strong, weak, ms)` and `_isStale()`. `DeviceGamepad.js` `GenericGamepad` (names `Gamepad1`, connect key
  `GAMEPAD`), `DeviceDualSense.js` `DualSense` (`DualSense1`, key `DUALSENSE`), byte layouts in `dualSenseProtocol.js`.
- Reporters are async: after 15 ms without a pause they give the page 4 ms (`pageBreath`), else a loop with no wait block
  starves the HID events (the driver then saw "silence" and reported a loss). They take the program's `shouldStop` and
  check it after the pause: motor blocks check it BEFORE evaluating their inputs, so a STOP during the pause would let
  one more motor command through.
- Never leave the last stick value: `_neutral()` when silent, hidden or lost. After it, a button already down is not a press.
- DualSense: Chrome fires no event when the pad is switched off. 0.5 s of silence = neutral, 2 s = `_lost`. Connect reads
  the calibration (= full mode) and waits for a full report, else "is it switched on?". Player LEDs show the number of
  the name. `info.id` = checksum of the Bluetooth address (project file), gives a known pad its name back.
  The pad stops a rumble by itself after 5-6 s (owner): repeated every 2 s.
- Generic: Chrome does not remove a switched-off Bluetooth DualSense either, its last values stay. `gamepad.timestamp` = time
  of its last report (raw input pads; XInput: time of the last poll). `_learn`: 5 s of data with nothing moving (trembling
  sticks allowed) and no pause = `_streams`: then silence = neutral (0.7 s), lost (2 s). A pause of 0.7 s that ends by itself
  = `_canBeQuiet`: silence proves nothing, a Status line warns. The first rule wanted EXACTLY equal values: the owner's
  pad never qualified, switched off it stayed connected and the motors ran on (2026-12-27). Connect waits for a NEW press (a pad frozen by the full mode
  may show a button down for ever). Window hidden: Chrome gives no data, everything reads 0.
- Full mode freezes the Gamepad API for that pad until it is switched off and on (any output report switches it too):
  the DualSense driver refuses to connect while a `GenericGamepad` uses a PS5 pad.
- Blocks in `blocks/gamepad_blocks.js` / `generators/gamepad_generators.js`: `gamepadOf(name)` = device, stand-in, or a clear error.
- Device loss (all families, owner's decision 2026-12-27): `handleDeviceLost` calls `window.stopProgramAndDevices()` (main.js,
  the STOP button's routine) unless the device is optional; also when only tasks run. Before, only `stopRequested` was
  set: the motors of the other devices kept running.
