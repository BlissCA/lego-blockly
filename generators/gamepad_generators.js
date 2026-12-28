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
statement("gamepad_rumble", b => `rumble(${number(b, "STRONG", "0")}, ${number(b, "WEAK", "0")}, ${number(b, "MS", "0")})`);
statement("gamepad_rumble_stop", () => "rumble(0, 0, 0)");
statement("gamepad_deadzone", b => `setDeadZone(${number(b, "PERCENT", "8")})`);
statement("gamepad_response", b => `setResponse(${field(b, "RESPONSE")})`);
