// ------------------------------------------------------------
// PS5 DualSense: byte layouts only (no HID access, no DOM), so it can be tested without a gamepad.
// Used by gamepad-test.html; later by the DualSense driver (GAMEPAD_PLAN.md).
// Layouts: Linux hid-playstation.c. Trigger effects: Nielk1's TriggerEffectGenerator (MIT).
// All arrays are WITHOUT the report ID, as WebHID gives and takes them.
// ------------------------------------------------------------

export const SONY_VENDOR_ID = 0x054C;
export const DUALSENSE_PRODUCT_IDS = [0x0CE6, 0x0DF2];   // DualSense, DualSense Edge
export const TOUCHPAD_WIDTH = 1920;
export const TOUCHPAD_HEIGHT = 1080;

// Feature reports
export const FEATURE_CALIBRATION = 0x05;   // reading it switches Bluetooth from the simple to the full report
export const FEATURE_PAIRING = 0x09;       // Bluetooth address
export const FEATURE_FIRMWARE = 0x20;

// ---------------- CRC32 (Bluetooth only) ----------------
const CRC_TABLE = new Uint32Array(256).map((_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? (n >>> 1) ^ 0xEDB88320 : n >>> 1;
  return n >>> 0;
});

/** CRC32 of seed byte + report ID + bytes. Seeds: 0xA1 input, 0xA2 output. */
export function reportCrc(seed, reportId, bytes) {
  let c = 0xFFFFFFFF;
  const add = b => { c = CRC_TABLE[(c ^ b) & 0xFF] ^ (c >>> 8); };
  add(seed); add(reportId);
  for (const b of bytes) add(b);
  return ~c >>> 0;
}

// ---------------- Input ----------------
const HAT = [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]];   // x right, y up

function decodeButtons(b0, b1, b2) {
  const [hx, hy] = HAT[b0 & 0x0F] || [0, 0];
  return {
    up: hy > 0, down: hy < 0, left: hx < 0, right: hx > 0,
    square: !!(b0 & 0x10), cross: !!(b0 & 0x20), circle: !!(b0 & 0x40), triangle: !!(b0 & 0x80),
    l1: !!(b1 & 0x01), r1: !!(b1 & 0x02), l2: !!(b1 & 0x04), r2: !!(b1 & 0x08),
    create: !!(b1 & 0x10), options: !!(b1 & 0x20), l3: !!(b1 & 0x40), r3: !!(b1 & 0x80),
    ps: !!(b2 & 0x01), touchpad: !!(b2 & 0x02), mute: !!(b2 & 0x04),
  };
}

function touchPoint(d, o) {
  return {
    active: !(d[o] & 0x80),
    id: d[o] & 0x7F,
    x: d[o + 1] | ((d[o + 2] & 0x0F) << 8),
    y: (d[o + 2] >> 4) | (d[o + 3] << 4),
  };
}

const s16 = (d, o) => ((d[o] | (d[o + 1] << 8)) << 16) >> 16;

/**
 * Decodes one input report. Returns null (unknown report), { crcError: true }, or
 * { full, sticks (raw 0...255, y down), l2, r2 (0...255), buttons, and in full mode gyro / accel (raw), time, touch, battery }.
 */
export function decodeInput(reportId, data, isBluetooth) {
  if (isBluetooth && reportId === 0x01) {   // simple Bluetooth report: what the pad sends before full mode
    if (data.length < 9) return null;
    const buttons = decodeButtons(data[4], data[5], data[6]);
    buttons.mute = false;                   // not in this report (a counter starts at bit 2)
    return { full: false, sticks: { lx: data[0], ly: data[1], rx: data[2], ry: data[3] }, l2: data[7], r2: data[8], buttons };
  }
  let d;
  if (isBluetooth && reportId === 0x31) {
    if (data.length < 77) return null;
    const crc = (data[73] | (data[74] << 8) | (data[75] << 16) | (data[76] << 24)) >>> 0;
    if (crc !== reportCrc(0xA1, 0x31, data.subarray(0, 73))) return { crcError: true };
    d = data.subarray(1);
  } else if (!isBluetooth && reportId === 0x01) {
    if (data.length < 63) return null;
    d = data;
  } else return null;

  const state = d[52] >> 4;
  return {
    full: true,
    sticks: { lx: d[0], ly: d[1], rx: d[2], ry: d[3] },
    l2: d[4], r2: d[5],
    buttons: decodeButtons(d[7], d[8], d[9]),
    gyro: [s16(d, 15), s16(d, 17), s16(d, 19)],     // pitch, yaw, roll
    accel: [s16(d, 21), s16(d, 23), s16(d, 25)],    // x, y, z
    time: (d[27] | (d[28] << 8) | (d[29] << 16) | (d[30] << 24)) >>> 0,   // the pad's clock, 3 counts per microsecond
    touch: [touchPoint(d, 32), touchPoint(d, 36)],
    battery: {
      percent: state === 2 ? 100 : Math.min(100, (d[52] & 0x0F) * 10 + 5),
      state: state === 0 ? "discharging" : state === 1 ? "charging" : state === 2 ? "full" : `code ${state}`,
    },
  };
}

// ---------------- Feature reports ----------------
/** Chrome puts the report ID in front of a feature report: returns the bytes after it. */
export function featureBytes(reportId, view) {
  const b = new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
  return b[0] === reportId ? b.subarray(1) : b;
}

/** Factory calibration -> { gyro(raw) in degrees / s, accel(raw) in g }. A missing calibration uses nominal scales. */
export function parseCalibration(bytes) {
  const v = i => (bytes && bytes.length >= (i + 1) * 2 ? s16(bytes, i * 2) : 0);
  const speed2x = v(9) + v(10);
  const gyroScale = [0, 1, 2].map(a => {
    const bias = v(a), plus = v(3 + a * 2), minus = v(4 + a * 2);
    const span = Math.abs(plus - bias) + Math.abs(minus - bias);
    return span && speed2x ? speed2x / span : 2048 / 32767;
  });
  const acc = [0, 1, 2].map(a => {
    const plus = v(11 + a * 2), minus = v(12 + a * 2), range = plus - minus;
    return range ? { bias: plus - range / 2, scale: 2 / range } : { bias: 0, scale: 4 / 32767 };
  });
  return {
    gyro: raw => raw.map((r, a) => r * gyroScale[a]),
    accel: raw => raw.map((r, a) => (r - acc[a].bias) * acc[a].scale),
  };
}

/** Bluetooth address "AA:BB:..." from the pairing report. */
export function parseAddress(bytes) {
  return [...bytes.subarray(0, 6)].reverse().map(b => b.toString(16).padStart(2, "0").toUpperCase()).join(":");
}

/** Firmware feature version (0x0215 = 2.21: from there on the pad has the newer rumble mode). */
export function parseUpdateVersion(bytes) {
  return bytes.length >= 45 ? bytes[43] | (bytes[44] << 8) : 0;
}

// ---------------- Output ----------------
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(Number(v) || 0)));

/** 11 bytes of one adaptive trigger. Positions 0...9 along the travel, strengths 0...8 (0 = off), frequency in Hz. */
export function triggerEffect(kind, { start = 0, end = 9, strength = 8, frequency = 20 } = {}) {
  const out = new Uint8Array(11);
  out[0] = 0x05;   // off
  const s = clamp(strength, 0, 8);
  if (!s) return out;
  if (kind === "resistance" || kind === "vibration") {
    const hz = clamp(frequency, 0, 255);
    if (kind === "vibration" && !hz) return out;
    let zones = 0, force = 0;
    for (let i = clamp(start, 0, 9); i < 10; i++) { zones |= 1 << i; force |= (s - 1) << (3 * i); }
    out.set([kind === "resistance" ? 0x21 : 0x26, zones & 0xFF, zones >> 8,
             force & 0xFF, (force >> 8) & 0xFF, (force >> 16) & 0xFF, (force >>> 24) & 0xFF]);
    if (kind === "vibration") out[9] = hz;
  } else if (kind === "weapon") {
    const a = clamp(start, 2, 7), b = clamp(end, a + 1, 8);
    const zones = (1 << a) | (1 << b);
    out.set([0x25, zones & 0xFF, zones >> 8, s - 1]);
  }
  return out;
}

export const PLAYER_LEDS = [0, 0b00100, 0b01010, 0b10101, 0b11011, 0b11111];   // index = number of LEDs

/**
 * The 47 common bytes; only the parts present in `o` are changed on the pad, the rest keeps its state.
 * o: { rumble: { strong, weak } 0...255, rumbleV2, l2, r2 (triggerEffect bytes), lightbar: [r, g, b],
 *      playerLeds (bit mask), muteLed: 0 off / 1 on / 2 blink, takeLeds (once, before the first colour) }
 */
export function buildOutput(o) {
  const c = new Uint8Array(47);
  if (o.rumble) {
    c[0] |= 0x02;
    if (o.rumbleV2) c[38] |= 0x04; else c[0] |= 0x01;
    c[2] = clamp(o.rumble.weak, 0, 255);      // right motor
    c[3] = clamp(o.rumble.strong, 0, 255);    // left motor
  }
  if (o.r2) { c[0] |= 0x04; c.set(o.r2, 10); }
  if (o.l2) { c[0] |= 0x08; c.set(o.l2, 21); }
  if (o.muteLed != null) { c[1] |= 0x01; c[8] = o.muteLed; }
  if (o.lightbar) { c[1] |= 0x04; c.set(o.lightbar.map(v => clamp(v, 0, 255)), 44); }
  if (o.playerLeds != null) { c[1] |= 0x10; c[43] = o.playerLeds; }
  if (o.takeLeds) { c[38] |= 0x02; c[41] = 0x02; }   // stops the pad's own Bluetooth light animation
  return c;
}

/** Wraps the common bytes for sendReport(). seq: 0...15, one more for each Bluetooth report. */
export function wrapOutput(common, isBluetooth, seq = 0) {
  if (!isBluetooth) {
    const data = new Uint8Array(62);
    data.set(common);
    return { reportId: 0x02, data };
  }
  const data = new Uint8Array(77);
  data[0] = (seq & 0x0F) << 4;
  data[1] = 0x10;
  data.set(common, 2);
  new DataView(data.buffer).setUint32(73, reportCrc(0xA2, 0x31, data.subarray(0, 73)), true);
  return { reportId: 0x31, data };
}
