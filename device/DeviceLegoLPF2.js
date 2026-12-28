// DeviceLegoLPF2.js
// ES-module LEGO LPF2 (WeDo 2.0, Boost, Powered Up, Spike, etc.) driver.
// Standalone class, same architecture style as LegoInterfaceA_v2.
// console access: window.deviceManager.devices[0])

// Port Output Command constants
const MSG_PORT_OUTPUT_COMMAND = 0x81;
const SUBCMD_START_POWER              = 0x01; // raw PWM
const SUBCMD_START_SPEED              = 0x07; // regulated speed
const SUBCMD_START_SPEED_FOR_TIME     = 0x09; // time-based movement
const SUBCMD_START_SPEED_FOR_DEGREES  = 0x0B; // angle-based movement
const SUBCMD_GOTO_ABS_POS             = 0x0D; // absolute position
const SUBCMD_SET_ACC_TIME             = 0x05; // acceleration time (ms) of a port
const SUBCMD_SET_DEC_TIME             = 0x06; // deceleration time (ms) of a port
// 2-motor forms, sync (virtual) port only: one value per motor (tank blocks)
const SUBCMD_START_POWER_2            = 0x02; // StartPower(Power1, Power2)
const SUBCMD_START_SPEED_2            = 0x08; // StartSpeed(Speed1, Speed2, MaxPower, UseProfile)
const SUBCMD_START_SPEED_FOR_TIME_2   = 0x0A; // StartSpeedForTime(Time, Speed1, Speed2, MaxPower, EndState, UseProfile)
const SUBCMD_START_SPEED_FOR_DEGREES_2 = 0x0C; // StartSpeedForDegrees(Degrees, Speed1, Speed2, MaxPower, EndState, UseProfile)
const SUBCMD_GOTO_ABS_POS_2           = 0x0E; // GotoAbsolutePosition(AbsPos1, AbsPos2, Speed, MaxPower, EndState, UseProfile)
const SUBCMD_PRESET_ENCODER_2        = 0x14; // PresetEncoder(LeftPosition, RightPosition), LWP3 3.1


// LPF2 BLE UUIDs + connection tuning
const LPF2_SERVICE_UUID = "00001623-1212-efde-1623-785feabcd123";
const LPF2_CHAR_UUID    = "00001624-1212-efde-1623-785feabcd123";
const LPF2_CONNECT = {
  attempts: 4,          // full connect sequences before giving up
  retryDelayMs: 1500,   // pause between attempts (lets the BLE stack release the old link)
  settleFirstMs: 2500,  // wait after the 1st gatt.connect() (pairing prompt / service changed)
  settleMs: 800         // wait after later attempts
};
const _sleep = ms => new Promise(r => setTimeout(r, ms));

// Device-name rules: BLE name -> base name handed to the device manager (which appends 1, 2, 3...)
const LPF2_NAME = { maxLen: 12 };   // keep Blockly device names short
// BLE names that mean "never renamed" -> default prefix. Keys are lower-case. Edit/extend freely.
const LPF2_DEFAULT_BLE_NAMES = {
  "technic move": "TechM", "technic hub": "Tech", "boost": "Boost", "hub no.4": "City",
  "handset": "Remote", "lpf2 smart hub": "WeDo2_", "train base": "Duplo",
  "spike essential": "SpkE", "spike prime": "SpkP", "mindstorms hub": "Invent",
  "mario": "Mario", "luigi": "Luigi", "peach": "Peach", "move hub": "Boost",
  "lego mario": "Mario", "lego luigi": "Luigi", "lego peach": "Peach"
};
function lpf2BaseName(bleName, fallback) {
  const raw = String(bleName ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
  if (!raw) return fallback;
  const known = LPF2_DEFAULT_BLE_NAMES[raw.toLowerCase().replace(/\s+/g, " ")];
  if (known) return known;
  // Mario firmware 6.x default name: "Mario hBIf" (4 characters of its own) -> "Mario"
  const fig = /^(mario|luigi|peach) [A-Za-z0-9]{4}$/i.exec(raw);
  if (fig) return fig[1][0].toUpperCase() + fig[1].slice(1).toLowerCase();
  let n = raw.replace(/[^A-Za-z0-9_]/g, "");          // removes spaces and anything odd
  if (!n) return fallback;
  if (/^\d/.test(n)) n = "H" + n;                      // a name must not start with a digit
  n = n.slice(0, LPF2_NAME.maxLen);
  if (/\d$/.test(n)) n += "_";                         // ends with a digit -> F7_ -> F7_1
  return n;
}

// Technic Move Hub: minimum notification delta per ioType when a sensor is subscribed on demand.
// A delta of 1 on an IMU reports almost every change and floods the link when the hub is moved.
// These are STARTING VALUES (the real scale of each ioType is not verified): raise them if the link
// still drops while the hub moves, lower them if sensor readings feel too coarse.
const MOVEHUB_MIN_DELTA = {
  57: 10,   // accelerometer was 50
  58: 10,   // gyro was 50
  59: 1,    // position (tilt angles)
  93: 10    // orientation (quaternion, 16-bit) was 300
};

// Sensor reads (getIMU, getTilt, ...): how long to wait for the hub's first value, and what to do
// when it never comes. The read first subscribes, then asks for the value, then re-subscribes.
const LPF2_SENSOR = {
  timeoutMs: 10000,                 // give up after this long (per call)
  firstWaitMs: 800,                 // after subscribing + the first value request, wait this long for a frame
  pollMs: 600,                      // then ask again every pollMs
  throwOnTimeout: true,             // false = log the error in the console and return undefined (callers use a default) instead
  // Technic Move Hub: right after connecting, subscribe to these ports (safe MOVEHUB_MIN_DELTA) so the
  // first read finds a running stream. Every extra stream is extra traffic when the hub moves: keep it small.
  prewarm: true,
  prewarmPorts: { IMU: ["acc", "gyro", "imu"] },
  prewarmMs: 30000,                 // stop trying in the background after this long
  prewarmHelpers: false             // experiment: also stream accelerometer+gyro (made the link drop when moving the hub)
};

// LEGO Super Mario / Luigi / Peach figures (see "Mario" section of the class)
export const LPF2_MARIO = {   // exported for the headless tests
  modeWaitMs: 300,   // after a mode change (RGB <-> TAG, accel <-> gesture), wait this long for the first value
  logChanges: true,   // console: log every new barcode / pants / gesture value (to learn the codes)
  combined: false,    // LWP3 combined mode at connect (accel + gesture, barcode/colour + RGB together). Off: on Mario fw 6.5 G / B froze, gestures lagged, the link dropped
  keepAliveMs: 0     // ask the battery level this often while connected (0 = off); the drops it was tried against were a faulty USB hub
};
const MARIO_HUB_TYPES = [0x43, 0x44, 0x45];   // Mario, Luigi, Peach

// Technic Move Hub: the Control+ app sends two "calibration" frames to the drive channel (port 0x36) right
// after connecting (flags byte 0x10 = INIT, then 0x08 = CALIBRATE; source: maxswinkels/42176-controller).
// They make the STEERING motor (port C) sweep to its end stops. EXPERIMENT: maybe the hub's IMU only wakes up
// after this. Keep false unless the steering can move freely (steering rack mounted, nothing blocking it).
const LPF2_MOVEHUB = {
  lightsOffOnConnect: true,         // switch the 6 lights off after connecting (the hub often leaves some on)
  calibrateOnConnect: false,
  initWaitMs: 800,                  // pause between the INIT and CALIBRATE frames
  port: 0x36                        // drive virtual port (used if the port map has no DRIVEVM)
};

// Technic Move Hub: car-style drive channel (virtual port 0x36 = DRIVEVM): drives motors A+B together and steers with C.
// 13-byte frame (move-hub.site): 0d 00 81 36 11 51 00 03 00 <speed> <steer> <lights> 00
//   speed, steer = signed byte -100..100 ; lights = flags byte (see DRIVE_LIGHTS)
const LPF2_DRIVE = {
  steerScale: 1,          // steering = input * steerScale. 1 = the raw -100..100 used by move-hub.site.
                          // Another community driver reports the mechanical end stops at +-70: if the steering creaks at full lock, use 0.7.
  minIntervalMs: 40,      // never send drive frames faster than this (the latest value always wins)
  defaultLights: 0x04     // lights byte used until driveLights() is called (0x04 = off)
};
// Lights byte values (Blockly dropdown: use these names or the numbers)
const DRIVE_LIGHTS = { front_rear: 0x00, brake: 0x01, off: 0x04, rear_brake: 0x05 };

// Brake modes
const BRAKE_FLOAT = 0x00;
const BRAKE_BRAKE = 0x7F;
const BRAKE_HOLD  = 0x7E;

const LPF2_DEBUG = {
  connect: true,   // logs during connect()
  traffic: false,  // logs for every notification/frame/message
  motors: false,    // logs every motor frame sent + hub errors for motor commands (set false when everything works)

  // Device discovery (prints copy/paste profiles to the console)
  autoRelearn: true, // re-learn a cached profile when the hub reports MORE modes than the cached entry has
  relearn: []        // ioTypes to force re-learning even if cached, e.g. [23, 37]  (or true = all)
};

// Button names reported by the Handset (and "GREEN" = hub button on any hub)
const HANDSET_BUTTONS = ["A_PLUS", "A_RED", "A_MINUS", "B_PLUS", "B_RED", "B_MINUS", "GREEN"];

// LWP3 indicator-light color indexes (LED mode 0)
const LPF2_COLORS = {
  OFF: 0, BLACK: 0, PINK: 1, PURPLE: 2, BLUE: 3, LIGHTBLUE: 4, CYAN: 5,
  GREEN: 6, YELLOW: 7, ORANGE: 8, RED: 9, WHITE: 10
};

// Friendly names used when printing new profiles
const IOTYPE_NAMES = {
  1: "Simple Medium Motor", 2: "Train Motor", 5: "Button", 8: "Light",
  20: "Hub Voltage", 21: "Hub Current", 22: "Piezo Tone", 23: "Hub RGB LED",
  34: "WeDo2 Tilt Sensor", 35: "WeDo2 Motion Sensor", 37: "Boost Color & Distance Sensor",
  38: "Boost External Motor", 39: "Boost Internal Motor", 40: "Boost Internal Tilt",
  46: "Technic Large Motor", 47: "Technic XL Motor", 48: "Spike Medium Motor", 49: "Spike Large Motor",
  54: "Hub Gesture", 55: "Handset Buttons", 56: "Handset RSSI",
  57: "Hub Accelerometer", 58: "Hub Gyro", 59: "Hub Tilt Position", 60: "Hub Temperature",
  61: "Spike Color Sensor", 62: "Spike Distance Sensor", 63: "Spike Force Sensor", 64: "Matrix Display",
  65: "Technic Small Angular Motor", 75: "Technic Medium Angular Motor", 76: "Technic Large Angular Motor"
};

function _formatProfileForDictionary(ioType, profile) {
  const j = v => (v === undefined || v === null) ? "null /* MISSING */" : JSON.stringify(v);
  const modes = Object.entries(profile.modes).map(([mode, m]) => `
      ${mode}: {
        name: ${JSON.stringify(m.name ?? `MODE${mode}`)},
        symbol: ${JSON.stringify(m.symbol ?? "")},
        valueFormat: ${j(m.valueFormat)},
        rawRange: ${j(m.rawRange)},
        percentRange: ${j(m.percentRange)},
        siRange: ${j(m.siRange)}
      }`).join(",");

  return `
  ${ioType}: {
    name: ${JSON.stringify(profile.name || "Unknown Device")},
    defaultMode: ${profile.defaultMode ?? 0},
    modes: {${modes}
    }
  },`;
}

// ------------------------------------------------------------
// LPF2 Device Profiles (cached mode info for known ioTypes)
// ------------------------------------------------------------
export const LPF2_DEVICE_PROFILES = {
  39: {
    name: "Boost Internal Motor",
    defaultMode: 2,
    modes: {
      0: {
        name: "POWER",
        symbol: "PCT",
        valueFormat: { count: 1, type: "Int8", figures: 1, decimals: 0 },
        rawRange: [-1027080192, 1120403456],
        percentRange: [-1027080192, 1120403456],
        siRange: [-1027080192, 1120403456]
      },
      1: {
        name: "SPEED",
        symbol: "PCT",
        valueFormat: { count: 1, type: "Int8", figures: 4, decimals: 0 },
        rawRange: [-1027080192, 1120403456],
        percentRange: [-1027080192, 1120403456],
        siRange: [-1027080192, 1120403456]
      },
      2: {
        name: "POS",
        symbol: "DEG",
        valueFormat: { count: 1, type: "Int32", figures: 4, decimals: 0 },
        rawRange: [-1011613696, 1135869952],
        percentRange: [-1027080192, 1120403456],
        siRange: [-1011613696, 1135869952]
      }
    }
  },
  37: {
    name: "Boost Color & Distance Sensor",
    defaultMode: 0,
    modes: {
      0: {
        name: "COLOR",
        symbol: "IDX",
        valueFormat: {"count":1,"type":"Int8","figures":3,"decimals":0},
        rawRange: [0,1092616192],
        percentRange: [0,1120403456],
        siRange: [0,1092616192]
      },
      1: {
        name: "PROX",
        symbol: "DIS",
        valueFormat: {"count":1,"type":"Int8","figures":3,"decimals":0},
        rawRange: [0,1092616192],
        percentRange: [0,1120403456],
        siRange: [0,1092616192]
      },
      2: {
        name: "COUNT",
        symbol: "CNT",
        valueFormat: {"count":1,"type":"Int32","figures":4,"decimals":0},
        rawRange: [0,1120403456],
        percentRange: [0,1120403456],
        siRange: [0,1120403456]
      },
      3: {
        name: "REFLT",
        symbol: "PCT",
        valueFormat: {"count":1,"type":"Int8","figures":3,"decimals":0},
        rawRange: [0,1120403456],
        percentRange: [0,1120403456],
        siRange: [0,1120403456]
      },
      4: {
        name: "AMBI",
        symbol: "PCT",
        valueFormat: {"count":1,"type":"Int8","figures":3,"decimals":0},
        rawRange: [0,1120403456],
        percentRange: [0,1120403456],
        siRange: [0,1120403456]
      },
      5: {
        name: "COL O",
        symbol: "IDX",
        valueFormat: {"count":1,"type":"Int8","figures":3,"decimals":0},
        rawRange: [0,1092616192],
        percentRange: [0,1120403456],
        siRange: [0,1092616192]
      },
      6: {
        name: "RGB I",
        symbol: "RAW",
        valueFormat: {"count":3,"type":"Int16","figures":5,"decimals":0},
        rawRange: [0,1149222912],
        percentRange: [0,1120403456],
        siRange: [0,1149222912]
      },
      7: {
        name: "IR Tx",
        symbol: "N/A",
        valueFormat: {"count":1,"type":"Int16","figures":5,"decimals":0},
        rawRange: [0,1199570688],
        percentRange: [0,1120403456],
        siRange: [0,1199570688]
      },
      8: {
        name: "SPEC 1",
        symbol: "N/A",
        valueFormat: {"count":4,"type":"Int8","figures":3,"decimals":0},
        rawRange: [0,1132396544],
        percentRange: [0,1120403456],
        siRange: [0,1132396544]
      },
      9: {
        name: "DEBUG",
        symbol: "N/A",
        valueFormat: {"count":2,"type":"Int16","figures":5,"decimals":0},
        rawRange: [0,1149222912],
        percentRange: [0,1120403456],
        siRange: [0,1092616192]
      },
      10: {
        name: "CALIB",
        symbol: "N/A",
        valueFormat: {"count":8,"type":"Int16","figures":5,"decimals":0},
        rawRange: [0,1199570688],
        percentRange: [0,1120403456],
        siRange: [0,1199570688]
      }
    }
  },
  40: {
    name: "Boost Internal Tilt",
    defaultMode: 0,
    modes: {
      0: {
        name: "ANGLE",
        symbol: "DEG",
        valueFormat: {"count":2,"type":"Int8","figures":3,"decimals":0},
        rawRange: [-1028390912,1119092736],
        percentRange: [-1027080192,1120403456],
        siRange: [-1028390912,1119092736]
      },
      1: {
        name: "TILT",
        symbol: "DIR",
        valueFormat: {"count":1,"type":"Int8","figures":1,"decimals":0},
        rawRange: [0,1092616192],
        percentRange: [0,1120403456],
        siRange: [0,1092616192]
      },
      2: {
        name: "ORINT",
        symbol: "DIR",
        valueFormat: {"count":1,"type":"Int8","figures":1,"decimals":0},
        rawRange: [0,1084227584],
        percentRange: [0,1120403456],
        siRange: [0,1084227584]
      },
      3: {
        name: "IMPCT",
        symbol: "IMP",
        valueFormat: {"count":1,"type":"Int32","figures":4,"decimals":0},
        rawRange: [0,1120403456],
        percentRange: [0,1120403456],
        siRange: [0,1120403456]
      },
      4: {
        name: "ACCEL",
        symbol: "ACC",
        valueFormat: {"count":3,"type":"Int8","figures":3,"decimals":0},
        rawRange: [-1031667712,1115815936],
        percentRange: [-1027080192,1120403456],
        siRange: [-1031667712,1115815936]
      },
      5: {
        name: "OR_CF",
        symbol: "SID",
        valueFormat: {"count":1,"type":"Int8","figures":1,"decimals":0},
        rawRange: [0,1086324736],
        percentRange: [0,1120403456],
        siRange: [0,1086324736]
      },
      6: {
        name: "IM_CF",
        symbol: "SEN",
        valueFormat: {"count":2,"type":"Int8","figures":3,"decimals":0},
        rawRange: [0,1132396544],
        percentRange: [0,1120403456],
        siRange: [0,1132396544]
      },
      7: {
        name: "CALIB",
        symbol: "CAL",
        valueFormat: {"count":3,"type":"Int8","figures":3,"decimals":0},
        rawRange: [0,1132396544],
        percentRange: [0,1120403456],
        siRange: [0,1132396544]
      }
    }
  },
  21: {
    name: "Hub Current",
    defaultMode: 0,
    modes: {
      0: {
        name: "CUR L",
        symbol: "mA",
        valueFormat: {"count":1,"type":"Int16","figures":4,"decimals":0},
        rawRange: [0,1166012416],
        percentRange: [0,1120403456],
        siRange: [0,1166178304]
      },
      1: {
        name: "CUR S",
        symbol: "mA",
        valueFormat: {"count":1,"type":"Int16","figures":4,"decimals":0},
        rawRange: [0,1166012416],
        percentRange: [0,1120403456],
        siRange: [0,1166178304]
      }
    }
  },
  20: {
    name: "Hub Voltage",
    defaultMode: 0,
    modes: {
      0: {
        name: "VLT L",
        symbol: "mv",
        valueFormat: {"count":1,"type":"Int16","figures":4,"decimals":0},
        rawRange: [0,1162346496],
        percentRange: [0,1120403456],
        siRange: [0,1170735104]
      },
      1: {
        name: "VLT S",
        symbol: "mv",
        valueFormat: {"count":1,"type":"Int16","figures":4,"decimals":0},
        rawRange: [0,1162346496],
        percentRange: [0,1120403456],
        siRange: [0,1170735104]
      }
    }
  },
  34: {
    name: "WeDo2 Tilt Sensor",
    defaultMode: 0,
    modes: {
      0: {
        name: "LPF2-ANGLE",
        symbol: "DEG",
        valueFormat: {"count":2,"type":"Int8","figures":3,"decimals":0},
        rawRange: [-1036779520,1110704128],
        percentRange: [-1027080192,1120403456],
        siRange: [-1036779520,1110704128]
      },
      1: {
        name: "LPF2-TILT",
        symbol: "DIR",
        valueFormat: {"count":1,"type":"Int8","figures":2,"decimals":0},
        rawRange: [0,1092616192],
        percentRange: [0,1120403456],
        siRange: [0,1092616192]
      },
      2: {
        name: "LPF2-CRASH",
        symbol: "CNT",
        valueFormat: {"count":3,"type":"Int8","figures":3,"decimals":0},
        rawRange: [0,1120403456],
        percentRange: [0,1120403456],
        siRange: [0,1120403456]
      },
      3: {
        name: "LPF2-CAL",
        symbol: "CAL",
        valueFormat: {"count":3,"type":"Int8","figures":3,"decimals":0},
        rawRange: [-1036779520,1110704128],
        percentRange: [-1027080192,1120403456],
        siRange: [-1036779520,1110704128]
      }
    }
  },
  35: {
    name: "WeDo2 Motion Sensor",
    defaultMode: 0,
    modes: {
      0: {
        name: "LPF2-DETECT",
        symbol: "",
        valueFormat: {"count":1,"type":"Int8","figures":3,"decimals":0},
        rawRange: [0,1092616192],
        percentRange: [0,1120403456],
        siRange: [0,1092616192]
      },
      1: {
        name: "LPF2-COUNT",
        symbol: "CNT",
        valueFormat: {"count":1,"type":"Int32","figures":4,"decimals":0},
        rawRange: [0,1120403456],
        percentRange: [0,1120403456],
        siRange: [0,1120403456]
      },
      2: {
        name: "LPF2-CAL",
        symbol: "RAW",
        valueFormat: {"count":3,"type":"Int16","figures":3,"decimals":0},
        rawRange: [0,1149222912],
        percentRange: [0,1120403456],
        siRange: [0,1149222912]
      }
    }
  },
  23: {
    name: "Hub RGB LED",
    defaultMode: 0,
    modes: {
      0: {
        name: "COL 0",
        symbol: "idx",
        valueFormat: {"count":1,"type":"Int8","figures":2,"decimals":0},
        rawRange: [0,1092616192],
        percentRange: [0,1120403456],
        siRange: [0,1092616192]
      },
      1: {
        name: "RGB 0",
        symbol: "rgb",
        valueFormat: {"count":3,"type":"Int8","figures":3,"decimals":0},
        rawRange: [0,1132396544],
        percentRange: [0,1120403456],
        siRange: [0,1132396544]
      }
    }
  },
  66: {
    name: "ioType 66",
    defaultMode: 0,
    modes: {

      0: {
        name: "TRIGGER",
        symbol: "",
        valueFormat: {"count":1,"type":"Int8","figures":1,"decimals":0},
        rawRange: [0,1092616192],
        percentRange: [0,1120403456],
        siRange: [0,1092616192]
      },
      1: {
        name: "CANVAS",
        symbol: "",
        valueFormat: {"count":1,"type":"Int8","figures":1,"decimals":0},
        rawRange: [0,1092616192],
        percentRange: [0,1120403456],
        siRange: [0,1092616192]
      },
      2: {
        name: "VAR",
        symbol: "",
        valueFormat: {"count":1,"type":"Int32","figures":1,"decimals":0},
        rawRange: [0,1092616192],
        percentRange: [0,1120403456],
        siRange: [0,1092616192]
      }
    }
  },
  1: {
    name: "ioType 1",
    defaultMode: 0,
    modes: {

      0: {
        name: "LPF2-MMOTOR",
        symbol: "",
        valueFormat: {"count":1,"type":"Int8","figures":4,"decimals":0},
        rawRange: [-1027080192,1120403456],
        percentRange: [-1027080192,1120403456],
        siRange: [-1027080192,1120403456]
      }
    }
  },
  38: {
    name: "Boost External Motor",
    defaultMode: 0,
    modes: {
      0: {
        name: "POWER",
        symbol: "PCT",
        valueFormat: {"count":1,"type":"Int8","figures":4,"decimals":0},
        rawRange: [-1027080192,1120403456],
        percentRange: [-1027080192,1120403456],
        siRange: [-1027080192,1120403456]
      },
      1: {
        name: "SPEED",
        symbol: "PCT",
        valueFormat: {"count":1,"type":"Int8","figures":4,"decimals":0},
        rawRange: [-1027080192,1120403456],
        percentRange: [-1027080192,1120403456],
        siRange: [-1027080192,1120403456]
      },
      2: {
        name: "POS",
        symbol: "DEG",
        valueFormat: {"count":1,"type":"Int32","figures":6,"decimals":0},
        rawRange: [-1011613696,1135869952],
        percentRange: [-1027080192,1120403456],
        siRange: [-1011613696,1135869952]
      },
      3: {
        name: "TEST",
        symbol: "TST",
        valueFormat: {"count":5,"type":"Int16","figures":6,"decimals":0},
        rawRange: [-1027080192,1120403456],
        percentRange: [-1027080192,1120403456],
        siRange: [-1027080192,1120403456]
      }
    }
  },

  60: {
    name: "ioType 60",
    defaultMode: 0,
    modes: {

      0: {
        name: "TEMP",
        symbol: "DEG",
        valueFormat: {"count":1,"type":"Int16","figures":5,"decimals":1},
        rawRange: [-1000275968,1147207680],
        percentRange: [-1027080192,1120403456],
        siRange: [-1028390912,1119092736]
      }
    }
  },
  57: {
    name: "Hub Accelerometer",
    defaultMode: 0,
    modes: {
      0: {
        name: "GRV",
        symbol: "mG",
        valueFormat: {"count":3,"type":"Int16","figures":3,"decimals":0},
        rawRange: [-956301312,1191182336],
        percentRange: [-1027080192,1120403456],
        siRange: [-973471744,1174011904]
      },
      1: {
        name: "CAL",
        symbol: "",
        valueFormat: {"count":1,"type":"Int8","figures":0,"decimals":0},
        rawRange: [1065353216,1065353216],
        percentRange: [-1027080192,1120403456],
        siRange: [1065353216,1065353216]
      }
    }
  },
  58: {
    name: "ioType 58",
    defaultMode: 0,
    modes: {

      0: {
        name: "ROT",
        symbol: "DPS",
        valueFormat: {"count":3,"type":"Int16","figures":3,"decimals":0},
        rawRange: [-958449961,1189033687],
        percentRange: [-1027080192,1120403456],
        siRange: [-990248960,1157234688]
      }
    }
  },
  59: {
    name: "Hub Tilt Position",
    defaultMode: 0,
    modes: {
      0: {
        name: "POS",
        symbol: "DEG",
        valueFormat: {"count":3,"type":"Int16","figures":3,"decimals":0},
        rawRange: [-1020002304,1127481344],
        percentRange: [-1027080192,1120403456],
        siRange: [-1020002304,1127481344]
      },
      1: {
        name: "IMP",
        symbol: "CNT",
        valueFormat: {"count":1,"type":"Int32","figures":3,"decimals":0},
        rawRange: [0,1120403456],
        percentRange: [0,1120403456],
        siRange: [0,1120403456]
      },
      2: {
        name: "CFG",
        symbol: "",
        valueFormat: {"count":2,"type":"Int8","figures":3,"decimals":0},
        rawRange: [0,1132396544],
        percentRange: [0,1120403456],
        siRange: [0,1132396544]
      }
    }
  },
  54: {
    name: "ioType 54",
    defaultMode: 0,
    modes: {

      0: {
        name: "GEST",
        symbol: "",
        valueFormat: {"count":1,"type":"Int8","figures":1,"decimals":0},
        rawRange: [0,1082130432],
        percentRange: [0,1120403456],
        siRange: [0,1082130432]
      }
    }
  },
  46: {
    name: "Technic Large Motor",
    defaultMode: 0,
    modes: {
      0: {
        name: "POWER",
        symbol: "PCT",
        valueFormat: {"count":1,"type":"Int8","figures":1,"decimals":0},
        rawRange: [-1027080192,1120403456],
        percentRange: [-1027080192,1120403456],
        siRange: [-1027080192,1120403456]
      },
      1: {
        name: "SPEED",
        symbol: "PCT",
        valueFormat: {"count":1,"type":"Int8","figures":4,"decimals":0},
        rawRange: [-1027080192,1120403456],
        percentRange: [-1027080192,1120403456],
        siRange: [-1027080192,1120403456]
      },
      2: {
        name: "POS",
        symbol: "DEG",
        valueFormat: {"count":1,"type":"Int32","figures":4,"decimals":0},
        rawRange: [-1011613696,1135869952],
        percentRange: [-1027080192,1120403456],
        siRange: [-1011613696,1135869952]
      },
      3: {
        name: "APOS",
        symbol: "DEG",
        valueFormat: {"count":1,"type":"Int16","figures":3,"decimals":0},
        rawRange: [-1011613696,1135869952],
        percentRange: [-1027080192,1120403456],
        siRange: [-1011613696,1135869952]
      },
      4: {
        name: "LOAD",
        symbol: "PCT",
        valueFormat: {"count":1,"type":"Int8","figures":1,"decimals":0},
        rawRange: [0,1123942400],
        percentRange: [0,1120403456],
        siRange: [0,1123942400]
      },
      5: {
        name: "CALIB",
        symbol: "RAW",
        valueFormat: {"count":3,"type":"Int16","figures":3,"decimals":0},
        rawRange: [0,1140850688],
        percentRange: [0,1120403456],
        siRange: [0,1140850688]
      }
    }
  },
  47: {
    name: "Technic XL Motor",
    defaultMode: 0,
    modes: {
      0: {
        name: "POWER",
        symbol: "PCT",
        valueFormat: {"count":1,"type":"Int8","figures":1,"decimals":0},
        rawRange: [-1027080192,1120403456],
        percentRange: [-1027080192,1120403456],
        siRange: [-1027080192,1120403456]
      },
      1: {
        name: "SPEED",
        symbol: "PCT",
        valueFormat: {"count":1,"type":"Int8","figures":4,"decimals":0},
        rawRange: [-1027080192,1120403456],
        percentRange: [-1027080192,1120403456],
        siRange: [-1027080192,1120403456]
      },
      2: {
        name: "POS",
        symbol: "DEG",
        valueFormat: {"count":1,"type":"Int32","figures":4,"decimals":0},
        rawRange: [-1011613696,1135869952],
        percentRange: [-1027080192,1120403456],
        siRange: [-1011613696,1135869952]
      },
      3: {
        name: "APOS",
        symbol: "DEG",
        valueFormat: {"count":1,"type":"Int16","figures":3,"decimals":0},
        rawRange: [-1011613696,1135869952],
        percentRange: [-1027080192,1120403456],
        siRange: [-1011613696,1135869952]
      },
      4: {
        name: "LOAD",
        symbol: "PCT",
        valueFormat: {"count":1,"type":"Int8","figures":1,"decimals":0},
        rawRange: [0,1123942400],
        percentRange: [0,1120403456],
        siRange: [0,1123942400]
      },
      5: {
        name: "CALIB",
        symbol: "RAW",
        valueFormat: {"count":3,"type":"Int16","figures":3,"decimals":0},
        rawRange: [0,1140850688],
        percentRange: [0,1120403456],
        siRange: [0,1140850688]
      }
    }
  },
  55: {
    name: "Handset Buttons",
    defaultMode: 0,
    modes: {
      0: {
        name: "RCKEY",
        symbol: "btn",
        valueFormat: {"count":1,"type":"Int8","figures":2,"decimals":0},
        rawRange: [-1082130432,1065353216],
        percentRange: [-1027080192,1120403456],
        siRange: [-1082130432,1065353216]
      },
      1: {
        name: "KEYA ",
        symbol: "btn",
        valueFormat: {"count":1,"type":"Int8","figures":2,"decimals":0},
        rawRange: [-1082130432,1065353216],
        percentRange: [-1027080192,1120403456],
        siRange: [-1082130432,1065353216]
      },
      2: {
        name: "KEYR ",
        symbol: "btn",
        valueFormat: {"count":1,"type":"Int8","figures":2,"decimals":0},
        rawRange: [-1082130432,1065353216],
        percentRange: [-1027080192,1120403456],
        siRange: [-1082130432,1065353216]
      },
      3: {
        name: "KEYD ",
        symbol: "btn",
        valueFormat: {"count":1,"type":"Int8","figures":1,"decimals":0},
        rawRange: [0,1088421888],
        percentRange: [0,1120403456],
        siRange: [0,1088421888]
      },
      4: {
        name: "KEYSD",
        symbol: "btn",
        valueFormat: {"count":3,"type":"Int8","figures":1,"decimals":0},
        rawRange: [0,1065353216],
        percentRange: [0,1120403456],
        siRange: [0,1065353216]
      }
    }
  },
  56: {
    name: "Handset RSSI",
    defaultMode: 0,
    modes: {
      0: {
        name: "RSSI ",
        symbol: "dbm",
        valueFormat: {"count":1,"type":"Int8","figures":3,"decimals":0},
        rawRange: [-1029701632,-1041235968],
        percentRange: [0,1120403456],
        siRange: [-1029701632,-1041235968]
      }
    }
  },
  86: {
    name: "ioType 86",
    defaultMode: 0,
    modes: {
      0: {
        name: "POWER",
        symbol: "PCT",
        valueFormat: {"count":1,"type":"Int8","figures":1,"decimals":0},
        rawRange: [-1027080192,1120403456],
        percentRange: [-1027080192,1120403456],
        siRange: [-1027080192,1120403456]
      },
      1: {
        name: "SPEED",
        symbol: "PCT",
        valueFormat: {"count":1,"type":"Int8","figures":4,"decimals":0},
        rawRange: [-1027080192,1120403456],
        percentRange: [-1027080192,1120403456],
        siRange: [-1027080192,1120403456]
      },
      2: {
        name: "POS",
        symbol: "DEG",
        valueFormat: {"count":1,"type":"Int32","figures":4,"decimals":0},
        rawRange: [-1011613696,1135869952],
        percentRange: [-1027080192,1120403456],
        siRange: [-1011613696,1135869952]
      },
      3: {
        name: "GOPOS",
        symbol: "DEG",
        valueFormat: {"count":1,"type":"Int16","figures":4,"decimals":0},
        rawRange: [-1020002304,1127415808],
        percentRange: [-1027080192,1120403456],
        siRange: [-1020002304,1127415808]
      },
      4: {
        name: "STATS",
        symbol: "DEG",
        valueFormat: {"count":3,"type":"Int32","figures":10,"decimals":0},
        rawRange: [0,1333788672],
        percentRange: [0,0],
        siRange: [0,1333788672]
      }
    }
  },
  87: {
    name: "ioType 87",
    defaultMode: 0,
    modes: {
      0: {
        name: "POWER",
        symbol: "PCT",
        valueFormat: {"count":1,"type":"Int8","figures":4,"decimals":0},
        rawRange: [-1027080192,1120403456],
        percentRange: [-1027080192,1120403456],
        siRange: [-1027080192,1120403456]
      },
      1: {
        name: "SPEED",
        symbol: "PCT",
        valueFormat: {"count":1,"type":"Int8","figures":4,"decimals":0},
        rawRange: [-1027080192,1120403456],
        percentRange: [-1027080192,1120403456],
        siRange: [-1027080192,1120403456]
      },
      2: {
        name: "POS",
        symbol: "DEG",
        valueFormat: {"count":1,"type":"Int32","figures":4,"decimals":0},
        rawRange: [-1011613696,1135869952],
        percentRange: [-1027080192,1120403456],
        siRange: [-1011613696,1135869952]
      },
      3: {
        name: "GOPOS",
        symbol: "DEG",
        valueFormat: {"count":1,"type":"Int16","figures":4,"decimals":0},
        rawRange: [-1020002304,1127415808],
        percentRange: [-1027080192,1120403456],
        siRange: [-1020002304,1127415808]
      },
      4: {
        name: "STATS",
        symbol: "DEG",
        valueFormat: {"count":3,"type":"Int32","figures":10,"decimals":0},
        rawRange: [0,1333788672],
        percentRange: [0,0],
        siRange: [0,1333788672]
      }
    }
  },
  88: {
    name: "ioType 88",
    defaultMode: 0,
    modes: {
      0: {
        name: "6LEDS",
        symbol: "BIN",
        valueFormat: {"count":2,"type":"Int8","figures":8,"decimals":0},
        rawRange: [0,1115422720],
        percentRange: [0,0],
        siRange: [0,1115422720]
      }
    }
  },
  89: {
    name: "ioType 89",
    defaultMode: 0,
    modes: {
      0: {
        name: "PLAYVM",
        symbol: "na",
        valueFormat: {"count":8,"type":"Int8","figures":4,"decimals":0},
        rawRange: [-1027080192,1120403456],
        percentRange: [-1027080192,1120403456],
        siRange: [-1027080192,1120403456]
      }
    }
  },
  93: {
    name: "ioType 93",
    defaultMode: 0,
    modes: {
      0: {
        name: "ORINT",
        symbol: "QUA",
        valueFormat: {"count":4,"type":"Int16","figures":3,"decimals":0},
        rawRange: [-998637568,1148846080],
        percentRange: [-1027080192,1120403456],
        siRange: [-1082130432,1065353216]
      }
    }
  },
  92: {
    name: "ioType 92",
    defaultMode: 0,
    modes: {
      0: {
        name: "ChgAct",
        symbol: "Var",
        valueFormat: {"count":4,"type":"Int16","figures":4,"decimals":0},
        rawRange: [0,0],
        percentRange: [0,0],
        siRange: [0,0]
      },
      1: {
        name: "PlyAct",
        symbol: "Var",
        valueFormat: {"count":4,"type":"Int16","figures":4,"decimals":0},
        rawRange: [0,0],
        percentRange: [0,0],
        siRange: [0,0]
      },
      2: {
        name: "Last",
        symbol: "Var",
        valueFormat: {"count":3,"type":"Int16","figures":4,"decimals":0},
        rawRange: [0,0],
        percentRange: [0,0],
        siRange: [0,0]
      },
      3: {
        name: "Total",
        symbol: "Var",
        valueFormat: {"count":3,"type":"Int32","figures":4,"decimals":0},
        rawRange: [0,0],
        percentRange: [0,0],
        siRange: [0,0]
      }
    }
  },
  94: {
    name: "ioType 94",
    defaultMode: 0,
    modes: {
      0: {
        name: "GEST_BITMAP",
        symbol: "",
        valueFormat: {"count":1,"type":"Int8","figures":3,"decimals":0},
        rawRange: [0,1132396544],
        percentRange: [0,1120403456],
        siRange: [0,1132396544]
      }
    }
  },
  95: {
    name: "ioType 95",
    defaultMode: 0,
    modes: {
      0: {
        name: "GEN_GEST",
        symbol: "",
        valueFormat: {"count":1,"type":"Int8","figures":3,"decimals":0},
        rawRange: [0,1132396544],
        percentRange: [0,1120403456],
        siRange: [0,1132396544]
      }
    }
  },
  8: {
    name: "Light",
    defaultMode: 0,
    modes: {
      0: {
        name: "LPF2-LIGHT",
        symbol: "",
        valueFormat: {"count":1,"type":"Int8","figures":1,"decimals":0},
        rawRange: [-1054867456,1092616192],
        percentRange: [-1027080192,1120403456],
        siRange: [-1054867456,1092616192]
      }
    }
  },
  61: {
    name: "Spike Color Sensor",
    defaultMode: 0,
    modes: {
      0: {
        name: "COLOR",
        symbol: "IDX",
        valueFormat: {"count":1,"type":"Int8","figures":2,"decimals":0},
        rawRange: [0,1092616192],
        percentRange: [0,1120403456],
        siRange: [0,1092616192]
      },
      1: {
        name: "REFLT",
        symbol: "PCT",
        valueFormat: {"count":1,"type":"Int8","figures":3,"decimals":0},
        rawRange: [0,1120403456],
        percentRange: [0,1120403456],
        siRange: [0,1120403456]
      },
      2: {
        name: "AMBI",
        symbol: "PCT",
        valueFormat: {"count":1,"type":"Int8","figures":3,"decimals":0},
        rawRange: [0,1120403456],
        percentRange: [0,1120403456],
        siRange: [0,1120403456]
      },
      3: {
        name: "LIGHT",
        symbol: "PCT",
        valueFormat: {"count":3,"type":"Int8","figures":3,"decimals":0},
        rawRange: [0,1120403456],
        percentRange: [0,1120403456],
        siRange: [0,1120403456]
      },
      4: {
        name: "RREFL",
        symbol: "RAW",
        valueFormat: {"count":2,"type":"Int16","figures":4,"decimals":0},
        rawRange: [0,1149239296],
        percentRange: [0,1120403456],
        siRange: [0,1149239296]
      },
      5: {
        name: "RGB I",
        symbol: "RAW",
        valueFormat: {"count":4,"type":"Int16","figures":4,"decimals":0},
        rawRange: [0,1149239296],
        percentRange: [0,1120403456],
        siRange: [0,1149239296]
      },
      6: {
        name: "HSV",
        symbol: "RAW",
        valueFormat: {"count":3,"type":"Int16","figures":4,"decimals":0},
        rawRange: [0,1135869952],
        percentRange: [0,1120403456],
        siRange: [0,1135869952]
      },
      7: {
        name: "SHSV",
        symbol: "RAW",
        valueFormat: {"count":4,"type":"Int16","figures":4,"decimals":0},
        rawRange: [0,1135869952],
        percentRange: [0,1120403456],
        siRange: [0,1135869952]
      },
      8: {
        name: "DEBUG",
        symbol: "RAW",
        valueFormat: {"count":4,"type":"Int16","figures":4,"decimals":0},
        rawRange: [0,1199570688],
        percentRange: [0,1120403456],
        siRange: [0,1199570688]
      },
      9: {
        name: "CALIB",
        symbol: "",
        valueFormat: {"count":7,"type":"Int16","figures":5,"decimals":0},
        rawRange: [0,1199570688],
        percentRange: [0,1120403456],
        siRange: [0,1199570688]
      }
    }
  },
  62: {
    name: "Spike Distance Sensor",
    defaultMode: 0,
    modes: {
      0: {
        name: "DISTL",
        symbol: "CM",
        valueFormat: {"count":1,"type":"Int16","figures":5,"decimals":1},
        rawRange: [0,1159479296],
        percentRange: [0,1120403456],
        siRange: [0,1132068864]
      },
      1: {
        name: "DISTS",
        symbol: "CM",
        valueFormat: {"count":1,"type":"Int16","figures":4,"decimals":1},
        rawRange: [0,1134559232],
        percentRange: [0,1120403456],
        siRange: [0,1107296256]
      },
      2: {
        name: "SINGL",
        symbol: "CM",
        valueFormat: {"count":1,"type":"Int16","figures":5,"decimals":1},
        rawRange: [0,1159479296],
        percentRange: [0,1120403456],
        siRange: [0,1132068864]
      },
      3: {
        name: "LISTN",
        symbol: "ST",
        valueFormat: {"count":1,"type":"Int8","figures":1,"decimals":0},
        rawRange: [0,1065353216],
        percentRange: [0,1120403456],
        siRange: [0,1065353216]
      },
      4: {
        name: "TRAW",
        symbol: "uS",
        valueFormat: {"count":1,"type":"Int32","figures":5,"decimals":0},
        rawRange: [0,1180943360],
        percentRange: [0,1120403456],
        siRange: [0,1180943360]
      },
      5: {
        name: "LIGHT",
        symbol: "PCT",
        valueFormat: {"count":4,"type":"Int8","figures":3,"decimals":0},
        rawRange: [0,1120403456],
        percentRange: [0,1120403456],
        siRange: [0,1120403456]
      },
      6: {
        name: "PING",
        symbol: "PCT",
        valueFormat: {"count":1,"type":"Int8","figures":1,"decimals":0},
        rawRange: [0,1065353216],
        percentRange: [0,1120403456],
        siRange: [0,1065353216]
      },
      7: {
        name: "ADRAW",
        symbol: "PCT",
        valueFormat: {"count":1,"type":"Int16","figures":4,"decimals":0},
        rawRange: [0,1149239296],
        percentRange: [0,1120403456],
        siRange: [0,1149239296]
      },
      8: {
        name: "CALIB",
        symbol: "PCT",
        valueFormat: {"count":7,"type":"Int8","figures":3,"decimals":0},
        rawRange: [0,1132396544],
        percentRange: [0,1120403456],
        siRange: [0,1132396544]
      }
    }
  },
  70: {
    name: "ioType 70",
    defaultMode: 0,
    modes: {
      0: {
        name: "CHAL",
        symbol: "na",
        valueFormat: {"count":2,"type":"Int16","figures":3,"decimals":0},
        rawRange: [0,1199570688],
        percentRange: [0,1120403456],
        siRange: [0,1199570688]
      },
      1: {
        name: "VERS",
        symbol: "na",
        valueFormat: {"count":4,"type":"Int32","figures":10,"decimals":0},
        rawRange: [0,1132396544],
        percentRange: [0,1120403456],
        siRange: null /* MISSING */
      },
      2: {
        name: "EVENTS",
        symbol: "na",
        valueFormat: {"count":2,"type":"Int16","figures":10,"decimals":0},
        rawRange: null /* MISSING */,
        percentRange: [0,1120403456],
        siRange: [0,1199570688]
      },
      3: {
        name: "DEBUG",
        symbol: "na",
        valueFormat: null /* MISSING */,
        rawRange: [0,1199570688],
        percentRange: [0,1120403456],
        siRange: null /* MISSING */
      }
    }
  },
	71: {
    name: "ioType 71",
    defaultMode: 0,
    modes: {
      0: {
        name: "RAW",
        symbol: "cnt",
        valueFormat: {"count":3,"type":"Int8","figures":3,"decimals":0},
        rawRange: [0,1120403456],
        percentRange: [0,1120403456],
        siRange: [0,1120403456]
      },
      1: {
        name: "MODE1",
        symbol: "cnt",
        valueFormat: {"count":2,"type":"Int16","figures":3,"decimals":0},
        rawRange: [0,1120403456],
        percentRange: [0,1120403456],
        siRange: [0,1120403456]
      }
    }
  },
  73: {
    name: "ioType 73",
    defaultMode: 0,
    modes: {
      0: {
        name: "TAG",
        symbol: "idx",
        valueFormat: {"count":2,"type":"Int16","figures":3,"decimals":0},
        rawRange: [0,1092616192],
        percentRange: [0,1120403456],
        siRange: [0,1092616192]
      },
      1: {
        name: "RGB",
        symbol: "raw",
        valueFormat: {"count":3,"type":"Int8","figures":3,"decimals":0},
        rawRange: [0,1092616192],
        percentRange: [0,1120403456],
        siRange: [0,1092616192]
      }
    }
  },
  74: {
    name: "ioType 74",
    defaultMode: 0,
    modes: {
      0: {
        name: "PANT",
        symbol: "idx",
        valueFormat: {"count":1,"type":"Int8","figures":3,"decimals":0},
        rawRange: null /* MISSING */,
        percentRange: [0,1120403456],
        siRange: [0,1115422720]
      }
    }
  },
  // Mario firmware 6.5.03.0000 (owner, 2026-12-13); older firmware listed 2 modes here (FS Code, Events)
  85: {
    name: "ioType 85",
    defaultMode: 0,
    modes: {
      0: {
        name: "Events",
        symbol: "na",
        valueFormat: {"count":2,"type":"Int16","figures":5,"decimals":0},
        rawRange: [0,1199570688],
        percentRange: [0,1120403456],
        siRange: [0,1199570688]
      }
    }
  },
  // Mario firmware 6.5.03.0000, port 7 (new)
  96: {
    name: "ioType 96",
    defaultMode: 0,
    modes: {
      0: {
        name: "Telemetry",
        symbol: "na",
        valueFormat: {"count":16,"type":"Int8","figures":3,"decimals":0},
        rawRange: [0,1132396544],
        percentRange: [0,1120403456],
        siRange: [0,1132396544]
      }
    }
  },
};


export class LegoLPF2 {
	// Devices panel reconnection: how the Device Manager finds a saved hub again (deviceManager.reconnect)
	static reconnect = {
		transport: "ble",
		filters: [{ services: [LPF2_SERVICE_UUID] }],
		optionalServices: [LPF2_SERVICE_UUID]
	};

  constructor(name, manager) {
    this.name = name || null;
    this.manager = manager;

    this.device = null;
    this.server = null;
    this.service = null;
    this.char = null;

    this.hubId = 0x00;
    this.hubType = null;      // numeric hub type
    this.namePrefix = "LPF2_"; // Boost, Pup, Spk, LPF2_

    this.status = "idle";
    this.statusMessage = "Idle";

    this.portInfo = {};      // portId -> { ioType, type, modes }
    this._marioType = null;  // Mario / Luigi / Peach found by its sensor ports (_checkMarioFigure): overrides the hub type
    this.portValues = {};    // portId -> last numeric value
    this._valueModeOf = {};  // portId -> mode of the last value actually received from the hub
    this._valueWaiters = {}; // portId -> callbacks waiting for the next value
    this.lastInputState = {}; // portId -> boolean
    this.countOn = {};       // portId -> rising-edge count
    this.rot = {};           // portId -> rotation (deg or ticks)
	this.activeMode = {}; // port → mode

	this.userPortMap = {}; // user-friendly port names (A/B/C/D) mapped to port IDs

	this.motorCaps = {
	power: true,
	speed: false,
	angle: false,
	goto: false,
	time: false,
	combined: false
	};

    this.commandQueue = Promise.resolve();
    this.queueActive = true;

    this.defaultBrakeMode = BRAKE_BRAKE; // default = Brake

    this.readingActive = false;

		this._rxBuffer = [];     // byte buffer for incoming notifications
		this._notifyBound = this._onNotification.bind(this);

		// Default sensor modes per type
		this.defaultSensorModes = {
				distance: 0,
				colorDistance: 0, // color index
				color: 0,
				tilt: 0,
				tiltMulti: 0,
				imu: 0,           // accel
				force: 0,
				motor: 2,         // absolute position
				voltage: 0,
				current: 0
		};

		this.ready = false;
		this._readyResolve = null;
		this.readyPromise = new Promise(res => (this._readyResolve = res));

		this._readyTrackingActive = false;
		this._pendingModeInfo = 0;

		this._unknownProfiles = {};
		this._unknownProfilesComplete = {};

		this._pendingPortInfo = 0;   // outstanding Port Information (Mode Info) requests
		this._learnOwner = {};       // ioType -> port id currently learning it
		this._profileTimers = {};    // ioType -> flush timer
		this._readyTimer = null;

		// Handset / hub button state
		this.buttons = {};
		for (const n of HANDSET_BUTTONS) this.buttons[n] = false;
		this.handsetKey = { A: "NONE", B: "NONE" };
		this._buttonLatch = {};
		this._buttonListeners = new Set();
		this._ledMode = {};          // portId -> current LED mode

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
			})

		return this.commandQueue;
	}

  async _write(bytes) {
    return this.enqueueCommand(async () => {
      if (!this.char) return;
      await this.char.writeValue(bytes);
    });
  }

	_onReady() {
		if (this.ready) return;

		this.ready = true;
		this._readyTrackingActive = false;

		clearTimeout(this._readyTimer);
			if (Object.keys(this._unknownProfiles).length) {
				window.logStatus?.(`${this.name}: Check Console log for new Device info.`);
			}

		if (this._readyResolve) {
			this._readyResolve();
			this._readyResolve = null;
		}

		document.dispatchEvent(new CustomEvent("serial-ready", {
			detail: { device: this }
		}));

		if (this.hubType === 0x84 && LPF2_MOVEHUB.lightsOffOnConnect) {
			this.lightsOff().catch(e => this.log("lightsOff: " + (e?.message || e)));
			setTimeout(() => { if (this.char) this.lightsOff().catch(() => {}); }, 1500);   // the hub may switch some on again after connecting
		}
		if (this.hubType === 0x84 && LPF2_MOVEHUB.calibrateOnConnect) this.calibrateSteering().catch(e => this.log("calibrateSteering: " + (e?.message || e)));
		if (this.hubType === 0x84 && LPF2_SENSOR.prewarm) this._prewarmMoveHub();
	}

	/**
	 * Technic Move Hub: the two frames the Control+ app sends after connecting (INIT 0x10, CALIBRATE 0x08 in the
	 * flags byte of the 13-byte drive frame, speed 0, steering 0, lights on). The steering motor sweeps to its
	 * end stops, so make sure it can move. Call manually with: await dev.calibrateSteering()
	 */
	async calibrateSteering() {
		if (this.hubType !== 0x84) throw new Error("calibrateSteering: only for the Technic Move Hub");
		const port = this.userPortMap?.DRIVEVM ?? LPF2_MOVEHUB.port;
		const frame = (flags) => new Uint8Array([0x0d, this.hubId || 0x00, 0x81, port, 0x11, 0x51, 0x00, 0x03, 0x00, 0x00, 0x00, flags, 0x00]);
		this.log("calibrateSteering: sending INIT (0x10) then CALIBRATE (0x08) to port " + port);
		await this._write(frame(0x10));
		await _sleep(LPF2_MOVEHUB.initWaitMs);
		await this._write(frame(0x08));
		this._steerCalibrated = true;
	}

	/**
	 * Technic Move Hub: start the IMU streams right after connecting (like the Control+ app does), so the
	 * hub's IMU is warmed up and the first getIMU/getTilt is answered from the stream.
	 * Runs in the background; failures only log.
	 */
	async _prewarmMoveHub() {
		const cfg = LPF2_SENSOR;
		this._connectedAt ??= performance.now();
		if (cfg.prewarmHelpers) {
			for (const [p, i] of Object.entries(this.portInfo)) {
				if (i.ioType !== 57 && i.ioType !== 58) continue;   // accelerometer, gyro
				const port = Number(p);
				const mode = this._findMode(port, ["acc", "gyro", "imu"]);
				try { await this._setInputFormat(port, mode, 1, 1, { wait: true }); this.log(`prewarm: subscribed helper port ${port} (ioType ${i.ioType}, mode ${mode})`); }
				catch (e) { this.log(`prewarm helper ${port}: ${e?.message || e}`); }
			}
			await _sleep(300);
		}
		setTimeout(() => {   // diagnostics: what does each internal sensor deliver?
			const dump = Object.entries(this.portInfo).filter(([, i]) => [57, 58, 59, 93].includes(i.ioType))
				.map(([p, i]) => `${p}(io${i.ioType})=${JSON.stringify(this.portValues[p])}`).join(" ");
			this.log(`prewarm status after 5 s: ${dump}`);
		}, 5000);
		for (const [name, keywords] of Object.entries(cfg.prewarmPorts)) {
			const port = this.userPortMap?.[name];
			if (port === undefined || !this.portInfo[port]) continue;
			const mode = this._findMode(port, keywords);
			this._readSensor(port, mode, `prewarm ${name}`, { timeoutMs: cfg.prewarmMs, throwOnTimeout: false })
				.catch(e => this.log(`prewarm ${name}: ${e?.message || e}`));
		}
	}


	/** Connection data saved with the project (Devices panel reconnection); handle = this session's object. */
	getConnectionInfo() {
		if (!this.device) return null;
		return {
			info: { transport: "ble", id: this.device.id, bleName: this.device.name || null, hubName: this.hubName || null },
			handle: this.device
		};
	}

	// ---------------- Connect ----------------

	/**
	 * Connect the GATT server, find the LPF2 service/characteristic and start notifications,
	 * retrying the whole sequence if the hub drops the link (typical when the hub wants
	 * pairing/encryption and the OS is still negotiating it).
	 */
	// Replace lines 1120-1135 in DeviceLegoLPF2.js with:
	async _connectGatt(device) {
		let lastErr;

		this.setStatus("connecting", "Connecting via BLE...");
		const server = device.gatt.connected ? device.gatt : await device.gatt.connect();

		// Settle delay for Windows 11 encryption negotiation
		await _sleep(LPF2_CONNECT.settleFirstMs);

		const service = await server.getPrimaryService(LPF2_SERVICE_UUID);
		const char    = await service.getCharacteristic(LPF2_CHAR_UUID);

		// Retry startNotifications WITHOUT disconnecting the GATT link
		for (let attempt = 1; attempt <= LPF2_CONNECT.attempts; attempt++) {
			try {
				await char.startNotifications();
				if (!device.gatt.connected) throw new Error("GATT link dropped");
				return { server, service, char };
			} catch (err) {
				lastErr = err;
				this.log(`GATT notification attempt ${attempt}/${LPF2_CONNECT.attempts} notice: ${err?.message || err}`);
				if (attempt < LPF2_CONNECT.attempts) {
					await _sleep(LPF2_CONNECT.retryDelayMs);
				}
			}
		}

		throw lastErr || new Error("Could not subscribe to LPF2 notifications");
	}

	async connect(opts = {}) {
		this.setStatus("connecting", opts?.device ? "Reconnecting LPF2 hub..." : "Requesting LPF2 hub...");
		this.log("Connecting to LPF2 hub...");

		// opts.device: the hub's BluetoothDevice when the Device Manager reconnects a saved hub (no picker)
		let device = opts?.device || null;
		if (!device) try {
			device = await navigator.bluetooth.requestDevice({
				filters: [
					{ services: ["00001623-1212-efde-1623-785feabcd123"] } // LPF2 hubs only
				],
				optionalServices: [
					"00001623-1212-efde-1623-785feabcd123"
				]
			});
		} catch (err) {
			this.log("No LPF2 hub selected");
			this.setStatus("idle", "No device selected");
			throw err;
		}

		this.device = device;

		// Fresh state for this attempt (a previous failed attempt may have left these off)
		this.queueActive = true;
		this.commandQueue = Promise.resolve();
		this._rxBuffer = [];
		this._connecting = true;

		// Lost-device detection. Registered once per device object, and ignored while
		// connect() is still running so a drop during pairing doesn't wipe the state
		// and cause the misleading "Cannot retrieve services" error.
		if (!this._onGattDisc) {
			this._onGattDisc = () => {
				if (this._connecting) {
					this.log("GATT link dropped during connect (retrying if attempts remain).");
					return;
				}
				this.log("GATT server disconnected — device lost.");
				this.manager?.handleDeviceLost?.(this);
				this.forceDisconnect().catch(() => {});
			};
		}
		device.removeEventListener("gattserverdisconnected", this._onGattDisc);
		device.addEventListener("gattserverdisconnected", this._onGattDisc);

		this.setStatus("connecting", "Connecting via BLE...");
		this.log(`Connecting to GATT server on ${device.name || "LPF2 hub"}...`);

		try {
			// Connect + discover service/characteristic + start notifications (with retries).
			// startNotifications() is where an Insufficient Authentication / pairing request
			// gets triggered, so it is part of the retried block.
			const link = await this._connectGatt(device);
			this.server  = link.server;
			this.service = link.service;
			this.char    = link.char;

			this.char.removeEventListener("characteristicvaluechanged", this._notifyBound);
			this.char.addEventListener("characteristicvaluechanged", this._notifyBound);
			this._connecting = false;
		} catch (err) {
			this._connecting = false;
			this.log("Connection failed: " + (err?.message || err));
			this.setStatus("idle", "Connection failed");

			// Release the link so the next click doesn't hit "Connection already in progress"
			try { if (device.gatt?.connected) device.gatt.disconnect(); } catch {}
			device.removeEventListener("gattserverdisconnected", this._onGattDisc);

			this.device = null;
			this.server = null;
			this.service = null;
			this.char = null;

			// Typical symptom of a hub that needs an encrypted (bonded) link that the OS has not set up
			const text = String(err?.message || err);
			if (/already in progress|authentication|authoriz|encrypt|GATT Server is disconnected/i.test(text)) {
				const hint = "The hub needs a paired (encrypted) Bluetooth link, and a web page cannot create it. " +
					"Pair it once in the operating system first (Windows: Settings > Bluetooth & devices > Add device, " +
					"hub LED blinking), then click Connect again.";
				this.log(hint);
				const wrapped = new Error(`${text} — ${hint}`);
				wrapped.cause = err;
				throw wrapped;
			}
			throw err;
		}

		this.ready = false;
		this._readyTrackingActive = false;
		this._pendingModeInfo = 0;
		this.readyPromise = new Promise(res => (this._readyResolve = res));
			this._pendingPortInfo = 0;

		// Request hub type (LPF2 Hub Property 0x06)
		await this._write(new Uint8Array([
			0x05,       // length
			0x00,       // hub ID
			0x01,       // Hub Properties
			0x0B,       // Hub Type
			0x05        // Request Update
		]));

		// Ask the hub for its real advertising name (Hub Property 0x01, Request Update): device.name can be a stale cached name
		this.hubName = null;
		await this._write(new Uint8Array([0x05, 0x00, 0x01, 0x01, 0x05]));

		// Firmware / hardware version (Hub Properties 0x03 / 0x04, Request Update): logged when the hub answers
		this.fwVersion = this.hwVersion = null;
		this._holdVersionLog = true;   // logged once the device name is set (a reply can come before it)
		await this._write(new Uint8Array([0x05, 0x00, 0x01, 0x03, 0x05]));
		await this._write(new Uint8Array([0x05, 0x00, 0x01, 0x04, 0x05]));

		this.readingActive = true;

		// Hub type detection (if the hub never answers, release the link so a retry can start clean)
		try {
			await this._waitForHubType();
		} catch (err) {
			await this.forceDisconnect().catch(() => {});
			this.setStatus("idle", "Connection failed");
			throw err;
		}

		// Allocate name (use the name the hub reported; wait briefly for it)
		for (let i = 0; i < 20 && !this.hubName; i++) await _sleep(50);
		if (!this.hubName) this.log(`Hub did not report its name, using the BLE name "${this.device?.name}"`);
		if (!this.name) {
			const base = lpf2BaseName(this.hubName || this.device?.name, this.namePrefix);
			this.name = this.manager._allocateName(base);
		}
		this._holdVersionLog = false;
		if (this.fwVersion) this.log(`Firmware ${this.fwVersion}`);
		if (this.hwVersion) this.log(`Hardware ${this.hwVersion}`);

		// LPF2 initialization
		await this._initializeLPF2();

		this.log(`Connected as ${this.name}`);
		this.setStatus("connected", "Connected");
		window.logStatus?.(`Connected: ${this.name}`);
		document.dispatchEvent(new Event("serial-connected"));

	}

	
	// ---------------- LPF2 Initialization Sequence ----------------

	async _initializeLPF2() {
		this._connectedAt = performance.now();
		this._inputSetupDone = false;   // ports attached after STEP 3 are subscribed in _handleHubAttachedIO
		this._imuLive = false;
		this._mario = null;             // Mario figure sensor values (see the Mario section)
		this._marioCombo = {};          // port -> combined-mode state (Mario IMU / TAG ports)
		this.log("Initializing LPF2 hub...");

    this._readyTrackingActive = false;   // OFF until the initial attach messages are in

		// ------------------------------------------------------------
		// STEP 1 — Wait for initial Hub Attached I/O messages
		// ------------------------------------------------------------
		// Boost/Spike send port attach messages immediately after notifications start.
		// WeDo 2.0 is slower, so we wait a bit.

		await new Promise(r => setTimeout(r, 300));

		// If no ports detected yet, wait a bit more
		if (Object.keys(this.portInfo).length === 0) {
			await new Promise(r => setTimeout(r, 300));
		}

		// Handset (88010) that sent no Hub Attached I/O list: seen after a link drop without the
		// Disconnect hub action (lost link, closed tab) and a quick reconnect (LED still blinking).
		// Its ports never change: register them as if the handset had announced them.
		if (Object.keys(this.portInfo).length === 0 && this.hubType === 0x42) {
			this.log("Handset sent no port list (reconnected before it switched off?): using its fixed ports");
			const HANDSET_PORTS = [[0, 0x37], [1, 0x37], [52, 0x17], [59, 0x14], [60, 0x38]];   // buttons A / B, LED, voltage, RSSI
			for (const [port, ioType] of HANDSET_PORTS) {
				if (this.portInfo[port]) continue;   // the real message came in meanwhile
				this._handleHubAttachedIO(new Uint8Array([0x0F, this.hubId || 0x00, 0x04, port, 0x01, ioType & 0xFF, ioType >> 8]));
			}
			await new Promise(r => setTimeout(r, 100));   // let the Mode Info replies (cached profiles) come in
		}

		this.log("Ports detected: " + JSON.stringify(Object.fromEntries(Object.entries(this.portInfo).map(([p, i]) => [p, { ioType: i.ioType, type: i.type }]))));
		this._buildPortMap();
		this._setupMotorCaps();
		this.log("Port map: " + JSON.stringify(this.userPortMap));
		this.log("Motor caps: " + JSON.stringify(this.motorCaps));


		// ------------------------------------------------------------
		// STEP 2 — Request Mode Information for each port (LPF3-correct)
		// ------------------------------------------------------------
		this._readyTrackingActive = true;

		/* SKIP because Hub sends port info automatically on connect
		for (const portStr of Object.keys(this.portInfo)) {
				const port = Number(portStr);

				// 1. Request Possible Modes (0x02)

				this._write(new Uint8Array([
						0x05, this.hubId, 0x21, port, 0x02
				]));

				await new Promise(r => setTimeout(r, 20));
		}
		*/
		
		// ------------------------------------------------------------
		// STEP 3 — Configure Input Format for each sensor port (safe version)
		// ------------------------------------------------------------
		for (const portStr of Object.keys(this.portInfo)) {
				if (await this._autoSubscribePort(Number(portStr))) {
					await new Promise(r => setTimeout(r, 20));
				}
		}
		this._inputSetupDone = true;


		// Handset: the green button is the hub button → arrives as Hub Properties updates
			if (this.hubType === 0x42) {
				await this.enableHubButton();
			}

			// Safety net: never wait forever for discovery replies
			clearTimeout(this._readyTimer);
			this._readyTimer = setTimeout(() => {
				if (!this.ready) {
					console.warn("[LPF2] Discovery did not finish in time; continuing.");
					this._onReady();
				}
			}, 10000);
			this._checkReady();

			this.log("LPF2 initialization complete.");
	}

	/**
	 * Connect-time subscription of one port (mode 0): sensors and handset buttons. Motors, LED, current, voltage,
	 * temperature and RSSI are skipped. Used by STEP 3 of _initializeLPF2 and for a port the hub reports later
	 * (a handset on a busy link can list its button ports after the 300 ms wait). Returns true when it subscribed.
	 */
	async _autoSubscribePort(port) {
		const info = this.portInfo[port];
		if (!info) return false;

		// Technic Move Hub: every device on it is internal (IMU, gesture, drive VM, lights...).
		// Subscribing to all of them at connect time with delta 1 makes the hub flood the link
		// as soon as it is moved, and the connection drops. Subscribe on demand instead
		// (_ensureMode / setSensorMode), where _setInputFormat applies safe deltas.
		if (this.hubType === 0x84) return false;

		// Skip motors
		if (info.type === "motorSimple" || info.type === "motorTacho" || info.type === "motor" || info.type === "current" || info.type === "volt" || info.type === "temperature" || info.type === "rgb" || info.type === "rssi" ||
				info.type === "marioGame" || info.type === "marioP4" || info.type === "marioTelemetry") {   // Mario ports not decoded yet
				return false;
		}
		// Mario: both modes of the IMU / TAG port at once (trial); one mode at a time if the figure refuses
		if ((info.type === "marioAccel" || info.type === "marioTag") && LPF2_MARIO.combined) {
			this._marioCombine(port).catch(e => this.log(`Mario combined mode on port ${port}: ${e?.message || e}`));
			return true;
		}
		const d = info.type === "tiltMulti" ? 5 : 1;

		// For now: always mode 0, delta=1 (5 for the tilt sensor), notifications=1
		await this._setInputFormat(port, 0, d, 1);
		return true;
	}

	async _setInputFormat(port, mode, delta = 1, notifications = 1, { wait = false } = {}) {
			// Technic Move Hub protection
			if (this.hubType === 0x84) {
					const io = this.portInfo[port]?.ioType;
					// 88 = LED state (read-only), 89 = drive VM: never subscribe to these
					if (io === 88 || io === 89) {
							this.log(`Not subscribing to port ${port} (ioType ${io}) on the Technic Move hub.`);
							return;
					}
					// Never delta 0 (notification storm); IMU ports get a coarser minimum delta
					delta = Math.max(delta | 0, 1, MOVEHUB_MIN_DELTA[io] || 1);
			}

			// A new mode means the cached value belongs to another mode: it is not "fresh" any more
			if (this.activeMode[port] !== mode) delete this._valueModeOf[port];

			this.activeMode[port] = mode;
			const d = delta >>> 0;

			const msg = new Uint8Array([
					0x0A,
					this.hubId,
					0x41,
					port,
					mode,
					d & 0xFF,
					(d >> 8) & 0xFF,
					(d >> 16) & 0xFF,
					(d >> 24) & 0xFF,
					notifications ? 0x01 : 0x00	
			]);

			// Default stays fire-and-forget (as before); sensor reads pass { wait: true } to know it was sent
			const sent = this._write(msg);
			if (wait) await sent;
	}

	// ---------------- Port Information / Mode discovery ----------------
	//
	// LWP3 flow used here:
	//   Hub Attached I/O (0x04)  ->  we send Port Information Request (0x21) with info type 0x01 (MODE INFO)
	//   Port Information (0x43, type 0x01) -> [len][hub][0x43][port][0x01][capabilities][totalModes][inMask:2][outMask:2]
	//   For ioTypes without a cached profile we then send Port Mode Information Requests (0x22)
	//   and collect the Port Mode Information replies (0x44) into a copy/paste-able profile.
	//
	// NOTE: info type 0x02 is "possible MODE COMBINATIONS". The hub only answers it for ports with the
	// "Logical Combinable" capability, so it must NOT be used to detect devices (the Handset never answers it).

	_handlePortInformation(msg) {
		const port = msg[3];
		const infoType = msg[4];
		const info = this.portInfo[port];

		if (infoType === 0x01) {
			try {
				if (info) this._handleModeInfoReply(port, info, msg);
			} finally {
				this._pendingPortInfo = Math.max(0, this._pendingPortInfo - 1);
				this._checkReady();
			}
			return;
		}

		if (!info) return;

		// 0x02 — Possible mode combinations (list of 16-bit masks). Only informational.
		if (infoType === 0x02) {
			const combos = [];
			for (let i = 5; i + 1 < msg.length; i += 2) combos.push(msg[i] | (msg[i + 1] << 8));
			info.modeCombinations = combos;
		}
	}

	_handleModeInfoReply(port, info, msg) {
		if (msg.length < 11) {
			console.warn(`LPF2: short Mode Info reply for port ${port}:`, Array.from(msg));
			return;
		}

		const capabilities = msg[5];
		const totalModes   = msg[6];

		info.capabilities    = capabilities;
		info.canOutput       = !!(capabilities & 0x01);
		info.canInput        = !!(capabilities & 0x02);
		info.combinable      = !!(capabilities & 0x04);
		info.synchronizable  = !!(capabilities & 0x08);
		info.totalModes      = totalModes;
		info.maxMode         = Math.max(0, totalModes - 1);
		info.inputModesMask  = msg[7] | (msg[8] << 8);
		info.outputModesMask = msg[9] | (msg[10] << 8);

		if (totalModes === 0) return;

		const ioType = info.ioType;
		const cached = LPF2_DEVICE_PROFILES[ioType];
		const cachedCount = cached ? Object.keys(cached.modes).length : 0;

		const forced = LPF2_DEBUG.relearn === true ||
			(Array.isArray(LPF2_DEBUG.relearn) && LPF2_DEBUG.relearn.includes(ioType));
		const outdated = !!cached && !!LPF2_DEBUG.autoRelearn && cachedCount < totalModes;

		// Known and complete → use the cached profile, no 0x22 traffic
		if (cached && !forced && !outdated) {
			info.modes = cached.modes;
			info.defaultMode = cached.defaultMode;
			console.log(`LPF2: Loaded cached profile for ioType ${ioType} (${cached.name}) on port ${port}`);
			return;
		}

		if (cached && outdated) {
			console.warn(
				`LPF2: cached profile for ioType ${ioType} (${cached.name}) has ${cachedCount} mode(s) ` +
				`but the hub reports ${totalModes}. Re-learning it.`
			);
		}
		if (cached) info.defaultMode = cached.defaultMode;

		this._learnModes(port, info, !!cached);
	}

	_learnModes(port, info, replacesCached) {
		const ioType = info.ioType;
		info.modes = {};
		info.learning = true;

		// Already learned earlier in this session (e.g. the 2nd Handset button port) → reuse it
		if (this._unknownProfilesComplete[ioType]) {
			info.modes = this._unknownProfiles[ioType].modes;
			info.learning = false;
			return;
		}

		// Another port with the same ioType is already being learned → follower, wait for it
		const owner = this._learnOwner[ioType];
		if (owner != null && owner !== port && this.portInfo[owner]?.ioType === ioType) return;

		this._learnOwner[ioType] = port;
		this._unknownProfiles[ioType] = {
			name: IOTYPE_NAMES[ioType] || `ioType ${ioType}`,
			defaultMode: info.defaultMode ?? 0,
			modes: {},
			maxMode: info.maxMode,
			replaces: replacesCached,
			requested: 0,
			received: 0
		};

		console.warn(
			`LPF2: ${replacesCached ? "Outdated" : "Unknown"} ioType ${ioType} (${IOTYPE_NAMES[ioType] || "no name"}) ` +
			`on port ${port}. Requesting info for ${info.maxMode + 1} mode(s)...`
		);

		for (let mode = 0; mode <= info.maxMode; mode++) {
			this._requestModeInfo(port, mode);
		}
		this._scheduleProfileFlush(ioType, 5000);
	}

	_requestModeInfo(port, mode) {
		const hubId = this.hubId;
		const profile = this._unknownProfiles[this.portInfo[port]?.ioType];

		// Info types we care about: 0x00 name, 0x01 raw, 0x02 pct, 0x03 si, 0x04 symbol, 0x80 value format
		const infoTypes = [0x00, 0x01, 0x02, 0x03, 0x04, 0x80];

		for (const infoType of infoTypes) {
			this._pendingModeInfo++;
			if (profile) profile.requested++;

			const msg = new Uint8Array([
				0x06,      // length
				hubId,     // hub ID
				0x22,      // Port Mode Information Request
				port,      // port ID
				mode,      // mode
				infoType   // infoType
			]);
			this._write(msg);
		}
	}

	_handlePortModeInfo(port, mode, infoType, payload) {
		const info = this.portInfo[port];
		if (!info || !info.learning) return;   // only ports we asked about

		if (!info.modes) info.modes = {};
		if (!info.modes[mode]) info.modes[mode] = {};
		const m = info.modes[mode];

		switch (infoType) {
			case 0x00: m.name = this._decodeString(payload); break;       // Name
			case 0x01: m.rawRange = this._parseRange(payload); break;     // Raw range
			case 0x02: m.percentRange = this._parseRange(payload); break; // Percent range
			case 0x03: m.siRange = this._parseRange(payload); break;      // SI range
			case 0x04: m.symbol = this._decodeString(payload); break;     // Symbol
			case 0x80: m.valueFormat = this._parseValueFormat(payload); break; // Value format
		}

		this._pendingModeInfo = Math.max(0, this._pendingModeInfo - 1);

		const ioType = info.ioType;
		const profile = this._unknownProfiles[ioType];

		if (profile && !this._unknownProfilesComplete[ioType]) {
			profile.received++;
			profile.modes[mode] = {
				name: m.name,
				symbol: m.symbol,
				valueFormat: m.valueFormat,
				rawRange: m.rawRange,
				percentRange: m.percentRange,
				siRange: m.siRange
			};

			if (this._profileIsComplete(profile)) {
				this._finishProfile(ioType, false);
			} else {
				// If some replies never come, still print what we have after a quiet period
				this._scheduleProfileFlush(ioType, 1500);
			}
		}

		this._checkReady();
	}

	_profileIsComplete(profile) {
		if (Object.keys(profile.modes).length !== profile.maxMode + 1) return false;
		return Object.values(profile.modes).every(m =>
			m.name !== undefined &&
			m.symbol !== undefined &&     // allow ""
			m.valueFormat &&
			m.rawRange &&
			m.percentRange &&
			m.siRange
		);
	}

	_scheduleProfileFlush(ioType, delayMs) {
		clearTimeout(this._profileTimers[ioType]);
		this._profileTimers[ioType] = setTimeout(() => {
			delete this._profileTimers[ioType];
			if (this._unknownProfilesComplete[ioType]) return;

			// Stop waiting for replies that never came
			const p = this._unknownProfiles[ioType];
			if (p) this._pendingModeInfo = Math.max(0, this._pendingModeInfo - Math.max(0, p.requested - p.received));

			this._finishProfile(ioType, true);
			this._checkReady();
		}, delayMs);
	}

	_finishProfile(ioType, partial) {
		if (this._unknownProfilesComplete[ioType]) return;
		this._unknownProfilesComplete[ioType] = true;

		clearTimeout(this._profileTimers[ioType]);
		delete this._profileTimers[ioType];

		const profile = this._unknownProfiles[ioType];

		// Hand the learned modes to every port with this ioType
		const ports = [];
		for (const [p, i] of Object.entries(this.portInfo)) {
			if (i.ioType !== ioType) continue;
			ports.push(p);
			if (i.learning) {
				if (!i.modes || Object.keys(i.modes).length === 0) i.modes = profile.modes;
				i.learning = false;
			}
		}

		// Build the printable profile (fill holes, remember what is missing)
		const missing = [];
		const printable = { name: profile.name, defaultMode: profile.defaultMode, modes: {} };
		for (let mode = 0; mode <= profile.maxMode; mode++) {
			const m = profile.modes[mode];
			if (!m) {
				missing.push(`mode ${mode} (no reply at all)`);
				printable.modes[mode] = {};
				continue;
			}
			for (const f of ["name", "symbol", "valueFormat", "rawRange", "percentRange", "siRange"]) {
				if (m[f] === undefined) missing.push(`mode ${mode} ${f}`);
			}
			printable.modes[mode] = m;
		}

		console.log(
			`%cLPF2: ${missing.length ? "PARTIAL" : "COMPLETE"} PROFILE for ${profile.replaces ? "outdated" : "unknown"} ` +
			`ioType ${ioType} (${profile.name}) on port(s) ${ports.join(", ")}`,
			"color: #0f0; font-weight: bold;"
		);
		console.log(
			profile.replaces
				? `   → In LPF2_DEVICE_PROFILES, REPLACE the existing "${ioType}: {...}" entry with the block below:`
				: "   → Copy/paste the block below inside LPF2_DEVICE_PROFILES (it ends with a comma):"
		);
		if (missing.length) {
			console.warn("LPF2: the hub did not report: " + missing.join(", ") +
				". They are printed as null — fill them in by hand or reconnect and try again.");
		}
		console.log(_formatProfileForDictionary(ioType, printable));
		this.log(`New device info for ioType ${ioType} (${profile.name}) printed to the console.`);
	}

	// Ready = every Mode Info reply and every requested Mode Information reply has arrived (or timed out)
	_checkReady() {
		if (!this._readyTrackingActive || this.ready) return;
		if (this._pendingPortInfo > 0 || this._pendingModeInfo > 0) return;
		this._onReady();
	}

	_handleHubError(msg) {
		// [len][hub][0x05][offending command type][error code]
		const cmd = msg[3];
		const code = msg[4];
		const names = {
			0x01: "ACK", 0x02: "NACK", 0x03: "buffer overflow", 0x04: "timeout",
			0x05: "command not recognized", 0x06: "invalid use", 0x07: "overcurrent", 0x08: "internal error"
		};
		if (cmd === 0x61) this._syncSetupError = names[code] || "code 0x" + code.toString(16);   // read by createSyncPort
		// Discovery-related commands are worth showing, the rest only in traffic mode.
		// Port output commands (0x81) are shown too: a refused motor command is otherwise invisible.
		if (cmd === 0x21 || cmd === 0x22 || cmd === 0x41 || cmd === 0x61 || (cmd === 0x81 && LPF2_DEBUG.motors) || LPF2_DEBUG.traffic) {
			let extra = "";
			if (cmd === 0x81 && this._lastOut) {
				const ago = Math.round(performance.now() - this._lastOut.t);
				extra = ` (last motor command: port ${this._lastOut.port}, subcommand 0x${this._lastOut.sub.toString(16)}, ${ago} ms ago)`;
			}
			this.log(`Hub error for command 0x${cmd.toString(16)}: ${names[code] || "code 0x" + code.toString(16)}${extra}`);
		}
	}

	_parseRange(payload) {
		// Ranges are IEEE-754 float32 values; they are kept as their raw Int32 bit pattern
		// (e.g. 1120403456 = 100.0) to stay consistent with the existing LPF2_DEVICE_PROFILES entries.
		if (payload.length < 8) return [0, 0];
		const dv = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
		return [dv.getInt32(0, true), dv.getInt32(4, true)];
	}

	_parseValueFormat(payload) {
			// payload[0] = number of values
			// payload[1] = data type
			// payload[2] = total figures
			// payload[3] = decimals

			const count = payload[0];
			const dataType = payload[1];

			let type = "unknown";
			switch (dataType) {
					case 0x00: type = "Int8"; break;
					case 0x01: type = "Int16"; break;
					case 0x02: type = "Int32"; break;
					case 0x03: type = "Float32"; break;
			}

			return {
					count,
					type,
					figures: payload[2],
					decimals: payload[3]
			};
	}

  _waitForHubType(timeoutMs = 2000) {
		if (LPF2_DEBUG.connect) console.log("[LPF2] Waiting for hub type...");
    return new Promise((resolve, reject) => {
      const start = performance.now();
      const check = () => {
				if (LPF2_DEBUG.connect) console.log("[LPF2] hubType =", this.hubType);
        if (this.hubType != null) {
          this._setHubType(this.hubType);
          resolve();
          return;
        }
        if (performance.now() - start > timeoutMs) {
					console.warn("[LPF2] Hub type timeout");
          reject(new Error("Hub type timeout"));
          return;
        }
        requestAnimationFrame(check);
      };
      check();
    });
  }

	_setHubType(type) {
			// Mario firmware 6.x reports 0x40 (the Boost code): once its sensor ports are seen, it stays a Mario
			if (this._marioType && !MARIO_HUB_TYPES.includes(type)) type = this._marioType;
			this.hubType = type;

			// Fix Boost internal motors misclassified before hubType was known
			// if (type === 0x40) { // Boost Move Hub
			// 		for (const portId of [0, 1]) {
			// 				const info = this.portInfo[portId];
			// 				if (info && info.ioType === 0x27) {
			// 						info.type = "motor";
			// 						this.log(`Corrected Boost internal motor on port ${portId}`);
			// 				}
			// 		}
			// }

			switch (type) {

					// LWP3 System Type and Device Number (hub property 0x0B)
					case 0x20:
							this.namePrefix = "Duplo";  // Duplo Train Base
							break;

					case 0x40:
							this.namePrefix = "Boost";
							break;

					case 0x41:
							this.namePrefix = "City";
							break;

					case 0x42:
							this.namePrefix = "Remote";
							break;

					case 0x43:
							this.namePrefix = "Mario";  // LEGO Super Mario figures
							break;

					case 0x44:
							this.namePrefix = "Luigi";
							break;

					case 0x45:
							this.namePrefix = "Peach";
							break;

					case 0x80:
							this.namePrefix = "Tech";  // Technic Large Hub
							break;

					case 0x82:
							this.namePrefix = "SpkP";  // Spike Prime
							break;

					case 0x81:
							this.namePrefix = "Invent";  // MindstormsInventor Hub
							break;


					case 0x83:
							this.namePrefix = "SpkE";  // Spike Essential
							break;

					case 0x84:
							this.namePrefix = "TechM"; // Technic Move Hub
							break;

					case 0x64:
							this.namePrefix = "Bootloader";
							break;

					default:
							this.namePrefix = "LPF2_";
							break;
			}
	}


  // ---------------- Disconnect ----------------

  async disconnect() {
    this.queueActive = false;
    this.log("Disconnecting...");
    this.setStatus("disconnected", "Disconnecting...");

    this.readingActive = false;

    try {
      await this.commandQueue;
    } catch {}

    // Technic Move Hub: stop the motors and end the session with the LWP3 "Disconnect" hub action
    // before dropping the BLE link. Community drivers report that dropping the link without it can
    // leave the hub refusing drive commands in the next session.
    if (this.hubType === 0x84 && this.char && this.device?.gatt?.connected) {
      try {
        for (const key of ["A", "B", "C"]) {
          const p = this.userPortMap?.[key];
          if (p == null) continue;
          await this.char.writeValue(new Uint8Array([0x07, this.hubId || 0x00, MSG_PORT_OUTPUT_COMMAND, p & 0xFF, 0x10, SUBCMD_START_POWER, 0x00]));
        }
        if (this._drive?.used) { this._drive.speed = 0; await this.char.writeValue(this._driveFrame()); }   // stop the drive channel too
        await this.char.writeValue(new Uint8Array([0x04, this.hubId || 0x00, 0x02, 0x02])); // Hub Action: Disconnect
        await new Promise(r => setTimeout(r, 150));
      } catch (err) {
        this.log(`Hub disconnect action failed: ${err.message || err}`);
      }
    }

    // Handset (88010): after a plain link drop, a quick reconnect (LED still blinking) got no
    // Hub Attached I/O list (no ports, dead buttons). Ending the session with the LWP3
    // "Disconnect" hub action first fixes it (owner, 2026-12-11): the handset drops the link itself.
    // A lost link never comes here: _initializeLPF2 then falls back to the handset's fixed ports.
    if (this.hubType === 0x42 && this.char && this.device?.gatt?.connected) {
      try {
        await this.char.writeValue(new Uint8Array([0x04, this.hubId || 0x00, 0x02, 0x02])); // Hub Action: Disconnect
        this.log("Handset: sent the Disconnect hub action");
        await new Promise(r => setTimeout(r, 150));
      } catch (err) {
        this.log(`Hub disconnect action failed: ${err.message || err}`);
      }
    }

    try {
      if (this.char) {
        this.char.removeEventListener("characteristicvaluechanged", this._notifyBound);
        try { await this.char.stopNotifications(); } catch {}
      }
    } catch {}

    try {
      if (this.device && this.device.gatt.connected) {
        await this.device.gatt.disconnect();
      }
    } catch (err) {
      this.log(`BLE disconnect error: ${err.message || err}`);
    }

    if (this.name) {
      this.manager?._removeDevice?.(this);
      this.name = null;
    }

    // A new driver object may reuse this BluetoothDevice (reconnect): stop listening to it
    if (this._onGattDisc) this.device?.removeEventListener?.("gattserverdisconnected", this._onGattDisc);
    this.device = null;
    this.server = null;
    this.service = null;
    this.char = null;

    //this.setStatus("disconnected", "Disconnected"); // already done in deviceManager (_removeDevice)
    document.dispatchEvent(new Event("serial-disconnected"));
    this.log("Disconnected cleanly.");
  }

  async forceDisconnect() {
    this.queueActive = false;
    this.commandQueue = Promise.resolve();
    this.readingActive = false;

    try {
      if (this.char) {
        this.char.removeEventListener("characteristicvaluechanged", this._notifyBound);
        try { await this.char.stopNotifications(); } catch {}
      }
    } catch {}

    try {
      if (this.device && this.device.gatt.connected) {
        await this.device.gatt.disconnect();
      }
    } catch {}

    if (this.name) {
      this.manager?._removeDevice?.(this);
      this.name = null;
    }

    // A new driver object may reuse this BluetoothDevice (reconnect): stop listening to it
    if (this._onGattDisc) this.device?.removeEventListener?.("gattserverdisconnected", this._onGattDisc);
    this.device = null;
    this.server = null;
    this.service = null;
    this.char = null;
  }

  // ---------------- Notification Handling ----------------

	_onNotification(event) {
		const data = new Uint8Array(event.target.value.buffer);

		if (LPF2_DEBUG.traffic) {
			console.log("[LPF2] Notification:", 
			Array.from(data).map(b => b.toString(16).padStart(2, "0")).join(" ")
		);
		}
		// Append incoming bytes to buffer
		for (let b of data) {
			this._rxBuffer.push(b);
		}

		// Try to extract complete LPF2 frames
		while (this._rxBuffer.length >= 2) {
			const length = this._rxBuffer[0];

			if (this._rxBuffer.length < length) {
				break;
			}

			const frame = this._rxBuffer.slice(0, length);
			this._rxBuffer = this._rxBuffer.slice(length);

			if (LPF2_DEBUG.traffic) {
				console.log("[LPF2] Frame:", 
					Array.from(frame).map(b => b.toString(16).padStart(2, "0")).join(" ")
				);
			}

			this._handleMessage(new Uint8Array(frame));
		}
	}

  _handleMessage(msg) {
    const len = msg[0];
    if (len < 3) return;
    const hubId = msg[1];
    const type = msg[2]

		if (LPF2_DEBUG.traffic) {
			console.log(`[LPF2] Message type 0x${type.toString(16)}:`,
				Array.from(msg).map(b => b.toString(16).padStart(2, "0")).join(" ")
			);
		}

		this.hubId = hubId;

    switch (type) {
      case 0x01: // Hub Properties
				if (LPF2_DEBUG.traffic) console.log("[LPF2] → Hub Properties");
        this._handleHubProperties(msg);
        break;
      case 0x04: // Hub Attached I/O
				if (LPF2_DEBUG.traffic) {
					console.log("[LPF2] → Hub Attached I/O");
				}
        this._handleHubAttachedIO(msg);
        break;
			case 0x02: { // Hub Action sent by the hub (LWP3: 0x30 will switch off, 0x31 will disconnect, 0x32 boot mode)
				const a = msg[3];
				const what = { 0x30: "will switch off", 0x31: "will disconnect", 0x32: "will go into boot mode" }[a] || `action 0x${a?.toString(16)}`;
				this.log(`Hub says: ${what}`);
				break;
			}
			case 0x05: // Generic error message
						this._handleHubError(msg);
						break;

				case 0x43: // Port Information
					this._handlePortInformation(msg);
					break;
			
			case 0x44: { // Port Mode Information
					const port = msg[3];
					const mode = msg[4];
					const infoType = msg[5];
					const payload = msg.slice(6);
					this._handlePortModeInfo(port, mode, infoType, payload);
					break;
			}
			case 0x45: // Port Value Single
				if (LPF2_DEBUG.traffic) {
					console.log("[LPF2] → Port Value Single");
				}
        this._handlePortValueSingle(msg);
        break;
      case 0x46: // Port Value Combined
				if (LPF2_DEBUG.traffic) {
					console.log("[LPF2] → Port Value Combined");
				}
        this._handlePortValueCombined(msg);
        break;

				case 0x82: {
						// Minimum length = 5
						const count = (msg.length - 3) / 2;

						for (let i = 0; i < count; i++) {
								const port = msg[3 + i*2];
								const status = msg[4 + i*2];

								const info = this._portRec(port);   // a sync port too
								if (!info) continue;

								// Save the full bitfield
								info.cmdFbkSts = status;
						}
						break;
				}

      default:
				if (LPF2_DEBUG.traffic) {
					console.log("[LPF2] → Unknown message type");
				}
        break;
    }
  }

	_handleHubProperties(msg) {
		const property = msg[3];
		const op = msg[4];

		if (LPF2_DEBUG.traffic) {
			console.log("[LPF2] Hub Properties:",
				"property=0x" + property.toString(16),
				"op=0x" + op.toString(16),
				"len=" + msg.length
			);
		}
		
		if (property === 0x01 && op === 0x06) {
			// Advertising name update: [len][hub][0x01][0x01][0x06][ascii name...]
			this.hubName = String.fromCharCode(...msg.slice(5)).replace(/\0+$/, "");
			if (LPF2_DEBUG.connect) console.log(`[LPF2] Hub name = "${this.hubName}"`);
			return;
		}

		if ((property === 0x03 || property === 0x04) && op === 0x06 && msg.length >= 9) {
			// FW / HW version: [len][hub][0x01][0x03|0x04][0x06][Int32 LE]
			const v = (msg[5] | (msg[6] << 8) | (msg[7] << 16) | (msg[8] << 24)) >>> 0;
			const txt = LegoLPF2.versionText(v);
			if (property === 0x03) this.fwVersion = txt; else this.hwVersion = txt;
			if (!this._holdVersionLog) this.log(`${property === 0x03 ? "Firmware" : "Hardware"} ${txt}`);
			return;
		}

		if (property === 0x02 && op === 0x06) {
			// Hub button update: [len][hub][0x01][0x02][0x06][0|1]  (green button on the Handset)
			this._setButtonState("GREEN", (msg[5] | 0) !== 0);
			return;
		}

		if (property === 0x06 && op === 0x06 && msg.length >= 6) { this.batteryPct = msg[5]; return; }   // battery % (Mario keep-alive)

		if (property === 0x0B) {
			// Format A (Spike/Technic): len >= 6, hubType in msg[5]
			if (msg.length >= 6) {
				if (LPF2_DEBUG.traffic) {
					console.log("[LPF2] Hub Type (Format A):", msg[5]);
				}
				this._setHubType(msg[5]);
				return;
			}

			// Format B (Boost/PoweredUp): hubType is op byte.
			// op 0x06 means "Update" (not a hub type), so ignore it.
			if (op === 0x06) return;
			if (LPF2_DEBUG.traffic) {
				console.log("[LPF2] Hub Type (Format B):", op);
			}
			this._setHubType(op);
		}
	}

  _handleHubAttachedIO(msg) {
    // [len][hubId][0x04][portId][event][ioTypeL][ioTypeH][...]
    const portId = msg[3];
    const event = msg[4];
		const ioType = msg[5];

    if (event === 0x01) {
      const ioType = msg[5] | (msg[6] << 8);
      this._registerPort(portId, ioType);
			if (ioType === 0x49 || ioType === 0x4A) this._checkMarioFigure();   // barcode / pants sensor = a Mario figure
			delete this._ledMode[portId];   // a re-attached LED starts in its default mode
			// Ask for MODE INFO (info type 0x01): total mode count + input/output masks
				this._pendingPortInfo++;
			this._write(new Uint8Array([
					0x05, this.hubId, 0x21, portId, 0x01
			]));
			// Reported after the connect-time subscriptions (STEP 3): subscribe it now, or its values
			// (handset buttons, a sensor plugged in later) never arrive
			if (this._inputSetupDone) {
				this._autoSubscribePort(portId)
					.then(done => { if (done) this.log(`Port ${portId} (ioType ${ioType}) attached after setup: subscribed`); })
					.catch(e => this.log(`Port ${portId}: subscribe failed: ${e?.message || e}`));
			}

    } else if (event === 0x00) {
			// A detached sync port, or a member of one (the hub drops the sync port too)
			for (const v of Object.keys(this._virtualPorts || {})) {
				const rec = this._virtualPorts[v];
				if (Number(v) === portId || rec.parts?.includes(portId)) {
					delete this._virtualPorts[v];
					this.log(`Sync port ${v} detached (port ${portId} detached)`);
				}
			}
      delete this.portInfo[portId];
      delete this.portValues[portId];
      delete this._valueModeOf[portId];
      delete this.lastInputState[portId];
      delete this.countOn[portId];
      delete this.rot[portId];
			delete 	this.activeMode[portId];
    }

		// Sync (virtual) port: [len][hub][0x04][vport][0x02][ioTypeL][ioTypeH][portA][portB].
		// Boost announces its own; Technic / City hubs after a Virtual Port Setup (createSyncPort).
		if (event === 0x02) {
				this.log("RX sync port attach: " + Array.from(msg).map(b => b.toString(16).padStart(2, "0")).join(" "));
				const parts = msg.length >= 9 ? [msg[7], msg[8]] : null;
				(this._virtualPorts ||= {})[portId] = { parts, ioType: msg[5] | (msg[6] << 8), cmdFbkSts: 0 };
		}

		// ⭐ FIX: rebuild port map dynamically
    this._buildPortMap();

		if (event === 0x02) {
				const name = Object.keys(this.userPortMap).find(k => this.userPortMap[k] === portId);
				this.log(`Sync port ${name || portId} attached`);
		}
		
		// Optionally re-log:
		// this.log("Ports detected: " + JSON.stringify(this.portInfo));
  }

	_registerPort(portId, ioType) {
			let type = "unknown";

			switch (ioType) {

					// ------------------------------------------------------------
					// Simple / Legacy Motors (Direct Power)
					// These do not support speed/degree commands; they use 0x51.
					// ------------------------------------------------------------
					case 0x0001: // Simple Medium Motor (88008)
							type = "motorSimple";
							break;

					case 0x0002: // Train Motor (88011)
							type = "motorSimple"; // also no tacho
							break;


					// ------------------------------------------------------------
					// Classic LPF2 Linear Motors (with tacho)
					// ------------------------------------------------------------
					// case 0x0015: // Medium Linear Motor
					// case 0x0016: // Large Linear Motor
					// 		type = "motorTacho";
					// 		break;


					// ------------------------------------------------------------
					// Modern Tacho Motors (Technic, SPIKE, Inventor)
					// These support StartSpeed (0x07) and MoveForDegrees (0x0B).
					// ------------------------------------------------------------
					case 0x002E: // 46 Technic Large Motor (88013)
					case 0x002F: // 47 Technic XL Motor (88014)
					case 0x0030: // 48 SPIKE Prime Medium Motor
					case 0x0031: // 49 SPIKE Prime Large Motor
					case 0x0041: // 65 Technic Small Angular Motor
					case 0x004B: // 75 Technic Medium Angular Motor, gray
					case 0x004C: // 76 Technic Large Angular motor, gray
					case 0x0056: // 86 Technic Move Hub 88019 Integrated Motor A/B
					case 0x0057: // 87 Technic Move Hub 88019 Integrated Motor C
							type = "motorTacho";
							break;


					// ------------------------------------------------------------
					// LWP3 r17 — Tacho Motor Definitions
					// 0x26 = External Motor with Tacho
					// 0x27 = Internal Motor with Tacho
					// ------------------------------------------------------------
					case 0x0026: // 38 External Tacho Motor
					case 0x0027: // 39 Internal Tacho Motor (Boost internal motors)
							type = "motorTacho";
							break;


					// ------------------------------------------------------------
					// Sensors & Accessories
					// ------------------------------------------------------------

					case 0x0005: // Button
							type = "button";
							break;

					case 0x0008: // LED Light (88005)
					case 0x0058: // 88 Technic Move Hub (88019) 6-LED Head/Tail Lights (Port 3)
							type = "light";
							break;

					case 0x0014: // 20 Powered Up Hub battery voltage
							type = "volt";
							break;

					case 0x0015: // 21 Powered Up Hub battery current
							type = "current";
							break;

					case 0x0016: // 22 Powered Up Hub piezo tone
							type = "sound";
							break;

					case 0x0017: // 23 Powered Up Hub indicator light
							type = "rgb";
							break;

					case 0x0022: // 34 WeDo 2.0 Tilt Sensor
							type = "tilt";
							break;

					case 0x0023: // 35 WeDo 2.0 Motion Sensor
							type = "distance";
							break;

					case 0x0024: // 36 WeDo 2.0 generic device
							type = "distance";
							break;

					case 0x0025: // 37 BOOST Color and Distance Sensor
							type = "colorDistance";
							break;

					case 0x0028: // 40 BOOST Move Hub built-in accelerometer (tilt sensor)
							type = "tiltMulti";
							break;


					// ------------------------------------------------------------
					// Modern Spike / Inventor Sensors
					// ------------------------------------------------------------
					case 0x003D: // 61 Spike Color Sensor
							type = "color";
							break;

					case 0x003E: // 62 Spike Ultrasonic Distance Sensor
							type = "distance";
							break;

					case 0x003F: // 63 Spike Force Sensor (Touch)
							type = "force";
							break;

					case 0x0040: // 64 Matrix Display (3x3 or 5x5)
							type = "matrix";
							break;


					// ------------------------------------------------------------
					// Internal Virtual Hub Ports
					// ------------------------------------------------------------
					case 0x0036: // 54 Powered Up hub IMU gesture
							type = "gesture";
							break;
					case 0x0037: // 55 Powered Up Handset Buttons
							type = "buttons";
							break;
					case 0x0038: // 56 Powered Up hub Bluetooth RSSI
							type = "rssi";
							break;
					case 0x0039: // 57 Powered Up hub IMU accelerometer
							type = "accelerometer";
							break;

					case 0x003A: // 58 Powered Up hub IMU gyro
							type = "gyro";
							break;

					case 0x003B: // 59 Powered Up hub IMU position
							type = "position";
							break;

					case 0x003C: // 60 Powered Up hub IMU temperature
							type = "temperature";
							break;

					// ------------------------------------------------------------
					// LEGO Super Mario / Luigi / Peach (decoded by _handleMarioValue)
					// ------------------------------------------------------------
					case 0x0046: // 70 game state / events (CHAL, VERS, EVENTS, DEBUG): not decoded yet
							type = "marioGame";
							break;
					case 0x0047: // 71 accelerometer: mode 0 RAW (3 x 8 bit), mode 1 GEST (2 x 16 bit)
							type = "marioAccel";
							break;
					case 0x0049: // 73 barcode / colour sensor: mode 0 TAG (2 x 16 bit), mode 1 RGB (3 x 8 bit)
							type = "marioTag";
							break;
					case 0x004A: // 74 pants: mode 0 PANT (1 x 8 bit, 6-bit code)
							type = "marioPants";
							break;
					case 0x0055: // 85 unknown (FS Code / Events; firmware 6.5: Events only): not decoded yet
							type = "marioP4";
							break;
					case 0x0060: // 96 Telemetry (16 x 8 bit, port 7, firmware 6.5): not decoded yet
							type = "marioTelemetry";
							break;

					default:
							break;
			}

			this.portInfo[portId] = { ioType, type };
			this.portInfo[portId].cmdFbkSts = 0; // for motors, tracks whether command feedback
	}

	_handlePortValueSingle(msg) {
			const port = msg[3];
			const payload = msg.subarray(4);

			const info = this.portInfo[port];
			if (!info) return;

			// Handset buttons: decode the key code directly so it works even before the
				// ioType 55 profile has been learned/pasted. Mode 0 = key code (Int8).
				if (info.type === "buttons" && msg.length >= 5 && (this.activeMode[port] ?? 0) === 0) {
					this._handleHandsetKey(port, (msg[4] << 24) >> 24);
				}

				// Mario / Luigi / Peach sensors: decoded from the raw bytes (no mode table needed)
				if (info.type === "marioAccel" || info.type === "marioTag" || info.type === "marioPants") {
					this._handleMarioValue(info.type, payload);
				}

				// No active mode yet → ignore early values
			const mode = this.activeMode[port];
			if (mode == null) return;

			// Mode table not ready yet
			if (!info.modes) return;

			const modeInfo = info.modes[mode];
			if (!modeInfo) return;

			const vf = modeInfo.valueFormat;
			if (!vf) return;

			const values = [];
			let offset = 0;

			// Ensure payload is long enough for expected data
			const bytesNeeded =
					vf.count *
					(vf.type === "Int8" ? 1 :
					vf.type === "Int16" ? 2 :
					vf.type === "Int32" ? 4 :
					vf.type === "Float32" ? 4 : 0);

			if (payload.length < bytesNeeded) {
					// Ignore incomplete early messages
					return;
			}

			for (let i = 0; i < vf.count; i++) {
					let v = 0;

					switch (vf.type) {
							case "Int8":
									v = (payload[offset] << 24) >> 24;
									offset += 1;
									break;

							case "Int16":
									v = (payload[offset] | (payload[offset+1] << 8));
									if (v & 0x8000) v |= 0xFFFF0000;
									offset += 2;
									break;

							case "Int32":
									v = (payload[offset] |
											(payload[offset+1] << 8) |
											(payload[offset+2] << 16) |
											(payload[offset+3] << 24));
									offset += 4;
									break;

							case "Float32":
									v = new DataView(payload.buffer, payload.byteOffset + offset, 4)
													.getFloat32(0, true);
									offset += 4;
									break;

							default:
									return; // unknown type
					}

					values.push(v);
			}

			// Store parsed values
			this.portValues[port] = (vf.count === 1 ? values[0] : values);

			// Remember that a real value arrived in this mode and wake up anyone waiting for it
			this._valueModeOf[port] = mode;
			(this._valueAt ||= {})[port] = performance.now();
			if (info.ioType === 93) this._looksLive(93, this.portValues[port]);   // records that the IMU is awake
			const waiting = this._valueWaiters[port];
			if (waiting && waiting.length) {
				this._valueWaiters[port] = [];
				for (const wake of waiting) wake();
			}

			// Motor encoder convenience
			if (info.type === "motorTacho" && vf.type === "Int32") {
					this.rot[port] = values[0];
			}
	}

  _handlePortValueCombined(msg) {
    // [len][hub][0x46][port][Mode/DataSet bit pointer u16, HIGH byte first][values of the entries whose bit is set, in order]
    // (Mario fw 6.5: all 5 entries = 00 1f; read little-endian it gave 0x1f00 and nothing was decoded)
    if (msg.length < 6) return;
    const port = msg[3];
    const c = this._marioCombo?.[port];
    if (!c) return;
    this._marioComboDecode(c, (msg[4] << 8) | msg[5], msg.subarray(6));
  }

  _booleanFromValue(portId, value) {
    const info = this.portInfo[portId];
    if (!info) return !!value;
    switch (info.type) {
      case "tilt":
      case "tiltMulti":
      case "distance":
      case "colorDistance":
      case "force":
        return value > 0;
      default:
        return !!value;
    }
  }

	// =====================================================================
	//  Sync ports (LWP3 virtual ports): two motor ports driven by one command.
	//  Boost makes AB / CD itself. The Technic Hub does not: createSyncPort (Virtual Port Setup 0x61)
	//  makes any pair there with 2 identical motors (AB, AC: owner OK); mixed motors: the hub answers
	//  "command not recognized".
	//  City hub / Technic Move hub: AB.
	//  The 1-motor commands work on a sync port (both motors get the same value); the tank
	//  methods (motorSpeed2...) use the 2-motor sub-commands to give each motor its own value.
	// =====================================================================

	// The sync pairs this hub can make (Boost: none, it makes its own)
	_syncPairsAllowed() {
		switch (this.hubType) {
			case 0x80: return ["AB", "AC", "AD", "BC", "BD", "CD"];
			case 0x41: return ["AB"];
			case 0x84: return ["AB"];
			default:   return [];
		}
	}

	_isVirtual(p) {
		return !!this._virtualPorts?.[p];
	}

	// Port record of a real or a sync port (command feedback is kept there)
	_portRec(p) {
		return this.portInfo?.[p] || this._virtualPorts?.[p];
	}

	// The sync port joining real ports a and b (any order), or null
	_syncPortOf(a, b) {
		for (const [v, rec] of Object.entries(this._virtualPorts || {})) {
			const parts = rec.parts || [];
			if ((parts[0] === a && parts[1] === b) || (parts[0] === b && parts[1] === a)) return Number(v);
		}
		return null;
	}

	_isMotorPort(p) {
		const t = this.portInfo?.[p]?.type;
		return t === "motorTacho" || t === "motorSimple";
	}

	// "ab" / "BA" -> "AB" (letters in order), or null when it is not a pair of port letters
	_syncPairName(name) {
		const s = String(name ?? "").trim().toUpperCase();
		if (!/^[A-F]{2}$/.test(s) || s[0] === s[1]) return null;
		return s[0] < s[1] ? s : s[1] + s[0];
	}

	// stoppable: STOP ends the wait (not at connect: stopRequested may still be set from an older run)
	_waitUntil(test, timeoutMs, stoppable = true) {
		return new Promise(resolve => {
			const t0 = performance.now();
			const check = () => {
				if (test()) return resolve(true);
				if (!this.char || (stoppable && window.stopRequested) || performance.now() - t0 > timeoutMs) return resolve(false);
				setTimeout(check, 20);
			};
			check();
		});
	}

	/**
	 * Make a sync port of two motor ports ("AB", "AC"... on the Technic Hub; "AB" on the City and Move hubs).
	 * A sync port that uses one of these ports is removed first (making AC drops AB and CD).
	 * Both ports need a motor (with or without tacho). Returns the sync port id.
	 */
	async createSyncPort(pairName) {
		if (!this.char) throw new Error("LPF2 not connected");
		const pair = this._syncPairName(pairName);
		if (!pair) throw new Error(`Sync port: "${pairName}" is not a pair of ports (AB, CD...)`);

		const known = this.userPortMap?.[pair];
		if (known != null && this._isVirtual(known)) return known;

		const allowed = this._syncPairsAllowed();
		if (this.hubType === 0x40) {
			if (known != null) return known;   // Boost: its own AB / CD
			throw new Error(`Sync port ${pair} is not available on the Boost hub (only AB and CD, made by the hub)`);
		}
		if (!allowed.includes(pair)) {
			throw new Error(allowed.length
				? `Sync port ${pair} is not available on this hub (only ${allowed.join(", ")})`
				: "Sync ports are not available on this hub");
		}

		const a = this.userPortMap?.[pair[0]];
		const b = this.userPortMap?.[pair[1]];
		if (a == null || b == null || !this._isMotorPort(a) || !this._isMotorPort(b)) {
			throw new Error(`Sync port ${pair} needs a motor on ${pair[0]} and ${pair[1]}`);
		}

		const hubId = this.hubId || 0x00;

		// A port can be in one sync port only: remove the ones that use a or b
		for (const [v, rec] of Object.entries(this._virtualPorts || {})) {
			if (!rec.parts?.some(p => p === a || p === b)) continue;
			const vp = Number(v);
			this.log(`TX sync port remove: 05 ${hubId.toString(16).padStart(2, "0")} 61 00 ${vp.toString(16)}`);
			await this._write(new Uint8Array([0x05, hubId, 0x61, 0x00, vp]));   // Virtual Port Setup: disconnect
			if (!await this._waitUntil(() => !this._virtualPorts?.[vp], 1000)) {
				// the hub did not report it: forget it anyway, it is being replaced
				delete this._virtualPorts[vp];
				this._buildPortMap();
			}
		}

		this.log(`TX sync port ${pair}: 06 ${hubId.toString(16).padStart(2, "0")} 61 01 ${a.toString(16).padStart(2, "0")} ${b.toString(16).padStart(2, "0")}` +
			` (motor types ${this.portInfo[a]?.ioType} / ${this.portInfo[b]?.ioType})`);
		this._syncSetupError = null;
		await this._write(new Uint8Array([0x06, hubId, 0x61, 0x01, a & 0xFF, b & 0xFF]));   // Virtual Port Setup: connect
		const ok = await this._waitUntil(() => this._syncPortOf(a, b) != null || this._syncSetupError, 1000);
		const v = this._syncPortOf(a, b);
		if (!ok || v == null) {
			if (this._syncSetupError) {
				throw new Error(`Sync port ${pair} refused by the hub (${this._syncSetupError}): ` +
					`the 2 motors must be identical (motor types ${this.portInfo[a]?.ioType} / ${this.portInfo[b]?.ioType})`);
			}
			if (window.stopRequested) throw new Error("Stopped");
			throw new Error(`Sync port ${pair} was not created (the hub did not answer)`);
		}

		this.log(`Sync port ${pair} created`);
		return v;
	}

	_findMode(port, keywords) {
			const info = this.portInfo[port];
			if (!info || !info.modes) return 0;

			const modes = info.modes;

			// 1. Prefer RELATIVE position (POS)
			for (const mode in modes) {
					const name = modes[mode].name?.toLowerCase() ?? "";
					if (name === "pos") return Number(mode);
			}

			// 2. Then absolute position (APOS)
			for (const mode in modes) {
					const name = modes[mode].name?.toLowerCase() ?? "";
					if (name === "apos") return Number(mode);
			}

			// 3. Then speed
			for (const mode in modes) {
					const name = modes[mode].name?.toLowerCase() ?? "";
					if (name === "speed") return Number(mode);
			}

			// 4. Fallback: keyword search
			for (const mode in modes) {
					const name = modes[mode].name?.toLowerCase() ?? "";
					for (const key of keywords) {
							if (name.includes(key)) {
									return Number(mode);
							}
					}
			}

			return 0;
	}

	_decodeString(bytes) {
			return String.fromCharCode(...bytes).replace(/\0/g, "");
	}


  // ---------------- Public API: Inputs ----------------

	_getDefaultMode(port) {
			const info = this.portInfo[port];
			if (!info) return 0;

			const t = info.type;
			return this.defaultSensorModes[t] ?? 0;
	}

	async _ensureMode(port, desiredMode) {
			const current = this.activeMode[port];

			if (current === desiredMode) {
					return;
			}

			await this._setInputFormat(port, desiredMode, 1, 1);

			// Give hub time to switch modes
			await new Promise(r => setTimeout(r, 20));
	}

	/**
	 * Does a reading look like real sensor data? A stuck/idle IMU reports all zeros.
	 * ioType 93 (Technic Move hub orientation) is a unit quaternion scaled by 1000: 4 values whose
	 * length stays at ~1000 (measured 999.0 .. 1000.1 over 236 real frames). Other types: accepted as is.
	 */
	_looksLive(ioType, value) {
		if (ioType === 93) {
			if (!Array.isArray(value) || value.length !== 4) return false;
			const ok = Math.abs(Math.hypot(value[0], value[1], value[2], value[3]) - 1000) <= 100;
			if (ok) this._imuLive = true;
			return ok;
		}
		// Tilt (ioType 59) is computed by the same IMU: all zeros while the IMU sleeps. Only believe zeros
		// once the orientation port has proven the IMU is awake (a flat hub is then genuinely 0,0,0).
		if (ioType === 59 && Array.isArray(value) && value.every(v => v === 0)) return !!this._imuLive;
		return true;
	}

	/**
	 * Read a sensor value that really came from the hub, and only a value that arrived AFTER this call
	 * started (never the last cached one: a frozen sensor must produce an error, not an old number).
	 * Subscribes once if needed, then asks the hub for the current value (read-only request) every
	 * pollMs until a plausible fresh frame arrives. Fails (console error, and an exception unless
	 * LPF2_SENSOR.throwOnTimeout is false) after LPF2_SENSOR.timeoutMs.
	 */
	async _readSensor(port, mode, label = "sensor", opts = {}) {
		const cfg = { ...LPF2_SENSOR, ...opts };
		const t0 = performance.now();
		const left = () => cfg.timeoutMs - (performance.now() - t0);
		const since = () => Math.round((performance.now() - (this._connectedAt ?? t0)) / 1000);

		const fail = (why) => {
			const text = `${label}: no value from port ${port} (${why}) after ${Math.round(performance.now() - t0)} ms (${since()} s since connect)`;
			console.error(`[LPF2] ${text}`);
			this.log(text);
			if (cfg.throwOnTimeout) throw new Error(text);
			return undefined;
		};

		const info = this.portInfo[port];
		if (!info) return fail("port not attached");

		// Values are silently dropped until the mode table (value format) is known
		while (!this.portInfo[port]?.modes?.[mode]?.valueFormat) {
			if (!this.portInfo[port]) return fail("port detached");
			if (left() <= 0) return fail("mode information not available yet");
			await _sleep(50);
		}

		const ioType = info.ioType;
		// A frame newer than `t` that looks like real data?
		const freshSince = (t) => (this._valueAt?.[port] ?? 0) >= t && this._valueModeOf[port] === mode &&
			this.portValues[port] !== undefined && this._looksLive(ioType, this.portValues[port]);

		const TIMED_OUT = Symbol("timed out");
		const bounded = (promise) => new Promise((resolve, reject) => {
			const timer = setTimeout(() => resolve(TIMED_OUT), Math.max(0, left()));
			promise.then(v => { clearTimeout(timer); resolve(v); }, e => { clearTimeout(timer); reject(e); });
		});
		const ask = () => this._write(new Uint8Array([0x05, this.hubId || 0x00, 0x21, port, 0x00])); // Port Information Request: Port Value

		// Subscribe once (no-op for the hub if it already is subscribed to this mode)
		try {
			if (this._valueModeOf[port] !== mode || this.activeMode[port] !== mode) {
				if (await bounded(this._setInputFormat(port, mode, 1, 1, { wait: true })) === TIMED_OUT) return fail("the Bluetooth write queue is busy");
			}
		} catch (err) { this.log(`${label}: subscribe failed: ${err?.message || err}`); }

		let asked = 0, lastFrame = 0;
		for (;;) {
			if (!this.char) return fail("hub disconnected");
			if (left() <= 0) break;
			const tAsk = performance.now();
			try { if (await bounded(ask()) === TIMED_OUT) return fail("the Bluetooth write queue is busy"); asked++; }
			catch (err) { this.log(`${label}: value request failed: ${err?.message || err}`); }
			// wait for a frame newer than this request
			const until = tAsk + (asked === 1 ? cfg.firstWaitMs : cfg.pollMs);
			while (performance.now() < until && left() > 0) {
				if (freshSince(tAsk)) {
					this.log(`${label}: value ${JSON.stringify(this.portValues[port])} arrived after ${Math.round(performance.now() - t0)} ms (${since()} s since connect)`);
					return this.portValues[port];
				}
				await _sleep(15);
			}
		}
		const got = (this._valueAt?.[port] ?? 0) >= t0 && this._valueModeOf[port] === mode ? this.portValues[port] : undefined;
		if (got !== undefined) return fail(`the hub only returns invalid data ${JSON.stringify(got)} (its IMU is probably still asleep)`);
		return fail("the hub did not send a fresh value: its sensor stream looks frozen");
	}

	async getDistance(portName) {
			const port = this._resolveInputPort(portName);

			const mode = this._findMode(port, ["prox", "distance", "dist", "range", "distl"]);
			await this._ensureMode(port, mode);

			return this.portValues[port] ?? 0;
	}

	async getColor(portName) {
			const port = this._resolveInputPort(portName);

			const mode = this._findMode(port, ["color"]);
			await this._ensureMode(port, mode);

			return this.portValues[port] ?? 0;
	}

	async getTilt(portName) {
			const port = this._resolveInputPort(portName);

			const mode = this._findMode(port, ["tilt", "angle","lpf2-angle"]);

			const value = await this._readSensor(port, mode, "getTilt");
			return value ?? [0,0];
	}

	async getIMU(portName) {
			const port = this._resolveInputPort(portName);

			const mode = this._findMode(port, ["acc", "gyro", "imu"]);

			const value = await this._readSensor(port, mode, "getIMU");
			return value ?? [0,0,0];
	}

	async getForce(portName) {
			const port = this._resolveInputPort(portName);

			const mode = this._findMode(port, ["force", "press", "touch"]);
			await this._ensureMode(port, mode);

			return this.portValues[port] ?? 0;
	}

	async getRot(portName) {
			const port = this._resolveInputPort(portName);

			// Prefer RELATIVE position
			const mode = this._findMode(port, ["pos", "angle", "rot"]);
			await this._ensureMode(port, mode);

			return this.rot[port] ?? 0;
	}


	getRaw(portName) {
			const port = this._resolveInputPort(portName);
			return this.portValues[port];
	}

	getMode(portName) {
			const port = this._resolveInputPort(portName);
			return this.activeMode[port];
	}

	getModeInfo(portName, mode) {
			const port = this._resolveInputPort(portName);
			return this.portInfo[port]?.modes?.[mode] ?? null;
	}

	getValueFormat(portName, mode) {
			const port = this._resolveInputPort(portName);
			return this.portInfo[port]?.modes?.[mode]?.valueFormat ?? null;
	}

	async setSensorMode(portName, mode) {
			const port = this._resolveInputPort(portName);
			await this._setInputFormat(port, mode, 1, 1);
	}

	// =====================================================================
	//  LEGO Super Mario / Luigi / Peach (hub types 0x43 / 0x44 / 0x45)
	//  Sources: github.com/bricklife/LEGO-Mario-Reveng, node-poweredup.
	//  IMU   port (ioType 0x47): mode 0 RAW = x, y, z (signed bytes, to check), mode 1 GEST = 2 x 16 bit (codes unknown)
	//  TAG   port (ioType 0x49): mode 0 TAG = [barcode u16][colour u16] (0xFFFF = none), mode 1 RGB = r, g, b (unsigned)
	//  PANTS port (ioType 0x4A): mode 0 = pants code (6 bits)
	//  Frames are decoded from the raw bytes by their length (RAW / RGB: 3 bytes, GEST / TAG: 4), so no mode
	//  table is needed and a frame of the old mode arriving just after a mode change still lands in the right slot.
	//  One mode per port at a time: reading RGB switches the TAG port to RGB (no barcodes meanwhile), reading
	//  a barcode / colour switches it back; the same for accel / gesture. Connect subscribes mode 0 of each.
	// =====================================================================

	/**
	 * A barcode (0x49) or pants (0x4A) sensor was attached: this hub is a Mario figure, whatever hub type it
	 * reported (firmware 6.5.03 answers 0x40, the Boost code, to the System Type property). Luigi / Peach are
	 * told apart by the BLE name only ("Luigi xxxx"; a renamed figure counts as Mario: same sensors anyway).
	 */
	_checkMarioFigure() {
		if (MARIO_HUB_TYPES.includes(this.hubType)) return;
		const n = String(this.hubName || this.device?.name || "").toLowerCase();
		const t = n.includes("luigi") ? 0x44 : n.includes("peach") ? 0x45 : 0x43;
		const was = this.hubType;
		this._marioType = t;
		this._setHubType(t);
		this.log(`Mario sensors found: handled as ${this.namePrefix}` +
			(was != null ? ` (the hub reported type 0x${was.toString(16)})` : ""));
		this._startMarioKeepAlive();
	}

	/** Battery level request every LPF2_MARIO.keepAliveMs while connected; stops by itself after a disconnect */
	_startMarioKeepAlive() {
		if (this._marioKeepAlive || !(LPF2_MARIO.keepAliveMs > 0)) return;
		const t0 = Date.now();
		const name = this.name;   // cleared when the device is removed
		this._marioKeepAlive = setInterval(() => {
			if (!this.queueActive || !this.device?.gatt?.connected) {
				clearInterval(this._marioKeepAlive);
				this._marioKeepAlive = null;
				console.log(`[${name}] Mario link ended after ${Math.round((Date.now() - t0) / 1000)} s, last battery ${this.batteryPct ?? "?"} %`);
				return;
			}
			this._write(new Uint8Array([0x05, 0x00, 0x01, 0x06, 0x05])).catch(() => {});
		}, LPF2_MARIO.keepAliveMs);
	}

	_marioState() {
		return (this._mario ||= {
			accel: [0, 0, 0], gesture: [0, 0], gestureSeen: 0, barcode: 0, color: 0, rgb: [0, 0, 0], pants: 0,
			lastBarcode: 0, newBarcode: false, at: {},
			tagResync: true   // the next TAG frame only sets the state (no "new barcode"): first frame, or after RGB
		});
	}

	_handleMarioValue(type, p) {
		const s = this._marioState();
		const now = performance.now();
		const u16 = (i) => p[i] | (p[i + 1] << 8);
		const i8 = (b) => (b << 24) >> 24;
		const log = (text) => { if (LPF2_MARIO.logChanges) console.log(`[${this.name || this.namePrefix}] Mario ${text}`); };

		if (type === "marioAccel") {
			if (p.length === 3) {
				s.accel = [i8(p[0]), i8(p[1]), i8(p[2])];
				s.at.accel = now;
			} else if (p.length >= 4) {
				const g = [u16(0), u16(2)];
				if (g[0] !== s.gesture[0] || g[1] !== s.gesture[1]) log(`gesture ${g[0]} ${g[1]} (0x${g[0].toString(16)} 0x${g[1].toString(16)})`);
				s.gesture = g;
				// A gesture frame lasts ~60 ms: keep it until the program reads it. gestureSeen = all bits since the
				// last number read; gestureEv = one flag per gesture, each cleared by its own "seen?" read.
				s.gestureSeen |= g[0];
				const ev = (s.gestureEv ||= {});
				for (let bit = 1; bit <= 0x8000; bit <<= 1) if (g[0] & bit) ev[bit] = true;
				if ((g[0] & 0x100) && !(g[0] & 0x2000)) ev.LEFT = true;   // owner: 0x100 = turn left,
				if (g[0] & 0x2000) ev.RIGHT = true;                         // 0x2000 (with 0x100: 0x2100) = turn right
				s.at.gesture = now;
			}
		} else if (type === "marioTag") {
			if (p.length === 3) {
				s.rgb = [p[0], p[1], p[2]];
				s.at.rgb = now;
			} else if (p.length >= 4) {
				const bc = u16(0), col = u16(2);
				const barcode = bc === 0xFFFF ? 0 : bc;
				const color = col === 0xFFFF ? 0 : col;
				// "colour was X?": set once each time the colour changes to X (not on the first frame after a mode switch)
				if (color && color !== s.color && !s.tagResync) (s.colorNew ||= {})[color] = true;
				if (barcode && barcode !== s.barcode) {
					s.lastBarcode = barcode;
					if (!s.tagResync) s.newBarcode = true;
					log(`barcode ${barcode} (0x${barcode.toString(16)})`);
				}
				s.tagResync = false;
				if (color !== s.color) log(`colour ${color} (0x${color.toString(16)})`);
				s.barcode = barcode;
				s.color = color;
				s.at.tag = now;
			}
		} else if (type === "marioPants" && p.length >= 1) {
			if (p[0] !== s.pants) log(`pants ${p[0]} (0x${p[0].toString(16)})`);
			s.pants = p[0];
			s.at.pants = now;
		}
	}

	/**
	 * LWP3 combined mode (trial): both modes of the IMU port (RAW x, y, z + gesture) or of the TAG port
	 * (barcode, colour + R, G, B) in one stream, so no mode switch is needed. Lock (0x42 sub 0x02), each mode
	 * set with 0x41, the list of mode / dataset entries (0x42 sub 0x01, combination 0), unlock + start
	 * (0x42 sub 0x03). Values come as Port Value Combined (0x46). No frame within 1.5 s -> one mode at a time.
	 */
	async _marioCombine(port) {
		const info = this.portInfo[port];
		const accel = info?.type === "marioAccel";
		const groups = accel ? [{ mode: 0, n: 3, size: 1 }, { mode: 1, n: 2, size: 2 }]
		                     : [{ mode: 0, n: 2, size: 2 }, { mode: 1, n: 3, size: 1 }];
		const entries = [];
		groups.forEach((g, gi) => { for (let ds = 0; ds < g.n; ds++) entries.push({ g: gi, ds, size: g.size }); });
		const c = { type: info.type, entries, bytes: entries.map(e => new Uint8Array(e.size)), frames: 0, active: false };
		const h = this.hubId || 0x00;
		(this._marioCombo ||= {})[port] = c;

		await this._write(new Uint8Array([0x05, h, 0x42, port, 0x02]));                    // lock
		for (const g of groups) await this._setInputFormat(port, g.mode, 1, 1);
		const set = entries.map(e => (groups[e.g].mode << 4) | e.ds);
		await this._write(new Uint8Array([6 + set.length, h, 0x42, port, 0x01, 0x00, ...set]));   // combination 0
		await this._write(new Uint8Array([0x05, h, 0x42, port, 0x03]));                    // unlock, multi-update on
		this.activeMode[port] = "combined";

		const t0 = performance.now();
		while (!c.frames && performance.now() - t0 < 1500 && this.queueActive) await _sleep(50);
		const what = accel ? "accel + gesture" : "barcode / colour + RGB";
		if (c.frames) {
			c.active = true;
			this.log(`Mario: port ${port} in combined mode (${what})`);
			return;
		}
		delete this._marioCombo[port];
		if (!this.queueActive) return;
		this.log(`Mario: port ${port} gave no combined values: one mode at a time (${what})`);
		await this._setInputFormat(port, 0, 1, 1);
	}

	/** One Port Value Combined frame: keep each entry's bytes, rebuild the single-mode frame of each mode that changed */
	_marioComboDecode(c, mask, data) {
		if (!c.frames && LPF2_MARIO.logChanges) {
			console.log(`[${this.name}] Mario first combined frame: mask 0x${mask.toString(16)} data ${Array.from(data).map(b => b.toString(16).padStart(2, "0")).join(" ")}`);
		}
		c.frames++;
		let i = 0;
		const touched = new Set();
		c.entries.forEach((e, k) => {
			if (!(mask & (1 << k)) || i + e.size > data.length) return;
			c.bytes[k] = data.slice(i, i + e.size);
			i += e.size;
			touched.add(e.g);
		});
		for (const g of touched) {
			const parts = c.bytes.filter((_, k) => c.entries[k].g === g);
			const p = new Uint8Array(parts.reduce((n, b) => n + b.length, 0));
			let o = 0;
			for (const b of parts) { p.set(b, o); o += b.length; }
			this._handleMarioValue(c.type, p);
		}
	}

	/** Mario port `portName` ("IMU", "TAG", "PANTS") in `mode`; returns the Mario state. */
	async _marioUse(portName, mode, key) {
		if (!MARIO_HUB_TYPES.includes(this.hubType)) throw new Error(`${this.name}: not a Mario / Luigi / Peach figure`);
		const port = this.userPortMap[portName];
		if (port == null || !this.portInfo[port]) throw new Error(`${this.name}: no ${portName} port`);
		const s = this._marioState();
		if (this._marioCombo?.[port]) return s;   // combined mode: both modes stream already
		if (this.activeMode[port] === mode) return s;

		// Barcode / colour are stale once the port left TAG mode; the tile already under Mario is not a new scan
		if (key === "tag") { s.barcode = 0; s.color = 0; s.tagResync = true; }
		if (key === "gesture") { s.gestureSeen = 0; s.gestureEv = {}; }
		const t0 = performance.now();
		await this._setInputFormat(port, mode, 1, 1, { wait: true });
		while ((s.at[key] ?? 0) < t0 && performance.now() - t0 < LPF2_MARIO.modeWaitMs) await _sleep(20);
		return s;
	}

	/** [x, y, z] raw accelerometer values */
	async marioAccel() {
		return [...(await this._marioUse("IMU", 0, "accel")).accel];
	}

	/**
	 * Gesture bits seen since the last read (OR of the first 16-bit value of every GEST frame), then cleared.
	 * A gesture is sent for ~60 ms only, so a plain "value now" would miss most of them. Owner (fw 6.5):
	 * 1 (often with others), 4 quick tilt ("ninja kick" sound), 8 flip, 0x20 fall on the back, 0x100 turn left,
	 * 0x2000 (0x2100) turn right, 0x8000 many moves (jumps, big and small); the second value always equals the first. Switching from accel to gesture starts with nothing seen.
	 */
	async marioGesture() {
		const s = await this._marioUse("IMU", 1, "gesture");
		const v = s.gestureSeen;
		s.gestureSeen = 0;
		return v;
	}

	/**
	 * true once if this gesture was seen since its last check (or Run), then false until it comes again; each gesture
	 * has its own flag, so several checks in one loop all see it. `kind` = "LEFT", "RIGHT" or a bit value (1, 4, 0x8000...).
	 */
	async marioGestureWas(kind) {
		const s = await this._marioUse("IMU", 1, "gesture");
		const k = String(kind).toUpperCase() === "LEFT" ? "LEFT" : String(kind).toUpperCase() === "RIGHT" ? "RIGHT" : (Number(kind) | 0);
		const v = !!s.gestureEv?.[k];
		if (s.gestureEv) delete s.gestureEv[k];
		return v;
	}

	/** Barcode under the sensor now (1..210), 0 = none */
	async marioBarcode() {
		return (await this._marioUse("TAG", 0, "tag")).barcode;
	}

	/** Last barcode scanned (kept after Mario leaves the tile), 0 = none yet */
	async marioLastBarcode() {
		return (await this._marioUse("TAG", 0, "tag")).lastBarcode;
	}

	/** true once per new scan (a barcode after another one or after none), then false until the next scan */
	async marioNewBarcode() {
		const s = await this._marioUse("TAG", 0, "tag");
		const v = s.newBarcode;
		s.newBarcode = false;
		return v;
	}

	/** true once each time the colour under Mario became `code` (since the last read of that colour), else false */
	async marioColorWas(code) {
		const s = await this._marioUse("TAG", 0, "tag");
		const c = Number(code) || 0;
		const v = !!s.colorNew?.[c];
		if (s.colorNew) delete s.colorNew[c];
		return v;
	}

	/** Colour code under the sensor (0x13 white, 0x15 red...), 0 = none (or a barcode) */
	async marioColor() {
		return (await this._marioUse("TAG", 0, "tag")).color;
	}

	/** [r, g, b] 0..255 */
	async marioRGB() {
		return [...(await this._marioUse("TAG", 1, "rgb")).rgb];
	}

	/** Pants code (0 = none, 0x21 Mario, 0x12 fire...) */
	async marioPants() {
		return (await this._marioUse("PANTS", 0, "pants")).pants;
	}


  // ---------------- Public API: Motors ----------------

	_buildPortMap() {
			this._buildPortMapHub();

			// Sync ports, named by their motor ports in order: A+B = "AB", A+C = "AC"...
			const letterOf = {};
			for (const k of ["A", "B", "C", "D", "E", "F"]) {
				if (this.userPortMap[k] != null) letterOf[this.userPortMap[k]] = k;
			}
			for (const [v, rec] of Object.entries(this._virtualPorts || {})) {
				const l1 = letterOf[rec.parts?.[0]], l2 = letterOf[rec.parts?.[1]];
				if (!l1 || !l2) continue;
				this.userPortMap[l1 < l2 ? l1 + l2 : l2 + l1] = Number(v);
			}
	}

	_buildPortMapHub() {
			this.userPortMap = {};

			const type = this.hubType;

			// ------------------------------------------------------------
			// BOOST MOVE HUB (0x40)
			// ------------------------------------------------------------
			if (type === 0x40) {
					if (this.portInfo[0]) this.userPortMap.A = 0;
					if (this.portInfo[1]) this.userPortMap.B = 1;
					if (this.portInfo[2]) this.userPortMap.C = 2;
					if (this.portInfo[3]) this.userPortMap.D = 3;

					// Boost ALWAYS has combined ports AB and CD
					this.userPortMap.AB = 0x10;
					this.userPortMap.CD = 0x11;
					
					// internal tilt (Boost) – usually 58
					if (this.portInfo[58]) this.userPortMap.TILT = 58;

					return;
			}

			// ------------------------------------------------------------
			// CITY HUB (0x41) – 2-port hub
			// ------------------------------------------------------------
			if (type === 0x41) {
					if (this.portInfo[0]) this.userPortMap.A = 0;
					if (this.portInfo[1]) this.userPortMap.B = 1;
					return;
			}

			// ------------------------------------------------------------
			// REMOTE (0x42) – handheld remote, usually buttons only
			// ------------------------------------------------------------
			if (type === 0x42) {
					if (this.portInfo[0]) this.userPortMap.A = 0;       // left  group: + / red / -
					if (this.portInfo[1]) this.userPortMap.B = 1;       // right group: + / red / -
					if (this.portInfo[52]) this.userPortMap.LED = 52;   // indicator LED
					if (this.portInfo[59]) this.userPortMap.VOLT = 59;  // battery voltage
					if (this.portInfo[60]) this.userPortMap.RSSI = 60;  // bluetooth signal
					return;
			}

			// ------------------------------------------------------------
			// DUPLO (0x20) – Duplo Train Hub
			// ------------------------------------------------------------
			if (type === 0x20) {
					if (this.portInfo[0]) this.userPortMap.A = 0; // motor
					if (this.portInfo[1]) this.userPortMap.B = 1; // color sensor
					return;
			}

			// ------------------------------------------------------------
			// MARIO (0x43) / LUIGI (0x44) / PEACH (0x45) – Super Mario figures
			// Mapped by announced ioType (bricklife/LEGO-Mario-Reveng: 0 IMU, 1 TAG, 2 PANTS, 3 GAME, 4 0x55, 6 VOLT;
			// firmware 6.5 adds 7 = ioType 0x60 Telemetry)
			// ------------------------------------------------------------
			if (type === 0x43 || type === 0x44 || type === 0x45) {
					const names = { 0x47: "IMU", 0x49: "TAG", 0x4A: "PANTS", 0x46: "GAME", 0x55: "P4", 0x60: "TELEM", 0x14: "VOLT" };
					for (const p of Object.keys(this.portInfo).map(Number).sort((a, b) => a - b)) {
							const n = names[this.portInfo[p].ioType];
							if (n && this.userPortMap[n] == null) this.userPortMap[n] = p;
					}
					return;
			}

			// ------------------------------------------------------------
			// TECHNIC HUB (0x80) – 4-port Technic
			// ------------------------------------------------------------
			if (type === 0x80) {
					if (this.portInfo[0]) this.userPortMap.A = 0;
					if (this.portInfo[1]) this.userPortMap.B = 1;
					if (this.portInfo[2]) this.userPortMap.C = 2;
					if (this.portInfo[3]) this.userPortMap.D = 3;

					if (this.portInfo[97]) this.userPortMap.ACC = 97;  // internal imu-accelerometer
					if (this.portInfo[98]) this.userPortMap.GYRO = 98;  // internal imu-gyro
					if (this.portInfo[99]) this.userPortMap.TILT = 99;  // internal imu-tilt
					if (this.portInfo[100]) this.userPortMap.GEST = 100;  // internal imu-Gesture, 0 — None / Flat / Stationary, 1 — Tap / Bump, 2 — Free Fall, 3 — Shake, 4 — Impact / Crash

					return;
			}

			// ------------------------------------------------------------
			// INVENTOR HUB (0x81) – 6-port
			// ------------------------------------------------------------
			if (type === 0x81) {
					if (this.portInfo[0]) this.userPortMap.A = 0;
					if (this.portInfo[1]) this.userPortMap.B = 1;
					if (this.portInfo[2]) this.userPortMap.C = 2;
					if (this.portInfo[3]) this.userPortMap.D = 3;
					if (this.portInfo[4]) this.userPortMap.E = 4;
					if (this.portInfo[5]) this.userPortMap.F = 5;

					// internal IMU – usually 98
					if (this.portInfo[98]) this.userPortMap.IMU = 98;

					return;
			}

			// ------------------------------------------------------------
			// SPIKE PRIME (0x82) – 6-port
			// ------------------------------------------------------------
			if (type === 0x82) {
					if (this.portInfo[0]) this.userPortMap.A = 0;
					if (this.portInfo[1]) this.userPortMap.B = 1;
					if (this.portInfo[2]) this.userPortMap.C = 2;
					if (this.portInfo[3]) this.userPortMap.D = 3;
					if (this.portInfo[4]) this.userPortMap.E = 4;
					if (this.portInfo[5]) this.userPortMap.F = 5;

					if (this.portInfo[98]) this.userPortMap.IMU = 98;

					return;
			}

			// ------------------------------------------------------------
			// SPIKE ESSENTIAL (0x83) – 4-port
			// ------------------------------------------------------------
			if (type === 0x83) {
					if (this.portInfo[0]) this.userPortMap.A = 0;
					if (this.portInfo[1]) this.userPortMap.B = 1;
					if (this.portInfo[2]) this.userPortMap.C = 2;
					if (this.portInfo[3]) this.userPortMap.D = 3;

					if (this.portInfo[98]) this.userPortMap.IMU = 98;

					return;
			}

			// ------------------------------------------------------------
			// Technic Move Hub (0x84) – 3-motor ports, 6 LEDs, IMU etc
			// ------------------------------------------------------------
			if (type === 0x84) { // Technic Move Hub 88019 (3 integrated motors, 6 LEDs, IMU)
				// Map by what the hub really announced (ioType) and store the REAL port id.
				// (The old code tested portInfo[50..57] but stored 0..4, so B and C were
				//  only mapped if unrelated ports happened to exist.)
				const portsOf = (io) => Object.keys(this.portInfo)
					.map(Number)
					.filter(p => this.portInfo[p].ioType === io)
					.sort((a, b) => a - b);

				const drive    = portsOf(0x56); // 86: integrated motor A/B (drive)
				const steering = portsOf(0x57); // 87: integrated motor C (steering servo)
				const leds     = portsOf(0x58); // 88: 6-LED head/tail lights
				const imu      = portsOf(0x5D); // 93: orientation (IMU)
				const playVm   = portsOf(0x59); // 89: drive VM (needs an encrypted link; do not poke)
				const tilt     = portsOf(0x3B); // 59: tilt sensor (internal)
				const gyro	   = portsOf(0x3A); // 58: gyro sensor (internal)

				if (drive[0]    != null) this.userPortMap.A = drive[0];
				if (drive[1]    != null) this.userPortMap.B = drive[1];
				if (steering[0] != null) this.userPortMap.C = steering[0];
				if (leds[0]     != null) this.userPortMap.LEDS = leds[0];
				if (imu[0]      != null) this.userPortMap.IMU = imu[0];
				if (playVm[0]   != null) this.userPortMap.DRIVEVM = playVm[0];
				if (tilt[0]     != null) this.userPortMap.TILT = tilt[0];
				if (gyro[0]     != null) this.userPortMap.GYRO = gyro[0];
				// AB: only once the hub announced a sync port for it (see _buildPortMap)
				return;
			}

			// ------------------------------------------------------------
			// Fallback – assume A–D on 0..3
			// ------------------------------------------------------------
			if (this.portInfo[0]) this.userPortMap.A = 0;
			if (this.portInfo[1]) this.userPortMap.B = 1;
			if (this.portInfo[2]) this.userPortMap.C = 2;
			if (this.portInfo[3]) this.userPortMap.D = 3;
	}

	_resolvePort(port) {
			// Allow numeric ports directly
			if (typeof port === "number") return port;

			// Convert string ports like "A", "B", "CD", "TILT", "IMU"
			if (typeof port === "string") {
					const p = this.userPortMap[port.toUpperCase()];
					if (p != null) return p;

					// A pair of ports that is not (yet) a sync port
					const pair = this._syncPairName(port);
					if (pair) {
						if (this._syncPairsAllowed().includes(pair)) {
							throw new Error(`Port ${pair} is not a sync port: use the "make sync port" block ` +
								`(the 2 motors must be identical)`);
						}
						const allowed = this.hubType === 0x40 ? ["AB", "CD"] : this._syncPairsAllowed();
						throw new Error(allowed.length
							? `Sync port ${pair} is not available on this hub (only ${allowed.join(", ")})`
							: `Sync port ${pair}: sync ports are not available on this hub`);
					}
			}

			throw new Error("Unknown port: " + port);
	}

	// A port to read a value from: a sync port has no value of its own
	_resolveInputPort(portName) {
			const port = this._resolvePort(portName);
			if (this._isVirtual(port) || (this.hubType === 0x40 && (port === 0x10 || port === 0x11))) {
				const name = Object.keys(this.userPortMap).find(k => this.userPortMap[k] === port) || port;
				throw new Error(`Port ${name} is a sync port: read ${String(name)[0]} or ${String(name)[1]}`);
			}
			return port;
	}

	_setupMotorCaps() {
		const type = this.hubType;

		this.motorCaps = {
			power: true,
			speed: true,
			angle: false,
			goto: false,
			time: false,
			combined: !!(this.userPortMap.AB || this.userPortMap.CD)
		};

		if (type === 0x41 || type === 0x20 || type === 100 || type === 0x80 || type === 0x84) {
			this.motorCaps.angle = true;
			this.motorCaps.goto  = true;
			this.motorCaps.time  = true;
		}

		if (type === 0x42) {
			this.motorCaps.angle = false;
			this.motorCaps.goto  = false;
			this.motorCaps.time  = false;
		}

		// Technic Move Hub: power control is known to work; "go to absolute position" is reported
		// to be rejected or even crash the hub (Pybricks discussion #1733), so it is switched off.
		if (type === 0x84) {
			this.motorCaps.goto = false;
		}
	}

	async waitForMotorCompletion(port, timeoutMs = 120000) {
		return new Promise((resolve, reject) => {
			const start = performance.now();

			const check = () => {
				// ⭐ STOP button pressed → abort wait immediately
				if (window.stopRequested) {
						return resolve();
				}

				const info = this._portRec(port);   // a sync port too
				if (!info) {
					// Port disappeared → resolve silently
					return resolve();
				}

				const sts = info.cmdFbkSts | 0;

				// 0x04 = discarded, 0x10 = busy/full → treat as error
				if (sts & 0x04) {
					info.cmdFbkSts = 0;
					return reject(new Error(`Motor command on port ${port} was discarded (0x04)`));
				}
				if (sts & 0x10) {
					info.cmdFbkSts = 0;
					return reject(new Error(`Motor command on port ${port} rejected (busy/full, 0x10)`));
				}

				// 0x02 = command completed
				if (sts & 0x02) {
					info.cmdFbkSts = 0;
					return resolve();
				}

				// Timeout
				if (performance.now() - start > timeoutMs) {
					return reject(new Error(`Motor command on port ${port} timed out`));
				}

				requestAnimationFrame(check);
			};

			check();
		});
	}

	// Boost sync port, ramped stop: acc time set back to its own value (see motorStop)
	_restoreAcc(port) {
		const r = this._accRestore?.[port];
		if (!r) return;
		delete this._accRestore[port];
		const t = r.acc;
		for (const q of r.ports) {
			this._write(new Uint8Array([0x09, this.hubId || 0x00, MSG_PORT_OUTPUT_COMMAND, q & 0xFF, 0x10, SUBCMD_SET_ACC_TIME, t & 0xFF, (t >> 8) & 0xFF, 0x00]));
		}
	}

	async _sendMotorCommand(port, payload, { waitFbk = false, timeoutMs = 120000, preStop = null } = {}) {
		if (!this.char) throw new Error("LPF2 not connected");

		port = this._resolvePort(port);
		const hubId = this.hubId || 0x00;

		// If we want feedback, clear previous status
		if (waitFbk && this._portRec(port)) {
			this._portRec(port).cmdFbkSts = 0;
		}

		// Build full message: [len][hubId][0x81][port][startup/feedback][...payload]
		const msg = new Uint8Array(5 + payload.length);
		msg[0] = msg.length;
		msg[1] = hubId;
		msg[2] = MSG_PORT_OUTPUT_COMMAND;
		msg[3] = port & 0xFF;
		msg[4] = waitFbk ? 0x11 : 0x10; // Execute Immediately + (optional) Command Feedback Status

		msg.set(payload, 5);

		// A new order on this port cancels the end state still pending after a ramped stop
		if (this._rampStopTimers?.[port] && !this._rampStopSending) {
			clearTimeout(this._rampStopTimers[port]);
			delete this._rampStopTimers[port];
		}
		this._restoreAcc(port);   // Boost sync port: acc time borrowed by a ramped stop (queued before this command)
		if (preStop) {
			const t = preStop.dec;
			for (const q of preStop.ports) {
				this._write(new Uint8Array([0x09, hubId, MSG_PORT_OUTPUT_COMMAND, q & 0xFF, 0x10, SUBCMD_SET_ACC_TIME, t & 0xFF, (t >> 8) & 0xFF, 0x00]));
			}
			(this._accRestore ||= {})[port & 0xFF] = { ports: preStop.ports, acc: preStop.acc };
		}

		// Remember the last output command so a hub error can be matched to it
		this._lastOut = { port: port & 0xFF, sub: payload[0], t: performance.now() };
		if (LPF2_DEBUG.motors) {
			const portName = Object.keys(this.userPortMap || {}).find(k => this.userPortMap[k] === port);
			this.log(`TX motor port ${port}${portName ? ` (${portName})` : ""}: ` +
				Array.from(msg).map(b => b.toString(16).padStart(2, "0")).join(" "));
		}

		await this._write(msg);

		if (waitFbk) {
			await this.waitForMotorCompletion(port, timeoutMs);
		}
	}


	// ------------------ Motor Commands ----------------

	async motorPower(port, power) {
		power = Math.max(-127, Math.min(127, power | 0));

		// StartPower (0x01) takes ONE value byte in the LWP3 spec. The extra "profile" byte below is
		// tolerated by older hubs, but the Technic Move hub is strict, so send the exact form there.
		const payload = this.hubType === 0x84
			? new Uint8Array([SUBCMD_START_POWER, power & 0xFF])
			: new Uint8Array([SUBCMD_START_POWER, power & 0xFF, 0x00 /* profile */]);

		if (await this._moveHubSyncEach(port, () => payload)) return;
		await this._sendMotorCommand(port, payload, { waitFbk: false });
	}

	// Technic Move hub, sync port (AB = 0x14, made by the hub): StartPower (01 xx) sent to the sync port froze the
	// hub (owner, 2026-12-10: BLE lost ~6 s after the stop block; LWP3 3.1 lists no 1-motor StartPower for a sync
	// port). The STOP button's 01 00 on A and B works, so power / float / brake go to each of its 2 motors.
	// payloadOf(i) -> the frame for motor i (0 = first letter). Returns true when it was sent that way.
	async _moveHubSyncEach(port, payloadOf) {
		if (this.hubType !== 0x84) return false;
		const parts = this._syncParts(this._resolvePort(port));
		if (!parts) return false;
		for (let i = 0; i < parts.length; i++) {
			await this._sendMotorCommand(parts[i], payloadOf(i), { waitFbk: false });
		}
		return true;
	}

	async motorSpeed(port, speed, maxPower = 100, useProfile = 0x00) {
		speed = Math.max(-100, Math.min(100, speed | 0));
		maxPower = Math.max(0, Math.min(100, maxPower | 0));

		const bits = this._profileBits(port, useProfile);

		const payload = new Uint8Array([
			SUBCMD_START_SPEED,
			speed & 0xFF,
			maxPower & 0xFF,
			bits
		]);

		await this._sendMotorCommand(port, payload, { waitFbk: false });
	}

	async motorAngle(port, angle, speed, endState = 0x00, useProfile = 0x00, waitFbk = true) {
		const a = angle | 0;
		speed = Math.max(-100, Math.min(100, speed | 0));

		const bits = this._profileBits(port, useProfile);

		const payload = new Uint8Array([
			SUBCMD_START_SPEED_FOR_DEGREES,

			// Degrees (Int32 LE)
			a & 0xFF,
			(a >> 8) & 0xFF,
			(a >> 16) & 0xFF,
			(a >> 24) & 0xFF,

			speed & 0xFF,   // signed speed
			100,            // MaxPower
			endState & 0xFF,
			bits
		]);

		await this._sendMotorCommand(port, payload, { waitFbk });
	}

	async motorGoto(port, position, speed, endState = 0x7F, useProfile = 0x00, waitFbk = true) {
		// Technic Move Hub: GotoAbsolutePosition is reported to be rejected or to crash the hub
		// (Pybricks discussion #1733). Refuse it with a clear message instead of risking a freeze.
		if (this.hubType === 0x84 && !this.allowMoveHubGoto) {
			throw new Error("Go-to-position is not supported on the Technic Move hub (it can crash the hub). " +
				"Use motor power / speed instead, or set hub.allowMoveHubGoto = true to try it anyway.");
		}

		// LPF3 spec: Speed must be 1..100
		if (speed <= 0) {
			return this.motorStop(port, endState === 0x7F);
		}
		if (speed > 100) speed = 100;

		const p = position | 0;

		const bits = this._profileBits(port, useProfile);

		const payload = new Uint8Array([
			SUBCMD_GOTO_ABS_POS,

			// AbsPos (Int32 LE)
			p & 0xFF,
			(p >> 8) & 0xFF,
			(p >> 16) & 0xFF,
			(p >> 24) & 0xFF,

			speed & 0xFF,   // Speed (1..100)
			100,            // MaxPower
			endState & 0xFF,
			bits
		]);

		await this._sendMotorCommand(port, payload, { waitFbk });
	}

	async resetPosition(port, newPos = 0) {
		const p = newPos | 0;

		// Sync port: reset each of its motors
		const vp = this._resolvePort(port);
		const parts = this._virtualPorts?.[vp]?.parts;
		if (parts) {
			for (const m of parts) await this.resetPosition(m, newPos);
			return;
		}

		const payload = new Uint8Array([
			0x51,  // WriteDirectModeData
			0x02,  // Mode 2 = POS (relative position)

			p & 0xFF,
			(p >> 8) & 0xFF,
			(p >> 16) & 0xFF,
			(p >> 24) & 0xFF
		]);

		await this._sendMotorCommand(port, payload, { waitFbk: false });
	}
	
	async motorTime(port, ms, speed, endState = 0x00, useProfile = 0x00, waitFbk = true) {
		const t = ms | 0;
		speed = Math.max(-100, Math.min(100, speed | 0));

		const bits = this._profileBits(port, useProfile);
		const p = this._resolvePort(port);

		const payload = new Uint8Array([
			SUBCMD_START_SPEED_FOR_TIME,

			// Time (Int16 LE, ms)
			t & 0xFF,
			(t >> 8) & 0xFF,

			speed & 0xFF,   // Speed (signed)
			100,            // MaxPower
			endState & 0xFF,
			bits
		]);

		await this._sendMotorCommand(p, payload, { waitFbk });
	}

	// Acceleration / deceleration time of a port (LWP3 SetAccTime 0x05 / SetDecTime 0x06), 0..10000 ms.
	// The hub keeps it for that port; a motor command uses it only with its UseProfile bit
	// (bit 0 = acceleration, bit 1 = deceleration). Tacho motors only.
	async motorRamp(port, kind, ms) {
		const p = this._resolvePort(port);
		if (!this._isTachoPort(p)) {
			throw new Error(`Port ${port}: acceleration / deceleration needs a motor with tacho`);
		}
		const decel = String(kind).toLowerCase().startsWith("dec");
		const t = Math.max(0, Math.min(10000, Math.round(Number(ms) || 0)));
		await this._setRampTime(p, decel ? "dec" : "acc", t);
	}

	// The two motor ports of a sync port (Boost fallback AB / CD without announcement included), or null
	_syncParts(p) {
		const parts = this._virtualPorts?.[p]?.parts;
		if (parts) return parts;
		if (this.hubType === 0x40 && p === 0x10) return [0, 1];
		if (this.hubType === 0x40 && p === 0x11) return [2, 3];
		return null;
	}

	// SetAccTime / SetDecTime on a port; on a sync port also on its two motors: the Boost hub uses the
	// motors' own times for a command on AB (owner: dec set on AB only = the stop with dec was immediate)
	async _setRampTime(p, kind, t) {
		const sub = kind === "dec" ? SUBCMD_SET_DEC_TIME : SUBCMD_SET_ACC_TIME;
		const ports = [p, ...(this._syncParts(p) || [])];
		for (const q of ports) {
			await this._sendMotorCommand(q, new Uint8Array([sub, t & 0xFF, (t >> 8) & 0xFF, 0x00 /* profile number */]), { waitFbk: false });
			(this._rampMs ||= {})[q] = { ...(this._rampMs[q] || {}), [kind]: t };
		}
	}

	// A motor with tacho on this port (a sync port: on both of its ports)
	_isTachoPort(p) {
		const parts = this._syncParts(p);
		if (parts) return parts.every(m => this.portInfo?.[m]?.type === "motorTacho");
		if (this._virtualPorts?.[p]) return false;   // announced without its ports
		return this.portInfo?.[p]?.type === "motorTacho";
	}

	// ------------------ Tank commands (sync port, one value per motor) ----------------
	// LWP3 2-motor sub-commands. Value 1 = first port of the pair (A of AB), value 2 = second.

	_syncPortForTank(port) {
		const p = this._resolvePort(port);
		if (!this._isVirtual(p) && !(this.hubType === 0x40 && (p === 0x10 || p === 0x11))) {
			throw new Error(`Port ${port} is not a sync port (use AB, CD...)`);
		}
		return p;
	}

	_needTacho(p, port, what) {
		if (!this._isTachoPort(p)) throw new Error(`Port ${port}: ${what} needs motors with tacho on both ports`);
	}

	// LWP3 version number: 0MMM mmmm | bugfix (2 BCD digits) | build (4 BCD digits) -> "1.1.00.0004"
	static versionText(v) {
		const major = (v >>> 28) & 0x07;
		const minor = (v >>> 24) & 0x0F;
		const bugfix = ((v >>> 16) & 0xFF).toString(16).padStart(2, "0");
		const build = (v & 0xFFFF).toString(16).padStart(4, "0");
		return `${major}.${minor}.${bugfix}.${build}`;
	}

	static _i32(v) {
		return [v & 0xFF, (v >> 8) & 0xFF, (v >> 16) & 0xFF, (v >> 24) & 0xFF];
	}

	// StartPower(Power1, Power2), any motor
	async motorPower2(port, power1, power2) {
		const p = this._syncPortForTank(port);
		const c = v => Math.max(-100, Math.min(100, Math.round(Number(v) || 0))) & 0xFF;
		if (await this._moveHubSyncEach(p, i => new Uint8Array([SUBCMD_START_POWER, c(i ? power2 : power1)]))) return;
		await this._sendMotorCommand(p, new Uint8Array([SUBCMD_START_POWER_2, c(power1), c(power2)]), { waitFbk: false });
	}

	// StartSpeed(Speed1, Speed2, MaxPower, UseProfile)
	async motorSpeed2(port, speed1, speed2, maxPower = 100, useProfile = 0x00) {
		const p = this._syncPortForTank(port);
		this._needTacho(p, port, "speed");
		const s = v => Math.max(-100, Math.min(100, Math.round(Number(v) || 0))) & 0xFF;
		maxPower = Math.max(0, Math.min(100, maxPower | 0));
		const bits = this._profileBits(p, useProfile);
		await this._sendMotorCommand(p, new Uint8Array([SUBCMD_START_SPEED_2, s(speed1), s(speed2), maxPower, bits]), { waitFbk: false });
	}

	// StartSpeedForTime(Time, Speed1, Speed2, MaxPower, EndState, UseProfile)
	async motorTime2(port, ms, speed1, speed2, endState = 0x00, useProfile = 0x00, waitFbk = true) {
		const p = this._syncPortForTank(port);
		this._needTacho(p, port, "run for time");
		const t = Math.max(0, Math.min(65535, ms | 0));
		const s = v => Math.max(-100, Math.min(100, Math.round(Number(v) || 0))) & 0xFF;
		const bits = this._profileBits(p, useProfile);
		await this._sendMotorCommand(p, new Uint8Array([
			SUBCMD_START_SPEED_FOR_TIME_2, t & 0xFF, (t >> 8) & 0xFF, s(speed1), s(speed2), 100, endState & 0xFF, bits
		]), { waitFbk });
	}

	// StartSpeedForDegrees(Degrees, Speed1, Speed2, MaxPower, EndState, UseProfile)
	async motorAngle2(port, angle, speed1, speed2, endState = 0x00, useProfile = 0x00, waitFbk = true) {
		const p = this._syncPortForTank(port);
		this._needTacho(p, port, "move by degrees");
		const s = v => Math.max(-100, Math.min(100, Math.round(Number(v) || 0))) & 0xFF;
		const bits = this._profileBits(p, useProfile);
		await this._sendMotorCommand(p, new Uint8Array([
			SUBCMD_START_SPEED_FOR_DEGREES_2, ...LegoLPF2._i32(angle | 0), s(speed1), s(speed2), 100, endState & 0xFF, bits
		]), { waitFbk });
	}

	// GotoAbsolutePosition(AbsPos1, AbsPos2, Speed, MaxPower, EndState, UseProfile)
	async motorGoto2(port, position1, position2, speed, endState = 0x7F, useProfile = 0x00, waitFbk = true) {
		const p = this._syncPortForTank(port);
		this._needTacho(p, port, "go to position");
		if (this.hubType === 0x84 && !this.allowMoveHubGoto) {
			throw new Error("Go-to-position is not supported on the Technic Move hub (it can crash the hub).");
		}
		speed = Math.round(Number(speed) || 0);
		if (speed <= 0) return this.motorStop(p, endState === 0x7F);
		if (speed > 100) speed = 100;
		const bits = this._profileBits(p, useProfile);
		await this._sendMotorCommand(p, new Uint8Array([
			SUBCMD_GOTO_ABS_POS_2, ...LegoLPF2._i32(position1 | 0), ...LegoLPF2._i32(position2 | 0), speed, 100, endState & 0xFF, bits
		]), { waitFbk });
	}

	// PresetEncoder(LeftPosition, RightPosition) [0x14] (LWP3 3.1): rotation count of both motors of a sync port
	async resetPosition2(port, pos1 = 0, pos2 = 0) {
		const p = this._syncPortForTank(port);
		this._needTacho(p, port, "set rotation count");
		await this._sendMotorCommand(p, new Uint8Array([
			SUBCMD_PRESET_ENCODER_2, ...LegoLPF2._i32(Math.round(Number(pos1) || 0)), ...LegoLPF2._i32(Math.round(Number(pos2) || 0))
		]), { waitFbk: false });
	}

	// UseProfile bits for a command: none on a motor without tacho (the hub would refuse the command)
	_profileBits(port, useProfile) {
		const bits = (Number(useProfile) || 0) & 0x03;
		if (!bits) return 0;
		try { return this._isTachoPort(this._resolvePort(port)) ? bits : 0; } catch { return 0; }
	}

	async motorStop(port, brake = 0, decel = false) {
		const value = brake ? 0x7F : 0x00;

		// Ramped stop (tacho motor only, else a plain stop): speed 0 with the deceleration time, then the
		// float / brake end state once the ramp is over (speed 0 alone keeps the motor holding).
		// Any new command on the port before then cancels the end state.
		if (decel) {
			const p = this._resolvePort(port);
			if (this._isTachoPort(p)) {
				const ms = this._rampMs?.[p]?.dec ?? 0;
				const parts = this.hubType === 0x40 ? this._syncParts(p) : null;
				if (parts) {
					// Boost sync port (owner's tests): the dec bit does not ramp a speed change, only the acc bit
					// does (with the acc time), up and down. So: speed 0 with the acc bit, the acc time set to
					// the dec time for this stop, set back by the next command on the port or the end state.
					const acc = this._rampMs?.[p]?.acc ?? 0;
					await this._sendMotorCommand(p, new Uint8Array([SUBCMD_START_SPEED, 0x00, 100, 0x01]), { waitFbk: false, preStop: acc !== ms ? { ports: [p, ...parts], acc, dec: ms } : null });
				} else {
					await this._sendMotorCommand(p, new Uint8Array([SUBCMD_START_SPEED, 0x00, 100, 0x02]), { waitFbk: false });
				}
				this._rampStopTimers ||= {};
				this._rampStopTimers[p] = setTimeout(() => {
					delete this._rampStopTimers[p];
					this._restoreAcc(p);
					this._rampStopSending = true;   // read synchronously by _sendMotorCommand: do not cancel itself
					this.motorStop(p, brake, false).catch(() => {});
					this._rampStopSending = false;
				}, ms + 50);
				return;
			}
		}

		// Technic Move Hub: use StartPower (0 = float, 127 = brake); power control is reported to work on it.
		// Other hubs: StartPower as LWP3 3.1 encodes it, WriteDirectModeData mode 0 (51 00 power)
		const payload = this.hubType === 0x84
			? new Uint8Array([SUBCMD_START_POWER, value])
			: new Uint8Array([
				0x51,  // WriteDirectModeData
				0x00,  // Mode 0 = speed
				value  // 0 = float, 127 = brake
			]);

		if (await this._moveHubSyncEach(port, () => payload)) return;
		await this._sendMotorCommand(port, payload, { waitFbk: false });
	}

	stopAllMotors() {
		const hubId = this.hubId || 0x00;

		// Technic Move Hub: only the three integrated motors, with StartPower 0 (float).
		// Never write to the LED / IMU / drive-VM ports (writes to internal ports can freeze this hub).
		if (this.hubType === 0x84) {
			for (const key of ["A", "B", "C"]) {
				const port = this.userPortMap[key];
				if (port == null || !this.portInfo[port]) continue;
				this._sendMotorCommand(port, new Uint8Array([SUBCMD_START_POWER, 0x00]), { waitFbk: false })
					.catch(() => {});
			}
			this._driveSafetyStop();
			return;
		}

		for (const key of Object.keys(this.userPortMap)) {
			const port = this.userPortMap[key];
			if (port == null) continue;

			const info = this.portInfo[port];
			if (!info) continue;

			// Only stop motors / lights / sound if you want
			if (info.type !== "motorSimple" &&
					info.type !== "motorTacho" &&
					//info.type !== "rgb" &&
					info.type !== "sound" &&
					info.type !== "light") {
				continue;
			}

			const payload = new Uint8Array([
				0x51,  // WriteDirectModeData
				0x00,  // Mode 0 = speed
				0x00   // float
			]);

			// Fire-and-forget, no await (the write queue keeps the order)
			this._sendMotorCommand(port, payload, { waitFbk: false });
		}
	}


  // =====================================================================
  //  Buttons — Handset (88010: 3 buttons on port A, 3 on port B, + green button)
  //  Also works for the hub button of other hubs (reported as "GREEN").
  //
  //  Button names:  A_PLUS  A_RED  A_MINUS  B_PLUS  B_RED  B_MINUS  GREEN
  //  Accepted spellings: "A+", "a plus", "A_PLUS", "left red", "B-", "green", "hub" ...
  //
  //  Port A and port B are reported on separate hub ports, so one key on A and one key
  //  on B can be held at the same time. Within one side the handset reports a single key.
  // =====================================================================

  _normButtonName(name) {
    let s = String(name ?? "").trim().toUpperCase();
    s = s.replace(/^LEFT/, "A").replace(/^RIGHT/, "B");
    s = s.replace(/\+/g, "_PLUS").replace(/[-−]/g, "_MINUS");
    s = s.replace(/[\s_]+/g, "_");
    s = s.replace(/^([AB])(PLUS|MINUS|RED|UP|DOWN|STOP)/, "$1_$2");
    s = s.replace(/_UP$/, "_PLUS").replace(/_DOWN$/, "_MINUS").replace(/_STOP$/, "_RED");
    if (s === "HUB" || s === "HUB_BUTTON" || s === "GREEN_BUTTON") s = "GREEN";
    if (!HANDSET_BUTTONS.includes(s)) {
      throw new Error(`Unknown button: ${name} (use ${HANDSET_BUTTONS.join(", ")})`);
    }
    return s;
  }

  _setButtonState(name, pressed) {
    if (this.buttons[name] === pressed) return;
    this.buttons[name] = pressed;
    if (pressed) this._buttonLatch[name] = true;

    const detail = { device: this, button: name, pressed };
    for (const cb of this._buttonListeners) {
      try { cb(detail); } catch (e) { this.log("Button listener error: " + (e?.message || e)); }
    }
    if (typeof document !== "undefined" && typeof CustomEvent !== "undefined") {
      document.dispatchEvent(new CustomEvent("lpf2-button", { detail }));
    }
  }

  // Handset key code on a button port: 0 = released, 1 = plus, 0x7F = red, 0xFF (-1) = minus
  _handleHandsetKey(port, code) {
    let side = null;
    if (port === this.userPortMap.A) side = "A";
    else if (port === this.userPortMap.B) side = "B";
    else if (port === 0) side = "A";
    else if (port === 1) side = "B";
    if (!side) return;

    const key = code === 1 ? "PLUS" : code === -1 ? "MINUS" : code === 0x7F ? "RED" : null;
    this.handsetKey[side] = key ?? "NONE";

    for (const k of ["PLUS", "RED", "MINUS"]) {
      this._setButtonState(`${side}_${k}`, key === k);
    }
  }

  // Hub Properties: Button (0x02) → Enable Updates, then ask for the current state
  async enableHubButton() {
    await this._write(new Uint8Array([0x05, this.hubId, 0x01, 0x02, 0x02]));
    await this._write(new Uint8Array([0x05, this.hubId, 0x01, 0x02, 0x05]));
  }

  /** true while the button is held down */
  isButtonPressed(name) {
    return !!this.buttons[this._normButtonName(name)];
  }

  /** true once per press since the last call (does not miss quick taps between polls) */
  wasButtonPressed(name) {
    const n = this._normButtonName(name);
    const v = !!this._buttonLatch[n];
    this._buttonLatch[n] = false;
    return v;
  }

  clearButtonLatch() {
    this._buttonLatch = {};
  }

  /** Run: forget presses / Mario scans and gestures made while no program ran (deviceManager.programStarting) */
  onProgramStart() {
    this.clearButtonLatch();
    if (this._mario) {
      this._mario.newBarcode = false;
      this._mario.colorNew = {};
      this._mario.gestureSeen = 0;
      this._mario.gestureEv = {};
    }
  }

  /** e.g. ["A_PLUS", "B_RED"] */
  getPressedButtons() {
    return HANDSET_BUTTONS.filter(n => this.buttons[n]);
  }

  /** key currently held on one side: "PLUS" | "RED" | "MINUS" | "NONE" */
  getHandsetKey(side) {
    const s = this._normButtonName(String(side) + "_RED").slice(0, 1); // accepts "A", "B", "left", "right"
    return this.handsetKey[s];
  }

  /** Subscribe to changes. cb({ button, pressed, device }). Returns an unsubscribe function. */
  onButton(cb) {
    this._buttonListeners.add(cb);
    return () => this._buttonListeners.delete(cb);
  }

  /** Resolves true when the button reaches the wanted state, false on timeout / STOP / disconnect. */
  waitForButton(name, { pressed = true, timeoutMs = 0 } = {}) {
    const n = this._normButtonName(name);
    return new Promise(resolve => {
      const start = performance.now();
      const tick = () => {
        if (this.buttons[n] === pressed) return resolve(true);
        if ((typeof window !== "undefined" && window.stopRequested) || !this.char) return resolve(false);
        if (timeoutMs > 0 && performance.now() - start > timeoutMs) return resolve(false);
        setTimeout(tick, 20);
      };
      tick();
    });
  }

  /** Resolves with the name of the next button pressed (or null on timeout / STOP / disconnect). */
  waitForAnyButton({ timeoutMs = 0 } = {}) {
    this._buttonLatch = {};
    return new Promise(resolve => {
      const start = performance.now();
      const tick = () => {
        const hit = HANDSET_BUTTONS.find(n => this._buttonLatch[n]);
        if (hit) return resolve(hit);
        if ((typeof window !== "undefined" && window.stopRequested) || !this.char) return resolve(null);
        if (timeoutMs > 0 && performance.now() - start > timeoutMs) return resolve(null);
        setTimeout(tick, 20);
      };
      tick();
    });
  }

  // =====================================================================
  //  Hub indicator LED (Handset port 52, also Technic/City/etc. RGB light)
  //  Mode 0 = color index (0..10), Mode 1 = RGB (3 bytes)
  // =====================================================================

  _findLedPort() {
    if (this.userPortMap.LED != null) return this.userPortMap.LED;
    for (const [id, info] of Object.entries(this.portInfo)) {
      if (info.type === "rgb") return Number(id);
    }
    // Handset (88010): its LED is always port 52 (0x34), even before the hub has listed it
    if (this.hubType === 0x42) return 0x34;
    return null;
  }

  async _setLedMode(port, mode) {
    if (this._ledMode[port] === mode) return;
    this._ledMode[port] = mode;
    // Port Input Format Setup: select the mode, notifications OFF (LED is output only)
    await this._write(new Uint8Array([0x0A, this.hubId, 0x41, port, mode, 1, 0, 0, 0, 0x00]));
  }

  /** color: index 0..10 or name: off, pink, purple, blue, lightblue, cyan, green, yellow, orange, red, white */
  async setLedColor(color) {
    const port = this._findLedPort();
    if (port == null) throw new Error("This hub has no indicator LED");

    const idx = typeof color === "number"
      ? color
      : LPF2_COLORS[String(color).toUpperCase().replace(/[\s_-]/g, "")];

    if (!((idx >= 0 && idx <= 10) || idx === 255)) throw new Error("Unknown LED color: " + color);

    await this._setLedMode(port, 0);
    await this._sendMotorCommand(port, new Uint8Array([0x51, 0x00, idx]), { waitFbk: false });
  }

  /** r, g, b: 0..255 */
  async setLedRGB(r, g, b) {
    const port = this._findLedPort();
    if (port == null) throw new Error("This hub has no indicator LED");

    const c = v => Math.max(0, Math.min(255, Math.round(Number(v) || 0)));

    await this._setLedMode(port, 1);
    await this._sendMotorCommand(port, new Uint8Array([0x51, 0x01, c(r), c(g), c(b)]), { waitFbk: false });
  }

  /** One entry point for Blockly: index, color name, "#rrggbb", [r,g,b] or {r,g,b} */
  async setLed(value) {
    if (typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value.trim())) {
      const h = value.trim();
      return this.setLedRGB(parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16));
    }
    if (Array.isArray(value) && value.length >= 3) return this.setLedRGB(value[0], value[1], value[2]);
    if (value && typeof value === "object") return this.setLedRGB(value.r, value.g, value.b);
    return this.setLedColor(value);
  }

	/** Rename the hub (BLE advertising name). Max 14 ASCII characters. Takes effect the next time the hub advertises:
	 *  power-cycle or reconnect. Example: await dev.setHubName("Crocodile") */
  async setHubName(name) {
    const clean = String(name ?? "").replace(/[^\x20-\x7e]/g, "").slice(0, 14);
    if (!clean) throw new Error("setHubName: name is empty");
    const bytes = Array.from(clean, c => c.charCodeAt(0));
    await this._write(new Uint8Array([5 + bytes.length, this.hubId || 0x00, 0x01, 0x01, 0x01, ...bytes])); // Hub Property 0x01 (name), operation 0x01 (Set)
    this.log(`Hub name set to "${clean}" (visible after the hub advertises again)`);
    return clean;
  }

  // ---------------- Technic Move Hub: car drive channel (port 0x36) ----------------
  _driveState() {
    return (this._drive ||= { speed: 0, steer: 0, lights: LPF2_DRIVE.defaultLights, pending: false, busy: null, used: false, warned: false, brake: false });
  }

  _driveFrame() {
    const d = this._driveState();
    const port = this.userPortMap?.DRIVEVM ?? LPF2_MOVEHUB.port;
    return new Uint8Array([0x0d, this.hubId || 0x00, 0x81, port, 0x11, 0x51, 0x00, 0x03, 0x00,
      d.speed & 0xff, d.steer & 0xff, (d.lights | (d.brake ? 0x01 : 0)) & 0xff, 0x00]);
  }

  // Latest-wins sender: if Blockly calls drive() faster than the link can take, only the newest values are sent.
  _driveFlush() {
    const d = this._driveState();
    d.pending = true;
    if (d.busy) return d.busy;
    d.busy = (async () => {
      try {
        while (d.pending && this.char) {
          d.pending = false;
          await this._write(this._driveFrame());
          if (d.pending) await _sleep(LPF2_DRIVE.minIntervalMs);
        }
      } finally { d.busy = null; }
    })();
    return d.busy;
  }

  _driveNum(v, what) {
    const n = Number(v);
    if (!Number.isFinite(n)) throw new Error(`drive: ${what} must be a number`);
    return Math.max(-100, Math.min(100, Math.round(n)));
  }

  /**
   * Drive like a car (Technic Move Hub): speed -100..100 (motors A+B together, negative = reverse, 0 = stop),
   * steer -100..100 (motor C, negative = left?, 0 = straight; check the direction on your model).
   * If steer is omitted the steering is left where it is. The lights keep their last driveLights() setting.
   * Steering needs calibrateSteering() once after connecting (the hub finds the end stops).
   */
  async drive(speed, steer) {
    if (this.hubType !== 0x84) throw new Error("drive: only for the Technic Move Hub");
    const d = this._driveState();
    d.speed = this._driveNum(speed, "speed");
    d.brake = false;                                  // any drive() releases the brake
    if (steer !== undefined) d.steer = Math.round(this._driveNum(steer, "steer") * LPF2_DRIVE.steerScale);
    if (d.steer !== 0 && !this._steerCalibrated && !d.warned) {
      d.warned = true;
      console.warn("[LPF2] drive: steering is not calibrated yet. Call await dev.calibrateSteering() once after connecting.");
    }
    d.used = true;
    return this._driveFlush();
  }

  /** Stop the drive motors and (by default) straighten the steering. Same as drive(0, 0) = the motors coast.
   *  stopDrive({ brake: true }) brakes them instead (see brakeDrive). */
  async stopDrive({ centerSteering = true, brake = false } = {}) {
    if (brake) {
      if (centerSteering) this._driveState().steer = 0;
      return this.brakeDrive();
    }
    return this.drive(0, centerSteering ? 0 : undefined);
  }

  /**
   * Really brake the drive motors A+B (instead of coasting): a drive frame with speed 0 and the brake bit (0x01)
   * set in the lights byte. This also lights the brake lights. The steering is left as it is.
   * The brake is released by the next drive() call. (StartPower 127 on A/B does NOT brake on this hub: tested.)
   */
  async brakeDrive() {
    if (this.hubType !== 0x84) throw new Error("brakeDrive: only for the Technic Move Hub");
    const d = this._driveState();
    d.speed = 0;
    d.used = true;
    d.brake = true;
    return this._driveFlush();
  }

  /** Car lights: 0 / "front_rear" = front+rear on, 1 / "brake" = front+rear on braking, 4 / "off" = off, 5 / "rear_brake" = rear on braking. */
  async driveLights(mode) {
    if (this.hubType !== 0x84) throw new Error("driveLights: only for the Technic Move Hub");
    const key = typeof mode === "string" ? mode.trim().toLowerCase() : mode;
    const value = typeof key === "string" && key in DRIVE_LIGHTS ? DRIVE_LIGHTS[key] : Number(key);
    if (!Object.values(DRIVE_LIGHTS).includes(value)) throw new Error(`driveLights: unknown mode "${mode}" (use 0, 1, 4, 5 or ${Object.keys(DRIVE_LIGHTS).join(", ")})`);
    const d = this._driveState();
    d.lights = value;
    d.used = true;
    return this._driveFlush();
  }

  /** Safety stop used by stopAllMotors()/disconnect(): speed 0, steering and lights unchanged. Only if drive was ever used. */
  _driveSafetyStop() {
    const d = this._drive;
    if (this.hubType !== 0x84 || !d?.used || !this.char) return;
    d.speed = 0;
    this._driveFlush().catch(() => {});
  }

  // ---------------- Technic Move Hub: the 6 lights (port 0x35) ----------------
  // Frame (seen in move-hub.site's log): 09 00 81 <port> 11 51 00 <mask> <brightness>
  //   mask = one bit per light (bit0 = light 1 ... bit5 = light 6), brightness 0..100 (0x64).
  // The hub applies the brightness to every light in the mask, so each light can have its own brightness.
  // Lights 1-4 are at the steering end, 5-6 at the rear (as numbered on move-hub.site). If a light does not
  // match its number, change LIGHT_BITS below.
  static LIGHT_BITS = [0x01, 0x02, 0x04, 0x08, 0x10, 0x20];

  _lightsPort() { return this.userPortMap?.LEDS ?? 0x35; }

  async _lightsWrite(mask, brightness) {
    if (this.hubType !== 0x84) throw new Error("lights: only implemented for the Technic Move Hub");
    const b = Math.max(0, Math.min(100, Math.round(Number(brightness) || 0)));
    await this._write(new Uint8Array([0x09, this.hubId || 0x00, 0x81, this._lightsPort(), 0x11, 0x51, 0x00, mask & 0x3f, b]));
  }

  /** One light: setLight(3, 100). n = 1..6, brightness 0..100 (0 = off). */
  async setLight(n, brightness = 100) {
    const i = Number(n) - 1;
    if (!(i >= 0 && i < 6)) throw new Error("setLight: light number must be 1..6");
    await this._lightsWrite(LegoLPF2.LIGHT_BITS[i], brightness);
    (this._lightLevels ||= [0, 0, 0, 0, 0, 0])[i] = Math.max(0, Math.min(100, Number(brightness) || 0));
  }

  /**
   * Several lights at once. levels = array of 6 brightness values (index 0 = light 1), or an object
   * {1: 100, 3: 50}, or an array of light numbers [1,2,5] (= those lights at `brightness`).
   * Lights that are not mentioned are left as they are.
   */
  async setLights(levels, brightness = 100) {
    const out = {};   // light index -> brightness
    if (Array.isArray(levels) && levels.length === 6 && levels.some(v => v > 6 || v === 0)) levels.forEach((v, i) => out[i] = v);
    else if (Array.isArray(levels)) levels.forEach(n => out[Number(n) - 1] = brightness);
    else if (levels && typeof levels === "object") for (const [n, v] of Object.entries(levels)) out[Number(n) - 1] = v;
    else throw new Error("setLights: expected an array or an object");
    const groups = new Map();   // brightness -> mask (one frame per distinct brightness)
    for (const [i, v] of Object.entries(out)) {
      if (!(i >= 0 && i < 6)) throw new Error("setLights: light number must be 1..6");
      const b = Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
      groups.set(b, (groups.get(b) || 0) | LegoLPF2.LIGHT_BITS[i]);
      (this._lightLevels ||= [0, 0, 0, 0, 0, 0])[i] = b;
    }
    for (const [b, mask] of groups) await this._lightsWrite(mask, b);
  }

  async lightsOn(brightness = 100) { await this._lightsWrite(0x3f, brightness); this._lightLevels = Array(6).fill(Math.max(0, Math.min(100, brightness))); }
  async lightsOff() { await this._lightsWrite(0x3f, 0); this._lightLevels = Array(6).fill(0); }

  async ledOff() {
    return this.setLedColor(0);
  }

  // Convenience mapping for Blockly (string → brake mode)
  brakeModeFromString(mode) {
    switch ((mode || "").toLowerCase()) {
      case "float": return BRAKE_FLOAT;
      case "hold":  return BRAKE_HOLD;
      case "brake":
      default:      return BRAKE_BRAKE;
    }
  }
}

LegoLPF2.SENSOR = LPF2_SENSOR;
LegoLPF2.MOVEHUB = LPF2_MOVEHUB;
LegoLPF2.DRIVE = LPF2_DRIVE;
LegoLPF2.DRIVE_LIGHTS = DRIVE_LIGHTS;