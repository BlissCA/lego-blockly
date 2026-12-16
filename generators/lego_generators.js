const javascriptGenerator = Blockly.JavaScript;

javascriptGenerator.addReservedWords("shouldStop,programSleep,__task,__runShouldStop");

function sanitizeCustomName(name) {
  return name
    .trim()
    .replace(/\s+/g, "_")      // replace spaces with _
    .replace(/[^A-Za-z0-9_]/g, "") // remove invalid characters
    .replace(/^[0-9]/, "_$&"); // prevent starting with a number
}

// ---------------- INPUT BLOCKS ----------------

javascriptGenerator.forBlock["lego_inp_on"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";
  return [
    `deviceManager.getDeviceByName("${dev}").inputOn(${port})`,
    javascriptGenerator.ORDER_NONE
  ];
};

javascriptGenerator.forBlock["lego_inp_val"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";
  return [
    `deviceManager.getDeviceByName("${dev}").inputVal(${port})`,
    javascriptGenerator.ORDER_NONE
  ];
};

javascriptGenerator.forBlock["lego_inp_tempf"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";
  return [
    `deviceManager.getDeviceByName("${dev}").inputTempF(${port})`,
    javascriptGenerator.ORDER_NONE
  ];
};

javascriptGenerator.forBlock["lego_inp_tempc"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";
  return [
    `deviceManager.getDeviceByName("${dev}").inputTempC(${port})`,
    javascriptGenerator.ORDER_NONE
  ];
};

javascriptGenerator.forBlock["lego_inp_rot"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";
  return [
    `deviceManager.getDeviceByName("${dev}").getRot(${port})`,
    javascriptGenerator.ORDER_NONE
  ];
};

javascriptGenerator.forBlock["lego_inp_count"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";
  return [
    `deviceManager.getDeviceByName("${dev}").getCountOn(${port})`,
    javascriptGenerator.ORDER_NONE
  ];
};

// ---------------- Lego Interface B Output Port Letters A to H = 1 to 8 ----------------
javascriptGenerator.forBlock["Legob_outportalpha"] = function (block) {
  // Get the numerical value mapped to the selected letter
  var code = block.getFieldValue('LETTER');
  // Order.ATOMIC ensures the value is treated as a single unit in math expressions
  return [code, Blockly.JavaScript.ORDER_ATOMIC];
};


// ---------------- OUTPUT BLOCKS ----------------

javascriptGenerator.forBlock["lego_out"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";
  const method  = block.getFieldValue("CMD");

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.${method}(${port});
}
`;
};


function legoCmd(block, method) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.${method}(${port});
}
`;
}

javascriptGenerator.forBlock["lego_out_on"]    = b => legoCmd(b, "outOn");
javascriptGenerator.forBlock["lego_out_onl"]   = b => legoCmd(b, "outOnL");
javascriptGenerator.forBlock["lego_out_onr"]   = b => legoCmd(b, "outOnR");
javascriptGenerator.forBlock["lego_out_off"]   = b => legoCmd(b, "outOff");
javascriptGenerator.forBlock["lego_out_float"] = b => legoCmd(b, "outFloat");
javascriptGenerator.forBlock["lego_out_rev"]   = b => legoCmd(b, "outRev");
javascriptGenerator.forBlock["lego_out_l"]     = b => legoCmd(b, "outL");
javascriptGenerator.forBlock["lego_out_r"]     = b => legoCmd(b, "outR");

javascriptGenerator.forBlock["lego_out_offall"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.outOffAll();
}
`;
};

javascriptGenerator.forBlock["lego_out_pow"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";
  const pwr  = javascriptGenerator.valueToCode(block, "PWR",  javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.outPow(${port}, ${pwr});
}
`;
};

javascriptGenerator.forBlock["lego_out_onfor"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";
  const time = javascriptGenerator.valueToCode(block, "TIME", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.outOnFor(${port}, ${time});
}
`;
};

javascriptGenerator.forBlock["lego_out_resetrot"] = function (block) {
  const dev   = block.getFieldValue("DEVICE");
  const port  = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";
  const count = javascriptGenerator.valueToCode(block, "COUNT", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.setRot(${port}, ${count});
}
`;
};


javascriptGenerator.forBlock["lego_inp_count_reset"] = function (block) {
  const dev   = block.getFieldValue("DEVICE");
  const port  = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";
  const count = javascriptGenerator.valueToCode(block, "COUNT", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.setCountOn(${port}, ${count});
}
`;
};


// ------------------ LEGO VLL Serial GENERATORS ----------------
javascriptGenerator.forBlock["legob_vll_senddata"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port  = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";
  const vllCode = javascriptGenerator.valueToCode(block, "DATA", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.sendVLL(${port}, ${vllCode});
}
`;
};

javascriptGenerator.forBlock["legob_vll_preamblems"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const ms = javascriptGenerator.valueToCode(block, "MS", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  dev.vllPreambleMs = ${ms};
}
`;
};

javascriptGenerator.forBlock["legob_vll_unitms"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const ms = javascriptGenerator.valueToCode(block, "MS", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  dev.vllUnitMs = ${ms};
}
`;
};


// MISC Blocks
javascriptGenerator.forBlock["device_optional"] = function (block) {
  const name = String(block.getFieldValue("NAME") || "").trim();
  if (!name || name === "NONE" || name === "__OTHER__") return "";
  return `deviceManager.setOptional(${JSON.stringify(name)});\n`;
};

javascriptGenerator.forBlock["device_connected"] = function (block) {
  const name = String(block.getFieldValue("NAME") || "").trim();
  return [`deviceManager.isConnected(${JSON.stringify(name)})`, javascriptGenerator.ORDER_FUNCTION_CALL];
};

// ---------------- Topics (topicBus.js) ----------------
function topicCode(block) {
  return javascriptGenerator.valueToCode(block, "TOPIC", javascriptGenerator.ORDER_NONE) || '""';
}

javascriptGenerator.forBlock["topic_publish"] = function (block) {
  const payload = javascriptGenerator.valueToCode(block, "PAYLOAD", javascriptGenerator.ORDER_NONE) || '""';
  return `shouldStop();\nwindow.topicBus.publish(${topicCode(block)}, ${payload});\n`;
};

javascriptGenerator.forBlock["topic_has_new"] = function (block) {
  return [`window.topicBus.hasNew(${topicCode(block)})`, javascriptGenerator.ORDER_FUNCTION_CALL];
};

javascriptGenerator.forBlock["topic_read"] = function (block) {
  return [`window.topicBus.read(${topicCode(block)})`, javascriptGenerator.ORDER_FUNCTION_CALL];
};

javascriptGenerator.forBlock["topic_wait"] = function (block) {
  const ms = javascriptGenerator.valueToCode(block, "MS", javascriptGenerator.ORDER_NONE) || "0";
  return [`(await window.topicBus.waitFor(${topicCode(block)}, ${ms}))`, javascriptGenerator.ORDER_ATOMIC];
};

javascriptGenerator.forBlock["topic_clear"] = function (block) {
  return `window.topicBus.clear(${topicCode(block)});\n`;
};

javascriptGenerator.forBlock["topic_clear_all"] = function (block) {
  return `window.topicBus.clearAll();\n`;
};

javascriptGenerator.forBlock["lego_wait_until"] = function (block) {
  const cond = javascriptGenerator.valueToCode(block, "COND", javascriptGenerator.ORDER_NONE) || "false";

  return `
while (!(${cond})) {
  shouldStop();
  await new Promise(r => setTimeout(r, 10));
}
`;
};

javascriptGenerator.forBlock["lego_wait_time"] = function (block) {
  const secs = javascriptGenerator.valueToCode(block, "SECS", javascriptGenerator.ORDER_NONE) || "0";

  return `
shouldStop();
await programSleep((${secs}) * 1000);
shouldStop();
`;
};

javascriptGenerator.forBlock["lego_print_value"] = function (block) {
  const value = javascriptGenerator.valueToCode(block, "VALUE", javascriptGenerator.ORDER_NONE) || '""';

  return `
shouldStop();
logStatus(String(${value}));
`;
};

javascriptGenerator.forBlock["ons_rising"] = function(block) {
  const bool = javascriptGenerator.valueToCode(block, "BOOL", javascriptGenerator.ORDER_NONE) || "false";
  const id = block.id;
  return [`ONS("${id}", ${bool})`, javascriptGenerator.ORDER_ATOMIC];
};

javascriptGenerator.forBlock["ons_falling"] = function(block) {
  const bool = javascriptGenerator.valueToCode(block, "BOOL", javascriptGenerator.ORDER_NONE) || "false";
  const id = block.id;
  return [`ONSF("${id}", ${bool})`, javascriptGenerator.ORDER_ATOMIC];
};

javascriptGenerator.forBlock["val_changed"] = function(block) {
  const value = javascriptGenerator.valueToCode(block, "VALUE", javascriptGenerator.ORDER_NONE) || "false";
  const id = block.id;
  return [`ONCHG("${id}", ${value})`, javascriptGenerator.ORDER_ATOMIC];
};

javascriptGenerator.forBlock["lego_multi_out"] = function (block) {
  const dev = block.getFieldValue("DEVICE");
  const method  = block.getFieldValue("CMD");

  let mask = 0;

  for (let p = 1; p <= 8; p++) {
    if (block.getFieldValue("P" + p) === "TRUE") {
      mask |= (1 << (p - 1));
    }
  }

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.${method}(0x${mask.toString(16)});
}
`;
};

javascriptGenerator.forBlock["lego_multi_out_on"] = function (block) {
  const dev = block.getFieldValue("DEVICE");
  let mask = 0;

  for (let p = 1; p <= 8; p++) {
    if (block.getFieldValue("P" + p) === "TRUE") {
      mask |= (1 << (p - 1));
    }
  }

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.multiOutOn(0x${mask.toString(16)});
}
`;
};

javascriptGenerator.forBlock["lego_multi_out_off"] = function (block) {
  const dev = block.getFieldValue("DEVICE");
  let mask = 0;

  for (let p = 1; p <= 8; p++) {
    if (block.getFieldValue("P" + p) === "TRUE") {
      mask |= (1 << (p - 1));
    }
  }

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.multiOutOff(0x${mask.toString(16)});
}
`;
};

javascriptGenerator.forBlock["lego_multi_out_float"] = function (block) {
  const dev = block.getFieldValue("DEVICE");
  let mask = 0;

  for (let p = 1; p <= 8; p++) {
    if (block.getFieldValue("P" + p) === "TRUE") {
      mask |= (1 << (p - 1));
    }
  }

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.multiOutFloat(0x${mask.toString(16)});
}
`;
};

javascriptGenerator.forBlock["lego_multi_out_Rev"] = function (block) {
  const dev = block.getFieldValue("DEVICE");
  let mask = 0;

  for (let p = 1; p <= 8; p++) {
    if (block.getFieldValue("P" + p) === "TRUE") {
      mask |= (1 << (p - 1));
    }
  }

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.multiOutRev(0x${mask.toString(16)});
}
`;
};

javascriptGenerator.forBlock["lego_multi_out_L"] = function (block) {
  const dev = block.getFieldValue("DEVICE");
  let mask = 0;

  for (let p = 1; p <= 8; p++) {
    if (block.getFieldValue("P" + p) === "TRUE") {
      mask |= (1 << (p - 1));
    }
  }

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.multiOutL(0x${mask.toString(16)});
}
`;
};

javascriptGenerator.forBlock["lego_multi_out_R"] = function (block) {
  const dev = block.getFieldValue("DEVICE");
  let mask = 0;

  for (let p = 1; p <= 8; p++) {
    if (block.getFieldValue("P" + p) === "TRUE") {
      mask |= (1 << (p - 1));
    }
  }

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.multiOutR(0x${mask.toString(16)});
}
`;
};

javascriptGenerator.forBlock["lego_multi_pow"] = function (block) {
  const dev = block.getFieldValue("DEVICE");
  const pwr = javascriptGenerator.valueToCode(block, "PWR", javascriptGenerator.ORDER_NONE) || "0";

  let mask = 0;
  for (let p = 1; p <= 8; p++) {
    if (block.getFieldValue("P" + p) === "TRUE") {
      mask |= (1 << (p - 1));
    }
  }

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.multiOutPower(${pwr}, 0x${mask.toString(16)});
}
`;
};

// ---------------- TIMER GENERATORS ----------------

javascriptGenerator.forBlock['after_time_do'] = function(block) {
  const time = javascriptGenerator.valueToCode(block, 'TIME', javascriptGenerator.ORDER_ATOMIC) || '0';
  const branch = javascriptGenerator.statementToCode(block, 'DO');

  return `
{
  shouldStop();
  TimerScheduler.schedule(${time}, async () => {
    shouldStop();
    ${branch}
  });
}
`;
};

javascriptGenerator.forBlock['after_named_time_do'] = function(block) {
  const name = sanitizeCustomName(block.getFieldValue('TIMER_NAME'));
  const time = javascriptGenerator.valueToCode(block, 'TIME', javascriptGenerator.ORDER_ATOMIC) || '0';
  const branch = javascriptGenerator.statementToCode(block, 'DO');

  return `
{
  shouldStop();
  NamedEventTimer.start("${name}", ${time}, async () => {
    shouldStop();
    ${branch}
  });
}
`;
};

javascriptGenerator.forBlock['cancel_named_timer'] = function(block) {
  const name = sanitizeCustomName(block.getFieldValue('TIMER_NAME'));
  return `
{
  shouldStop();
  NamedEventTimer.cancel("${name}");
}
`;
};

javascriptGenerator.forBlock['named_timer_done'] = function(block) {
  const name = sanitizeCustomName(block.getFieldValue('TIMER_NAME'));
  return [`NamedEventTimer.isDone("${name}")`, javascriptGenerator.ORDER_ATOMIC];
};

javascriptGenerator.forBlock['named_timer_running'] = function(block) {
  const name = sanitizeCustomName(block.getFieldValue('TIMER_NAME'));
  return [`NamedEventTimer.isRunning("${name}")`, javascriptGenerator.ORDER_ATOMIC];
};

javascriptGenerator.forBlock['named_timer_elapsed'] = function(block) {
  const name = sanitizeCustomName(block.getFieldValue('TIMER_NAME'));
  return [`NamedEventTimer.elapsed("${name}")`, javascriptGenerator.ORDER_ATOMIC];
};

javascriptGenerator.forBlock['named_timer_remaining'] = function(block) {
  const name = sanitizeCustomName(block.getFieldValue('TIMER_NAME'));
  return [`NamedEventTimer.remaining("${name}")`, javascriptGenerator.ORDER_ATOMIC];
};

// ---------------- RCX DEVICE GENERATORS ----------------

// ---------------- Lego RCX Output Port Letters A, B, C = 1, 2, 4 ----------------
javascriptGenerator.forBlock["Rcx_MotPort"] = function (block) {
  // Get the numerical value mapped to the selected letter
  var code = block.getFieldValue('LETTER');
  // Order.ATOMIC ensures the value is treated as a single unit in math expressions
  return [code, Blockly.JavaScript.ORDER_ATOMIC];
};

// ---------------- VLL named codes (MicroScout / Code Pilot dropdown blocks) ----------------
// (VLL named codes begin)
javascriptGenerator.forBlock["Rcx_VllMicroScout"] = function (block) {
  // The dropdown value is the 7-bit VLL code
  const code = block.getFieldValue('CODE');
  return [code, Blockly.JavaScript.ORDER_ATOMIC];
};

javascriptGenerator.forBlock["Rcx_VllCodePilot"] = function (block) {
  const code = block.getFieldValue('CODE');
  return [code, Blockly.JavaScript.ORDER_ATOMIC];
};
// (VLL named codes end)

// ---------------- USB Tower blocks (mode / range / reset / power) ----------------
// (USB tower blocks begin)
javascriptGenerator.forBlock["rcx_tower_setmode"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const mode = block.getFieldValue("MODE");

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  if (!(await dev.setTowerMode("${mode}")) && !dev.isAbsent) throw new Error("USB tower: " + (dev.lastTowerError || "could not set the mode"));
}
`;
};

javascriptGenerator.forBlock["rcx_tower_setrange"] = function (block) {
  const dev   = block.getFieldValue("DEVICE");
  const range = block.getFieldValue("RANGE");

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  if (!(await dev.setTowerRange("${range}")) && !dev.isAbsent) throw new Error("USB tower: " + (dev.lastTowerError || "could not set the range"));
}
`;
};

javascriptGenerator.forBlock["rcx_tower_reset"] = function (block) {
  const dev = block.getFieldValue("DEVICE");

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  if (!(await dev.resetTower()) && !dev.isAbsent) throw new Error("USB tower: " + (dev.lastTowerError || "reset failed"));
}
`;
};

javascriptGenerator.forBlock["rcx_tower_getmode"] = function (block) {
  const dev = block.getFieldValue("DEVICE");

  return [
    `((await deviceManager.getDeviceByName("${dev}")?.getTowerMode()) || "")`,
    javascriptGenerator.ORDER_NONE
  ];
};

javascriptGenerator.forBlock["rcx_tower_getrange"] = function (block) {
  const dev = block.getFieldValue("DEVICE");

  return [
    `((await deviceManager.getDeviceByName("${dev}")?.getTowerRange()) || "")`,
    javascriptGenerator.ORDER_NONE
  ];
};

javascriptGenerator.forBlock["rcx_tower_power"] = function (block) {
  const dev = block.getFieldValue("DEVICE");

  return [
    `((await deviceManager.getDeviceByName("${dev}")?.getTowerPower()) || "")`,
    javascriptGenerator.ORDER_NONE
  ];
};
// (USB tower blocks end)

javascriptGenerator.forBlock["Rcx_InpPort"] = function (block) {
  // Get the numerical value mapped to the selected letter
  var code = block.getFieldValue('INPPORT');
  // Order.ATOMIC ensures the value is treated as a single unit in math expressions
  return [code, Blockly.JavaScript.ORDER_ATOMIC];
};

javascriptGenerator.forBlock["rcx_mot_on"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const ports = javascriptGenerator.valueToCode(block, "PORTS", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.mot(${ports}).on();
}
`;
};

javascriptGenerator.forBlock["rcx_mot_off"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const ports = javascriptGenerator.valueToCode(block, "PORTS", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.mot(${ports}).off();
}
`;
};

javascriptGenerator.forBlock["rcx_mot_float"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const ports = javascriptGenerator.valueToCode(block, "PORTS", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.mot(${ports}).float();
}
`;
};

javascriptGenerator.forBlock["rcx_mot_flip"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const ports = javascriptGenerator.valueToCode(block, "PORTS", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.mot(${ports}).flip();
}
`;
};

javascriptGenerator.forBlock["rcx_mot_f"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const ports = javascriptGenerator.valueToCode(block, "PORTS", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.mot(${ports}).f();
}
`;
};

javascriptGenerator.forBlock["rcx_mot_r"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const ports = javascriptGenerator.valueToCode(block, "PORTS", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.mot(${ports}).r();
}
`;
};

javascriptGenerator.forBlock["rcx_mot_pow"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const ports = javascriptGenerator.valueToCode(block, "PORTS", javascriptGenerator.ORDER_NONE) || "0";
  const pwr  = javascriptGenerator.valueToCode(block, "PWR",  javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.mot(${ports}).pow(${pwr});
}
`;
};

javascriptGenerator.forBlock["rcx_snd"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const sound = javascriptGenerator.valueToCode(block, "SOUND", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.snd(${sound});
}
`;
};

javascriptGenerator.forBlock["rcx_msg"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const msg = javascriptGenerator.valueToCode(block, "MSG", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.msg(${msg});
}
`;
};

// RCX messages (0xF7): reporters; an optional device that is absent gives 0 / false
javascriptGenerator.forBlock["rcx_msg_send_wait"] = function (block) {
  const dev = block.getFieldValue("DEVICE");
  const msg = javascriptGenerator.valueToCode(block, "MSG", javascriptGenerator.ORDER_NONE) || "0";
  const timeout = javascriptGenerator.valueToCode(block, "TIMEOUT", javascriptGenerator.ORDER_NONE) || "2000";
  return [
    `(await deviceManager.getDeviceByName("${dev}").sendMessageWait(${msg}, ${timeout}))`,
    javascriptGenerator.ORDER_ATOMIC
  ];
};

javascriptGenerator.forBlock["rcx_msg_wait"] = function (block) {
  const dev = block.getFieldValue("DEVICE");
  const timeout = javascriptGenerator.valueToCode(block, "TIMEOUT", javascriptGenerator.ORDER_NONE) || "0";
  return [
    `(await deviceManager.getDeviceByName("${dev}").waitMessage(${timeout}))`,
    javascriptGenerator.ORDER_ATOMIC
  ];
};

javascriptGenerator.forBlock["rcx_msg_received"] = function (block) {
  const dev = block.getFieldValue("DEVICE");
  return [
    `((await deviceManager.getDeviceByName("${dev}").messageReceived()) === true)`,
    javascriptGenerator.ORDER_ATOMIC
  ];
};

javascriptGenerator.forBlock["rcx_msg_read"] = function (block) {
  const dev = block.getFieldValue("DEVICE");
  return [
    `(await deviceManager.getDeviceByName("${dev}").readMessage())`,
    javascriptGenerator.ORDER_ATOMIC
  ];
};

javascriptGenerator.forBlock["rcx_msg_clear"] = function (block) {
  const dev = block.getFieldValue("DEVICE");
  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.clearMessage();
}
`;
};

javascriptGenerator.forBlock["rcx_prog"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const prog = javascriptGenerator.valueToCode(block, "PROG", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.prg(${prog});
}
`;
};

javascriptGenerator.forBlock["rcx_starttask"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const task = javascriptGenerator.valueToCode(block, "TASK", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.start(${task});
}
`;
};

javascriptGenerator.forBlock["rcx_stoptask"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const task = javascriptGenerator.valueToCode(block, "TASK", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.stop(${task});
}
`;
};

javascriptGenerator.forBlock["rcx_stopall"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
 
  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.stop(-1);
}
`;
};

javascriptGenerator.forBlock["rcx_pwroff"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
 
  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.pwroff();
}
`;
};

javascriptGenerator.forBlock["rcx_alive"] = function (block) {
  const dev = block.getFieldValue("DEVICE");

  return [
    `await deviceManager.getDeviceByName("${dev}").alive()`,
    javascriptGenerator.ORDER_NONE
  ];
};

javascriptGenerator.forBlock["rcx_getval"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const source = block.getFieldValue("SOURCE");
  const arg  = block.getFieldValue("ARG");

  return [
    `await deviceManager.getDeviceByName("${dev}").getval(${source}, ${arg})`, 
    javascriptGenerator.ORDER_NONE
  ];
};

javascriptGenerator.forBlock["rcx_getinpval"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";

  return [
    `await deviceManager.getDeviceByName("${dev}").getval(9, ${port})`, 
    javascriptGenerator.ORDER_NONE
  ];
};

javascriptGenerator.forBlock["rcx_ishandsetkeypressed"] = function (block) {
  const dev = block.getFieldValue("DEVICE");
  const key = block.getFieldValue("RCXKEY");

  return [
    `await deviceManager.getDeviceByName("${dev}").isRemoteKeyPressed("${key}")`,
    javascriptGenerator.ORDER_NONE
  ];
};

// --------------- RCX USB Tower specific block: send VLL code with optional delay ----------------
javascriptGenerator.forBlock["rcx_send_vll"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const vllCode = javascriptGenerator.valueToCode(block, "VLLCODE", javascriptGenerator.ORDER_NONE) || "4";
  const delay  = javascriptGenerator.valueToCode(block, "DELAY",  javascriptGenerator.ORDER_NONE) || "150";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  // The Stop button sets window.stopRequested: turn that into a cancel of the VLL transmission
  const stopWatch = setInterval(() => { if (window.stopRequested) dev.cancelVLL?.(); }, 100);
  let ok = false;
  try {
    ok = await dev.sendVLLCodes(${vllCode}, { gapMs: ${delay} });
  } finally {
    clearInterval(stopWatch);
  }
  shouldStop();
  // A cancelled send is not an error (Stop button); anything else that failed is reported
  if (!ok && !dev.lastVllCancelled && !dev.isAbsent) throw new Error("VLL: " + (dev.lastTowerError || "send failed"));
}
`;
};

// ---------------- RCX firmware upload ----------------
// (RCX firmware upload begin)
javascriptGenerator.forBlock["rcx_fw_upload"] = function (block) {
  const dev = block.getFieldValue("DEVICE");

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  if (!window.LegoRcx || (!window.LegoRcx.firmwareImage && !window.LegoRcx.defaultFirmwareUrl)) {
    throw new Error("No firmware file chosen. Click 'Choose firmware file...' on the upload block first.");
  }
  let nextLog = 0;
  // The Stop button sets window.stopRequested: turn that into a cancel of the running upload
  const stopWatch = setInterval(() => { if (window.stopRequested) dev.cancelFirmwareUpload(); }, 200);
  let ok = false;
  try {
    ok = await dev.uploadFirmware(null, {
      onProgress: (p) => {
        if (p.phase === "transfer" && p.percent >= nextLog) {
          window.logStatus?.(dev.name + ": firmware " + p.percent + "% (block " + p.block + "/" + p.blocks + ")");
          nextLog = Math.floor(p.percent / 10) * 10 + 10;
        }
      }
    });
  } finally {
    clearInterval(stopWatch);
  }
  shouldStop();
  if (!ok && !dev.isAbsent) throw new Error("Firmware upload failed: " + ((dev.lastFirmwareResult && dev.lastFirmwareResult.error) || "unknown error"));
}
`;
};

javascriptGenerator.forBlock["rcx_fw_installed"] = function (block) {
  const dev = block.getFieldValue("DEVICE");

  return [
    `((await deviceManager.getDeviceByName("${dev}").hasFirmware()) === true)`,
    javascriptGenerator.ORDER_NONE
  ];
};

javascriptGenerator.forBlock["rcx_fw_version"] = function (block) {
  const dev = block.getFieldValue("DEVICE");

  return [
    `((await deviceManager.getDeviceByName("${dev}").getVersions())?.fwVersion || "")`,
    javascriptGenerator.ORDER_NONE
  ];
};

javascriptGenerator.forBlock["rcx_fw_progress"] = function (block) {
  const dev = block.getFieldValue("DEVICE");

  return [
    `deviceManager.getDeviceByName("${dev}").getFirmwareProgress()`,
    javascriptGenerator.ORDER_NONE
  ];
};
// (RCX firmware upload end)

javascriptGenerator.forBlock["rcx_sensortype"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";
  const type  = block.getFieldValue("TYPE");

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.sensor(${port}).type(${type});
}
`;
};

javascriptGenerator.forBlock["rcx_sensormode"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";
  const mode  = block.getFieldValue("MODE");

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.sensor(${port}).mode(${mode});
}
`;
};

javascriptGenerator.forBlock["rcx_sensorclear"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.sensor(${port}).clear();
}
`;
};


// ---------------- NXT DEVICE GENERATORS ----------------

// ---------------- Lego NXT Output Port Letters A, B, C = 0, 1, 2 ----------------
javascriptGenerator.forBlock["Nxt_MotPort"] = function (block) {
  // Get the numerical value mapped to the selected letter
  var code = block.getFieldValue('LETTER');
  // Order.ATOMIC ensures the value is treated as a single unit in math expressions
  return [code, Blockly.JavaScript.ORDER_ATOMIC];
};

// ---------------- Lego NXT Input Port 1, 2, 3, 4 = 0, 1, 2, 3 ----------------
javascriptGenerator.forBlock["Nxt_InpPort"] = function (block) {
  // Get the numerical value mapped to the selected letter
  var code = block.getFieldValue('INPPORT');
  // Order.ATOMIC ensures the value is treated as a single unit in math expressions
  return [code, Blockly.JavaScript.ORDER_ATOMIC];
};

// ---------------- Lego NXT Sensor types ----------------
javascriptGenerator.forBlock["Nxt_SensorType"] = function (block) {
  // Get the numerical value mapped to the selected letter
  var code = block.getFieldValue('SENSORTYPE');
  // Order.ATOMIC ensures the value is treated as a single unit in math expressions
  return [code, Blockly.JavaScript.ORDER_ATOMIC];
};

javascriptGenerator.forBlock["Nxt_SensorMode"] = function (block) {
  // Get the numerical value mapped to the selected letter
  var code = block.getFieldValue('SENSORMODE');
  // Order.ATOMIC ensures the value is treated as a single unit in math expressions
  return [code, Blockly.JavaScript.ORDER_ATOMIC];
};

javascriptGenerator.forBlock["Nxt_SensorStdColor"] = function (block) {
  // Get the numerical value mapped to the selected letter
  var code = block.getFieldValue('COLORCODE');
  // Order.ATOMIC ensures the value is treated as a single unit in math expressions
  return [code, Blockly.JavaScript.ORDER_ATOMIC];
};

// ---------------- Lego NXT Mailbox 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 = 0, 1, 2, 3, 4, 5, 6, 7, 8, 9 ----------------
javascriptGenerator.forBlock["Nxt_Mailbox"] = function (block) {
  // Get the numerical value mapped to the selected letter
  var code = block.getFieldValue('NXTMAILBOX');
  // Order.ATOMIC ensures the value is treated as a single unit in math expressions
  return [code, Blockly.JavaScript.ORDER_ATOMIC];
};


javascriptGenerator.forBlock["nxt_mot_pow"] = function (block) {
  
  const dev  = block.getFieldValue("DEVICE");
  const ports = javascriptGenerator.valueToCode(block, "PORTS", javascriptGenerator.ORDER_NONE) || "0";
  const pwr  = javascriptGenerator.valueToCode(block, "PWR",  javascriptGenerator.ORDER_NONE) || "0";
  const mode  = block.getFieldValue("MODE");

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.setOutputState(${ports}, ${pwr}, ${mode}, 0x00, 0x00, 0x20, 0);
}
`;
};

javascriptGenerator.forBlock["nxt_mot_speed"] = function (block) {
  
  const dev  = block.getFieldValue("DEVICE");
  const ports = javascriptGenerator.valueToCode(block, "PORTS", javascriptGenerator.ORDER_NONE) || "0";
  const speed  = javascriptGenerator.valueToCode(block, "SPEED",  javascriptGenerator.ORDER_NONE) || "0";
  const modeTemp  = block.getFieldValue("MODE");
  let mode;
  if (speed!=0) {
    mode = "0x07";
  } else {
    mode = modeTemp;
  }

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.setOutputState(${ports}, ${speed}, ${mode}, 0x01, 0x00, 0x20, 0);
}
`;
};

javascriptGenerator.forBlock["nxt_mot_gotopos"] = function (block) {
  
  const dev  = block.getFieldValue("DEVICE");
  const ports = javascriptGenerator.valueToCode(block, "PORTS", javascriptGenerator.ORDER_NONE) || "0";
  const speed  = javascriptGenerator.valueToCode(block, "SPEED",  javascriptGenerator.ORDER_NONE) || "0";
  const goto  = javascriptGenerator.valueToCode(block, "GOTO",  javascriptGenerator.ORDER_NONE) || "0";
  const runState  = block.getFieldValue("MODE");

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.setOutputState(${ports}, ${speed}, 0x07, 0x01, 0x00, ${runState}, ${goto});
}
`;
};

javascriptGenerator.forBlock["nxt_reset_motor_position"] = function (block) {
  
  const dev  = block.getFieldValue("DEVICE");
  const ports = javascriptGenerator.valueToCode(block, "PORTS", javascriptGenerator.ORDER_NONE) || "0";
  const relative = block.getFieldValue("RELATIVE") === "TRUE" ? "true" : "false";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.resetMotorPosition(${ports}, ${relative});
}
`;

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.setOutputState(${ports}, ${pwr}, ${mode}, 0x00, 0x00, 0x20, 0);
}
`;
};

javascriptGenerator.forBlock["nxt_playtone"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const freq = javascriptGenerator.valueToCode(block, "FREQ", javascriptGenerator.ORDER_NONE) || "0";
  const duration = javascriptGenerator.valueToCode(block, "DURATION", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.playTone(${freq}, ${duration});
}
`;
};

// ---------------- Lego NXT Built-in Sound Files ----------------
javascriptGenerator.forBlock["Nxt_SoundFiles"] = function (block) {
  // Get the sound file name mapped to the selected option
  var code = block.getFieldValue('SOUNDFILE');
  // Order.ATOMIC ensures the value is treated as a single unit in math expressions
  return [code, Blockly.JavaScript.ORDER_ATOMIC];
};

javascriptGenerator.forBlock["nxt_playsoundfile"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");

  let filename = javascriptGenerator.valueToCode(block, "FILENAME", javascriptGenerator.ORDER_NONE) || '""';

  // ---------------------------------------------------------
  // 1. Remove async wrapper if monkey‑patch added it
  // ---------------------------------------------------------
  if (filename.startsWith("(await (") && filename.endsWith("))")) {
    filename = filename.slice(8, -2);  // remove "(await (" and "))"
  }

  // ---------------------------------------------------------
  // 2. Remove outer parentheses
  // ---------------------------------------------------------
  if (filename.startsWith("(") && filename.endsWith(")")) {
    filename = filename.slice(1, -1);
  }

  // ---------------------------------------------------------
  // 3. Ensure the filename is a STRING literal
  // ---------------------------------------------------------
  // If it is NOT already quoted, quote it
  if (!/^['"].*['"]$/.test(filename)) {
    filename = `"${filename}"`;
  }

  const loop = block.getFieldValue("LOOP") === "TRUE" ? "true" : "false";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.playSoundFile(${filename}, ${loop});
}
`;
};

javascriptGenerator.forBlock["nxt_stopplaysound"] = function (block) {
  const dev = block.getFieldValue("DEVICE");

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.stopSoundPlayback();
}
`;
};

javascriptGenerator.forBlock["nxt_set_input_mode"] = function (block) {
  
  const dev  = block.getFieldValue("DEVICE");
  const ports = javascriptGenerator.valueToCode(block, "PORTS", javascriptGenerator.ORDER_NONE) || "0";
  const sensorType  = javascriptGenerator.valueToCode(block, "INPUTTYPE",  javascriptGenerator.ORDER_NONE) || "0";
  const sensorMode  = javascriptGenerator.valueToCode(block, "INPUTMODE",  javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.setInputMode(${ports}, ${sensorType}, ${sensorMode});
}
`;
};

javascriptGenerator.forBlock["nxt_reset_input_scaled_value"] = function (block) {
  
  const dev  = block.getFieldValue("DEVICE");
  const ports = javascriptGenerator.valueToCode(block, "PORTS", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.resetInputScaledValue(${ports});
}
`;
};

javascriptGenerator.forBlock["nxt_get_input_values"] = function (block) {
  const dev    = block.getFieldValue("DEVICE");
  const port   = javascriptGenerator.valueToCode(block, "PORTS", javascriptGenerator.ORDER_NONE) || "0";
  const format = block.getFieldValue("FORMAT");  // 0 = scaled, 1 = raw, 2 = normalized

  let field;
  switch (format) {
    case "1": field = "rawValue"; break;
    case "2": field = "normalizedValue"; break;
    default:  field = "scaledValue"; break;
  }

  const code =
    `(await deviceManager.getDeviceByName("${dev}").getInputValues(${port})).${field}`;

  return [code, javascriptGenerator.ORDER_NONE];
};

javascriptGenerator.forBlock["nxt_get_ultrasonic_cm"] = function (block) {
  const dev    = block.getFieldValue("DEVICE");
  const port   = javascriptGenerator.valueToCode(block, "PORTS", javascriptGenerator.ORDER_NONE) || "0";

  const code =
    `(await deviceManager.getDeviceByName("${dev}").getUltrasonicCm(${port}))`;

  return [code, javascriptGenerator.ORDER_NONE];
};

javascriptGenerator.forBlock["nxt_lstransaction"] = function (block) {
  const dev    = block.getFieldValue("DEVICE");
  const port   = javascriptGenerator.valueToCode(block, "PORTS", javascriptGenerator.ORDER_NONE) || "0";
  const rxlength = javascriptGenerator.valueToCode(block, "RX_LENGTH", javascriptGenerator.ORDER_NONE) || "0";
  const txbytes = javascriptGenerator.valueToCode(block, 'TX_BYTES', javascriptGenerator.ORDER_NONE);

  const code =
    `(await deviceManager.getDeviceByName("${dev}").lsTransaction(${port}, ${txbytes}, ${rxlength}))`;

  return [code, javascriptGenerator.ORDER_NONE];
};

javascriptGenerator.forBlock["nxt_get_output_state"] = function (block) {
  const dev    = block.getFieldValue("DEVICE");
  const port   = javascriptGenerator.valueToCode(block, "PORTS", javascriptGenerator.ORDER_NONE) || "0";
  const state = block.getFieldValue("STATE");  // 0 = power, 1 = mode, 2 = Regulation mode, 3 = Turn ratio, 4 = Run state, 5 = Tacho limit, 6 = Tacho count, 7 = Block count, 8 = Rotation count

  let field;
  switch (state) {
    case "1": field = "mode"; break;
    case "2": field = "regulationMode"; break;
    case "3": field = "turnRatio"; break;
    case "4": field = "runState"; break;
    case "5": field = "tachoLimit"; break;
    case "6": field = "tachoCount"; break;
    case "7": field = "blockTachoCount"; break;
    case "8": field = "rotationCount"; break;
    default:  field = "power"; break;
  }

  const code =
    `(await deviceManager.getDeviceByName("${dev}").getOutputState(${port})).${field}`;

  return [code, javascriptGenerator.ORDER_NONE];
};

javascriptGenerator.forBlock["nxt_keepalive"] = function (block) {
  
  const dev  = block.getFieldValue("DEVICE");

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.keepAlive();
}
`;
};

javascriptGenerator.forBlock["nxt_startstopprogram"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const action = block.getFieldValue("ACTION");

  const actionCode = (action === "START") ? "startProgram" : "stopProgram";

  let filename = javascriptGenerator.valueToCode(block, "FILENAME", javascriptGenerator.ORDER_NONE) || '""';

  // ---------------------------------------------------------
  // 1. Remove async wrapper if monkey‑patch added it
  // ---------------------------------------------------------
  if (filename.startsWith("(await (") && filename.endsWith("))")) {
    filename = filename.slice(8, -2);  // remove "(await (" and "))"
  }

  // ---------------------------------------------------------
  // 2. Remove outer parentheses
  // ---------------------------------------------------------
  if (filename.startsWith("(") && filename.endsWith(")")) {
    filename = filename.slice(1, -1);
  }

  // ---------------------------------------------------------
  // 3. Ensure the filename is a STRING literal
  // ---------------------------------------------------------
  // If it is NOT already quoted, quote it
  if (!/^['"].*['"]$/.test(filename)) {
    filename = `"${filename}"`;
  }

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.${actionCode}(${filename});
}
`;
};

javascriptGenerator.forBlock["nxt_get_battery_level"] = function (block) {
  const dev    = block.getFieldValue("DEVICE");

  const code =
    `(await deviceManager.getDeviceByName("${dev}").getBatteryLevel())`;

  return [code, javascriptGenerator.ORDER_NONE];
};

javascriptGenerator.forBlock["nxt_message_read"] = function (block) {
  const dev    = block.getFieldValue("DEVICE");
  const mailbox   = javascriptGenerator.valueToCode(block, "MAILBOX", javascriptGenerator.ORDER_NONE) || "0";
  const isNumber = block.getFieldValue("IS_NUMBER") === "TRUE" ? "true" : "false";

  const code =
    `(await deviceManager.getDeviceByName("${dev}").messageRead(${mailbox}, localInbox = 0, remove = true, isNumber = ${isNumber}))`;

  return [code, javascriptGenerator.ORDER_NONE];
};

javascriptGenerator.forBlock["nxt_message_write"] = function (block) {
  const dev = block.getFieldValue("DEVICE");

  // Mailbox expression (Number)
  const mailbox =
    javascriptGenerator.valueToCode(block, "MAILBOX", javascriptGenerator.ORDER_NONE) || "0";

  // Checkbox: TRUE/FALSE → boolean literal
  const isNumber = block.getFieldValue("IS_NUMBER") === "TRUE";

  // Raw VALUE expression (could be Number or String)
  let valueCode =
    javascriptGenerator.valueToCode(block, "VALUE", javascriptGenerator.ORDER_NONE) || '""';

  // ---------------------------------------------------------
  // If user checked "Number?" but VALUE is a string literal,
  // convert it to a number safely.
  //
  // Example:
  //   VALUE = "123"  →  Number("123")
  //   VALUE = "Hello" → Number("Hello") → NaN (user error)
  //
  // This matches your requirement.
  // ---------------------------------------------------------
  if (isNumber) {
    // Detect string literal: "something"
    const isStringLiteral =
      /^".*"$/.test(valueCode) || /^'.*'$/.test(valueCode);

    if (isStringLiteral) {
      // Wrap string literal in Number("...")
      valueCode = `Number(${valueCode})`;
    }
  }

  // ---------------------------------------------------------
  // Generate final JS code
  // ---------------------------------------------------------
  const code =
    `await deviceManager.getDeviceByName("${dev}").messageWrite(${mailbox}, ${valueCode}, ${isNumber});\n`;

  return code;
};





javascriptGenerator.forBlock['logic_is_between'] = function(block, generator) {
  const A = generator.valueToCode(block, 'A', javascriptGenerator.ORDER_NONE) || '0';
  const X = generator.valueToCode(block, 'X', javascriptGenerator.ORDER_NONE) || '0';
  const B = generator.valueToCode(block, 'B', javascriptGenerator.ORDER_NONE) || '0';

  const op1 = block.getFieldValue('OP1'); // LEQ or LT
  const op2 = block.getFieldValue('OP2'); // LEQ or LT

  const jsOp1 = (op1 === 'LEQ') ? '<=' : '<';
  const jsOp2 = (op2 === 'LEQ') ? '<=' : '<';

  const code =
    `((${A} <= ${B}) ? ` +
      `(${A} ${jsOp1} ${X} && ${X} ${jsOp2} ${B})` +
      ` : ` +
      `(${X} >= ${A} || ${X} <= ${B}))`;

  return [code, javascriptGenerator.ORDER_LOGICAL_OR];
};

javascriptGenerator.forBlock['procedures_return_value'] = function(block, generator) {
  var value = generator.valueToCode(block, 'VALUE', javascriptGenerator.ORDER_NONE) || '';
  return 'return ' + value + ';\n';
};

javascriptGenerator.forBlock['procedures_return_void'] = function(block, generator) {
  return 'return;\n';
};

// ---------------- LOOP WHILE/UNTIL WITH YIELD GENERATORS ----------------
javascriptGenerator.forBlock['loop_forever'] = function(block) {
  const cond = javascriptGenerator.valueToCode(block, "COND", javascriptGenerator.ORDER_NONE) || "false";
  const mode = block.getFieldValue("MODE"); // WHILE or UNTIL
  const finalCond = (mode === "WHILE") ? `!(${cond})` : cond;
  const statements = javascriptGenerator.statementToCode(block, 'DO');

  return `
while (!(${finalCond})) {
  if (shouldStop()) return;
  ${statements}
  await new Promise(r => setTimeout(r, 0));
}
`;
};

// ---------------- YIELD GENERATOR ----------------
javascriptGenerator.forBlock['yield'] = function(block) {
  return `await new Promise(r => setTimeout(r, 0));\n`;
};



// ---------------- NAMED TASK GENERATORS ----------------
// Every start is a new instance (NamedTask.start in main.js) that gets "__task": inside the task,
// shouldStop and programSleep are the instance's own, so "stop task" ends it at its next block and
// ends its waits at once; the next start runs it again from the top.
function taskFunctionCode(rawTaskName, taskName, body) {
  return `
async function __task_${taskName}(__task) {
  const shouldStop = __task.shouldStop;
  const programSleep = __task.sleep;
  try {
${body}
  } catch (e) {
    if (e && e.message === "Program stopped") return;
    console.error("Task error in ${taskName}:", e);
    __task.state.error = e;
    // show it: otherwise the task just stops and the rest of the program keeps running without it
    if (!window.stopRequested && !__task.state.cancelled) window.logStatus?.(${JSON.stringify(`Task ${rawTaskName} stopped by an error: `)} + (e?.message || e));
  }
}
`;
}

javascriptGenerator.forBlock['task_definition'] = function(block) {
  const rawTaskName = block.getFieldValue('TASK');
  const taskName = sanitizeCustomName(rawTaskName);
  const statements = javascriptGenerator.statementToCode(block, 'DO');
  return taskFunctionCode(rawTaskName, taskName, `    shouldStop();
${statements}`);
};

javascriptGenerator.forBlock['task_start'] = function(block) {
  const rawTaskName = block.getFieldValue('TASK');
  const taskName = sanitizeCustomName(rawTaskName);
  return `await NamedTask.start("${taskName}", __task_${taskName}, __runShouldStop);
`;
};


javascriptGenerator.forBlock['task_stop'] = function(block) {
  const rawTaskName = block.getFieldValue('TASK');
  const taskName = sanitizeCustomName(rawTaskName);
  return `NamedTask.cancel("${taskName}");
`;
};

javascriptGenerator.forBlock['task_is_running'] = function(block) {
  const rawTaskName = block.getFieldValue('TASK');
  const taskName = sanitizeCustomName(rawTaskName);
  return [`NamedTask.isRunning("${taskName}")`, javascriptGenerator.ORDER_ATOMIC];
};

javascriptGenerator.forBlock['task_is_done'] = function(block) {
  const rawTaskName = block.getFieldValue('TASK');
  const taskName = sanitizeCustomName(rawTaskName);
  return [`NamedTask.isDone("${taskName}")`, javascriptGenerator.ORDER_ATOMIC];
};

javascriptGenerator.forBlock['task_has_error'] = function(block) {
  const rawTaskName = block.getFieldValue('TASK');
  const taskName = sanitizeCustomName(rawTaskName);
  return [`NamedTask.hasError("${taskName}")`, javascriptGenerator.ORDER_ATOMIC];
};

javascriptGenerator.forBlock['task_stop_all'] = function(block) {
  return `window.NamedTask.stopAll();
`;
};

javascriptGenerator.forBlock['task_loop_definition'] = function(block) {
  const rawTaskName = block.getFieldValue('TASK');
  const taskName = sanitizeCustomName(rawTaskName);
  const statements = javascriptGenerator.statementToCode(block, 'DO');
  return taskFunctionCode(rawTaskName, taskName, `    while (true) {
      shouldStop();
${statements}
      await new Promise(r => setTimeout(r, 0));
    }`);
};

// ---------------- SLEEP GENERATOR ----------------
// programSleep (not window.programSleep): inside a task it is the task's own, ended by "stop task"
javascriptGenerator.forBlock['task_sleep'] = function(block) {
  const ms = block.getFieldValue('MS');
  return `
await programSleep(${ms});
shouldStop();
`;
};


// ---------------- LEGO INTERFACE A DEVICE GENERATORS ------------------

// ---------------- Lego Interface A Combo Port Letters A to C = 0 to 2 ----------------
javascriptGenerator.forBlock["Legoa_comboalpha"] = function (block) {
  // Get the numerical value mapped to the selected letter
  var code = block.getFieldValue('LETTER');
  // Order.ATOMIC ensures the value is treated as a single unit in math expressions
  return [code, Blockly.JavaScript.ORDER_ATOMIC];
};

// ---------------- Lego Interface A Output Port Numbers 0, 1, 2, 3, 4, 5 = 0, 1, 2, 3, 4, 5 ----------------
javascriptGenerator.forBlock["Legoa_outportnum"] = function (block) {
  // Get the numerical value mapped to the selected letter
  var code = block.getFieldValue('NUM');
  // Order.ATOMIC ensures the value is treated as a single unit in math expressions
  return [code, Blockly.JavaScript.ORDER_ATOMIC];
};

// ---------------- Lego Interface A ON / OFF = true / false ----------------
javascriptGenerator.forBlock["Legoa_onoff"] = function (block) {
  const code = block.getFieldValue('STATE') === "TRUE" ? "true" : "false";
  return [code, javascriptGenerator.ORDER_ATOMIC];
};

// ---------------- Lego Interface A Input Port Numbers 6, 7 = 6, 7 ----------------
javascriptGenerator.forBlock["Legoa_inputnum"] = function (block) {
  // Get the numerical value mapped to the selected letter
  var code = block.getFieldValue('NUM');
  // Order.ATOMIC ensures the value is treated as a single unit in math expressions
  return [code, Blockly.JavaScript.ORDER_ATOMIC];
};

// ---------------- Lego Interface A Direction Numbers L, R = 0, 1 ----------------
javascriptGenerator.forBlock["Legoa_dir"] = function (block) {
  // Get the numerical value mapped to the selected letter
  var code = block.getFieldValue('NUM');
  // Order.ATOMIC ensures the value is treated as a single unit in math expressions
  return [code, Blockly.JavaScript.ORDER_ATOMIC];
};


javascriptGenerator.forBlock["legoa_inp_on"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";

  return [
    `await deviceManager.getDeviceByName("${dev}").inputOn(${port})`, 
    javascriptGenerator.ORDER_NONE
  ];
};

javascriptGenerator.forBlock["legoa_inp_val"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";

  return [
    `await deviceManager.getDeviceByName("${dev}").inputVal(${port})`, 
    javascriptGenerator.ORDER_NONE
  ];
};

javascriptGenerator.forBlock["legoa_out"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";
  const method  = block.getFieldValue("CMD");

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.${method}(${port});
}
`;
};

javascriptGenerator.forBlock["legoa_out_on"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.outOn(${port});
}
`;
};

javascriptGenerator.forBlock["legoa_out_off"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.outOff(${port});
}
`;
};

javascriptGenerator.forBlock["legoa_out_offall"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  
  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.portsOff();
}
`;
};

javascriptGenerator.forBlock["legoa_out_pwm"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";
  const pwr  = javascriptGenerator.valueToCode(block, "PWR",  javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.pwm(${port},${pwr});
}
`;
};

javascriptGenerator.forBlock["legoa_combo"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";
  const method = block.getFieldValue("CMD");

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.${method}(${port});
}
`;
};

javascriptGenerator.forBlock["legoa_combo_l"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.comboL(${port});
}
`;
};

javascriptGenerator.forBlock["legoa_combo_r"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.comboR(${port});
}
`;
};

javascriptGenerator.forBlock["legoa_combo_off"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.comboOff(${port});
}
`;
};

javascriptGenerator.forBlock["legoa_combo_pwml"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";
  const pwr  = javascriptGenerator.valueToCode(block, "PWR",  javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.comboPwmL(${port},${pwr});
}
`;
};

javascriptGenerator.forBlock["legoa_combo_pwmr"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";
  const pwr  = javascriptGenerator.valueToCode(block, "PWR",  javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.comboPwmR(${port},${pwr});
}
`;
};


// ------------------ LEGO INTERFACE A V2 GENERATORS ----------------

javascriptGenerator.forBlock["legoa2_inp_on"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";

  return [
    `await deviceManager.getDeviceByName("${dev}").inputOn(${port})`, 
    javascriptGenerator.ORDER_NONE
  ];
};

javascriptGenerator.forBlock["legoa2_inp_rot"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";

  return [
    `await deviceManager.getDeviceByName("${dev}").getRot(${port})`, 
    javascriptGenerator.ORDER_NONE
  ];
};

javascriptGenerator.forBlock["legoa2_out_resetrot"] = function (block) {
  const dev   = block.getFieldValue("DEVICE");
  const port  = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";
  const count = javascriptGenerator.valueToCode(block, "COUNT", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.setRot(${port}, ${count});
}
`;
};

javascriptGenerator.forBlock["legoa2_inp_count"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";

  return [
    `await deviceManager.getDeviceByName("${dev}").getCountOn(${port})`, 
    javascriptGenerator.ORDER_NONE
  ];
};

javascriptGenerator.forBlock["legoa2_inp_count_reset"] = function (block) {
  const dev   = block.getFieldValue("DEVICE");
  const port  = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";
  const count = javascriptGenerator.valueToCode(block, "COUNT", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.setCountOn(${port}, ${count});
}
`;
};

javascriptGenerator.forBlock["legoa2_out"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";
  const state = javascriptGenerator.valueToCode(block, "STATE", javascriptGenerator.ORDER_CONDITIONAL) || "false";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.outPwm(${port}, (${state}) ? 255 : 0);
}
`;
};

javascriptGenerator.forBlock["legoa2_out_offall"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  
  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.portsOff();
}
`;
};

javascriptGenerator.forBlock["legoa2_out_pwm"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";
  const pwr  = javascriptGenerator.valueToCode(block, "PWR",  javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.outPwm(${port},${pwr});
}
`;
};

javascriptGenerator.forBlock["legoa2_combo_pwm"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";
  const pwr  = javascriptGenerator.valueToCode(block, "PWR",  javascriptGenerator.ORDER_NONE) || "0";
  const dir  = javascriptGenerator.valueToCode(block, "DIR",  javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.outCombo(${port},${pwr}, ${dir});
}
`;
};

// ---------------- PF IR GENERATORS ----------------

javascriptGenerator.forBlock["Legopf_channel"] = function (block) {
  // Get the numerical value mapped to the selected letter
  var code = block.getFieldValue('CHANNEL');
  // Order.ATOMIC ensures the value is treated as a single unit in math expressions
  return [code, Blockly.JavaScript.ORDER_ATOMIC];
};

javascriptGenerator.forBlock["Legopf_output"] = function (block) {
  // Get the numerical value mapped to the selected letter
  var code = block.getFieldValue('OUTPUT');
  // Order.ATOMIC ensures the value is treated as a single unit in math expressions
  return [code, Blockly.JavaScript.ORDER_ATOMIC];
};

javascriptGenerator.forBlock["Legopf_pwm"] = function (block) {
  // Get the numerical value mapped to the selected letter
  var code = block.getFieldValue('PWM');
  // Order.ATOMIC ensures the value is treated as a single unit in math expressions
  return [code, Blockly.JavaScript.ORDER_ATOMIC];
};

javascriptGenerator.forBlock["legopf_single"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const channel = javascriptGenerator.valueToCode(block, "CHANNEL", javascriptGenerator.ORDER_NONE) || "0";
  const output = javascriptGenerator.valueToCode(block, "OUTPUT", javascriptGenerator.ORDER_NONE) || "0";
  const pwm = javascriptGenerator.valueToCode(block, "PWM", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.pf_Single(${channel},${output}, ${pwm});
}
`;
};

javascriptGenerator.forBlock["legopf_combo"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const channel = javascriptGenerator.valueToCode(block, "CHANNEL", javascriptGenerator.ORDER_NONE) || "0";
  const pwm_b = javascriptGenerator.valueToCode(block, "PWM_B", javascriptGenerator.ORDER_NONE) || "0";
  const pwm_r = javascriptGenerator.valueToCode(block, "PWM_R", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.pf_Combo(${channel},${pwm_b}, ${pwm_r});
}
`;
};



javascriptGenerator.forBlock["legopfir_single"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const channel = javascriptGenerator.valueToCode(block, "CHANNEL", javascriptGenerator.ORDER_NONE) || "0";
  const output = javascriptGenerator.valueToCode(block, "OUTPUT", javascriptGenerator.ORDER_NONE) || "0";
  const pwm = javascriptGenerator.valueToCode(block, "PWM", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.motor_Single(${channel},${output}, ${pwm});
}
`;
};

javascriptGenerator.forBlock["legopfir_combo"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const channel = javascriptGenerator.valueToCode(block, "CHANNEL", javascriptGenerator.ORDER_NONE) || "0";
  const pwm_b = javascriptGenerator.valueToCode(block, "PWM_B", javascriptGenerator.ORDER_NONE) || "0";
  const pwm_r = javascriptGenerator.valueToCode(block, "PWM_R", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.motor_Combo(${channel},${pwm_b}, ${pwm_r});
}
`;
};

javascriptGenerator.forBlock["Legopf_handsetvalue"] = function (block) {
  const val = block.getFieldValue('HANDSETVALUE');
  const code = `"${val}"`;   // <-- wrap in quotes
  return [code, Blockly.JavaScript.ORDER_ATOMIC];
};

javascriptGenerator.forBlock["legopfir_readhandset"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const channel = javascriptGenerator.valueToCode(block, "CHANNEL", javascriptGenerator.ORDER_NONE) || "0";
  const output = javascriptGenerator.valueToCode(block, "OUTPUT", javascriptGenerator.ORDER_NONE) || "0";

  return [
    `await deviceManager.getDeviceByName("${dev}").readHandset(${channel}, ${output})`, 
    javascriptGenerator.ORDER_NONE
  ];
};

javascriptGenerator.forBlock["legopfir_readgeneric"] = function (block) {
  const dev = block.getFieldValue("DEVICE");

  return [
    `(async () => {
        const evt = await deviceManager.getDeviceByName("${dev}").readGeneric();
        return evt?.value ?? null;
     })()`,
    javascriptGenerator.ORDER_NONE
  ];
};





// ---------------- LEGO WeDo 1.0 GENERATORS ----------------

javascriptGenerator.forBlock["wedo1_portinp"] = function (block) {
  // Get the numerical value mapped to the selected letter
  var code = block.getFieldValue('LETTER');
  // Order.ATOMIC ensures the value is treated as a single unit in math expressions
  return [code, Blockly.JavaScript.ORDER_ATOMIC];
};

javascriptGenerator.forBlock["wedo1_motport"] = function (block) {
  // Get the numerical value mapped to the selected letter
  var code = block.getFieldValue('LETTER');
  // Order.ATOMIC ensures the value is treated as a single unit in math expressions
  return [code, Blockly.JavaScript.ORDER_ATOMIC];
};

javascriptGenerator.forBlock["wedo1_tiltval"] = function (block) {
  // Get the numerical value mapped to the selected letter
  var code = block.getFieldValue('TILTVAL');
  // Order.ATOMIC ensures the value is treated as a single unit in math expressions
  return [code, Blockly.JavaScript.ORDER_ATOMIC];
};

javascriptGenerator.forBlock["wedo1_tilt"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";

  return [
    `await deviceManager.getDeviceByName("${dev}").getTilt(${port})`, 
    javascriptGenerator.ORDER_NONE
  ];
};

javascriptGenerator.forBlock["wedo1_tiltraw"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";

  return [
    `await deviceManager.getDeviceByName("${dev}").getTiltRaw(${port})`, 
    javascriptGenerator.ORDER_NONE
  ];
};

javascriptGenerator.forBlock["wedo1_distance"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";

  return [
    `await deviceManager.getDeviceByName("${dev}").getDistance(${port})`, 
    javascriptGenerator.ORDER_NONE
  ];
};

javascriptGenerator.forBlock["wedo1_distanceraw"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";

  return [
    `await deviceManager.getDeviceByName("${dev}").getDistanceRaw(${port})`, 
    javascriptGenerator.ORDER_NONE
  ];
};

javascriptGenerator.forBlock["wedo1_motor"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "0";
  const speed  = javascriptGenerator.valueToCode(block, "SPEED",  javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.motor(${port},${speed});
}
`;
};

javascriptGenerator.forBlock["wedo1_motorstop"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.stopMotor();
}
`;
};

// ------------------ LEGO VLL Serial GENERATORS ----------------
javascriptGenerator.forBlock["vll_senddata"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const data = javascriptGenerator.valueToCode(block, "DATA", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.sendVLL(${data});
}
`;
};

javascriptGenerator.forBlock["vll_preamblems"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const ms = javascriptGenerator.valueToCode(block, "MS", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  dev.preambleMs = ${ms};
}
`;
};

javascriptGenerator.forBlock["vll_unitms"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const ms = javascriptGenerator.valueToCode(block, "MS", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  dev.unitMs = ${ms};
}
`;
};

// ---------------- LEGO POWER FUNCTION 2 (LPF2) GENERATORS ------------------

// ---------------- LPF2 Ports ----------------
javascriptGenerator.forBlock["lpf2_ports"] = function (block) {
  // Get the numerical value mapped to the selected letter
  var code = block.getFieldValue('LPF2PORTS');
  // Order.ATOMIC ensures the value is treated as a single unit in math expressions
  return [`"${code}"`, Blockly.JavaScript.ORDER_ATOMIC];

};
javascriptGenerator.forBlock["lpf2_endstate"] = function (block) {
  // Get the numerical value mapped to the selected letter
  var code = block.getFieldValue('LPF2ENDSTATE');
  // Order.ATOMIC ensures the value is treated as a single unit in math expressions
  return [code, Blockly.JavaScript.ORDER_ATOMIC];
};
javascriptGenerator.forBlock["lpf2_axis"] = function (block) {
  // Get the numerical value mapped to the selected letter
  var code = block.getFieldValue('LPF2AXIS');
  // Order.ATOMIC ensures the value is treated as a single unit in math expressions
  return [code, Blockly.JavaScript.ORDER_ATOMIC];
};

javascriptGenerator.forBlock["lpf2_get_distance"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || '"A"';

  return [
    `await deviceManager.getDeviceByName("${dev}").getDistance(${port})`, 
    javascriptGenerator.ORDER_NONE
  ];
};

javascriptGenerator.forBlock["lpf2_get_color"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || '"A"';

  return [
    `await deviceManager.getDeviceByName("${dev}").getColor(${port})`, 
    javascriptGenerator.ORDER_NONE
  ];
};

javascriptGenerator.forBlock["lpf2_get_tilt"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || '"A"';
  const axis = javascriptGenerator.valueToCode(block, "AXIS", javascriptGenerator.ORDER_NONE) || "0";
  return [
    `(await deviceManager.getDeviceByName("${dev}").getTilt(${port}))[${axis}]`, 
    javascriptGenerator.ORDER_NONE
  ];
};

javascriptGenerator.forBlock["lpf2_ishandsetkeypressed"] = function (block) {
  const dev = block.getFieldValue("DEVICE");
  const key = block.getFieldValue("LPF2KEY");
  const fn = block.getFieldValue("MODE") === "PRESSED" ? "wasButtonPressed" : "isButtonPressed";

  return [
    `await deviceManager.getDeviceByName("${dev}").${fn}("${key}")`,
    javascriptGenerator.ORDER_NONE
  ];
};

javascriptGenerator.forBlock["lpf2_get_rot"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || '"A"';

  return [
    `await deviceManager.getDeviceByName("${dev}").getRot(${port})`, 
    javascriptGenerator.ORDER_NONE
  ];
};

javascriptGenerator.forBlock["lpf2_reset_rot"] = function (block) {
  const dev   = block.getFieldValue("DEVICE");
  const port  = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || '"A"';
  const count = javascriptGenerator.valueToCode(block, "COUNT", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.resetPosition(${port}, ${count});
}
`;
};

javascriptGenerator.forBlock["lpf2_mot_power"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || '"A"';
  const pwr  = javascriptGenerator.valueToCode(block, "PWR",  javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.motorPower(${port},${pwr});
}
`;
};

javascriptGenerator.forBlock["lpf2_mot_stop"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || '"A"';
  const brake  = javascriptGenerator.valueToCode(block, "BRAKE",  javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.motorStop(${port},${brake},${block.getFieldValue("DEC") === "TRUE"});
}
`;
};

// UseProfile bits of an LPF2 motor block: 1 = acceleration time, 2 = deceleration time
function lpf2Profile(block) {
  return (block.getFieldValue("ACC") === "TRUE" ? 1 : 0) | (block.getFieldValue("DEC") === "TRUE" ? 2 : 0);
}

javascriptGenerator.forBlock["lpf2_mot_ramp"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || '"A"';
  const ms   = javascriptGenerator.valueToCode(block, "MS", javascriptGenerator.ORDER_NONE) || "1000";
  const kind = block.getFieldValue("RAMP") === "dec" ? "dec" : "acc";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.motorRamp(${port},"${kind}",${ms});
}
`;
};

javascriptGenerator.forBlock["lpf2_mot_speed"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || '"A"';
  const speed = javascriptGenerator.valueToCode(block, "SPEED", javascriptGenerator.ORDER_NONE) || "50";
  const maxPwr = javascriptGenerator.valueToCode(block, "MAXPWR", javascriptGenerator.ORDER_NONE) || "100";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.motorSpeed(${port},${speed},${maxPwr},${lpf2Profile(block)});
}
`;
};

javascriptGenerator.forBlock["lpf2_mot_angle"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || '"A"';
  const angle = javascriptGenerator.valueToCode(block, "ANGLE", javascriptGenerator.ORDER_NONE) || "360";
  const speed = javascriptGenerator.valueToCode(block, "SPEED", javascriptGenerator.ORDER_NONE) || "50";
  const endState = javascriptGenerator.valueToCode(block, "ENDSTATE", javascriptGenerator.ORDER_NONE) || "127";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.motorAngle(${port},${angle},${speed},${endState},${lpf2Profile(block)},${block.getFieldValue("WAIT") !== "FALSE"});
}
`;
};

javascriptGenerator.forBlock["lpf2_mot_goto"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || '"A"';
  const pos  = javascriptGenerator.valueToCode(block, "POS",  javascriptGenerator.ORDER_NONE) || "0";
  const speed = javascriptGenerator.valueToCode(block, "SPEED", javascriptGenerator.ORDER_NONE) || "50";
  const endState = javascriptGenerator.valueToCode(block, "ENDSTATE", javascriptGenerator.ORDER_NONE) || "127";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.motorGoto(${port},${pos},${speed},${endState},${lpf2Profile(block)},${block.getFieldValue("WAIT") !== "FALSE"});
}
`;
};

javascriptGenerator.forBlock["lpf2_mot_time"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || '"A"';
  const time = javascriptGenerator.valueToCode(block, "TIME", javascriptGenerator.ORDER_NONE) || "1000";
  const speed = javascriptGenerator.valueToCode(block, "SPEED", javascriptGenerator.ORDER_NONE) || "50";
  const endState = javascriptGenerator.valueToCode(block, "ENDSTATE", javascriptGenerator.ORDER_NONE) || "127";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.motorTime(${port},${time},${speed},${endState},${lpf2Profile(block)},${block.getFieldValue("WAIT") !== "FALSE"});
}
`;
};

// Sync ports (two motor ports as one) and tank blocks (one value per motor)
javascriptGenerator.forBlock["lpf2_sync_port"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || '"AB"';

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.createSyncPort(${port});
}
`;
};

javascriptGenerator.forBlock["lpf2_tank_power"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || '"AB"';
  const p1 = javascriptGenerator.valueToCode(block, "PWR1", javascriptGenerator.ORDER_NONE) || "0";
  const p2 = javascriptGenerator.valueToCode(block, "PWR2", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.motorPower2(${port},${p1},${p2});
}
`;
};

javascriptGenerator.forBlock["lpf2_tank_speed"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || '"AB"';
  const s1 = javascriptGenerator.valueToCode(block, "SPEED1", javascriptGenerator.ORDER_NONE) || "50";
  const s2 = javascriptGenerator.valueToCode(block, "SPEED2", javascriptGenerator.ORDER_NONE) || "50";
  const maxPwr = javascriptGenerator.valueToCode(block, "MAXPWR", javascriptGenerator.ORDER_NONE) || "100";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.motorSpeed2(${port},${s1},${s2},${maxPwr},${lpf2Profile(block)});
}
`;
};

javascriptGenerator.forBlock["lpf2_tank_angle"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || '"AB"';
  const angle = javascriptGenerator.valueToCode(block, "ANGLE", javascriptGenerator.ORDER_NONE) || "360";
  const s1 = javascriptGenerator.valueToCode(block, "SPEED1", javascriptGenerator.ORDER_NONE) || "50";
  const s2 = javascriptGenerator.valueToCode(block, "SPEED2", javascriptGenerator.ORDER_NONE) || "50";
  const endState = javascriptGenerator.valueToCode(block, "ENDSTATE", javascriptGenerator.ORDER_NONE) || "127";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.motorAngle2(${port},${angle},${s1},${s2},${endState},${lpf2Profile(block)},${block.getFieldValue("WAIT") !== "FALSE"});
}
`;
};

javascriptGenerator.forBlock["lpf2_tank_time"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || '"AB"';
  const time = javascriptGenerator.valueToCode(block, "TIME", javascriptGenerator.ORDER_NONE) || "1000";
  const s1 = javascriptGenerator.valueToCode(block, "SPEED1", javascriptGenerator.ORDER_NONE) || "50";
  const s2 = javascriptGenerator.valueToCode(block, "SPEED2", javascriptGenerator.ORDER_NONE) || "50";
  const endState = javascriptGenerator.valueToCode(block, "ENDSTATE", javascriptGenerator.ORDER_NONE) || "127";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.motorTime2(${port},${time},${s1},${s2},${endState},${lpf2Profile(block)},${block.getFieldValue("WAIT") !== "FALSE"});
}
`;
};

javascriptGenerator.forBlock["lpf2_tank_goto"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || '"AB"';
  const pos1 = javascriptGenerator.valueToCode(block, "POS1", javascriptGenerator.ORDER_NONE) || "0";
  const pos2 = javascriptGenerator.valueToCode(block, "POS2", javascriptGenerator.ORDER_NONE) || "0";
  const speed = javascriptGenerator.valueToCode(block, "SPEED", javascriptGenerator.ORDER_NONE) || "50";
  const endState = javascriptGenerator.valueToCode(block, "ENDSTATE", javascriptGenerator.ORDER_NONE) || "127";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.motorGoto2(${port},${pos1},${pos2},${speed},${endState},${lpf2Profile(block)},${block.getFieldValue("WAIT") !== "FALSE"});
}
`;
};

javascriptGenerator.forBlock["lpf2_tank_reset_rot"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || '"AB"';
  const pos1 = javascriptGenerator.valueToCode(block, "POS1", javascriptGenerator.ORDER_NONE) || "0";
  const pos2 = javascriptGenerator.valueToCode(block, "POS2", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.resetPosition2(${port},${pos1},${pos2});
}
`;
};

javascriptGenerator.forBlock["lpf2_hubled"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const color = javascriptGenerator.valueToCode(block, "COLOR", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.setLedColor(${color});
}
`;
};

javascriptGenerator.forBlock["lpf2_techm_light"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "1";
  const pwr  = javascriptGenerator.valueToCode(block, "PWR",  javascriptGenerator.ORDER_NONE) || "100";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.setLight(${port},${pwr});
}
`;
};

javascriptGenerator.forBlock["lpf2_techm_lights"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const ports = javascriptGenerator.valueToCode(block, "PORTS", javascriptGenerator.ORDER_NONE) || "[1]";
  const pwr  = javascriptGenerator.valueToCode(block, "PWR",  javascriptGenerator.ORDER_NONE) || "100";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.setLights(${ports},${pwr});
}
`;
};

javascriptGenerator.forBlock["lpf2_techm_lightsoff"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.lightsOff();
}
`;
};

javascriptGenerator.forBlock["lpf2_sethubname"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const hubName = javascriptGenerator.valueToCode(block, "HUBNAME", javascriptGenerator.ORDER_NONE) || "MyLpf2Hub";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.setHubName(${hubName});
}
`;
};

// ---------------- LPF2 → Mario (Super Mario / Luigi / Peach figures) ----------------
javascriptGenerator.forBlock["lpf2_mario_colors"] = function (block) {
  return [block.getFieldValue("MARIOCOLOR"), javascriptGenerator.ORDER_ATOMIC];
};
javascriptGenerator.forBlock["lpf2_mario_pants_type"] = function (block) {
  return [block.getFieldValue("MARIOPANTS"), javascriptGenerator.ORDER_ATOMIC];
};
javascriptGenerator.forBlock["lpf2_mario_rgb_ch"] = function (block) {
  return [block.getFieldValue("MARIORGB"), javascriptGenerator.ORDER_ATOMIC];
};

// Reporter: one driver method, no argument
function lpf2MarioReporter(method) {
  return function (block) {
    const dev = block.getFieldValue("DEVICE");
    return [`(await deviceManager.getDeviceByName("${dev}").${method}())`, javascriptGenerator.ORDER_NONE];
  };
}
javascriptGenerator.forBlock["lpf2_mario_gesture"]      = lpf2MarioReporter("marioGesture");
javascriptGenerator.forBlock["lpf2_mario_barcode"]      = lpf2MarioReporter("marioBarcode");
javascriptGenerator.forBlock["lpf2_mario_last_barcode"] = lpf2MarioReporter("marioLastBarcode");
javascriptGenerator.forBlock["lpf2_mario_color"]        = lpf2MarioReporter("marioColor");
javascriptGenerator.forBlock["lpf2_mario_pants"]        = lpf2MarioReporter("marioPants");

javascriptGenerator.forBlock["lpf2_mario_barcode_new"] = function (block) {
  const dev = block.getFieldValue("DEVICE");
  // === true: an optional figure that is absent returns a stand-in (truthy)
  return [`((await deviceManager.getDeviceByName("${dev}").marioNewBarcode()) === true)`, javascriptGenerator.ORDER_NONE];
};

javascriptGenerator.forBlock["lpf2_mario_color_check"] = function (block) {
  const dev = block.getFieldValue("DEVICE");
  const color = javascriptGenerator.valueToCode(block, "COLOR", javascriptGenerator.ORDER_NONE) || "0";
  const d = `deviceManager.getDeviceByName("${dev}")`;
  // === true: an optional figure that is absent returns a stand-in (truthy)
  if (block.getFieldValue("WHEN") === "WAS")
    return [`((await ${d}.marioColorWas(${color})) === true)`, javascriptGenerator.ORDER_NONE];
  return [`((await ${d}.marioColor()) == (${color}) && !${d}.isAbsent)`, javascriptGenerator.ORDER_NONE];
};

javascriptGenerator.forBlock["lpf2_mario_gesture_check"] = function (block) {
  const dev = block.getFieldValue("DEVICE");
  const g = JSON.stringify(block.getFieldValue("GESTURE") || "LEFT");
  // === true: an optional figure that is absent returns a stand-in (truthy)
  return [`((await deviceManager.getDeviceByName("${dev}").marioGestureWas(${g})) === true)`, javascriptGenerator.ORDER_NONE];
};

javascriptGenerator.forBlock["lpf2_mario_accel"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const axis = javascriptGenerator.valueToCode(block, "AXIS", javascriptGenerator.ORDER_NONE) || "0";
  return [`((await deviceManager.getDeviceByName("${dev}").marioAccel())?.[${axis}] ?? 0)`, javascriptGenerator.ORDER_NONE];
};

javascriptGenerator.forBlock["lpf2_mario_rgb"] = function (block) {
  const dev = block.getFieldValue("DEVICE");
  const ch  = javascriptGenerator.valueToCode(block, "CH", javascriptGenerator.ORDER_NONE) || "0";
  return [`((await deviceManager.getDeviceByName("${dev}").marioRGB())?.[${ch}] ?? 0)`, javascriptGenerator.ORDER_NONE];
};



// ---------------- SPIKE (LegoSpike3) GENERATORS ------------------

javascriptGenerator.forBlock["spike_ports"] = function (block) {
  const code = block.getFieldValue("SPIKEPORTS");
  return [`"${code}"`, javascriptGenerator.ORDER_ATOMIC];
};

javascriptGenerator.forBlock["spike_stopmode"] = function (block) {
  const code = block.getFieldValue("SPIKESTOP");
  return [code, javascriptGenerator.ORDER_ATOMIC];
};

javascriptGenerator.forBlock["spike_direction"] = function (block) {
  const code = block.getFieldValue("SPIKEDIR");
  return [code, javascriptGenerator.ORDER_ATOMIC];
};

javascriptGenerator.forBlock["spike_axis"] = function (block) {
  const code = block.getFieldValue("SPIKEAXIS");
  return [code, javascriptGenerator.ORDER_ATOMIC];
};

javascriptGenerator.forBlock["spike_tiltaxis"] = function (block) {
  const code = block.getFieldValue("SPIKETILT");
  return [code, javascriptGenerator.ORDER_ATOMIC];
};

javascriptGenerator.forBlock["spike_colors"] = function (block) {
  const code = block.getFieldValue("SPIKECOLOR");
  return [code, javascriptGenerator.ORDER_ATOMIC];
};

javascriptGenerator.forBlock["lego_text_multiline"] = function (block) {
  const text = block.getFieldValue("TEXT") || "";
  return [JSON.stringify(text), javascriptGenerator.ORDER_ATOMIC];
};

javascriptGenerator.forBlock["spike_code"] = function (block) {
  const code = block.getFieldValue("CODE") || "";
  return [JSON.stringify(code), javascriptGenerator.ORDER_ATOMIC];
};

javascriptGenerator.forBlock["spike_get_color"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || '"A"';
  return [
    `(await deviceManager.getDeviceByName("${dev}").getColor(${port}))`,
    javascriptGenerator.ORDER_ATOMIC
  ];
};

javascriptGenerator.forBlock["spike_get_colorname"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || '"A"';
  return [
    `(await deviceManager.getDeviceByName("${dev}").getColorName(${port}))`,
    javascriptGenerator.ORDER_ATOMIC
  ];
};

javascriptGenerator.forBlock["spike_get_reflection"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || '"A"';
  return [
    `(await deviceManager.getDeviceByName("${dev}").getReflection(${port}))`,
    javascriptGenerator.ORDER_ATOMIC
  ];
};

javascriptGenerator.forBlock["spike_get_rgb"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || '"A"';
  return [
    `(await deviceManager.getDeviceByName("${dev}").getColorRGB(${port}))[${block.getFieldValue("CHANNEL")}]`,
    javascriptGenerator.ORDER_ATOMIC
  ];
};

javascriptGenerator.forBlock["spike_get_distance"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || '"A"';
  return [
    `(await deviceManager.getDeviceByName("${dev}").getDistance(${port}))`,
    javascriptGenerator.ORDER_ATOMIC
  ];
};

javascriptGenerator.forBlock["spike_get_force"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || '"A"';
  return [
    `(await deviceManager.getDeviceByName("${dev}").getForce(${port}))`,
    javascriptGenerator.ORDER_ATOMIC
  ];
};

javascriptGenerator.forBlock["spike_force_pressed"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || '"A"';
  return [
    `(await deviceManager.getDeviceByName("${dev}").isForcePressed(${port}))`,
    javascriptGenerator.ORDER_ATOMIC
  ];
};

javascriptGenerator.forBlock["spike_get_rot"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || '"A"';
  return [
    `(await deviceManager.getDeviceByName("${dev}").getRot(${port}))`,
    javascriptGenerator.ORDER_ATOMIC
  ];
};

javascriptGenerator.forBlock["spike_get_motor"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || '"A"';
  const fn = { ABS: "getAbsPos", SPEED: "getSpeed", POWER: "getPower" }[block.getFieldValue("QTY")] || "getAbsPos";
  return [
    `(await deviceManager.getDeviceByName("${dev}").${fn}(${port}))`,
    javascriptGenerator.ORDER_ATOMIC
  ];
};

javascriptGenerator.forBlock["spike_is_attached"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || '"A"';
  const kind = block.getFieldValue("KIND");
  return [
    `deviceManager.getDeviceByName("${dev}").isAttached(${port}${kind === "ANY" ? "" : `, "${kind}"`})`,
    javascriptGenerator.ORDER_ATOMIC
  ];
};

javascriptGenerator.forBlock["spike_get_tilt"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const axis = javascriptGenerator.valueToCode(block, "AXIS", javascriptGenerator.ORDER_NONE) || "0";
  return [
    `(await deviceManager.getDeviceByName("${dev}").getAngle(${axis}))`,
    javascriptGenerator.ORDER_ATOMIC
  ];
};

javascriptGenerator.forBlock["spike_get_accel"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const axis = javascriptGenerator.valueToCode(block, "AXIS", javascriptGenerator.ORDER_NONE) || "0";
  return [
    `(await deviceManager.getDeviceByName("${dev}").getIMU())[${axis}]`,
    javascriptGenerator.ORDER_ATOMIC
  ];
};

javascriptGenerator.forBlock["spike_get_gyro"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const axis = javascriptGenerator.valueToCode(block, "AXIS", javascriptGenerator.ORDER_NONE) || "0";
  return [
    `(await deviceManager.getDeviceByName("${dev}").getGyro())[${axis}]`,
    javascriptGenerator.ORDER_ATOMIC
  ];
};

javascriptGenerator.forBlock["spike_get_battery"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  return [
    `(await deviceManager.getDeviceByName("${dev}").getBattery())`,
    javascriptGenerator.ORDER_ATOMIC
  ];
};

javascriptGenerator.forBlock["spike_button"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const side = block.getFieldValue("SIDE");
  const mode = block.getFieldValue("MODE");
  return [
    `(await deviceManager.getDeviceByName("${dev}").buttonState("${side}", "${mode}"))`,
    javascriptGenerator.ORDER_ATOMIC
  ];
};

javascriptGenerator.forBlock["spike_helper_upload"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const slot = javascriptGenerator.valueToCode(block, "SLOT", javascriptGenerator.ORDER_NONE) || "19";
  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.uploadMotorHelper({ slot: Number(${slot}) });
}
`;
};

javascriptGenerator.forBlock["spike_helper_stop"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.stopMotorHelper();
}
`;
};

javascriptGenerator.forBlock["spike_mot_power"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || '"A"';
  const pwr = javascriptGenerator.valueToCode(block, "PWR", javascriptGenerator.ORDER_NONE) || "50";
  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.motorPower(${port},${pwr});
}
`;
};

javascriptGenerator.forBlock["spike_mot_speed"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || '"A"';
  const speed = javascriptGenerator.valueToCode(block, "SPEED", javascriptGenerator.ORDER_NONE) || "50";
  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.motorSpeed(${port},${speed});
}
`;
};

javascriptGenerator.forBlock["spike_mot_angle"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || '"A"';
  const angle = javascriptGenerator.valueToCode(block, "ANGLE", javascriptGenerator.ORDER_NONE) || "360";
  const speed = javascriptGenerator.valueToCode(block, "SPEED", javascriptGenerator.ORDER_NONE) || "50";
  const stop = javascriptGenerator.valueToCode(block, "STOP", javascriptGenerator.ORDER_NONE) || "1";
  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.motorAngle(${port},${angle},${speed},{ stop: Number(${stop}), wait: ${block.getFieldValue("WAIT") === "TRUE"} });
}
`;
};

javascriptGenerator.forBlock["spike_mot_time"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || '"A"';
  const time = javascriptGenerator.valueToCode(block, "TIME", javascriptGenerator.ORDER_NONE) || "1000";
  const speed = javascriptGenerator.valueToCode(block, "SPEED", javascriptGenerator.ORDER_NONE) || "50";
  const stop = javascriptGenerator.valueToCode(block, "STOP", javascriptGenerator.ORDER_NONE) || "1";
  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.motorTime(${port},${time},${speed},{ stop: Number(${stop}), wait: ${block.getFieldValue("WAIT") === "TRUE"} });
}
`;
};

javascriptGenerator.forBlock["spike_mot_goto"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || '"A"';
  const pos = javascriptGenerator.valueToCode(block, "POS", javascriptGenerator.ORDER_NONE) || "0";
  const speed = javascriptGenerator.valueToCode(block, "SPEED", javascriptGenerator.ORDER_NONE) || "50";
  const dir = javascriptGenerator.valueToCode(block, "DIR", javascriptGenerator.ORDER_NONE) || "2";
  const stop = javascriptGenerator.valueToCode(block, "STOP", javascriptGenerator.ORDER_NONE) || "2";
  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.motorGoto(${port},${pos},${speed},{ direction: Number(${dir}), stop: Number(${stop}), wait: ${block.getFieldValue("WAIT") === "TRUE"} });
}
`;
};

javascriptGenerator.forBlock["spike_mot_gotorel"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || '"A"';
  const pos = javascriptGenerator.valueToCode(block, "POS", javascriptGenerator.ORDER_NONE) || "0";
  const speed = javascriptGenerator.valueToCode(block, "SPEED", javascriptGenerator.ORDER_NONE) || "50";
  const stop = javascriptGenerator.valueToCode(block, "STOP", javascriptGenerator.ORDER_NONE) || "2";
  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.motorGotoRelative(${port},${pos},${speed},{ stop: Number(${stop}), wait: ${block.getFieldValue("WAIT") === "TRUE"} });
}
`;
};

javascriptGenerator.forBlock["spike_mot_stop"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || '"A"';
  const stop = javascriptGenerator.valueToCode(block, "STOP", javascriptGenerator.ORDER_NONE) || "1";
  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.motorStop(${port},Number(${stop}));
}
`;
};

javascriptGenerator.forBlock["spike_mot_reset"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || '"A"';
  const count = javascriptGenerator.valueToCode(block, "COUNT", javascriptGenerator.ORDER_NONE) || "0";
  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.resetPosition(${port},${count});
}
`;
};

javascriptGenerator.forBlock["spike_mot_stopall"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.stopAllMotors();
}
`;
};

javascriptGenerator.forBlock["spike_mot_accel"] = function (block) {
  const dev   = block.getFieldValue("DEVICE");
  const accel = javascriptGenerator.valueToCode(block, "ACCEL", javascriptGenerator.ORDER_NONE) || "10000";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  dev.motorAccel = Math.max(1, Number(${accel}));
}
`;
};

javascriptGenerator.forBlock["spike_mot_watchdog"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const ms = javascriptGenerator.valueToCode(block, "MS", javascriptGenerator.ORDER_NONE) || "1000";
  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.motorWatchdog(${ms});
}
`;
};

javascriptGenerator.forBlock["spike_matrix_pixel"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const x = javascriptGenerator.valueToCode(block, "X", javascriptGenerator.ORDER_NONE) || "2";
  const y = javascriptGenerator.valueToCode(block, "Y", javascriptGenerator.ORDER_NONE) || "2";
  const bright = javascriptGenerator.valueToCode(block, "BRIGHT", javascriptGenerator.ORDER_NONE) || "100";
  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.matrixPixel(${x},${y},${bright});
}
`;
};

javascriptGenerator.forBlock["spike_matrix_clear"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.matrixClear();
}
`;
};

javascriptGenerator.forBlock["spike_matrix_image"] = function (block) {
  const dev = block.getFieldValue("DEVICE");
  const rows = [0, 1, 2, 3, 4].map(i => String(block.getFieldValue("ROW" + i) || "").padEnd(5, "0").slice(0, 5));
  const values = rows.flatMap(r => r.split("").map(c => Math.round((parseInt(c, 10) || 0) * 100 / 9)));

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.matrixImage([${values.join(",")}]);
}
`;
};

javascriptGenerator.forBlock["spike_matrix_text"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const text = javascriptGenerator.valueToCode(block, "TEXT", javascriptGenerator.ORDER_NONE) || '"Hi"';
  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.matrixText(String(${text}),{ wait: ${block.getFieldValue("WAIT") === "TRUE"} });
}
`;
};

javascriptGenerator.forBlock["spike_beep"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const freq = javascriptGenerator.valueToCode(block, "FREQ", javascriptGenerator.ORDER_NONE) || "880";
  const ms = javascriptGenerator.valueToCode(block, "MS", javascriptGenerator.ORDER_NONE) || "200";
  const vol = javascriptGenerator.valueToCode(block, "VOL", javascriptGenerator.ORDER_NONE) || "50";
  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.beep(${freq},${ms},${vol},{ wait: ${block.getFieldValue("WAIT") === "TRUE"} });
}
`;
};

javascriptGenerator.forBlock["spike_hublight"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const color = javascriptGenerator.valueToCode(block, "COLOR", javascriptGenerator.ORDER_NONE) || "6";
  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.hubLight(${color});
}
`;
};

javascriptGenerator.forBlock["spike_start_slot"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const slot = javascriptGenerator.valueToCode(block, "SLOT", javascriptGenerator.ORDER_NONE) || "0";
  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.startProgram(Number(${slot}));
}
`;
};

javascriptGenerator.forBlock["spike_stop_slot"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const slot = javascriptGenerator.valueToCode(block, "SLOT", javascriptGenerator.ORDER_NONE) || "0";
  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.stopProgram(Number(${slot}));
}
`;
};

javascriptGenerator.forBlock["spike_msg_send"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const msg = javascriptGenerator.valueToCode(block, "MSG", javascriptGenerator.ORDER_NONE) || '"Ping"';
  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.sendMessage(String(${msg}));
}
`;
};

javascriptGenerator.forBlock["spike_msg_available"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  return [
    `(deviceManager.getDeviceByName("${dev}").hasMessage())`,
    javascriptGenerator.ORDER_ATOMIC
  ];
};

javascriptGenerator.forBlock["spike_msg_read"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  return [
    `(deviceManager.getDeviceByName("${dev}").readMessage())`,
    javascriptGenerator.ORDER_ATOMIC
  ];
};

javascriptGenerator.forBlock["spike_msg_wait"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const prefix = javascriptGenerator.valueToCode(block, "PREFIX", javascriptGenerator.ORDER_NONE) || '""';
  const timeout = javascriptGenerator.valueToCode(block, "TIMEOUT", javascriptGenerator.ORDER_NONE) || "5";
  return [
    `(await deviceManager.getDeviceByName("${dev}").waitMessage(String(${prefix}), Number(${timeout}) * 1000))`,
    javascriptGenerator.ORDER_ATOMIC
  ];
};

javascriptGenerator.forBlock["spike_msg_clear"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  dev.clearMessages();
}
`;
};

javascriptGenerator.forBlock["spike_sethubname"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const hubname = javascriptGenerator.valueToCode(block, "HUBNAME", javascriptGenerator.ORDER_NONE) || '"MySpike"';
  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.setHubName(${hubname});
}
`;
};

javascriptGenerator.forBlock["spike_upload_program"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const slot = javascriptGenerator.valueToCode(block, "SLOT", javascriptGenerator.ORDER_NONE) || "1";
  const code = javascriptGenerator.valueToCode(block, "CODE", javascriptGenerator.ORDER_NONE) || '""';
  const start = block.getFieldValue("START") === "TRUE";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.uploadProgram(String(${code}), { slot: Number(${slot}), start: ${start} });
}
`;
};

javascriptGenerator.forBlock["spike_program_running"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  return [
    `(deviceManager.getDeviceByName("${dev}").programRunning === true)`,
    javascriptGenerator.ORDER_ATOMIC
  ];
};

javascriptGenerator.forBlock["spike_helper_ready"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  return [
    `(deviceManager.getDeviceByName("${dev}").helperReady === true)`,
    javascriptGenerator.ORDER_ATOMIC
  ];
};

javascriptGenerator.forBlock["spike_set_interval"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const ms = javascriptGenerator.valueToCode(block, "MS", javascriptGenerator.ORDER_NONE) || "50";
  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.setNotificationInterval(Number(${ms}));
}
`;
};


// ---------------- LEGO WeDo 2.0 GENERATORS ------------------

// ---------------- WeDo 2.0 Ports ----------------
javascriptGenerator.forBlock["wedo2_ports"] = function (block) {
  // Get the numerical value mapped to the selected letter
  var code = block.getFieldValue('WEDO2PORTS');
  // Order.ATOMIC ensures the value is treated as a single unit in math expressions
  return [`"${code}"`, Blockly.JavaScript.ORDER_ATOMIC];

};

javascriptGenerator.forBlock["wedo2_get_distance"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "1";

  return [
    `await deviceManager.getDeviceByName("${dev}").getDistance(${port})`, 
    javascriptGenerator.ORDER_NONE
  ];
};

javascriptGenerator.forBlock["wedo2_get_tilt"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "1";
  const axis = block.getFieldValue("AXIS") || "x";  // <-- IMPORTANT: read field directly

  return [
    `(await deviceManager.getDeviceByName("${dev}").getTilt(${port})).${axis}`,
    javascriptGenerator.ORDER_NONE
  ];
};


javascriptGenerator.forBlock["wedo2_isButtonPressed"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  return [
    `await deviceManager.getDeviceByName("${dev}").isButtonPressed()`,
    javascriptGenerator.ORDER_NONE
  ];
};

javascriptGenerator.forBlock["wedo2_mot_power"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "1";
  const pwr  = javascriptGenerator.valueToCode(block, "PWR",  javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.motorPower(${port},${pwr});
}
`;
};

javascriptGenerator.forBlock["wedo2_mot_stop"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "1";
  const brake  = javascriptGenerator.valueToCode(block, "BRAKE",  javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.motorStop(${port},${brake});
}
`;
};

javascriptGenerator.forBlock["wedo2_mot_time"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORT", javascriptGenerator.ORDER_NONE) || "1";
  const time = javascriptGenerator.valueToCode(block, "TIME", javascriptGenerator.ORDER_NONE) || "1000";
  const power = javascriptGenerator.valueToCode(block, "POWER", javascriptGenerator.ORDER_NONE) || "50";
  const brake = javascriptGenerator.valueToCode(block, "BRAKE", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.motorTime(${port}, ${power}, ${time}, ${brake}, { wait: ${block.getFieldValue("WAIT") !== "FALSE"} });
}
`;
};

javascriptGenerator.forBlock["wedo2_led"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const color = javascriptGenerator.valueToCode(block, "COLOR", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.ledRGB(${color});
}
`;
};


// ---------------- LEGO ToyPad Generators ----------------

javascriptGenerator.forBlock["tpad_region"] = function (block) {
  // Get the numerical value mapped to the selected letter
  var code = block.getFieldValue('TPADREGION');
  // Order.ATOMIC ensures the value is treated as a single unit in math expressions
  return [code, Blockly.JavaScript.ORDER_ATOMIC];
};

javascriptGenerator.forBlock["tpad_regionled"] = function (block) {
  // Get the numerical value mapped to the selected letter
  var code = block.getFieldValue('TPADREGIONLED');
  // Order.ATOMIC ensures the value is treated as a single unit in math expressions
  return [code, Blockly.JavaScript.ORDER_ATOMIC];
};

javascriptGenerator.forBlock["tpad_get_taghex"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  //const region = block.getFieldValue("REGION") || "1";  // <-- IMPORTANT: read field directly
  const region = javascriptGenerator.valueToCode(block, "REGION", javascriptGenerator.ORDER_NONE) || "1";

  return [
    `(await deviceManager.getDeviceByName("${dev}").getTagHex(${region}))`,
    javascriptGenerator.ORDER_NONE
  ];
};

javascriptGenerator.forBlock["tpad_set_led"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  //const region = block.getFieldValue("REGION") || "0";  // <-- IMPORTANT: read field directly
  const region = javascriptGenerator.valueToCode(block, "REGION", javascriptGenerator.ORDER_NONE) || "0";
  const colorR = javascriptGenerator.valueToCode(block, "ColorR", javascriptGenerator.ORDER_NONE) || "0";
  const colorG = javascriptGenerator.valueToCode(block, "ColorG", javascriptGenerator.ORDER_NONE) || "0";
  const colorB = javascriptGenerator.valueToCode(block, "ColorB", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.setLED(${region}, ${colorR}, ${colorG}, ${colorB});
}
`;
};

javascriptGenerator.forBlock["tpad_set_led_cp"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const region = javascriptGenerator.valueToCode(block, "REGION", javascriptGenerator.ORDER_NONE) || "0";
  // Get the hex string from the color field (e.g. "#ff0000")
  const hexColor = block.getFieldValue("COLOR");

  // Helper to convert hex to RGB
  const r = parseInt(hexColor.substring(1, 3), 16);
  const g = parseInt(hexColor.substring(3, 5), 16);
  const b = parseInt(hexColor.substring(5, 7), 16);

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.setLED(${region}, ${r}, ${g}, ${b});
}
`;
};

javascriptGenerator.forBlock["tpad_set_led_sliders"] = function (block) {
  const dev = block.getFieldValue("DEVICE");
  const region = javascriptGenerator.valueToCode(block, "REGION", javascriptGenerator.ORDER_NONE) || "0";
  
  const val = block.getFieldValue("RGB_VALUE");
  
  let r, g, b;
  if (typeof val === 'string') {
    // Standard case: "255,255,255"
    const parts = val.split(',');
    r = parts[0]; g = parts[1]; b = parts[2];
  } else if (val && typeof val === 'object') {
    // Blockly v12 State object case: {r: 255, g: 255, b: 255}
    r = val.r; g = val.g; b = val.b;
  } else {
    r = 255; g = 255; b = 255;
  }
  
  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.setLED(${region}, ${r}, ${g}, ${b});
}
`;
};

javascriptGenerator.forBlock["tpad_set_leds_sliders"] = function (block) {
  const dev = block.getFieldValue("DEVICE");
  
  const val_c = block.getFieldValue("RGB_VALUE_C");
  const val_l = block.getFieldValue("RGB_VALUE_L");
  const val_r = block.getFieldValue("RGB_VALUE_R");
  
  let rc, gc, bc, rl, gl, bl, rr, gr, br;
  if (typeof val_c === 'string') {
    // Standard case: "255,255,255"
    const parts = val_c.split(',');
    rc = parts[0]; gc = parts[1]; bc = parts[2];
  } else if (val_c && typeof val_c === 'object') {
    // Blockly v12 State object case: {r: 255, g: 255, b: 255}
    rc = val_c.r; gc = val_c.g; bc = val_c.b;
  } else {
    rc = 255; gc = 0; bc = 0;
  }

  if (typeof val_l === 'string') {
    // Standard case: "255,255,255"
    const parts = val_l.split(',');
    rl = parts[0]; gl = parts[1]; bl = parts[2];
  } else if (val_l && typeof val_l === 'object') {
    // Blockly v12 State object case: {r: 255, g: 255, b: 255}
    rl = val_l.r; gl = val_l.g; bl = val_l.b;
  } else {
    rl = 255; gl = 0; bl = 0;
  }

  if (typeof val_r === 'string') {
    // Standard case: "255,255,255"
    const parts = val_r.split(',');
    rr = parts[0]; gr = parts[1]; br = parts[2];
  } else if (val_r && typeof val_r === 'object') {
    // Blockly v12 State object case: {r: 255, g: 255, b: 255}
    rr = val_r.r; gr = val_r.g; br = val_r.b;
  } else {
    rr = 255; gr = 0; br = 0;
  }

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.setLEDS(${rc}, ${gc}, ${bc}, ${rl}, ${gl}, ${bl}, ${rr}, ${gr}, ${br});
}
`;
};

javascriptGenerator.forBlock["tpad_led_off"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  //const region = block.getFieldValue("REGION") || "0";  // <-- IMPORTANT: read field directly
  const region = javascriptGenerator.valueToCode(block, "REGION", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.setLED(${region}, 0, 0, 0);
}
`;
};

javascriptGenerator.forBlock["tpad_flash_led"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  //const region = block.getFieldValue("REGION") || "0";  // <-- IMPORTANT: read field directly
  const region = javascriptGenerator.valueToCode(block, "REGION", javascriptGenerator.ORDER_NONE) || "0";
  const colorR = javascriptGenerator.valueToCode(block, "ColorR", javascriptGenerator.ORDER_NONE) || "0";
  const colorG = javascriptGenerator.valueToCode(block, "ColorG", javascriptGenerator.ORDER_NONE) || "0";
  const colorB = javascriptGenerator.valueToCode(block, "ColorB", javascriptGenerator.ORDER_NONE) || "0";
  const t1 = javascriptGenerator.valueToCode(block, "T1", javascriptGenerator.ORDER_NONE) || "10";
  const t2 = javascriptGenerator.valueToCode(block, "T2", javascriptGenerator.ORDER_NONE) || "10";
  const cnt = javascriptGenerator.valueToCode(block, "CNT", javascriptGenerator.ORDER_NONE) || "255";
  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.flashLED(${region}, ${colorR}, ${colorG}, ${colorB}, ${t1}, ${t2}, ${cnt});
}
`;
};

javascriptGenerator.forBlock["tpad_flash_led_sliders"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  //const region = block.getFieldValue("REGION") || "0";  // <-- IMPORTANT: read field directly
  const region = javascriptGenerator.valueToCode(block, "REGION", javascriptGenerator.ORDER_NONE) || "0";
  const t1 = javascriptGenerator.valueToCode(block, "T1", javascriptGenerator.ORDER_NONE) || "10";
  const t2 = javascriptGenerator.valueToCode(block, "T2", javascriptGenerator.ORDER_NONE) || "10";
  const cnt = javascriptGenerator.valueToCode(block, "CNT", javascriptGenerator.ORDER_NONE) || "255";
  
  const val = block.getFieldValue("RGB_VALUE");
  
  let r, g, b;
  if (typeof val === 'string') {
    // Standard case: "255,255,255"
    const parts = val.split(',');
    r = parts[0]; g = parts[1]; b = parts[2];
  } else if (val && typeof val === 'object') {
    // Blockly v12 State object case: {r: 255, g: 255, b: 255}
    r = val.r; g = val.g; b = val.b;
  } else {
    r = 255; g = 255; b = 255;
  }
  
  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.flashLED(${region}, ${r}, ${g}, ${b}, ${t1}, ${t2}, ${cnt});
}
`;
};

javascriptGenerator.forBlock["tpad_flash_leds_sliders"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");

  const t1_c = javascriptGenerator.valueToCode(block, "T1_C", javascriptGenerator.ORDER_NONE) || "10";
  const t2_c = javascriptGenerator.valueToCode(block, "T2_C", javascriptGenerator.ORDER_NONE) || "10";
  const cnt_c = javascriptGenerator.valueToCode(block, "CNT_C", javascriptGenerator.ORDER_NONE) || "255";  
  const val_c = block.getFieldValue("RGB_VALUE_C");

  const t1_l = javascriptGenerator.valueToCode(block, "T1_L", javascriptGenerator.ORDER_NONE) || "10";
  const t2_l = javascriptGenerator.valueToCode(block, "T2_L", javascriptGenerator.ORDER_NONE) || "10";
  const cnt_l = javascriptGenerator.valueToCode(block, "CNT_L", javascriptGenerator.ORDER_NONE) || "255";
  const val_l = block.getFieldValue("RGB_VALUE_L");

  const t1_r = javascriptGenerator.valueToCode(block, "T1_R", javascriptGenerator.ORDER_NONE) || "10";
  const t2_r = javascriptGenerator.valueToCode(block, "T2_R", javascriptGenerator.ORDER_NONE) || "10";
  const cnt_r = javascriptGenerator.valueToCode(block, "CNT_R", javascriptGenerator.ORDER_NONE) || "255";
  const val_r = block.getFieldValue("RGB_VALUE_R");
  
  let rc, gc, bc;
  if (typeof val_c === 'string') {
    // Standard case: "255,255,255"
    const parts = val_c.split(',');
    rc = parts[0]; gc = parts[1]; bc = parts[2];
  } else if (val_c && typeof val_c === 'object') {
    // Blockly v12 State object case: {r: 255, g: 255, b: 255}
    rc = val_c.r; gc = val_c.g; bc = val_c.b;
  } else {
    rc = 255; gc = 255; bc = 255;
  }

  
  let rl, gl, bl;
  if (typeof val_l === 'string') {
    // Standard case: "255,255,255"
    const parts = val_l.split(',');
    rl = parts[0]; gl = parts[1]; bl = parts[2];
  } else if (val_l && typeof val_l === 'object') {
    // Blockly v12 State object case: {r: 255, g: 255, b: 255}
    rl = val_l.r; gl = val_l.g; bl = val_l.b;
  } else {
    rl = 255; gl = 255; bl = 255;
  }

    let rr, gr, br;
  if (typeof val_r === 'string') {
    // Standard case: "255,255,255"
    const parts = val_r.split(',');
    rr = parts[0]; gr = parts[1]; br = parts[2];
  } else if (val_r && typeof val_r === 'object') {
    // Blockly v12 State object case: {r: 255, g: 255, b: 255}
    rr = val_r.r; gr = val_r.g; br = val_r.b;
  } else {
    rr = 255; gr = 255; br = 255;
  }
  
  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.flashLEDS(${rc}, ${gc}, ${bc}, ${t1_l}, ${t2_l}, ${cnt_l}, ${rl}, ${gl}, ${bl}, ${t1_l}, ${t2_l}, ${cnt_l}, ${rr}, ${gr}, ${br}, ${t1_r}, ${t2_r}, ${cnt_r});
}
`;
};

javascriptGenerator.forBlock["tpad_fade_led"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  //const region = block.getFieldValue("REGION") || "0";  // <-- IMPORTANT: read field directly
  const region = javascriptGenerator.valueToCode(block, "REGION", javascriptGenerator.ORDER_NONE) || "0";
  const colorR = javascriptGenerator.valueToCode(block, "ColorR", javascriptGenerator.ORDER_NONE) || "0";
  const colorG = javascriptGenerator.valueToCode(block, "ColorG", javascriptGenerator.ORDER_NONE) || "0";
  const colorB = javascriptGenerator.valueToCode(block, "ColorB", javascriptGenerator.ORDER_NONE) || "0";
  const t1 = javascriptGenerator.valueToCode(block, "T1", javascriptGenerator.ORDER_NONE) || "10";
  const cnt = javascriptGenerator.valueToCode(block, "CNT", javascriptGenerator.ORDER_NONE) || "0";
  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.fadeLED(${region}, ${colorR}, ${colorG}, ${colorB}, ${t1}, ${cnt});
}
`;
};

javascriptGenerator.forBlock["tpad_fade_led_sliders"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  //const region = block.getFieldValue("REGION") || "0";  // <-- IMPORTANT: read field directly
  const region = javascriptGenerator.valueToCode(block, "REGION", javascriptGenerator.ORDER_NONE) || "0";
  const t1 = javascriptGenerator.valueToCode(block, "T1", javascriptGenerator.ORDER_NONE) || "10";
  const cnt = javascriptGenerator.valueToCode(block, "CNT", javascriptGenerator.ORDER_NONE) || "0";
  
  const val = block.getFieldValue("RGB_VALUE");
  
  let r, g, b;
  if (typeof val === 'string') {
    // Standard case: "255,255,255"
    const parts = val.split(',');
    r = parts[0]; g = parts[1]; b = parts[2];
  } else if (val && typeof val === 'object') {
    // Blockly v12 State object case: {r: 255, g: 255, b: 255}
    r = val.r; g = val.g; b = val.b;
  } else {
    r = 255; g = 255; b = 255;
  }
  
  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.fadeLED(${region}, ${r}, ${g}, ${b}, ${t1}, ${cnt});
}
`;
};


javascriptGenerator.forBlock["tpad_fade_leds_sliders"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");

  const t1_c = javascriptGenerator.valueToCode(block, "T1_C", javascriptGenerator.ORDER_NONE) || "10";
  const cnt_c = javascriptGenerator.valueToCode(block, "CNT_C", javascriptGenerator.ORDER_NONE) || "255";  
  const val_c = block.getFieldValue("RGB_VALUE_C");

  const t1_l = javascriptGenerator.valueToCode(block, "T1_L", javascriptGenerator.ORDER_NONE) || "10";
  const cnt_l = javascriptGenerator.valueToCode(block, "CNT_L", javascriptGenerator.ORDER_NONE) || "255";
  const val_l = block.getFieldValue("RGB_VALUE_L");

  const t1_r = javascriptGenerator.valueToCode(block, "T1_R", javascriptGenerator.ORDER_NONE) || "10";
  const cnt_r = javascriptGenerator.valueToCode(block, "CNT_R", javascriptGenerator.ORDER_NONE) || "255";
  const val_r = block.getFieldValue("RGB_VALUE_R");
  
  let rc, gc, bc;
  if (typeof val_c === 'string') {
    // Standard case: "255,255,255"
    const parts = val_c.split(',');
    rc = parts[0]; gc = parts[1]; bc = parts[2];
  } else if (val_c && typeof val_c === 'object') {
    // Blockly v12 State object case: {r: 255, g: 255, b: 255}
    rc = val_c.r; gc = val_c.g; bc = val_c.b;
  } else {
    rc = 255; gc = 255; bc = 255;
  }

  
  let rl, gl, bl;
  if (typeof val_l === 'string') {
    // Standard case: "255,255,255"
    const parts = val_l.split(',');
    rl = parts[0]; gl = parts[1]; bl = parts[2];
  } else if (val_l && typeof val_l === 'object') {
    // Blockly v12 State object case: {r: 255, g: 255, b: 255}
    rl = val_l.r; gl = val_l.g; bl = val_l.b;
  } else {
    rl = 255; gl = 255; bl = 255;
  }

    let rr, gr, br;
  if (typeof val_r === 'string') {
    // Standard case: "255,255,255"
    const parts = val_r.split(',');
    rr = parts[0]; gr = parts[1]; br = parts[2];
  } else if (val_r && typeof val_r === 'object') {
    // Blockly v12 State object case: {r: 255, g: 255, b: 255}
    rr = val_r.r; gr = val_r.g; br = val_r.b;
  } else {
    rr = 255; gr = 255; br = 255;
  }
  
  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.fadeLEDS(${rc}, ${gc}, ${bc}, ${t1_c}, ${cnt_c}, ${rl}, ${gl}, ${bl}, ${t1_l}, ${cnt_l}, ${rr}, ${gr}, ${br}, ${t1_r}, ${cnt_r});
}
`;
};


// ---------------- CIRCUIT CUBES GENERATORS ----------------

javascriptGenerator.forBlock["cube_mot_power"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const cube = block.getFieldValue("CUBE");
  const port = block.getFieldValue("PORT");
  const pwr  = javascriptGenerator.valueToCode(block, "PWR",  javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.motorPower(${cube}, ${port}, ${pwr});
}
`;
};

javascriptGenerator.forBlock["cube_stop_all"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const cube = block.getFieldValue("CUBE");

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.motorStopAll(${cube});
}
`;
};

javascriptGenerator.forBlock["cube_assign"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const cube = block.getFieldValue("CUBE");
  const mac  = javascriptGenerator.valueToCode(block, "MAC", javascriptGenerator.ORDER_NONE) || "\"\"";
  const optional = block.getFieldValue("OPTIONAL") === "TRUE";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.connectCubeBlock(${cube}, ${mac}, ${optional});
}
`;
};

javascriptGenerator.forBlock["cube_connected"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const cube = block.getFieldValue("CUBE");
  // === true: a missing optional gateway is a stand-in that answers 0
  return [`((await deviceManager.getDeviceByName("${dev}").isCubeConnected(${cube})) === true)`, javascriptGenerator.ORDER_ATOMIC];
};

javascriptGenerator.forBlock["cube_scan"] = function (block) {
  const dev    = block.getFieldValue("DEVICE");

  const code =
    `(await deviceManager.getDeviceByName("${dev}").scanForMacList(5))`;

  return [code, javascriptGenerator.ORDER_NONE];
};




// ---------------- ESP32io GENERATORS ----------------

function esp32ioValue(block, name, fallback) {
  return javascriptGenerator.valueToCode(block, name, javascriptGenerator.ORDER_NONE) || fallback;
}

// Statement wrapper shared by all ESP32io statement blocks: `call` uses `dev`
function esp32ioStatement(block, call) {
  const dev = block.getFieldValue("DEVICE");
  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await ${call};
}
`;
}

function esp32ioReporter(block, call) {
  const dev = block.getFieldValue("DEVICE");
  return [`deviceManager.getDeviceByName("${dev}").${call}`, javascriptGenerator.ORDER_ATOMIC];
}

for (const type of ["esp32io_pin", "esp32io_pin_out", "esp32io_pin_adc", "esp32io_pin_dac"]) {
  javascriptGenerator.forBlock[type] = function (block) {
    return [block.getFieldValue("ESPPIN"), javascriptGenerator.ORDER_ATOMIC];
  };
}

// Config
javascriptGenerator.forBlock["esp32io_cfg_input"] = function (block) {
  const pin = esp32ioValue(block, "PIN", "4");
  return esp32ioStatement(block, `dev.configInput(${pin}, "${block.getFieldValue("PRESET")}")`);
};

javascriptGenerator.forBlock["esp32io_cfg_din"] = function (block) {
  const pin = esp32ioValue(block, "PIN", "4");
  const debounce = esp32ioValue(block, "DEBOUNCE", "10");
  return esp32ioStatement(block,
    `dev.configDigitalIn(${pin}, { pull: "${block.getFieldValue("PULL")}", active: "${block.getFieldValue("ACTIVE")}", debounce: Number(${debounce}) })`);
};

javascriptGenerator.forBlock["esp32io_cfg_ain"] = function (block) {
  return esp32ioStatement(block, `dev.configAnalogIn(${esp32ioValue(block, "PIN", "34")})`);
};

javascriptGenerator.forBlock["esp32io_cfg_dout"] = function (block) {
  const pin = esp32ioValue(block, "PIN", "13");
  return esp32ioStatement(block, `dev.configDigitalOut(${pin}, ${block.getFieldValue("INVERT") === "1"})`);
};

javascriptGenerator.forBlock["esp32io_cfg_pwm"] = function (block) {
  const pin = esp32ioValue(block, "PIN", "13");
  const freq = esp32ioValue(block, "FREQ", "1000");
  return esp32ioStatement(block, `dev.configPWM(${pin}, Number(${freq}))`);
};

javascriptGenerator.forBlock["esp32io_cfg_dac"] = function (block) {
  return esp32ioStatement(block, `dev.configDAC(${esp32ioValue(block, "PIN", "25")})`);
};

javascriptGenerator.forBlock["esp32io_cfg_servo"] = function (block) {
  const pin = esp32ioValue(block, "PIN", "14");
  return esp32ioStatement(block, `dev.configServo(${pin}, ${block.getFieldValue("TYPE")})`);
};

javascriptGenerator.forBlock["esp32io_cfg_hb2"] = function (block) {
  const in1 = esp32ioValue(block, "IN1", "16");
  const in2 = esp32ioValue(block, "IN2", "17");
  return esp32ioStatement(block, `dev.configHBridge("${block.getFieldValue("BOARD")}", ${in1}, ${in2})`);
};

javascriptGenerator.forBlock["esp32io_cfg_hb3"] = function (block) {
  const en = esp32ioValue(block, "EN", "25");
  const in1 = esp32ioValue(block, "IN1", "26");
  const in2 = esp32ioValue(block, "IN2", "27");
  return esp32ioStatement(block, `dev.configHBridge("${block.getFieldValue("BOARD")}", ${en}, ${in1}, ${in2})`);
};

javascriptGenerator.forBlock["esp32io_cfg_enc"] = function (block) {
  const a = esp32ioValue(block, "A", "18");
  const b = esp32ioValue(block, "B", "19");
  const ppr = esp32ioValue(block, "PPR", "7");
  const gear = esp32ioValue(block, "GEAR", "1");
  const reverse = block.getFieldValue("REVERSE") === "TRUE";
  return esp32ioStatement(block,
    `dev.configEncoder(${a}, ${b}, { mode: "${block.getFieldValue("MODE")}", ppr: Number(${ppr}), gear: Number(${gear}), reverse: ${reverse} })`);
};

// Input
javascriptGenerator.forBlock["esp32io_get_digital"] = function (block) {
  return esp32ioReporter(block, `getDigital(${esp32ioValue(block, "PIN", "4")})`);
};

javascriptGenerator.forBlock["esp32io_get_analog"] = function (block) {
  const fn = { raw: "getAnalog", pct: "getAnalogPercent", volts: "getAnalogVolts" }[block.getFieldValue("UNIT")] || "getAnalog";
  return esp32ioReporter(block, `${fn}(${esp32ioValue(block, "PIN", "34")})`);
};

javascriptGenerator.forBlock["esp32io_get_encoder"] = function (block) {
  const fn = { count: "getCount", deg: "getRot", turns: "getRotations" }[block.getFieldValue("UNIT")] || "getCount";
  return esp32ioReporter(block, `${fn}(${esp32ioValue(block, "PIN", "18")})`);
};

javascriptGenerator.forBlock["esp32io_set_encoder"] = function (block) {
  const pin = esp32ioValue(block, "PIN", "18");
  const value = esp32ioValue(block, "VALUE", "0");
  const fn = block.getFieldValue("UNIT") === "deg" ? "resetPosition" : "resetCount";
  return esp32ioStatement(block, `dev.${fn}(${pin}, Number(${value}))`);
};

javascriptGenerator.forBlock["esp32io_wait_digital"] = function (block) {
  const pin = esp32ioValue(block, "PIN", "4");
  // waitFor returns early on STOP: the shouldStop() of the next block ends the program
  return esp32ioStatement(block, `dev.waitFor(${pin}, ${block.getFieldValue("STATE")})`);
};

// Output
javascriptGenerator.forBlock["esp32io_dout_set"] = function (block) {
  const pin = esp32ioValue(block, "PIN", "13");
  return esp32ioStatement(block, `dev.digitalWrite(${pin}, ${block.getFieldValue("STATE") === "1"})`);
};

javascriptGenerator.forBlock["esp32io_pwm_set"] = function (block) {
  return esp32ioStatement(block, `dev.pwmWrite(${esp32ioValue(block, "PIN", "13")}, ${esp32ioValue(block, "VALUE", "0")})`);
};

javascriptGenerator.forBlock["esp32io_dac_set"] = function (block) {
  return esp32ioStatement(block, `dev.dacWrite(${esp32ioValue(block, "PIN", "25")}, ${esp32ioValue(block, "VALUE", "0")})`);
};

javascriptGenerator.forBlock["esp32io_servo_angle"] = function (block) {
  return esp32ioStatement(block, `dev.servoAngle(${esp32ioValue(block, "PIN", "14")}, ${esp32ioValue(block, "VALUE", "90")})`);
};

javascriptGenerator.forBlock["esp32io_servo_speed"] = function (block) {
  return esp32ioStatement(block, `dev.servoSpeed(${esp32ioValue(block, "PIN", "14")}, ${esp32ioValue(block, "VALUE", "0")})`);
};

javascriptGenerator.forBlock["esp32io_mot_power"] = function (block) {
  return esp32ioStatement(block, `dev.motorPower(${esp32ioValue(block, "PIN", "16")}, ${esp32ioValue(block, "PWR", "0")})`);
};

javascriptGenerator.forBlock["esp32io_mot_stop"] = function (block) {
  const pin = esp32ioValue(block, "PIN", "16");
  const mode = { "0": "false", "1": "true", "2": '"hold"' }[block.getFieldValue("MODE")] || "false";
  return esp32ioStatement(block, `dev.motorStop(${pin}, ${mode})`);
};

// Closed-loop motors (H-bridge + encoder): the motor is its H-bridge port
function esp32ioMotorOpts(block) {
  return `{ stop: "${block.getFieldValue("STOP")}", wait: ${block.getFieldValue("WAIT") === "TRUE"} }`;
}

javascriptGenerator.forBlock["esp32io_mot_link"] = function (block) {
  return esp32ioStatement(block, `dev.linkMotor(${esp32ioValue(block, "MOTOR", "16")}, ${esp32ioValue(block, "ENC", "18")})`);
};

javascriptGenerator.forBlock["esp32io_cfg_step4"] = function (block) {
  const pins = ["IN1", "IN2", "IN3", "IN4"].map((n, i) => esp32ioValue(block, n, String(16 + i)));
  const spt = esp32ioValue(block, "SPT", "2048");
  const rpm = esp32ioValue(block, "RPM", "12");
  const rev = block.getFieldValue("REVERSE") === "TRUE";
  return esp32ioStatement(block, `dev.configStepper(${pins.join(", ")}, ` +
    `{ mode: "${block.getFieldValue("MODE")}", stepsPerTurn: Number(${spt}), rpm: Number(${rpm}), reverse: ${rev} })`);
};

javascriptGenerator.forBlock["esp32io_cfg_stepdir"] = function (block) {
  const step = esp32ioValue(block, "STEP", "25");
  const dir = esp32ioValue(block, "DIR", "26");
  const en = block.getFieldValue("EN");
  const spt = esp32ioValue(block, "SPT", "200");
  const rpm = esp32ioValue(block, "RPM", "60");
  const rev = block.getFieldValue("REVERSE") === "TRUE";
  return esp32ioStatement(block, `dev.configStepperDriver(${step}, ${dir}, { en: ${en === "NONE" ? "null" : en}, ` +
    `stepsPerTurn: Number(${spt}), microsteps: ${Number(block.getFieldValue("MICRO")) || 1}, rpm: Number(${rpm}), reverse: ${rev} })`);
};

javascriptGenerator.forBlock["esp32io_mot_calibrate"] = function (block) {
  return esp32ioStatement(block, `dev.calibrateMotor(${esp32ioValue(block, "MOTOR", "16")})`);
};

javascriptGenerator.forBlock["esp32io_mot_profile"] = function (block) {
  const m = esp32ioValue(block, "MOTOR", "16");
  const rpm = esp32ioValue(block, "RPM", "120");
  const minPwr = esp32ioValue(block, "MINPWR", "15");
  const startPwr = esp32ioValue(block, "STARTPWR", "20");
  const resp = esp32ioValue(block, "RESP", "45");
  return esp32ioStatement(block, `dev.setMotorCalibration(${m}, { direction: ${block.getFieldValue("DIR") === "-1" ? -1 : 1}, ` +
    `topRpm: Number(${rpm}), minPower: Number(${minPwr}), startPower: Number(${startPwr}), responseMs: Number(${resp}) }, false)`);
};

javascriptGenerator.forBlock["esp32io_mot_speed"] = function (block) {
  return esp32ioStatement(block, `dev.motorSpeed(${esp32ioValue(block, "MOTOR", "16")}, Number(${esp32ioValue(block, "SPEED", "0")}))`);
};

javascriptGenerator.forBlock["esp32io_mot_angle"] = function (block) {
  const m = esp32ioValue(block, "MOTOR", "16");
  const value = esp32ioValue(block, "VALUE", "0");
  const deg = block.getFieldValue("UNIT") === "turns" ? `Number(${value}) * 360` : `Number(${value})`;
  const speed = esp32ioValue(block, "SPEED", "50");
  return esp32ioStatement(block, `dev.motorAngle(${m}, ${deg}, Number(${speed}), ${esp32ioMotorOpts(block)})`);
};

javascriptGenerator.forBlock["esp32io_mot_goto"] = function (block) {
  const m = esp32ioValue(block, "MOTOR", "16");
  const pos = esp32ioValue(block, "POS", "0");
  const speed = esp32ioValue(block, "SPEED", "50");
  return esp32ioStatement(block, `dev.motorGoto(${m}, Number(${pos}), Number(${speed}), ${esp32ioMotorOpts(block)})`);
};

javascriptGenerator.forBlock["esp32io_mot_time"] = function (block) {
  const m = esp32ioValue(block, "MOTOR", "16");
  const secs = esp32ioValue(block, "SECS", "1");
  const speed = esp32ioValue(block, "SPEED", "50");
  return esp32ioStatement(block, `dev.motorTime(${m}, Number(${secs}) * 1000, Number(${speed}), ${esp32ioMotorOpts(block)})`);
};

javascriptGenerator.forBlock["esp32io_mot_wait"] = function (block) {
  // waitMotor returns early on STOP: the shouldStop() of the next block ends the program
  return esp32ioStatement(block, `dev.waitMotor(${esp32ioValue(block, "MOTOR", "16")})`);
};

javascriptGenerator.forBlock["esp32io_mot_set_pos"] = function (block) {
  return esp32ioStatement(block, `dev.motorResetPosition(${esp32ioValue(block, "MOTOR", "16")}, Number(${esp32ioValue(block, "POS", "0")}))`);
};

javascriptGenerator.forBlock["esp32io_mot_position"] = function (block) {
  return esp32ioReporter(block, `motorPosition(${esp32ioValue(block, "MOTOR", "16")})`);
};

javascriptGenerator.forBlock["esp32io_mot_get_speed"] = function (block) {
  const dev = block.getFieldValue("DEVICE");
  return [`(await deviceManager.getDeviceByName("${dev}").getMotorSpeed(${esp32ioValue(block, "MOTOR", "16")}))`, javascriptGenerator.ORDER_ATOMIC];
};

javascriptGenerator.forBlock["esp32io_mot_done"] = function (block) {
  return esp32ioReporter(block, `motorDone(${esp32ioValue(block, "MOTOR", "16")})`);
};

javascriptGenerator.forBlock["esp32io_mot_stalled"] = function (block) {
  return esp32ioReporter(block, `motorStalled(${esp32ioValue(block, "MOTOR", "16")})`);
};

javascriptGenerator.forBlock["esp32io_stop_all"] = function (block) {
  return esp32ioStatement(block, `dev.stopAllMotors()`);
};

// Misc
javascriptGenerator.forBlock["esp32io_reset"] = function (block) {
  return esp32ioStatement(block, `dev.reset()`);
};

javascriptGenerator.forBlock["esp32io_set_name"] = function (block) {
  return esp32ioStatement(block, `dev.setHubName(${esp32ioValue(block, "NAME", '"RobotA"')})`);
};

javascriptGenerator.forBlock["esp32io_watchdog"] = function (block) {
  return esp32ioStatement(block, `dev.setWatchdog(Number(${esp32ioValue(block, "MS", "0")}))`);
};


// ---------------- SBRICK DEVICE GENERATORS ----------------

// ---------------- Lego SBrick/SBrick+ Output Port Letters A, B, C, D = 0, 2, 1, 3 ----------------
javascriptGenerator.forBlock["SB_MotPort"] = function (block) {
  // Get the numerical value mapped to the selected letter
  var code = block.getFieldValue('LETTER');
  // Order.ATOMIC ensures the value is treated as a single unit in math expressions
  return [code, Blockly.JavaScript.ORDER_ATOMIC];
};

// ---------------- Lego SBrick/SBrick+/SBrick Light ADC Channels Letters ----------------
javascriptGenerator.forBlock["SB_AdcChannel"] = function (block) {
  // Get the numerical value mapped to the selected letter
  var code = block.getFieldValue('LETTER');
  // Order.ATOMIC ensures the value is treated as a single unit in math expressions
  return [code, Blockly.JavaScript.ORDER_ATOMIC];
};

// ---------------- Lego SBrick/SBrick+ Direction Numbers Forward, Reverse = 0, 1 ----------------
javascriptGenerator.forBlock["SB_dir"] = function (block) {
  // Get the numerical value mapped to the selected letter
  var code = block.getFieldValue('NUM');
  // Order.ATOMIC ensures the value is treated as a single unit in math expressions
  return [code, Blockly.JavaScript.ORDER_ATOMIC];
};

// ---------------- Lego SBrickLight Port Letters A-H = 0-7 ----------------
javascriptGenerator.forBlock["SB_LightPort"] = function (block) {
  // Get the numerical value mapped to the selected letter
  var code = block.getFieldValue('LETTER');
  // Order.ATOMIC ensures the value is treated as a single unit in math expressions
  return [code, Blockly.JavaScript.ORDER_ATOMIC];
};

javascriptGenerator.forBlock["sbrick_mot_drive"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORTS", javascriptGenerator.ORDER_NONE) || "0";
  const pwr  = javascriptGenerator.valueToCode(block, "PWR",  javascriptGenerator.ORDER_NONE) || "0";
  const dir  = javascriptGenerator.valueToCode(block, "DIR",  javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.motorDrive(${port}, ${dir},${pwr});
}
`;
};

javascriptGenerator.forBlock["sbrick_mot_power"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORTS", javascriptGenerator.ORDER_NONE) || "0";
  const pwr  = javascriptGenerator.valueToCode(block, "PWR",  javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.motorPower(${port}, ${pwr});
}
`;
};

javascriptGenerator.forBlock["sbrick_mot_stop"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORTS", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.motorStop(${port});
}
`;
};

javascriptGenerator.forBlock["sbrick_mot_brake"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORTS", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.motorBrake(${port});
}
`;
};

javascriptGenerator.forBlock["sbrick_stop_all"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.motorStopAll();
}
`;
};

javascriptGenerator.forBlock["sbrick_read_adc"] = function (block) {
  const dev    = block.getFieldValue("DEVICE");
  const channel = javascriptGenerator.valueToCode(block, "CHANNEL", javascriptGenerator.ORDER_NONE) || "0";

  const code = `(await deviceManager.getDeviceByName("${dev}").readAdc(${channel})).adc`;
  return [code, javascriptGenerator.ORDER_NONE];
};

javascriptGenerator.forBlock["sbrick_read_wedo_dist_sensor"] = function (block) {
  const dev    = block.getFieldValue("DEVICE");
  const channel = javascriptGenerator.valueToCode(block, "CHANNEL", javascriptGenerator.ORDER_NONE) || "0";

  const code = `(await deviceManager.getDeviceByName("${dev}").readWedoDistSensor(${channel}))`;
  return [code, javascriptGenerator.ORDER_NONE];
};

javascriptGenerator.forBlock["sbrick_read_wedo_dist_sensor_v2"] = function (block) {
  const dev    = block.getFieldValue("DEVICE");
  const channel = javascriptGenerator.valueToCode(block, "CHANNEL", javascriptGenerator.ORDER_NONE) || "0";

  const code = `(await deviceManager.getDeviceByName("${dev}").readWedoDistSensorV2(${channel}))`;
  return [code, javascriptGenerator.ORDER_NONE];
};

javascriptGenerator.forBlock["sbrick_setup_adc_channels"] = function (block) {
  const devName = block.getFieldValue("DEVICE");

  // Get the CHANNELS input block (lists_create_with)
  const listBlock = block.getInputTargetBlock("CHANNELS");
  const ports = [];

  if (listBlock && listBlock.type === "lists_create_with") {
    // Iterate through ADD0, ADD1, ADD2, ...
    for (let i = 0; i < listBlock.itemCount_; i++) {
      const itemBlock = listBlock.getInputTargetBlock("ADD" + i);
      if (itemBlock) {
        // Use valueToCode on each item (these are simple numbers like 0, 2)
        const code = javascriptGenerator.valueToCode(
          listBlock,
          "ADD" + i,
          javascriptGenerator.ORDER_NONE
        );
        if (code) {
          const n = Number(code);
          if (!isNaN(n)) ports.push(n);
        }
      }
    }
  }

  // Convert ports → ADC channels
  const adc = [];
  for (const p of ports) {
    if (p >= 0 && p <= 3) {
      adc.push(p * 2, p * 2 + 1);
    }
  }

  // Literal JS array: "[0,1,4,5]"
  const adcLiteral = `[${adc.join(",")}]`;

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${devName}");
  if (!dev) throw new Error("Device lost");
  await dev.setupAdcChannels(${adcLiteral});
}
`;
};




javascriptGenerator.forBlock["sbrick_set_light_rgb"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORTS", javascriptGenerator.ORDER_NONE) || "0";
  const r  = javascriptGenerator.valueToCode(block, "R",  javascriptGenerator.ORDER_NONE) || "0";
  const g  = javascriptGenerator.valueToCode(block, "G",  javascriptGenerator.ORDER_NONE) || "0";
  const b  = javascriptGenerator.valueToCode(block, "B",  javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.setLightRGB(${port}, ${r}, ${g}, ${b});
}
`;
};

javascriptGenerator.forBlock["sbrick_set_light_rgb_cp"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORTS", javascriptGenerator.ORDER_NONE) || "0";
  // Get the hex string from the color field (e.g. "#ff0000")
  const hexColor = block.getFieldValue("COLOR");

  // Helper to convert hex to RGB
  const r = parseInt(hexColor.substring(1, 3), 16);
  const g = parseInt(hexColor.substring(3, 5), 16);
  const b = parseInt(hexColor.substring(5, 7), 16);

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.setLightRGB(${port}, ${r}, ${g}, ${b});
}
`;
};

javascriptGenerator.forBlock["sbrick_set_light_rgb_sliders"] = function (block) {
  const dev = block.getFieldValue("DEVICE");
  const port = javascriptGenerator.valueToCode(block, "PORTS", javascriptGenerator.ORDER_NONE) || "0";

  const val = block.getFieldValue("RGB_VALUE");
  
  let r, g, b;
  if (typeof val === 'string') {
    // Standard case: "255,255,255"
    const parts = val.split(',');
    r = parts[0]; g = parts[1]; b = parts[2];
  } else if (val && typeof val === 'object') {
    // Blockly v12 State object case: {r: 255, g: 255, b: 255}
    r = val.r; g = val.g; b = val.b;
  } else {
    r = 255; g = 255; b = 255;
  }
  
  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.setLightRGB(${port}, ${r}, ${g}, ${b});
}
`;
};

javascriptGenerator.forBlock["sbrick_set_light_brightness"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");
  const channel = javascriptGenerator.valueToCode(block, "CHANNEL", javascriptGenerator.ORDER_NONE) || "0";
  const brightness = javascriptGenerator.valueToCode(block, "BRIGHTNESS", javascriptGenerator.ORDER_NONE) || "0";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.setLightBrightness(${channel}, ${brightness});
}
`;
};

javascriptGenerator.forBlock["sbrick_get_name"] = function (block) {
  const dev  = block.getFieldValue("DEVICE");

  return [
    `(await deviceManager.getDeviceByName("${dev}").getDeviceName())`,
    javascriptGenerator.ORDER_NONE
  ];
};

javascriptGenerator.forBlock["sbrick_set_name"] = function (block) {
  const dev = block.getFieldValue("DEVICE");
  const name = javascriptGenerator.valueToCode(block, "SBRICKNAME", javascriptGenerator.ORDER_NONE) || "''";

  return `
{
  shouldStop();
  const dev = deviceManager.getDeviceByName("${dev}");
  if (!dev) throw new Error("Device lost");
  await dev.setDeviceName(${name});
}
`;
};

javascriptGenerator.forBlock["sbrick_get_voltage"] = function (block) {
  const dev    = block.getFieldValue("DEVICE");

  const code = `(await deviceManager.getDeviceByName("${dev}").readVoltage())`;
  return [code, javascriptGenerator.ORDER_NONE];
};





javascriptGenerator.forBlock['lego_button_event'] = function(block) {
  const branch = Blockly.JavaScript.statementToCode(block, 'DO');
  const id = block.id;

  return `
    if (window.BlocklyButtonEvents["${id}"]) {
      window.BlocklyButtonEvents["${id}"] = false;
      ${branch}
    }
  `;
};

javascript.javascriptGenerator.forBlock['display_value'] = function(block, generator) {
  const value = generator.valueToCode(block, 'VALUE', javascript.Order.ATOMIC) || 'null';
  // This generates a function call that your interpreter will handle
  return `updateBlockDisplay('${block.id}', ${value});\n`;
};

// ---------------- COUNTER GENERATORS ----------------
javascriptGenerator.forBlock['counter_block'] = function(block) {
  const rawName = block.getFieldValue('NAME');
  const name = sanitizeCustomName(rawName);
  const dir = javascriptGenerator.valueToCode(block, 'DIR', javascriptGenerator.ORDER_NONE) || "'UP'";
  const preset =
    javascriptGenerator.valueToCode(block, 'PRESET', javascriptGenerator.ORDER_NONE) || '0';
  const trigger =
    javascriptGenerator.valueToCode(block, 'TRIGGER', javascriptGenerator.ORDER_NONE) || 'false';
  
  const autoReset = block.autoReset ? "true" : "false";

  const code = `__counter_step("${name}", ${dir}, ${preset}, ${trigger}, "${block.id}", ${autoReset})`;
  return [code, javascriptGenerator.ORDER_FUNCTION_CALL];
};

javascriptGenerator.forBlock['counter_reset'] = function(block) {
  const rawName = block.getFieldValue('NAME');
  const name = sanitizeCustomName(rawName);
  const code = `__counter_reset("${name}");\n`;
  return code;
};

javascriptGenerator.forBlock['counter_set'] = function(block) {
  const rawName = block.getFieldValue('NAME');
  const name = sanitizeCustomName(rawName);
  const value =
    javascriptGenerator.valueToCode(block, 'VALUE', javascriptGenerator.ORDER_NONE) || '0';
  const code = `__counter_set("${name}", ${value});\n`;
  return code;
};

javascriptGenerator.forBlock['counter_get'] = function(block) {
  const rawName = block.getFieldValue('NAME');
  const name = sanitizeCustomName(rawName);
  const code = `__counter_get("${name}")`;
  return [code, javascriptGenerator.ORDER_FUNCTION_CALL];
};

// ---------------- COUNTER DIRECTION ----------------
javascriptGenerator.forBlock["counter_dir"] = function (block) {
  // Get the numerical value mapped to the selected letter
  var code = block.getFieldValue('COUNTDIR');
  // Order.ATOMIC ensures the value is treated as a single unit in math expressions
  return ["'" + code + "'", javascriptGenerator.ORDER_ATOMIC];
};


javascriptGenerator.forBlock['interactive_value'] = function(block) {
  return [`__interactive_value("${block.id}")`, javascriptGenerator.ORDER_FUNCTION_CALL];
};

javascriptGenerator.forBlock['interactive_slider'] = function(block) {
  return [`__interactive_slider("${block.id}")`, javascriptGenerator.ORDER_FUNCTION_CALL];
};



// ---------------- Bitwise Generators ----------------
//
javascriptGenerator.forBlock['bitwise_operation'] = function(block) {
  const op = block.getFieldValue('OP');

  let order;
  switch (op) {
    case '&': order = javascriptGenerator.ORDER_BITWISE_AND; break;
    case '|': order = javascriptGenerator.ORDER_BITWISE_OR; break;
    case '^': order = javascriptGenerator.ORDER_BITWISE_XOR; break;
    case '<<':
    case '>>': order = javascriptGenerator.ORDER_BITWISE_SHIFT; break;
    default: order = javascriptGenerator.ORDER_NONE;
  }

  const A = javascriptGenerator.valueToCode(block, 'A', order) || '0';
  const B = javascriptGenerator.valueToCode(block, 'B', order) || '0';

  return [`(${A} ${op} ${B})`, order];
};

javascriptGenerator.forBlock['bitwise_not'] = function(block) {
  const A = javascriptGenerator.valueToCode(block, 'A', javascriptGenerator.ORDER_BITWISE_NOT) || '0';
  return [`(~${A})`, javascriptGenerator.ORDER_BITWISE_NOT];
};

javascriptGenerator.forBlock['bitwise_testbit'] = function(block) {
  const bit = javascriptGenerator.valueToCode(block, 'BIT', javascriptGenerator.ORDER_NONE) || '0';
  const A = javascriptGenerator.valueToCode(block, 'A', javascriptGenerator.ORDER_BITWISE_SHIFT) || '0';
  return [`((((${A}) >> (${bit})) & 1) === 1)`, javascriptGenerator.ORDER_LOGICAL_AND];
};

javascriptGenerator.forBlock['bitwise_setbit'] = function(block) {
  const bit = javascriptGenerator.valueToCode(block, 'BIT', javascriptGenerator.ORDER_NONE) || '0';
  const A = javascriptGenerator.valueToCode(block, 'A', javascriptGenerator.ORDER_BITWISE_OR) || '0';
  return [`(${A} | (1 << ${bit}))`, javascriptGenerator.ORDER_BITWISE_OR];
};

javascriptGenerator.forBlock['bitwise_clearbit'] = function(block) {
  const bit = javascriptGenerator.valueToCode(block, 'BIT', javascriptGenerator.ORDER_NONE) || '0';
  const A = javascriptGenerator.valueToCode(block, 'A', javascriptGenerator.ORDER_BITWISE_AND) || '0';
  return [`(${A} & ~(1 << ${bit}))`, javascriptGenerator.ORDER_BITWISE_AND];
};

javascriptGenerator.forBlock['bitwise_togglebit'] = function(block) {
  const bit = javascriptGenerator.valueToCode(block, 'BIT', javascriptGenerator.ORDER_NONE) || '0';
  const A = javascriptGenerator.valueToCode(block, 'A', javascriptGenerator.ORDER_BITWISE_XOR) || '0';
  return [`(${A} ^ (1 << ${bit}))`, javascriptGenerator.ORDER_BITWISE_XOR];
};

javascriptGenerator.forBlock['bitwise_mask'] = function(block) {
  const A = javascriptGenerator.valueToCode(block, 'A', javascriptGenerator.ORDER_BITWISE_AND) || '0';
  const mask = javascriptGenerator.valueToCode(block, 'MASK', javascriptGenerator.ORDER_BITWISE_AND) || '0';
  return [`(${A} & ${mask})`, javascriptGenerator.ORDER_BITWISE_AND];
};

javascriptGenerator.forBlock['bitwise_rotate'] = function(block) {
  const A = javascriptGenerator.valueToCode(block, 'A', javascriptGenerator.ORDER_BITWISE_SHIFT) || '0';
  const bits = javascriptGenerator.valueToCode(block, 'BITS', javascriptGenerator.ORDER_NONE) || '0';
  const dir = block.getFieldValue('DIR');

  if (dir === "LEFT") {
    return [
      `((((${A}) << ${bits}) | ((${A}) >>> (32 - ${bits}))) >>> 0)`,
      javascriptGenerator.ORDER_BITWISE_SHIFT
    ];
  } else {
    return [
      `((((${A}) >>> ${bits}) | ((${A}) << (32 - ${bits}))) >>> 0)`,
      javascriptGenerator.ORDER_BITWISE_SHIFT
    ];
  }
};

javascriptGenerator.forBlock['bitwise_extract'] = function(block) {
  const start = javascriptGenerator.valueToCode(block, 'START', javascriptGenerator.ORDER_NONE) || '0';
  const end = javascriptGenerator.valueToCode(block, 'END', javascriptGenerator.ORDER_NONE) || '0';
  const A = javascriptGenerator.valueToCode(block, 'A', javascriptGenerator.ORDER_BITWISE_SHIFT) || '0';

  return [
    `(((${A}) >> ${start}) & ((1 << (${end} - ${start} + 1)) - 1))`,
    javascriptGenerator.ORDER_BITWISE_SHIFT
  ];
};


//-------------- Format number to Decimal, Hexadecimal, Binary ----------------
javascriptGenerator.forBlock['format_number'] = function(block) {
  const value = javascriptGenerator.valueToCode(block, 'VALUE', javascriptGenerator.ORDER_NONE) || '0';
  const radix = block.getFieldValue('RADIX');

  let code;
  switch (radix) {
    case "HEX":
      code = `("0x" + (${value}).toString(16))`;
      break;
    case "BIN":
      code = `("0b" + (${value}).toString(2))`;
      break;
    default:
      code = `(${value}).toString()`;
  }

  return [code, javascriptGenerator.ORDER_ATOMIC];
};


// ---------------- MQTT (mqttClient.js) ----------------
function mqttValue(block, name, fallback = '""') {
  return javascriptGenerator.valueToCode(block, name, javascriptGenerator.ORDER_NONE) || fallback;
}

javascriptGenerator.forBlock["mqtt_connect"] = function (block) {
  const optional = block.getFieldValue("OPTIONAL") === "TRUE";
  return `shouldStop();\nawait window.mqttClient.connect(${mqttValue(block, "ADDRESS")}, ${mqttValue(block, "USER")}, ${optional});\n`;
};

javascriptGenerator.forBlock["mqtt_disconnect"] = function (block) {
  return `window.mqttClient.disconnect();\n`;
};

javascriptGenerator.forBlock["mqtt_connected"] = function (block) {
  return [`window.mqttClient.isConnected()`, javascriptGenerator.ORDER_FUNCTION_CALL];
};

javascriptGenerator.forBlock["mqtt_subscribe"] = function (block) {
  return `shouldStop();\nawait window.mqttClient.subscribe(${mqttValue(block, "TOPIC")});\n`;
};

javascriptGenerator.forBlock["mqtt_unsubscribe"] = function (block) {
  return `window.mqttClient.unsubscribe(${mqttValue(block, "TOPIC")});\n`;
};

javascriptGenerator.forBlock["mqtt_publish"] = function (block) {
  const retain = block.getFieldValue("RETAIN") === "TRUE";
  return `shouldStop();\nwindow.mqttClient.publish(${mqttValue(block, "TOPIC")}, ${mqttValue(block, "PAYLOAD")}, ${retain});\n`;
};

javascriptGenerator.forBlock["mqtt_has_new"] = function (block) {
  return [`window.mqttClient.hasNew(${mqttValue(block, "TOPIC")})`, javascriptGenerator.ORDER_FUNCTION_CALL];
};

javascriptGenerator.forBlock["mqtt_read"] = function (block) {
  return [`window.mqttClient.read(${mqttValue(block, "TOPIC")})`, javascriptGenerator.ORDER_FUNCTION_CALL];
};

javascriptGenerator.forBlock["mqtt_wait"] = function (block) {
  return [`(await window.mqttClient.waitFor(${mqttValue(block, "TOPIC")}, ${mqttValue(block, "MS", "0")}))`, javascriptGenerator.ORDER_ATOMIC];
};

javascriptGenerator.forBlock["mqtt_last_topic"] = function (block) {
  return [`window.mqttClient.lastTopic()`, javascriptGenerator.ORDER_FUNCTION_CALL];
};

javascriptGenerator.forBlock["mqtt_json_field"] = function (block) {
  return [`window.mqttClient.jsonField(${mqttValue(block, "JSON")}, ${mqttValue(block, "FIELD")})`, javascriptGenerator.ORDER_FUNCTION_CALL];
};

javascriptGenerator.forBlock["mqtt_clear"] = function (block) {
  return `window.mqttClient.clear(${mqttValue(block, "TOPIC")});\n`;
};

javascriptGenerator.forBlock["mqtt_clear_all"] = function (block) {
  return `window.mqttClient.clearAll();\n`;
};