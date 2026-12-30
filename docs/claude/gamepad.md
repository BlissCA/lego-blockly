# Gamepads

Plan, owner's decisions, phase 0 results: `GAMEPAD_PLAN.md`. Phase 1 (2026-12-27): both drivers, common blocks, rumble.
Headless-tested in the real app with simulated pads; owner OK on a real DualSense with the "PS5 DualSense" entry (stick to motor,
STOP, loss, reconnect, rumble, button modes). Xbox and other pads: not tested on hardware.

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
  = `_canBeQuiet`: silence proves nothing, a Status line warns. The owner's DualSense (Bluetooth, simple mode) IS such a pad
  (2026-12-27): switched off, it stays connected and the motors run on. Not solvable with the Gamepad API: a warning at
  connect points to the "PS5 DualSense" entry, where the loss is detected (owner OK).
  Measured with the test page (owner, same day): pauses up to 2.5 s at rest and up to 4.3 s with a stick held at the end
  (-1.00). So a "stick held but no data" stop was rejected: short enough to be useful, it would stop a motor while driving. (2026-12-28: this pad's right stick X is faulty, it jumps to -100 untouched, so the 4.3 s may be the fault and not a held stick;
  the 2.5 s at rest still make silence useless as a sign of loss.) Connect waits for a NEW press (a pad frozen by the full mode
  may show a button down for ever). Window hidden: Chrome gives no data, everything reads 0.
- Phase 2 (2026-12-27; headless-tested, owner OK on a real pad): `dualsense_*` blocks, dropdown `getDualSenseDropdown`.
  Percent in the blocks -> 10 travel zones and 8 strengths (`zone`, `force` in the driver). Touch position is like a stick
  (-100 ... 100, up positive, 0 without a finger). `_setOutputs` remembers lights / trigger effects in `_outputs`: sends only
  changes, everything again after a failed report or when the pad restarts within 2 s (not after a loss: new driver object).
  Trigger effects are released by STOP, device loss, a new Run, connect and Disconnect, NOT at the normal end of a program
  (tasks may still run; like the motors). Lights stay until changed or Disconnect.
- Phase 3, motion (headless-tested, owner OK on a real pad): `device/gamepadMotion.js`
  `GamepadMotion`, fed at each full report with the pad's own clock (`time`, 1/3 microsecond), pure and testable.
  Axes as in SDL: x right, y up, z to the player, gyro counter-clockwise; the blocks use forward / right positive (sign change).
  Tilt = "up" vector: gyro + gravity (0.5 s), zero = a rotation, so a steep comfortable position works both ways.
  Heading = turn around the true vertical, unlimited. Gyro error measured when the pad lies still for 1 s. Silence: tilt 0,
  heading kept. Run resets the tilt zero and the heading.
  Limit: with the pad leaning back a lot, rolling it around its own long axis shows less left / right tilt (gravity hardly
  changes).
- Battery: step 0-10 from the pad, shown as step x 10 + 5 like Linux and SDL (checked 2026-12-28). DS4Windows takes step 8 as full:
  not used, the owner's pad shows 95 % (step 9) after a complete charge on a wall charger (65 % after a night on another supply).
- Output blocks call `_turn(shouldStop)` first: pause for the page (a loop with only a light block froze the page), and a STOP
  that came while an input was being read ends the program before the effect is sent.
- Full mode freezes the Gamepad API for that pad until it is switched off and on (any output report switches it too):
  the DualSense driver refuses to connect while a `GenericGamepad` uses a PS5 pad.
- Blocks in `blocks/gamepad_blocks.js` / `generators/gamepad_generators.js`: `gamepadOf(name)` = device, stand-in, or a clear error.
- Device loss (all families, owner's decision 2026-12-27): `handleDeviceLost` calls `window.stopProgramAndDevices()` (main.js,
  the STOP button's routine) unless the device is optional; also when only tasks run. Before, only `stopRequested` was
  set: the motors of the other devices kept running.
