// Gamepad blocks: common to every gamepad driver (GenericGamepad, DualSense). Plan: GAMEPAD_PLAN.md.

const GAMEPAD_COLOUR = 210;

function getGamepadDropdown() {
  const list = (window.deviceManager?.listedDevices?.() || [])
    .filter(d => d.constructor.name === "GenericGamepad" || d.constructor.name === "DualSense");
  return window.deviceOptions(this, list, "No gamepad");
}
getGamepadDropdown.isDeviceDropdown = true;   // keeps the name of a gamepad that is not connected

// By position: the Xbox X is not the PlayStation cross, and Nintendo swaps A / B and X / Y
const GAMEPAD_BUTTONS = [
  ["↑ D-pad up", "up"],
  ["↓ D-pad down", "down"],
  ["← D-pad left", "left"],
  ["→ D-pad right", "right"],
  ["△ / Y (top)", "triangle"],
  ["○ / B (right)", "circle"],
  ["✕ / A (bottom)", "cross"],
  ["□ / X (left)", "square"],
  ["L1 / LB", "l1"],
  ["R1 / RB", "r1"],
  ["L2 / LT", "l2"],
  ["R2 / RT", "r2"],
  ["L3 (left stick click)", "l3"],
  ["R3 (right stick click)", "r3"],
  ["Create / View", "create"],
  ["Options / Menu", "options"],
  ["PS / Xbox", "ps"],
  ["Touchpad click (PS)", "touchpad"],
  ["Mute (DualSense)", "mute"]
];

const gamepadDevice = { "type": "field_dropdown", "name": "DEVICE", "options": getGamepadDropdown };
const gamepadButton = () => ({ "type": "field_dropdown", "name": "BUTTON", "options": GAMEPAD_BUTTONS });

Blockly.defineBlocksWithJsonArray([
  {
    "type": "gamepad_button",
    "message0": "%1 button %2 %3",
    "args0": [
      gamepadDevice,
      gamepadButton(),
      { "type": "field_dropdown", "name": "MODE", "options": [
        ["is held", "HELD"], ["was pressed", "PRESSED"], ["was released", "RELEASED"]
      ] }
    ],
    "output": "Boolean",
    "colour": GAMEPAD_COLOUR,
    "tooltip": "is held: true as long as the button is down.\n" +
               "was pressed / was released: true once each time (use it in a loop with IF); forgotten after 1 second.\n" +
               "The 4 right-hand buttons are named by symbol / Xbox letter (position)."
  },
  {
    "type": "gamepad_stick",
    "message0": "%1 stick %2 %3 reverse %4",
    "args0": [
      gamepadDevice,
      { "type": "field_dropdown", "name": "STICK", "options": [["left", "l"], ["right", "r"]] },
      { "type": "field_dropdown", "name": "AXIS", "options": [["Y (up / down)", "y"], ["X (left / right)", "x"]] },
      { "type": "field_checkbox", "name": "REVERSE", "checked": false }
    ],
    "output": "Number",
    "colour": GAMEPAD_COLOUR,
    "tooltip": "-100 to 100, 0 at rest. Up and right are positive (reverse: down and left).\n" +
               "It can go straight into a motor speed."
  },
  {
    "type": "gamepad_trigger",
    "message0": "%1 trigger %2",
    "args0": [
      gamepadDevice,
      { "type": "field_dropdown", "name": "TRIGGER", "options": [["L2 / LT", "l2"], ["R2 / RT", "r2"]] }
    ],
    "output": "Number",
    "colour": GAMEPAD_COLOUR,
    "tooltip": "How far the trigger is pressed: 0 to 100."
  },
  {
    "type": "gamepad_wait_button",
    "message0": "%1 wait until button %2 %3",
    "args0": [
      gamepadDevice,
      gamepadButton(),
      { "type": "field_dropdown", "name": "MODE", "options": [["is pressed", "PRESSED"], ["is released", "RELEASED"]] }
    ],
    "previousStatement": null,
    "nextStatement": null,
    "colour": GAMEPAD_COLOUR,
    "tooltip": "Waits for a new press (or release) of the button.\n" +
               "With an optional gamepad that is not connected, it does not wait."
  },
  {
    "type": "gamepad_rumble",
    "message0": "%1 rumble strong %2 %% weak %3 %% for %4 ms",
    "args0": [
      gamepadDevice,
      { "type": "input_value", "name": "STRONG", "check": "Number" },
      { "type": "input_value", "name": "WEAK", "check": "Number" },
      { "type": "input_value", "name": "MS", "check": "Number" }
    ],
    "inputsInline": true,
    "previousStatement": null,
    "nextStatement": null,
    "colour": GAMEPAD_COLOUR,
    "tooltip": "Starts the rumble; the program goes on at once. Strong: low, heavy vibration. Weak: light and fast. 0 to 100 %.\n" +
               "Some gamepads have no rumble in Chrome. A PS5 gamepad must be connected as \"PS5 DualSense\"."
  },
  {
    "type": "gamepad_rumble_stop",
    "message0": "%1 stop rumble",
    "args0": [gamepadDevice],
    "previousStatement": null,
    "nextStatement": null,
    "colour": GAMEPAD_COLOUR,
    "tooltip": "Stops the rumble."
  },
  {
    "type": "gamepad_deadzone",
    "message0": "%1 stick dead zone %2 %%",
    "args0": [gamepadDevice, { "type": "input_value", "name": "PERCENT", "check": "Number" }],
    "inputsInline": true,
    "previousStatement": null,
    "nextStatement": null,
    "colour": GAMEPAD_COLOUR,
    "tooltip": "How far a stick must move before it leaves 0 (0 to 50 %). 8 % at each Run.\n" +
               "Raise it if a motor moves with the stick released."
  },
  {
    "type": "gamepad_response",
    "message0": "%1 stick response %2",
    "args0": [
      gamepadDevice,
      { "type": "field_dropdown", "name": "RESPONSE", "options": [["linear", "LINEAR"], ["soft", "SOFT"]] }
    ],
    "previousStatement": null,
    "nextStatement": null,
    "colour": GAMEPAD_COLOUR,
    "tooltip": "soft: finer control at low speed (half way gives about 25), still 100 at the end. Linear at each Run."
  }
]);
