// Gamepad blocks: common to every gamepad driver (GenericGamepad, DualSense). Plan: GAMEPAD_PLAN.md.

const GAMEPAD_COLOUR = 210;

function getGamepadDropdown() {
  const list = (window.deviceManager?.listedDevices?.() || [])
    .filter(d => d.constructor.name === "GenericGamepad" || d.constructor.name === "DualSense");
  return window.deviceOptions(this, list, "No gamepad");
}
getGamepadDropdown.isDeviceDropdown = true;   // keeps the name of a gamepad that is not connected

// The blocks only a PS5 DualSense can do
function getDualSenseDropdown() {
  const list = (window.deviceManager?.listedDevices?.() || []).filter(d => d.constructor.name === "DualSense");
  return window.deviceOptions(this, list, "No DualSense");
}
getDualSenseDropdown.isDeviceDropdown = true;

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
const dualSenseDevice = { "type": "field_dropdown", "name": "DEVICE", "options": getDualSenseDropdown };
const dualSenseFinger = { "type": "field_dropdown", "name": "FINGER", "options": [["1", "1"], ["2", "2"]] };
const dualSenseTrigger = { "type": "field_dropdown", "name": "TRIGGER", "options": [["L2", "l2"], ["R2", "r2"], ["L2 and R2", "both"]] };
const numberInput = name => ({ "type": "input_value", "name": name, "check": "Number" });
const DUALSENSE_ONLY = "\nOnly for a gamepad connected as \"PS5 DualSense\".";
const TRIGGER_ENDS = "\nIt stays until you change it, press STOP or press Run again." + DUALSENSE_ONLY;
const dualSenseStatement = (type, message0, args, tooltip) => ({
  type, message0, "args0": [dualSenseDevice, ...args], "inputsInline": true,
  "previousStatement": null, "nextStatement": null, "colour": GAMEPAD_COLOUR, tooltip
});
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
  },

  // ---------------- PS5 DualSense only ----------------
  {
    "type": "dualsense_touching",
    "message0": "%1 touchpad finger %2 is touching",
    "args0": [dualSenseDevice, dualSenseFinger],
    "output": "Boolean",
    "colour": GAMEPAD_COLOUR,
    "tooltip": "True while a finger is on the touchpad. Finger 2: a second finger at the same time.\n" +
               "To press the touchpad, use the button block (Touchpad click)." + DUALSENSE_ONLY
  },
  {
    "type": "dualsense_touch_position",
    "message0": "%1 touchpad finger %2 %3",
    "args0": [
      dualSenseDevice,
      dualSenseFinger,
      { "type": "field_dropdown", "name": "AXIS", "options": [["X (left / right)", "x"], ["Y (up / down)", "y"]] }
    ],
    "output": "Number",
    "colour": GAMEPAD_COLOUR,
    "tooltip": "Position of the finger, like a stick: -100 to 100, 0 in the middle, up and right are positive.\n" +
               "0 when no finger is touching." + DUALSENSE_ONLY
  },
  {
    "type": "dualsense_battery",
    "message0": "%1 battery %%",
    "args0": [dualSenseDevice],
    "output": "Number",
    "colour": GAMEPAD_COLOUR,
    "tooltip": "Battery level, in steps of 10 (5, 15 ... 95, 100)." + DUALSENSE_ONLY
  },
  dualSenseStatement("dualsense_lightbar", "%1 light bar %2",
    [{ "type": "field_colour", "name": "COLOR", "colour": "#0000ff" }],
    "Colour of the light around the touchpad. Black: off. It stays until you change it." + DUALSENSE_ONLY),
  dualSenseStatement("dualsense_lightbar_rgb", "%1 light bar red %2 green %3 blue %4",
    [numberInput("R"), numberInput("G"), numberInput("B")],
    "Colour of the light around the touchpad, 0 to 255 each. It stays until you change it." + DUALSENSE_ONLY),
  dualSenseStatement("dualsense_player_leds", "%1 player LEDs %2",
    [numberInput("COUNT")],
    "How many of the 5 white LEDs under the touchpad are lit: 0 to 5.\n" +
    "After connecting they show the number of the gamepad (DualSense1: one LED)." + DUALSENSE_ONLY),
  dualSenseStatement("dualsense_mute_led", "%1 Mute LED %2",
    [{ "type": "field_dropdown", "name": "MODE", "options": [["on", "1"], ["blink", "2"], ["off", "0"]] }],
    "The orange light of the Mute button." + DUALSENSE_ONLY),
  dualSenseStatement("dualsense_trigger_resistance", "%1 trigger %2 resistance from %3 %% strength %4 %%",
    [dualSenseTrigger, numberInput("START"), numberInput("STRENGTH")],
    "The trigger is hard to press, from this point of its travel to the end. Strength 0: off." + TRIGGER_ENDS),
  dualSenseStatement("dualsense_trigger_weapon", "%1 trigger %2 click from %3 %% to %4 %% strength %5 %%",
    [dualSenseTrigger, numberInput("START"), numberInput("END"), numberInput("STRENGTH")],
    "Like the trigger of a toy gun: resistance between the two points, then it gives way.\n" +
    "From: 20 to 70 %. To: 30 to 80 %, after From." + TRIGGER_ENDS),
  dualSenseStatement("dualsense_trigger_vibration", "%1 trigger %2 vibration from %3 %% strength %4 %% frequency %5 Hz",
    [dualSenseTrigger, numberInput("START"), numberInput("STRENGTH"), numberInput("HZ")],
    "The trigger vibrates under the finger once it is pressed beyond this point. Frequency: 1 to 255 Hz." + TRIGGER_ENDS),
  dualSenseStatement("dualsense_trigger_off", "%1 trigger %2 effect off",
    [dualSenseTrigger],
    "The trigger moves freely again." + DUALSENSE_ONLY)
]);
