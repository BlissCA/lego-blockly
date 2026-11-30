// device/DeviceLegoNxt.js

export class LegoNxt {
  // Devices panel reconnection (deviceManager.reconnect): the transports this driver can be found again on
  static reconnect = { serial: {}, usb: {} }   // Bluetooth SPP port or USB;

  constructor(name, manager) {
    this.name = name;
    this.manager = manager;

    this.port = null;
    this.reader = null;
    this.writer = null;

    this.status = "idle";

    this.queue = Promise.resolve();
    this._rx = new Uint8Array(0);   // Bluetooth bytes not yet used
    this.queueActive = true;

    this.isBluetooth = false;

    this.lsPortInitialized = [false, false, false, false]; // index 0 = port 1, index 1 = port 2, etc.
  }

  log(msg) {
    console.log(`[Nxt ${this.name || "?"}] ${msg}`);
  }

  enqueue(fn) {
    if (!this.queueActive) return Promise.resolve();
    this.queue = this.queue.then(fn).catch(err => console.error(err));
    return this.queue;
  }


  // opts.port / opts.usbDevice: the saved NXT when the Device Manager reconnects (no picker).
  // opts.usb: "NXT USB" in the connect list (WebUSB picker only). Otherwise the serial picker (Bluetooth SPP COM
  // port); cancelling it still opens the USB picker (Chrome may refuse that second picker after ~5 s).
  async connect(opts = {}) {
    this.log("Connecting to NXT...");
    this._isLost = false;
    this._rx = new Uint8Array(0);

    if (!opts?.usbDevice && !opts?.usb) {
      try {
        this.port = opts?.port || await navigator.serial.requestPort();
        this.isBluetooth = true;
        await this.port.open({ baudRate: 115200, dataBits: 8, stopBits: 1, parity: "none", bufferSize: 32 * 1024 });
        this.writer = this.port.writable.getWriter();
        this.reader = this.port.readable.getReader();
        // a USB-serial adapter unplugged (a Bluetooth COM port has no such event: the keep-alive probe finds it)
        this.port.addEventListener?.("disconnect", this._onSerialDisc = () => this._lost("port removed"));

        const ok = await this.keepAlive();
        if (!ok) {
          this.log("NXT did not respond to KeepAlive (BT).");
          window.logStatus("Nxt: Please power on the device and Reconnect.");
          await this.disconnect();
          return;
        }
        if (!this.name) this.name = this.manager._allocateName("Nxt");
        this.log("Connected via Bluetooth.");
        this.status = "Connected";
        this._startMonitor();
        return;
      } catch (err) {
        await this._closeTransport();
        if (opts?.port) throw err;   // reconnecting over Bluetooth: no USB picker
        this.log("Bluetooth port not chosen or failed: " + (err?.message || err));
      }
    }

    this.log("Requesting NXT USB device...");
    try {
      this.device = opts?.usbDevice || await navigator.usb.requestDevice({ filters: [{ vendorId: 0x0694 }] });
    } catch (err) {
      this.log("USB device selection: " + (err?.message || err));
      throw new Error("No NXT Bluetooth or USB device available.");
    }

    this.isWebUSB = true;
    this.isBluetooth = false;
    await this.device.open();
    await this.device.selectConfiguration(1);
    await this.device.claimInterface(0);
    this.usbOut = 1;
    this.usbIn  = 2;
    navigator.usb.addEventListener?.("disconnect", this._onUsbDisc = e => { if (e.device === this.device) this._lost("USB unplugged"); });

    this.log("Sending KeepAlive USB...");
    const ok = await this.keepAlive();
    if (!ok) {
      this.log("NXT did not respond to KeepAlive (USB).");
      window.logStatus("Nxt: Please power on the device and Reconnect.");
      await this.disconnect();
      return;
    }
    if (!this.name) this.name = this.manager._allocateName("Nxt");
    this.log("Connected via USB.");
    this.status = "Connected";
    this._startMonitor();
  }

  // ---------------- Connection loss ----------------
  // Every reply refreshes _lastReplyAt. Nothing heard for 3 s: a KeepAlive is sent (it also keeps the NXT from
  // sleeping). 2 failed probes in a row (NXT switched off, out of Bluetooth range) = device lost.
  _startMonitor() {
    this._lastReplyAt = performance.now();
    this._probeFails = 0;
    clearInterval(this._monitor);
    this._monitor = setInterval(async () => {
      if (this._probing || this._isLost || !this.name) return;
      if (performance.now() - this._lastReplyAt < 3000) return;
      this._probing = true;
      try {
        const ok = await this.keepAlive();
        if (ok) this._probeFails = 0;
        else if (++this._probeFails >= 2) this._lost("no answer to KeepAlive");
      } finally {
        this._probing = false;
      }
    }, 1000);
  }

  _lost(why) {
    if (this._isLost || !this.name) return;
    this._isLost = true;
    this.log(`Connection lost (${why}).`);
    this.manager?.handleDeviceLost?.(this);
  }

  async forceDisconnect() {
    this.queueActive = false;
    await this._closeTransport();
    this.status = "Disconnected";
  }

  async _closeTransport() {
    clearInterval(this._monitor);
    this._monitor = null;
    if (this._onUsbDisc) { navigator.usb?.removeEventListener?.("disconnect", this._onUsbDisc); this._onUsbDisc = null; }
    if (this.port && this._onSerialDisc) { this.port.removeEventListener?.("disconnect", this._onSerialDisc); this._onSerialDisc = null; }
    const settle = (p, ms = 1000) => Promise.race([Promise.resolve(p).catch(() => {}), new Promise(r => setTimeout(r, ms))]);
    if (this.reader) await settle(this.reader.cancel());   // ends a pending read
    try { this.reader?.releaseLock(); } catch {}
    try { this.writer?.releaseLock(); } catch {}
    if (this.isWebUSB && this.device) await settle(this.device.close());
    else if (this.port) await settle(this.port.close());   // a stalled Bluetooth write must not block the close
    this.reader = null;
    this.writer = null;
    this.port = null;
    this.device = null;
    this._pendingRead = null;
    this._pendingUsbIn = null;
    this._rx = new Uint8Array(0);
  }

  async disconnect() {
    this.queueActive = false;
    await this._closeTransport();
    if (this.name) {
      this.manager._removeDevice(this);
      this.name = null;
    }
    this.status = "Disconnected";
  }

  resetPortStates() {
      this.lsPortInitialized = [false, false, false, false];
  }

  // ---------------- Low-level packet I/O ----------------

  // Writes with a 2 s limit (a Bluetooth COM port to a switched-off NXT can stall); a USB / port error = lost
  async writeBytes(bytes) {
    const write = (this.isWebUSB && this.device) ? this.device.transferOut(this.usbOut, bytes)
                : this.writer ? this.writer.write(bytes) : null;
    if (!write) return false;
    let timer;
    try {
      const r = await Promise.race([write, new Promise(res => { timer = setTimeout(() => res("timeout"), 2000); })]);
      if (r === "timeout") { this.log("Write timeout."); return false; }
      return true;
    } catch (err) {
      if (err?.name === "NotFoundError" || err?.name === "NetworkError") this._lost(err.message || err.name);
      else this.log("Write error: " + (err?.message || err));
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  _buildCommand(opcode, payload = [], noReply = false) {
    const type = noReply ? 0x80 : 0x00;
    const cmd = Uint8Array.from([type, opcode, ...payload]);

    if (this.isWebUSB) {
      const usbPacket = new Uint8Array(64); // Initializes all 64 bytes to 0x00
      usbPacket.set(cmd);                   // Copies your command bytes into the front
      return usbPacket;
    }

    const len = cmd.length;
    const lsb = len & 0xFF;
    const msb = (len >> 8) & 0xFF;
    return Uint8Array.from([lsb, msb, ...cmd]);
  }

  // One read with a time limit. A read still pending at the timeout is kept for the next call (a second read()
  // would lose the chunk the first one gets). null = timeout or error.
  async _timedRead(ms) {
    const TIMEOUT = {};
    let timer;
    const timeout = new Promise(r => { timer = setTimeout(() => r(TIMEOUT), Math.max(0, ms)); });
    try {
      if (this.isWebUSB) {
        if (!this.device) return null;
        if (!this._pendingUsbIn) this._pendingUsbIn = this.device.transferIn(this.usbIn, 64);
        const r = await Promise.race([this._pendingUsbIn, timeout]);
        if (r === TIMEOUT) return null;
        this._pendingUsbIn = null;
        if (!r || r.status !== "ok" || !r.data) return null;
        return new Uint8Array(r.data.buffer, r.data.byteOffset, r.data.byteLength);
      }
      if (!this.reader) return null;
      if (!this._pendingRead) this._pendingRead = this.reader.read();
      const r = await Promise.race([this._pendingRead, timeout]);
      if (r === TIMEOUT) return null;
      this._pendingRead = null;
      if (r.done) { if (this.queueActive) this._lost("port closed"); return null; }
      return r.value || null;
    } catch (err) {
      this._pendingRead = null;
      this._pendingUsbIn = null;
      if (!this.queueActive) return null;   // closing
      if (this.isWebUSB) { if (err?.name === "NotFoundError" || err?.name === "NetworkError") this._lost(err.message || err.name); return null; }
      // serial: a fatal error leaves no readable stream; otherwise take a new reader
      try { this.reader?.releaseLock(); } catch {}
      this.reader = null;
      if (this.port?.readable) {
        try { this.reader = this.port.readable.getReader(); } catch {}
      } else {
        this._lost(err?.message || "read error");
      }
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  async _readReply(expectedOpcode) {
    const timeoutMs = 1000;
    const t0 = performance.now();
    const left = () => timeoutMs - (performance.now() - t0);

    // USB (fixed 64-byte packets)
    if (this.isWebUSB) {
      while (left() > 0) {
        const reply = await this._timedRead(left());
        if (!reply) continue;
        if (reply[0] !== 0x02 || reply[1] !== expectedOpcode) continue;   // a late reply to an earlier command
        return reply;   // 64 bytes, read at fixed offsets (trimming the trailing zeros could cut a status 0x00)
      }
      return null;
    }

    // Bluetooth: [len lsb, len msb, packet]; bytes beyond a packet are kept in _rx for the next reply
    const append = (chunk) => {
      const tmp = new Uint8Array(this._rx.length + chunk.length);
      tmp.set(this._rx);
      tmp.set(chunk, this._rx.length);
      this._rx = tmp;
    };
    while (true) {
      while (this._rx.length >= 2) {
        const len = this._rx[0] | (this._rx[1] << 8);
        if (this._rx.length < 2 + len) break;
        const pkt = this._rx.slice(2, 2 + len);
        this._rx = this._rx.slice(2 + len);
        if (pkt[0] === 0x02 && pkt[1] === expectedOpcode) return pkt;   // else: a late reply, dropped
      }
      if (left() <= 0) return null;
      const chunk = await this._timedRead(left());
      if (chunk) append(chunk);
    }
  }

  async _sendCommand(opcode, payload = [], expectReply = true) {
    return this.enqueue(async () => {
      const noReply = !expectReply;
      const buff = this._buildCommand(opcode, payload, noReply);
      const sent = await this.writeBytes(buff);

      if (!expectReply || !sent) return null;

      const reply = await this._readReply(opcode);
      if (!reply) return null;
      this._lastReplyAt = performance.now();

      const status = reply[2];
      if (status !== 0x00) {
        this.log(`NXT error for opcode 0x${opcode.toString(16)}: status 0x${status.toString(16)}`);
        return null;
      }
      return reply;
    });
  }

  _clamp(v, min, max) {
    v = Number(v);
    if (isNaN(v)) return min;
    return Math.min(max, Math.max(min, v));
	}

	_isValidNxtBtPort(port) {
		const info = port.getInfo();

		// Reject inbound ports (Windows marks them differently)
		if (info.serialNumber && info.serialNumber.includes("IN")) return false;

		// Prefer ports with names
		if (port.displayName && port.displayName.includes("NXT")) return true;
		if (port.displayName && port.displayName.includes("Mindstorms")) return true;

		// Otherwise accept outbound SPP ports (no USB IDs)
		if (!info.usbVendorId && !info.usbProductId) return true;

		return false;
	}

	async _readUsbChunk() {
		try {
			const result = await this.device.transferIn(this.usbIn, 64);
			if (!result || !result.data) return null;
			return new Uint8Array(result.data.buffer);
		} catch {
			return null;
		}
	}

  // ---------------- High-level commands ----------------

  // 0x0D KeepAlive (response required)
	async keepAlive() {
		const reply = await this._sendCommand(0x0D, [], true);
		if (!reply) return null;

		// reply[0] = 0x02 (reply telegram)
		// reply[1] = 0x0D (opcode)
		const status = reply[2];

		// Sleep timeout (ULONG, little-endian)
		const sleepTimeoutMs =
				reply[3] |
				(reply[4] << 8) |
				(reply[5] << 16) |
				(reply[6] << 24);

		return {
			ok: status === 0,
			status,
			sleepTimeoutMs,
			sleepTimeoutMinutes: sleepTimeoutMs / 60000
		};
	}

  // 0x00 StartProgram (no response)
  async startProgram(name) {
    const enc = new TextEncoder();
    const bytes = enc.encode(name);
    const buf = new Uint8Array(20);
    buf.fill(0);
    buf.set(bytes.slice(0, 19), 0);
    await this._sendCommand(0x00, Array.from(buf), false);
  }

  // 0x01 StopProgram (no response)
  async stopProgram() {
    await this._sendCommand(0x01, [], false);
  }

  // 0x02 PlaySoundFile (no response)
  async playSoundFile(name, loop = false) {
    const enc = new TextEncoder();
    const bytes = enc.encode(name);
    const buf = new Uint8Array(20);
    buf.fill(0);
    buf.set(bytes.slice(0, 19), 0);
    const payload = [loop ? 1 : 0, ...buf];
    await this._sendCommand(0x02, payload, false);
  }

  // 0x03 PlayTone (no response)
  async playTone(freqHz, durationMs) {
    const f = this._clamp(freqHz, 200, 14000);
    const d = this._clamp(durationMs, 0, 0xFFFF);
    const payload = [
      f & 0xFF,
      (f >> 8) & 0xFF,
      d & 0xFF,
      (d >> 8) & 0xFF
    ];
    await this._sendCommand(0x03, payload, false);
  }

  // 0x04 SetOutputState (no response)
  async setOutputState(port, power, mode, regulationMode, turnRatio, runState, tachoLimit = 0) {
    const p = port & 0xFF;
    const pw = this._clamp(power, -100, 100);
    const m = mode & 0xFF;
    const reg = regulationMode & 0xFF;
    const tr = this._clamp(turnRatio, -100, 100);
    const rs = runState & 0xFF;
    const tl = tachoLimit >>> 0;

    const payload = [
      p,
      pw,
      m,
      reg,
      tr,
      rs,
      tl & 0xFF,
      (tl >> 8) & 0xFF,
      (tl >> 16) & 0xFF,
      (tl >> 24) & 0xFF
    ];
    await this._sendCommand(0x04, payload, false);
  }

  // 0x05 SetInputMode (no response)
  async setInputMode(port, sensorType, sensorMode) {
    const payload = [
      port & 0xFF,
      sensorType & 0xFF,
      sensorMode & 0xFF
    ];
    await this._sendCommand(0x05, payload, false);
  }

  // 0x06 GetOutputState (response required)
  async getOutputState(port) {
    const reply = await this._sendCommand(0x06, [port & 0xFF], true);
    if (!reply) return null;

    return {
      port: reply[3],
      power: reply[4],
      mode: reply[5],
      regulationMode: reply[6],
      turnRatio: reply[7],
      runState: reply[8],
      tachoLimit:
        reply[9] |
        (reply[10] << 8) |
        (reply[11] << 16) |
        (reply[12] << 24),
      tachoCount:
        reply[13] |
        (reply[14] << 8) |
        (reply[15] << 16) |
        (reply[16] << 24),
      blockTachoCount:
        reply[17] |
        (reply[18] << 8) |
        (reply[19] << 16) |
        (reply[20] << 24),
      rotationCount:
        reply[21] |
        (reply[22] << 8) |
        (reply[23] << 16) |
        (reply[24] << 24)
    };
  }

  // 0x07 GetInputValues (response required)
  async getInputValues(port) {
    const reply = await this._sendCommand(0x07, [port & 0xFF], true);
    if (!reply) return null;

    return {
      port: reply[3],
      valid: !!reply[4],
      calibrated: !!reply[5],
      sensorType: reply[6],
      sensorMode: reply[7],
      rawValue: reply[8] | (reply[9] << 8),
      normalizedValue: reply[10] | (reply[11] << 8),
      scaledValue: (reply[12] | (reply[13] << 8)),
      calibratedValue: (reply[14] | (reply[15] << 8))
    };
  }

  // 0x08 ResetInputScaledValue (no response)
  async resetInputScaledValue(port) {
    await this._sendCommand(0x08, [port & 0xFF], false);
  }

  // 0x09 MessageWrite (no response)
  async messageWrite(inbox, value, isNumber = false) {
    let bytes;

    if (isNumber) {
      // Float32 LE + null terminator
      const buf = new ArrayBuffer(4);
      const view = new DataView(buf);
      view.setFloat32(0, value, true); // little-endian
      bytes = [...new Uint8Array(buf), 0x00];
    } else {
      // ASCII text + null terminator
      const enc = new TextEncoder();
      bytes = [...enc.encode(value), 0x00];
    }

    const size = Math.min(bytes.length, 59);

    const payload = [
      inbox & 0xFF,
      size & 0xFF,
      ...bytes.slice(0, size)
    ];

    await this._sendCommand(0x09, payload, false);
  }

  // 0x0A ResetMotorPosition (no response)
  async resetMotorPosition(port, relative = false) {
    const payload = [
      port & 0xFF,
      relative ? 1 : 0
    ];
    await this._sendCommand(0x0A, payload, false);
  }

  // 0x0B GetBatteryLevel (response required)
  async getBatteryLevel() {
    const reply = await this._sendCommand(0x0B, [], true);
    if (!reply) return null;
    const mv = reply[3] | (reply[4] << 8);
    return mv;
  }

  // 0x0C StopSoundPlayback (no response)
  async stopSoundPlayback() {
    await this._sendCommand(0x0C, [], false);
  }

  // 0x11 GetCurrentProgramName (response required)
  async getCurrentProgramName() {
    const reply = await this._sendCommand(0x11, [], true);
    if (!reply) return null;

    const nameBytes = reply.slice(3, 23);
    const dec = new TextDecoder();
    const text = dec.decode(nameBytes).replace(/\0.*$/, "");
    return text;
  }

  // 0x13 MessageRead (response required)
  async messageRead(remoteInbox, localInbox = 0, remove = true, isNumber = false) {
    const payload = [
      (remoteInbox + 10) & 0xFF,
      localInbox & 0xFF,
      remove ? 1 : 0
    ];

    const reply = await this._sendCommand(0x13, payload, true);
    if (!reply) return null;

    const size = reply[4];
    if (size === 0) return null;

    // Convert Uint8Array → normal array
    let data = Array.from(reply.slice(5, 5 + size));

    // Remove trailing null
    if (data[data.length - 1] === 0) {
      data.pop();
    }

    if (isNumber) {
      if (data.length !== 4) return null;
      const buf = new Uint8Array(data).buffer;
      const view = new DataView(buf);
      return view.getFloat32(0, true);
    }

    const dec = new TextDecoder();
    return dec.decode(new Uint8Array(data));
  }

  async lsTransaction(port, txBytes, rxLength) {
    try {
      const idx = port - 1;

      // ---------------------------------------------------------
      // 1. Initialize LS mode only once per port
      // ---------------------------------------------------------
      if (!this.lsPortInitialized[idx]) {
        await this._sendCommand(0x05, [port, 0x0B, 0x00], true);
        this.lsPortInitialized[idx] = true;
      }

      // ---------------------------------------------------------
      // 2. LSWRITE
      // ---------------------------------------------------------
      const txLen = txBytes.length;

      await this._sendCommand(0x0F, [
        port,
        txLen,
        rxLength,
        ...txBytes
      ], true);

      // ---------------------------------------------------------
      // 3. If rxLength = 0 → write-only transaction
      // ---------------------------------------------------------
      if (rxLength === 0) {
        return [];   // no data expected
      }

      // ---------------------------------------------------------
      // 4. Poll LSGETSTATUS until rxLength bytes are available
      // ---------------------------------------------------------
      let available = 0;
      let attempts = 0;

      while (available < rxLength && attempts < 20) {
        await new Promise(r => setTimeout(r, 15));

        const status = await this._sendCommand(0x0E, [port], true);
        if (!status) break;

        if (status[2] === 0x00) {
          available = status[3];
        }

        attempts++;
      }

      if (available < rxLength) {
        return null; // timeout
      }

      // ---------------------------------------------------------
      // 5. LSREAD
      // ---------------------------------------------------------
      const read = await this._sendCommand(0x10, [port], true);
      if (!read || read[2] !== 0x00) {
        return null;
      }

      const data = read.slice(4, 4 + rxLength);
      return Array.from(data);

    } catch (err) {
      console.error("LS transaction failed:", err);
      return null;
    }
  }

}

window.LegoNxt = LegoNxt;
