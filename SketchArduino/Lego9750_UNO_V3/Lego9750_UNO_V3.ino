// Lego Interface A – Dual Protocol (TCLOGO + Blockly) – V3
// Board: Arduino UNO / NANO
// 115200 baud, TCLOGO bit‑bang + Blockly
// NON‑BLOCKING TCLOGO timing (no delayMicroseconds)


#include <EEPROM.h>

char boardId[7] = "";   // board ID, see initBoardId()

// Keep-alive standby: no byte from the app for KEEPALIVE_TIMEOUT_MS -> outputs off, but the gateway stays in
// Blockly mode and keeps sending status packets (bit 7 of byte 8 = standby), so the app can restore its outputs
// when the link comes back (a Bluetooth link can stall for a few seconds while Windows connects another board).
// Going back to legacy mode here made the app's next keep-alive byte (0x02) switch output 1 on.
bool standby = false;
uint8_t blocklyHsIdx = 0;   // a new handshake while in Blockly mode (page reloaded, port reopened without reset)

// Legacy bytes that may come from the LEGO Blockly app instead of a legacy program: after a reset (button, ESP32 EN)
// the app, which does not know yet, may still send its keep-alive (0x02 every 1.9 s, "output 1 on" for TC Logo),
// its disconnect (0x70) or output commands (0x9n / 0xAn / 0xBn + value). Outside a stream such bytes are ignored:
// any byte with bit 6 or 7 set (the outputs are bits 0-5), and 0x02 during the first 3 s after the start (the app
// stops its keep-alive as soon as it sees READY, so later a single 0x02 is LEGO Lines' "output 1 on" and is
// applied). Other single bytes are applied at once
// (LEGO Lines and other programs that send a byte only when the outputs change). In a stream (8 bytes within
// 100 ms, TC Logo: about one per ms; ends after 1 s without a byte) every byte is applied.
const uint8_t  TCLOGO_ARM_BYTES = 8;
const uint32_t TCLOGO_ARM_US    = 100000;    // 8 bytes within 100 ms
const uint32_t TCLOGO_IDLE_US   = 1000000;   // 1 s without a byte: a stream is needed again
uint8_t  tclogoCount   = 0;
uint32_t tclogoFirstUs = 0;
uint32_t tclogoLastUs  = 0;
bool     tclogoArmed   = false;
const uint32_t LONE02_GUARD_MS = 3000;   // a single 0x02 is ignored this long after the start (see above)
uint32_t legacyStartMs = 0;              // set when the gateway starts in legacy mode (READY)

bool tclogoArm(uint8_t b, uint32_t now) {
  if (tclogoArmed && (uint32_t)(now - tclogoLastUs) > TCLOGO_IDLE_US) tclogoArmed = false;
  tclogoLastUs = now;
  if (tclogoArmed) return true;
  if (tclogoCount == 0 || (uint32_t)(now - tclogoFirstUs) > TCLOGO_ARM_US) {
    tclogoCount   = 0;
    tclogoFirstUs = now;
  }
  if (++tclogoCount >= TCLOGO_ARM_BYTES) {
    tclogoArmed = true;
    tclogoCount = 0;
    return true;
  }
  if (b & 0xC0) return false;                                                // never a legacy pattern
  return b != 0x02 || (uint32_t)(millis() - legacyStartMs) > LONE02_GUARD_MS;   // 0x02: see above
}



// ---------------- Pin mapping ----------------
const uint8_t OUT_PINS[6]      = {3, 5, 6, 9, 10, 11};  // Outputs 0-5
const uint8_t IN_PINS[2]       = {7, 8};                // Inputs 6-7
const uint8_t OUT_STS_PINS[2]  = {12, 13};              // Output Pins for Inputs 6-7 Status
const uint8_t IR_PINS[2]       = {2, 4};                // Outputs 2 and 4 for Power Function IR Led Emitter


// ---------------- Protocol constants ----------------
const uint8_t HEADER0 = 0xA1;
const uint8_t HEADER1 = 0xAF;

const unsigned long PACKET_INTERVAL_US   = 5000; // 5 ms
const unsigned long KEEPALIVE_TIMEOUT_MS = 3000; // 3 seconds
// Standby without any byte for this long: the app is gone (tab closed, 0x70 lost): back to legacy mode, which
// also stops the status packets (a terminal opened next got them non-stop). The app's packet timeout is 5 s,
// so its keep-alive has stopped by then.
const unsigned long STANDBY_GIVEUP_MS = 10000;


// ---------------- Input state / counters ----------------
uint8_t inputState[2]     = {0, 0};
uint8_t lastInputState[2] = {0, 0};
uint8_t edgeCount[2]      = {0, 0};


// ---------------- Output tracking ----------------
uint8_t pwmValues[6] = {0,0,0,0,0,0};


// ---------------- Timing ----------------
unsigned long lastPacketTime  = 0;
unsigned long lastCommandTime = 0;


// ---------------- Handshake strings ----------------
const char *HANDSHAKE_JS  = "###Do you byte, when I knock?$$$";
const char *HANDSHAKE_ARD = "###Just a bit off the block!$$$";


// ---------------- State ----------------
bool connected = false;


// =========================================================
// MODE SELECTION
// =========================================================
enum InterfaceMode {
  MODE_NONE,
  MODE_LEGACY,
  MODE_BLOCKLY
};

InterfaceMode currentMode = MODE_NONE;

// =========================================================
//                     HANDSHAKE (Blockly)
// =========================================================
void waitForHandshake_Blockly() {
  const size_t targetLen = strlen(HANDSHAKE_JS);
  size_t idx = 0;

  while (true) {
    if (Serial.available()) {
      char c = (char)Serial.read();
      if (c == HANDSHAKE_JS[idx]) {
        idx++;
        if (idx >= targetLen) {
          Serial.print("ID=");
          Serial.print(boardId);
          Serial.print(";");
          Serial.print(HANDSHAKE_ARD);
          Serial.flush();
          delay(50);
          return;
        }
      } else {
        idx = 0;
      }
    }
  }
}

// =========================================================
//                     COMMAND HANDLING (Blockly)
// =========================================================
void handleCommands_Blockly() {
  while (Serial.available()) {

    uint8_t cmd = (uint8_t)Serial.read();
    lastCommandTime = millis(); // keep-alive refresh
    standby = false;   // any byte from the app ends the standby
    // A handshake while already in Blockly mode: answer it (its bytes are never command bytes)
    if (cmd == (uint8_t)HANDSHAKE_JS[blocklyHsIdx]) {
      if (++blocklyHsIdx >= strlen(HANDSHAKE_JS)) {
        blocklyHsIdx = 0;
        for (uint8_t i = 0; i < 6; i++) { pwmValues[i] = 0; analogWrite(OUT_PINS[i], 0); }
        Serial.print("ID="); Serial.print(boardId); Serial.print(";");
        Serial.print(HANDSHAKE_ARD);
        Serial.flush();
      }
      continue;
    }
    blocklyHsIdx = (cmd == (uint8_t)HANDSHAKE_JS[0]) ? 1 : 0;


    // ---------------- KEEP ALIVE (0x02) ----------------
    if (cmd == 0x02) {
      return; // nothing else to read
    }

    // ---------------- FORCE DISCONNECT (0x70) ----------------
    if (cmd == 0x70) {
      // Reset outputs
      for (uint8_t i = 0; i < 6; i++) {
        pwmValues[i] = 0;
        analogWrite(OUT_PINS[i], 0);
      }

      connected   = false;
      currentMode = MODE_NONE;

      // Flush serial buffer
      while (Serial.available()) Serial.read();
      return;
    }

    // ---------------- PWM COMMAND (0x9p + value) ----------------
    if ((cmd & 0xF0) == 0x90) {
      while (!Serial.available()); // wait for value byte
      uint8_t val = (uint8_t)Serial.read();

      uint8_t port = cmd & 0x0F;
      if (port < 6) {
        pwmValues[port] = val;
        analogWrite(OUT_PINS[port], val);
      }
      return;
    }

    // Unknown command → ignore
  }
}

// =========================================================
//                     INPUT POLLING (Blockly)
// =========================================================
void pollInputs_Blockly() {
  for (uint8_t i = 0; i < 2; i++) {
    uint8_t current = digitalRead(IN_PINS[i]) ? 1 : 0;
    digitalWrite(OUT_STS_PINS[i], current);

    if (current != lastInputState[i]) {
      lastInputState[i] = current;
      inputState[i]     = current;

      if (edgeCount[i] < 255) edgeCount[i]++;
    }
  }
}

// =========================================================
//                     STATUS PACKET (Blockly)
// =========================================================
void sendStatusPacket_Blockly() {
  uint8_t buf[11];

  buf[0] = HEADER0;
  buf[1] = HEADER1;

  // Outputs
  for (uint8_t i = 0; i < 6; i++) {
    buf[2 + i] = pwmValues[i];
  }

  // Inputs
  for (uint8_t i = 0; i < 2; i++) {
    uint8_t state = inputState[i] & 0x01;

    uint8_t rate;
    if (edgeCount[i] == 0)      rate = 0;
    else if (edgeCount[i] == 1) rate = 1;
    else if (edgeCount[i] == 2) rate = 2;
    else                        rate = 3;

    buf[8 + i] = (state) | (rate << 1);
    edgeCount[i] = 0;
  }

  // Checksum
  if (standby) buf[8] |= 0x80;   // standby flag (older drivers ignore bit 7)

  uint16_t sum = 0;
  for (uint8_t i = 0; i < 10; i++) sum += buf[i];
  buf[10] = (uint8_t)(sum & 0xFF);

  Serial.write(buf, 11);
}

// =========================================================
// LEGACY BIT-BANG MODE (TCLOGO) — NON-BLOCKING
// =========================================================
uint8_t  legacyOutputByte   = 0x00;
uint8_t  legacyLastInputs   = 0x00;
unsigned long legacyLastTxTime = 0;
const unsigned long LEGACY_HEARTBEAT_INTERVAL = 3000; // ms
static uint32_t lastApplyUs = 0;

void loopLegacy_TCLOGO() {
  // Read inputs for status
  uint8_t currentInputs = 0x00;
  if (digitalRead(IN_PINS[0]) == HIGH) currentInputs |= 0x40; // bit 6
  if (digitalRead(IN_PINS[1]) == HIGH) currentInputs |= 0x80; // bit 7
  bool forceUpdate = false;

  // Check if Blockly handshake is starting
  if (Serial.available() > 0) {
    uint8_t peekByte = (uint8_t)Serial.peek();
    if (peekByte == '#') {
      waitForHandshake_Blockly();
      currentMode     = MODE_BLOCKLY;
      lastPacketTime  = micros();
      lastCommandTime = millis();
      return;
    }

    uint32_t interval = (Serial.available() > 8) ? 900 : 1000;
    if ((uint32_t)(micros() - lastApplyUs) >= interval) {
      uint8_t inboundByte = (uint8_t)Serial.read();
      if (!tclogoArm(inboundByte, micros())) {   // a byte from the LEGO Blockly app: ignored, see tclogoArm()
        lastApplyUs = micros();
        return;
      }
      legacyOutputByte = inboundByte & 0x3F;

      // Update outputs (pure ON/OFF, TCLOGO does PWM itself)
      for (int i = 0; i < 6; i++) {
        uint8_t val = (legacyOutputByte & (1 << i)) ? 255 : 0;
        analogWrite(OUT_PINS[i], val);
      }

      forceUpdate = true;
      lastApplyUs = micros();
    }

  }

  if (currentInputs != legacyLastInputs) {
    forceUpdate = true;
  }

  if (millis() - legacyLastTxTime >= LEGACY_HEARTBEAT_INTERVAL) {
    forceUpdate = true;
  }

  if (forceUpdate) {
    uint8_t returnByte = (legacyOutputByte & 0x3F) | currentInputs;
    Serial.write(returnByte);
    legacyLastInputs = currentInputs;
    legacyLastTxTime = millis();
  }

}

// =========================================================
//                     SETUP
// =========================================================
// ---------------- Board ID (LEGO Blockly reconnection) ----------------
// 6 hex digits, created once at random and kept at the end of the EEPROM. Sent as "ID=XXXXXX;" just before the
// handshake reply: after a page reload the app tells identical boards (same USB chip) apart with it.
// New ID: write 0xFF at EEPROM address BOARD_ID_ADDR, then reset the board.
const int BOARD_ID_ADDR = E2END - 4;   // 'I', 'D', then 3 ID bytes

void initBoardId() {
  uint8_t b[3];
  if (EEPROM.read(BOARD_ID_ADDR) == 'I' && EEPROM.read(BOARD_ID_ADDR + 1) == 'D') {
    for (uint8_t i = 0; i < 3; i++) b[i] = EEPROM.read(BOARD_ID_ADDR + 2 + i);
  } else {
    // Seed from the noise of the unconnected analog inputs and the timing of the conversions
    uint32_t seed = micros();
    for (uint8_t k = 0; k < 16; k++) {
      for (uint8_t p = 0; p < 6; p++) seed = seed * 33 + analogRead(A0 + p) + (micros() & 0xFF);
    }
    randomSeed(seed);
    for (uint8_t i = 0; i < 3; i++) {
      b[i] = (uint8_t)random(256);
      EEPROM.update(BOARD_ID_ADDR + 2 + i, b[i]);
    }
    EEPROM.update(BOARD_ID_ADDR, 'I');
    EEPROM.update(BOARD_ID_ADDR + 1, 'D');
  }
  sprintf(boardId, "%02X%02X%02X", b[0], b[1], b[2]);
}

void setup() {
  initBoardId();   // before the pins are set up (reads the floating analog inputs)
  // PWM outputs
  for (uint8_t i = 0; i < 6; i++) {
    pinMode(OUT_PINS[i], OUTPUT);
    analogWrite(OUT_PINS[i], 0);
  }

  // Inputs
  for (uint8_t i = 0; i < 2; i++) {
    pinMode(IN_PINS[i], INPUT_PULLUP);
    pinMode(OUT_STS_PINS[i], OUTPUT);
    digitalWrite(OUT_STS_PINS[i],0);
    lastInputState[i] = digitalRead(IN_PINS[i]) ? 1 : 0;
    inputState[i]     = lastInputState[i];
    edgeCount[i]      = 0;
  }

  Serial.begin(115200);
  delay(50);
  Serial.println("READY");

  connected   = false;
  currentMode = MODE_NONE;
}

// =========================================================
//                     MAIN LOOP
// =========================================================
void loop() {
  if (!connected) {
    // First contact: assume legacy TCLOGO by default
    connected       = true;
    currentMode     = MODE_LEGACY;
    legacyStartMs   = millis();
    lastPacketTime  = micros();
    lastCommandTime = millis();
  }

  if (currentMode == MODE_BLOCKLY) {
    handleCommands_Blockly();

    if (!standby && (millis() - lastCommandTime) > KEEPALIVE_TIMEOUT_MS) {
      for (uint8_t i = 0; i < 6; i++) { pwmValues[i] = 0; analogWrite(OUT_PINS[i], 0); }
      standby = true;   // stays in Blockly mode, see 'standby'
    }
    if (standby && (millis() - lastCommandTime) > STANDBY_GIVEUP_MS) {
      standby = false;
      blocklyHsIdx = 0;
      for (uint8_t i = 0; i < 6; i++) { pwmValues[i] = 0; analogWrite(OUT_PINS[i], 0); }
      connected   = false;   // the next loop() goes back to legacy mode (as after 0x70)
      currentMode = MODE_NONE;
      return;
    }

    // Poll inputs
    pollInputs_Blockly();

    // Send status packet periodically
    unsigned long now = micros();
    if ((now - lastPacketTime) >= PACKET_INTERVAL_US) {
      lastPacketTime = now;
      sendStatusPacket_Blockly();
    }
  } else if (currentMode == MODE_LEGACY) {
    loopLegacy_TCLOGO();
  } else {
    currentMode = MODE_LEGACY;
  }
}
