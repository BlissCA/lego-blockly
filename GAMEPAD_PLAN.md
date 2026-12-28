# LEGO Blockly gamepads: plan

Status: design agreed with the owner on 2026-12-27; phase 0 (test page) tried by the owner the same day on a CFI-ZCT1W
over Bluetooth (results: section 7); phase 1 built the same day: owner OK with "PS5 DualSense";
"Gamepad (any)" cannot see that a Bluetooth PS5 pad was switched off (Chrome gives no sign, the app warns). Phase 2 built the same day: owner OK on a real pad. Phase 3 (motion) built after it: tested with a simulated pad only.
Implementation notes: `docs/claude/gamepad.md`.

## 1. Two drivers, one set of blocks

| | `Gamepad` (Gamepad API) | `DualSense` (WebHID) |
|---|---|---|
| Pads | Xbox, PS4, PS5, Switch Pro, most others | PS5 (`054C:0CE6`, Edge `0DF2`), Bluetooth or USB |
| Buttons, sticks, analog L2 / R2 | yes | yes (+ Mute) |
| Rumble | what Chrome offers (Windows: Xbox / XInput, DualShock 4; not DualSense) | yes |
| Lights, adaptive triggers, motion, touchpad, battery | no | yes |
| Page hidden | input stops (Chrome, by design) | continues (tested) |
| Connect | "press any button" | Chrome's picker, then the usual reconnect |

A PS5 pad may be used with either entry; the common blocks work with both. A PS3 pad normally needs a third-party
Windows driver: not promised. PS4 motion / lightbar could come later as a second WebHID model.

## 2. Owner's decisions (2026-12-27)

1. Two entries in the connect list: "Gamepad (any)" and "PS5 DualSense".
2. Stick up / right = +100 by default, with a "reverse" checkbox on the stick block (that block only).
3. Losing the gamepad stops the program, unless the existing optional-device block makes it optional.
4. No sound for now (over Bluetooth there is no standard audio device; USB only).
5. One Button block with a dropdown: is held / was pressed / was released.
6. No Bluetooth rename: no command for it is known. Names are `Gamepad1`, `DualSense1`...; the DualSense's Bluetooth
   address (feature report 0x09) should let the app give a known pad its old name; player LEDs can show the number.

## 3. Blocks: category "Gamepad"

- **Input:** button (held / pressed / released), stick (left / right, X / Y, reverse) -100...100, trigger L2 / R2 0...100,
  wait until button pressed.
- **Output:** rumble strong / weak for ms, stop rumble; DualSense: lightbar, player LEDs, Mute LED,
  trigger effect (off / resistance / weapon / vibration).
- **Motion / touch (DualSense):** tilt, acceleration, rotation speed, is shaken, touch X / Y, finger touching.
- **Misc:** dead zone (default 8 %), response linear / soft, battery, is connected.

Tilt is stable; heading (yaw) drifts (no compass): offer rotation speed and "reset heading" only.

The DualSense-only blocks list only the pads connected as "PS5 DualSense".

Button labels (by position: Xbox X is not the PlayStation cross, Nintendo swaps A / B and X / Y):
`↑ D-pad up`, `↓ D-pad down`, `← D-pad left`, `→ D-pad right`, `△ / Y (top)`, `○ / B (right)`, `✕ / A (bottom)`,
`□ / X (left)`, `L1 / LB`, `R1 / RB`, `L2 / LT`, `R2 / RT`, `L3 (left stick click)`, `R3 (right stick click)`,
`Create / View`, `Options / Menu`, `PS / Xbox`, `Touchpad click`, `Mute` (DualSense driver only).

## 4. Safety

- Page hidden with the generic driver: Chrome freezes the last values, so force everything to neutral and log it.
- DualSense silent for 0.5 s: neutral; silent for about 2 s: lost (`handleDeviceLost`). Chrome fired no `disconnect`
  event when the pad was switched off, so silence is the only sign.
- Device loss = the STOP button (owner's decision, all device families; done in phase 1), unless the device is optional.
- STOP: rumble and trigger effects off (new branch in the main.js chain). New Run: old press events cleared.
- The generic driver skips a DualSense that is already connected through WebHID.
- Optional pad missing: sticks read 0, buttons compare `=== true`.

## 5. Files

- `device/dualSenseProtocol.js` (done): byte layouts, checksum, calibration, trigger effects; no HID, no DOM.
- `gamepad-test.html` (done): phase 0 page, also useful for other users' pads ("Copy report").
- `device/gamepadCommon.js`: button names, dead zone, scaling, press memory, neutral state.
- `device/DeviceGamepad.js`, `device/DeviceDualSense.js`.
- `blocks/gamepad_blocks.js`, `generators/gamepad_generators.js`, and the usual checklist of CLAUDE.md.

## 6. Phases

0. Test page.
1. Both drivers, common inputs, rumble, STOP, loss, reconnect.
2. DualSense lights, trigger effects, touchpad, battery.
3. Motion: tilt, rotation, shake.
4. Optional: PS4 extras, live gamepad view, HMI tags, USB sound, waveform haptics.

## 7. Phase 0 results (owner, 2026-12-27, Chrome 158, Windows, Bluetooth)

- All outputs work: rumble strong / weak, lightbar, player LEDs, Mute LED,
  resistance / weapon / vibration effects, L2 alone. A 10 s rumble stopped by itself after 5-6 s: long ones must be repeated.
- Input: about 660-690 reports/s, 0 checksum errors, longest silence 47 ms. Do no screen work per report.
- WebHID keeps running not focused and minimized (374 stick changes in 14 s hidden).
- Gamepad API: works when visible without focus; 0 changes when hidden; 0 changes in full mode, even visible
  (WebHID saw 728 at the same time). It offers no rumble for this pad. 18 buttons, "standard" mapping, all seen.
- Pad switched off: the reports stop, no `disconnect` event, the HIDDevice stays open. Switched on 25 s later: the
  reports come back on the same object. So: connect() must wait for a first report ("is it switched on?"), and a
  simple report (0x01) arriving after full mode means the pad restarted: read the calibration again, resend lights / effects.
- Close and open again in the same page: no picker. After a page reload: not tested.
- Any output report also switches the pad to full mode. Switching the pad off and on brings the Gamepad API back;
  closing the WebHID device does not.

## 8. To tell the users

Steam (Steam Input) and DS4Windows can take the gamepad, show it twice or hide it: exit them completely.
