// Blockly is loaded globally from blockly.min.js
const javascriptGenerator = Blockly.JavaScript;

// import "./field_password.js"; // (used by MQTT blocks)

// HMI tag store (before the HMI blocks: their dropdowns list its tags)
import "./hmiTags.js";

// Custom blocks + generators
import "./blocks/lego_blocks.js";
import "./blocks/hmi_blocks.js";
import "./generators/lego_generators.js";
import "./generators/hmi_generators.js";
import "./blocks/keyboard_blocks.js";
import "./blocks/gamepad_blocks.js";
import "./generators/gamepad_generators.js";

// Toolbox
import toolbox from "./toolbox/toolbox.js";

// Device system
import "./device/DeviceLegoA.js";
import "./device/DeviceLegoA_v2.js";
import "./device/DeviceLegoA_ws.js";
import "./device/DeviceLegoB.js";
import "./device/DeviceLegoRcx.js";
import "./device/DeviceLegoNxt.js";
import "./device/DeviceLegoWeDo1.js";
import "./device/DeviceLegoWeDo2.js";
import "./device/DeviceLegoVLL.js";
import "./device/DeviceLegoLPF2.js";
import "./device/DeviceLegoSpike3.js";
import "./device/DeviceLegoToyPad.js";
import "./device/DeviceSBrick.js";
import "./device/DeviceLegoPFIR.js";
import "./device/DeviceLegoPFIRrcx.js";
import "./device/DeviceCCubesESP32BLE.js";
import "./device/DeviceESP32io.js";
import "./device/DeviceGamepad.js";
import "./device/DeviceDualSense.js";
import "./device/deviceManager.js";

// Messages between apps (topics)
import "./topicBus.js";

// MQTT client (Messaging -> MQTT blocks)
import "./mqttClient.js";

// HMI screen: Program | HMI view, docked pane, messages with the HMI page (hmi/hmi.html)
import "./hmiHost.js";

let currentProjectName = "lego-project";
let currentProjectFileHandle = null;
let currentProjectFileHandleForStartIn = null;
let isDirty = false;

// The last project file saved or loaded, kept between sessions so the Save / Load pickers open in its
// folder. A file handle cannot go in localStorage: Chrome keeps it in IndexedDB. Using it as startIn
// needs no permission.
function projectFolderDb() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open("lego-blockly-files", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("handles");
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
async function rememberProjectFolder(handle) {
  currentProjectFileHandleForStartIn = handle;
  try { (await projectFolderDb()).transaction("handles", "readwrite").objectStore("handles").put(handle, "lastProject"); }
  catch (e) { console.warn("Could not remember the project folder:", e); }
}
(async () => {
  try {
    const r = (await projectFolderDb()).transaction("handles").objectStore("handles").get("lastProject");
    r.onsuccess = () => { if (r.result && !currentProjectFileHandleForStartIn) currentProjectFileHandleForStartIn = r.result; };
  } catch (e) { /* no IndexedDB: the pickers open in Downloads */ }
})();
// showOpenFilePicker / showSaveFilePicker in the folder of the last project file (else Downloads).
// A remembered file that was moved or deleted: try again in Downloads.
async function projectFilePicker(kind, options) {
  const start = currentProjectFileHandleForStartIn || "downloads";
  try { return await window[kind]({ ...options, startIn: start }); }
  catch (e) {
    if (e.name === "AbortError" || start === "downloads") throw e;
    return window[kind]({ ...options, startIn: "downloads" });
  }
}

// ---------------- GLOBAL EXECUTION CONTROL ----------------

window.currentExecution = null;
window.stopRequested = false;
let debugLogPackets = false;
window.debugLogPackets = debugLogPackets;
let highlightToggle  = false;
window.highlightToggle = highlightToggle;
let useCyberMaster = false;
window.useCyberMaster = useCyberMaster;
window.TaskRegistry = [];
window.isProgramRunning = false;


window.__interactiveValues = window.__interactiveValues || {};

window.__interactive_value = function(blockId) {
  const block = window.workspace.getBlockById(blockId);
  if (!block) return null;

  const mode = block.mode || "NUMBER";
  const val = (block.committedValue !== undefined)
    ? block.committedValue
    : block.getFieldValue("VALUE");

  switch (mode) {
    case "NUMBER": return Number(val);
    case "TEXT": return String(val);
    case "BOOLEAN": return val === "TRUE";
    case "DROPDOWN": return val;
  }
};

window.__interactive_slider = function(blockId) {
  const block = window.workspace.getBlockById(blockId);
  if (!block) return 0;
  return Number(block.value ?? 0);
};

// ---------- Non-blocking dialog helpers ----------

function openConfirmDialog(message) {
  return new Promise((resolve) => {
    const dialog = document.getElementById("confirmDialog");
    const msgEl = document.getElementById("confirmDialogMessage");

    msgEl.textContent = message;

    dialog.returnValue = "cancel";

    dialog.onclose = () => {
      resolve(dialog.returnValue === "ok");
    };

    dialog.showModal();
  });
}

async function openPromptDialog(message, defaultValue = "") {
  return new Promise((resolve) => {
    const dialog = document.getElementById("variableDialog");
    const input = document.getElementById("variableNameInput");

    // Find buttons by their value attribute (recommended for <dialog>)
    const okButton = dialog.querySelector("button[value='ok']");
    const cancelButton = dialog.querySelector("button[value='cancel']");

    // Safety check: avoid null errors
    if (!okButton || !cancelButton) {
      console.error("Dialog buttons not found. Check HTML structure.");
      resolve(null);
      return;
    }

    // Update label text dynamically
    dialog.querySelector("label").textContent = message;

    input.value = defaultValue;
    input.select();

    dialog.returnValue = "cancel";

    // --- ENTER and ESCAPE key handling ---
    const handleKey = (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        dialog.returnValue = "ok";
        dialog.close();
      }
      if (e.key === "Escape") {
        dialog.returnValue = "cancel";
        dialog.close();
      }
    };
    input.addEventListener("keydown", handleKey);

    // --- BUTTON HANDLERS ---
    okButton.onclick = () => {
      dialog.returnValue = "ok";
      dialog.close();
    };

    cancelButton.onclick = () => {
      dialog.returnValue = "cancel";
      dialog.close();
    };

    // --- Resolve when dialog closes ---
    dialog.onclose = () => {
      input.removeEventListener("keydown", handleKey);
      const ok = dialog.returnValue === "ok";
      const value = input.value.trim();
      resolve(ok ? value : null);
    };

    dialog.showModal();
    input.focus();
  });
}



// ----------------- function to auto-select serial/bluetooth port ----------------
window.autoSelectPort = async function () {
  const os = navigator.userAgentData?.platform || navigator.platform;

  // --- Try Bluetooth SPP (HC-05) ---
  async function tryBluetoothSPP() {
    try {
      return await await navigator.serial.requestPort({
        allowedBluetoothServiceClassIds: [0x1101],
        filters: [{ bluetoothServiceClassId: 0x1101 }]
      });
    } catch (err) {
      if (err instanceof TypeError) {
        // Chrome does not support RFCOMM
        return null;
      }
      throw err; // user cancelled or other error
    }
  }

  // --- Try USB Serial ---
  async function tryUSB() {
    try {
      return await navigator.serial.requestPort();
    } catch (err) {
      return null; // user cancelled or no USB devices
    }
  }

  // --- Android: Prefer Bluetooth ---
  if (/Android/i.test(os)) {
    const bt = await tryBluetoothSPP();
    if (bt) return bt;
    throw new Error("Bluetooth SPP not supported on this Android Chrome.");
  }

  // --- Desktop: Prefer USB ---
  const usb = await tryUSB();
  if (usb) return usb;

  // --- Desktop fallback: Bluetooth ---
  const bt = await tryBluetoothSPP();
  if (bt) return bt;

  throw new Error("No compatible serial transport available.");
};


// ------------ WEBSOCKET BRIDGE DISCOVERY ------------
async function discoverBridges() {
  const base = "https://127.0.0.1:7890";
  const candidates = [
    `${base}/bridge1/id`,
    `${base}/bridge2/id`,
    `${base}/bridge3/id`,
    `${base}/bridge4/id`
  ];

  const results = [];

  for (const url of candidates) {
    let res = null;

    try {
      res = await fetch(url, { cache: "no-store" }).catch(() => null);
      if (!res || !res.ok) continue;
    } catch {
      continue;
    }

    let info = null;
    try {
      info = await res.json();
    } catch {
      continue;
    }

    const prefix = url.match(/\/bridge\d+\//)[0];

    results.push({
      name: info.name,
      wsUrl: `${base}${prefix}${info.ws.replace(/^\//, "")}`,
      idUrl: url
    });
  }

  return results;
}


// ---------------- WEBSOCKET BRIDGE PICKER ----------------
function showBridgePicker(bridges) {
  return new Promise((resolve) => {
    // Create overlay
    const overlay = document.createElement("div");
    overlay.style.position = "fixed";
    overlay.style.top = 0;
    overlay.style.left = 0;
    overlay.style.right = 0;
    overlay.style.bottom = 0;
    overlay.style.background = "rgba(0,0,0,0.5)";
    overlay.style.display = "flex";
    overlay.style.alignItems = "center";
    overlay.style.justifyContent = "center";
    overlay.style.zIndex = 9999;

    // Dialog box
    const box = document.createElement("div");
    box.style.background = "#fff";
    box.style.padding = "20px";
    box.style.borderRadius = "8px";
    box.style.minWidth = "300px";
    box.style.boxShadow = "0 4px 20px rgba(0,0,0,0.3)";
    box.innerHTML = `<h3>Select a LEGO Bridge</h3>`;

    // Add buttons for each bridge
    bridges.forEach((b) => {
      const btn = document.createElement("button");
      btn.textContent = b.name;
      btn.style.display = "block";
      btn.style.width = "100%";
      btn.style.margin = "10px 0";
      btn.style.padding = "10px";
      btn.style.fontSize = "16px";

      btn.onclick = () => {
        document.body.removeChild(overlay);
        resolve(b);
      };

      box.appendChild(btn);
    });

    // Cancel button
    const cancel = document.createElement("button");
    cancel.textContent = "Cancel";
    cancel.style.marginTop = "10px";
    cancel.style.width = "100%";
    cancel.onclick = () => {
      document.body.removeChild(overlay);
      resolve(null);
    };
    box.appendChild(cancel);

    overlay.appendChild(box);
    document.body.appendChild(overlay);
  });
}


// ---------------- EVENT-DRIVEN TIMER SCHEDULER ----------------

//window.ScheduledEvents = [];

window.TimerScheduler = {
  schedule(delaySeconds, callback) {
    const handle = setTimeout(async () => {
      // If program was stopped in the meantime, do nothing
      if (window.stopRequested) return;

      try {
        await callback();
      } catch (err) {
        console.error("Timer callback error:", err);
        window.logStatus("Timer error: " + err);
      }
    }, delaySeconds * 1000);

    return handle;
  }
};

// ---------------- NAMED EVENT-DRIVEN TIMERS ----------------

window.NamedEventTimers = {};

window.NamedEventTimer = {
  start(name, delaySeconds, callback) {
    // Cancel existing timer with same name
    if (window.NamedEventTimers[name]) {
      clearTimeout(window.NamedEventTimers[name].handle);
    }

    const startTime = performance.now();
    const duration = delaySeconds * 1000;

    // Create or reset timer state
    window.NamedEventTimers[name] = {
      handle: null,
      done: false,
      running: true,
      startTime,
      duration
    };

    const handle = setTimeout(async () => {
      if (window.stopRequested) return;

      try {
        await callback();
      } catch (err) {
        console.error("Named timer error:", err);
        window.logStatus("Timer error: " + err);
      }

      // Mark timer as done
      const t = window.NamedEventTimers[name];
      if (t) {
        t.done = true;
        t.running = false;
      }

    }, duration);

    // Store handle
    window.NamedEventTimers[name].handle = handle;
  },

  cancel(name) {
    if (window.NamedEventTimers[name]) {
      clearTimeout(window.NamedEventTimers[name].handle);
      delete window.NamedEventTimers[name];
    }
  },

  isDone(name) {
    return window.NamedEventTimers[name]?.done === true;
  },

  isRunning(name) {
    return window.NamedEventTimers[name]?.running === true;
  },

  elapsed(name) {
    const t = window.NamedEventTimers[name];
    if (!t) return 0;
    if (t.done) return t.duration / 1000;
    return (performance.now() - t.startTime) / 1000;
  },

  remaining(name) {
    const t = window.NamedEventTimers[name];
    if (!t) return 0;
    if (t.done) return 0;
    const rem = t.duration - (performance.now() - t.startTime);
    return Math.max(0, rem / 1000);
  }
};

window.NamedEventTimer.cancelAll = function() {
  for (const name in window.NamedEventTimers) {
    clearTimeout(window.NamedEventTimers[name].handle);
    delete window.NamedEventTimers[name];
  }
};


// ---------------- NAMED COUNTERS ----------------
// Global counter storage
window.__counters = window.__counters || {}; // { name: { acc:0, last:false } }

window.__counter_step = function(name, dir, preset, trigger, blockId, autoReset) {

  // Create counter if needed
  if (!window.__counters[name] || typeof window.__counters[name] !== "object") {
    window.__counters[name] = { acc: 0, last: {} };
  }

  const c = window.__counters[name];

  // If last was a boolean from old version → fix it
  if (typeof c.last !== "object") {
    c.last = {};
  }

  // Ensure last exists for this block instance
  if (c.last[blockId] === undefined) {
    c.last[blockId] = false;
  }

  const prev = c.last[blockId];
  const trig = !!trigger;

  // false → true transition for THIS block instance
  if (!prev && trig) {
    if (dir === "UP") c.acc++;
    else c.acc = Math.max(0, c.acc - 1);
  }

  // Update last for THIS block instance
  c.last[blockId] = trig;

  // Update ACC field on block
  if (window.workspace) {
    const block = window.workspace.getBlockById(blockId);
    if (block) {
      block.setFieldValue(String(c.acc), "ACC");
    }
  }

  const done = (c.acc >= preset);

  // Auto-reset AFTER returning DONE
  if (done && autoReset) {
    c.acc = 0;
  }

  return done;
};


window.__counter_reset = function(name) {
  if (!window.__counters[name]) {
    window.__counters[name] = { acc: 0, last: false };
  } else {
    window.__counters[name].acc = 0;
  }
};

window.__counter_set = function(name, value) {
  if (!window.__counters[name]) {
    window.__counters[name] = { acc: 0, last: false };
  }
  let v = Number(value);
  if (!Number.isFinite(v)) v = 0;
  v = Math.max(0, Math.floor(v));
  window.__counters[name].acc = v;
};

window.__counter_get = function(name) {
  if (!window.__counters[name]) {
    window.__counters[name] = { acc: 0, last: false };
  }
  return window.__counters[name].acc;
};


// ---------------- NAMED ASYNC TASKS ----------------

window.NamedTasks = {};
window.NamedTaskState = {};

// Every start of a task is a new instance with its own state object: "stop task" cancels that instance
// (its shouldStop throws, its waits end at once), and a later start runs the task again from the top.
// Before, "stop task" only set a flag read at the top of the task's loop: a task inside a wait woke up
// after it and went on (a motor started after the program had finished), and a start while it was still
// inside that wait did nothing (the instance was still "running").
window.NamedTask = {
  // runShouldStop: the Run's own check (STOP, or a newer Run started)
  async start(name, asyncFunc, runShouldStop) {
    // If program is stopping, do not start tasks
    if (window.stopRequested) return;

    const old = window.NamedTaskState[name];
    if (old && old.running) {
      // already running: do not start another instance
      if (!old.cancelled) return;
      // stopped but still inside a block (a motor move...): let it end first (2 s at most), so the two
      // instances never drive the same motors
      await Promise.race([old.handle, new Promise(r => setTimeout(r, 2000))]);
      if (window.stopRequested) return;
      const cur = window.NamedTaskState[name];
      if (cur !== old && cur?.running) return;   // another start won the race
      if (old.running) console.warn(`Task ${name}: the stopped instance has not ended yet; it stops at its next block.`);
    }

    const state = {
      running: true,
      done: false,
      cancelled: false,
      error: null,
      sleeps: new Set(),   // this instance's wait blocks, ended by cancel()
      handle: null
    };
    window.NamedTaskState[name] = state;

    const task = {
      state,
      shouldStop: () => {
        if (runShouldStop) runShouldStop(); else window.shouldStop();
        if (state.cancelled) throw new Error("Program stopped");
      },
      sleep: (ms) => sleepIn(ms, state.sleeps)
    };

    // Launch async task (fire-and-forget)
    state.handle = (async () => {
      try {
        await asyncFunc(task);
        if (!state.cancelled && !window.stopRequested) state.done = true;
      } catch (err) {
        console.error("Named task error:", err);
        window.logStatus?.("Task error: " + err);
        state.error = err;
      } finally {
        state.running = false;
        state.sleeps.clear();
        onTaskEnded();
      }
    })();

    window.NamedTasks[name] = state.handle;
  },

  cancel(name) {
    const state = window.NamedTaskState[name];
    if (state) {
      state.cancelled = true;
      wakeSleeps(state.sleeps);   // a wait block of the task ends now (its next shouldStop throws)
    }
  },

  isRunning(name) {
    return window.NamedTaskState[name]?.running === true;
  },

  isDone(name) {
    return window.NamedTaskState[name]?.done === true;
  },

  hasError(name) {
    return window.NamedTaskState[name]?.error != null;
  }
};

window.NamedTask.stopAll = function() {
  for (const name in window.NamedTaskState) {
    window.NamedTask.cancel(name);
  }
};

window.TaskShouldStop = function(name) {
  return window.stopRequested || window.NamedTaskState[name]?.cancelled;
};

function extractTasksFromJson(json) {
  window.TaskRegistry.length = 0;

  function scan(obj) {
    if (!obj) return;

    // Both task types must be recognized
    if ((obj.type === "task_definition" || obj.type === "task_loop_definition")
        && obj.fields && obj.fields.TASK) {

      const name = obj.fields.TASK;
      if (!window.TaskRegistry.includes(name)) {
        window.TaskRegistry.push(name);
      }
    }

    if (obj.children) {
      for (const child of obj.children) scan(child);
    }

    if (obj.inputs) {
      for (const key in obj.inputs) {
        const input = obj.inputs[key];
        if (input.block) scan(input.block);
      }
    }
  }

  if (json && json.blocks && json.blocks.blocks) {
    for (const block of json.blocks.blocks) {
      scan(block);
    }
  }
}


// Helper for generators to check stop condition
window.shouldStop = () => {
  if (window.stopRequested) {
    throw new Error("Program stopped");
  }
};

// Each Run gets a number: a stopped program still inside a block (a wait, a motor move) when Run is
// pressed again must not go on with the new Run once the stop flag is cleared (two programs then drove
// the same motors). Its own shouldStop (passed to the generated code) throws once a newer Run started.
let runGeneration = 0;
let runPending = false;   // Run clicked, waiting for the stopped program to end

// Wait blocks: one timer for the whole time, ended at once by STOP (wakeProgramSleeps).
// One long timer, not a poll: Chrome throttles chained short timers hard in background windows.
// A wait inside a task is also kept in that task's own set, so "stop task" ends it (NamedTask.cancel).
const programSleeps = new Set();
function sleepIn(ms, owner) {
  return new Promise(resolve => {
    const s = { resolve, timer: null, owner };
    s.timer = setTimeout(() => { programSleeps.delete(s); owner?.delete(s); resolve(); }, Math.max(0, Number(ms) || 0));
    programSleeps.add(s);
    owner?.add(s);
  });
}
function wakeSleeps(set) {
  for (const s of [...set]) { clearTimeout(s.timer); programSleeps.delete(s); s.owner?.delete(s); s.resolve(); }
}
window.programSleep = (ms) => sleepIn(ms, null);
function wakeProgramSleeps() {
  wakeSleeps(programSleeps);
}

// ---------------- helper to update the UI Project Name field ----------------
function updateProjectNameField() {
  const prefix = isDirty ? "● " : "";
  document.getElementById("projectNameField").value = prefix + currentProjectName;
}


// ---------------- One Shot Management ----------------
// Memory for all ONS blocks (keyed by block ID)
window._onsMemory = {};

window.ONS = function(id, currentValue) {
  const prev = window._onsMemory[id] ?? false;
  window._onsMemory[id] = currentValue;

  // Rising edge
  return (!prev && currentValue);
};

window.ONSF = function(id, currentValue) {
  const prev = window._onsMemory[id] ?? false;
  window._onsMemory[id] = currentValue;

  // Falling edge
  return (prev && !currentValue);
};

window.ONCHG = function(id, currentValue) {
  const prev = window._onsMemory[id] ?? currentValue;
  window._onsMemory[id] = currentValue;

  // Value Changed
  return (prev !== currentValue);
};

window.onbeforeunload = (e) => {
  if (isDirty) {
    e.preventDefault();
    e.returnValue = "";   // Required for Chrome
  }
};

// ---------------- STATUS LOG ----------------

function logStatus(msg) {
  const el = document.getElementById("statusLog");
  const time = new Date().toLocaleTimeString();
  el.textContent += `[${time}] ${msg}\n`;
  el.scrollTop = el.scrollHeight;
  window.hmiHost?.status(msg);   // last line in the HMI bar (Full mode)
}

// The project changed outside the Blockly workspace (HMI design, tags)
window.markProjectDirty = function () {
  if (!isDirty) {
    isDirty = true;
    updateProjectNameField();
  }
};

window.logStatus = logStatus;

// ---------------- DEVICE PANEL ----------------

// Name of the device selected in the list (kept by name across redraws)
let selectedDeviceName = null;
// A connect is running. One at a time: the Device Manager gives the saved name to the device being connected.
let deviceConnectBusy = false;

function setDeviceConnectBusy(busy) {
  deviceConnectBusy = busy;
  const top = document.getElementById("connectDeviceBtn");
  if (top) top.disabled = busy;
  updateDeviceButtons();
}

// Rows of the Devices list: the connected devices, then the known ones that are not connected
// (disconnected or lost in this session, or saved in the loaded project), greyed out
function deviceRows() {
  const dm = window.deviceManager;
  if (!dm) return [];
  return [
    ...dm.devices.map(dev => ({
      name: dev.name, connected: true, state: "connected", text: `${dev.name} – ${dev.status || "OK"}`
    })),
    ...(dm.known || []).map(k => ({
      name: k.name, connected: false, state: k.state || "idle", text: `${k.name} – ${k.message || "not connected"}`
    }))
  ];
}

function updateDeviceButtons(rows = deviceRows()) {
  const sel = rows.find(r => r.name === selectedDeviceName);
  const set = (id, enabled, title) => {
    const btn = document.getElementById(id);
    if (!btn) return;
    btn.disabled = !enabled;
    btn.title = title;
  };
  set("connectOneBtn", !!sel && !sel.connected && !deviceConnectBusy,
    sel && !sel.connected ? `Connect ${sel.name} again` : "Select a greyed-out (not connected) device first");
  set("disconnectOneBtn", !!sel && sel.connected,
    sel?.connected ? `Disconnect ${sel.name}` : "Select a connected device first");
  const waiting = rows.filter(r => !r.connected).length;
  set("connectAllBtn", waiting > 0 && !deviceConnectBusy,
    waiting ? `Connect the ${waiting} greyed-out device(s), one after another` : "No device to connect");
}

function refreshDevicesPanel() {
  const listEl = document.getElementById("devicesList");
  const rows = deviceRows();

  // Forget a selection whose device is gone
  if (selectedDeviceName && !rows.some(r => r.name === selectedDeviceName)) {
    selectedDeviceName = null;
  }
  updateDeviceButtons(rows);

  if (rows.length === 0) {
    if (listEl.dataset.names !== "") {
      listEl.textContent = "No devices connected.";
      listEl.dataset.names = "";
    }
    return;
  }

  // Some drivers (Interface A / B) call this for every serial packet: rebuild the rows only when
  // the device list changes, otherwise update them in place. Replacing the row under the mouse
  // between mouse down and mouse up cancels the click, so the rows could not be selected.
  const names = rows.map(r => r.name).join("\n");
  if (listEl.dataset.names !== names) {
    listEl.dataset.names = names;
    listEl.innerHTML = "";
    rows.forEach(r => {
      const div = document.createElement("div");
      div.className = "deviceRow";
      div.dataset.name = r.name;
      listEl.appendChild(div);
    });
  }

  rows.forEach((r, i) => {
    const div = listEl.children[i];
    if (div.textContent !== r.text) div.textContent = r.text;
    div.classList.toggle("selected", r.name === selectedDeviceName);
    div.classList.toggle("known", !r.connected);
    div.classList.toggle("connecting", r.state === "connecting");
    div.classList.toggle("error", r.state === "error");
    const title = r.connected
      ? "Click to select, click again to unselect"
      : "Not connected: select it and click Connect (right-click or Delete: remove it from the list)";
    if (div.title !== title) div.title = title;
  });
}

// One click handler for the list (the rows are recreated when devices come and go)
const devicesListEl = document.getElementById("devicesList");
devicesListEl.addEventListener("click", (e) => {
  const row = e.target.closest?.(".deviceRow");
  if (!row) return;
  const name = row.dataset.name;
  selectedDeviceName = (selectedDeviceName === name) ? null : name;
  refreshDevicesPanel();
});

// Double click on a greyed-out device = Connect
devicesListEl.addEventListener("dblclick", (e) => {
  const row = e.target.closest?.(".deviceRow.known");
  if (!row || deviceConnectBusy) return;
  selectedDeviceName = row.dataset.name;
  connectSelectedDevice();
});

// Remove a greyed-out device from the list: right-click, or Delete with the list focused
async function forgetKnownDevice(name) {
  const k = window.deviceManager?.known?.find(e => e.name === name);
  if (!k || k.state === "connecting") return;
  const ok = await openConfirmDialog(`Remove ${name} from the Devices list? (it is not connected; Save keeps the list)`);
  if (ok && window.deviceManager.forget(name)) logStatus(`${name} removed from the Devices list`);
}

devicesListEl.addEventListener("contextmenu", (e) => {
  const row = e.target.closest?.(".deviceRow.known");
  if (!row) return;
  e.preventDefault();
  selectedDeviceName = row.dataset.name;
  refreshDevicesPanel();
  forgetKnownDevice(row.dataset.name);
});

devicesListEl.addEventListener("keydown", (e) => {
  if ((e.key === "Delete" || e.key === "Backspace") && selectedDeviceName) {
    e.preventDefault();
    forgetKnownDevice(selectedDeviceName);
  }
});

// Connect the selected greyed-out device again (its saved name and connection data; a picker may open)
async function connectSelectedDevice() {
  const name = selectedDeviceName;
  if (!name || deviceConnectBusy || window.deviceManager.isConnected(name)) return;
  setDeviceConnectBusy(true);
  try {
    await window.deviceManager.reconnect(name, { allowPicker: true });
  } finally {
    setDeviceConnectBusy(false);
    refreshDevicesPanel();
  }
}

window.refreshDevicesPanel = refreshDevicesPanel;

// Expose for generators
window.getDeviceByName = function (name) {
  if (!window.deviceManager) return null;
  return window.deviceManager.devices.find(d => d.name === name) || null;
};


Blockly.Css.register(`
  /* Target the text element directly to override default styles */
  .blockly-watch-display.blocklyText {
    fill: #00ff00 !important;
    font-size: 24px !important;    /* Much larger font */
    font-weight: bold !important;
    font-family: 'Courier New', monospace !important;
  }
`);


// ---------------- RIGHT PANEL (Devices / Status) HIDE / SHOW ----------------

const rightPanel = document.getElementById("right-panel");
const panelToggle = document.getElementById("panelToggle");

function setRightPanelCollapsed(collapsed) {
  rightPanel.classList.toggle("collapsed", collapsed);
  panelToggle.innerHTML = collapsed ? "&#9664;" : "&#9654;";   // ◀ show / ▶ hide
  panelToggle.title = collapsed ? "Show the Devices / Status panel" : "Hide the Devices / Status panel";
  panelToggle.setAttribute("aria-expanded", String(!collapsed));
  try { localStorage.setItem("rightPanelCollapsed", collapsed ? "1" : "0"); } catch (e) {}
  if (window.workspace) Blockly.svgResize(window.workspace);
}

panelToggle.addEventListener("click", () => setRightPanelCollapsed(!rightPanel.classList.contains("collapsed")));
// The width animates: resize the workspace again when it is done
rightPanel.addEventListener("transitionend", e => {
  if (e.target === rightPanel && window.workspace) Blockly.svgResize(window.workspace);
});

let rightPanelStartCollapsed = false;
try { rightPanelStartCollapsed = localStorage.getItem("rightPanelCollapsed") === "1"; } catch (e) {}
setRightPanelCollapsed(rightPanelStartCollapsed);   // before inject, so the workspace starts at the right size


// ---------------- BLOCKLY WORKSPACE ----------------

window.workspace = Blockly.inject("blocklyDiv", {
  toolbox,
  // Blockly's images (zoom buttons, trash can) and sounds. Without this option Blockly loads them from
  // blockly-demo.appspot.com, which no longer serves them (404). Keep the version equal to blockly.min.js in index.html.
  media: "https://unpkg.com/blockly@12.4.1/media/",
  renderer: "geras",
  theme: Blockly.Themes.Classic,
  zoom: {
    controls: true,   // ← THIS enables the + / – / reset buttons
    wheel: false,
    startScale: 1.0,
    maxScale: 3,
    minScale: 0.3,
    scaleSpeed: 1.2
  },
  move: {
    scrollbars: true,
    drag: true,
    wheel: true // Enables vertical mouse wheel scrolling
  }
});

// Cross-tab copy / paste (plugin loaded in index.html; skipped if it failed to load).
// Replaces Blockly's Ctrl+C / Ctrl+X / Ctrl+V with versions that keep the copy in localStorage
// (shared by the tabs of the same site), and adds Copy (block) / Paste (workspace) to the right-click menus.
if (window.CrossTabCopyPaste && !window._crossTabCopyPaste) {
  try {
    window._crossTabCopyPaste = new CrossTabCopyPaste();
    window._crossTabCopyPaste.init({ contextMenu: true, shortcut: true }, () => {
      logStatus("Paste failed: the copied blocks contain a block type this page does not know.");
    });
  } catch (e) {
    console.warn("Cross-tab copy/paste not enabled:", e);
  }
}

// Delete a block far from the top-left: Blockly 12 gave the focus to the workspace's FIRST top block
// (WorkspaceSvg.getRestoredFocusableNode when nothing keeps it) and scrolled it into view: the program jumped
// to the top-left. Null = the workspace itself keeps the focus, the view stays. (With a previous node Blockly
// already returns null: no change there.)
window.workspace.getRestoredFocusableNode = () => null;

// Ctrl+V: at the mouse pointer when it is over the program area (the plugin pasted next to the original
// block and scrolled back there); else at the top-left of the visible area. The menu's Paste: unchanged.
let lastPointer = null;
document.addEventListener("pointermove", e => { lastPointer = { x: e.clientX, y: e.clientY }; }, { capture: true, passive: true });
document.documentElement.addEventListener("pointerleave", () => { lastPointer = null; });

function legoPastePoint(ws) {
  const svg = ws.getParentSvg().getBoundingClientRect();
  const abs = ws.getMetricsManager().getAbsoluteMetrics();   // the program area inside the svg (right of the toolbox)
  const vw = ws.getMetricsManager().getViewMetrics(false);   // its size in pixels
  const p = lastPointer;
  if (p) {
    const left = svg.left + abs.left, top = svg.top + abs.top;
    const over = document.elementFromPoint(p.x, p.y);
    const inArea = p.x >= left && p.x < left + vw.width && p.y >= top && p.y < top + vw.height;
    if (inArea && over && !over.closest(".blocklyFlyout, .blocklyToolbox, .blocklyToolboxDiv, .blocklyZoom, .blocklyTrash, .blocklyScrollbarHandle")) {
      return Blockly.utils.svgMath.screenToWsCoordinates(ws, new Blockly.utils.Coordinate(p.x, p.y));
    }
  }
  const view = ws.getMetricsManager().getViewMetrics(true);   // workspace coordinates
  return new Blockly.utils.Coordinate(view.left + 20, view.top + 20);
}

if (window._crossTabCopyPaste) {
  const reg = Blockly.ShortcutRegistry.registry;
  const orig = reg.getRegistry()[Blockly.ShortcutItems.names.PASTE];
  if (orig && !orig.legoAtPointer) {
    reg.unregister(orig.name);
    reg.register({
      ...orig,
      legoAtPointer: true,
      callback: (ws, e, shortcut, scope) => {
        const target = ws.isFlyout ? ws.targetWorkspace : ws;
        const data = window._crossTabCopyPaste.getCopyData();
        // a context menu wrapping the shortcut gives a PointerEvent: the plugin pastes at the click point
        if (e instanceof PointerEvent || !target || !data) return orig.callback(ws, e, shortcut, scope);
        e.preventDefault();
        try {
          // "Copy all" into an empty workspace (another tab): the original positions, as before
          const empty = !target.getTopBlocks(false).length && !target.getTopComments().length;
          const at = data.paster === "lego-multi" && empty ? undefined : legoPastePoint(target);
          return !!Blockly.clipboard.paste(data, target, at);
        } catch (err) {
          if (err instanceof TypeError) {
            logStatus("Paste failed: the copied blocks contain a block type this page does not know.");
            return true;
          }
          throw err;
        }
      }
    });
  }
}

// Free-floating workspace comments: right-click an empty spot > "Add Comment" (Blockly 11+ needs this call).
// They are saved in the JSON file with the blocks.
if (!Blockly.ContextMenuRegistry.registry.getItem("commentCreate")) {
  Blockly.ContextMenuItems.registerCommentOptions();
}

// ---------------- COPY ALL / COPY STACK ----------------
// "Copy all" (workspace menu) and "Copy stack" (block menu: the block and the blocks below it) put several
// blocks / comments in the cross-tab clipboard. The plugin's Paste / Ctrl+V give them to Blockly.clipboard.paste(),
// which calls the paster registered here for the "lego-multi" type. Pasted from the menu: at the click point;
// with Ctrl+V: at the original positions in an empty workspace, else at the mouse pointer (legoPastePoint:
// over the program area) or the top-left of the visible area.
// One Ctrl+Z undoes the whole paste.
const LEGO_MULTI_PASTER = "lego-multi";

function legoSaveStack(block) {
  return Blockly.serialization.blocks.save(block, {
    addCoordinates: true, addNextBlocks: true, doFullSerialization: true, saveIds: false
  });
}

function legoStashCopy(data) {
  const key = window._crossTabCopyPaste?.localStorageKey;
  if (!key) return false;
  try {
    localStorage.setItem(key, JSON.stringify(data));
    return true;
  } catch (e) {
    logStatus("Copy failed: " + e.message);
    return false;
  }
}

function legoCopyAllData(ws) {
  return {
    paster: LEGO_MULTI_PASTER,
    blocks: ws.getTopBlocks(true).map(legoSaveStack),
    comments: ws.getTopComments(true).map(c =>
      Blockly.serialization.workspaceComments.save(c, { addCoordinates: true, saveIds: false })),
    // also the variables no block uses yet (Variables category)
    variables: ws.getVariableMap().getAllVariables().map(v => ({ name: v.getName(), type: v.getType() }))
  };
}

function legoPasteMulti(data, ws, coordinate) {
  const blocks = data.blocks || [], comments = data.comments || [];
  const items = [...blocks, ...comments];
  if (!items.length) return null;
  const minX = Math.min(...items.map(s => s.x ?? 0));
  const minY = Math.min(...items.map(s => s.y ?? 0));
  let dx = 0, dy = 0;
  if (coordinate) {
    dx = coordinate.x - minX;
    dy = coordinate.y - minY;
  } else if (ws.getTopBlocks(false).length || ws.getTopComments().length) {
    const view = ws.getMetricsManager().getViewMetrics(true);   // workspace coordinates
    dx = view.left + 20 - minX;
    dy = view.top + 20 - minY;
  }
  const oldGroup = Blockly.Events.getGroup();
  if (!oldGroup) Blockly.Events.setGroup(true);   // one undo step
  let first = null;
  try {
    const vars = ws.getVariableMap();
    for (const v of data.variables || []) {
      if (!vars.getVariable(v.name, v.type)) vars.createVariable(v.name, v.type);
    }
    upgradeOldBlocks(blocks);
    for (const s of blocks) {
      const b = Blockly.serialization.blocks.append(
        { ...s, x: (s.x ?? 0) + dx, y: (s.y ?? 0) + dy }, ws, { recordUndo: true });
      first ??= b;
    }
    for (const s of comments) {
      const c = Blockly.serialization.workspaceComments.append(
        { ...s, x: (s.x ?? 0) + dx, y: (s.y ?? 0) + dy }, ws, { recordUndo: true });
      first ??= c;
    }
  } finally {
    if (!oldGroup) Blockly.Events.setGroup(false);
  }
  return first;
}

if (window._crossTabCopyPaste && !Blockly.registry.hasItem(Blockly.registry.Type.PASTER, LEGO_MULTI_PASTER)) {
  Blockly.clipboard.registry.register(LEGO_MULTI_PASTER, { paste: legoPasteMulti });

  const menuWorkspace = scope =>
    scope.workspace || (scope.focusedNode instanceof Blockly.WorkspaceSvg ? scope.focusedNode : null);

  Blockly.ContextMenuRegistry.registry.register({
    id: "legoCopyAll",
    scopeType: Blockly.ContextMenuRegistry.ScopeType.WORKSPACE,
    weight: 0,
    displayText: () => "Copy all",
    preconditionFn: scope => {
      const ws = menuWorkspace(scope);
      if (!ws || ws.isFlyout) return "hidden";
      return ws.getTopBlocks(false).length || ws.getTopComments().length ? "enabled" : "disabled";
    },
    callback: scope => {
      const ws = menuWorkspace(scope);
      if (!ws) return;
      const data = legoCopyAllData(ws);
      if (legoStashCopy(data)) {
        logStatus(`Copied ${data.blocks.length} block stack(s) and ${data.comments.length} comment(s): ` +
                  "right-click > Paste or Ctrl+V, in this tab or another one.");
      }
    }
  });

  Blockly.ContextMenuRegistry.registry.register({
    id: "legoCopyStack",
    scopeType: Blockly.ContextMenuRegistry.ScopeType.BLOCK,
    weight: 0,
    displayText: () => "Copy stack",
    preconditionFn: scope => {
      const b = scope.block;
      if (!b || b.isInFlyout || b.isShadow()) return "hidden";
      return "enabled";
    },
    callback: scope => {
      const b = scope.block;
      if (!b) return;
      legoStashCopy({ paster: LEGO_MULTI_PASTER, blocks: [legoSaveStack(b)], comments: [], variables: [] });
    }
  });
}

// ---------------- CATEGORY CALLBACKS ----------------

// Register Callback converting JSON/XML for flyout insertion
window.workspace.registerToolboxCategoryCallback('PROCEDURE', (ws) => {
  // 1. Get default procedure blocks (returns array of XML elements in v12)
  const xmlList = Blockly.Procedures.flyoutCategory(ws) || [];

  // 2. Helper to convert JSON block definitions to XML nodes
  const createBlockXml = (type) => {
    return Blockly.utils.xml.textToDom(`<block type="${type}"></block>`);
  };

  // 3. Push your static return blocks as XML nodes
  xmlList.push(createBlockXml('procedures_return_value'));
  xmlList.push(createBlockXml('procedures_return_void'));

  return xmlList;
});


// ---------- Override Blockly blocking dialogs ----------
Blockly.dialog.setPrompt(async (message, defaultValue, callback) => {
  const result = await openPromptDialog(message, defaultValue);
  callback(result);
});

window.updateBlockDisplay = function(blockId, value) {
  const block = window.workspace.getBlockById(blockId);
  if (!block) return;

  let formatted = value;

  if (typeof value === "number") {
    formatted = Number(value.toFixed(4)).toString();
  }

  block.setFieldValue(formatted, "DISPLAY_FIELD");
};

function tasksStillRunning() {
  return Object.values(window.NamedTaskState || {}).some(s => s?.running);
}

// The main flow ended while tasks still run: the Run button stays green, "Program finished." when the last one ends
let tasksOutliveProgram = false;
function onTaskEnded() {
  if (!tasksOutliveProgram || window.isProgramRunning || tasksStillRunning()) return;
  tasksOutliveProgram = false;
  if (window.stopRequested) return;   // STOP: its own messages, its own button reset
  window.topicBus?.programEnded();   // nothing runs any more: topics / MQTT stop collecting
  window.mqttClient?.programEnded();
  document.getElementById("runBtn").classList.remove("running");
  logStatus("Program finished.");
}

// stopped: ended by STOP ("Program stopped" is already in the Status panel)
function onProgramFinished(stopped = false) {
  window.isProgramRunning = false;
  if (!window.hmiTagsErrorEnd) window.hmiTags?.programEnded("stopped");
  window.hmiTagsErrorEnd = false;
  window.topicBus?.programEnded();   // topics: stop collecting unless a task still runs
  window.mqttClient?.programEnded();   // MQTT: unsubscribe unless a task still runs

  const btn = document.getElementById("runBtn");
  if (!stopped && tasksStillRunning()) {
    tasksOutliveProgram = true;   // onTaskEnded() finishes it
    logStatus("Program finished, tasks still running.");
    return;
  }
  tasksOutliveProgram = false;
  btn.classList.remove("running");

  if (!stopped) logStatus("Program finished.");
}

window.highlightBlock = function(id) {
  const isEnabled = highlightToggle;

  if (isEnabled) {
    window.workspace.highlightBlock(id);
  } else {
    window.workspace.highlightBlock(null);
  }
};

// ============================================================
//  ASYNC-SAFE VALUE EXPRESSIONS FOR ALL BLOCKLY DEFAULT BLOCKS
// ============================================================
//
// This monkey-patches javascriptGenerator.valueToCode so that
// ANY value expression coming from a block is automatically
// wrapped in (await (...)).
//
// This makes ALL default blocks async-safe:
//   - print
//   - wait until
//   - comparisons
//   - math
//   - logic
//   - if/else
//   - loops
//   - variable assignment
//   - return statements
//   - function outputs
//
// Works with Blockly 12.4.1.
// ============================================================

(() => {
  const origValueToCode = javascriptGenerator.valueToCode;

  javascriptGenerator.valueToCode = function (block, name, order) {
    const code = origValueToCode.call(this, block, name, order);
    if (!code) return code;

    // Do NOT wrap literals (numbers, strings, booleans)
    if (/^\s*[\d.]+\s*$/.test(code)) return code;        // number literal
    if (/^\s*(['"]).*\1\s*$/.test(code)) return code;    // string literal
    if (/^\s*(true|false)\s*$/.test(code)) return code;  // boolean literal

    // Wrap everything else
    return `(await (${code}))`;
  };
})();


// ---------------- RUN PROGRAM ----------------

document.getElementById("runBtn").onclick = async () => {
  if (window.isProgramRunning || runPending) {
    console.log("Program already running — ignoring Run click.");
    logStatus("Program already running...  Press stop then Run again...");
    return;
  }

  // A stopped program (or one of its tasks) may still be inside a block: let it end first (2 s at most;
  // the stop flag is still set, so it throws at its next block)
  const stillRunning = () => currentExecution || Object.values(window.NamedTaskState || {}).some(s => s?.running);
  if (stillRunning()) {
    runPending = true;
    try {
      const t0 = performance.now();
      while (stillRunning() && performance.now() - t0 < 2000) await new Promise(r => setTimeout(r, 20));
      if (stillRunning()) console.warn("Run: the stopped program has not ended yet; it will stop at its next block.");
    } finally {
      runPending = false;
    }
  }

  for (const dev of window.deviceManager.devices) {
    if (dev.setOutputState) {
      // NXT: reset port states
      await dev.resetPortStates();
    }
  }

  window.isProgramRunning = true;
  tasksOutliveProgram = false;

  window.BlocklyButtonEvents = {};

  // Turn button green
  const btn = document.getElementById("runBtn");
  btn.classList.add("running");

  if (highlightToggle) {
    // Inject the highlight call into generated code
    javascriptGenerator.STATEMENT_PREFIX = 'highlightBlock(%1);\n';
    javascriptGenerator.addReservedWords('highlightBlock');
  } else {
    // Disable highlighting by clearing the prefix
    javascriptGenerator.STATEMENT_PREFIX = null;
    // Clear any remaining highlights on the workspace
    workspace.highlightBlock(null);
  }


  // 1. Generate code
  let code = javascriptGenerator.workspaceToCode(workspace);

  // ------------------------------------------------------------
  // 1b. Make all user-defined functions async
  // ------------------------------------------------------------
  // Matches lines starting with "function NAME("
  code = code.replace(/(^|\n)function\s+([A-Za-z0-9_]+)\s*\(/g,
                      "$1async function $2(");

  // ------------------------------------------------------------
  // 1c. Extract all user-defined function names
  // ------------------------------------------------------------
  const functionNames = [...code.matchAll(/async function\s+([A-Za-z0-9_]+)\s*\(/g)]
    .map(m => m[1]);

  // ------------------------------------------------------------
  // 1d. Add "await" ONLY to calls of those functions
  // ------------------------------------------------------------
  for (const name of functionNames) {
    // Skip task functions later (we will prefix them)
    if (name.startsWith("__task_")) continue;

    // Match standalone calls:   NAME(...);
    const callRegex = new RegExp(`(^|\\s)(${name})\\((.*?)\\);`, "gm");
    code = code.replace(callRegex, `$1await $2($3);`);
  }

  console.log("Generated code:\n", code);
  logStatus("Running program...");

  window.stopRequested = false;
  window.deviceManager.clearOptional?.();
  window.deviceManager.programStarting?.();   // "was pressed" / "new scan" memories from before Run are dropped
  window.hmiTags?.programStarting();   // HMI: operator changes / presses from before Run are dropped (values kept)
  window.hmiTagsErrorEnd = false;
  window.topicBus?.start();   // topics: collect from now on, every slot empty
  window.mqttClient?.start();   // MQTT: no subscriptions, no values (the connection stays)

  // 2. Wrap the generated code in an async IIFE
  const asyncWrapper = new Function(
    "getDeviceByName",
    "deviceManager",
    "shouldStop",
    "__runShouldStop",   // the Run's check, for tasks (inside a task, shouldStop is the task's own)
    `
      return (async () => {
        ${code}
      })();
    `
  );

  const myRun = ++runGeneration;
  const isCurrentRun = () => myRun === runGeneration;
  const runShouldStop = () => {
    if (window.stopRequested || !isCurrentRun()) throw new Error("Program stopped");
  };

  let exec = null;
  try {
    // 3. Execute the wrapped async program
    exec = asyncWrapper(
      name => window.getDeviceByName(name),
      window.deviceManager,
      runShouldStop,
      runShouldStop
    );
    currentExecution = exec;

    await exec;

//    if (!window.stopRequested) {
//      logStatus("Program finished.");
//    }

  } catch (err) {
    // an older Run ending late stays silent (it must not stop the tasks of the new one)
    if (!window.stopRequested && isCurrentRun()) {
      logStatus(err);
      console.error(err);
      window.hmiTags?.programEnded("error");   // System.state = "stopped by an error"
      window.hmiTagsErrorEnd = true;
      NamedTask.stopAll();
      NamedEventTimer.cancelAll();
    }
  } finally {
    if (currentExecution === exec) currentExecution = null;
    if (isCurrentRun()) {
      onProgramFinished(window.stopRequested);
      workspace.highlightBlock(null);
    }
  }
};

// ---------------- STOP PROGRAM (Option A) ----------------

// The STOP button, and the loss of a device that is not optional (deviceManager.handleDeviceLost)
async function stopProgramAndDevices() {
  // Stop the program FIRST: while the devices are being stopped (each stop awaits a reply), a running
  // loop must not send new motor commands, or they reach the device after the stop and restart the motor
  // Tasks may still run after the main flow ended ("Program finished"): STOP must stop them too, waits included
  const tasksRunning = Object.values(window.NamedTaskState || {}).some(s => s?.running);
  if (window.isProgramRunning || tasksRunning) window.stopRequested = true;
  wakeProgramSleeps();   // wait blocks end now (they see the stop)
  NamedTask.stopAll();
  NamedEventTimer.cancelAll();
  window.topicBus?.stop();   // topics: every slot empty, collecting stops
  window.mqttClient?.stop();   // MQTT: unsubscribe, every value forgotten (the connection stays)

  logStatus("Stopping all Devices...");

  for (const dev of [...window.deviceManager.devices]) {   // a copy: a device lost meanwhile leaves the list
    try {
      if (dev.stopGamepad) {
        // Gamepad: rumble off
        await dev.stopGamepad();
      } else if (dev.portsOff) {
        // LEGO Interface A
        await dev.portsOff();
      } else if (dev.outOff) {
        // LEGO Interface B
        for (let port = 1; port <= 8; port++) {
          await dev.outOff(port);
        }
        dev.cancelVLL(); // Cancel any ongoing VLL command
      } else if (dev.mot) {
        // RCX: motors A, B, C off in one packet without waiting for replies (every RCX in sight stops its
        // motors; the programs inside the RCX keep running)
        await dev.stopAllMotorsNow();
      } else if (dev.stopMotor) {
        // WeDo 1.0: stop all motors
        await dev.stopMotor();
      } else if (dev.stopAllMotors) {
        // LPF2/SPIKE/ESP32io: stop all motors
        await dev.stopAllMotors();
        if (dev.namePrefix==="TechM") dev.lightsOff(); // Technic Move Hub: turn off lights
      } else if (dev.piezoPlay) {
        // WeDo 2.0: stop all motors
        await dev.motorStop(1);
        await dev.motorStop(2);
      } else if (dev.setOutputState) {
        // NXT: stop all motors
        await dev.setOutputState(0xFF, 0, 0x01, 0, 0, 0x20);
      } else if (dev.motor_StopAll) {
        // PF IR: stop all motors of all channels
        await dev.motor_StopAll();
      } else if (dev.name.startsWith("SBrick")) {
        // SBrick: stop all motors / Lights
        dev.queueActive = false;
        await dev.commandQueue;
        await dev.motorStopAll();
        await dev._sendCommand(0x2C, [], false); // Stop Periodic adc readings
      } else if (dev.name.startsWith("Cubesp")) {
        // Circuit Cubes: stop all motors / Lights
        await dev.motorStopAll();
      } else if (dev.name.startsWith("VLL")) {
        // VLL (FTDI DTR Pin)
        dev.cancelVLL(); // Cancel any ongoing VLL command
      }

    } catch (err) {
      console.warn("Output stop error:", err);
    }
  }

  if (!window.isProgramRunning && !tasksRunning) return;

  window.stopRequested = true;

  logStatus("Stopping program...");

  logStatus("Program stopped (devices remain connected).");

  window.isProgramRunning = false;
  tasksOutliveProgram = false;
  const btn = document.getElementById("runBtn");
  btn.classList.remove("running");

}
window.stopProgramAndDevices = stopProgramAndDevices;
document.getElementById("stopBtn").onclick = () => stopProgramAndDevices();


// ---------------- CONNECT DEVICES ----------------
// Connects a device of the family "sel" (value of the connect dropdown). opts.name: the name to give it
// (reconnecting a greyed-out device); opts.connect: options for the driver's connect() (e.g. { device }
// to skip its picker). Returns the device, or null (cancelled / failed: deviceManager.lastConnectError).
async function connectByKey(sel, opts = {}) {
  const dm = window.deviceManager;
  const ctx = { key: sel, name: opts.name || null, connect: opts.connect };
  dm.connectContext = ctx;
  try {
    return await connectBySwitch(sel);
  } finally {
    if (dm.connectContext === ctx) dm.connectContext = null;
  }
}
window.connectByKey = connectByKey;

async function connectBySwitch(sel) {
  let dev = null;

  switch (sel) {
    case "A":
      dev = await window.deviceManager.connectLegoInterfaceA();
      break;

    case "A_V2":
      dev = await window.deviceManager.connectLegoInterfaceA_v2();
      break;

    case "A_WS":
      const bridges = await discoverBridges();
      if (bridges.length === 0) {
        logStatus("No LEGO WS bridges found");
        console.log("[Bridge discovery] No bridges found.");
        return;
      }

      const selected = await showBridgePicker(bridges);
      if (!selected) {
        console.log("Bridge selection cancelled.");
        return;
      }

      console.log("Connecting to:", selected.wsUrl);

      dev = await window.deviceManager.connectLegoInterfaceA_ws(selected.wsUrl);
      break;

    case "B":
      dev = await window.deviceManager.connectLegoInterfaceB();
      break;

    case "RCXSER":
      window.useCyberMaster = false;
      dev = await window.deviceManager.connectRcx();   // your unified RCX/CM (Serial Tower)class
      break;

    case "RCXUSB":
      window.useCyberMaster = false;
      dev = await window.deviceManager.connectRcxUsb();   // your unified RCX USB IR Tower class
      break;

    case "CM":
      window.useCyberMaster = true;
      dev = await window.deviceManager.connectRcx();   // your unified RCX/CM class
      break;

    case "NXT":
      dev = await window.deviceManager.connectNxt();   // Bluetooth COM port (cancel its picker: USB picker)
      break;

    case "NXTUSB":
      dev = await window.deviceManager.connectNxt({ usb: true });   // WebUSB picker only
      break;

    case "WD1":
      dev = await window.deviceManager.connectLegoWeDo1();   // your unified RCX/CM class
      break;

    case "WD2":
      dev = await window.deviceManager.connectLegoWeDo2();   // your unified WeDo 2.0 class
      break;

    case "VLLSER":
      dev = await window.deviceManager.connectLegoVLL();   // your unified VLL Serial class
      break;

    case "LPF2":
      dev = await window.deviceManager.connectLegoLPF2();   // your unified LPF2 class
      break;

    case "SPIKE":
      dev = await window.deviceManager.connectLegoSpike3();   // your unified SPIKE class
      break;

    case "ToyPad":
      dev = await window.deviceManager.connectLegoToyPad();   // your unified ToyPad class
      break;

    case "SBrick":
      dev = await window.deviceManager.connectSBrick();
      break;

    case "PF_IR":
      dev = await window.deviceManager.connectLegoPFIR();   // your unified PF IR class
      break;

    case "PF_IR_RCX":
      dev = await window.deviceManager.connectLegoPFIRrcx();   // your unified PF IR RCX class
      break;
    
    case "CUBESP":
      dev = await window.deviceManager.connectCCubesESP32();
      break;
    
    case "ESP32io":
      dev = await window.deviceManager.connectESP32io();
      break;

    case "GAMEPAD":
      dev = await window.deviceManager.connectGamepad();
      break;

    case "DUALSENSE":
      dev = await window.deviceManager.connectDualSense();
      break;

    default:
      console.warn("Unknown device type:", sel);
  }
  return dev;
}

document.getElementById("connectDeviceBtn").onclick = async () => {
  if (deviceConnectBusy) return;
  const sel = document.getElementById("deviceSelect").value;
  let dev = null;
  setDeviceConnectBusy(true);
  try {
    dev = await connectByKey(sel);
  } finally {
    setDeviceConnectBusy(false);
  }
  // Success is already logged by the Device Manager / the driver
  if (!dev) logStatus("Connection cancelled or device not responding.");   // user cancelled OR handshake failed

  refreshDevicesPanel();
};


// ---------------- DISCONNECT ALL ----------------

document.getElementById("disconnectBtn").onclick = async () => {
  try {
    await window.deviceManager.disconnectAll();
  //  logStatus("Disconnected all devices.");  // Already in devicemanager
    refreshDevicesPanel();
  } catch (err) {
    logStatus("Disconnect error: " + err);
  }
};

// ---------------- DISCONNECT SELECTED DEVICE ----------------

document.getElementById("disconnectOneBtn").onclick = async () => {
  const name = selectedDeviceName;
  if (!name) return;
  const btn = document.getElementById("disconnectOneBtn");
  btn.disabled = true;
  try {
    await window.deviceManager.disconnectDevice(name);
  } catch (err) {
    logStatus(`Disconnect error (${name}): ${err?.message || err}`);
  }
  refreshDevicesPanel();   // the device stays selected, greyed out: Connect connects it again
};

// ---------------- CONNECT SELECTED / ALL GREYED-OUT DEVICES ----------------

document.getElementById("connectOneBtn").onclick = () => connectSelectedDevice();

// One device after the other. Only the devices that need no picker: Chrome opens one picker per click,
// the others stay greyed out with "click Connect to choose it".
document.getElementById("connectAllBtn").onclick = async () => {
  const dm = window.deviceManager;
  if (deviceConnectBusy || !dm.known.length) return;
  const names = dm.known.map(k => k.name);
  let ok = 0, picker = 0, failed = 0;
  setDeviceConnectBusy(true);
  try {
    logStatus(`Connect all: ${names.length} device(s)...`);
    for (const name of names) {
      if (dm.isConnected(name) || !dm.known.some(k => k.name === name)) continue;
      const r = await dm.reconnect(name, { allowPicker: false });
      if (r.ok) ok++;
      else if (r.needsPicker) picker++;
      else failed++;
    }
  } finally {
    setDeviceConnectBusy(false);
    refreshDevicesPanel();
  }
  logStatus(`Connect all: ${ok} connected` +
    (picker ? `, ${picker} to choose in the picker (select it, click Connect)` : "") +
    (failed ? `, ${failed} failed` : ""));
};

// ---------------- SAVE PROJECT ----------------

// The Blockly workspace + "legoDevices": the connection data of the connected and greyed-out devices,
// so Load can show them greyed out and Connect / Connect all can connect them again (Blockly ignores
// this extra key when it loads the file).
function projectJson() {
  const json = Blockly.serialization.workspaces.save(Blockly.getMainWorkspace());
  const devices = window.deviceManager?.exportDevices?.() || [];
  if (devices.length) json.legoDevices = { version: 1, devices };
  const hmi = window.hmiTags?.exportHmi();   // tags (with their values), screen, widgets, pictures
  if (hmi) json.legoHmi = hmi;
  return json;
}

document.getElementById("saveBtn").onclick = async () => {
  const text = JSON.stringify(projectJson(), null, 2);

  if (currentProjectFileHandle) {
    isDirty = false;
    updateProjectNameField();

    let perm = await currentProjectFileHandle.queryPermission({ mode: "readwrite" });

    if (perm !== "granted") {
      // Instead of requesting permission, fallback to Save As
      return saveProjectAs();
    }

    const writable = await currentProjectFileHandle.createWritable();
    await writable.write(text);
    await writable.close();
    logStatus(`Saved: ${currentProjectName}.json`);
    return;
  }

  await saveProjectAs();
};

// ---------------- SAVE AS PROJECT ----------------
async function saveProjectAs() {
  const text = JSON.stringify(projectJson(), null, 2);

  const handle = await projectFilePicker("showSaveFilePicker", {
  //  id: currentProjectName,
    suggestedName: currentProjectName + ".json",
    types: [
      {
        description: "LEGO Project",
        accept: { "application/json": [".json"] }
      }
    ]
  });

  currentProjectFileHandle = handle;
  rememberProjectFolder(handle); // Remember for next time, also after a reload
  currentProjectName = handle.name.replace(/\.json$/, "");

  isDirty = false;
  updateProjectNameField();

  const writable = await handle.createWritable();
  await writable.write(text);
  await writable.close();

  logStatus(`Saved as: ${currentProjectName}.json`);
}

document.getElementById("saveAsBtn").onclick = saveProjectAs;


// ---------------- LOAD PROJECT ----------------

// Projects saved with older block versions: rewrite them before Blockly loads them.
// legoa2_out: field CMD "ON" / "OFF" -> Boolean input STATE with a Legoa_onoff shadow.
function upgradeOldBlocks(node) {
  if (Array.isArray(node)) { node.forEach(upgradeOldBlocks); return; }
  if (!node || typeof node !== "object") return;
  if (node.type === "legoa2_out" && node.fields && "CMD" in node.fields) {
    const on = node.fields.CMD !== "OFF";
    delete node.fields.CMD;
    node.inputs ??= {};
    if (!node.inputs.STATE) {
      node.inputs.STATE = { shadow: { type: "Legoa_onoff", fields: { STATE: on ? "TRUE" : "FALSE" } } };
    }
  }
  for (const k in node) upgradeOldBlocks(node[k]);
}

document.getElementById("loadBtn").onclick = async () => {
  if (isDirty) {
    const ok = await openConfirmDialog(
      "You have unsaved changes. Load another project anyway?"
    );
    if (!ok) return;
  }

  const [handle] = await projectFilePicker("showOpenFilePicker", {
  //  id: currentProjectName,
    types: [
      {
        description: "LEGO Project",
        accept: { "application/json": [".json"] }
      }
    ]
  });

  const file = await handle.getFile();
  const text = await file.text();
  const json = JSON.parse(text);
  upgradeOldBlocks(json);
  extractTasksFromJson(json);

  // HMI first: the blocks' tag dropdowns then find their tags
  window.hmiTags?.importHmi(json.legoHmi);

  try {
    Blockly.Events.disable();
    workspace.clear();
    Blockly.serialization.workspaces.load(json, workspace);
  } finally {
    Blockly.Events.enable();
  }
  window.hmiHost?.projectChanged();

  // Its devices that are not connected: greyed out in the Devices list (Connect / Connect all)
  const waiting = window.deviceManager.importDevices(json.legoDevices?.devices);
  if (waiting) logStatus(`${waiting} device(s) of this project not connected: select one and click Connect, or Connect all`);


  currentProjectFileHandle = handle;
  // Request write permission immediately after loading
  const perm = await currentProjectFileHandle.requestPermission({ mode: "read" });

  rememberProjectFolder(handle); // Remember for next time, also after a reload
  currentProjectName = handle.name.replace(/\.json$/, "");

  isDirty = false;
  updateProjectNameField();

  logStatus(`Loaded: ${currentProjectName}.json`);
};


document.getElementById("clearStatusBtn").onclick = () => {
  document.getElementById("statusLog").textContent = "";
};

// The checkbox may be commented out in index.html: without this check the line threw and stopped the rest of main.js
const debugPacketsBox = document.getElementById("debugPackets");
if (debugPacketsBox) debugPacketsBox.onchange = e => {
  debugLogPackets = e.target.checked;
  window.debugLogPackets = debugLogPackets;
  console.log("Debug packet logging:", debugLogPackets);
};

document.getElementById("highlightToggle").onchange = e => {
  highlightToggle = e.target.checked;
  window.highlightToggle = highlightToggle;
  console.log("Highlight execution:", highlightToggle);
};

/*
document.getElementById("useCyberMaster").onchange = e => {
  useCyberMaster = e.target.checked;
  window.useCyberMaster = useCyberMaster;
  console.log("Using CyberMaster:", useCyberMaster);
};
*/

// ---------------- NEW PROJECT ----------------

document.getElementById("newProjectBtn").onclick = async () => {
  if (isDirty) {
    const ok = await openConfirmDialog(
      "You have unsaved changes. Create a new project anyway?"
    );
    if (!ok) return;
  }

  // Clear Blockly workspace
//  try {
//    Blockly.Events.disable();
    workspace.clear();
//  } finally {
//    Blockly.Events.enable();
//  }

  // Reset project metadata
  currentProjectName = "lego-project";
  currentProjectFileHandle = null;
  //currentProjectFileHandleForStartIn = null;

  // Update UI
  isDirty = false;
  updateProjectNameField();

  window.deviceManager.clearKnown();   // greyed-out devices belonged to the previous project
  window.hmiTags?.clear();   // no HMI tags / screen
  window.hmiHost?.projectChanged();

  logStatus("New project created.");
};


workspace.addChangeListener(function(event) {
  // --- 1. Ignore UI-only events (toolbox clicks, selections, drags) ---
  if (event.isUiEvent) return;

  // --- 2. Mark workspace as dirty (your existing logic) ---
  if (!isDirty) {
    isDirty = true;
    updateProjectNameField();
  }

  // --- 3. TASK DELETED (including trashcan move) ---
  if (event.type === Blockly.Events.BLOCK_DELETE) {
    const xml = event.oldXml;
    const deletedNames = [];

    // Recursively scan deleted XML for task_definition blocks
    function scan(xmlNode) {
      if (!xmlNode) return;

      if (xmlNode.getAttribute) {
        const type = xmlNode.getAttribute("type");
        if (type === "task_definition" || type === "task_loop_definition") {
          const field = xmlNode.querySelector('field[name="TASK"]');
          if (field) deletedNames.push(field.textContent);
        }
      }

      for (const child of xmlNode.children || []) {
        scan(child);
      }
    }

    scan(xml);

    // Remove deleted task names from registry
    for (const name of deletedNames) {
      const idx = window.TaskRegistry.indexOf(name);
      if (idx !== -1) window.TaskRegistry.splice(idx, 1);
    }

    // Fix dropdowns in all blocks
    const blocks = workspace.getAllBlocks(false);
    for (const block of blocks) {
      const field = block.getField("TASK");
      if (field) {
        const value = field.getValue();
        if (!window.TaskRegistry.includes(value)) {
          const fallback = window.TaskRegistry[0] || "__none__";
          field.setValue(fallback);
        }
      }
    }
  }

  // --- 4. TASK RESTORED FROM TRASH (BLOCK_CREATE) ---
  // Unique name on creation + add to registry if new
  if (event.type === Blockly.Events.BLOCK_CREATE) {
    const ids = event.ids || [];

    for (const id of ids) {
      const block = workspace.getBlockById(id);
      if (!block) continue;

      // --- FIX: Ignore toolbox flyout clones ---
      if (block.isInFlyout) continue;

      if (block.type === "task_definition" || block.type === "task_loop_definition") {

        // 1. Read the name from the block (usually "Task1")
        let name = block.getFieldValue("TASK");
        if (block.getParent()) continue;

        // 2. If the name already exists, generate a unique one
        if (window.TaskRegistry.includes(name)) {
          const base = "Task";
          let counter = 1;
          while (window.TaskRegistry.includes(base + counter)) {
            counter++;
          }
          name = base + counter;

          block.setFieldValue(name, "TASK");
        }

        // 3. Update oldTaskName for rename logic
        block.oldTaskName = name;

        // 4. Add to registry
        if (!window.TaskRegistry.includes(name)) {
          window.TaskRegistry.push(name);
        }
      }
    }
  }

});


// HMI host: needs the workspace (tag rename in the blocks, "Used by", jump to a block)
window.hmiHost?.init(workspace);

// ------------------------------  Keyboard shortcuts ------------------------------
document.addEventListener("keydown", onShortcut, { capture: true });

function onShortcut(e) {
  // Do not interfere with typing in text fields
  if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;

  const key = e.key.toLowerCase();

  // --- Ctrl+S → Save ---
  if (e.ctrlKey && !e.shiftKey && key === "s") {
    e.preventDefault();
    document.getElementById("saveBtn").click();
    return;
  }

  // --- Ctrl+Shift+S → Save As ---
  if (e.ctrlKey && e.shiftKey && key === "s") {
    e.preventDefault();
    document.getElementById("saveAsBtn").click();
    return;
  }

  // --- Ctrl+O → Load ---
  if (e.ctrlKey && key === "o") {
    e.preventDefault();
    document.getElementById("loadBtn").click();
    return;
  }

  // --- Ctrl+Alt+N → New Project ---
  if (e.ctrlKey && e.altKey && key === "n") {
    e.preventDefault();
    document.getElementById("newProjectBtn").click();
    return;
  }
}


// ------------------------------
// PWA Service Worker Registration
// ------------------------------
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./service-worker.js").then(reg => {

    // If there's an updated SW waiting, activate it immediately
    if (reg.waiting) {
      reg.waiting.postMessage({ type: "SKIP_WAITING" });
    }

    // If a new SW is installed, activate it immediately
    reg.addEventListener("updatefound", () => {
      const newWorker = reg.installing;
      newWorker.addEventListener("statechange", () => {
        if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
          newWorker.postMessage({ type: "SKIP_WAITING" });
        }
      });
    });

    // Reload when the new SW takes control: at most once per 10 s (shared with the handler in index.html).
    // Right after a deploy, GitHub Pages' servers can answer with the old and the new version in turn: every
    // reload then found a "new" service worker and reloaded again (owner, 2026-12-17: the page kept reloading).
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      window.swReloadOnce?.();
    });

  });
}

window.addEventListener("DOMContentLoaded", () => {
  const label = document.getElementById("version-label");
  if (label) {
    label.textContent = "Version: " + LEGO_BLOCKLY_VERSION;
  }
});
