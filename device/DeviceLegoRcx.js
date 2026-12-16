// device/DeviceLegoRcx.js
// Upgraded LegoRcx driver with Mindstorms RCX Remote Handset IR Decoding support
// The device is the IR tower ("Rcx1"; CyberMaster "CM1"): nothing is sent at connect, an RCX is known when it answers

/**
 * LEGO Mindstorms RCX Remote Handset key definitions and mappings.
 * Keys supported:
 * Msg1, Msg2, Msg3,
 * A Fwd, A Rev, B Fwd, B Rev, C Fwd, C Rev,
 * P1, P2, P3, P4, P5,
 * Stop, Beep.
 */
export const REMOTE_KEYS = {
  NONE: { code: 0, name: "None", label: "None", category: "system", description: "No button pressed" },
  MSG1: { code: 1, name: "Msg1", label: "Message 1", category: "message", description: "Send / Receive IR Message 1 (0xF7 0x01)" },
  MSG2: { code: 2, name: "Msg2", label: "Message 2", category: "message", description: "Send / Receive IR Message 2 (0xF7 0x02)" },
  MSG3: { code: 3, name: "Msg3", label: "Message 3", category: "message", description: "Send / Receive IR Message 3 (0xF7 0x03)" },
  A_FWD: { code: 4, name: "A Fwd", label: "Motor A Forward", category: "motor", description: "Motor A Forward (0x0008)" },
  A_REV: { code: 5, name: "A Rev", label: "Motor A Reverse", category: "motor", description: "Motor A Reverse (0x0010)" },
  B_FWD: { code: 6, name: "B Fwd", label: "Motor B Forward", category: "motor", description: "Motor B Forward (0x0020)" },
  B_REV: { code: 7, name: "B Rev", label: "Motor B Reverse", category: "motor", description: "Motor B Reverse (0x0040)" },
  C_FWD: { code: 8, name: "C Fwd", label: "Motor C Forward", category: "motor", description: "Motor C Forward (0x0080)" },
  C_REV: { code: 9, name: "C Rev", label: "Motor C Reverse", category: "motor", description: "Motor C Reverse (0x0100)" },
  P1:   { code: 10, name: "P1",   label: "Program 1", category: "program", description: "Select / Run Program 1 (0x91 0x00)" },
  P2:   { code: 11, name: "P2",   label: "Program 2", category: "program", description: "Select / Run Program 2 (0x91 0x01)" },
  P3:   { code: 12, name: "P3",   label: "Program 3", category: "program", description: "Select / Run Program 3 (0x91 0x02)" },
  P4:   { code: 13, name: "P4",   label: "Program 4", category: "program", description: "Select / Run Program 4 (0x91 0x03)" },
  P5:   { code: 14, name: "P5",   label: "Program 5", category: "program", description: "Select / Run Program 5 (0x91 0x04)" },
  STOP: { code: 15, name: "Stop", label: "Stop",      category: "system",  description: "Stop all tasks and motors (0x50 / 0x4000)" },
  BEEP: { code: 16, name: "Beep", label: "Beep",      category: "system",  description: "Play system beep / sound (0x51 0x00 / 0x8000)" }
};

export const REMOTE_KEY_BY_CODE = {};
export const REMOTE_KEY_BY_NAME = {};

export function normalizeKeyString(str) {
  return String(str).toLowerCase().replace(/[\s_-]+/g, "");
}

Object.values(REMOTE_KEYS).forEach(k => {
  REMOTE_KEY_BY_CODE[k.code] = k;
  REMOTE_KEY_BY_NAME[k.name.toLowerCase()] = k;
  REMOTE_KEY_BY_NAME[normalizeKeyString(k.name)] = k;
  if (k.name === "A Fwd") {
    REMOTE_KEY_BY_NAME["a_fwd"] = k;
    REMOTE_KEY_BY_NAME["afwd"] = k;
    REMOTE_KEY_BY_NAME["a forward"] = k;
  } else if (k.name === "A Rev") {
    REMOTE_KEY_BY_NAME["a_rev"] = k;
    REMOTE_KEY_BY_NAME["arev"] = k;
    REMOTE_KEY_BY_NAME["a reverse"] = k;
  } else if (k.name === "B Fwd") {
    REMOTE_KEY_BY_NAME["b_fwd"] = k;
    REMOTE_KEY_BY_NAME["bfwd"] = k;
    REMOTE_KEY_BY_NAME["b forward"] = k;
  } else if (k.name === "B Rev") {
    REMOTE_KEY_BY_NAME["b_rev"] = k;
    REMOTE_KEY_BY_NAME["brev"] = k;
    REMOTE_KEY_BY_NAME["b reverse"] = k;
  } else if (k.name === "C Fwd") {
    REMOTE_KEY_BY_NAME["c_fwd"] = k;
    REMOTE_KEY_BY_NAME["cfwd"] = k;
    REMOTE_KEY_BY_NAME["c forward"] = k;
  } else if (k.name === "C Rev") {
    REMOTE_KEY_BY_NAME["c_rev"] = k;
    REMOTE_KEY_BY_NAME["crev"] = k;
    REMOTE_KEY_BY_NAME["c reverse"] = k;
  }
});

// Dropdown options array for Blockly custom blocks
export const REMOTE_KEY_DROPDOWN_OPTIONS = [
  ["Msg1", "Msg1"],
  ["Msg2", "Msg2"],
  ["Msg3", "Msg3"],
  ["A Fwd", "A Fwd"],
  ["A Rev", "A Rev"],
  ["B Fwd", "B Fwd"],
  ["B Rev", "B Rev"],
  ["C Fwd", "C Fwd"],
  ["C Rev", "C Rev"],
  ["P1", "P1"],
  ["P2", "P2"],
  ["P3", "P3"],
  ["P4", "P4"],
  ["P5", "P5"],
  ["Stop", "Stop"],
  ["Beep", "Beep"]
];

export const REMOTE_KEY_DROPDOWN_OPTIONS_NUMERIC = [
  ["Msg1", 1],
  ["Msg2", 2],
  ["Msg3", 3],
  ["A Fwd", 4],
  ["A Rev", 5],
  ["B Fwd", 6],
  ["B Rev", 7],
  ["C Fwd", 8],
  ["C Rev", 9],
  ["P1", 10],
  ["P2", 11],
  ["P3", 12],
  ["P4", 13],
  ["P5", 14],
  ["Stop", 15],
  ["Beep", 16]
];

// ---------------------------------------------------------------------------
// RCX firmware download constants (see "RCX firmware download" section below)
// ---------------------------------------------------------------------------
const RCX_FW = {
  START: 0x8000,                 // the boot ROM always loads the image at 0x8000
  LEN: 0x4C00,                   // 0x8000..0xCBFF: the part the ROM clears and CHECKSUMS (19456 bytes)
  END: 0xCC00,                   // end of the checksummed part
  MAX_END: 0xEE5E,               // the image may continue above 0xCC00 (firm0332 ends at 0xE170);
                                 // 0xEE5E+ holds the boot ROM's own variables
  BLOCK: 200,                    // max data bytes per 0x45 "transfer data" block
  KEY: [0x01, 0x03, 0x05, 0x07, 0x0B],            // key for delete firmware / get versions
  UNLOCK_KEY: [0x4C, 0x45, 0x47, 0x4F, 0xAE],     // "LEGO" + 0xAE (the registered mark)
  UNLOCK_STRING: "Do you byte, when I knock?",    // must be present inside the image
};

// ---------------------------------------------------------------------------
// LEGO USB Tower vendor requests (from "LEGO USB Tower Interface Reference", VendReq.h)
// ---------------------------------------------------------------------------
const LTW = {
  REQ: {
    GET_PARM: 0x01, SET_PARM: 0x02, FLUSH: 0x03, RESET: 0x04, GET_POWER: 0x06,
    GET_LED: 0x08, SET_LED: 0x09, GET_TX_STATE: 0xF2, GET_CAPS: 0xFC, GET_VERSION: 0xFD,
  },
  PARM_MODE: 0x01,
  PARM_RANGE: 0x02,
  PARM_ID_LED_MODE: 0x98,
  MODE: { vll: 0x01, ir: 0x02, irc: 0x04 },          // LTW_MODE_*
  RANGE: { short: 0x01, medium: 0x02, long: 0x03 },  // LTW_RANGE_*
  LED: { id: 0x01, vll: 0x02 },                      // LTW_LED_ID (green) / LTW_LED_VLL (red)
  LED_ON: 0xFF,
  LED_OFF: 0x00,
  LED_MODE: { firmware: 0x01, host: 0x02 },          // LTW_ID_LED_HW_CTRL / SW_CTRL
  CAPS_LINK: { vll: 0x01, ir: 0x02, irc: 0x04 },     // LTW_CAPS_*
  TX_READY: 0x01,
  TX_BUSY: 0x02,
  FLUSH_TX: 0x01,
  FLUSH_RX: 0x02,
  BAUDS: { 0x04: 1200, 0x08: 2400, 0x10: 4800, 0x20: 9600, 0x40: 19200 },
  ERR_NAMES: {
    0x00: "SUCCESS", 0x01: "BADPARM", 0x02: "BUSY", 0x03: "NOPOWER",
    0x04: "WRONGMODE", 0xFE: "INTERNAL_ERROR", 0xFF: "BADREQUEST",
  },
};
/**
 * Encode a 7-bit VLL code (0..127) into the 25-byte optical waveform packet
 * required by the LEGO USB IR Tower firmware when in VLL mode.
 *
 * Reverse-engineered from LEGO Mindstorms SDK 2.5 USB traffic by hangrydave
 * (https://github.com/hangrydave/InfraredBrickTower/blob/master/PBrickLogic/VLL.h).
 *
 * HOW THE TOWER READS THESE BYTES  (byte = (ticks << 1) | level)
 *   Bit 0 is the LED level (1 = light on, 0 = dark) and bits 1-7 are how long that level lasts,
 *   in tower ticks (the tower plays the stream by itself; no timing is needed on the host).
 *   - 0x51 is light for 40 ticks (the preamble), and 0x0A is dark for 5 ticks (the start bit).
 *   - A "1" bit is 0x0B 0x14: 5 ticks light, then 10 ticks dark.
 *   - A "0" bit is 0x15 0x0A: 10 ticks light, then 5 ticks dark.
 *   - One VLL unit is 5 ticks, and one code is about 205 ticks.
 *   (0x0B 0x0B 0x00 ends the packet: 0x00 = dark for 0 ticks, i.e. the LED is left off.)
 *   Measured on a real tower (firmware 1.0 build 134): one tick is about 1 ms, so a code takes
 *   about 0.2 s. The tower's FIFO holds 16 bytes, so transferOut() returns after roughly half of
 *   the code has been played: wait for GET_TX_STATE = READY before leaving VLL mode.
 *   (A single byte such as 0x01 therefore means "light on, 0 ticks": the LED just stays on.)
 *
 * Packet format (25 bytes total):
 *   - Start header:  0x51, 0x0A
 *   - 3 Checksum bits (MSB first): bit 1 = [0x0B, 0x14], bit 0 = [0x15, 0x0A]
 *     Checksum formula: 7 - ((code + (code >> 2) + (code >> 4)) & 7)
 *   - 7 Data bits (MSB first):     bit 1 = [0x0B, 0x14], bit 0 = [0x15, 0x0A]
 *   - Stop trailer:  0x0B, 0x0B, 0x00
 *
 * @param {number} code - 7-bit VLL command code (0..127)
 * @returns {Uint8Array} 25-byte packet ready for USB OUT endpoint 1
 */
export function encodeVllPacket(code) {
  const n = (Number(code) || 0) & 0x7F;
  const cs = (7 - ((n + (n >> 2) + (n >> 4)) & 7)) & 7;
  const packet = new Uint8Array(25);
  let idx = 0;

  // Start pattern
  packet[idx++] = 0x51;
  packet[idx++] = 0x0A;

  // 3 Checksum bits (MSB down to LSB: bit 2, bit 1, bit 0)
  for (let b = 2; b >= 0; b--) {
    if ((cs >> b) & 1) {
      packet[idx++] = 0x0B;
      packet[idx++] = 0x14;
    } else {
      packet[idx++] = 0x15;
      packet[idx++] = 0x0A;
    }
  }

  // 7 Data bits (MSB down to LSB: bit 6 down to bit 0)
  for (let b = 6; b >= 0; b--) {
    if ((n >> b) & 1) {
      packet[idx++] = 0x0B;
      packet[idx++] = 0x14;
    } else {
      packet[idx++] = 0x15;
      packet[idx++] = 0x0A;
    }
  }

  // Stop pattern
  packet[idx++] = 0x0B;
  packet[idx++] = 0x0B;
  packet[idx++] = 0x00;

  return packet;
}

// _rcxCmdQueued's answer when every attempt went without reply (null = skipped or nothing to wait for)
const RCX_NO_REPLY = Symbol("no RCX reply");

// IR messages (exported for the tests)
export const RCX_MSG = {
  wakeEveryMs: 4000,       // serial tower: a wake byte while a message wait runs (its receiver stays on ~5 s)
  handsetRepeatMs: 300,    // a Msg key still set in a handset packet within this time = the same press
};
// STOP button: gap after each copy of the stop packet (2400 baud: ~41 ms ours + ~32 ms the reply + RCX time)
export const RCX_STOP = { gapMs: 150 };

export class LegoRcx {
  // Devices panel reconnection (deviceManager.reconnect): the transports this driver can be found again on
  static reconnect = { serial: {}, usb: {} }   // serial tower (RCXSER / CM) or USB tower (RCXUSB);

  constructor(name = null, manager = null) {
    this.name = name;
    this.manager = manager;

    this.isCM = typeof window !== "undefined" && !!window.useCyberMaster;

    if (this.isCM) {
      this.devicePrefix = "CM";
      this.headerBytes = Uint8Array.from([0xFE, 0x00, 0x00, 0xFF]);
      this.replySignatureBase = Uint8Array.from([0xFF]);
      this.handshakeOpcode = 0xA5;
      this.handshakePhrase = "Do you byte, when I knock?";
      this.expectedReplyPhrase = "Just a bit off the block!";
    } else {
      this.devicePrefix = "Rcx";
      this.headerBytes = Uint8Array.from([0x55, 0xFF, 0x00]);
      this.replySignatureBase = Uint8Array.from([0x55, 0xFF, 0x00]);
      this.handshakeOpcode = 0x10;
      this.handshakePhrase = null;
      this.expectedReplyPhrase = null;
    }

    this.port = null;
    this.reader = null;
    this.writer = null;

    this.status = "idle";
    this.hasBrick = false;
    this.isTowerOnly = false;

    this.queue = Promise.resolve();
    this.queueActive = true;

    this.lastOpCode = 0;
    this.opCodeEx = new Set([0xF7]);
    this.NoReply = false;

    this.portState = {};
    for (let p = 1; p <= 3; p++) {
      this.portState[p] = { mode: "off", power: 7 };
    }

    this.currentRemoteKey = REMOTE_KEYS.NONE;   // primary key (first of the combo) - backward compatible
    this.currentRemoteKeys = [];                // ALL keys currently held (combo support)
    this.lastRemoteKey = REMOTE_KEYS.NONE;
    this.lastRemoteKeys = [];
    this.lastRemoteEvent = null;
    this.remoteKeyTimestamp = 0;
    this._remoteAutoClearCustomMs = null; // null = use the per-tower default (see getter below)
    this.remoteListeners = new Set();

    // Enable verbose console debug logging by default
    this.debug = false;
    this.enableAutoKeepAlive = true;

    // TSOP Keep-alive heartbeat settings
    // 9V Battery Serial IR Tower sleeps receiver after ~5s of TX inactivity.
    // Periodic ping keeps TSOP powered ONLY while read methods are actively in use!
    this._keepAliveTimer = null;
    this._keepAliveIntervalMs = 1800; // 1.8 seconds (well inside the ~5s sleep window)
    this._keepAliveLastTouch = 0; // 0 until a read method is called
    this._keepAliveAutoSleepTimeoutMs = 5000; // auto-pause 5s after last read call so Green LED turns off quickly

    this.isReading = false;
    this.readBuffer = new Uint8Array(0);
    this.pendingReply = null;
    this.onPacketLogged = null;

    // IR messages (0xF7) heard from other RCX, plus the handset's Msg 1 / 2 / 3 keys: the latest value + a
    // "new" flag, like the RCX's own message buffer. Emptied at connect and at every Run (onProgramStart).
    this._msgValue = 0;
    this._msgNew = false;
    this._msgWaiters = new Set();   // functions (value) => true when the message was taken
    this._msgIgnore = new Set();    // values a "send and wait" ignores (the byte it sent)
    this._lastD2Word = 0;           // last handset bit mask (a Msg key counts once per press)
    this._lastD2At = 0;
    this._recentTx = [];            // [{ bytes, at }]: the serial tower echoes what it sends (_isOwnEcho)
    this._lastTxAt = 0;             // last write to the tower (the serial tower's receiver is on ~5 s after it)
    this._optFailLogged = false;    // optional device: "no RCX replies" logged once per Run

    // WebUSB state for LEGO USB IR Tower (0x0694:0x0001)
    this.isUsbTower = false;
    this.usbDevice = null;
    this._usbInEpNum = 2;
    this._usbInEpSize = 64;
    this._usbOutEpNum = 1;

    // Firmware download state (see "RCX firmware download" section)
    this._firmwareBusy = false;
    this._fwCancel = false;
    this._fwStartTime = 0;
    this._fwProgressOpts = null;
    this.firmwareReplyMarginMs = 1500;   // extra time allowed for a reply on top of the IR transmit time
    this.firmwareProgress = { phase: "idle", percent: 0, message: "", block: 0, blocks: 0, elapsedMs: 0, etaMs: null };
    this.onFirmwareProgress = null;      // optional callback(progress)
    this.lastFirmwareResult = null;      // { ok, error, cancelled, version, blocks, durationMs, restarts }

    // USB tower control / VLL state (see "LEGO USB TOWER CONTROL" section)
    this._towerMode = null;              // "ir" | "vll" | "irc" (null = not read yet, treated as IR)
    this._towerRange = null;             // "short" | "medium" | "long"
    this.lastTowerError = null;          // text of the last failed tower request
    this.vllCodeMs = 400;                // time allowed per VLL code if the TX state cannot be read (measured: ~210-230 ms)
    this._vllEpoch = 0;                  // cancelVLL() bumps it: every VLL send started before that is cancelled
    this._vllPending = 0;                // VLL sends running or still waiting in the queue
    this._vllRunning = false;            // a VLL packet is being played right now
    this.lastVllCancelled = false;       // true when the last sendVLLCodes() ended because of cancelVLL()
  }

  log(msg) {
    console.log(`[${this.devicePrefix} ${this.name || "unnamed"}] ${msg}`);
  }

  setDebug(enabled) {
    this.debug = enabled;
  }

  // Key release timeout (ms). Default depends on the tower: Serial = 600, USB = 100.
  // Assigning a number overrides the default; assigning null restores it.
  get remoteAutoClearTimeoutMs() {
    if (this._remoteAutoClearCustomMs !== null && this._remoteAutoClearCustomMs !== undefined) {
      return this._remoteAutoClearCustomMs;
    }
    return (this.isUsbTower || this.usbDevice) ? 100 : 600;
  }

  set remoteAutoClearTimeoutMs(ms) {
    this._remoteAutoClearCustomMs = (ms === null || ms === undefined) ? null : Number(ms);
  }

  // ---------------- Tower TSOP Keep-Alive Pulse ----------------
  startRemoteKeepAlive(intervalMs = 1800) {
    // The USB tower is bus-powered: its TSOP never sleeps, so no keep-alive is needed.
    // Also never ping while a firmware download owns the IR link.
    if (this._firmwareBusy || this.isUsbTower || this.usbDevice) return;

    this._keepAliveIntervalMs = intervalMs;
    this._keepAliveLastTouch = Date.now();

    if (this._keepAliveTimer) {
      clearInterval(this._keepAliveTimer);
      this._keepAliveTimer = null;
    }

    this.log(`Started Tower TSOP Keep-Alive Pulse (${this._keepAliveIntervalMs}ms). Powering TSOP (Green LED on).`);
    this._sendTowerKeepAlivePing();

    this._keepAliveTimer = setInterval(() => {
      const hasListeners = this.remoteListeners.size > 0;
      const recentActivity = Date.now() - this._keepAliveLastTouch < this._keepAliveAutoSleepTimeoutMs;

      // Auto-pause if completely inactive and no listeners attached to save 9V battery & turn off Green LED
      if (!hasListeners && !recentActivity) {
        this.log("Pausing TSOP Keep-Alive pulse (no active read method calls). Green LED will turn off.");
        this.stopRemoteKeepAlive();
        return;
      }

      this._sendTowerKeepAlivePing();
    }, this._keepAliveIntervalMs);
  }

  stopRemoteKeepAlive() {
    if (this._keepAliveTimer) {
      clearInterval(this._keepAliveTimer);
      this._keepAliveTimer = null;
      this.log("Stopped Tower TSOP Keep-Alive Pulse. Tower will sleep TSOP (Green LED off).");
    }
  }

  isRemoteKeepAliveActive() {
    return this._keepAliveTimer !== null;
  }

  _touchRemoteActivity() {
    this._keepAliveLastTouch = Date.now();
    // Serial IR tower only (9V battery -> TSOP powers down after ~5s without traffic)
    if (this._firmwareBusy || this.isUsbTower || this.usbDevice) return;
    if (this.enableAutoKeepAlive && !this._keepAliveTimer && this.port) {
      this.startRemoteKeepAlive(this._keepAliveIntervalMs);
    }
  }

  async _sendTowerKeepAlivePing() {
    if (this._firmwareBusy) return;                // the firmware download owns the link
    if (this.isUsbTower || this.usbDevice) return; // never ping a USB tower
    if (!this.writer) return;
    await this._sendWakeByte();
  }

  // One stray byte 0x00 (no 55 FF 00 header: no RCX takes it as a command, none answers): it only powers the
  // serial tower's receiver (TSOP) for ~5 s. An Alive (0x10) was sent before: every RCX in sight answered it.
  async _sendWakeByte() {
    if (this._firmwareBusy || !this.writer) return;
    try {
      this._lastTxAt = performance.now();
      await this.writer.write(Uint8Array.of(0x00));
    } catch {
      // Ignore keep-alive write transient errors
    }
  }

  getRemoteKey() {
    this._touchRemoteActivity();
    this._checkRemoteKeyTimeout();
    return this.currentRemoteKey.code !== 0 ? this.currentRemoteKey.name : "";
  }

  getRemoteKeyCode() {
    this._touchRemoteActivity();
    this._checkRemoteKeyTimeout();
    return this.currentRemoteKey.code;
  }

  getLastRemoteKey() {
    this._touchRemoteActivity();
    return this.lastRemoteKey.code !== 0 ? this.lastRemoteKey.name : "";
  }

  getLastRemoteKeyCode() {
    this._touchRemoteActivity();
    return this.lastRemoteKey.code;
  }

  getLastRemoteEvent() {
    this._touchRemoteActivity();
    return this.lastRemoteEvent;
  }

  consumeRemoteKey() {
    const key = this.getRemoteKey();
    this.clearRemoteKey();
    return key;
  }

  consumeRemoteKeyCode() {
    const code = this.getRemoteKeyCode();
    this.clearRemoteKey();
    return code;
  }

  // True if the key is part of the keys currently held (works for single keys AND combos).
  isRemoteKeyPressed(key) {
    this._touchRemoteActivity();
    this._checkRemoteKeyTimeout();
    const k = this._resolveRemoteKey(key);
    return !!k && this.currentRemoteKeys.some((c) => c.code === k.code);
  }

  // ---- Combo support (several keys pressed at the same time on the handset) ----
  // Names of all keys currently held, e.g. ["A Fwd", "C Fwd"]
  getRemoteKeys() {
    this._touchRemoteActivity();
    this._checkRemoteKeyTimeout();
    return this.currentRemoteKeys.map((k) => k.name);
  }

  getRemoteKeyCodes() {
    this._touchRemoteActivity();
    this._checkRemoteKeyTimeout();
    return this.currentRemoteKeys.map((k) => k.code);
  }

  // Combo as one string, e.g. "A Fwd+C Fwd" ("" if nothing pressed)
  getRemoteCombo() {
    return this.getRemoteKeys().join("+");
  }

  // keys: array or "A Fwd+C Fwd" string. exact=true -> exactly these keys and no others.
  isRemoteComboPressed(keys, exact = true) {
    this._touchRemoteActivity();
    this._checkRemoteKeyTimeout();
    const wanted = this._resolveRemoteKeyList(keys);
    if (wanted.length === 0) return false;
    const held = this.currentRemoteKeys;
    const hasAll = wanted.every((w) => held.some((h) => h.code === w.code));
    return exact ? hasAll && held.length === wanted.length : hasAll;
  }

  // Motor view of the handset: -1 = Rev, 0 = idle, 1 = Fwd (both Fwd+Rev held -> 0)
  getRemoteMotorStates() {
    this._touchRemoteActivity();
    this._checkRemoteKeyTimeout();
    const has = (k) => this.currentRemoteKeys.some((c) => c.code === k.code);
    return {
      A: (has(REMOTE_KEYS.A_FWD) ? 1 : 0) - (has(REMOTE_KEYS.A_REV) ? 1 : 0),
      B: (has(REMOTE_KEYS.B_FWD) ? 1 : 0) - (has(REMOTE_KEYS.B_REV) ? 1 : 0),
      C: (has(REMOTE_KEYS.C_FWD) ? 1 : 0) - (has(REMOTE_KEYS.C_REV) ? 1 : 0),
    };
  }

  _resolveRemoteKey(key) {
    if (key && typeof key === "object" && typeof key.code === "number") return key;
    if (typeof key === "number") return REMOTE_KEY_BY_CODE[key] || null;
    const str = String(key).trim();
    return REMOTE_KEY_BY_NAME[str.toLowerCase()] || REMOTE_KEY_BY_NAME[normalizeKeyString(str)] || null;
  }

  _resolveRemoteKeyList(keys) {
    const list = Array.isArray(keys) ? keys : String(keys).split("+");
    return list.map((k) => this._resolveRemoteKey(k)).filter((k) => k && k.code !== 0);
  }

  clearRemoteKey() {
    this.currentRemoteKey = REMOTE_KEYS.NONE;
    this.currentRemoteKeys = [];
    this.remoteKeyTimestamp = 0;
  }

  onRemoteKey(callback) {
    this.remoteListeners.add(callback);
    this._touchRemoteActivity();
    return () => this.remoteListeners.delete(callback);
  }

  offRemoteKey(callback) {
    this.remoteListeners.delete(callback);
  }

  waitForRemoteKey(expectedKey = null, timeoutMs = 0) {
    this._touchRemoteActivity();
    return new Promise((resolve, reject) => {
      let timeoutId = null;

      const listener = (event) => {
        if (!expectedKey) {
          cleanup();
          resolve(event);
        } else if (typeof expectedKey === "number" && (event.codes || [event.code]).includes(expectedKey)) {
          cleanup();
          resolve(event);
        } else if (typeof expectedKey === "string" || Array.isArray(expectedKey)) {
          const wanted = this._resolveRemoteKeyList(expectedKey);
          const got = event.codes || [event.code];
          // "A Fwd+C Fwd" (or an array) waits for exactly that combo; a single key matches if it is held
          const ok = wanted.length > 1
            ? wanted.length === got.length && wanted.every((w) => got.includes(w.code))
            : wanted.length === 1 && got.includes(wanted[0].code);
          if (ok) {
            cleanup();
            resolve(event);
          }
        }
      };

      const cleanup = () => {
        this.remoteListeners.delete(listener);
        if (timeoutId) clearTimeout(timeoutId);
      };

      if (timeoutMs > 0) {
        timeoutId = setTimeout(() => {
          cleanup();
          reject(new Error(`Timed out waiting for remote key ${expectedKey || "any"}`));
        }, timeoutMs);
      }

      this.remoteListeners.add(listener);
    });
  }

  _checkRemoteKeyTimeout() {
    if (this.currentRemoteKey.code !== 0 && this.remoteAutoClearTimeoutMs > 0) {
      if (Date.now() - this.remoteKeyTimestamp > this.remoteAutoClearTimeoutMs) {
        this.currentRemoteKey = REMOTE_KEYS.NONE;
        this.currentRemoteKeys = [];
      }
    }
  }

  simulateRemotePress(keyNameOrCode) {
    // Accepts a key, an array of keys, or a combo string like "A Fwd+C Fwd"
    const keys = typeof keyNameOrCode === "number"
      ? this._resolveRemoteKeyList([keyNameOrCode])
      : this._resolveRemoteKeyList(keyNameOrCode);
    if (keys.length === 0) return;
    this._dispatchRemoteEvent(keys, undefined, "simulated");
  }

  enqueue(fn) {
    if (!this.queueActive) return Promise.resolve(null);
    this.queue = this.queue.then(fn).catch(err => console.error(err));
    return this.queue;
  }

  isBrickOnline() {
    return this.hasBrick && !this.isTowerOnly;
  }

  isTowerOnlyMode() {
    return this.isTowerOnly;
  }

  async connect(existingPort = null, options = {}) {
    this.log("Requesting serial port...");

    try {
      if (existingPort) {
        this.port = existingPort;
      } else if (typeof window.autoSelectPort === "function") {
        this.port = await window.autoSelectPort();
      } else if (navigator && navigator.serial) {
        this.port = await navigator.serial.requestPort();
      } else {
        throw new Error("Web Serial API is not supported in this browser.");
      }
    } catch (err) {
      this.log("User cancelled port selection or error: " + err);
      throw err;
    }

    await this.port.open({
      baudRate: 2400,
      dataBits: 8,
      stopBits: 1,
      parity: "odd",
      bufferSize: 3 * 32 * 1024
    });

    // Configure RS-232 control lines (DTR and RTS)
    // The LEGO Serial IR Tower requires DTR=true and RTS=true for transceiver power and CTS detection!
    try {
      await this.port.setSignals({ 
        dataTerminalReady: true, 
        requestToSend: !this.isCM 
      });
      await new Promise(resolve => setTimeout(resolve, 150));
    } catch (sigErr) {
      console.warn("Could not set serial signals (DTR/RTS):", sigErr);
    }

    this.writer = this.port.writable.getWriter();
    this._isLost = false;
    // USB-serial adapter unplugged (a tower on a built-in COM port gives no such event)
    this.port.addEventListener?.("disconnect", this._onSerialDisc = () => this._lost("serial port removed"));
    this._startReaderLoop();

    // CyberMaster: its handshake ("Do you byte, when I knock?") unlocks it, it must answer.
    if (this.isCM) {
      let ok = false;
      try { ok = await this._handshakeCM(true); } catch (err) { console.warn("Handshake error:", err); }
      if (!ok) {
        this.devicePrefix = "CM";
        this.log(`${this.devicePrefix} did not respond. Power it on.`);
        window.logStatus?.(`${this.devicePrefix}: Please power on the device and Reconnect.`);
        await this.disconnect();
        return;
      }
      this.hasBrick = true;
      this._nameTower("CM");
      this.log(`CyberMaster online. Name assigned: ${this.name}`);
      window.logStatus?.(`${this.name}: Connected with CM brick online.`);
      return;
    }

    // RCX: nothing is sent at connect. The device is the tower; an RCX in front of it is only known when a
    // command gets its reply (several RCX in sight would all answer an Alive, and a 9V serial tower would
    // power its receiver for every probe). A command without reply stops the program unless the device is
    // optional (rcxCmd).
    this._nameTower("Rcx");
    this.log(`Serial IR tower connected. Name assigned: ${this.name}`);
    window.logStatus?.(`${this.name}: Serial IR tower connected.`);
  }

  // Same name prefix whatever is in front of the tower ("RcxTw" for a silent brick is gone: a project's
  // blocks would point to another name depending on the brick being on at connect).
  _nameTower(prefix) {
    this.devicePrefix = prefix;
    this.isTowerOnly = false;
    this._resetMessages();
    if (!this.name && this.manager && typeof this.manager._allocateName === "function") {
      this.name = this.manager._allocateName(this.devicePrefix);
    } else if (!this.name) {
      this.name = `${this.devicePrefix}1`;
    }
    this.status = "Connected";
  }

  // ---------------- LEGO USB IR Tower (WebUSB) ----------------
  async connectUsbTower(device = null, options = {}) {
    this.log("Requesting LEGO USB IR Tower via WebUSB...");
    if (typeof navigator === "undefined" || !navigator.usb) {
      throw new Error("WebUSB API is not supported in this browser. Please use Chrome, Edge, or Opera.");
    }

    try {
      if (device) {
        this.usbDevice = device;
      } else {
        this.usbDevice = await navigator.usb.requestDevice({
          filters: [{ vendorId: 0x0694, productId: 0x0001 }],
        });
      }

      await this.usbDevice.open();
      if (this.usbDevice.configuration === null) {
        await this.usbDevice.selectConfiguration(1);
      }
      await this.usbDevice.claimInterface(0);
      this._isLost = false;
      navigator.usb.addEventListener?.("disconnect", this._onUsbDisc = e => { if (e.device === this.usbDevice) this._lost("USB tower unplugged"); });

      let inEndpoint = null;
      let outEndpoint = null;
      try {
        const iface = this.usbDevice.configuration?.interfaces[0];
        const alternate = iface?.alternates[0];
        if (alternate && alternate.endpoints) {
          inEndpoint = alternate.endpoints.find((ep) => ep.direction === "in");
          outEndpoint = alternate.endpoints.find((ep) => ep.direction === "out");
        }
      } catch (epErr) {
        console.warn("Could not inspect USB endpoints:", epErr);
      }
      this._usbInEpNum = inEndpoint ? inEndpoint.endpointNumber : 2;
      this._usbInEpSize = inEndpoint ? inEndpoint.packetSize : 64;
      this._usbOutEpNum = outEndpoint ? outEndpoint.endpointNumber : 1;

      this.isUsbTower = true;
      this.queueActive = true;

      // The tower keeps its mode between page loads: a previous VLL session would make every
      // RCX command time out. Read the mode and force IR (never fatal for the connection).
      try { await this._syncTowerState(); } catch (syncErr) { console.warn("USB tower state sync failed:", syncErr); }

      this._startUsbReaderLoop();

      // Nothing is sent at connect (see connect()): the device is the tower, same name whatever is in front of it
      this.hasBrick = false;
      this._nameTower("Rcx");
      this.log(`USB IR tower connected. Name assigned: ${this.name} (IN ep: ${this._usbInEpNum}, OUT ep: ${this._usbOutEpNum})`);
      window.logStatus?.(`${this.name}: USB IR tower connected.`);
      return this.usbDevice;
    } catch (err) {
      this.log("USB Tower connection error: " + err);
      throw err;
    }
  }

  async _startUsbReaderLoop() {
    if (this.isReading || !this.usbDevice) return;
    this.isReading = true;

    try {
      while (this.usbDevice && this.isReading) {
        try {
          const result = await this.usbDevice.transferIn(this._usbInEpNum || 2, this._usbInEpSize || 64);
          if (result && result.data && result.data.byteLength > 0) {
            const u8 = new Uint8Array(
              result.data.buffer,
              result.data.byteOffset,
              result.data.byteLength
            );
            this._handleIncomingRawBytes(u8);
          }
        } catch (err) {
          if (this.isReading && err?.name === "NotFoundError") {   // device gone
            this._lost("USB tower unplugged");
            break;
          }
          if (this.isReading) {
            await new Promise((r) => setTimeout(r, 60));
          }
        }
      }
    } finally {
      this.isReading = false;
    }
  }

  // Is an RCX (or the CyberMaster) answering? Quiet: never stops the program. The name no longer changes.
  async checkBrickOnline() {
    if (this._firmwareBusy) return this.hasBrick;
    if (this.usbDevice && this._towerMode && this._towerMode !== "ir") return this.hasBrick; // tower not in IR mode
    const serialReady = !!(this.port && this.port.readable);
    const usbReady = !!(this.usbDevice && this.usbDevice.opened);
    if (!serialReady && !usbReady) return false;
    try {
      return this.isCM ? await this._handshakeCM(true) : await this.alive(true);
    } catch {
      return false;
    }
  }

  async _startReaderLoop() {
    if (this.isReading || !this.port || !this.port.readable) return;
    this.isReading = true;

    try {
      while (this.port && this.port.readable && this.isReading) {
        try {
          this.reader = this.port.readable.getReader();
        } catch (err) {
          console.warn("Could not get reader lock:", err);
          break;
        }

        try {
          while (this.isReading) {
            const { value, done } = await this.reader.read();
            if (done) break;
            if (value && value.length > 0) {
              this._handleIncomingRawBytes(value);
            }
          }
        } catch (err) {
          if (err?.name === "ParityError" || err?.message?.includes("Parity")) {
            continue;
          }
          if (this.isReading) {
            console.warn(`[${this.devicePrefix}] Reader error:`, err);
            if (err?.name === "NetworkError" || !this.port?.readable) {   // the port is gone
              this._lost(err?.message || "serial port lost");
              break;
            }
          }
        } finally {
          try { this.reader.releaseLock(); } catch {}
          this.reader = null;
        }

        if (!this.isReading) break;
        await new Promise(r => setTimeout(r, 50));
      }
    } catch (outerErr) {
      console.warn("Reader loop stopped:", outerErr);
    } finally {
      this.isReading = false;
    }
  }

  _handleIncomingRawBytes(chunk) {
    if (this.debug) {
      const hexStr = Array.from(chunk)
        .map((b) => b.toString(16).padStart(2, "0").toUpperCase())
        .join(" ");
      console.log(`[${this.devicePrefix} ${this.name || ""}] RX RAW (${chunk.length}b): ${hexStr}`);
    }

    if (this.onPacketLogged) {
      this.onPacketLogged("rx", chunk);
    }

    const merged = new Uint8Array(this.readBuffer.length + chunk.length);
    merged.set(this.readBuffer);
    merged.set(chunk, this.readBuffer.length);
    this.readBuffer = merged;

    if (this.pendingReply) {
      const foundIdx = this.findSignature(this.readBuffer, this.pendingReply.signature);
      if (foundIdx !== -1) {
        const sigLen = this.pendingReply.signature.length;
        const needed = sigLen + 2 * this.pendingReply.vblen;

        if (this.readBuffer.length >= foundIdx + needed) {
          let vals = [];
          for (let i = 0; i < this.pendingReply.vblen; i++) {
            vals.push(this.readBuffer[foundIdx + sigLen + i * 2]);
          }

          const replyResult =
            this.pendingReply.vblen > 0
              ? Uint8Array.from(vals)
              : Uint8Array.from([0x00]);

          const pending = this.pendingReply;
          this.pendingReply = null;
          if (pending.timeoutTimer) clearTimeout(pending.timeoutTimer);

          const before = this.readBuffer.slice(0, foundIdx);   // echo, or a message / handset packet heard first
          this.readBuffer = this.readBuffer.slice(foundIdx + needed);
          pending.resolve(replyResult);
          if (this._firmwareBusy) return;
          if (before.length >= 5) {
            const rest = this.readBuffer;
            this.readBuffer = before;
            this._scanForRemotePackets();
            this.readBuffer = rest;
          }
        }
      }
    }

    // During a firmware download the line only carries echo + replies: never scan for remote keys
    if (!this._firmwareBusy) this._scanForRemotePackets();

    if (this.readBuffer.length > 512) {
      this.readBuffer = this.readBuffer.slice(this.readBuffer.length - 128);
    }
  }

  // Every complete packet in the buffer (a chunk can hold several: an echo and a message)
  _scanForRemotePackets() {
    for (let n = 0; n < 16 && this._scanOneRemotePacket(); n++);
  }

  // true = a packet (or garbage before it) was consumed and the buffer may hold another one
  _scanOneRemotePacket() {
    if (this.readBuffer.length < 5) return false;

    const headerRcx = Uint8Array.from([0x55, 0xFF, 0x00]);
    const headerCm  = Uint8Array.from([0xFE, 0x00, 0x00, 0xFF]);

    let idx = this.findSignature(this.readBuffer, headerRcx);
    let hdrLen = 3;

    if (idx === -1) {
      idx = this.findSignature(this.readBuffer, headerCm);
      hdrLen = 4;
    }

    if (idx === -1) {
      this._checkRawComplementRemote();
      return false;
    }

    const packetStart = idx + hdrLen;
    const decoded = this._decodeRcxPacketBody(this.readBuffer.slice(packetStart));

    if (decoded) {
      const { payload, totalBytesConsumed } = decoded;
      const fullPacket = this.readBuffer.slice(idx, packetStart + totalBytesConsumed);

      this.readBuffer = this.readBuffer.slice(packetStart + totalBytesConsumed);
      if (this._isOwnEcho(fullPacket)) return true;   // serial tower: what we just sent

      const op = payload[0] & ~0x08;
      if (op === 0xF7 && payload.length >= 2) {
        // A message from another RCX (or PC): the message buffer, not a handset key
        this._onRxMessage(payload[1], "IR message");
        if (this.onPacketLogged) this.onPacketLogged("remote", fullPacket, `Message ${payload[1]}`);
        return true;
      }

      const keys = this._mapPayloadToRemoteKeys(payload);
      if (keys.length > 0) {
        this._dispatchRemoteEvent(keys, fullPacket, "ir_tower");
      }
      if (op === 0xD2 && payload.length >= 3) this._handsetMessage((payload[2] << 8) | payload[1]);
      return true;
    } else if (this.readBuffer.length > idx + 20) {
      this.readBuffer = this.readBuffer.slice(idx + 1);
      return true;
    }
    return false;
  }

  _decodeRcxPacketBody(bytes) {
    if (bytes.length < 4) return null;

    const payload = [];
    let sum = 0;
    let i = 0;

    while (i + 1 < bytes.length) {
      const b = bytes[i];
      const comp = bytes[i + 1];

      if (((b + comp) & 0xFF) !== 0xFF) {
        return null;
      }

      if (payload.length > 0 && b === (sum & 0xFF)) {
        return {
          payload: Uint8Array.from(payload),
          totalBytesConsumed: i + 2,
        };
      }

      payload.push(b);
      sum += b;
      i += 2;
    }

    return null;
  }

  _checkRawComplementRemote() {
    if (this.readBuffer.length < 2) return;
    for (let i = 0; i <= this.readBuffer.length - 2; i += 2) {
      const b1 = this.readBuffer[i];
      const b2 = this.readBuffer[i + 1];
      if (((b1 + b2) & 0xFF) === 0xFF) {
        const key = this._mapSingleByteToRemoteKey(b1);
        if (key && key.code !== 0) {
          this._dispatchRemoteEvent(key, this.readBuffer.slice(i, i + 2), "ir_tower");
          this.readBuffer = this.readBuffer.slice(i + 2);
          return;
        }
      }
    }
  }

  // Backward-compatible: returns only the primary (first) key
  _mapPayloadToRemoteKey(payload) {
    const keys = this._mapPayloadToRemoteKeys(payload);
    return keys.length ? keys[0] : null;
  }

  // Returns ALL keys carried by a packet (array, possibly empty).
  // The 0xD2 remote opcode carries a 16-bit bitmask of every key currently held,
  // so combos like A Fwd + C Fwd arrive in ONE packet.
  _mapPayloadToRemoteKeys(payload) {
    if (!payload || payload.length === 0) return [];
    const op = payload[0] & ~0x08;

    // 1. LEGO 16-bit Remote Control Opcode 0xD2 (Handset 9738)
    if (op === 0xD2 && payload.length >= 3) {
      const word = (payload[2] << 8) | payload[1];

      // Hardware-verified bitmask mapping for LEGO Remote Handset 9738 (priority order = result order)
      const table = [
        [0x0100, REMOTE_KEYS.MSG1],
        [0x0200, REMOTE_KEYS.MSG2],
        [0x0400, REMOTE_KEYS.MSG3],
        [0x0800, REMOTE_KEYS.A_FWD],
        [0x4000, REMOTE_KEYS.A_REV],
        [0x1000, REMOTE_KEYS.B_FWD],
        [0x8000, REMOTE_KEYS.B_REV],
        [0x2000, REMOTE_KEYS.C_FWD],
        [0x0001, REMOTE_KEYS.C_REV],
        [0x0002, REMOTE_KEYS.P1],
        [0x0004, REMOTE_KEYS.P2],
        [0x0008, REMOTE_KEYS.P3],
        [0x0010, REMOTE_KEYS.P4],
        [0x0020, REMOTE_KEYS.P5],
        [0x0040, REMOTE_KEYS.STOP],
        [0x0080, REMOTE_KEYS.BEEP],
      ];
      const keys = table.filter(([bit]) => word & bit).map(([, k]) => k);
      if (keys.length) return keys;
    }

    // 2. Opcode 0xF7 (a message from another RCX) is not a handset key: it goes to the message buffer
    //    (_scanOneRemotePacket). The handset's Msg 1 / 2 / 3 keys come as 0xD2 bits.

    // 3. Direct Opcode 0x91: Select Program
    if (op === 0x91 && payload.length >= 2) {
      const progKeys = [REMOTE_KEYS.P1, REMOTE_KEYS.P2, REMOTE_KEYS.P3, REMOTE_KEYS.P4, REMOTE_KEYS.P5];
      if (progKeys[payload[1]]) return [progKeys[payload[1]]];
    }

    // 4. Direct Opcode 0x51: Play Sound (Beep)
    if (op === 0x51) return [REMOTE_KEYS.BEEP];

    // 5. Direct Opcode 0x50: Stop All Tasks & Motors
    if (op === 0x50) return [REMOTE_KEYS.STOP];

    // 6. Direct Opcode 0xE1: Motor Direction (0x80 = fwd, 0x00 = rev) - bitmask A=1, B=2, C=4
    if (op === 0xE1 && payload.length >= 2) {
      const arg = payload[1];
      const isFwd = (arg & 0x80) !== 0;
      const motors = arg & 0x07;
      const keys = [];
      if (motors & 0x01) keys.push(isFwd ? REMOTE_KEYS.A_FWD : REMOTE_KEYS.A_REV);
      if (motors & 0x02) keys.push(isFwd ? REMOTE_KEYS.B_FWD : REMOTE_KEYS.B_REV);
      if (motors & 0x04) keys.push(isFwd ? REMOTE_KEYS.C_FWD : REMOTE_KEYS.C_REV);
      if (keys.length) return keys;
    }

    // 7. Direct Opcode 0x21: Motor On / Off (Bitmask A=1, B=2, C=4)
    if (op === 0x21 && payload.length >= 2) {
      const arg = payload[1];
      if (arg === 0x47) return [REMOTE_KEYS.STOP];
      const motors = arg & 0x07;
      const keys = [];
      if (motors & 0x01) keys.push(REMOTE_KEYS.A_FWD);
      if (motors & 0x02) keys.push(REMOTE_KEYS.B_FWD);
      if (motors & 0x04) keys.push(REMOTE_KEYS.C_FWD);
      if (keys.length) return keys;
    }

    // 8. Opcode 0x81: Stop task
    if (op === 0x81) return [REMOTE_KEYS.STOP];

    return [];
  }

  _mapSingleByteToRemoteKey(byte) {
    switch (byte) {
      case 0x01: return REMOTE_KEYS.MSG1;
      case 0x02: return REMOTE_KEYS.MSG2;
      case 0x03: return REMOTE_KEYS.MSG3;
      case 0x08: case 0x41: return REMOTE_KEYS.A_FWD;
      case 0x10: return REMOTE_KEYS.A_REV;
      case 0x20: case 0x42: return REMOTE_KEYS.B_FWD;
      case 0x40: return REMOTE_KEYS.B_REV;
      case 0x80: case 0x43: return REMOTE_KEYS.C_FWD;
      case 0x0100: return REMOTE_KEYS.C_REV;
      case 0x11: return REMOTE_KEYS.P1;
      case 0x12: return REMOTE_KEYS.P2;
      case 0x13: return REMOTE_KEYS.P3;
      case 0x14: return REMOTE_KEYS.P4;
      case 0x15: return REMOTE_KEYS.P5;
      case 0x50: return REMOTE_KEYS.STOP;
      case 0x51: return REMOTE_KEYS.BEEP;
      default: return null;
    }
  }

  // keyOrKeys: a single key object or an array of key objects (combo)
  _dispatchRemoteEvent(keyOrKeys, rawPacket = undefined, source = "ir_tower") {
    const keys = (Array.isArray(keyOrKeys) ? keyOrKeys : [keyOrKeys]).filter((k) => k && k.code !== 0);
    if (keys.length === 0) return;
    const keyInfo = keys[0]; // primary key (backward compatible)
    const names = keys.map((k) => k.name);
    const combo = names.join("+");

    this.currentRemoteKey = keyInfo;
    this.currentRemoteKeys = keys;
    this.lastRemoteKey = keyInfo;
    this.lastRemoteKeys = keys;
    this.remoteKeyTimestamp = Date.now();

    const event = {
      name: keyInfo.name,          // primary key
      code: keyInfo.code,
      names,                       // every key held
      codes: keys.map((k) => k.code),
      combo,                       // "A Fwd+C Fwd"
      isCombo: keys.length > 1,
      timestamp: this.remoteKeyTimestamp,
      rawPacket,
      source,
    };

    this.lastRemoteEvent = event;

    if (this.onPacketLogged && rawPacket) {
      this.onPacketLogged("remote", rawPacket, `Key: ${combo} (#${event.codes.join("+")})`);
    }

    console.log(
      `%c[${this.devicePrefix} ${this.name || ""}] 🎮 REMOTE HANDSET ${keys.length > 1 ? "COMBO" : "KEY"}: ${combo} (Code: ${event.codes.join("+")})`,
      "color: #10b981; font-weight: bold; font-size: 13px;"
    );

    for (const listener of this.remoteListeners) {
      try {
        listener(event);
      } catch (err) {
        console.error("Error in remote key listener:", err);
      }
    }
  }

  async _handshakeCM() {
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();

    const phrase = this.handshakePhrase || "Do you byte, when I knock?";
    const expected = this.expectedReplyPhrase || "Just a bit off the block!";

    const cmd = Uint8Array.from([this.handshakeOpcode, ...encoder.encode(phrase)]);
    const replyLen = expected.length;

    const replyBytes = await this.rcxCmd(cmd, replyLen, true);   // quiet: false, never a program stop
    if (!replyBytes) return false;

    const replyText = decoder.decode(replyBytes);
    return replyText.includes(expected);
  }

  async writeBytes(bytes) {
    if (!this.writer && !this.usbDevice) return;
    if (this.onPacketLogged) {
      this.onPacketLogged("tx", bytes);
    }
    try {
      this._lastTxAt = performance.now();
      if (this.writer) {
        if (bytes.length > 1) this._recentTx = [...this._recentTx.slice(-7), { bytes: Uint8Array.from(bytes), at: this._lastTxAt }];   // its echo is not a received packet
        await this.writer.write(bytes);
      } else if (this.usbDevice) {
        await this.usbDevice.transferOut(this._usbOutEpNum || 1, bytes);
      }
    } catch (err) {
      if (err?.name === "NotFoundError" || err?.name === "NetworkError") this._lost(err.message || err.name);
      throw err;
    }
  }

  // The tower is gone (unplugged): the Device Manager shows "connection lost" and stops a running program.
  // A switched-off RCX brick is not a loss: the tower stays connected. There is no periodic probe of the
  // brick (it was removed on 2026-12-15: a 9V serial tower powered its receiver for every probe, and several
  // RCX in sight all answered it); a command without reply stops the program instead (rcxCmd).
  _lost(why) {
    if (this._isLost || !this.name) return;
    this._isLost = true;
    this.log(`Connection lost (${why}).`);
    this.manager?.handleDeviceLost?.(this);
  }

  // Called by handleDeviceLost: closes everything, the Device Manager removes the device itself
  async forceDisconnect() {
    this._keepEntry = true;
    try { await this.disconnect(); } finally { this._keepEntry = false; }
  }

  mkSerBuffWr(cmd) {
    if (!cmd || cmd.length === 0) cmd = new Uint8Array([0x10]);

    let opCode = cmd[0];

    if (this.opCodeEx.has(opCode)) {
      this.NoReply = true;
    } else {
      this.NoReply = false;
    }

    if (opCode === this.lastOpCode && !this.opCodeEx.has(opCode)) {
      opCode ^= 0x08; // toggle bit
      cmd = Uint8Array.from([opCode, ...cmd.slice(1)]);
    }

    this.lastOpCode = opCode;

    let buff = [];
    let sum = 0;

    for (let b of cmd) {
      buff.push(b);
      buff.push(0xFF - b);
      sum += b;
    }

    buff.push(sum & 0xFF);
    buff.push((-1 - sum) & 0xFF);

    return Uint8Array.from([...this.headerBytes, ...buff]);
  }

  createRemotePacket(keyNameOrCode) {
    let keyInfo;
    if (typeof keyNameOrCode === "number") {
      keyInfo = REMOTE_KEY_BY_CODE[keyNameOrCode];
    } else {
      keyInfo =
        REMOTE_KEY_BY_NAME[String(keyNameOrCode).toLowerCase()] ||
        REMOTE_KEY_BY_NAME[normalizeKeyString(String(keyNameOrCode))];
    }

    if (!keyInfo) return new Uint8Array(0);

    let word = 0;
    switch (keyInfo.code) {
      case 1:  word = 0x0100; break; // Msg1
      case 2:  word = 0x0200; break; // Msg2
      case 3:  word = 0x0400; break; // Msg3
      case 4:  word = 0x0800; break; // A Fwd
      case 5:  word = 0x4000; break; // A Rev
      case 6:  word = 0x1000; break; // B Fwd
      case 7:  word = 0x8000; break; // B Rev
      case 8:  word = 0x2000; break; // C Fwd
      case 9:  word = 0x0001; break; // C Rev
      case 10: word = 0x0002; break; // P1
      case 11: word = 0x0004; break; // P2
      case 12: word = 0x0008; break; // P3
      case 13: word = 0x0010; break; // P4
      case 14: word = 0x0020; break; // P5
      case 15: word = 0x0040; break; // Stop
      case 16: word = 0x0080; break; // Beep
      default: word = 0;
    }

    const cmd = Uint8Array.from([0xD2, word & 0xFF, (word >> 8) & 0xFF]);
    return this.mkSerBuffWr(cmd);
  }

  // opts (optional, used by the firmware download):
  //   firmware:true   this command belongs to the firmware download (allowed while it is running)
  //   timeoutMs       reply timeout per attempt (default 1000)
  //   attempts        number of attempts (default 3)
  //   retryDelayMs    pause between attempts
  //   flush:true      empty the read buffer before every attempt
  //   shouldAbort()   return true to stop retrying
  //   noReply:true    send once, do not wait for a reply (STOP's motors off; 0xF7 messages never get one)
  // forceCheck = quiet: a command without reply returns null (Alive, handshakes, firmware probes). Otherwise,
  // after the last attempt, the program stops with "no RCX replies", unless the device is optional
  // ("device X is optional" block: logged once per Run, the command returns null and getters give 0).
  async rcxCmd(cmd, vblen = 0, forceCheck = false, opts = null) {
    const r = await this._rcxCmdQueued(cmd, vblen, opts);
    if (r !== RCX_NO_REPLY) return r;
    if (!forceCheck && !(opts && (opts.firmware || opts.quiet))) this._noReplyFailure(cmd[0]);
    return null;
  }

  _noReplyFailure(op) {
    if (typeof window !== "undefined" && window.stopRequested) return;   // STOP during the retries: quiet
    const what = this.isCM ? "CyberMaster" : "RCX";
    if (this.manager?.isOptional?.(this.name)) {
      if (!this._optFailLogged) {
        this._optFailLogged = true;
        window.logStatus?.(`${this.name}: no ${what} replies (optional device, the program goes on).`);
      }
      return;
    }
    throw new Error(`${this.name}: no ${what} replies to command 0x${op.toString(16)} (switched off or out of IR range?)`);
  }

  async _rcxCmdQueued(cmd, vblen, opts) {
    const isFwCmd = !!(opts && opts.firmware);

    // While a firmware download owns the IR link no other command may be sent:
    // it would corrupt the download and the opcode toggle-bit sequence.
    if (this._firmwareBusy && !isFwCmd) {
      console.warn(
        `[${this.devicePrefix} ${this.name || ""}] Skipped command 0x${cmd[0].toString(16)}: firmware download in progress.`
      );
      return null;
    }

    // The USB tower can only send VLL (and cannot receive) while in VLL mode, and IRC mode is a
    // different protocol: RCX commands would only time out. Fail fast with a hint instead.
    if (this.usbDevice && this._towerMode && this._towerMode !== "ir") {
      console.warn(
        `[${this.devicePrefix} ${this.name || ""}] Skipped command 0x${cmd[0].toString(16)}: the USB tower is in ${this._towerMode.toUpperCase()} mode. Switch it back to IR first.`
      );
      return null;
    }

    const replyTimeoutMs = (opts && opts.timeoutMs) || 1000;
    const maxAttempts = (opts && opts.attempts) || 3;
    const retryDelayMs = (opts && opts.retryDelayMs) || (this.isCM ? 500 : 30);

    return this.enqueue(async () => {
      const buff = this.mkSerBuffWr(cmd);
      const noReply = this.NoReply || !!(opts && opts.noReply);   // NoReply: set by mkSerBuffWr for 0xF7

      const replyCode = buff[this.headerBytes.length + 1];
      const replyComp = buff[this.headerBytes.length];

      const signature = Uint8Array.from([
        ...this.replySignatureBase,
        replyCode,
        replyComp,
      ]);

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        if (opts && typeof opts.shouldAbort === "function" && opts.shouldAbort()) return null;
        if (opts && opts.flush) this.readBuffer = new Uint8Array(0);

        let replyPromise;

        if (noReply) {
          replyPromise = Promise.resolve(Uint8Array.from([0x00]));
        } else {
          replyPromise = new Promise((resolve, reject) => {
            const timeoutTimer = setTimeout(() => {
              if (this.pendingReply) {
                this.pendingReply = null;
                resolve(null);
              }
            }, replyTimeoutMs);

            this.pendingReply = {
              signature,
              vblen,
              resolve,
              reject,
              timeoutTimer,
              startTime: performance.now(),
            };
          });
        }

        await this.writeBytes(buff);

        if (noReply) {
          return Uint8Array.from([0x00]);
        }

        const result = await replyPromise;

        if (result !== null) {
          this.hasBrick = true;   // an RCX (or the CyberMaster) has answered
          await new Promise((r) => setTimeout(r, 20));
          return result;
        }

        console.warn(
          `[${this.devicePrefix} ${this.name || ""}] No reply for cmd 0x${cmd[0].toString(16)} (attempt ${attempt})`
        );

        await new Promise((r) => setTimeout(r, retryDelayMs));
      }

      console.warn(
        `[${this.devicePrefix} ${this.name || ""}] Command failed after ${maxAttempts} attempts: 0x${cmd[0].toString(16)}`
      );
      return RCX_NO_REPLY;
    });
  }

  findSignature(buffer, signature) {
    if (buffer.length < signature.length) return -1;
    for (let i = 0; i <= buffer.length - signature.length; i++) {
      let ok = true;
      for (let j = 0; j < signature.length; j++) {
        if (buffer[i + j] !== signature[j]) {
          ok = false;
          break;
        }
      }
      if (ok) return i;
    }
    return -1;
  }

  async disconnect() {
    this._fwCancel = true; // abort a running firmware download, if any
    this.stopRemoteKeepAlive();
    this.queueActive = false;
    this._resetMessages();
    this.isReading = false;

    if (this.pendingReply) {
      if (this.pendingReply.timeoutTimer) clearTimeout(this.pendingReply.timeoutTimer);
      this.pendingReply.resolve(null);
      this.pendingReply = null;
    }

    if (this._onUsbDisc) { navigator.usb?.removeEventListener?.("disconnect", this._onUsbDisc); this._onUsbDisc = null; }
    if (this.port && this._onSerialDisc) { this.port.removeEventListener?.("disconnect", this._onSerialDisc); this._onSerialDisc = null; }
    try { await this.reader?.cancel(); } catch {}
    try { this.reader?.releaseLock(); } catch {}
    try { this.writer?.releaseLock(); } catch {}
    try { await this.port?.close(); } catch {}
    try { await this.usbDevice?.releaseInterface(0); } catch {}
    try { await this.usbDevice?.close(); } catch {}

    this.reader = null;
    this.writer = null;
    this.port = null;
    this.usbDevice = null;
    this.isUsbTower = false;
    this._towerMode = null;
    this._towerRange = null;
    this.readBuffer = new Uint8Array(0);

    this.portState = {};
    for (let p = 1; p <= 3; p++) {
      this.portState[p] = { mode: "off", power: 7 };
    }

    if (this.name && !this._keepEntry && this.manager && typeof this.manager._removeDevice === "function") {
      this.manager._removeDevice(this);
      this.name = null;
    }

    this.hasBrick = false;
    this.isTowerOnly = false;
    this.clearRemoteKey();
    this.status = "Disconnected";
    this.log("Disconnected.");
  }

  shouldSendMulti(mask, mode, power = null) {
    let mustSend = false;

    for (let p = 1; p <= 3; p++) {
      if (mask & (1 << (p - 1))) {
        const st = this.portState[p];

        if (st.mode !== mode || (power !== null && st.power !== power)) {
          mustSend = true;
        }
      }
    }

    if (mustSend) {
      for (let p = 1; p <= 3; p++) {
        if (mask & (1 << (p - 1))) {
          this.portState[p].mode = mode;
          if (power !== null) this.portState[p].power = power;
        }
      }
    }

    return mustSend;
  }

  // "RCX alive?" block too: quiet, a silent RCX gives false (never a program stop)
  async alive() {
    const r = await this.rcxCmd(Uint8Array.from([0x10]), 0, true);
    return r !== null;
  }

  // STOP button: motors A, B and C off in ONE packet (0x21 0x47), no reply awaited: every RCX in sight stops
  // its motors (a master STOP) and a silent brick cannot delay the STOP. The programs running inside the RCX
  // are not stopped. The packet is sent twice with the SAME toggle bit (the RCX retransmit rule: it never
  // executes the same opcode twice in a row, a repeat only gets the reply again), so the toggle bit stays in
  // step whether the first copy arrived or not. A second copy WITH the toggle bit (first version) fell on the
  // RCX reply to the first one and was lost: the RCX then dropped the next 0x21 command as a repeat.
  async stopAllMotorsNow() {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    await this.enqueue(async () => {
      if (this._firmwareBusy) return;
      if (this.usbDevice && this._towerMode && this._towerMode !== "ir") return;
      const buff = this.mkSerBuffWr(Uint8Array.from([0x21, 0x47]));
      for (let i = 0; i < 2; i++) {
        await this.writeBytes(buff);
        await sleep(RCX_STOP.gapMs);   // our packet + the RCX reply, before the next packet
      }
    });
    for (let p = 1; p <= 3; p++) if (this.portState[p]) this.portState[p].mode = "off";
  }

  // Run: an optional device's "no replies" is logged again, messages heard before Run are forgotten
  onProgramStart() {
    this._optFailLogged = false;
    this._msgValue = 0;
    this._msgNew = false;
  }

  async pwroff() {
    await this.rcxCmd(Uint8Array.from([0x60]));
  }

  async snd(soundType) {
    await this.rcxCmd(Uint8Array.from([0x51, soundType & 0xFF]));
  }

  async prg(progNo = 1) {
    let p = progNo < 1 || progNo > 5 ? 0 : progNo - 1;
    await this.rcxCmd(Uint8Array.from([0x91, p]));
  }

  async start(taskNo = 0) {
    let t = taskNo < 0 || taskNo > 9 ? 0 : taskNo;
    await this.rcxCmd(Uint8Array.from([0x71, t]));
  }

  async stop(taskNo = -1) {
    if (taskNo < 0 || taskNo > 9) await this.rcxCmd(Uint8Array.from([0x50]));
    else await this.rcxCmd(Uint8Array.from([0x81, taskNo]));
  }

  // ---------------- IR messages (0xF7) ----------------
  // A broadcast without reply: every RCX in sight puts the byte in its message buffer. With several RCX, Lego
  // Blockly can be the master: each RCX program checks the buffer for its ID, the one addressed answers with its
  // own 0xF7, which every RCX and the tower hear. The tower's received messages (and the handset's Msg 1 / 2 / 3
  // keys) are kept here: latest value + "new" flag, emptied at Run. The serial tower hears only for ~5 s after
  // its last transmission (9V battery: its receiver is switched off then); the USB tower always hears.
  async msg(msgByte) {
    await this.rcxCmd(Uint8Array.from([0xF7, msgByte & 0xFF]));
  }

  // Send, then wait for the first message heard after it that is not the byte sent: the reply, or 0 on timeout
  // (ms, 0 = no limit) or STOP.
  async sendMessageWait(msgByte, timeoutMs = 2000) {
    const sent = msgByte & 0xFF;
    this._msgNew = false;
    this._msgIgnore.add(sent);
    try {
      const sending = this.msg(sent);
      const reply = this._waitForMessage(timeoutMs, sending);   // listening before the send, timed after it
      await sending;
      return await reply;
    } finally {
      this._msgIgnore.delete(sent);
    }
  }

  // A new message already there = at once; otherwise the next one, 0 on timeout (ms, 0 = no limit) or STOP
  async waitMessage(timeoutMs = 0) {
    if (this._msgNew) return this.readMessage();
    return this._waitForMessage(timeoutMs);
  }

  messageReceived() {
    return this._msgNew === true;
  }

  // The latest message (0 = none yet); clears the "new" flag
  readMessage() {
    this._msgNew = false;
    return this._msgValue || 0;
  }

  // Forget the latest message (value 0, flag cleared); a running wait goes on
  clearMessage() {
    this._msgValue = 0;
    this._msgNew = false;
  }

  _waitForMessage(timeoutMs, startAfter = null) {
    const ms = Math.max(0, Number(timeoutMs) || 0);
    return new Promise((resolve) => {
      let t0 = startAfter ? null : performance.now();
      if (startAfter) Promise.resolve(startAfter).finally(() => { t0 = performance.now(); });
      let poll = null;
      const finish = (v) => {
        clearInterval(poll);
        this._msgWaiters.delete(waiter);
        resolve(v);
      };
      const waiter = (v, abort) => {
        if (!abort) this._msgNew = false;   // taken by this wait
        finish(abort ? 0 : v);
        return true;
      };
      this._msgWaiters.add(waiter);
      poll = setInterval(() => {
        if ((typeof window !== "undefined" && window.stopRequested) || !this.queueActive) return finish(0);
        const now = performance.now();
        if (t0 !== null && ms > 0 && now - t0 >= ms) return finish(0);
        // Serial tower: keep its receiver on while waiting (a stray byte no RCX answers)
        if (this.writer && !this.usbDevice && !this._firmwareBusy && now - this._lastTxAt > RCX_MSG.wakeEveryMs) {
          this._lastTxAt = now;
          this.enqueue(() => this._sendWakeByte());
        }
      }, 50);
    });
  }

  _onRxMessage(value, from) {
    const v = value & 0xFF;
    if (v === 0) return;                  // 0 = "no message" for an RCX (and a wait's timeout value)
    if (this._msgIgnore.has(v)) return;   // a "send and wait" ignores the byte it sent
    this._msgValue = v;
    this._msgNew = true;
    console.log(`[${this.devicePrefix} ${this.name || ""}] Message ${v} received (${from})`);
    for (const w of [...this._msgWaiters]) if (w(v)) break;
  }

  // Handset 0xD2 bit mask: Msg 1 / 2 / 3 also land in the message buffer (as on an RCX), once per press
  _handsetMessage(word) {
    const now = performance.now();
    const held = now - this._lastD2At < RCX_MSG.handsetRepeatMs ? this._lastD2Word : 0;
    const fresh = word & ~held;
    this._lastD2Word = word;
    this._lastD2At = now;
    if (fresh & 0x0100) this._onRxMessage(1, "handset");
    else if (fresh & 0x0200) this._onRxMessage(2, "handset");
    else if (fresh & 0x0400) this._onRxMessage(3, "handset");
  }

  _resetMessages() {
    this._msgValue = 0;
    this._msgNew = false;
    this._lastD2Word = 0;
    for (const w of [...this._msgWaiters]) w(0, true);   // a running wait returns 0
  }

  // The serial tower echoes every byte it sends: a decoded packet equal to one sent < 1.5 s ago is our own
  _isOwnEcho(packet) {
    const now = performance.now();
    this._recentTx = this._recentTx.filter((t) => now - t.at < 1500);
    const i = this._recentTx.findIndex((t) => t.bytes.length === packet.length && t.bytes.every((b, k) => b === packet[k]));
    if (i < 0) return false;
    this._recentTx.splice(i, 1);
    return true;
  }

  // Source 15 (MSG) reads the message buffer of the RCX: with several RCX in sight they would all answer
  // (colliding replies). For messages between several RCX, use the message blocks (readMessage...).
  async getval(source, arg = 0) {
    const vb = await this.rcxCmd(Uint8Array.from([0x12, source, arg]), 2);
    if (!vb) return 0;   // no reply from an optional device (otherwise rcxCmd has stopped the program)
    let v = (vb[1] << 8) + vb[0];
    if (v >= 32768) v -= 65536;
    return v;
  }

  // =========================================================================
  // RCX FIRMWARE DOWNLOAD  (Serial IR tower AND USB IR tower)
  // =========================================================================
  // The RCX loses its firmware every time the batteries are removed. The boot ROM
  // then only understands a handful of opcodes, which is enough to load a firmware:
  //
  //   0x10 alive            make sure the RCX answers (also re-syncs the toggle bit)
  //   0x65 delete firmware  key {01,03,05,07,0B}  -> back to boot ROM mode
  //   0x75 start download   entry (LE16), image checksum (LE16), 0x00  -> status 0 = ok
  //   0x45 transfer data    index (LE16), length (LE16), data..., sum8  -> status 0 = ok
  //                         blocks of <= 200 bytes, the LAST block carries index 0
  //   0xA5 unlock firmware  key {4C,45,47,4F,AE} ("LEGO" + 0xAE) -> "Just a bit off the block!"
  //
  // Reference: Kekoa Proudfoot's "RCX Internals" and his firmdl.c. It runs at 2400 baud:
  // expect about 3 minutes for firm0332.lgo. Keep the RCX 10-20 cm in front of the tower.
  //
  // Blockly usage (all asynchronous):
  //   await LegoRcx.loadFirmware(fileOrUrl)     // optional, e.g. from a button click
  //   const ok = await rcx.uploadFirmware()     // true / false, details in rcx.lastFirmwareResult
  //   rcx.getFirmwareProgress()                 // 0..100 (poll it from a Blockly loop)
  //   rcx.cancelFirmwareUpload()

  isFirmwareUploading() {
    return this._firmwareBusy;
  }

  cancelFirmwareUpload() {
    if (this._firmwareBusy) {
      this._fwCancel = true;
      this.log("Firmware upload: cancel requested.");
    }
  }

  getFirmwareProgress() {
    return this.firmwareProgress.percent;
  }

  _fwStatus(msg) {
    this.log(`Firmware: ${msg}`);
    if (typeof window !== "undefined" && typeof window.logStatus === "function") {
      window.logStatus(`${this.name || this.devicePrefix}: Firmware - ${msg}`);
    }
  }

  _setFirmwareProgress(phase, percent, message = "", extra = {}) {
    const now = Date.now();
    const p = {
      phase,
      percent: Math.max(0, Math.min(100, Math.round(percent))),
      message,
      block: 0,
      blocks: 0,
      elapsedMs: this._fwStartTime ? now - this._fwStartTime : 0,
      etaMs: null,
      ...extra,
    };
    this.firmwareProgress = p;
    const callbacks = [this.onFirmwareProgress, this._fwProgressOpts && this._fwProgressOpts.onProgress];
    for (const cb of callbacks) {
      if (typeof cb === "function") {
        try { cb({ ...p }); } catch (e) { console.error("onProgress callback error:", e); }
      }
    }
  }

  // Time (ms) needed to push a command through a 2400 baud 8O1 link (11 bits per byte)
  _irTxTimeMs(cmdLen) {
    const wireBytes = this.headerBytes.length + cmdLen * 2 + 2;
    return Math.ceil((wireBytes * 11 * 1000) / 2400);
  }

  async _fwSleep(ms) {
    const end = Date.now() + ms;
    while (Date.now() < end && !this._fwCancel) {
      await new Promise((r) => setTimeout(r, Math.max(1, Math.min(100, end - Date.now()))));
    }
  }

  // Send one firmware-download command. Returns the reply data bytes, or null.
  async _fwSend(cmd, vblen = 0, o = {}) {
    if (this._fwCancel) return null;
    const margin = o.marginMs !== undefined ? o.marginMs : this.firmwareReplyMarginMs;
    return this.rcxCmd(cmd, vblen, true, {
      firmware: true,
      timeoutMs: this._irTxTimeMs(cmd.length) + margin,
      attempts: o.attempts || 5,
      retryDelayMs: 300,
      flush: true,
      shouldAbort: () => this._fwCancel,
    });
  }

  // Reply of opcode 0x15 = 8 bytes: ROM version, then firmware version.
  // Each version is  major (16-bit)  +  minor (1 byte)  +  build (1 byte):
  //   ROM            00 03 00 01  -> 3.0.1
  //   firm0332.lgo   00 03 03 02  -> 3.3.2   (firm0309 = 3.0.9, firm0328 = 3.2.8)
  //   no firmware    00 00 00 00  -> hasFirmware = false
  // (verified on a real RCX, with and without firmware)
  _parseVersions(vb) {
    if (!vb || vb.length < 8) return null;
    const romMajor = (vb[0] << 8) | vb[1];
    const romMinor = vb[2];
    const romBuild = vb[3];
    const fwMajor = (vb[4] << 8) | vb[5];
    const fwMinor = vb[6];
    const fwBuild = vb[7];
    const hasFirmware = fwMajor !== 0 || fwMinor !== 0 || fwBuild !== 0;
    // "0332"-style code that matches the LEGO file name (firm0332.lgo), when it can be expressed that way
    const fwCode = hasFirmware && fwMinor <= 9 && fwBuild <= 9
      ? String(fwMajor * 100 + fwMinor * 10 + fwBuild).padStart(4, "0")
      : null;
    return {
      romMajor, romMinor, romBuild,
      fwMajor, fwMinor, fwBuild,
      hasFirmware,
      romVersion: `${romMajor}.${romMinor}.${romBuild}`,
      fwVersion: hasFirmware ? `${fwMajor}.${fwMinor}.${fwBuild}` : null,
      fwCode,
      raw: Array.from(vb.slice(0, 8)),
    };
  }

  // Opcode 0x15 "get versions": ROM version + firmware version (fwVersion null = no firmware loaded).
  async getVersions() {
    if (this.isCM) return null;
    const vb = await this.rcxCmd(Uint8Array.from([0x15, ...RCX_FW.KEY]), 8);
    return this._parseVersions(vb);
  }

  // true = firmware present, false = boot ROM only (needs a firmware upload), null = no answer
  async hasFirmware() {
    const v = await this.getVersions();
    return v ? v.hasFirmware : null;
  }

  async _fwGetVersions() {
    const vb = await this.rcxCmd(Uint8Array.from([0x15, ...RCX_FW.KEY]), 8, true, {
      firmware: true,
      timeoutMs: this._irTxTimeMs(6) + this.firmwareReplyMarginMs,
      attempts: 2,
      retryDelayMs: 300,
      flush: true,
      shouldAbort: () => this._fwCancel,
    });
    return this._parseVersions(vb);
  }

  /**
   * Download a firmware (.lgo / S-record) to the RCX.
   * @param {File|Blob|ArrayBuffer|Uint8Array|string|object|null} source
   *        null -> the firmware already loaded with LegoRcx.loadFirmware(), else
   *                LegoRcx.defaultFirmwareUrl, else a file picker is shown.
   * @param {object} options { onProgress(p), signal, blockSize=200, restarts=1, verify=true }
   * @returns {Promise<boolean>} true when the firmware is installed and unlocked.
   *          Details (error text, version, duration) are in this.lastFirmwareResult.
   */
  async uploadFirmware(source = null, options = {}) {
    const o = { restarts: 1, verify: true, signal: null, onProgress: null, ...options };
    o.blockSize = Math.max(16, Math.min(RCX_FW.BLOCK, Math.floor(Number(o.blockSize) || RCX_FW.BLOCK)));
    o.restarts = Math.max(0, Math.floor(Number(o.restarts) || 0));

    const t0 = Date.now();
    const result = { ok: false, error: null, cancelled: false, version: null, blocks: 0, durationMs: 0, restarts: 0 };
    this.lastFirmwareResult = result;

    const finish = (ok, error = null) => {
      result.ok = ok;
      result.error = ok ? null : error;
      result.durationMs = Date.now() - t0;
      if (ok) {
        this._setFirmwareProgress("done", 100, "Firmware installed.");
        this._fwStatus(
          `installed${result.version ? ` (version ${result.version})` : ""} in ${Math.round(result.durationMs / 1000)} s.`
        );
      } else {
        this._setFirmwareProgress("error", this.firmwareProgress.percent, error || "failed");
        this._fwStatus(`FAILED - ${error}`);
      }
      return ok;
    };

    if (this.isCM) return finish(false, "CyberMaster (radio) firmware download is not supported.");
    if (!this.writer && !this.usbDevice) return finish(false, "Not connected to an IR tower.");
    if (this._firmwareBusy) return finish(false, "A firmware upload is already running.");
    if (this.usbDevice && this._towerMode && this._towerMode !== "ir") {
      if (!(await this.setTowerMode("ir"))) return finish(false, `Could not switch the USB tower back to IR mode: ${this.lastTowerError}`);
    }

    let image;
    try {
      image = await LegoRcx.loadFirmware(source);
    } catch (e) {
      return finish(false, `Could not load the firmware file: ${e && e.message ? e.message : e}`);
    }
    result.blocks = Math.ceil(image.length / o.blockSize);

    // ---- take exclusive control of the IR link
    this._firmwareBusy = true;
    this._fwCancel = false;
    this._fwStartTime = Date.now();
    this._fwProgressOpts = o;
    const prevAutoKeepAlive = this.enableAutoKeepAlive;
    this.enableAutoKeepAlive = false;
    this.stopRemoteKeepAlive();

    let abortHandler = null;
    if (o.signal) {
      if (o.signal.aborted) this._fwCancel = true;
      else {
        abortHandler = () => { this._fwCancel = true; };
        o.signal.addEventListener("abort", abortHandler, { once: true });
      }
    }

    // keep the screen awake: the download takes minutes
    let wakeLock = null;
    try {
      if (typeof navigator !== "undefined" && navigator.wakeLock) wakeLock = await navigator.wakeLock.request("screen");
    } catch { /* optional */ }

    let ok = false;
    let error = "Unknown error.";
    try {
      this._fwStatus(
        `downloading ${image.length} bytes (${result.blocks} blocks, checksum 0x${image.checksum.toString(16).toUpperCase().padStart(4, "0")}). ` +
        `This takes about ${Math.max(1, Math.round((result.blocks * (this._irTxTimeMs(o.blockSize + 6) + 100)) / 60000))} min - keep the RCX close to the tower.`
      );
      this._setFirmwareProgress("probe", 0, "Starting...");

      for (let run = 0; run <= o.restarts; run++) {
        result.restarts = run;
        const res = await this._firmwareDownloadOnce(image, o);
        if (res.ok) {
          ok = true;
          result.version = res.version || null;
          break;
        }
        error = res.error;
        if (res.cancelled) { result.cancelled = true; break; }
        if (!res.retryable || run === o.restarts) break;
        this._fwStatus(`${res.error} Restarting the download (${run + 1}/${o.restarts})...`);
        await this._fwSleep(1500);
        if (this._fwCancel) { result.cancelled = true; error = "Firmware upload cancelled."; break; }
      }
    } catch (e) {
      error = e && e.message ? e.message : String(e);
    } finally {
      this._firmwareBusy = false;
      this.enableAutoKeepAlive = prevAutoKeepAlive;
      if (abortHandler) { try { o.signal.removeEventListener("abort", abortHandler); } catch {} }
      try { if (wakeLock) await wakeLock.release(); } catch {}
      // The RCX has rebooted: forget everything we believed about its state
      this.readBuffer = new Uint8Array(0);
      this.lastOpCode = 0;
      this.pendingReply = null;
      this.portState = {};
      for (let p = 1; p <= 3; p++) this.portState[p] = { mode: "off", power: 7 };
    }

    if (ok) {
      // The brick has rebooted with its new firmware: one quiet Alive (re-syncs the toggle bit)
      try { await this.checkBrickOnline(); } catch {}
    }
    return finish(ok, error);
  }

  // One complete download attempt. Returns { ok, error, retryable, cancelled, version }.
  async _firmwareDownloadOnce(image, o) {
    const fail = (error, retryable = true) => ({ ok: false, error, retryable });
    const cancelled = () => ({ ok: false, error: "Firmware upload cancelled.", cancelled: true, retryable: false });
    const progress = (phase, percent, message, extra) => this._setFirmwareProgress(phase, percent, message, extra);

    // 1. Is the RCX there?
    progress("probe", 1, "Looking for the RCX...");
    let r = await this._fwSend(Uint8Array.from([0x10]), 0, { attempts: 3 });
    if (this._fwCancel) return cancelled();
    if (!r) {
      return fail(
        "The RCX does not answer. Turn it on (On-Off), put it 10-20 cm in front of the IR tower, facing it, and try again.",
        false
      );
    }

    // 2. Delete firmware -> boot ROM mode (a running firmware resets itself and may not answer: not fatal)
    progress("delete", 3, "Putting the RCX in boot mode...");
    r = await this._fwSend(Uint8Array.from([0x65, ...RCX_FW.KEY]), 0, { attempts: 5 });
    if (this._fwCancel) return cancelled();

    // 3. Wait until the boot ROM answers
    progress("boot", 5, "Waiting for the RCX boot ROM...");
    await this._fwSleep(r ? 800 : 1500);
    let up = false;
    for (let i = 0; i < 6 && !up && !this._fwCancel; i++) {
      up = !!(await this._fwSend(Uint8Array.from([0x10]), 0, { attempts: 2 }));
      if (!up) await this._fwSleep(500);
    }
    if (this._fwCancel) return cancelled();
    if (!up) return fail("The RCX stopped answering after the old firmware was deleted. Press On-Off on the RCX and try again.");

    // 4. Start firmware download (entry address, image checksum)
    progress("start", 6, "Starting the download...");
    const startCmd = Uint8Array.from([
      0x75, image.entry & 0xFF, (image.entry >> 8) & 0xFF,
      image.checksum & 0xFF, (image.checksum >> 8) & 0xFF, 0x00,
    ]);
    r = await this._fwSend(startCmd, 1, { attempts: 5 });
    if (this._fwCancel) return cancelled();
    if (!r) return fail("No answer to \"start firmware download\".");
    if (r[0] !== 0) return fail(`The RCX refused to start the download (error ${r[0]}).`);

    // 5. Transfer the image in blocks; the last block carries index 0
    const data = image.data;
    const total = data.length;
    const bs = o.blockSize;
    const blocks = Math.ceil(total / bs);
    const tTransfer = Date.now();
    let offset = 0;
    let index = 1;
    let blockNo = 0;
    let lastLoggedPct = -10;

    while (offset < total) {
      if (this._fwCancel) return cancelled();
      const n = Math.min(bs, total - offset);
      const isLast = offset + n >= total;
      const idx = isLast ? 0 : index;

      const body = new Uint8Array(6 + n);
      body[0] = 0x45;
      body[1] = idx & 0xFF;
      body[2] = (idx >> 8) & 0xFF;
      body[3] = n & 0xFF;
      body[4] = (n >> 8) & 0xFF;
      let sum = 0;
      for (let i = 0; i < n; i++) {
        const b = data[offset + i];
        body[5 + i] = b;
        sum += b;
      }
      body[5 + n] = sum & 0xFF;

      r = await this._fwSend(body, 1, { attempts: 5 });
      if (this._fwCancel) return cancelled();
      if (!r) {
        return fail(`No answer from the RCX for block ${blockNo + 1}/${blocks}. Move the RCX closer to the tower and avoid bright light.`);
      }
      if (r[0] !== 0) {
        const why = r[0] === 3 ? "block checksum error (IR noise)" : r[0] === 4 ? "image checksum mismatch" : "unknown error";
        return fail(`The RCX rejected block ${blockNo + 1}/${blocks}: ${why} (code ${r[0]}).`);
      }

      offset += n;
      index++;
      blockNo++;

      const done = offset / total;
      const elapsed = Date.now() - tTransfer;
      const pct = 6 + 91 * done;
      progress("transfer", pct, `Block ${blockNo}/${blocks}`, {
        block: blockNo,
        blocks,
        etaMs: done > 0 ? Math.round((elapsed / done) * (1 - done)) : null,
      });
      if (pct - lastLoggedPct >= 10) {
        lastLoggedPct = pct;
        this.log(`Firmware: ${Math.round(pct)}% (block ${blockNo}/${blocks})`);
      }
    }

    // 6. Unlock firmware: the ROM verifies the image checksum and the unlock string, then starts it
    progress("unlock", 98, "Unlocking the firmware...");
    r = await this._fwSend(Uint8Array.from([0xA5, ...RCX_FW.UNLOCK_KEY]), 25, { attempts: 5, marginMs: 3000 });
    if (this._fwCancel) return cancelled();
    let version = null;
    if (!r) {
      // the reply may simply have been lost while the firmware already started
      await this._fwSleep(2000);
      const v = await this._fwGetVersions();
      if (!(v && v.hasFirmware)) {
        return fail("The RCX did not unlock the firmware (image checksum error?).");
      }
      version = v.fwVersion;
    }

    // 7. Optional: ask the new firmware for its version (informational only, never fatal)
    if (o.verify && !version) {
      progress("verify", 99, "Checking the new firmware...");
      await this._fwSleep(1500);
      for (let i = 0; i < 5 && !version && !this._fwCancel; i++) {
        const v = await this._fwGetVersions();
        if (v && v.hasFirmware) version = v.fwVersion;
        else await this._fwSleep(1000);
      }
    }

    return { ok: true, version };
  }

  // =========================================================================
  // LEGO USB TOWER CONTROL + VLL (Visible Light Link)          (USB tower only)
  // =========================================================================
  // Source: "LEGO USB Tower Interface Reference" (LEGO Technology Center, 1999-2000).
  // The tower is configured with USB vendor requests on endpoint 0 (control transfers):
  //   SET_PARM / GET_PARM   mode (VLL / IR / IRC), range (short / medium / long), ID-LED mode
  //   RESET, FLUSH, GET_POWER, GET_VERSION, GET_CAPS, GET_TX_STATE, SET_LED / GET_LED
  // In VLL mode the TOWER FIRMWARE plays the light pulses (the tower can only transmit VLL, never
  // receive it), but it does not build the VLL frame from a code: it plays a stream of
  // (duration, level) bytes, 25 of them per code. encodeVllPacket() builds that packet; see its
  // comment for the "byte = (ticks << 1) | level" format (reverse-engineered by hangrydave).
  // Verified on a real tower with a Code Pilot. The packet is written to the OUT endpoint like
  // IR data and no pulse timing is done in JavaScript.
  //
  // Methods return true/false (or a value / null); on failure the reason is in this.lastTowerError.
  //
  //   await rcx.setTowerMode("vll")         // or "ir" / "irc"
  //   await rcx.setTowerRange("medium")     // "short" | "medium" | "long" (long needs high power)
  //   await rcx.resetTower()                // back to the default parameters
  //   await rcx.sendVLL(4)                  // one VLL code (MicroScout: Beep 1)
  //   await rcx.sendVLLCodes("4, 5, 0x0A")  // several codes, comma separated, as ONE packet

  _towerErr(msg) {
    this.lastTowerError = msg;
    console.warn(`[${this.name || this.devicePrefix}] USB Tower: ${msg}`);
    return false;
  }

  // Resolve "vll" / "VLL" / 1 against a { name: value } table -> [name, value] or null
  _towerLookup(table, v) {
    if (typeof v === "number") {
      const name = Object.keys(table).find((k) => table[k] === v);
      return name ? [name, v] : null;
    }
    const name = String(v).trim().toLowerCase();
    return Object.prototype.hasOwnProperty.call(table, name) ? [name, table[name]] : null;
  }

  /**
   * Raw vendor request (control transfer IN). Returns
   * { ok, errCode, errName, size, value, bytes, error } - never throws.
   * All tower replies start with: wNoOfBytes (LE16), bErrCode, bValue.
   */
  async usbTowerRequest(request, value = 0, index = 0, length = 32) {
    if (!this.usbDevice) return { ok: false, error: "Not connected to a USB IR tower." };
    const hex = `0x${request.toString(16).toUpperCase()}`;
    let res;
    try {
      res = await this.usbDevice.controlTransferIn(
        { requestType: "vendor", recipient: "device", request, value, index },
        length
      );
    } catch (e) {
      return { ok: false, error: `USB tower request ${hex} failed: ${e && e.message ? e.message : e}` };
    }
    if (!res || res.status !== "ok" || !res.data) {
      return { ok: false, error: `USB tower request ${hex} returned status "${res && res.status}".` };
    }
    const bytes = new Uint8Array(res.data.buffer, res.data.byteOffset, res.data.byteLength);
    if (bytes.length < 4) return { ok: false, error: `USB tower request ${hex}: reply too short (${bytes.length} bytes).` };
    const errCode = bytes[2];
    const errName = LTW.ERR_NAMES[errCode] || `0x${errCode.toString(16)}`;
    return {
      ok: errCode === 0,
      errCode,
      errName,
      size: bytes[0] | (bytes[1] << 8),
      value: bytes[3],
      bytes,
      error: errCode === 0 ? null : `USB tower request ${hex}: ${errName}`,
    };
  }

  async _towerSetParm(parm, value) {
    return this.usbTowerRequest(LTW.REQ.SET_PARM, (parm & 0xFF) | ((value & 0xFF) << 8), 0, 8);
  }

  async _towerGetParm(parm) {
    return this.usbTowerRequest(LTW.REQ.GET_PARM, parm & 0xFF, 0, 8);
  }

  // ---------------- mode: VLL / IR / IRC ----------------

  async setTowerMode(mode) {
    this.lastTowerError = null;
    if (!this.usbDevice) return this._towerErr("Tower mode needs the LEGO USB IR Tower.");
    const m = this._towerLookup(LTW.MODE, mode);
    if (!m) return this._towerErr(`Unknown tower mode "${mode}" (use "vll", "ir" or "irc").`);
    const r = await this._towerSetParm(LTW.PARM_MODE, m[1]);
    if (!r.ok) return this._towerErr(r.error);
    if (r.value !== m[1]) return this._towerErr(`The tower did not accept ${m[0].toUpperCase()} mode.`);
    const changed = this._towerMode !== m[0];
    this._towerMode = m[0];
    if (m[0] === "ir" && changed) this.readBuffer = new Uint8Array(0); // drop anything stale
    this.log(`USB tower mode: ${m[0].toUpperCase()}`);
    return true;
  }

  async getTowerMode() {
    const r = await this._towerGetParm(LTW.PARM_MODE);
    if (!r.ok) { this._towerErr(r.error); return null; }
    const m = this._towerLookup(LTW.MODE, r.value);
    if (!m) { this._towerErr(`Unknown tower mode value ${r.value}.`); return null; }
    this._towerMode = m[0];
    return m[0];
  }

  // ---------------- range: short / medium / long ----------------

  async setTowerRange(range) {
    this.lastTowerError = null;
    if (!this.usbDevice) return this._towerErr("Tower range needs the LEGO USB IR Tower.");
    const g = this._towerLookup(LTW.RANGE, range);
    if (!g) return this._towerErr(`Unknown tower range "${range}" (use "short", "medium" or "long").`);
    const r = await this._towerSetParm(LTW.PARM_RANGE, g[1]);
    if (!r.ok) {
      if (r.errCode === 0x03) {
        return this._towerErr(
          `${g[0]} range was refused (NOPOWER): the tower is in its low-power USB configuration, ` +
          "which only allows short and medium range."
        );
      }
      return this._towerErr(r.error);
    }
    this._towerRange = g[0];
    this.log(`USB tower range: ${g[0]}`);
    return true;
  }

  async getTowerRange() {
    const r = await this._towerGetParm(LTW.PARM_RANGE);
    if (!r.ok) { this._towerErr(r.error); return null; }
    const g = this._towerLookup(LTW.RANGE, r.value);
    if (!g) { this._towerErr(`Unknown tower range value ${r.value}.`); return null; }
    this._towerRange = g[0];
    return g[0];
  }

  // ---------------- reset / flush / info ----------------

  // Back to the tower's default parameters (mode, range, speed...). Also clears its buffers.
  async resetTower() {
    this.lastTowerError = null;
    if (!this.usbDevice) return this._towerErr("Reset needs the LEGO USB IR Tower.");
    const r = await this.usbTowerRequest(LTW.REQ.RESET, 0, 0, 8);
    if (!r.ok) return this._towerErr(r.error);
    this.readBuffer = new Uint8Array(0);
    this._towerMode = null;
    this._towerRange = null;
    await this.getTowerMode();   // learn what the defaults are
    await this.getTowerRange();
    this.log(`USB tower reset (mode ${this._towerMode || "?"}, range ${this._towerRange || "?"}).`);
    return true;
  }

  async flushTower(tx = true, rx = true) {
    this.lastTowerError = null;
    if (!this.usbDevice) return this._towerErr("Flush needs the LEGO USB IR Tower.");
    const r = await this.usbTowerRequest(LTW.REQ.FLUSH, (tx ? LTW.FLUSH_TX : 0) | (rx ? LTW.FLUSH_RX : 0), 0, 8);
    if (!r.ok) return this._towerErr(r.error);
    if (rx) this.readBuffer = new Uint8Array(0);
    return true;
  }

  // "low" (100 mA) or "high" (500 mA) USB power configuration; null on error.
  // Long range only works in the high-power configuration.
  async getTowerPower() {
    const r = await this.usbTowerRequest(LTW.REQ.GET_POWER, 0, 0, 8);
    if (!r.ok || r.bytes.length < 5) { this._towerErr(r.error || "GET_POWER: reply too short"); return null; }
    return r.bytes[4] === 0x02 ? "high" : r.bytes[4] === 0x01 ? "low" : null;
  }

  // ---------------- USB configurations (power level) ----------------
  // The tower has no "set power" vendor request: the power level is the USB *configuration* it is
  // running with (low power, high power, and the same two with an 8 ms polling interval). On
  // Windows the LEGO control panel / 32-bit driver used to pick it with the standard USB
  // SET_CONFIGURATION request, which WebUSB exposes as device.selectConfiguration(n).
  // The document does not give the configuration numbers, so list them first.

  /**
   * List the USB configurations the tower offers (read from the descriptors, no request is sent).
   * Returns [{ value, name, active, interfaces, endpoints:[{number, direction, type, packetSize}] }]
   * or null when no USB tower is connected. WebUSB does not expose the MaxPower field, so which
   * configuration is "high power" has to be found with setTowerPowerConfig() + getTowerPower().
   */
  listTowerConfigurations() {
    this.lastTowerError = null;
    const dev = this.usbDevice;
    if (!dev) { this._towerErr("Configurations need the LEGO USB IR Tower."); return null; }
    const activeValue = dev.configuration ? dev.configuration.configurationValue : null;
    const list = (dev.configurations || []).map((c) => ({
      value: c.configurationValue,
      name: c.configurationName || null,
      active: c.configurationValue === activeValue,
      interfaces: c.interfaces.length,
      endpoints: c.interfaces.flatMap((i) =>
        (i.alternates[0] ? i.alternates[0].endpoints : []).map((ep) => ({
          number: ep.endpointNumber,
          direction: ep.direction,
          type: ep.type,
          packetSize: ep.packetSize,
        }))
      ),
    }));
    this.log(
      `USB tower configurations: ${list.map((c) => `#${c.value}${c.active ? "*" : ""}`).join(", ") || "none"} ` +
      `(* = active; ${activeValue === null ? "no active configuration" : "active #" + activeValue})`
    );
    return list;
  }

  // Re-read the endpoint numbers after a configuration change
  _refreshUsbEndpoints() {
    const alt = this.usbDevice && this.usbDevice.configuration
      ? this.usbDevice.configuration.interfaces[0]?.alternates[0]
      : null;
    const inEp = alt && alt.endpoints.find((ep) => ep.direction === "in");
    const outEp = alt && alt.endpoints.find((ep) => ep.direction === "out");
    this._usbInEpNum = inEp ? inEp.endpointNumber : 2;
    this._usbInEpSize = inEp ? inEp.packetSize : 64;
    this._usbOutEpNum = outEp ? outEp.endpointNumber : 1;
  }

  /**
   * Switch the tower to another USB configuration (= power level) with SET_CONFIGURATION.
   * target: a configuration number from listTowerConfigurations(), or
   *         "high" / "low": try each configuration in turn and keep the first one for which
   *         GET_POWER reports that level.
   * The mode and range revert to the tower defaults on a configuration change: the IR mode is
   * restored and the previous range is re-applied when the new power level allows it.
   * Returns true when the switch worked (for "high"/"low": when that level is now active);
   * otherwise false and this.lastTowerError says why. Check the result with getTowerPower().
   *
   * Notes: with Windows' WinUSB driver (Zadig) SET_CONFIGURATION is often refused for anything
   * but the first configuration. A high-power configuration needs a port that supplies 500 mA
   * (plug the tower straight into the PC, not into an unpowered hub).
   */
  async setTowerPowerConfig(target) {
    this.lastTowerError = null;
    const dev = this.usbDevice;
    if (!dev) return this._towerErr("Power configuration needs the LEGO USB IR Tower (WebUSB).");
    if (this._firmwareBusy) return this._towerErr("A firmware download is running.");
    if (this._vllPending > 0) return this._towerErr("A VLL send is running.");

    const wantLevel = typeof target === "string" && /^(high|low)$/i.test(target.trim()) ? target.trim().toLowerCase() : null;
    let candidates;
    if (wantLevel) {
      const current = dev.configuration ? dev.configuration.configurationValue : null;
      candidates = (dev.configurations || []).map((c) => c.configurationValue);
      // try the current one last: it is only useful if it already is the wanted level
      candidates = candidates.filter((v) => v !== current).concat(current === null ? [] : [current]);
      if (!candidates.length) return this._towerErr("The tower reports no USB configurations.");
    } else {
      const n = Number(target);
      if (!Number.isInteger(n) || n < 1) {
        return this._towerErr(`Unknown configuration "${target}" (use a number from listTowerConfigurations(), "high" or "low").`);
      }
      if (!(dev.configurations || []).some((c) => c.configurationValue === n)) {
        return this._towerErr(`The tower has no USB configuration ${n}.`);
      }
      candidates = [n];
    }

    const prevRange = this._towerRange;
    let ok = false;

    await this.enqueue(async () => {
      this.log(`USB tower: switching USB configuration (${wantLevel ? "looking for " + wantLevel + " power" : "#" + candidates[0]})...`);
      for (const value of candidates) {
        // stop the reader loop: releasing the interface aborts its pending transferIn()
        this.isReading = false;
        try { await dev.releaseInterface(0); } catch { /* may not be claimed */ }
        await new Promise((r) => setTimeout(r, 150)); // let the old reader loop exit

        let switchErr = null;
        try {
          if (!dev.configuration || dev.configuration.configurationValue !== value) {
            await dev.selectConfiguration(value);
          }
        } catch (e) {
          switchErr = e && e.message ? e.message : String(e);
        }

        // always get the tower back into a working state, whatever happened
        try {
          await dev.claimInterface(0);
          this._refreshUsbEndpoints();
          this.readBuffer = new Uint8Array(0);
          this.pendingReply = null;
          this._towerMode = null;
          this._towerRange = null;
          this._startUsbReaderLoop();
          await this._syncTowerState(); // reads the mode, forces IR
        } catch (e) {
          this._towerErr(`Could not claim the tower after the configuration change: ${e && e.message ? e.message : e}`);
          return;
        }

        if (switchErr) {
          this._towerErr(
            `Could not select USB configuration ${value}: ${switchErr}. ` +
            "With the WinUSB driver (Zadig) Windows often only allows the first configuration."
          );
          if (!wantLevel) return;
          continue; // "high"/"low": try the next one
        }

        const power = await this.getTowerPower();
        this.log(`USB tower: configuration ${value} active, power = ${power || "unknown"}.`);
        if (!wantLevel || power === wantLevel) {
          ok = true;
          this.lastTowerError = null;
          // the mode / range were reset by the tower: put the range back when allowed
          if (prevRange && prevRange !== "medium") await this.setTowerRange(prevRange);
          else await this.getTowerRange();
          return;
        }
      }
      this._towerErr(
        `No USB configuration gave ${wantLevel} power. ` +
        (this.lastTowerError ? "Last error: " + this.lastTowerError : "The tower, port or driver only offers the other level.")
      );
    });

    if (ok && this.lastTowerError && /range/i.test(this.lastTowerError)) {
      // the range could not be restored; the switch itself worked, so keep the note but report success
      console.warn(`[${this.name || this.devicePrefix}] USB Tower: ${this.lastTowerError}`);
    }
    return ok;
  }

  async getTowerVersion() {
    const r = await this.usbTowerRequest(LTW.REQ.GET_VERSION, 0, 0, 16);
    if (!r.ok || r.bytes.length < 8) { this._towerErr(r.error || "GET_VERSION: reply too short"); return null; }
    const major = r.bytes[4];
    const minor = r.bytes[5];
    const build = r.bytes[6] | (r.bytes[7] << 8);
    return { major, minor, build, text: `${major}.${minor} build ${build}` };
  }

  // Capabilities of a link type: "ir" | "vll" | "irc"
  async getTowerCaps(link = "ir") {
    const l = this._towerLookup(LTW.CAPS_LINK, link);
    if (!l) { this._towerErr(`Unknown link type "${link}".`); return null; }
    const r = await this.usbTowerRequest(LTW.REQ.GET_CAPS, l[1], 0, 32);
    if (!r.ok || r.bytes.length < 18) { this._towerErr(r.error || "GET_CAPS: reply too short"); return null; }
    const b = r.bytes;
    const rates = (mask) => Object.keys(LTW.BAUDS).filter((k) => mask & Number(k)).map((k) => LTW.BAUDS[k]);
    return {
      transmit: !!(b[4] & 0x01),
      receive: !!(b[4] & 0x02),
      ranges: { short: !!(b[5] & 0x01), medium: !!(b[5] & 0x02), long: !!(b[5] & 0x04) },
      txBauds: rates(b[6] | (b[7] << 8)),
      rxBauds: rates(b[8] | (b[9] << 8)),
      minCarrierKHz: b[10],
      maxCarrierKHz: b[11],
      txBufferSize: b[16],
      rxBufferSize: b[17],
    };
  }

  // ---------------- LEDs ----------------

  // "firmware" (default: green LED shows IR activity) or "host" (you switch the green LED)
  async setTowerLedMode(mode) {
    this.lastTowerError = null;
    if (!this.usbDevice) return this._towerErr("LED mode needs the LEGO USB IR Tower.");
    const m = this._towerLookup(LTW.LED_MODE, mode);
    if (!m) return this._towerErr(`Unknown LED mode "${mode}" (use "firmware" or "host").`);
    const r = await this._towerSetParm(LTW.PARM_ID_LED_MODE, m[1]);
    return r.ok ? true : this._towerErr(r.error);
  }

  // led: "id" (green) | "vll" (red). The green ID LED needs setTowerLedMode("host") first.
  async setTowerLed(led, on = true) {
    this.lastTowerError = null;
    if (!this.usbDevice) return this._towerErr("LEDs need the LEGO USB IR Tower.");
    const l = this._towerLookup(LTW.LED, led);
    if (!l) return this._towerErr(`Unknown LED "${led}" (use "id" or "vll").`);
    const r = await this.usbTowerRequest(LTW.REQ.SET_LED, l[1] | ((on ? LTW.LED_ON : LTW.LED_OFF) << 8), 0, 8);
    return r.ok ? true : this._towerErr(r.error);
  }

  // Read the tower's mode at connect time and force IR (a previous VLL session leaves it in VLL)
  async _syncTowerState() {
    const m = await this.getTowerMode();
    if (m && m !== "ir") {
      this.log(`USB tower was left in ${m.toUpperCase()} mode: switching to IR.`);
      await this.setTowerMode("ir");
    }
  }

  // ---------------- VLL ----------------

  /**
   * Parse VLL codes: a number, an array, or text such as "4, 5,0x0A 10" (separators: comma,
   * semicolon, space). Each code is 0-127 (decimal or 0x hex). -> { codes:[...], error:null|text }
   */
  static parseVLLCodes(input) {
    let items;
    if (Array.isArray(input)) items = input;
    else if (typeof input === "number") items = [input];
    else if (typeof input === "string") items = input.split(/[\s,;]+/).filter((t) => t.length > 0);
    else return { codes: [], error: "No VLL code given." };
    if (items.length === 0) return { codes: [], error: "No VLL code given." };

    const codes = [];
    for (const it of items) {
      let n;
      if (typeof it === "number") n = it;
      else if (/^0x[0-9a-f]+$/i.test(String(it).trim())) n = parseInt(String(it).trim(), 16);
      else if (/^\d+$/.test(String(it).trim())) n = parseInt(String(it).trim(), 10);
      else return { codes: [], error: `"${it}" is not a VLL code (use numbers 0-127, e.g. 4, 5, 0x0A).` };
      if (!Number.isInteger(n) || n < 0 || n > 127) {
        return { codes: [], error: `VLL code ${it} is out of range (0-127).` };
      }
      codes.push(n);
    }
    return { codes, error: null };
  }

  // Wait until the tower reports its transmitter READY (GET_TX_STATE).
  // minMs: never return sooner. fallbackMs: if the state cannot be read, just wait this long.
  // settleMs: pause before the first poll (the tower needs a moment to start after a write).
  // shouldAbort: optional () => boolean, polled while waiting; true ends the wait at once (returns false).
  async waitTowerTxReady({ minMs = 0, timeoutMs = 5000, pollMs = 40, fallbackMs = 0, settleMs = 60, shouldAbort = null } = {}) {
    const t0 = Date.now();
    const aborted = () => typeof shouldAbort === "function" && shouldAbort();
    const nap = async (ms) => {
      const end = Date.now() + ms;
      while (Date.now() < end && !aborted()) await new Promise((r) => setTimeout(r, Math.max(1, Math.min(25, end - Date.now()))));
    };
    if (settleMs > 0) await nap(settleMs);
    for (;;) {
      if (aborted()) return false;
      const r = await this.usbTowerRequest(LTW.REQ.GET_TX_STATE, 0, 0, 8);
      if (!r.ok || r.bytes.length < 5) {
        await nap(Math.max(0, Math.max(fallbackMs, minMs) - (Date.now() - t0)));
        return false; // state unknown: waited a fixed time instead
      }
      if (r.bytes[4] === LTW.TX_READY && Date.now() - t0 >= minMs) return true;
      if (Date.now() - t0 >= timeoutMs) return false;
      await nap(pollMs);
    }
  }

  // One VLL code (0-127).  options: see sendVLLCodes
  async sendVLL(code, options = {}) {
    return this.sendVLLCodes([code], options);
  }

  /**
   * Send one or several VLL codes through the USB tower.
   * input:   number | array | "4, 5, 0x0A"
   * options: gapMs       pause between two codes, counted from the end of the previous one (default 150)
   *          restoreMode true  -> if this call had to switch the tower to VLL, switch back afterwards (default)
   * The tower is switched to VLL mode automatically when needed (like WinVLL does).
   * Returns true when everything was sent; otherwise false and this.lastTowerError says why.
   * cancelVLL() stops it: it then returns false with lastVllCancelled === true (not an error).
   */
  async sendVLLCodes(input, options = {}) {
    const o = { gapMs: 150, restoreMode: true, ...options };
    this.lastTowerError = null;
    this.lastVllCancelled = false;
    if (!this.usbDevice) return this._towerErr("VLL needs the LEGO USB IR Tower (WebUSB).");
    if (this._firmwareBusy) return this._towerErr("A firmware download is running.");
    const parsed = LegoRcx.parseVLLCodes(input);
    if (parsed.error) return this._towerErr(parsed.error);

    // cancelVLL() bumps the epoch: a send that was started (or queued) before that is cancelled
    const epoch = this._vllEpoch;
    this._vllPending++;
    let ok = false;
    try {
      await this.enqueue(async () => {
        ok = await this._sendVLLNow(parsed.codes, o, epoch);
      });
    } finally {
      this._vllPending--;
    }
    return ok;
  }

  /**
   * Stop the VLL transmission that is running (and drop the VLL sends still waiting in the queue).
   * The tower is flushed, its VLL LED is switched off and, when sendVLLCodes() had switched the
   * tower to VLL mode, it is put back in IR mode before this returns, so RCX commands work again.
   *
   * Safe to call at ANY time - from the Stop button even when no VLL block is running, with a serial
   * tower, or with no tower at all: it then does nothing, sends nothing, never throws, and leaves
   * nothing behind that could cancel a LATER send.
   * Returns true when a VLL send was cancelled, false when there was nothing to cancel.
   * The cancelled sendVLLCodes() returns false with lastVllCancelled === true.
   */
  async cancelVLL() {
    const hadWork = this._vllPending > 0;
    this._vllEpoch++;                 // cancels what is running / queued now, never what starts later
    if (!hadWork) return false;
    try {
      if (this._vllRunning && this.usbDevice) {
        // stop the transmission right away (FLUSH tx buffer); the sending loop finishes the clean-up
        await this.usbTowerRequest(LTW.REQ.FLUSH, LTW.FLUSH_TX, 0, 8);
      }
      const t0 = Date.now();
      while (this._vllPending > 0 && Date.now() - t0 < 3000) await new Promise((r) => setTimeout(r, 20));
    } catch (e) { /* best effort: cancelling must never throw */ }
    return true;
  }

  // sleep that ends early when the VLL send of this epoch was cancelled
  async _vllSleep(ms, epoch) {
    const end = Date.now() + ms;
    while (Date.now() < end && this._vllEpoch === epoch) {
      await new Promise((r) => setTimeout(r, Math.max(1, Math.min(25, end - Date.now()))));
    }
  }

  // Stop the tower now: flush its TX buffer, then a 0x00 byte (light off, 0 ticks) so the LED is left
  // off even when the flush hit the middle of a light pulse. Best effort.
  async _vllStopTower() {
    try {
      await this.usbTowerRequest(LTW.REQ.FLUSH, LTW.FLUSH_TX, 0, 8);
      await this.usbDevice.transferOut(this._usbOutEpNum || 1, Uint8Array.of(0x00));
      await this.waitTowerTxReady({ settleMs: 0, timeoutMs: 400, fallbackMs: 60 });
    } catch (e) { /* best effort */ }
  }

  async _sendVLLNow(codes, o, epoch = this._vllEpoch) {
    const cancelled = () => this._vllEpoch !== epoch;

    // cancelled while still waiting in the queue: do not touch the tower at all
    if (cancelled()) {
      this.lastVllCancelled = true;
      this.lastTowerError = "VLL send cancelled.";
      return false;
    }

    const before = this._towerMode || "ir";
    let switched = false;
    if (before !== "vll") {
      if (!(await this.setTowerMode("vll"))) return false;
      switched = true;
    }

    let ok = false;
    let wasCancelled = false;
    this._vllRunning = true;
    try {
      for (let i = 0; i < codes.length; i++) {
        if (cancelled()) { wasCancelled = true; break; }
        const code = Number(codes[i]) & 0x7F; // 7-bit VLL code
        const packet = encodeVllPacket(code);
        if (this.onPacketLogged) {
          this.onPacketLogged("vll", packet, `VLL Code: ${code} (25-byte optical waveform)`);
        }
        // The tower plays the packet while it is being written (16-byte FIFO), so this returns
        // after about half of the code (~100 ms of ~210 ms)...
        await this.usbDevice.transferOut(this._usbOutEpNum || 1, packet);
        // ...so wait for READY: switching the tower back to IR earlier would cut the code short.
        await this.waitTowerTxReady({
          settleMs: 0, timeoutMs: this.vllCodeMs + 2000, fallbackMs: this.vllCodeMs, shouldAbort: cancelled,
        });
        if (cancelled()) { wasCancelled = true; break; }
        if (i < codes.length - 1 && o.gapMs > 0) await this._vllSleep(o.gapMs, epoch);
      }

      if (wasCancelled) {
        await this._vllStopTower();
        this.log("VLL send cancelled.");
      } else {
        await new Promise((r) => setTimeout(r, 40));
        ok = true;
        this.log(`VLL sent: ${codes.join(",")}`);
      }
    } catch (e) {
      this._towerErr(`VLL send failed: ${e && e.message ? e.message : e}`);
    } finally {
      this._vllRunning = false;
      if (switched && o.restoreMode) await this.setTowerMode(before);
    }
    if (wasCancelled) { // set after the mode restore, which clears lastTowerError
      this.lastVllCancelled = true;
      this.lastTowerError = "VLL send cancelled.";
    }
    return ok;
  }

  mot(mask) {
    return new RcxMotor(this, mask);
  }

  sensor(port) {
    return new RcxSensor(this, port);
  }
}

// ---------------------------------------------------------------------------
// Firmware image helpers (static, shared by every LegoRcx instance)
// ---------------------------------------------------------------------------
LegoRcx.firmwareImage = null;        // last firmware loaded with LegoRcx.loadFirmware()
LegoRcx.defaultFirmwareUrl = null;   // e.g. "firmware/firm0332.lgo" (set by the web app)

/**
 * Parse a firmware file (.lgo / .srec = Motorola S-records, as shipped by LEGO) into the image
 * the RCX boot ROM expects. Also accepts a raw binary image.
 * Returns { data, length, entry, checksum, checksumLength, header, format, records, blocks }.
 * The checksum covers only the first 0x4C00 bytes (what the boot ROM verifies); the whole image is sent.
 */
LegoRcx.parseFirmwareImage = function (input, options = {}) {
  let bytes;
  if (typeof input === "string") bytes = new TextEncoder().encode(input);
  else if (input instanceof ArrayBuffer) bytes = new Uint8Array(input);
  else if (ArrayBuffer.isView(input)) bytes = new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  else throw new Error("Unsupported firmware data (expected text, ArrayBuffer or Uint8Array).");

  const { START, LEN, MAX_END } = RCX_FW;
  const image = new Uint8Array(MAX_END - START);
  let length = 0;
  let entry = START;
  let header = "";
  let format = "srec";
  let records = 0;

  const text = new TextDecoder("latin1").decode(bytes);
  const first = text.replace(/^[\s\uFEFF]+/, "").charAt(0);

  if (first === "S" || first === "s") {
    // address field length in hex characters, per record type
    const alenTab = { 0: 4, 1: 4, 2: 6, 3: 8, 5: 4, 7: 8, 8: 6, 9: 4 };
    const lines = text.split(/\r\n|\n|\r/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      const where = `line ${i + 1}`;
      if (!/^[Ss][0-9][0-9A-Fa-f]{2}(?:[0-9A-Fa-f]{2})*$/.test(line)) {
        throw new Error(`Invalid S-record on ${where}.`);
      }
      const type = line.charCodeAt(1) - 48;
      const count = parseInt(line.substr(2, 2), 16);
      if (line.length !== 4 + count * 2) throw new Error(`S-record length mismatch on ${where}.`);
      const alen = alenTab[type];
      if (!alen) continue; // S4 / S6: reserved
      if (line.length < 4 + alen + 2) throw new Error(`S-record too short on ${where}.`);

      const addr = parseInt(line.substr(4, alen), 16);
      const dataHex = line.substr(4 + alen, line.length - 4 - alen - 2); // without the checksum byte
      // NOTE: the S-record checksum is deliberately NOT enforced. LEGO's own .lgo files contain
      // records with a bad checksum and Kekoa Proudfoot's reference downloader (firmdl.c) ignores
      // it too. The transfer itself is protected by the per-block and whole-image checksums.

      if (type === 0) {
        for (let k = 0; k < dataHex.length; k += 2) header += String.fromCharCode(parseInt(dataHex.substr(k, 2), 16));
      } else if (type === 1) {
        const n = dataHex.length / 2;
        // The image may be larger than the 0x4C00 bytes the ROM checksums: firm0332.lgo continues
        // up to 0xE170. Only data the ROM cannot place at all is an error.
        if (addr < START || addr + n > MAX_END) {
          throw new Error(
            `S-record data at 0x${addr.toString(16)} on ${where} is outside the RCX firmware area ` +
            `(0x${START.toString(16)}-0x${(MAX_END - 1).toString(16)}).`
          );
        }
        for (let k = 0; k < n; k++) image[addr - START + k] = parseInt(dataHex.substr(k * 2, 2), 16);
        length = Math.max(length, addr - START + n);
        records++;
      } else if (type === 9) {
        if (addr !== 0) {
          if (addr < START || addr >= MAX_END) throw new Error(`S-record start address 0x${addr.toString(16)} is outside the RCX firmware area.`);
          entry = addr;
        }
      }
    }
  } else {
    format = "binary";
    if (bytes.length > MAX_END - START) throw new Error(`Binary firmware image is larger than ${MAX_END - START} bytes.`);
    image.set(bytes);
    length = bytes.length;
  }

  // The boot ROM clears 0x8000-0xCBFF when the download starts, so trailing zeros need not be sent
  // (only when the image ends inside that cleared area; above 0xCC00 the ROM clears nothing).
  if (length <= LEN) while (length > 0 && image[length - 1] === 0) length--;
  if (length === 0) throw new Error("The firmware file contains no data.");
  if (options.entry !== undefined && options.entry !== null) entry = options.entry & 0xFFFF;

  const data = image.slice(0, length);

  // The ROM verifies a 16-bit sum of the first 0x4C00 bytes only (0x8000-0xCBFF), and looks for the
  // unlock string in that same window (firmdl3.c: cksumlen = min(len, 0xCC00 - start)).
  const ckLen = Math.min(data.length, LEN);

  // The ROM refuses to unlock an image that does not contain this string: fail early instead of
  // after minutes of transfer.
  if (!options.skipValidation) {
    const needle = Array.from(RCX_FW.UNLOCK_STRING, (c) => c.charCodeAt(0));
    let found = false;
    for (let i = 0; i + needle.length <= ckLen && !found; i++) {
      let j = 0;
      while (j < needle.length && data[i + j] === needle[j]) j++;
      found = j === needle.length;
    }
    if (!found) {
      throw new Error(`This does not look like RCX firmware (the unlock string "${RCX_FW.UNLOCK_STRING}" is missing).`);
    }
  }

  let checksum = 0;
  for (let i = 0; i < ckLen; i++) checksum = (checksum + data[i]) & 0xFFFF;

  return { data, length: data.length, entry, checksum, checksumLength: ckLen, header, format, records, blocks: Math.ceil(data.length / RCX_FW.BLOCK) };
};

/** Let the user choose a firmware file (needs a user gesture such as a button click). */
LegoRcx.pickFirmwareFile = async function () {
  if (typeof window !== "undefined" && typeof window.showOpenFilePicker === "function") {
    try {
      const [handle] = await window.showOpenFilePicker({
        multiple: false,
        types: [{ description: "RCX firmware (.lgo, .srec)", accept: { "application/octet-stream": [".lgo", ".srec", ".s19"] } }],
      });
      return await handle.getFile();
    } catch (e) {
      if (e && e.name === "AbortError") throw new Error("Firmware file selection cancelled.");
      throw e;
    }
  }
  if (typeof document === "undefined") throw new Error("No file picker available.");
  return new Promise((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".lgo,.srec,.s19";
    input.onchange = () => (input.files && input.files[0] ? resolve(input.files[0]) : reject(new Error("No firmware file selected.")));
    input.oncancel = () => reject(new Error("Firmware file selection cancelled."));
    input.click();
  });
};

/**
 * Load (and cache) a firmware image.
 * source: File/Blob | ArrayBuffer/Uint8Array | URL string | S-record text | already parsed image | null
 * null -> cached image, else LegoRcx.defaultFirmwareUrl, else a file picker.
 */
LegoRcx.loadFirmware = async function (source = null) {
  let input = source;
  if (input === null || input === undefined) {
    if (LegoRcx.firmwareImage) return LegoRcx.firmwareImage;
    input = LegoRcx.defaultFirmwareUrl ? LegoRcx.defaultFirmwareUrl : await LegoRcx.pickFirmwareFile();
  }

  let image;
  let fileName = null;
  if (input && input.data instanceof Uint8Array && typeof input.checksum === "number") {
    image = input; // already parsed
  } else if (typeof Blob !== "undefined" && input instanceof Blob) {
    image = LegoRcx.parseFirmwareImage(await input.arrayBuffer());
    fileName = input.name || null;
  } else if (typeof input === "string" && !/^\s*S[0-9]/i.test(input)) {
    const resp = await fetch(input);
    if (!resp.ok) throw new Error(`Could not download ${input} (HTTP ${resp.status}).`);
    image = LegoRcx.parseFirmwareImage(await resp.arrayBuffer());
    fileName = input.split("?")[0].split("/").pop() || null;
  } else {
    image = LegoRcx.parseFirmwareImage(input);
  }
  if (fileName && !image.fileName) image.fileName = fileName; // shown on the Blockly upload block

  LegoRcx.firmwareImage = image;
  return image;
};

class RcxMotor {
  constructor(rcx, motors) {
    this.rcx = rcx;
    this.motors = motors & 0x07; // A=1, B=2, C=4
  }

  async on() {
    if (!this.rcx.shouldSendMulti(this.motors, "on")) return;
    return this.rcx.rcxCmd(Uint8Array.from([0x21, 0x80 | this.motors]));
  }

  async off() {
    if (!this.rcx.shouldSendMulti(this.motors, "off")) return;
    return this.rcx.rcxCmd(Uint8Array.from([0x21, 0x40 | this.motors]));
  }

  async float() {
    if (!this.rcx.shouldSendMulti(this.motors, "float")) return;
    return this.rcx.rcxCmd(Uint8Array.from([0x21, 0x00 | this.motors]));
  }

  async flip() {
    return this.rcx.rcxCmd(Uint8Array.from([0xE1, 0x40 | this.motors]));
  }

  async f() {
    if (!this.rcx.shouldSendMulti(this.motors, "f")) return;
    return this.rcx.rcxCmd(Uint8Array.from([0xE1, 0x80 | this.motors]));
  }

  async r() {
    if (!this.rcx.shouldSendMulti(this.motors, "r")) return;
    return this.rcx.rcxCmd(Uint8Array.from([0xE1, 0x00 | this.motors]));
  }

  async pow(power) {
    const p = power & 0x07;
    if (!this.rcx.shouldSendMulti(this.motors, "pow", p)) return;
    return this.rcx.rcxCmd(Uint8Array.from([0x13, this.motors, 0x02, p]));
  }
}

class RcxSensor {
  constructor(rcx, input) {
    this.rcx = rcx;
    this.input = Math.max(0, Math.min(2, input));
  }

  async type(typeNo) {
    return this.rcx.rcxCmd(Uint8Array.from([0x32, this.input, typeNo & 0xFF]));
  }

  async mode(modeCode) {
    return this.rcx.rcxCmd(Uint8Array.from([0x42, this.input, modeCode & 0xFF]));
  }

  async clear() {
    return this.rcx.rcxCmd(Uint8Array.from([0xD1, this.input]));
  }
}

if (typeof window !== "undefined") {
  window.LegoRcx = LegoRcx;
  window.REMOTE_KEYS = REMOTE_KEYS;
  window.encodeVllPacket = encodeVllPacket;
}