// DeviceLegoWeDo2.js
// LEGO WeDo 2.0 BLE driver — LPF2-style architecture, multi-service

// ---------------- UUIDs ----------------

// Services
const WEDO_SERVICE_MAIN = "00001523-1212-efde-1523-785feabcd123"; // hub control
const WEDO_SERVICE_IO   = "00004f0e-1212-efde-1523-785feabcd123"; // sensor/motor I/O

// Main service characteristics (1523)
const WEDO_CHAR_BUTTON     = "00001526-1212-efde-1523-785feabcd123"; // notify (button)
const WEDO_CHAR_PORT_TYPE  = "00001527-1212-efde-1523-785feabcd123"; // notify (port attached/detached + type)
// Optional: turn off / disconnect if you ever want them
const WEDO_CHAR_TURNOFF    = "0000152b-1212-efde-1523-785feabcd123"; // write (turn off device)
const WEDO_CHAR_DISCONNECT = "0000152e-1212-efde-1523-785feabcd123"; // write (disconnect)

// IO service characteristics (4f0e)
const WEDO_CHAR_SENSOR_VALUE = "00001560-1212-efde-1523-785feabcd123"; // notify (sensor values)
const WEDO_CHAR_VALUE_FORMAT = "00001561-1212-efde-1523-785feabcd123"; // write (value format / mode)
const WEDO_CHAR_INPUT_CMD    = "00001563-1212-efde-1523-785feabcd123"; // write (input configuration)
const WEDO_CHAR_OUTPUT_CMD   = "00001565-1212-efde-1523-785feabcd123"; // write (motor output)

// Device types (WeDo 2.0 specific)
const WEDO_DEVICE_NONE   = 0x00;
const WEDO_DEVICE_MOTOR  = 0x01;
const WEDO_DEVICE_MOTION = 0x23;
const WEDO_DEVICE_TILT   = 0x22;

// Helpers
function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export class LegoWeDo2 {
  // Devices panel reconnection (deviceManager.reconnect): picker filters, the saved name is added to each
  static reconnect = { transport: "ble", filters: [{ services: [WEDO_SERVICE_MAIN] }], optionalServices: [WEDO_SERVICE_MAIN, WEDO_SERVICE_IO] };

  constructor(name, manager) {
    this.name = name || null;
    this.manager = manager;

    this.device = null;
    this.server = null;

    this.serviceMain = null;
    this.serviceIO = null;

    this.charButton = null;
    this.charPortType = null;
    this.charTurnOff = null;
    this.charDisconnect = null;

    this.charSensorValue = null;
    this.charValueFormat = null;
    this.charInputCmd = null;
    this.charOutputCmd = null;

    this.namePrefix = "WeDo2_";
    this.status = "idle";
    this.statusMessage = "";
    this.isConnected = false;

    // Command queue
    this.queueActive = true;
    this.commandQueue = Promise.resolve();

    // Port state
    // portDevices[portId] = { type, isMotor, isSensor }
    this.portDevices = {};
    // portValues[portId] = last raw value (0‑255)
    this.portValues = {};
    // button
    this.buttonPressed = false;

    // Bind handlers
    this._onGattDisconnected = this._onGattDisconnected.bind(this);
    this._onButtonNotification = this._onButtonNotification.bind(this);
    this._onPortTypeNotification = this._onPortTypeNotification.bind(this);
    this._onSensorValueNotification = this._onSensorValueNotification.bind(this);
  }

  // ---------------- Status + Logging ----------------

  setStatus(status, message) {
    this.status = status;
    if (message) this.statusMessage = message;
    this.manager?.updateDeviceEntry?.(this);
  }

  log(msg) {
    console.log(`[${this.name || this.namePrefix}] ${msg}`);
    this.manager?.appendLog?.(this, msg);
  }

  // ---------------- Command Queueing ----------------

  enqueueCommand(fn) {
    if (!this.queueActive) {
      return Promise.resolve();
    }

    this.commandQueue = this.commandQueue
      .then(async () => {
        await fn();
      })
      .catch(err => {
        this.log("Queue command error: " + (err?.message || err));
      });

    return this.commandQueue;
  }

  async _write(characteristic, bytes) {
    return this.enqueueCommand(async () => {
      if (!characteristic) return;
      await characteristic.writeValue(bytes);
    });
  }

  async _writeInput(bytes) {
    return this._write(this.charInputCmd, bytes);
  }

  async _writeOutput(bytes) {
    return this._write(this.charOutputCmd, bytes);
  }

  async _writeValueFormat(bytes) {
    return this._write(this.charValueFormat, bytes);
  }

  // ---------------- Connection Lifecycle ----------------

  async connect(opts = {}) {
    // opts.device: the hub's BluetoothDevice when the Device Manager reconnects a saved hub (no picker)
    let device = opts?.device || null;
    this.setStatus("connecting", device ? "Reconnecting WeDo 2.0 hub..." : "Requesting WeDo 2.0 hub...");
    this.log("Connecting to WeDo 2.0 hub...");

    if (!device) try {
      device = await navigator.bluetooth.requestDevice({
        filters: [
          { services: [WEDO_SERVICE_MAIN] }
        ],
        optionalServices: [
          WEDO_SERVICE_MAIN,
          WEDO_SERVICE_IO
        ]
      });
    } catch (err) {
      this.log("No WeDo 2.0 hub selected");
      this.setStatus("idle", "No device selected");
      throw err;
    }

    this.device = device;

    // Lost-device detection (named: removed on disconnect, a later driver object may reuse this device)
    if (!this._onGattDisc) {
      this._onGattDisc = () => {
        this.log("GATT server disconnected — device lost.");
        this.manager?.handleDeviceLost?.(this);
        this.forceDisconnect().catch(() => {});
      };
    }
    this.device.removeEventListener("gattserverdisconnected", this._onGattDisc);
    this.device.addEventListener("gattserverdisconnected", this._onGattDisc);

    this.setStatus("connecting", "Connecting via BLE...");
    this.log(`Connecting to GATT server on ${device.name || "WeDo 2.0 hub"}...`);

    // Connect
    this.server = await device.gatt.connect();

    // Services
    this.serviceMain = await this.server.getPrimaryService(WEDO_SERVICE_MAIN);
    this.serviceIO   = await this.server.getPrimaryService(WEDO_SERVICE_IO).catch(() => null);

    // Main service characteristics
    this.charButton    = await this.serviceMain.getCharacteristic(WEDO_CHAR_BUTTON);
    this.charPortType  = await this.serviceMain.getCharacteristic(WEDO_CHAR_PORT_TYPE);
    this.charTurnOff   = await this.serviceMain.getCharacteristic(WEDO_CHAR_TURNOFF).catch(() => null);
    this.charDisconnect = await this.serviceMain.getCharacteristic(WEDO_CHAR_DISCONNECT).catch(() => null);

    // IO service characteristics
    if (this.serviceIO) {
      this.charSensorValue = await this.serviceIO.getCharacteristic(WEDO_CHAR_SENSOR_VALUE);
      this.charValueFormat = await this.serviceIO.getCharacteristic(WEDO_CHAR_VALUE_FORMAT);
      this.charInputCmd    = await this.serviceIO.getCharacteristic(WEDO_CHAR_INPUT_CMD);
      this.charOutputCmd   = await this.serviceIO.getCharacteristic(WEDO_CHAR_OUTPUT_CMD);
    }

    // Initialize ports
    this._initDefaultPorts();

    // Notifications
    await this.charButton.startNotifications();
    this.charButton.addEventListener("characteristicvaluechanged", this._onButtonNotification);

    await this.charPortType.startNotifications();
    this.charPortType.addEventListener("characteristicvaluechanged", this._onPortTypeNotification);

    if (this.charSensorValue) {
      await this.charSensorValue.startNotifications();
      this.charSensorValue.addEventListener("characteristicvaluechanged", this._onSensorValueNotification);
    }

    // Allocate name
    if (!this.name) {
      this.name = this.manager._allocateName(this.namePrefix);
    }

    this.isConnected = true;
    this.queueActive = true;

    this.log(`Connected as ${this.name}`);
    this.setStatus("connected", "Connected");
    window.logStatus?.(`Connected: ${this.name}`);
    document.dispatchEvent(new Event("serial-connected"));
  }

  async disconnect() {
    try {
      this.queueActive = false;

      if (this.charButton) {
        this.charButton.removeEventListener("characteristicvaluechanged", this._onButtonNotification);
      }
      if (this.charPortType) {
        this.charPortType.removeEventListener("characteristicvaluechanged", this._onPortTypeNotification);
      }
      if (this.charSensorValue) {
        this.charSensorValue.removeEventListener("characteristicvaluechanged", this._onSensorValueNotification);
      }

      if (this._onGattDisc) this.device?.removeEventListener?.("gattserverdisconnected", this._onGattDisc);
      if (this.server && this.server.connected) {
        await this.server.disconnect();
      }

      this.isConnected = false;
      this.setStatus("disconnected", "Disconnected");
      this.log("Disconnected cleanly.");
    } catch (err) {
      this.log("Disconnect error: " + (err?.message || err));
    }
  }

  async forceDisconnect() {
    try {
      this.queueActive = false;

      if (this._onGattDisc) this.device?.removeEventListener?.("gattserverdisconnected", this._onGattDisc);
      if (this.device && this.device.gatt.connected) {
        this.device.gatt.disconnect();
      }

      this.isConnected = false;
      this.setStatus("disconnected", "Force disconnected");
      this.log("Force disconnect executed.");
    } catch (err) {
      this.log("Force disconnect error: " + (err?.message || err));
    }
  }

  _onGattDisconnected() {
    this.isConnected = false;
    this.queueActive = false;
    this.setStatus("disconnected", "GATT disconnected");
    this.log("GATT disconnected.");
  }

  // ---------------- Port / Device Management ----------------

  _initDefaultPorts() {
    // WeDo 2.0 has two external ports (1 and 2).
    this.portDevices = {
      0x01: { type: WEDO_DEVICE_NONE,  isMotor: false, isSensor: false },
      0x02: { type: WEDO_DEVICE_NONE,  isMotor: false, isSensor: false }
    };
    this.log("Ports initialized: 1, 2 (external).");
  }

  _updatePortType(portId, ioType) {
    let isMotor = false;
    let isSensor = false;
    let typeName = "none";

    switch (ioType) {
      case WEDO_DEVICE_MOTOR:
        isMotor = true;
        typeName = "motor";
        break;
      case WEDO_DEVICE_MOTION:
        isSensor = true;
        typeName = "motion";
        break;
      case WEDO_DEVICE_TILT:
        isSensor = true;
        typeName = "tilt";
        break;
      case 0x15: // Internal hub Current
        typeName = "current";
        break;
      case 0x14: // Internal hub Voltage
        typeName = "volt";
        break;
      case 0x16: // Internal hub piezo
        typeName = "piezo";
        break;
      case 0x17: // Internal hub RGB
        typeName = "rgb";
        break;
      case 0x24: // Generic device
        typeName = "generic";
        break;
      default:
        typeName = `unknown (0x${ioType.toString(16)})`;
        break;
    }

    this.portDevices[portId] = {
      type: ioType,
      isMotor,
      isSensor
    };

    this.log(`Port ${portId} device type: ${typeName}`);

    if (isSensor) {
      this._enableSensorOnPort(portId).catch(err => {
        this.log("Enable sensor error: " + (err?.message || err));
      });
    }
  }

  async _enableSensorOnPort(portId) {
    if (!this.charInputCmd) return;
    const ioType = this.portDevices[portId]?.type || 0;
    if (ioType === WEDO_DEVICE_NONE || !this.portDevices[portId]?.isSensor) {
      this.log(`No device on port ${portId} to enable`);
      return;
    }

    // WeDo 2.0 input enable: [0x01, portId, 0x01]
    const bytes = new Uint8Array([
      0x01, 0x02,  // 1 & 2: Input Command Header
      portId,  // 3: Port ID
      ioType,  // 4: IO Type 
      0x00, // 5: Mode (0x00 = Tilt Angle mode / Motion Detect, 0x01 = Discrete Tilt mode / Motion Count)
      0x01,0x00,0x00,0x00, // 6-9: Unkown, could be Delta?
      0x02, // 10: Unit Format (0x02 =SI Units)
      0x01  // 11: Notificaiton Switch (0x01 = Enable)
    ]);
    const hex = Array.from(bytes).map(b => b.toString(16).padStart(2, "0")).join(" ");
    this.log(`EnableSensor cmd → [${hex}]`);
    await this._writeInput(bytes);
    await new Promise(r => setTimeout(r, 50)); // Short hardware pause
    const startPort = new Uint8Array([0x00, 0x01, portId]);
    await this._writeInput(startPort);

    this.log(`Enabled sensor notifications on port ${portId}`);
  }

  // ---------------- Notification Handlers ----------------

  _onButtonNotification(event) {
    const data = new Uint8Array(event.target.value.buffer);
    const state = data[0] || 0;
    this.buttonPressed = !!state;
    // this.log(`Button ${this.buttonPressed ? "pressed" : "released"}`);
  }

  _onPortTypeNotification(event) {
    const data = new Uint8Array(event.target.value.buffer);
    const hex = Array.from(data).map(b => b.toString(16).padStart(2, "0")).join(" ");
    this.log(`PortType notif raw: [${hex}]`);

    const portId = data[0];
    const connected = data[1];     // 0 = empty, 1 = something plugged
    const ioType = data[3];        // REAL device type

    if (!connected) {
      this.log(`Port ${portId} disconnected`);
      this._updatePortType(portId, 0x00);
      return;
    }

    this.log(`Decoded portType: port=${portId}, ioType=0x${ioType.toString(16)}`);

    this._updatePortType(portId, ioType);
  }


  _onSensorValueNotification(event) {
    const data = new Uint8Array(event.target.value.buffer);
    const hex = Array.from(data).map(b => b.toString(16).padStart(2, "0")).join(" ");
    // this.log(`SensorValue notif raw: [${hex}]`);

    if (data.length < 3) return

    const unit = data[0];    // 0x01 = tilt angle / motion steps, 0x02 = SI units (distance in cm / tilt state)
    const portId = data[1];
    const dev = this.portDevices[portId];
    const ioType = dev?.type;

    const view = new DataView(data.buffer);
    let value = 0;
  
    if (ioType === 0x22 && data.length >= 10) {
      // Tilt, angle mode: two floats (x, y)
      const x = view.getFloat32(2, true);
      const y = view.getFloat32(6, true);
      value = { x, y };
    } else if (data.length >= 6) {
      // Single float
      value = view.getFloat32(2, true);
    } else {
      // Fallback to raw byte
      value = data[2];
    }

    this.portValues[portId] = value; 
  }

  // ---------------- Sensor Getters ----------------

  getDistance(portId = 0x01) {
    return this.portValues[portId] ?? 0;
  }

  // Tilt sensor (external) raw value
  getTilt(portId = 0x01) {
    return this.portValues[portId] ?? 0;
  }

  getTiltState(portId = 0x01) {
    return this.getTilt(portId);
  }

  // ---------------- Motor Control ----------------

  async motorPower(portId = 0x01, power = 50) {
    this._cancelTimed(portId);   // a new order ends a running motorTime on this port
    return this._setPower(portId, power);
  }

  async _setPower(portId, power) {
    const dev = this.portDevices[portId];
    if (!dev?.isMotor) {
      this.log(`motorPower: port ${portId} is not a motor (type=${dev?.type || 0})`);
      return;
    }
    if (!this.charOutputCmd) {
      this.log("motorPower: output characteristic not available");
      return;
    }

    const p = clamp(power, -127, 127);
    const speedByte = p & 0xff;

    const bytes = new Uint8Array([portId, 0x01, 0x01, speedByte]);
    // const hex = Array.from(bytes).map(b => b.toString(16).padStart(2, "0")).join(" ");
    // this.log(`Motor cmd → [${hex}]`);

    await this._writeOutput(bytes);
    // this.log(`Motor port ${portId} power set to ${p}`);
  }

  async motorStop(portId = 0x01, brake = 0) {
    this._cancelTimed(portId);
    await this._setPower(portId, brake ? 0x7F : 0x00);   // 127 = brake, 0 = float
    //this.log(`Motor port ${portId} stopped`);
  }

  /**
   * Run the motor for durationMs, then float (brake 0) or brake. wait = false: returns at once, the motor stops by
   * itself. A later motorPower / motorStop / motorTime on the same port, STOP or a disconnect ends the run early.
   */
  async motorTime(portId = 0x01, power = 50, durationMs = 1000, brake = 0, { wait = true } = {}) {
    this._cancelTimed(portId);
    const token = {};
    (this._timed ||= {})[portId] = token;
    await this._setPower(portId, power);
    const end = performance.now() + Math.max(0, Number(durationMs) || 0);
    const finish = async () => {
      for (;;) {
        if (this._timed?.[portId] !== token || window?.stopRequested || !this.isConnected) return;
        const left = end - performance.now();
        if (left <= 0) break;
        await new Promise(r => setTimeout(r, Math.min(20, left)));
      }
      delete this._timed[portId];
      await this._setPower(portId, brake ? 0x7F : 0x00);
    };
    if (wait) await finish();
    else finish().catch(e => this.log("motorTime: " + (e?.message || e)));
  }

  _cancelTimed(portId) {
    if (this._timed) delete this._timed[portId];
  }

  // ---------------- RGB LED Control ---------------- 
  async ledRGB(color=0x0A) {
    const c = clamp(color, 0, 10);
    const colorByte = c & 0xff;

    const bytes = new Uint8Array([0x06, 0x04, 0x01, colorByte]);
    // const hex = Array.from(bytes).map(b => b.toString(16).padStart(2, "0")).join(" ");
    // this.log(`LED cmd → [${hex}]`);

    await this._writeOutput(bytes);
    // this.log(`LED port 6 color set to ${c}`);
  }

  // ---------------- Piezo Control ---------------- 
  async piezoPlay(frequency, duration) {
    const freqInt16 = clamp(frequency, 0, 0x7FFF) & 0xffff;
    const durInt16 = clamp(duration, 0, 0x7FFF) & 0xffff;

    const bytes = new Uint8Array([0x05, 0x02, 0x04, freqInt16 & 0xFF,(freqInt16 >> 8) & 0xFF, durInt16 & 0xFF,(durInt16 >> 8) & 0xFF]);
    // const hex = Array.from(bytes).map(b => b.toString(16).padStart(2, "0")).join(" ");
    // this.log(`Piezo cmd → [${hex}]`);

    await this._writeOutput(bytes);
    // this.log(`piezo port 5 frequency set to ${freqInt16}, duration set to ${durInt16}`);
  }
 
  // ---------------- Hub Convenience ----------------

  async turnOffHub() {
    if (!this.charTurnOff) return;
    const bytes = new Uint8Array([0x01]);
    await this._write(this.charTurnOff, bytes);
    this.log("Turn off hub command sent.");
  }

  isButtonPressed() {
    return this.buttonPressed;
  }
}
