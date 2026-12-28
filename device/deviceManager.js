// device/deviceManager.js

import { LegoInterfaceA } from './DeviceLegoA.js';
import { LegoInterfaceA_v2 } from './DeviceLegoA_v2.js';
import { LegoInterfaceA_ws } from './DeviceLegoA_ws.js';
import { LegoInterfaceB } from './DeviceLegoB.js';
import { LegoRcx } from './DeviceLegoRcx.js';
import { LegoNxt } from './DeviceLegoNxt.js';
import { LegoWeDo1 } from './DeviceLegoWeDo1.js';
import { LegoWeDo2 } from './DeviceLegoWeDo2.js';
import { LegoVLL } from './DeviceLegoVLL.js';
import { LegoLPF2 } from './DeviceLegoLPF2.js';
import { LegoSpike3 } from './DeviceLegoSpike3.js';
import { LegoToyPad } from './DeviceLegoToyPad.js';
import { SBrick } from './DeviceSBrick.js';
import { LegoPFIR } from './DeviceLegoPFIR.js';
import { LegoPFIRrcx } from './DeviceLegoPFIRrcx.js';
import { CCubesESP32BLE } from './DeviceCCubesESP32BLE.js';
import { ESP32io } from './DeviceESP32io.js';
import { GenericGamepad } from './DeviceGamepad.js';
import { DualSense } from './DeviceDualSense.js';

// -------------------------
// Screen Wake Lock Support
// -------------------------
let wakeLock = null;

async function requestWakeLock() {
  if (!hasConnectedDevices()) return;

  try {
    wakeLock = await navigator.wakeLock.request("screen");
    console.log("[WakeLock] Activated");

    wakeLock.addEventListener("release", () => {
      console.log("[WakeLock] Released");

      // Re-request ONLY if:
      // - tab is visible
      // - device is still connected
      if (document.visibilityState === "visible" && hasConnectedDevices()) {
        console.log("[WakeLock] Re-requesting after release");
        requestWakeLock();
      }
    });

  } catch (err) {
    console.warn("[WakeLock] Error:", err);
  }
}

function releaseWakeLock() {
  try {
    if (wakeLock) {
      wakeLock.release();
      wakeLock = null;
      console.log("[WakeLock] Manually released");
    }
  } catch (err) {
    console.warn("[WakeLock] Release error:", err);
  }
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && hasConnectedDevices()) {
    console.log("[WakeLock] Tab visible — re-requesting");
    requestWakeLock();
  }
});

// Prevent Chrome from marking the page as idle (keeps Wake Lock alive)
setInterval(() => {
  window.dispatchEvent(new Event("mousemove"));
}, 120000); // every 2 minutes


// -------------------------
// Reconnection helpers
// -------------------------

// Driver classes by constructor name (saved in the project as "cls"). A class with a static
// "reconnect" description ({ transport: "ble", filters, optionalServices }) can be reconnected
// without its picker; the others open their usual picker (with the saved name kept).
const DRIVER_CLASSES = {
  LegoInterfaceA, LegoInterfaceA_v2, LegoInterfaceA_ws, LegoInterfaceB, LegoRcx, LegoNxt, LegoWeDo1,
  LegoWeDo2, LegoVLL, LegoLPF2, LegoSpike3, LegoToyPad, SBrick, LegoPFIR, LegoPFIRrcx, CCubesESP32BLE, ESP32io,
  GenericGamepad, DualSense
};

/** Resolves true when the Bluetooth device advertises within ms (it is on and in range), false if not.
 *  True at once when watchAdvertisements() is not available (Chrome without the new permissions backend). */
function waitForAdvertisement(device, ms) {
  if (typeof device?.watchAdvertisements !== "function") return Promise.resolve(true);
  return new Promise(resolve => {
    const ac = new AbortController();
    let done = false;
    const finish = (seen) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      device.removeEventListener("advertisementreceived", onAdv);
      try { ac.abort(); } catch (_) {}
      resolve(seen);
    };
    const onAdv = () => finish(true);
    const timer = setTimeout(() => finish(false), ms);
    device.addEventListener("advertisementreceived", onAdv);
    device.watchAdvertisements({ signal: ac.signal }).catch(() => finish(true));   // cannot watch: just try to connect
  });
}

/** Awaits promise; after ms calls onTimeout() (which must make the promise settle) and waits for it. */
async function settleWithTimeout(promise, ms, onTimeout) {
  let timer, timedOut = false;
  const tick = new Promise(res => { timer = setTimeout(() => { timedOut = true; res(); }, ms); });
  await Promise.race([promise.then(() => {}, () => {}), tick]);
  clearTimeout(timer);
  if (timedOut) {
    try { onTimeout?.(); } catch (_) {}
    const late = await Promise.race([promise.then(v => v, () => null), new Promise(r => setTimeout(() => r(null), 5000))]);
    if (late) return late;
    throw new Error(`no answer after ${Math.round(ms / 1000)} s: is it switched on and in range?`);
  }
  return promise;
}


function hasConnectedDevices() {
  return window.deviceManager?.devices?.length > 0;
}



// ---------------- Devices panel reconnection: serial / USB / HID transports ----------------
// connect() option that carries the found object, per transport
const LOCAL_OPT = { serial: "port", usb: "usbDevice", hid: "hidDevice" };

/** Connection data of a driver without getConnectionInfo(), read from its live transport object. */
function transportInfo(dev) {
  if (!dev.constructor?.reconnect) return null;
  const bt = dev.device;
  if (bt?.gatt && bt.id) {
    return { info: { transport: "ble", id: bt.id, bleName: bt.name || null, hubName: dev.hubName || null }, handle: bt };
  }
  const usb = [dev.usbDevice, dev.device].find(x => x && typeof x.claimInterface === "function");
  if (usb) {
    return { info: { transport: "usb", vendorId: usb.vendorId, productId: usb.productId,
                     serialNumber: usb.serialNumber || null, productName: usb.productName || null }, handle: usb };
  }
  const hid = [dev.hidDevice, dev.device].find(x => x && typeof x.sendReport === "function");
  if (hid) {
    return { info: { transport: "hid", vendorId: hid.vendorId, productId: hid.productId, productName: hid.productName || null }, handle: hid };
  }
  const port = dev.port;
  if (port && typeof port.getInfo === "function" && typeof port.open === "function") {
    let pi = {};
    try { pi = port.getInfo() || {}; } catch (_) {}
    const info = { transport: "serial", usbVendorId: pi.usbVendorId ?? null, usbProductId: pi.usbProductId ?? null,
                   bluetoothServiceClassId: pi.bluetoothServiceClassId ?? null };
    // A gateway that sends a board ID (Interface A sketches): it tells identical ports apart, and id lets a fresh
    // Connect of the same board take its greyed-out name (as for BLE)
    if (dev.boardId) { info.boardId = dev.boardId; info.id = "board:" + dev.boardId; }
    return { info, handle: port };
  }
  return null;
}

/** The driver class's reconnect settings for one transport: { transport: "ble", … } or { serial: {}, usb: {} }. */
function reconnectSpec(cls, transport) {
  const rc = DRIVER_CLASSES[cls]?.reconnect;
  if (!rc || !transport) return null;
  if (rc.transport === transport) return rc;
  return rc[transport] || null;
}

function localIsOpen(x, transport) {
  return transport === "serial" ? !!(x.readable || x.writable) : !!x.opened;
}

function localMatches(info, x, transport) {
  const same = (a, b) => (a ?? null) === (b ?? null);
  if (transport === "serial") {
    let pi = {};
    try { pi = x.getInfo?.() || {}; } catch (_) {}
    return same(info.usbVendorId, pi.usbVendorId) && same(info.usbProductId, pi.usbProductId) &&
           same(info.bluetoothServiceClassId, pi.bluetoothServiceClassId);
  }
  if (x.vendorId !== info.vendorId || x.productId !== info.productId) return false;
  return transport !== "usb" || !info.serialNumber || x.serialNumber === info.serialNumber;
}

export class DeviceManager {
  constructor() {
    this.devices = [];

    // Devices the user is disconnecting (Disconnect / Disconnect All): the BLE "gattserverdisconnected"
    // event their disconnect() fires must not be reported as a lost device
    this._closing = new Set();

    // Reconnection (Devices panel). Devices that were connected (this session, or in the loaded project)
    // and are not connected now: shown greyed out in the Devices list, connected again with "Connect".
    // Entry: { name, key (connect dropdown value), cls (driver class name), namePrefix, info (saved
    // connection data, or null), handle (live BluetoothDevice / port of this session, or null),
    // state: "idle" | "connecting" | "error", message }
    this.known = [];
    this._conn = new Map();      // connected device -> { key, info, handle } (recorded by _addDevice)
    this._handles = new Map();   // connection id -> live object of this session (BluetoothDevice...)
    this.connectContext = null;  // { key, name, connect } while main.js connectByKey() runs
    this.lastConnectError = null;

    // Name management
    this.usedNames = new Set();
    this.freeNames = [];

    // Optional devices of the running program ("device ... is optional" block): when one is missing,
    // its blocks do nothing / read 0, and losing it does not stop the program
    this.optionalNames = new Set();
    this._absentLogged = new Set();
  }

  // -------------------------
  // Optional devices
  // -------------------------

  /** Called when a program starts: no device is optional until the program says so. */
  clearOptional() {
    this.optionalNames.clear();
    this._absentLogged.clear();
    for (const d of this.devices) d.clearCubeOptional?.();   // Circuit Cubes gateway: optional cubes
  }

  /** Called when a program starts (Run): each driver drops the events it kept while no program ran
   *  ("was pressed", "new barcode", "colour was"...), so they cannot trigger actions at once. */
  programStarting() {
    for (const d of this.devices) {
      try { d.onProgramStart?.(); } catch (e) { console.warn(`[DeviceManager] ${d.name}: onProgramStart failed`, e); }
    }
  }

  setOptional(name) {
    name = String(name ?? "").trim();
    if (!name) return;
    this.optionalNames.add(name);
    if (!this.devices.some(d => d.name === name)) this._logAbsent(name);
  }

  isOptional(name) {
    return this.optionalNames.has(name);
  }

  /** True when a device with this name is connected (in the Devices list). */
  isConnected(name) {
    return this.devices.some(d => d.name === String(name ?? "").trim());
  }

  _logAbsent(name) {
    if (this._absentLogged.has(name)) return;
    this._absentLogged.add(name);
    window.logStatus?.(`${name} not connected: its blocks are skipped (optional device)`);
  }

  // -------------------------
  // Name Allocation (generalized)
  // -------------------------

  _allocateName(prefix) {
    // Reuse freed names matching this prefix
    for (let i = 0; i < this.freeNames.length; i++) {
      const name = this.freeNames[i];
      if (name.startsWith(prefix)) {
        this.freeNames.splice(i, 1);
        this.usedNames.add(name);
        return name;
      }
    }

    // Otherwise create next prefix#
    let i = 1;
    while (this.usedNames.has(`${prefix}${i}`)) {
      i++;
    }

    const name = `${prefix}${i}`;
    this.usedNames.add(name);
    return name;
  }

  _freeName(name) {
    if (!name) return;
    if (this.usedNames.has(name)) {
      this.usedNames.delete(name);
      this.freeNames.push(name);
    }
  }

  /** Name for the device being connected: the saved name when reconnecting a known device (main.js
   *  connectByKey sets connectContext.name), claimed in the name tables; null = the driver allocates one. */
  _takeWantedName() {
    const name = this.connectContext?.name;
    if (!name || this.devices.some(d => d.name === name)) return null;
    const i = this.freeNames.indexOf(name);
    if (i >= 0) this.freeNames.splice(i, 1);
    this.usedNames.add(name);
    return name;
  }

  /** The driver's connection data (getConnectionInfo(): { info, handle }), else what was recorded at connect. */
  _liveInfo(dev) {
    let live = null;
    try { live = dev.getConnectionInfo?.() || null; } catch (_) {}
    if (!live && !dev.getConnectionInfo) live = transportInfo(dev);
    const prev = this._conn.get(dev);
    return { info: live?.info ?? prev?.info ?? null, handle: live?.handle ?? prev?.handle ?? null };
  }

  /** Called by _addDevice: remembers how the device was connected and drops its greyed-out entry. */
  _recordConnection(dev) {
    const live = this._liveInfo(dev);
    const key = this.connectContext?.key ?? this._conn.get(dev)?.key ?? null;
    this._conn.set(dev, { key, info: live.info, handle: live.handle });
    const id = live.info?.id;
    if (id && live.handle) this._handles.set(id, live.handle);

    // The same physical device as a greyed-out entry (same connection id) keeps that entry's name
    const twin = id && this.known.find(k => k.info?.id === id && k.key === key && k.name !== dev.name);
    if (twin && dev.name && !this.devices.some(d => d !== dev && d.name === twin.name)) {
      const old = dev.name;
      this._freeName(old);
      const i = this.freeNames.indexOf(twin.name);
      if (i >= 0) this.freeNames.splice(i, 1);
      this.usedNames.add(twin.name);
      dev.name = twin.name;
      window.logStatus?.(`${old} is the saved device ${twin.name}: renamed ${twin.name}`);
    }
    this.known = this.known.filter(k => k.name !== dev.name);
  }

  /** Called by _removeDevice: the device stays in the Devices list, greyed out. */
  _rememberDevice(dev) {
    const conn = this._conn.get(dev);
    const live = this._liveInfo(dev);
    this._conn.delete(dev);
    if (!dev.name || !conn?.key) return;
    this.known = this.known.filter(k => k.name !== dev.name);
    this.known.push({
      name: dev.name, key: conn.key, cls: dev.constructor.name, namePrefix: dev.namePrefix ?? null,
      info: live.info, handle: live.handle, state: "idle", message: ""
    });
  }

  // -------------------------
  // UI Helpers
  // -------------------------

  updateDeviceEntry(device) {
    window.updateDeviceEntry?.(device);
    window.refreshDevicesPanel?.();
  }

  appendLog(device, message) {
    window.appendLog?.(device, message);
  }

  // -------------------------
  // Device List Management
  // -------------------------

  _addDevice(dev, isLogSts = true) {
    this.devices.push(dev);
    this._recordConnection(dev);
    if (isLogSts) {
      window.logStatus?.(`Connected: ${dev.name}`);
    }
    window.renderDeviceEntry?.(dev);
    window.refreshDevicesPanel?.();
    // Activate wake lock when a device connects
    requestWakeLock();
  }

  _removeDevice(dev) {
    const idx = this.devices.indexOf(dev);
    if (idx < 0) {
      // Already removed (driver disconnect() and the manager can both call this), or never added (failed
      // connect after the name was allocated): free the name unless a connected device now has it
      if (dev.name && !this.devices.some(d => d.name === dev.name)) this._freeName(dev.name);
      return;
    }
    this._rememberDevice(dev);   // stays in the Devices list, greyed out
    this.devices.splice(idx, 1);

    // Free the name
    this._freeName(dev.name);

    window.logStatus?.(`Disconnected: ${dev.name}`);
    window.refreshDevicesPanel?.();

    // If no devices remain, release wake lock
    if (this.devices.length === 0) {
      releaseWakeLock();
    }    

  }

  // -------------------------
  // Connect LEGO Interface A
  // -------------------------

  async connectLegoInterfaceA() {
    const dev = new LegoInterfaceA(this._takeWantedName(), this);

    try {
      await dev.connect(this.connectContext?.connect);   // { port | usbDevice | hidDevice } when reconnecting a saved device
      this._addDevice(dev);
      return dev;

    } catch (err) {
      console.warn("Lego A Connection failed:", err);
      this.lastConnectError = err;
      await dev.disconnect();
      this._freeName(dev.name);
      return null;
    }
  }

  // -------------------------
  // Connect LEGO Interface A V2
  // -------------------------

  async connectLegoInterfaceA_v2() {
    const dev = new LegoInterfaceA_v2(this._takeWantedName(), this);

    try {
      await dev.connect(this.connectContext?.connect);   // { port | usbDevice | hidDevice } when reconnecting a saved device
      this._addDevice(dev);
      return dev;

    } catch (err) {
      console.warn("Lego A V2 Connection failed:", err);
      this.lastConnectError = err;
      await dev.disconnect();
      this._freeName(dev.name);
      return null;
    }
  }

  // -------------------------
  // Connect LEGO Interface A WS (WebSocket)
  // -------------------------

  async connectLegoInterfaceA_ws(url) {
    const dev = new LegoInterfaceA_ws(this._takeWantedName(), this, url);

    try {
      await dev.connect();
      this._addDevice(dev);
      return dev;

    } catch (err) {
      console.warn("Lego A WS Connection failed:", err);
      this.lastConnectError = err;
      await dev.disconnect();
      this._freeName(dev.name);
      return null;
    }
  }

  // -------------------------
  // Connect LEGO Interface B
  // -------------------------

  async connectLegoInterfaceB() {
    const dev = new LegoInterfaceB(this._takeWantedName(), this);

    try {
      await dev.connect(this.connectContext?.connect);   // { port | usbDevice | hidDevice } when reconnecting a saved device
      this._addDevice(dev);
      return dev;

    } catch (err) {
      console.warn("Lego B Connection failed:", err);
      this.lastConnectError = err;
      await dev.forceDisconnect();
      this._freeName(dev.name);
      return null;
    }
  }

  // -------------------------
  // Connect LEGO RCX Serial IR Tower OR CyberMaster Serial Radio Tower)
  // -------------------------

  async connectRcx() {
    const dev = new LegoRcx(this._takeWantedName(), this);

    try {
      await dev.connect(this.connectContext?.connect?.port || null);   // saved serial tower port when reconnecting
      if (dev.status === "Connected") {
        this._addDevice(dev);
        return dev;
      } else {
        return null;
      }

    } catch (err) {
      console.warn("RCX connection failed:", err);
      this.lastConnectError = err;
      await dev.disconnect();
      return null;
    }
  }

  // -------------------------
  // Connect LEGO RCX USB IR TOWER
  // -------------------------

  async connectRcxUsb() {
    const dev = new LegoRcx(this._takeWantedName(), this);

    try {
      await dev.connectUsbTower(this.connectContext?.connect?.usbDevice || null);   // saved USB tower when reconnecting
      if (dev.status === "Connected") {
        this._addDevice(dev);
        return dev;
      } else {
        return null;
      }

    } catch (err) {
      console.warn("RCX USB IR Tower connection failed:", err);
      this.lastConnectError = err;
      await dev.disconnect();
      return null;
    }
  }

  // -------------------------
  // Connect LEGO NXT
  // -------------------------

  async connectNxt(mode = {}) {
    const dev = new LegoNxt(this._takeWantedName(), this);

    try {
      await dev.connect({ ...mode, ...(this.connectContext?.connect || {}) });   // { port | usbDevice | hidDevice } when reconnecting a saved device
      if (dev.status === "Connected") {
        this._addDevice(dev);
        return dev;
      } else {
        return null;
      }

    } catch (err) {
      console.warn("NXT connection failed:", err);
      this.lastConnectError = err;
      await dev.disconnect();
      return null;
    }
  }

  // -------------------------
  // Connect LEGO WeDo 1.0
  // -------------------------

  async connectLegoWeDo1() {
    const dev = new LegoWeDo1(this._takeWantedName(), this);

    try {
      await dev.connect(this.connectContext?.connect);   // { port | usbDevice | hidDevice } when reconnecting a saved device
      if (dev.status === "Connected") {
        this._addDevice(dev);
        return dev;
      } else {
        return null;
      }

    } catch (err) {
      console.warn("WeDo 1.0 connection failed:", err);
      this.lastConnectError = err;
      await dev.disconnect();
      return null;
    }
  }

  // -------------------------
  // Connect LEGO WeDo 2.0
  // -------------------------

  async connectLegoWeDo2() {
    const dev = new LegoWeDo2(this._takeWantedName(), this);

    try {
      await dev.connect(this.connectContext?.connect);   // { device } when reconnecting a saved device
      this._addDevice(dev, false); // Don't log status here, WeDo2 logs its own status
      return dev;

    } catch (err) {
      console.warn("Lego WeDo 2.0 Connection failed:", err);
      this.lastConnectError = err;
      await dev.disconnect();
      this._freeName(dev.name);
      return null;
    }
  }
  
  // -------------------------
  // Connect LEGO VLL Serial
  // -------------------------

  async connectLegoVLL() {
    const dev = new LegoVLL(this._takeWantedName(), this);

    try {
      await dev.connect(this.connectContext?.connect);   // { port | usbDevice | hidDevice } when reconnecting a saved device
      this._addDevice(dev);
      return dev;

    } catch (err) {
      console.warn("Lego VLL Connection failed:", err);
      this.lastConnectError = err;
      await dev.disconnect();
      this._freeName(dev.name);
      return null;
    }
  }
  
  // -------------------------
  // Connect LEGO LPF2
  // -------------------------

  async connectLegoLPF2() {
    const dev = new LegoLPF2(this._takeWantedName(), this);

    try {
      await dev.connect(this.connectContext?.connect);   // { device } when reconnecting a saved hub
      this._addDevice(dev, false); // Don't log status here, LPF2 logs its own status
      return dev;

    } catch (err) {
      console.warn("Lego LPF2 Connection failed:", err);
      this.lastConnectError = err;
      await dev.disconnect();
      this._freeName(dev.name);
      return null;
    }
  }

  // -------------------------
  // Connect LEGO SPIKE 3
  // -------------------------

  async connectLegoSpike3() {
    const dev = new LegoSpike3(this._takeWantedName(), this);

    try {
      await dev.connect(this.connectContext?.connect);   // { device } when reconnecting a saved device
      this._addDevice(dev, false); // Don't log status here, SPIKE logs its own status
      return dev;

    } catch (err) {
      console.warn("Lego SPIKE Connection failed:", err);
      this.lastConnectError = err;
      await dev.disconnect();
      this._freeName(dev.name);
      return null;
    }
  }

  // -------------------------
  // Connect LEGO ToyPad (Lego Dimensions)
  // -------------------------

  async connectLegoToyPad() {
    const dev = new LegoToyPad(this._takeWantedName(), this);

    try {
      await dev.connect(this.connectContext?.connect);   // { port | usbDevice | hidDevice } when reconnecting a saved device
      this._addDevice(dev);
      return dev;

    } catch (err) {
      console.warn("Lego ToyPad Connection failed:", err);
      this.lastConnectError = err;
      await dev.disconnect();
      this._freeName(dev.name);
      return null;
    }
  }


  // -------------------------
  // Connect SBrick
  // -------------------------

  async connectSBrick() {
    const dev = new SBrick(this._takeWantedName(), this);

    try {
      await dev.connect();
      this._addDevice(dev, false); // Don't log status here, SBrick logs its own status
      return dev;

    } catch (err) {
      console.warn("SBrick Connection failed:", err);
      this.lastConnectError = err;
      await dev.disconnect();
      this._freeName(dev.name);
      return null;
    }
  }
  
  // -------------------------
  // Connect PF IR (ESP32 BLE gateway)
  // -------------------------

  async connectLegoPFIR() {
    const dev = new LegoPFIR(this._takeWantedName(), this);

    try {
      await dev.connect(this.connectContext?.connect);   // { device } when reconnecting a saved device
      this._addDevice(dev, false); // Don't log status here, PF IR logs its own status
      return dev;

    } catch (err) {
      console.warn("Lego PF IR ESP32 Connection failed:", err);
      this.lastConnectError = err;
      await dev.disconnect();
      this._freeName(dev.name);
      return null;
    }
  }
  
  // -------------------------
  // Connect PF IR (RCX Serial IR Tower)
  // -------------------------

  async connectLegoPFIRrcx() {
    const dev = new LegoPFIRrcx(this._takeWantedName(), this);

    try {
      await dev.connect(this.connectContext?.connect);   // { port | usbDevice | hidDevice } when reconnecting a saved device
      this._addDevice(dev, false); // Don't log status here, PF IR logs its own status
      return dev;

    } catch (err) {
      console.warn("Lego PF IR RCX Connection failed:", err);
      this.lastConnectError = err;
      await dev.disconnect();
      this._freeName(dev.name);
      return null;
    }
  }
  
  // -------------------------
  // Connect Circuit Cubes ESP32 Bridge
  // -------------------------

  async connectCCubesESP32() {
    const dev = new CCubesESP32BLE(this._takeWantedName(), this);

    try {
      await dev.connect(this.connectContext?.connect);   // { device } when reconnecting a saved device
      this._addDevice(dev, false); // Don't log status here, PF IR logs its own status
      return dev;

    } catch (err) {
      console.warn("Circuit Cubes Connection failed:", err);
      this.lastConnectError = err;
      await dev.disconnect();
      this._freeName(dev.name);
      return null;
    }
  }

  // -------------------------
  // Connect ESP32 Generic IO
  // -------------------------

  async connectESP32io() {
    const dev = new ESP32io(this._takeWantedName(), this);

    try {
      await dev.connect(this.connectContext?.connect);   // { device } when reconnecting a saved device
      this._addDevice(dev, false); // Don't log status here, ESP32io logs its own status
      return dev;

    } catch (err) {
      console.warn("ESP32io Connection failed:", err);
      this.lastConnectError = err;
      await dev.disconnect();
      this._freeName(dev.name);
      return null;
    }
  }

  // -------------------------
  // Connect a gamepad: any (Gamepad API) / PS5 DualSense (WebHID)
  // -------------------------
  connectGamepad() { return this._connectPad(new GenericGamepad(this._takeWantedName(), this)); }
  connectDualSense() { return this._connectPad(new DualSense(this._takeWantedName(), this)); }

  async _connectPad(dev) {
    try {
      await dev.connect(this.connectContext?.connect);   // { hidDevice } when reconnecting a saved DualSense
      this._addDevice(dev);
      dev.showNumber?.();   // after _addDevice: a known pad gets its saved name there
      return dev;
    } catch (err) {
      console.warn("Gamepad connection failed:", err);
      this.lastConnectError = err;
      // Connect button: say why (a reconnection from the Devices panel says it itself)
      if (err?.name !== "NotFoundError" && !this.connectContext?.name) window.logStatus?.(`Gamepad: ${err?.message || err}`);
      await dev.disconnect();
      this._freeName(dev.name);
      return null;
    }
  }

  // -------------------------
  // Reconnection (Devices panel: greyed-out devices, Connect, Connect all, saved with the project)
  // -------------------------

  /** Devices for the block dropdowns: connected ones + greyed-out ones (the fields the filters read). */
  listedDevices() {
    return [
      ...this.devices,
      ...this.known.map(k => ({ name: k.name, namePrefix: k.namePrefix, constructor: { name: k.cls }, isKnown: true }))
    ];
  }

  /** Connection data of the connected and greyed-out devices, saved in the project JSON ("legoDevices"). */
  exportDevices() {
    const list = [];
    for (const dev of this.devices) {
      const conn = this._conn.get(dev);
      if (!dev.name || !conn?.key) continue;
      list.push({ name: dev.name, key: conn.key, cls: dev.constructor.name, namePrefix: dev.namePrefix ?? null,
                  info: this._liveInfo(dev).info });
    }
    for (const k of this.known) {
      list.push({ name: k.name, key: k.key, cls: k.cls, namePrefix: k.namePrefix, info: k.info });
    }
    return list;
  }

  /** Loaded project: its devices that are not connected become the greyed-out entries. */
  importDevices(list) {
    this.known = [];
    for (const d of Array.isArray(list) ? list : []) {
      const name = String(d?.name ?? "").trim();
      if (!name || !d.key || this.devices.some(x => x.name === name) || this.known.some(k => k.name === name)) continue;
      const info = d.info && typeof d.info === "object" ? d.info : null;
      this.known.push({
        name, key: String(d.key), cls: String(d.cls || ""), namePrefix: d.namePrefix ?? null, info,
        handle: (info?.id && this._handles.get(info.id)) || null, state: "idle", message: ""
      });
    }
    window.refreshDevicesPanel?.();
    return this.known.length;
  }

  clearKnown() {
    this.known = [];
    window.refreshDevicesPanel?.();
  }

  forget(name) {
    const before = this.known.length;
    this.known = this.known.filter(k => k.name !== name || k.state === "connecting");
    window.refreshDevicesPanel?.();
    return this.known.length < before;
  }

  /** The Bluetooth device of a greyed-out entry without the picker: this session's object, else
   *  navigator.bluetooth.getDevices() (Chrome flag "new permissions backend"), else null. */
  async _findBleDevice(entry) {
    if (entry.handle) return entry.handle;
    const id = entry.info?.id;
    if (!id) return null;
    if (this._handles.has(id)) return this._handles.get(id);
    if (typeof navigator.bluetooth?.getDevices !== "function") return null;
    try {
      const found = (await navigator.bluetooth.getDevices()).find(d => d.id === id);
      if (found) this._handles.set(id, found);
      return found || null;
    } catch (_) {
      return null;
    }
  }

  /** Chrome's picker, filtered to the saved Bluetooth name(s): needs a click (user gesture). */
  _pickBleDevice(entry, rc) {
    const names = [...new Set([entry.info?.hubName, entry.info?.bleName].filter(Boolean))];
    const base = rc.filters?.length ? rc.filters : [{}];
    const filters = names.length ? names.flatMap(n => base.map(f => ({ ...f, name: n }))) : base;
    return navigator.bluetooth.requestDevice({ filters, optionalServices: rc.optionalServices || [] });
  }

  /**
   * Serial port / USB / HID device of a greyed-out entry without the picker: this session's object, else the only
   * device Chrome already allowed (getPorts / getDevices, kept across reloads) that matches the saved USB ids and is
   * not used by another device of the list. Returns { handle, count } (count = matching free devices).
   */
  async _findLocalDevice(entry, transport) {
    const inUse = new Set();
    for (const d of this.devices) { const h = this._liveInfo(d).handle; if (h) inUse.add(h); }
    for (const k of this.known) if (k !== entry && k.handle) inUse.add(k.handle);   // another grey row's port
    let list = [];
    try {
      if (transport === "serial") list = (await navigator.serial?.getPorts?.()) || [];
      else if (transport === "usb") list = (await navigator.usb?.getDevices?.()) || [];
      else if (transport === "hid") list = (await navigator.hid?.getDevices?.()) || [];
    } catch (_) { list = []; }
    if (entry.handle && list.includes(entry.handle) && !localIsOpen(entry.handle, transport)) return { handle: entry.handle, count: 1, own: true };
    const free = list.filter(x => !inUse.has(x) && !localIsOpen(x, transport) && localMatches(entry.info || {}, x, transport));
    return free.length === 1 ? { handle: free[0], count: 1, free } : { handle: null, count: free.length, free };
  }

  /** Chrome's serial / USB / HID picker, filtered to the saved USB ids (needs a click). */
  async _pickLocalDevice(entry, transport) {
    const i = entry.info || {};
    if (transport === "serial") {
      if (i.usbVendorId != null) {
        const f = { usbVendorId: i.usbVendorId };
        if (i.usbProductId != null) f.usbProductId = i.usbProductId;
        return navigator.serial.requestPort({ filters: [f] });
      }
      if (i.bluetoothServiceClassId != null) {
        return navigator.serial.requestPort({ filters: [{ bluetoothServiceClassId: i.bluetoothServiceClassId }],
                                              allowedBluetoothServiceClassIds: [i.bluetoothServiceClassId] });
      }
      return navigator.serial.requestPort();   // Bluetooth SPP COM port (no USB ids)
    }
    if (transport === "usb") {
      const f = { vendorId: i.vendorId, productId: i.productId };
      if (i.serialNumber) f.serialNumber = i.serialNumber;
      return navigator.usb.requestDevice({ filters: [f] });
    }
    const list = await navigator.hid.requestDevice({ filters: [{ vendorId: i.vendorId, productId: i.productId }] });
    if (!list?.length) throw Object.assign(new Error("No device selected"), { name: "NotFoundError" });
    return list[0];
  }

  /**
   * Connects a greyed-out device again, with its saved name. allowPicker: a click started it, so a picker
   * may open (Connect button); false for "Connect all" (only devices that need no picker).
   * Never throws: returns { ok, needsPicker, message }.
   */
  async reconnect(name, { allowPicker = false, timeoutMs = 20000 } = {}) {
    const entry = this.known.find(k => k.name === name);
    if (!entry) return { ok: false, message: "not in the list" };
    const connectByKey = window.connectByKey;
    if (typeof connectByKey !== "function") return { ok: false, message: "app not ready" };
    const transport = entry.info?.transport || null;
    const rc = reconnectSpec(entry.cls, transport);
    const set = (state, message) => {
      entry.state = state;
      entry.message = message;
      window.refreshDevicesPanel?.();
    };

    set("connecting", "connecting...");
    let connect;   // options for the driver's connect(); undefined = the driver opens its own picker
    try {
      let waitMsg = "click Connect to choose it";
      if (rc && transport === "ble") {
        const device = await this._findBleDevice(entry);
        if (device) {
          if (device !== entry.handle && !(await waitForAdvertisement(device, 8000))) {
            throw new Error("not found: is it switched on and in range?");
          }
          connect = { device };
        } else if (allowPicker) {
          connect = { device: await this._pickBleDevice(entry, rc) };
        }
      } else if (rc && LOCAL_OPT[transport]) {
        // serial / USB / HID: this session's object, else the one allowed device that matches (no Chrome flag needed)
        const found = await this._findLocalDevice(entry, transport);
        // Board ID saved (Interface A gateway): the port must hold that board; several identical ports are tried
        // one by one. After a failed search the next Connect click opens the picker.
        const boardId = transport === "serial" && !entry.probeFailed ? entry.info?.boardId || null : null;
        if (entry.probeFailed && !found.own) {
          if (allowPicker) connect = { [LOCAL_OPT[transport]]: await this._pickLocalDevice(entry, transport) };
          else waitMsg = `board ${entry.info?.boardId} not found: click Connect to choose`;
        } else if (found.handle) connect = { [LOCAL_OPT[transport]]: found.handle, boardId: found.own ? null : boardId };
        else if (found.count > 1 && boardId) connect = { ports: found.free, boardId };
        else if (allowPicker) connect = { [LOCAL_OPT[transport]]: await this._pickLocalDevice(entry, transport) };
        else waitMsg = found.count > 1 ? `${found.count} identical ${transport === "serial" ? "ports" : "devices"}: click Connect to choose`
                                       : (transport !== "serial" && !entry.info?.serialNumber)
                                         ? "not found: plugged in? (after unplugging it, Chrome asks again) click Connect"
                                         : "not found: plugged in? Or click Connect";
      }
      if (!connect && !allowPicker) {
        set("idle", waitMsg);
        return { ok: false, needsPicker: true, message: entry.message };
      }

      this.lastConnectError = null;
      const handle = connect?.device;
      const attempt = () => settleWithTimeout(
        Promise.resolve().then(() => connectByKey(entry.key, { name, connect })),
        timeoutMs,
        () => { try { handle?.gatt?.disconnect(); } catch (_) {} }   // cancels a pending BLE connect
      );
      let dev = await attempt();
      // BLE, no picker: Windows gives up after ~8 s ("Connection attempt failed") when the device was not
      // advertising at that moment (owner: Mario figure, often; the picker 1 s later worked). Try once more,
      // after an advertisement when Chrome can watch for one.
      if (!dev && handle && /connection attempt failed/i.test(String(this.lastConnectError?.message || this.lastConnectError || ""))) {
        set("connecting", "retrying...");
        console.log(`[DeviceManager] ${name}: first connect attempt failed, retrying`);
        if (await waitForAdvertisement(handle, 8000)) {
          this.lastConnectError = null;
          dev = await attempt();
        }
      }
      if (!dev) throw this.lastConnectError || new Error("cancelled or not responding");
      if (dev.name !== name) window.logStatus?.(`${name}: the name was taken, connected as ${dev.name}`);
      if (handle && entry.info?.id) this._handles.set(entry.info.id, handle);
      window.refreshDevicesPanel?.();
      return { ok: true };

    } catch (err) {
      if (connect?.boardId) entry.probeFailed = true;   // board not found: the next Connect click shows the picker
      const text = String(err?.message || err);
      const cancelled = err?.name === "NotFoundError" || /cancel/i.test(text);
      const short = cancelled ? "cancelled" : (text.length > 70 ? text.slice(0, 67) + "..." : text);
      if (this.known.includes(entry)) set(cancelled ? "idle" : "error", cancelled ? "not connected" : short);
      if (!cancelled) window.logStatus?.(`${name}: not connected: ${text}`);
      return { ok: false, message: text };
    }
  }

  // -------------------------
  // Disconnect one device (Devices panel "Disconnect" button)
  // -------------------------

  async disconnectDevice(name) {
    const dev = this.devices.find(d => d.name === name);
    if (!dev) return false;
    this._closing.add(dev);
    try {
      await dev.disconnect();
    } catch (e) {
      window.logStatus?.(`Disconnect error (${name}): ${e?.message || e}`);
      try { dev.forceDisconnect?.(); } catch (_) {}
    } finally {
      this._closing.delete(dev);
    }
    // Some drivers remove themselves in disconnect(), others do not
    if (this.devices.includes(dev)) this._removeDevice(dev);
    window.refreshDevicesPanel?.();
    return true;
  }

  // -------------------------
  // Disconnect All
  // -------------------------

  async disconnectAll() {
    for (const dev of [...this.devices]) {
      this._closing.add(dev);
      try {
        await dev.disconnect();
      } finally {
        this._closing.delete(dev);
      }
      if (dev.name) {
        this._removeDevice(dev);
      }
    }

    this.devices = [];
    this.usedNames.clear();
    this.freeNames = [];

    window.logStatus?.("All devices disconnected.");
  }

  // -------------------------
  // Handle Device Loss
  // -------------------------

  handleDeviceLost(dev) {
    if (this._closing.has(dev)) return;        // the user is disconnecting it: not a loss
    if (!this.devices.includes(dev)) return;   // already removed (late BLE event)
    if (dev.name) {
      window.logStatus?.(`Lost device ${dev.name}`);

      // A program runs: its main flow, or only its tasks
      let stop = false;
      if (window.currentExecution || Object.values(window.NamedTaskState || {}).some(s => s?.running)) {
        if (this.isOptional(dev.name)) {
          window.logStatus?.(`${dev.name} lost, program continues (optional device)`);
          this._absentLogged.add(dev.name);   // already said
        } else {
          stop = !window.stopRequested;   // not when STOP, or another loss, is already doing it
          window.stopRequested = true;
          window.logStatus?.("Program stopped due to device loss.");
        }
      }

      const lostName = dev.name;
      dev.forceDisconnect();
      this._removeDevice(dev);
      const lost = this.known.find(k => k.name === lostName);
      if (lost) lost.message = "connection lost";
      
      window.refreshDevicesPanel?.();

      // Same as the STOP button: the motors of the other devices must not keep running
      if (stop) window.stopProgramAndDevices?.();
    }
  }

  // -------------------------
  // Lookup
  // -------------------------

  getDeviceByName(name) {
    const dev = this.devices.find(d => d.name === name);
    if (dev) return dev;
    if (this.optionalNames.has(name)) {
      this._logAbsent(name);
      return absentDevice(name);
    }
    return null;
  }
}

// ---------------- Stand-in for a missing optional device ----------------
// Every method call does nothing and returns 0 (false / 0 in the blocks), every property is again a
// stand-in, so the generated code runs unchanged. "then" is undefined: awaiting it gives the stand-in.
// Property READS give a stand-in (truthy): generators that read a flag compare it with "=== true".
// Methods that return an object the code calls again (RCX dev.mot(1).on()) return a stand-in.
const ABSENT_CHAINED = new Set(["mot", "sensor"]);
const absentDevices = new Map();

function absentDevice(name) {
  if (absentDevices.has(name)) return absentDevices.get(name);
  const make = method => new Proxy(function absent() {}, {
    get(target, key) {
      if (typeof key === "symbol") return key === Symbol.toPrimitive ? () => 0 : undefined;
      if (key === "then") return undefined;
      if (key === "name") return name;
      if (key === "isAbsent") return true;
      if (Object.prototype.hasOwnProperty.call(target, key)) return target[key];   // set by the program (dev.unitMs = ...)
      return make(key);
    },
    set(target, key, value) { target[key] = value; return true; },
    apply() { return ABSENT_CHAINED.has(method) ? make("") : 0; }
  });
  const stub = make("");
  absentDevices.set(name, stub);
  return stub;
}

window.deviceManager = new DeviceManager();