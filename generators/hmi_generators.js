// HMI blocks -> JavaScript (hmiTags.js). All synchronous except the wait: a loop made only of HMI blocks
// needs the Loop block or "yield", like any other loop.
const javascriptGenerator = Blockly.JavaScript;

function hmiTagCode(block) {
  const v = block.getFieldValue("TAG");
  return JSON.stringify((window.HMI_TAG_PLACEHOLDERS || []).includes(v) ? "" : (v || ""));
}

javascriptGenerator.forBlock["hmi_set"] = function (block) {
  const v = javascriptGenerator.valueToCode(block, "VALUE", javascriptGenerator.ORDER_NONE) || "0";
  return `shouldStop();\nwindow.hmiTags.set(${hmiTagCode(block)}, ${v});\n`;
};

javascriptGenerator.forBlock["hmi_change"] = function (block) {
  const d = javascriptGenerator.valueToCode(block, "DELTA", javascriptGenerator.ORDER_NONE) || "1";
  return `shouldStop();\nwindow.hmiTags.change(${hmiTagCode(block)}, ${d});\n`;
};

javascriptGenerator.forBlock["hmi_get"] = function (block) {
  return [`window.hmiTags.get(${hmiTagCode(block)})`, javascriptGenerator.ORDER_FUNCTION_CALL];
};

javascriptGenerator.forBlock["hmi_changed"] = function (block) {
  return [`window.hmiTags.takeChanged(${hmiTagCode(block)})`, javascriptGenerator.ORDER_FUNCTION_CALL];
};

javascriptGenerator.forBlock["hmi_wait"] = function (block) {
  const ms = javascriptGenerator.valueToCode(block, "MS", javascriptGenerator.ORDER_NONE) || "0";
  return [`(await window.hmiTags.waitChange(${hmiTagCode(block)}, ${ms}, shouldStop))`, javascriptGenerator.ORDER_ATOMIC];
};

javascriptGenerator.forBlock["hmi_button"] = function (block) {
  const fn = { HELD: "isHeld", RELEASED: "takeReleased" }[block.getFieldValue("MODE")] || "takePressed";
  return [`window.hmiTags.${fn}(${hmiTagCode(block)})`, javascriptGenerator.ORDER_FUNCTION_CALL];
};
