// device/gamepadCommon.js
// What every gamepad driver shares (DeviceGamepad.js, DeviceDualSense.js): the methods the blocks call, dead zone,
// "was pressed" memory, neutral state, rumble timing. A driver feeds it with _setInputs() and implements _setRumble().

const PRESS_TTL_MS = 1000;        // a "was pressed" nobody asked for expires (same as the Keyboard block)
const RUMBLE_REFRESH_MS = 2000;   // a DualSense stops a rumble by itself after 5 - 6 s: long ones are repeated
const DEFAULT_DEAD_ZONE = 0.08;
const FULL_AT = 0.98;             // many sticks do not quite reach the end: 100 % from here on

/** Lets the page handle its events for ms (a DualSense sends 700 reports per second: one event per turn is not
 *  enough). Messages, not setTimeout: Chrome slows timers down to 1 s in a hidden window. */
const turnChannel = new MessageChannel();
const turnWaiters = [];
turnChannel.port1.onmessage = () => { for (const r of turnWaiters.splice(0)) r(); };
async function pageBreath(ms) {
  const end = performance.now() + ms;
  do {
    await new Promise(r => { turnWaiters.push(r); turnChannel.port2.postMessage(0); });
  } while (performance.now() < end);
}

export class GamepadBase {
  constructor(name, manager) {
    this.name = name;
    this.manager = manager;
    this.status = "idle";

    // Last inputs. Sticks -1 ... 1 (right / up positive), triggers 0 ... 1
    this.buttons = {};
    this.axes = { lx: 0, ly: 0, rx: 0, ry: 0 };
    this.triggers = { l2: 0, r2: 0 };

    this._events = new Map();      // "cross:PRESSED" -> time of the last one not read yet
    this._counts = new Map();      // "cross:PRESSED" -> how many since the connection (wait block)
    this._waiters = new Set();
    this._resync = true;           // the next inputs are a starting point: a button already down is not "pressed"
    this._lastTurn = 0;
    this._logged = new Set();
    this._rumbleEvery = null;
    this._rumbleEnd = null;
    this._resetSettings();
  }

  // ------------------------------------------------------------
  // Inputs, called by the driver
  // ------------------------------------------------------------
  _setInputs(buttons, axes, triggers) {
    const now = performance.now();
    if (!this._resync) {
      for (const [b, on] of Object.entries(buttons)) {
        if (on === !!this.buttons[b]) continue;
        const key = `${b}:${on ? "PRESSED" : "RELEASED"}`;
        this._events.set(key, now);
        this._counts.set(key, (this._counts.get(key) || 0) + 1);
        this._wake();
      }
    }
    this._resync = false;
    this.buttons = buttons;
    this.axes = axes;
    this.triggers = triggers;
  }

  /** Everything at rest (no data from the pad): never leave a motor on the last stick position. */
  _neutral() {
    this.buttons = {};
    this.axes = { lx: 0, ly: 0, rx: 0, ry: 0 };
    this.triggers = { l2: 0, r2: 0 };
    this._resync = true;
  }

  /** Drivers override it: true when the last inputs are too old to be used. */
  _isStale() { return false; }

  _wake() {
    for (const r of [...this._waiters]) r();
  }

  // A loop made only of gamepad and motor blocks may never let the page read the gamepad: give it time.
  // shouldStop (the program's or the task's, it throws): a motor block checks it BEFORE it reads its speed here, so
  // a STOP during the pause must end the program now, or that speed reaches the motor after the stop.
  // The output blocks need it too: a loop with only a light block would freeze the page.
  async _turn(shouldStop) {
    if (performance.now() - this._lastTurn > 15) {
      await pageBreath(4);
      this._lastTurn = performance.now();
    }
    shouldStop?.();
  }

  async _fresh(shouldStop) {
    await this._turn(shouldStop);
    if (this._isStale()) this._neutral();
  }

  // ------------------------------------------------------------
  // Blocks: inputs
  // ------------------------------------------------------------
  /** mode: HELD, PRESSED or RELEASED (true once per press / release) */
  async button(button, mode, shouldStop) {
    await this._fresh(shouldStop);
    this._checkButton(button);
    if (mode === "HELD") return this.buttons[button] === true;
    const key = `${button}:${mode}`;
    const t = this._events.get(key);
    if (t === undefined) return false;
    this._events.delete(key);
    return performance.now() - t < PRESS_TTL_MS;
  }

  /** side "l" / "r", axis "x" / "y": -100 ... 100, right / up positive */
  async stick(side, axis, reverse, shouldStop) {
    await this._fresh(shouldStop);
    const raw = this.axes[side + axis] || 0;
    let v = Math.min(1, Math.max(0, (Math.abs(raw) - this.deadZone) / (FULL_AT - this.deadZone)));
    if (this.response === "SOFT") v *= v;
    v = Math.round(v * 100) * (raw < 0 ? -1 : 1) * (reverse ? -1 : 1);
    return v || 0;   // no -0
  }

  /** "l2" / "r2": 0 ... 100 */
  async trigger(which, shouldStop) {
    await this._fresh(shouldStop);
    const v = this.triggers[which] || 0;
    return v < 0.02 ? 0 : Math.round(Math.min(1, v) * 100);
  }

  /** Waits for a new press / release. shouldStop: the program's (or the task's) own check, it throws. */
  async waitButton(button, mode, shouldStop) {
    this._checkButton(button);
    const key = `${button}:${mode}`;
    const start = this._counts.get(key) || 0;
    for (;;) {
      shouldStop();
      if ((this._counts.get(key) || 0) !== start) break;
      if (!this.manager.devices.includes(this)) return;   // lost, and optional (else shouldStop throws)
      await new Promise(resolve => {
        const done = () => { clearTimeout(timer); this._waiters.delete(done); resolve(); };
        const timer = setTimeout(done, 100);
        this._waiters.add(done);
      });
    }
    this._events.delete(key);   // this press is used: "was pressed" must not see it again
  }

  _checkButton(button) {
    if (button === "mute" && !this.hasMuteButton) this._logOnce("the Mute button needs the \"PS5 DualSense\" connection");
  }

  // ------------------------------------------------------------
  // Blocks: settings (back to the defaults at each Run)
  // ------------------------------------------------------------
  setDeadZone(percent) {
    this.deadZone = Math.min(50, Math.max(0, Number(percent) || 0)) / 100;
  }

  setResponse(kind) {
    this.response = kind === "SOFT" ? "SOFT" : "LINEAR";
  }

  _resetSettings() {
    this.deadZone = DEFAULT_DEAD_ZONE;
    this.response = "LINEAR";
  }

  /** deviceManager.programStarting(): presses from before Run are dropped */
  onProgramStart() {
    this._events.clear();
    this._logged.clear();
    this._resetSettings();
  }

  // ------------------------------------------------------------
  // Blocks: rumble. Starts it and returns at once, the program goes on.
  // ------------------------------------------------------------
  async rumble(strong, weak, ms, shouldStop) {
    if (shouldStop) await this._turn(shouldStop);   // from a block; the driver's own calls act at once
    const level = v => Math.min(100, Math.max(0, Number(v) || 0)) / 100;
    const s = level(strong), w = level(weak), duration = Math.max(0, Number(ms) || 0);
    this._clearRumbleTimers();
    if (!duration || (!s && !w)) { this._setRumble(0, 0, 0); return; }
    const end = performance.now() + duration;
    this._setRumble(s, w, duration);
    if (duration > RUMBLE_REFRESH_MS) {
      this._rumbleEvery = setInterval(() => {
        const left = end - performance.now();
        if (left > 0) this._setRumble(s, w, left);
      }, RUMBLE_REFRESH_MS);
    }
    this._rumbleEnd = setTimeout(() => this.rumble(0, 0, 0), duration);
  }

  _clearRumbleTimers() {
    clearInterval(this._rumbleEvery);
    clearTimeout(this._rumbleEnd);
  }

  /** STOP button, and device loss of another device */
  async stopGamepad() {
    this.rumble(0, 0, 0);
  }

  // ------------------------------------------------------------
  _lost(why) {
    if (this._isLost || this.status !== "Connected") return;
    this._isLost = true;
    this._log(`lost (${why})`);
    this._neutral();
    this.manager.handleDeviceLost(this);
    this._wake();
  }

  _logOnce(msg) {   // once per Run
    if (this._logged.has(msg)) return;
    this._logged.add(msg);
    window.logStatus?.(`${this.name}: ${msg}`);
  }

  _log(msg) {
    console.log(`[${this.name || this.constructor.name}] ${msg}`);
  }
}
