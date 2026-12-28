// device/DeviceDualSense.js
// PS5 DualSense (WebHID, Bluetooth or USB). Byte layouts: dualSenseProtocol.js. Tested facts: docs/claude/gamepad.md.
// The pad starts in a simple mode (buttons, sticks, triggers); reading its calibration switches it to the full mode,
// where Chrome's Gamepad API no longer understands it until it is switched off and on.

import * as DS from "./dualSenseProtocol.js";
import { GamepadBase } from "./gamepadCommon.js";
import { GamepadMotion } from "./gamepadMotion.js";
import { GenericGamepad, isDualSenseId } from "./DeviceGamepad.js";

const SILENT_MS = 500;   // longest silence seen on a working link: 47 ms
const LOST_MS = 2000;    // Chrome has no event for a Bluetooth pad that is switched off
const TRIGGER_OFF = DS.triggerEffect("off");

const percent = v => Math.min(100, Math.max(0, Number(v) || 0));
const zone = v => Math.min(9, Math.floor(percent(v) / 10));                              // trigger travel: 10 zones
const force = v => (percent(v) ? Math.max(1, Math.round(percent(v) * 8 / 100)) : 0);     // 8 strengths, 0 = off

function withTimeout(promise, ms, message) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(message)), ms); })
  ]).finally(() => clearTimeout(timer));
}

export class DualSense extends GamepadBase {
  static reconnect = { hid: {} };   // Devices panel: found again without the picker

  constructor(name, manager) {
    super(name, manager);
    this.namePrefix = "DualSense";
    this.hasMuteButton = true;
    this.device = null;
    this.bt = false;
    this.rumbleV2 = false;
    this.padId = null;
    this.lastReport = 0;
    this.reports = 0;
    this.touch = null;         // two fingers, or null: no data
    this.battery = null;
    this.motion = new GamepadMotion();
    this._pending = null;
    this._sending = null;
    this._sendFailed = false;
    this._outputs = {};        // lights and trigger effects as they should be on the pad (_setOutputs)
    this._seq = 0;
  }

  // ------------------------------------------------------------
  // CONNECT. opts.hidDevice: the device the Device Manager found again (no picker)
  // ------------------------------------------------------------
  async connect(opts = {}) {
    if (!navigator.hid) throw new Error("this browser has no WebHID (use Chrome or Edge)");
    let device = opts?.hidDevice;
    if (!device) {
      const list = await navigator.hid.requestDevice({
        filters: DS.DUALSENSE_PRODUCT_IDS.map(productId => ({ vendorId: DS.SONY_VENDOR_ID, productId }))
      });
      device = list.find(d => d.collections.some(c => c.usagePage === 1 && c.usage === 5)) || list[0];
      if (!device) throw Object.assign(new Error("No gamepad selected"), { name: "NotFoundError" });
    }
    const user = this.manager.devices.find(d => d.device === device);
    if (user) throw new Error(`this gamepad is already connected as ${user.name}`);
    // Full mode would freeze the generic driver on its last values
    const generic = this.manager.devices.find(d => d instanceof GenericGamepad && isDualSenseId(d.id));
    if (generic) throw new Error(`${generic.name} already uses a PS5 gamepad: disconnect it first`);

    this.device = device;
    try {
      if (!device.opened) await device.open();
      this.bt = device.collections.some(c => (c.inputReports || []).some(r => r.reportId === 0x31));
      device.addEventListener("inputreport", this._onInput = e => this._input(e));
      navigator.hid.addEventListener("disconnect", this._onHidDisc = e => { if (e.device === this.device) this._lost("unplugged"); });
      await this._fullMode();
      await this._firstReport();
    } catch (err) {
      await this._close();
      throw err;
    }

    if (!this.name) this.name = this.manager._allocateName(this.namePrefix);
    this.status = "Connected";
    this._log(`connected (${this.bt ? "Bluetooth" : "USB"})`);
    this._watch = setInterval(() => this._checkSilence(), 100);
    return true;
  }

  async _fullMode() {
    const read = async id => DS.featureBytes(id, await withTimeout(this.device.receiveFeatureReport(id), 3000,
      "the gamepad does not answer: is it switched on? (press PS)"));
    try {
      this.calibration = DS.parseCalibration(await read(DS.FEATURE_CALIBRATION));
    } catch (err) {
      throw new Error(/switched on/.test(err.message) ? err.message : `the gamepad does not answer: is it switched on? (press PS) (${err.message})`);
    }
    try { this.rumbleV2 = DS.parseUpdateVersion(await read(DS.FEATURE_FIRMWARE)) >= 0x0215; } catch (e) { this._log(e.message); }
    // Tells several pads apart. Saved in the project file: a checksum of the address, not the address.
    try { this.padId = "dualsense:" + DS.reportCrc(0, 0, await read(DS.FEATURE_PAIRING).then(b => b.subarray(0, 6))).toString(16); }
    catch (e) { this._log(e.message); }
    if (this.bt) this._send({ takeLeds: true });
  }

  async _firstReport() {
    const end = performance.now() + 3000;
    while (!this.gotFull) {
      if (performance.now() > end) throw new Error("no data from the gamepad: is it switched on? (press PS)");
      await new Promise(r => setTimeout(r, 20));
    }
  }

  getConnectionInfo() {
    const d = this.device || this._lastDevice;
    if (!d) return null;
    return { info: { transport: "hid", vendorId: d.vendorId, productId: d.productId, productName: d.productName || null, id: this.padId }, handle: d };
  }

  /** Called once the final name is known: DualSense2 lights 2 player LEDs. */
  showNumber() {
    const n = Number(/\d+$/.exec(this.name || "")?.[0]) || 1;
    // Triggers off: a page closed during a program leaves its effect on the pad
    this._setOutputs({ playerLeds: DS.PLAYER_LEDS[Math.min(5, Math.max(1, n))], l2: TRIGGER_OFF, r2: TRIGGER_OFF });
  }

  // ------------------------------------------------------------
  // INPUT: about 700 reports per second, so nothing but the decoding here
  // ------------------------------------------------------------
  _input(e) {
    const s = DS.decodeInput(e.reportId, new Uint8Array(e.data.buffer, e.data.byteOffset, e.data.byteLength), this.bt);
    if (!s || s.crcError) return;
    this.lastReport = performance.now();
    this.reports++;
    if (s.full) this.gotFull = true;
    else if (this.status === "Connected" && !this._restoring) {
      // Simple reports again: the pad restarted
      this._restoring = true;
      this._fullMode().then(() => this._sending).then(() => this._send({ ...this._outputs }))
        .catch(err => this._log(err.message)).finally(() => { this._restoring = false; });
    }
    this.lastInput = s;
    this.touch = s.touch || null;
    if (s.battery) this.battery = s.battery;
    if (s.full && this.calibration) this.motion.add(this.calibration.gyro(s.gyro), this.calibration.accel(s.accel), s.time);
    const c = v => (v - 127.5) / 127.5;
    this._setInputs(s.buttons, { lx: c(s.sticks.lx), ly: -c(s.sticks.ly), rx: c(s.sticks.rx), ry: -c(s.sticks.ry) },
                    { l2: s.l2 / 255, r2: s.r2 / 255 });
  }

  _neutral() {
    super._neutral();
    this.touch = null;
    this.motion.silent();
  }

  _isStale() {
    return performance.now() - this.lastReport > SILENT_MS;
  }

  _checkSilence() {
    const quiet = performance.now() - this.lastReport;
    if (quiet > SILENT_MS) this._neutral();
    // Two checks without a report between them: after a blocked page, the waiting reports arrive first
    if (quiet > LOST_MS && this._reportsAtCheck === this.reports) this._lost("no more data: switched off or out of range");
    this._reportsAtCheck = this.reports;
  }

  // ------------------------------------------------------------
  // Blocks: touchpad, battery. finger: 1 or 2
  // ------------------------------------------------------------
  async touching(finger, shouldStop) {
    await this._fresh(shouldStop);
    return this.touch?.[finger - 1]?.active === true;
  }

  /** axis "x" / "y": -100 ... 100 like a stick (right / up positive, 0 in the middle), 0 without a finger */
  async touchPosition(finger, axis, shouldStop) {
    await this._fresh(shouldStop);
    const p = this.touch?.[finger - 1];
    if (!p?.active) return 0;
    const v = axis === "x" ? p.x / (DS.TOUCHPAD_WIDTH - 1) : 1 - p.y / (DS.TOUCHPAD_HEIGHT - 1);
    return Math.round(Math.min(1, Math.max(0, v)) * 200 - 100) || 0;   // no -0
  }

  /** Percent, in steps of 10 (5, 15 ... 95, 100): the pad gives no finer value */
  async batteryLevel(shouldStop) {
    await this._fresh(shouldStop);
    return this.battery?.percent ?? 0;
  }

  // ------------------------------------------------------------
  // Blocks: motion (gamepadMotion.js). Forward and right are positive.
  // ------------------------------------------------------------
  /** axis: "forward" or "right", degrees */
  async tilt(axis, shouldStop) {
    await this._fresh(shouldStop);
    return Math.round(this.motion.tilt()[axis]) || 0;   // no -0
  }

  async tiltZero(shouldStop) {
    await this._fresh(shouldStop);
    this.motion.setZero();
  }

  async shaken(shouldStop) {
    await this._fresh(shouldStop);
    return this.motion.shaken();
  }

  /** Degrees turned to the right since the reset; goes on past 360 */
  async heading(shouldStop) {
    await this._fresh(shouldStop);
    return Math.round(this.motion.heading) || 0;
  }

  async resetHeading(shouldStop) {
    await this._fresh(shouldStop);
    this.motion.resetHeading();
  }

  /** axis: "turn", "forward" or "right", degrees/s */
  async turningSpeed(axis, shouldStop) {
    await this._fresh(shouldStop);
    return Math.round(this.motion.speed()[axis]) || 0;
  }

  /** axis: "right", "up" or "forward", in g */
  async acceleration(axis, shouldStop) {
    await this._fresh(shouldStop);
    return Math.round(this.motion.acceleration()[axis] * 100) / 100 || 0;
  }

  // ------------------------------------------------------------
  // Blocks: lights and trigger effects. They stay until changed; STOP and a new Run release the triggers.
  // ------------------------------------------------------------
  async lightbar(r, g, b, shouldStop) {
    await this._turn(shouldStop);
    this._setOutputs({ lightbar: [r, g, b] });
  }

  async playerLeds(count, shouldStop) {
    await this._turn(shouldStop);
    this._setOutputs({ playerLeds: DS.PLAYER_LEDS[Math.min(5, Math.max(0, Math.round(Number(count) || 0)))] });
  }

  /** 0 off, 1 on, 2 blink */
  async muteLed(mode, shouldStop) {
    await this._turn(shouldStop);
    this._setOutputs({ muteLed: mode });
  }

  /** which: "l2", "r2" or "both"; kind: off, resistance, weapon, vibration; start, end, strength in %, frequency in Hz */
  async triggerEffect(which, kind, { start, end, strength, frequency } = {}, shouldStop) {
    await this._turn(shouldStop);
    const bytes = DS.triggerEffect(kind, { start: zone(start), end: zone(end), strength: force(strength), frequency });
    this._setOutputs(which === "both" ? { l2: bytes, r2: bytes } : { [which]: bytes });
  }

  _triggersOff() {
    this._setOutputs({ l2: TRIGGER_OFF, r2: TRIGGER_OFF });
  }

  async stopGamepad() {
    await super.stopGamepad();
    this._triggersOff();
  }

  onProgramStart() {
    super.onProgramStart();
    this._triggersOff();
    this.motion.resetZero();
    this.motion.resetHeading();
  }

  /** Sends only what changes: a loop repeats its light and trigger blocks all the time */
  _setOutputs(change) {
    const same = Object.entries(change).every(([k, v]) => String(this._outputs[k]) === String(v));
    Object.assign(this._outputs, change);
    if (this._sendFailed) { this._sendFailed = false; this._send({ ...this._outputs }); }
    else if (!same) this._send(change);
  }

  // ------------------------------------------------------------
  // OUTPUT: one report at a time; what changes meanwhile is merged, so a fast loop cannot flood the link
  // ------------------------------------------------------------
  _send(change) {
    this._pending = { ...this._pending, ...change };
    return this._sending ||= this._sendLoop();
  }

  async _sendLoop() {
    await null;   // _sending is set before the loop can end
    try {
      while (this._pending && this.device?.opened) {
        const o = this._pending;
        this._pending = null;
        const { reportId, data } = DS.wrapOutput(DS.buildOutput({ ...o, rumbleV2: this.rumbleV2 }), this.bt, this._seq++);
        await withTimeout(this.device.sendReport(reportId, data), 1000, "no answer");
      }
    } catch (err) {
      this._sendFailed = true;
      this._log(`output failed: ${err.message}`);   // a pad that is gone is found by its silence
    } finally {
      this._sending = null;
    }
  }

  _setRumble(strong, weak) {
    this._send({ rumble: { strong: strong * 255, weak: weak * 255 } });
  }

  // ------------------------------------------------------------
  // DISCONNECT
  // ------------------------------------------------------------
  async disconnect() {
    if (this.status === "Connected") {
      this._clearRumbleTimers();
      await this._send({ rumble: { strong: 0, weak: 0 }, playerLeds: 0, muteLed: 0, l2: TRIGGER_OFF, r2: TRIGGER_OFF,
                         ...(this._outputs.lightbar && { lightbar: [0, 0, 0] }) });
    }
    await this.forceDisconnect();
    if (this.name) this.manager._removeDevice(this);
  }

  async forceDisconnect() {
    this.status = "Disconnected";
    clearInterval(this._watch);
    this._clearRumbleTimers();
    this._neutral();
    await this._close();
  }

  async _close() {
    const d = this.device;
    if (!d) return;
    this._lastDevice = d;
    this.device = null;
    this._pending = null;
    if (this._onInput) d.removeEventListener("inputreport", this._onInput);
    if (this._onHidDisc) navigator.hid.removeEventListener("disconnect", this._onHidDisc);
    try { await withTimeout(d.close(), 1000, "close: no answer"); } catch (err) { this._log(err.message); }
  }
}
