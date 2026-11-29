// device/DeviceLegoB.js
// ES-module version of your original LegoInterfaceB.
// Only change: exported, and `manager` is expected to provide
// updateDeviceEntry(device) and appendLog(device, message).

// Sentinel thrown inside a VLL frame when cancelVLL({ immediate: true }) interrupts it
const VLL_ABORT = Symbol("VLL_ABORT");

export class LegoInterfaceB {
  // Devices panel reconnection (deviceManager.reconnect): the transports this driver can be found again on
  static reconnect = { serial: {} };

  constructor(name, manager) {
    this.name = name;
    this.manager = manager;

    this.port = null;
    this.reader = null;
    this.writer = null;

    this.iRaw = new Array(9).fill(0);
    this.iRot = new Array(9).fill(0);
    this.firstReadDone = false;
    this.lastInputState = {};
    this.countOn = {};

    this.ix = [0, 14, 10, 6, 2, 16, 12, 8, 4];

    this.keepAliveTimer = null;
    this.readingActive = false;

    this.packetBuffer = [];
    this.packetCount = 0;

    this.handshakeActive = false;

    // Track last valid packet time + monitor
    this.lastPacketTime = 0;
    this.packetMonitor = null;

    // Cache of last output states
    // New Output Cache that work for both single and multiple commands.
    this.portState = {};
    for (let p = 1; p <= 8; p++) {
      this.portState[p] = { mode: "off", power: 7 };
    }

    this.status = "idle";
    this.statusMessage = "Idle";

    this.HANDSHAKE_SEND_1 = new Uint8Array([0x70, 0x00]); // "p\0"
    this.HANDSHAKE_SEND_2 = new TextEncoder().encode("###Do you byte, when I knock?$$$");
    this.HANDSHAKE_REPLY = "###Just a bit off the block!$$$";

    this.KEEP_ALIVE = new Uint8Array([0x02]);
    this.keepAliveMs = 1900;   // send a keep-alive only after this much write silence
    this.lastWriteTime = 0;    // performance.now() of the last write to the port
    
    this.commandQueue = Promise.resolve();
    this.queueActive = true;

    // ---------------- LEGO VLL (Visible Light Link) ----------------
    this.vllPreambleMs = 1000;
    this.vllUnitMs = 20;
    // Last stretch of every pulse that is busy-waited instead of using setTimeout.
    // Larger = more robust against timer throttling/jitter (e.g. installed app window),
    // at the cost of CPU. 25 or more spins whole 20 ms pulses; the 1000 ms preamble
    // still uses setTimeout for most of its length.
    this.vllSpinMs = 3;
    this.vllDebug = false;  // true: log per-code timing overshoot (see vllPulse)
    this._vllStats = null;
    this.vllQueue = Promise.resolve(); // serializes sendVLL calls
    this.vllCancelGen = 0;  // bumped by cancelVLL(): skips codes not yet started
    this.vllAbortGen = 0;   // bumped by cancelVLL({ immediate: true }): interrupts the frame in flight
    this._vllWake = null;   // wakes the current wait early when a cancel happens

  }

  // ---------------- Command Queueing helper ----------------
  enqueueCommand(fn) {
    if (!this.queueActive) {
      // Device is disconnecting or disconnected
      return Promise.resolve();
    }

    // Chain the command onto the queue
    this.commandQueue = this.commandQueue
      .then(() => fn())
      .catch(err => {
        this.log("Queue command error: " + err);
      });

    return this.commandQueue;
  }

  // ---------------- Status + Logging ----------------

  setStatus(status, message) {
    this.status = status;
    if (message) this.statusMessage = message;
    this.manager?.updateDeviceEntry?.(this);
  }

  log(msg) {
    console.log(`[${this.name}] ${msg}`);
    this.manager?.appendLog?.(this, msg);
  }

  // ---------------- check if device is disconnected ----------------
  ensureAlive() {
    if (!this.port || !this.readingActive) {
      throw new Error(`Device ${this.name} is disconnected`);
    }
  }

  // ---------------- Connection + Handshake ----------------

  // opts.port: the saved serial port when the Device Manager reconnects (no picker)
  async connect(opts = {}) {
    this.setStatus("connecting", "Requesting port...");
    this.log("Requesting serial port...");

    // 1. User selects a port
    try {
      this.port = opts?.port || await window.autoSelectPort();  // WAS: await navigator.serial.requestPort();
    } catch (err) {
      this.log("User cancelled port selection");
      throw err;  // bubble up to deviceManager
    }

    // 2. NOW allocate the name
    if (!this.name) {
      this.name = this.manager._allocateName("LegoB");
    }

    // 3. Open the port
    await this.port.open({
      baudRate: 9600,
      dataBits: 8,
      stopBits: 1,
      parity: "none"
    });

    this.log("Port opened.");
    this.setStatus("handshaking", "Performing handshake...");

    // 4. Handshake
    try {
      await this.sendHandshake();
    } catch (err) {
      this.log("Handshake failed, cleaning up...");
      this.setStatus("error", "Handshake failed");
      await this.forceDisconnect();   // closes port + frees name
      throw err;                      // bubble up to deviceManager
    }


    this.log("Handshake complete.");
    this.setStatus("Connected", "Connected");
    document.dispatchEvent(new Event("serial-connected"));

    // 5. Start background tasks
    this.startKeepAlive();
    this.startContinuousReader();
    this.startPacketMonitor();
  }

  async sendHandshake() {
    this.handshakeActive = true;
    this.log("Sending handshake part 1...");
    await this.writeBytes(this.HANDSHAKE_SEND_1);
    this.log("Sending handshake phrase...");
    await this.writeBytes(this.HANDSHAKE_SEND_2);

    const reply = await this.waitForHandshakeReply();
    this.log(`Received handshake reply: ${reply}`);
    this.handshakeActive = false;
    return reply;
  }

  async waitForHandshakeReply() {
    const decoder = new TextDecoder();
    let buffer = "";

    this.handshakeActive = true;

    const readLoop = async () => {
      while (this.handshakeActive && this.port?.readable) {
        this.reader = this.port.readable.getReader();
        try {
          while (this.handshakeActive) {
            const { value, done } = await this.reader.read();
            if (done || !this.handshakeActive) break;

            if (value) {
              buffer += decoder.decode(value, { stream: true });
              if (buffer.includes(this.HANDSHAKE_REPLY)) {
                return this.HANDSHAKE_REPLY;
              }
            }
          }
        } finally {
          try { this.reader.releaseLock(); } catch {}
          this.reader = null;
        }
      }
      return null;
    };

    const timeout = new Promise(resolve =>
      setTimeout(() => resolve("TIMEOUT"), 500)
    );

    const result = await Promise.race([readLoop(), timeout]);

    // Stop the read loop
    this.handshakeActive = false;

    // Cancel reader if still active
    try { await this.reader?.cancel(); } catch {}
    try { this.reader?.releaseLock(); } catch {}
    this.reader = null;

    if (result === "TIMEOUT") {
      this.log("Handshake timeout!");
      throw new Error("Handshake timeout");
    }

    return result;
  }

  // ---------------- Continuous 19-byte Reader ----------------

  async startContinuousReader() {
    this.log("Starting 19-byte reader...");
    this.readingActive = true;

    while (this.port && this.port.readable && this.readingActive) {
      this.reader = this.port.readable.getReader();

      try {
        while (this.readingActive) {
          const { value, done } = await this.reader.read();
          if (done || !this.readingActive) break;
          if (value) this.processIncomingBytes(value);
        }
      } catch (err) {
        if (this.readingActive) {
          this.log(`Read error: ${err.message || err}`);
          this.setStatus("error", "Read error");
          this.manager?.handleDeviceLost?.(this);
        }
      } finally {
        if (this.reader) {
          this.reader.releaseLock();
          this.reader = null;
        }
      }
    }

    this.log("Reader stopped.");
  }

  processIncomingBytes(bytes) {
    for (let b of bytes) {
      this.packetBuffer.push(b);

      if (this.packetBuffer.length === 19) {
        const packet = new Uint8Array(this.packetBuffer);
        this.handlePacket(packet);
        this.packetBuffer = [];
      }
    }
  }

  handlePacket(packet) {
    this.packetCount += 1;
    this.lastPacketTime = performance.now();

    this.manager?.updateDeviceEntry?.(this);
    if (window.debugLogPackets) {
      //this.log(`Packet #${this.packetCount}: [${Array.from(packet).join(", ")}]`);
      this.log(`Packet #${this.packetCount}: [${packet.toHex().match(/.{1,2}/g).join(' ')}]`);
    }
    this.lastPacket = packet;

    for (let x = 0; x < 9; x++) {
      const idx = this.ix[x];
      const hi = packet[idx];
      const lo = packet[idx + 1];
      const word = (hi << 8) | lo;
      this.iRaw[x] = word;

      const current = x > 0 ? (word & 0x0008) === 0 : (word & 0x1000) !== 0;

      if (this.lastInputState[x] === undefined) {
          this.lastInputState[x] = current;
          this.countOn[x] = 0;
      } else {
          if (!this.lastInputState[x] && current) {
              // Rising edge detected
              this.countOn[x]++;
          }
          this.lastInputState[x] = current;
      }
      
      if (x > 0) {
        let change = word & 0x0003;
        if ((word & 0x0004) === 0) change *= -1;
        this.iRot[x] += change;
      }
    }
  }

  startPacketMonitor() {
    this.lastPacketTime = performance.now();
    this.packetMonitor = setInterval(() => {
      const now = performance.now();
      // No packets for 3000 ms → consider device lost
      if (now - this.lastPacketTime > 3000) {
        this.log("Packet timeout — device likely disconnected.");
        clearInterval(this.packetMonitor);
        this.packetMonitor = null;
        this.manager?.handleDeviceLost?.(this);
      }
    }, 500);
  }

  // ---------------- Keep-Alive ----------------

  // The keep-alive byte is only sent when nothing else has been written for
  // `keepAliveMs`. Any other write (outputs, VLL pulses...) already keeps the
  // interface awake, so it just pushes the next keep-alive back.
  startKeepAlive() {
    this.log("Starting keep-alive...");
    this.stopKeepAlive(true);
    this.lastWriteTime = performance.now();

    const schedule = () => {
      if (!this.queueActive) return;
      const wait = Math.max(10, this.lastWriteTime + this.keepAliveMs - performance.now());
      this.keepAliveTimer = setTimeout(tick, wait);
    };

    const tick = async () => {
      this.keepAliveTimer = null;
      if (!this.queueActive) return;

      const idle = performance.now() - this.lastWriteTime;
      if (idle >= this.keepAliveMs - 5) {
        // Written through the queue so it can't interleave with another write.
        // lastWriteTime is refreshed by the write itself (even if it is skipped).
        await this.enqueueCommand(() => this.rawWrite(this.KEEP_ALIVE));
      }
      schedule();
    };

    schedule();
  }

  stopKeepAlive(silent = false) {
    if (this.keepAliveTimer) {
      clearTimeout(this.keepAliveTimer);
      this.keepAliveTimer = null;
      if (!silent) this.log("Keep-alive stopped.");
    }
  }

  // ---------------- Disconnect ----------------

  async disconnect() {
    this.cancelVLL(); // stop any VLL transmission in progress
    this.queueActive = false;
    this.log("Disconnecting...");
    this.setStatus("disconnected", "Disconnecting...");

    this.stopKeepAlive();
    // Wait for queue to finish
    try {
      await this.commandQueue;
    } catch {}

    this.readingActive = false;

    if (this.packetMonitor) {
      clearInterval(this.packetMonitor);
      this.packetMonitor = null;
    }

    this.portState = {};
    for (let p = 1; p <= 8; p++) {
      this.portState[p] = { mode: "off", power: 7 };
    }

    try {
      if (this.reader) {
        await this.reader.cancel();
        this.reader.releaseLock();
        this.reader = null;
        this.log("Reader stopped.");
      }
    } catch (err) {
      this.log(`Reader cancel error: ${err.message || err}`);
    }

    try {
      if (this.writer) {
        this.writer.releaseLock();
        this.writer = null;
        this.log("Writer released.");
      }
    } catch (err) {
      this.log(`Writer release error: ${err.message || err}`);
    }

    try {
      if (this.port) {
        await this.port.close();
        this.log("Port closed.");
      }
    } catch (err) {
      this.log(`Port close error: ${err.message || err}`);
    }

    // Free the name if it was allocated
    if (this.name) {
      this.manager._removeDevice(this);
      this.name = null;
    }

    this.port = null;
    this.setStatus("disconnected", "Disconnected");
    document.dispatchEvent(new Event("serial-disconnected"));
    this.log("Disconnected cleanly.");
  }

  // ---------------- force disconnect, a minimal cleanup if handshake times out ----------------
  async forceDisconnect() {
    this.cancelVLL(); // stop any VLL transmission in progress
    this.queueActive = false;
    this.commandQueue = Promise.resolve(); // Drop pending commands    
    this.stopKeepAlive();
    this.readingActive = false;

    if (this.packetMonitor) {
      clearInterval(this.packetMonitor);
      this.packetMonitor = null;
    }

    try { await this.reader?.cancel(); } catch {}
    try { this.reader?.releaseLock(); } catch {}
    this.reader = null;

    try { await this.writer?.close(); } catch {}
    try { this.writer?.releaseLock(); } catch {}
    this.writer = null;

    try { await this.port?.close(); } catch {}
    this.port = null;

    // Free the name if it was allocated
    if (this.name) {
      this.manager._removeDevice(this);
      this.name = null;
    }

    this.setStatus("disconnected", "Disconnected");
  }
  
  // ---------------- Helper Method to Update Cache for single port commands ----------------
  shouldSendSingle(port, mode, power = null) {
    const st = this.portState[port];

    if (st.mode === mode && (power === null || st.power === power)) {
      return false; // no change → skip sending
    }

    st.mode = mode;
    if (power !== null) st.power = power;

    return true;    // changed → send command
  }

  // ---------------- Helper Method to Update Cache for multiple port commands ----------------
   shouldSendMulti(mask, mode, power = null) {
    let mustSend = false;

    for (let p = 1; p <= 8; p++) {
      if (mask & (1 << (p - 1))) {
        const st = this.portState[p];

        if (st.mode !== mode || (power !== null && st.power !== power)) {
          mustSend = true;
        }
      }
    }

    // Update states
    if (mustSend) {
      for (let p = 1; p <= 8; p++) {
        if (mask & (1 << (p - 1))) {
          this.portState[p].mode = mode;
          if (power !== null) this.portState[p].power = power;
        }
      }
    }

    return mustSend;
  }

  // ---------------- Outputs Processing ----------------

  // Writes to the port. Must only run inside the command queue.
  // Records the time of the last write so the keep-alive can stay silent.
  async rawWrite(bytes) {
    try {
      if (!this.port || !this.port.writable) return;

      const writer = this.port.writable.getWriter();
      try {
        await writer.write(bytes);
      } finally {
        writer.releaseLock();
      }
    } finally {
      this.lastWriteTime = performance.now();
    }
  }

  async writeBytes(bytes) {
    return this.enqueueCommand(() => this.rawWrite(bytes));
  }

  async sendCmdByte(base, port) {
    const b = (base | (port & 0x07)) & 0xFF;
    await this.writeBytes(new Uint8Array([b]));
  }

  normPort(port) {
    return (port - 1) & 7;
  }

  async outOn(port) {
    this.ensureAlive();
    if (!this.shouldSendSingle(port, "on")) return;
    await this.sendCmdByte(0x28, this.normPort(port));
  }

  async outOnL(port) {
    if (!this.shouldSendSingle(port, "onL")) return;
    await this.sendCmdByte(0x10, this.normPort(port));
  }

  async outOnR(port) {
    if (!this.shouldSendSingle(port, "onR")) return;
    await this.sendCmdByte(0x18, this.normPort(port));
  }

  async outOff(port) {
    this.ensureAlive();
    if (!this.shouldSendSingle(port, "off")) return;
    await this.sendCmdByte(0x38, this.normPort(port));
  }

  async outOffAll() {
    if (!this.shouldSendMulti(0xFF, "off")) return;
    await this.writeBytes(new Uint8Array([0x90, 0xFF]));
  }

  async outFloat(port) {
    if (!this.shouldSendSingle(port, "float")) return;
    await this.sendCmdByte(0x30, this.normPort(port));
  }

  async outRev(port) {
    await this.sendCmdByte(0x20, this.normPort(port));
  }

  async outL(port) {
    if (!this.shouldSendSingle(port, "L")) return;
    await this.sendCmdByte(0x40, this.normPort(port));
  }

  async outR(port) {
    if (!this.shouldSendSingle(port, "R")) return;
    await this.sendCmdByte(0x48, this.normPort(port));
  }

  async outPow(port, power) {
    const p = power & 0x07;
    const key = `pow_${port}`;
    if (!this.shouldSendSingle(port, "pow", p)) return;
    const cmd = (0xB0 | p) & 0xFF;
    const mask = (1 << this.normPort(port)) & 0xFF;
    await this.writeBytes(new Uint8Array([cmd, mask]));
  }

  async outOnFor(port, ton) {
    const t = ton & 0xFF;
    const cmd = (0xC0 | this.normPort(port)) & 0xFF;
    await this.writeBytes(new Uint8Array([cmd, t]));
  }

  // ---------------- Multiple Ports Outputs Processing ----------------
  async multiOutOn(mask) {
    const cmd = new Uint8Array([0x91, mask]);
    if (!this.shouldSendMulti(mask, "on")) return;
    await this.writeBytes(cmd);
  }
  async multiOutOff(mask) {
    const cmd = new Uint8Array([0x90, mask]);
    if (!this.shouldSendMulti(mask, "off")) return;
    await this.writeBytes(cmd);
  }
  async multiOutFloat(mask) {
    const cmd = new Uint8Array([0x92, mask]);
    if (!this.shouldSendMulti(mask, "float")) return;
    await this.writeBytes(cmd);
  }
  async multiOutRev(mask) {
    const cmd = new Uint8Array([0x95, mask]);
    await this.writeBytes(cmd);
  }
  async multiOutL(mask) {
    const cmd = new Uint8Array([0x94, mask]);
    if (!this.shouldSendMulti(mask, "L")) return;
    await this.writeBytes(cmd);
  }
  async multiOutR(mask) {
    const cmd = new Uint8Array([0x93, mask]);
    if (!this.shouldSendMulti(mask, "R")) return;
    await this.writeBytes(cmd);
  }
  async multiOutPower(level, mask) {
    const cmd = new Uint8Array([0xB0 + (level & 0x07), mask]);
    if (!this.shouldSendMulti(mask, "pow", level)) return;
    await this.writeBytes(cmd);
  }


  // ---------------- LEGO VLL (Visible Light Link) ----------------

  // Wait without freezing the page (the reader and packet monitor keep running):
  // coarse setTimeout, then a short busy-wait on the last stretch for precision.
  // cancelVLL() can wake the coarse wait early, in which case we return at once.
  async vllSleepUntil(deadline) {
    const coarse = deadline - performance.now() - this.vllSpinMs;
    if (coarse > 0) {
      const interrupted = await new Promise(resolve => {
        let timer;
        const finish = (wasInterrupted) => {
          clearTimeout(timer);
          if (this._vllWake === finish) this._vllWake = null;
          resolve(wasInterrupted === true);
        };
        timer = setTimeout(finish, coarse);
        this._vllWake = finish;
      });
      if (interrupted) return;
    }
    while (performance.now() < deadline) {
      // Busy wait (a few ms at most)
    }
  }

  // Set the lamp on/off, then hold until `durationMs` has elapsed since the
  // pulse started. The serial write time counts toward the duration, so it
  // doesn't stretch the pulse.
  // `gen` is the abort generation of the frame being sent: if cancelVLL({ immediate })
  // has bumped it since, the pulse is dropped by throwing VLL_ABORT.
  async vllPulse(port, on, durationMs, gen = this.vllAbortGen) {
    if (gen !== this.vllAbortGen) throw VLL_ABORT;
    const start = performance.now();
    if (on) {
      await this.outOn(port);
    } else {
      await this.outOff(port);
    }
    await this.vllSleepUntil(start + durationMs);
    if (gen !== this.vllAbortGen) throw VLL_ABORT;

    if (this._vllStats && durationMs < 100) { // the long preamble is not timing-critical
      // How much longer than requested the pulse really was (includes the write time
      // when the write itself was slow). Anything above ~3 ms on a 20 ms unit is a risk.
      const over = performance.now() - (start + durationMs);
      const s = this._vllStats;
      s.pulses++;
      if (over > s.maxOver) s.maxOver = over;
      if (over > 3) s.late++;
    }
  }

  // Cancel VLL transmissions on this device.
  //   - Calls queued behind the current one are dropped.
  //   - Codes of the current call that have not started are dropped.
  //   - immediate = true (default): the frame being sent is interrupted at once.
  //     immediate = false: that one frame is finished first.
  // The lamp is switched off. Resolves once the VLL queue is idle again.
  cancelVLL({ immediate = true } = {}) {
    this.vllCancelGen++;
    if (immediate) {
      this.vllAbortGen++;
      if (this._vllWake) this._vllWake(true);
    }
    return this.vllQueue.then(() => {}, () => {});
  }

  // Turn the `codes` argument into a validated array of integers 0-127.
  // Accepts: a number, an array of numbers, or a comma-separated string ("1, 2, 3").
  parseVLLCodes(codes) {
    let items;
    if (typeof codes === "number") {
      items = [codes];
    } else if (typeof codes === "string") {
      items = codes.split(",").map(s => s.trim()).filter(s => s !== "");
    } else if (Array.isArray(codes)) {
      items = codes;
    } else {
      throw new TypeError("VLL codes must be a number, an array or a comma-separated string");
    }

    if (items.length === 0) {
      throw new RangeError("No VLL code provided");
    }

    return items.map(item => {
      const n = typeof item === "string" ? Number(item.trim()) : item;
      if (typeof n !== "number" || !Number.isInteger(n) || n < 0 || n > 127) {
        throw new RangeError(`VLL code must be an integer from 0 to 127, got ${JSON.stringify(item)}`);
      }
      return n;
    });
  }

  // Send one or more VLL codes through the LED connected to `port` (1 to 8).
  //   codes: a number 0-127, an array of codes, or a comma-separated string.
  // Everything is validated before anything is sent.
  sendVLL(port, codes) {
    if (!Number.isInteger(port) || port < 1 || port > 8) {
      return Promise.reject(new RangeError(`VLL port must be 1 to 8, got ${port}`));
    }

    let list;
    try {
      list = this.parseVLLCodes(codes);
    } catch (err) {
      return Promise.reject(err);
    }

    // A cancelVLL() issued after this call bumps the generation and skips this call
    const cancelGen = this.vllCancelGen;

    // Chain calls so two transmissions never overlap on the same device.
    // Resolves to { sent, total, cancelled }.
    const run = async () => {
      let sent = 0;
      for (let i = 0; i < list.length; i++) {
        if (this.vllCancelGen !== cancelGen) break;

        const completed = await this._sendVLLCode(port, list[i]);
        if (!completed) break;
        sent++;
      }
      return { sent, total: list.length, cancelled: sent < list.length };
    };
    this.vllQueue = this.vllQueue.then(run, run);
    return this.vllQueue;
  }

  // Send a single 7-bit code (frame: preamble, start, checksum, data, stop).
  // Resolves true if the whole frame was sent, false if it was interrupted by cancelVLL().
  async _sendVLLCode(port, data7) {
    const unit = this.vllUnitMs;
    const gen = this.vllAbortGen;

    const bit0 = async () => {
      await this.vllPulse(port, true, 2 * unit, gen);
      await this.vllPulse(port, false, 1 * unit, gen);
    };

    const bit1 = async () => {
      await this.vllPulse(port, true, 1 * unit, gen);
      await this.vllPulse(port, false, 2 * unit, gen);
    };

    const checksum = (n) => 7 - ((n + (n >> 2) + (n >> 4)) & 7);

    this._vllStats = this.vllDebug ? { pulses: 0, late: 0, maxOver: 0 } : null;

    try {
      // 1. Preamble
      await this.vllPulse(port, true, this.vllPreambleMs, gen);

      // 2. Start bit
      await this.vllPulse(port, false, unit, gen);

      // 3. Checksum (3 bits, MSB first)
      const c = checksum(data7);
      for (let i = 2; i >= 0; i--) {
        if ((c >> i) & 1) await bit1(); else await bit0();
      }

      // 4. Data (7 bits, MSB first)
      for (let i = 6; i >= 0; i--) {
        if ((data7 >> i) & 1) await bit1(); else await bit0();
      }

      // 5. Stop bit
      await this.vllPulse(port, true, unit, gen);
      await this.vllPulse(port, false, 3 * unit, gen);
      return true;
    } catch (err) {
      if (err === VLL_ABORT) return false; // cancelled: not an error
      throw err;
    } finally {
      // Never leave the lamp lit if the transmission is interrupted
      try { await this.outOff(port); } catch {}

      if (this._vllStats) {
        const s = this._vllStats;
        this.log(`VLL ${data7}: ${s.pulses} pulses, ${s.late} over by >3 ms, worst +${s.maxOver.toFixed(1)} ms (spin ${this.vllSpinMs} ms)`);
        this._vllStats = null;
      }
    }
  }

  // ---------------- Inputs ----------------

  inputOn(port) {
    const word = this.iRaw[port];
    if (port > 0) {
      return (word & 0x0008) === 0;
    } else {
      return (word & 0x1000) !== 0;
    }
  }

  inputVal(port) {
    const word = this.iRaw[port];
    return (word >> 6) & 0x03FF;
  }

  inputTempF(port) {
    const v = this.inputVal(port);
    return (760.0 - v) / 4.4 + 32.0;
  }

  inputTempC(port) {
    const v = this.inputVal(port);
    return ((760.0 - v) / 4.4) * 5.0 / 9.0;
  }

  getRot(port) {
    return this.iRot[port];
  }

  setRot(port, r) {
    this.iRot[port] = r;
  }

  getCountOn(port) {
      return this.countOn[port] || 0;
  }

  setCountOn(port, value = 0) {
      this.countOn[port] = value;
  }

}