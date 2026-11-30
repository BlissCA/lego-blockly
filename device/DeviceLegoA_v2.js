// device/DeviceLegoA_v2.js
// ES-module Lego Interface A v2 driver for the Arduino adapter.

export class LegoInterfaceA_v2 {
  // Devices panel reconnection (deviceManager.reconnect): the transports this driver can be found again on
  static reconnect = { serial: {} };

  constructor(name, manager) {
    this.name = name;
    this.manager = manager;

    this.port = null;
    this.reader = null;
    this.writer = null;
    this.boardId = null;   // "ID=XXXXXX;" sent by the gateway sketch before its handshake reply (null: older sketch)

    // Inputs 6,7: state + rotation counters
    this.inputState = { 6: false, 7: false };
    this.rot = { 6: 0, 7: 0 };
		this.lastOutPwm = [0,0,0,0,0,0];   // from packet bytes 2–7
    this.lastInputState = {};
    this.countOn = {};

    // Output cache: PWM per port 0–5
    this.portPwm = {};
    for (let p = 0; p <= 5; p++) {
      this.portPwm[p] = 0;
    }

    this.status = "idle";
    this.statusMessage = "Idle";

    this.readingActive = false;
    this.keepAliveTimer = null;

    this.packetBuffer = [];
    this.packetCount = 0;
    this.lastPacketTime = 0;
    this.packetMonitor = null;

    this.HANDSHAKE_SEND = new TextEncoder().encode(
      "###Do you byte, when I knock?$$$"
    );
    this.HANDSHAKE_REPLY = "###Just a bit off the block!$$$";

    this.KEEP_ALIVE = new Uint8Array([0x02]);
    this.FORCE_DISCONNECT_CMD = new Uint8Array([0x70]);

    this.HEADER0 = 0xA1;
    this.HEADER1 = 0xAF;
    this.PACKET_LEN = 11;

    // Command queue
    this.commandQueue = Promise.resolve();
    this.queueActive = true;
  }

  // ---------------- Status + Logging ----------------

  setStatus(status, message) {
    this.status = status;
    if (message) this.statusMessage = message;
    this.manager?.updateDeviceEntry?.(this);
  }

  log(msg) {
    console.log(`[${this.name || "LegoA"}] ${msg}`);
    this.manager?.appendLog?.(this, msg);
  }

  ensureAlive() {
    if (!this.port || !this.readingActive) {
      throw new Error(`Device ${this.name || "LegoA"} is disconnected`);
    }
  }

  // ---------------- Command Queueing ----------------

  enqueueCommand(fn) {
    if (!this.queueActive) {
      return Promise.resolve();
    }

    this.commandQueue = this.commandQueue
      .then(() => fn())
      .catch(err => {
        this.log("Queue command error: " + err);
      });

    return this.commandQueue;
  }

  async writeBytes(bytes) {
    return this.enqueueCommand(async () => {
      if (!this.port || !this.port.writable) return;
      const writer = this.port.writable.getWriter();
      try {
        await writer.write(bytes);
      } finally {
        writer.releaseLock();
      }
    });
  }

  // ---------------- Connection + Handshake ----------------

  // opts.port: the saved serial port when the Device Manager reconnects (no picker).
  // opts.ports + opts.boardId: identical ports (same USB chip, or Bluetooth COM ports): each one is tried until the
  // gateway with that board ID answers. opts.port + opts.boardId: the port must hold that board.
  async connect(opts = {}) {
    this.setStatus("connecting", "Requesting port...");
    const wantId = opts?.boardId || null;
    const ports = opts?.ports?.length ? opts.ports : null;

    if (!ports) {
      this.log("Requesting serial port...");
      let port;
      try {
        port = opts?.port || await window.autoSelectPort();
      } catch (err) {
        this.log("User cancelled port selection");
        throw err;
      }
      try {
        await this._openAndHandshake(port);
      } catch (err) {
        await this.forceDisconnect();
        throw err;
      }
      if (wantId && this.boardId !== wantId) {
        const found = this.boardId;
        await this._closePort();
        await this.forceDisconnect();
        throw new Error(`another board on this port (ID ${found || "none"}, not ${wantId}): click Connect to choose`);
      }
      return this._connected();
    }

    let tried = 0;
    for (const port of ports) {
      tried++;
      try {
        await this._openAndHandshake(port);
      } catch (err) {
        this.log(`Port ${tried}/${ports.length}: ${err?.message || err}`);
        continue;
      }
      if (this.boardId === wantId) return this._connected();
      this.log(`Port ${tried}/${ports.length}: board ${this.boardId || "without ID"}, looking for ${wantId}`);
      await this._closePort();
    }
    this.setStatus("error", "Board not found");
    await this.forceDisconnect();
    throw new Error(`board ${wantId} not found on the ${ports.length} ports: click Connect to choose`);
  }

  /** Opens the port, waits for READY, does the handshake (reads the board ID). Closes the port on failure. */
  async _openAndHandshake(port) {
    this.port = port;
    this.boardId = null;
    await this.port.open({
      baudRate: 115200,
      dataBits: 8,
      stopBits: 1,
      parity: "none"
    });

    this.log("Port opened.");
		this.setStatus("waiting", "Waiting for READY...");

    // wait for Arduino reboot to finish
    
		try {
			await this.waitForLine("READY", 3000);
			this.log("Arduino READY detected.");
		} catch (err) {
			this.log("READY not received — continuing anyway.");
		}

    this.setStatus("handshaking", "Performing handshake...");

    // Discard all unread data in the system buffer
    if (this.port.readable) {
      await this.port.readable.cancel();
    }


    try {
      await this.sendHandshake();
    } catch (err) {
      this.log("Handshake failed, cleaning up...");
      this.setStatus("error", "Handshake failed");
      await this._closePort();
      throw err;
    }
    if (this.boardId) this.log(`Board ID ${this.boardId}`);
  }

  /** Closes the port of a failed / wrong-board attempt, keeps the name (no device-list change). */
  async _closePort() {
    try { await this.reader?.cancel(); } catch {}
    try { this.reader?.releaseLock(); } catch {}
    this.reader = null;
    if (this.port?.writable) {
      try { const w = this.port.writable.getWriter(); await w.write(this.FORCE_DISCONNECT_CMD); w.releaseLock(); } catch {}
    }
    try { await this.port?.close(); } catch {}
    this.port = null;
  }

  _connected() {
    // DeviceManager allocates the name AFTER successful connection
    if (!this.name) {
      this.name = this.manager._allocateName("LegoA");
    }

    this.log("Handshake complete.");
    this.setStatus("connected", "Connected");
    document.dispatchEvent(new Event("serial-connected"));

    this.startKeepAlive();
    this.startContinuousReader();
    this.startPacketMonitor();
  }

  async sendHandshake() {
    this.log("Sending handshake phrase...");
    await this.writeBytes(this.HANDSHAKE_SEND);
    const reply = await this.waitForHandshakeReply();
    this.log(`Received handshake reply: ${reply}`);
    return reply;
  }

	async waitForHandshakeReply(timeoutMs = 1000) {
		const decoder = new TextDecoder();
		let buffer = "";
		let timedOut = false;

		// Timeout promise
		const timeout = new Promise(resolve => {
			setTimeout(() => {
				timedOut = true;
				resolve("TIMEOUT");
			}, timeoutMs);
		});

		// Reader promise
		const readerPromise = (async () => {
			while (!timedOut && this.port?.readable) {
				this.reader = this.port.readable.getReader();
				try {
					while (!timedOut) {
						const { value, done } = await this.reader.read();
						if (done || timedOut) break;

						if (value) {
							buffer += decoder.decode(value, { stream: true });
							if (buffer.includes(this.HANDSHAKE_REPLY)) {
								const m = /ID=([0-9A-Fa-f]{4,16});/.exec(buffer);
								this.boardId = m ? m[1].toUpperCase() : null;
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
		})();

		// Race timeout vs reader
		const result = await Promise.race([readerPromise, timeout]);

		// Cleanup: cancel reader if still active
		try { await this.reader?.cancel(); } catch {}
		try { this.reader?.releaseLock(); } catch {}
		this.reader = null;

		if (result === "TIMEOUT") {
			throw new Error("Handshake timeout");
		}

		return result;
	}

  // ---------------- Continuous Reader + Packet Parsing ----------------

  async startContinuousReader() {
    this.log("Starting status packet reader...");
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
    // "READY" in the packet stream: the gateway restarted (reset button, power): it is back in legacy mode and
    // has forgotten the handshake, so the connection is over (it used to take the 5 s packet timeout)
    for (const b of bytes) {
      this._textTail = ((this._textTail || "") + String.fromCharCode(b)).slice(-5);
      if (this._textTail === "READY" && this.readingActive && this.packetCount > 0) {   // a late first READY is not a restart
        this._textTail = "";
        this.log("Gateway restarted (READY received).");
        this.manager?.handleDeviceLost?.(this);
        return;
      }
    }
    for (let b of bytes) {
      this.packetBuffer.push(b);

      // Try to extract packets while we have enough data
      while (this.packetBuffer.length >= this.PACKET_LEN) {
        // Find header
        let idx = this.packetBuffer.findIndex(
          (v, i, arr) =>
            v === this.HEADER0 &&
            i + 1 < arr.length &&
            arr[i + 1] === this.HEADER1
        );

        if (idx < 0) {
          // No header found, drop everything except last byte
          this.packetBuffer = this.packetBuffer.slice(-1);
          break;
        }

        // If not enough bytes after header, wait for more
        if (this.packetBuffer.length - idx < this.PACKET_LEN) {
          // Keep bytes from header onward
          this.packetBuffer = this.packetBuffer.slice(idx);
          break;
        }

        // Extract one packet
        const raw = this.packetBuffer.slice(idx, idx + this.PACKET_LEN);
        this.packetBuffer = this.packetBuffer.slice(idx + this.PACKET_LEN);

        const packet = new Uint8Array(raw);
        if (this.verifyChecksum(packet)) {
          this.handlePacket(packet);
        } else {
          this.log("Checksum error, dropping packet");
        }
      }
    }
  }

  verifyChecksum(packet) {
    if (packet.length !== this.PACKET_LEN) return false;
    let sum = 0;
    for (let i = 0; i < this.PACKET_LEN - 1; i++) {
      sum = (sum + packet[i]) & 0xFF;
    }
    return sum === packet[this.PACKET_LEN - 1];
  }

  handlePacket(packet) {
    this.packetCount += 1;
    this.lastPacketTime = performance.now();
    this.manager?.updateDeviceEntry?.(this);

    // Bit 7 of byte 8: the gateway got no keep-alive for 3 s (the link stalled) and switched its outputs off.
    // Send the outputs the program had set again (this also ends the standby); retried every second.
    const standby = (packet[8] & 0x80) !== 0;
    if (standby) {
      const now = performance.now();
      if (!this._standby) this.log("Gateway stopped its outputs (no keep-alive for 3 s: link stalled?). Restoring them.");
      if (!this._standby || now - (this._standbyRetry || 0) > 1000) {
        this._standbyRetry = now;
        this._restoreOutputs();
      }
    } else if (this._standby) {
      this.log("Gateway running again.");
    }
    this._standby = standby;

    if (window.debugLogPackets) {
      this.log(
        `Packet #${this.packetCount}: [${Array.from(packet)
          .map(b => b.toString(16).padStart(2, "0"))
          .join(" ")}]`
      );
    }

		// Bytes 2–7: outputs 0–5 PWM
		for (let p = 0; p < 6; p++) {
			this.lastOutPwm[p] = packet[2 + p];
		}

    for (let i = 0; i < 2; i++) {
      const port = 6 + i;
      const b = packet[8 + i];
      const state = (b & 0x01) !== 0;
      const rate = (b >> 1) & 0x03;

      this.inputState[port] = state;

      if (this.lastInputState[port] === undefined) {
          this.lastInputState[port] = state;
          this.countOn[port] = 0;
      } else {
          if (!this.lastInputState[port] && state) {
              // Rising edge detected
              this.countOn[port]++;
          }
          this.lastInputState[port] = state;
      }

      // Interface A: one direction only → just accumulate positive counts
      this.rot[port] += rate;
			//if (rate > 1) this.log(`Port ${port} Rate : ${rate}`);
    }
  }

  _restoreOutputs() {
    const bytes = [...this.KEEP_ALIVE];
    for (let p = 0; p <= 5; p++) if (this.portPwm[p]) bytes.push(0x90 | p, this.portPwm[p] & 0xFF);
    this.writeBytes(new Uint8Array(bytes));
  }

  startPacketMonitor() {
    this.lastPacketTime = performance.now();
    this.packetMonitor = setInterval(() => {
      const now = performance.now();
      if (now - this.lastPacketTime > 5000) {
        this.log("Packet timeout (5 s) — device likely disconnected.");
        clearInterval(this.packetMonitor);
        this.packetMonitor = null;
        this.manager?.handleDeviceLost?.(this);
      }
    }, 500);
  }

  // ---------------- Keep-Alive ----------------

  startKeepAlive() {
    this.log("Starting keep-alive...");
    this.keepAliveTimer = setInterval(() => {
      this.enqueueCommand(async () => {
        if (!this.port || !this.port.writable) return;
        const w = this.port.writable.getWriter();
        try {
          await w.write(this.KEEP_ALIVE);
        } finally {
          w.releaseLock();
        }
      });
    }, 1900);
  }

  stopKeepAlive() {
    if (this.keepAliveTimer) {
      clearInterval(this.keepAliveTimer);
      this.keepAliveTimer = null;
      this.log("Keep-alive stopped.");
    }
  }

  // ---------------- Public API: Inputs ----------------

  inputOn(port) {
    if (port !== 6 && port !== 7) return false;
    return !!this.inputState[port];
  }

  getRot(port) {
    if (port !== 6 && port !== 7) return 0;
    return this.rot[port] | 0;
  }

  setRot(port, r = 0) {
    if (port !== 6 && port !== 7) return;
    this.rot[port] = r | 0;
  }

	getOutPwm(port) {
		if (port < 0 || port > 5) return 0;
		return this.lastOutPwm[port] | 0;
	}

  getCountOn(port) {
      return this.countOn[port] || 0;
  }

  setCountOn(port, value = 0) {
      this.countOn[port] = value;
  }

  // ---------------- Public API: Outputs ----------------

  async outPwm(port, pwm) {
    this.ensureAlive();
    if (port < 0 || port > 5) return;

    let v = Math.round(pwm);
    v = v & 0xFF;

    if (this.portPwm[port] === v) return; // cached, no change

    this.portPwm[port] = v;

    const cmd = (0x90 | (port & 0x0F)) & 0xFF;
    await this.writeBytes(new Uint8Array([cmd, v]));
  }

  // combo: 0→(0,1), 1→(2,3), 2→(4,5)
  // dir: 0 = right, 1 = left
  async outCombo(combo, pwm, dir) {
    this.ensureAlive();
    if (combo < 0 || combo > 2) return;

    let v = Math.round(pwm);
    v = v & 0xFF;

    const basePort = combo * 2;
    const rightPort = basePort;     // 0,2,4
    const leftPort = basePort + 1;  // 1,3,5

    if (dir === 0) {
      // right: rightPort = pwm, leftPort = 0
      await this.outPwm(rightPort, v);
      await this.outPwm(leftPort, 0);
    } else {
      // left: leftPort = pwm, rightPort = 0
      await this.outPwm(rightPort, 0);
      await this.outPwm(leftPort, v);
    }
  }

	async portsOff() {
		this.ensureAlive();

		// Send PWM=0 to all ports 0–5
		for (let p = 0; p <= 5; p++) {
			await this.outPwm(p, 0);
		}

		for (let p = 0; p <= 3; p++) {
			await this.pf_Combo(p, 0, 0);
		}
	}

  // PF IR Single Output command
  async pf_Single(channel, output, pwm) {
    this.ensureAlive();
    if (channel < 0 || channel > 3) return;
    if (output < 0 || output > 1) return;

    const v = ((output << 4) | (pwm & 0x0F)) & 0xFF;

    const cmd = (0xA0 | (channel & 0x0F)) & 0xFF;

    await this.writeBytes(new Uint8Array([cmd, v]));

  }

  // PF IR Combo PWM command
  async pf_Combo(channel, pwm_b, pwm_r) {
    this.ensureAlive();
    if (channel < 0 || channel > 3) return;

    const v = ((pwm_b << 4) | (pwm_r & 0x0F)) & 0xFF;

    const cmd = (0xB0 | (channel & 0x0F)) & 0xFF;
    
    await this.writeBytes(new Uint8Array([cmd, v]));

  }

  // ---------------- Disconnect ----------------

  async disconnect() {
    this.queueActive = false;
    this.log("Disconnecting...");
    this.setStatus("disconnected", "Disconnecting...");

    this.stopKeepAlive();

    try {
      await this.commandQueue;
    } catch {}

    this.readingActive = false;

    if (this.packetMonitor) {
      clearInterval(this.packetMonitor);
      this.packetMonitor = null;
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
        // Tell the gateway to go back to legacy mode (and stop its status packets). Written directly: the command
        // queue is already closed here (queueActive = false), writeBytes() used to drop the byte silently.
        if (this.port.writable) {
          try {
            const w = this.port.writable.getWriter();
            try {
              await Promise.race([w.write(this.FORCE_DISCONNECT_CMD), new Promise(r => setTimeout(r, 500))]);
            } finally {
              w.releaseLock();
            }
          } catch {}
        }
        await this.port.close();
        this.log("Port closed.");
      }
    } catch (err) {
      this.log(`Port close error: ${err.message || err}`);
    }

    if (this.name) {
      this.manager._removeDevice(this);
      this.name = null;
    }

    this.port = null;
    this.setStatus("disconnected", "Disconnected");
    document.dispatchEvent(new Event("serial-disconnected"));
    this.log("Disconnected cleanly.");
  }

  async forceDisconnect() {
    this.queueActive = false;
    this.commandQueue = Promise.resolve();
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

    if (this.name) {
      this.manager._removeDevice(this);
      this.name = null;
    }

    // this.setStatus("disconnected", "Disconnected");
  }

	async waitForLine(target, timeoutMs = 3000) {
		const decoder = new TextDecoder();
		let buffer = "";
		let timedOut = false;

		// Timeout promise
		const timeout = new Promise(resolve => {
			setTimeout(() => {
				timedOut = true;
				resolve("TIMEOUT");
			}, timeoutMs);
		});

		// Reader promise
		const readerPromise = (async () => {
			while (!timedOut && this.port?.readable) {
				this.reader = this.port.readable.getReader();
				try {
					while (!timedOut) {
						const { value, done } = await this.reader.read();
						if (done || timedOut) break;
						if (value) {
							buffer += decoder.decode(value, { stream: true });
							if (buffer.includes(target)) {
								return target;
							}
						}
					}
				} finally {
					try { this.reader.releaseLock(); } catch {}
					this.reader = null;
				}
			}
			return null;
		})();

		// Race timeout vs reader
		const result = await Promise.race([readerPromise, timeout]);

		// Cleanup: cancel reader if still active
		try { await this.reader?.cancel(); } catch {}
		try { this.reader?.releaseLock(); } catch {}
		this.reader = null;

		if (result === "TIMEOUT") {
			throw new Error(`Timeout waiting for line: ${target}`);
		}

		return result;
	}


}
