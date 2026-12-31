// device/gatewayProtocol.js
// Frames of the Interface A/B gateways (GATEWAY_PLAN.md, section 3): no serial, no BLE, no DOM.
// Frame: type, node, sequence (16 bits, low byte first), data length, data.
// Used by gateway-test.html (phase 0); later by the V3 drivers.

export const HEADER_LEN = 5;

export function makeFrame(type, node, seq, data = []) {
  const f = new Uint8Array(HEADER_LEN + data.length);
  f[0] = type;
  f[1] = node;
  f[2] = seq & 0xFF;
  f[3] = (seq >> 8) & 0xFF;
  f[4] = data.length;
  f.set(data, HEADER_LEN);
  return f;
}

export function parseFrame(f) {
  return { type: f[0], node: f[1], seq: f[2] | (f[3] << 8), data: f.subarray(HEADER_LEN) };
}

export function crc16(bytes) {   // CRC-16/CCITT-FALSE
  let c = 0xFFFF;
  for (const b of bytes) {
    c ^= b << 8;
    for (let i = 0; i < 8; i++) c = (c & 0x8000) ? ((c << 1) ^ 0x1021) & 0xFFFF : (c << 1) & 0xFFFF;
  }
  return c;
}

// USB: COBS(frame + CRC-16) + 0x00
export function usbEncode(frame) {
  const c = crc16(frame);
  const src = [...frame, c & 0xFF, c >> 8];
  const out = [0];
  let codeAt = 0, code = 1;
  for (const b of src) {
    if (b) { out.push(b); code++; }
    if (!b || code === 0xFF) { out[codeAt] = code; codeAt = out.length; out.push(0); code = 1; }
  }
  out[codeAt] = code;
  out.push(0);
  return new Uint8Array(out);
}

// The bytes between two 0x00 -> frame, or null (boot text of the ESP32, transmission error)
export function usbDecode(bytes) {
  const out = [];
  let i = 0;
  while (i < bytes.length) {
    const code = bytes[i];
    if (!code || i + code > bytes.length) return null;
    for (let k = 1; k < code; k++) out.push(bytes[i + k]);
    i += code;
    if (code !== 0xFF && i < bytes.length) out.push(0);
  }
  if (out.length < HEADER_LEN + 2) return null;
  const crc = out.pop() << 8 | out.pop();
  const frame = new Uint8Array(out);
  return (frame.length === HEADER_LEN + frame[4] && crc16(frame) === crc) ? frame : null;
}

// Collects serial bytes and calls onFrame for each valid frame
export class UsbReader {
  constructor(onFrame) { this.onFrame = onFrame; this.buf = []; this.bad = 0; }
  push(bytes) {
    for (const b of bytes) {
      if (b) { if (this.buf.length < 600) this.buf.push(b); continue; }
      if (!this.buf.length) continue;
      const f = usbDecode(this.buf);
      this.buf = [];
      if (f) this.onFrame(f); else this.bad++;
    }
  }
}

// BLE: frames one after the other
export function splitFrames(bytes) {
  const list = [];
  for (let i = 0; i + HEADER_LEN <= bytes.length;) {
    const end = i + HEADER_LEN + bytes[i + 4];
    if (end > bytes.length) break;
    list.push(bytes.slice(i, end));
    i = end;
  }
  return list;
}
