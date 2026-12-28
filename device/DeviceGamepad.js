// device/DeviceGamepad.js
// Any gamepad Chrome knows (Xbox, PlayStation, Switch Pro...) through the Gamepad API: buttons, sticks, triggers,
// and rumble where Chrome offers it. Chrome gives no data while the window is hidden (minimized, other tab).
// The PS5 DualSense has its own driver with more functions (DeviceDualSense.js).

import { GamepadBase } from "./gamepadCommon.js";

// "Standard" mapping: button index -> our name
const STANDARD_BUTTONS = ["cross", "circle", "square", "triangle", "l1", "r1", "l2", "r2", "create", "options",
  "l3", "r3", "up", "down", "left", "right", "ps", "touchpad"];

const POLL_MS = 10;
const CONNECT_WAIT_MS = 15000;
const SILENT_MS = 700;     // a pad that sends all the time went quiet: sticks to neutral
const LOST_MS = 2000;      // ... and is reported as lost
const LEARN_MS = 5000;     // data without a real pause for this long, nothing moving: the pad sends all the time
const RESUME_MS = 200;     // window shown again: time for Chrome to read the pad afresh

const isDualSenseId = id => /054c.*0(ce6|df2)/i.test(id || "");
const pads = () => [...(navigator.getGamepads?.() || [])].filter(p => p && p.connected !== false);

export class GenericGamepad extends GamepadBase {
  constructor(name, manager) {
    super(name, manager);
    this.namePrefix = "Gamepad";
    this.index = null;
    this.id = null;
  }

  // ------------------------------------------------------------
  // CONNECT: the pad whose button is pressed (Chrome shows a pad to a page only after that)
  // ------------------------------------------------------------
  async connect() {
    if (!navigator.getGamepads) throw new Error("this browser has no Gamepad API");
    window.logStatus?.("Press a button on the gamepad (15 s)...");
    const pad = await this._waitForPress();
    this.index = pad.index;
    this.id = pad.id;
    if (pad.mapping !== "standard") {
      window.logStatus?.("This gamepad has no standard layout in Chrome: some buttons may be in the wrong place.");
    }
    if (!this.name) this.name = this.manager._allocateName(this.namePrefix);
    this.status = "Connected";
    this._log(`connected: ${pad.id}, mapping "${pad.mapping}", ${pad.buttons.length} buttons, ${pad.axes.length} axes`);

    if (isDualSenseId(this.id)) {
      window.logStatus?.(`${this.name}: PS5 gamepad. In this mode the app cannot see it being switched off: motors would ` +
        "keep running. Press STOP first, or connect it as \"PS5 DualSense\" (it is detected there).");
    }

    this._stamp = null;
    this._seenAt = performance.now();
    this._quietPolls = 0;
    this._restMs = 0;
    this._longest = 0;
    this._streams = false;
    this._canBeQuiet = false;
    this._resumeAt = 0;
    this._onVisible = () => this._visibilityChanged();
    document.addEventListener("visibilitychange", this._onVisible);
    this._timer = setInterval(() => this._poll(), POLL_MS);
    this._poll();
    return true;
  }

  _waitForPress() {
    const taken = p => this.manager.devices.some(d => d instanceof GenericGamepad && d.index === p.index);
    const keep = () => {};   // Chrome starts reading the pads when a page listens
    window.addEventListener("gamepadconnected", keep);
    const start = performance.now();
    const before = new Map(pads().map(p => [p.index, p.buttons.map(b => b.pressed)]));
    return new Promise((resolve, reject) => {
      const end = (fn, v) => { clearInterval(timer); window.removeEventListener("gamepadconnected", keep); fn(v); };
      const timer = setInterval(() => {
        const list = pads();
        for (const p of list) {
          const old = before.get(p.index);
          const now = p.buttons.map(b => b.pressed);
          before.set(p.index, now);
          // A NEW press: a pad frozen by the DualSense full mode can show a button down for ever
          if (!taken(p) && now.some((on, i) => on && !old?.[i])) return end(resolve, p);
        }
        if (performance.now() - start < CONNECT_WAIT_MS) return;
        end(reject, new Error("no button press seen" + (list.some(p => isDualSenseId(p.id))
          ? ". A PS5 gamepad already used with \"PS5 DualSense\" must be switched off and on first (hold PS about 10 s)"
          : ". Is the gamepad on and paired in Windows?")));
      }, 20);
    });
  }

  // Devices panel: nothing to find it again with (no id): Connect asks for a button press
  getConnectionInfo() {
    return { info: { transport: "gamepad", productName: this.id }, handle: null };
  }

  // ------------------------------------------------------------
  // POLLING
  // ------------------------------------------------------------
  _poll() {
    if (this.status !== "Connected" || document.hidden) return;
    const now = performance.now();
    if (now < this._resumeAt) return;
    const p = (navigator.getGamepads() || [])[this.index];
    if (!p || p.connected === false || p.id !== this.id) {
      this._neutral();
      if (now - this._seenAt > 1000) this._lost("Chrome no longer sees it");
      return;
    }

    // Chrome does not say that a Bluetooth PlayStation pad was switched off: its last values stay for ever. The time of
    // its last report tells it, for the pads that send all the time even when nothing moves (learned here).
    if (p.timestamp !== this._stamp) {
      if (this._stamp !== null) this._learn(p, now - this._seenAt);
      this._stamp = p.timestamp;
      this._last = p;
      this._seenAt = now;
      this._quietPolls = 0;
    } else {
      this._quietPolls++;   // counted too: a blocked page must not look like a silent pad
      if (this._isStale()) {
        this._neutral();
        if (now - this._seenAt > LOST_MS && this._quietPolls > 5) this._lost("no more data");
        return;
      }
    }

    const buttons = {};
    STANDARD_BUTTONS.forEach((b, i) => { buttons[b] = !!p.buttons[i]?.pressed; });
    const [lx = 0, ly = 0, rx = 0, ry = 0] = p.axes;
    this._setInputs(buttons, { lx, ly: -ly, rx, ry: -ry }, { l2: p.buttons[6]?.value || 0, r2: p.buttons[7]?.value || 0 });
  }

  /** A report arrived gap ms after the one before: does this pad send all the time? */
  _learn(p, gap) {
    if (this._canBeQuiet) return;
    if (this._quietPolls > 30) {   // a real pause (polls counted: not a blocked page), and it came back
      this._longest = Math.max(this._longest, gap);
      if (gap < SILENT_MS) return;
      this._canBeQuiet = true;
      this._streams = false;
      if (!isDualSenseId(this.id)) window.logStatus?.(`${this.name}: this gamepad is silent when nothing moves, so the app cannot see it being ` +
        "switched off: motors would keep running. Press STOP before you switch it off.");
      return;
    }
    // At rest = no button change and only the trembling of the sticks
    const old = this._last;
    const rest = p.axes.every((a, i) => Math.abs(a - old.axes[i]) < 0.04) && p.buttons.every((b, i) => b.pressed === old.buttons[i].pressed);
    if (!rest || this._streams) return;
    this._restMs += Math.min(gap, 200);
    if (this._restMs < LEARN_MS) return;
    this._streams = true;
    this._log(`sends all the time (longest pause ${Math.round(this._longest)} ms): a switch-off will be seen`);
  }

  _isStale() {
    return document.hidden || (this._streams && this._quietPolls > 5 && performance.now() - this._seenAt > SILENT_MS);
  }

  _visibilityChanged() {
    this._neutral();
    this._quietPolls = 0;
    this._seenAt = performance.now();
    this._resumeAt = this._seenAt + RESUME_MS;
    if (document.hidden && window.currentExecution) {
      this._logOnce("the window is hidden: Chrome gives no gamepad data, sticks and buttons read 0");
    }
  }

  // ------------------------------------------------------------
  // RUMBLE
  // ------------------------------------------------------------
  _setRumble(strong, weak, ms) {
    const actuator = (navigator.getGamepads?.() || [])[this.index]?.vibrationActuator;
    if (!actuator?.playEffect) {
      if (strong || weak) this._logOnce("Chrome offers no rumble for this gamepad" +
        (isDualSenseId(this.id) ? " (connect it as \"PS5 DualSense\")" : ""));
      return;
    }
    const p = strong || weak
      ? actuator.playEffect("dual-rumble", { duration: Math.min(5000, ms), strongMagnitude: strong, weakMagnitude: weak })
      : actuator.reset();
    p?.catch?.(e => this._log(`rumble: ${e.message}`));
  }

  // ------------------------------------------------------------
  // DISCONNECT
  // ------------------------------------------------------------
  async disconnect() {
    if (this.status === "Connected") this.rumble(0, 0, 0);
    await this.forceDisconnect();
    if (this.name) this.manager._removeDevice(this);
  }

  async forceDisconnect() {
    this.status = "Disconnected";
    clearInterval(this._timer);
    this._clearRumbleTimers();
    if (this._onVisible) document.removeEventListener("visibilitychange", this._onVisible);
    this._neutral();
  }
}

export { isDualSenseId };
