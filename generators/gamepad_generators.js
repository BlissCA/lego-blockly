// Gamepad blocks -> JavaScript (methods: device/gamepadCommon.js)
const javascriptGenerator = Blockly.JavaScript;

// The gamepad, or the stand-in of a missing optional one
window.gamepadOf = name => {
  const dev = window.deviceManager.getDeviceByName(name);
  if (!dev) throw new Error(`Gamepad "${name}" is not connected`);
  return dev;
};
javascriptGenerator.addReservedWords("gamepadOf");

const pad = block => `gamepadOf(${JSON.stringify(block.getFieldValue("DEVICE") || "")})`;
const field = (block, name) => JSON.stringify(block.getFieldValue(name));
const number = (block, name, fallback) =>
  javascriptGenerator.valueToCode(block, name, javascriptGenerator.ORDER_NONE) || fallback;
const statement = (name, call) => {
  javascriptGenerator.forBlock[name] = b => `shouldStop();\nawait ${pad(b)}.${call(b)};\n`;
};

// "=== true": a missing optional gamepad gives 0
javascriptGenerator.forBlock["gamepad_button"] = block =>
  [`((await ${pad(block)}.button(${field(block, "BUTTON")}, ${field(block, "MODE")}, shouldStop)) === true)`, javascriptGenerator.ORDER_ATOMIC];

javascriptGenerator.forBlock["gamepad_stick"] = block =>
  [`(await ${pad(block)}.stick(${field(block, "STICK")}, ${field(block, "AXIS")}, ${block.getFieldValue("REVERSE") === "TRUE"}, shouldStop))`,
   javascriptGenerator.ORDER_ATOMIC];

javascriptGenerator.forBlock["gamepad_trigger"] = block =>
  [`(await ${pad(block)}.trigger(${field(block, "TRIGGER")}, shouldStop))`, javascriptGenerator.ORDER_ATOMIC];

statement("gamepad_wait_button", b => `waitButton(${field(b, "BUTTON")}, ${field(b, "MODE")}, shouldStop)`);
statement("gamepad_rumble", b => `rumble(${number(b, "STRONG", "0")}, ${number(b, "WEAK", "0")}, ${number(b, "MS", "0")}, shouldStop)`);
statement("gamepad_rumble_stop", () => "rumble(0, 0, 0, shouldStop)");
statement("gamepad_deadzone", b => `setDeadZone(${number(b, "PERCENT", "8")})`);
statement("gamepad_response", b => `setResponse(${field(b, "RESPONSE")})`);

// ---------------- PS5 DualSense only (device/DeviceDualSense.js) ----------------
// shouldStop again after the inputs are read: a STOP meanwhile must not leave an effect on a trigger
javascriptGenerator.forBlock["dualsense_touching"] = block =>
  [`((await ${pad(block)}.touching(${Number(block.getFieldValue("FINGER"))}, shouldStop)) === true)`, javascriptGenerator.ORDER_ATOMIC];

javascriptGenerator.forBlock["dualsense_touch_position"] = block =>
  [`(await ${pad(block)}.touchPosition(${Number(block.getFieldValue("FINGER"))}, ${field(block, "AXIS")}, shouldStop))`, javascriptGenerator.ORDER_ATOMIC];

javascriptGenerator.forBlock["dualsense_battery"] = block =>
  [`(await ${pad(block)}.batteryLevel(shouldStop))`, javascriptGenerator.ORDER_ATOMIC];

statement("dualsense_lightbar", b => {
  const rgb = parseInt((b.getFieldValue("COLOR") || "#000000").slice(1), 16) || 0;
  return `lightbar(${rgb >> 16}, ${(rgb >> 8) & 255}, ${rgb & 255}, shouldStop)`;
});
statement("dualsense_lightbar_rgb", b => `lightbar(${number(b, "R", "0")}, ${number(b, "G", "0")}, ${number(b, "B", "0")}, shouldStop)`);
statement("dualsense_player_leds", b => `playerLeds(${number(b, "COUNT", "0")}, shouldStop)`);
statement("dualsense_mute_led", b => `muteLed(${Number(b.getFieldValue("MODE"))}, shouldStop)`);

const effect = (name, kind, values) => statement(name, b =>
  `triggerEffect(${field(b, "TRIGGER")}, "${kind}", { ${values.map(([key, input, fallback]) => `${key}: ${number(b, input, fallback)}`).join(", ")} }, shouldStop)`);
effect("dualsense_trigger_resistance", "resistance", [["start", "START", "0"], ["strength", "STRENGTH", "0"]]);
effect("dualsense_trigger_weapon", "weapon", [["start", "START", "30"], ["end", "END", "60"], ["strength", "STRENGTH", "0"]]);
effect("dualsense_trigger_vibration", "vibration", [["start", "START", "0"], ["strength", "STRENGTH", "0"], ["frequency", "HZ", "20"]]);
effect("dualsense_trigger_off", "off", []);

// Motion
const motion = (name, method) => {
  javascriptGenerator.forBlock[name] = b =>
    [`(await ${pad(b)}.${method}(${b.getField("AXIS") ? field(b, "AXIS") + ", " : ""}shouldStop))`, javascriptGenerator.ORDER_ATOMIC];
};
motion("dualsense_tilt", "tilt");
motion("dualsense_heading", "heading");
motion("dualsense_turning_speed", "turningSpeed");
motion("dualsense_acceleration", "acceleration");
javascriptGenerator.forBlock["dualsense_shaken"] = b =>
  [`((await ${pad(b)}.shaken(shouldStop)) === true)`, javascriptGenerator.ORDER_ATOMIC];
statement("dualsense_tilt_zero", () => "tiltZero(shouldStop)");
statement("dualsense_heading_reset", () => "resetHeading(shouldStop)");
