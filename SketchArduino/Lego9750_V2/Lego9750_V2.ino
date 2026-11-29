// Lego Interface A – Optimized Driver (v2)
// Board: Arduino UNO / NANO

#include <EEPROM.h>

char boardId[7] = "";   // board ID, see initBoardId()

// ---------------- Pin mapping ----------------
const uint8_t OUT_PINS[6] = {3, 5, 6, 9, 10, 11};  // Outputs 0-5
const uint8_t IN_PINS[2]  = {7, 8};                // Inputs 6-7
const uint8_t OUT_STS_PINS[2]  = {12, 13};         // Output Pins for Inputs 6-7 Status

// ---------------- Protocol constants ----------------
const uint8_t HEADER0 = 0xA1;
const uint8_t HEADER1 = 0xAF;

const unsigned long PACKET_INTERVAL_US = 5000; // 5 ms
const unsigned long KEEPALIVE_TIMEOUT_MS = 3000; // 3 seconds

// ---------------- Input state / counters ----------------
uint8_t inputState[2] = {0, 0};
uint8_t lastInputState[2] = {0, 0};
uint8_t edgeCount[2] = {0, 0};

// ---------------- Output tracking ----------------
uint8_t pwmValues[6] = {0,0,0,0,0,0};

// ---------------- Timing ----------------
unsigned long lastPacketTime = 0;
unsigned long lastCommandTime = 0;

// ---------------- Handshake strings ----------------
const char *HANDSHAKE_JS  = "###Do you byte, when I knock?$$$";
const char *HANDSHAKE_ARD = "###Just a bit off the block!$$$";

// ---------------- State ----------------
bool connected = false;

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
}

// =========================================================
//                     MAIN LOOP
// =========================================================
void loop() {
  if (!connected) {
    waitForHandshake();
    connected = true;
    lastPacketTime = micros();
    lastCommandTime = millis();
  }

  // 1) Handle incoming commands
  handleCommands();

  // 2) Check keep-alive timeout
  if ((millis() - lastCommandTime) > KEEPALIVE_TIMEOUT_MS) {
    forceDisconnect();
    return;
  }

  // 3) Poll inputs
  pollInputs();

  // 4) Send status packet periodically
  unsigned long now = micros();
  if ((now - lastPacketTime) >= PACKET_INTERVAL_US) {
    lastPacketTime = now;
    sendStatusPacket();
  }
}

// =========================================================
//                     HANDSHAKE
// =========================================================
void waitForHandshake() {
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
//                     COMMAND HANDLING
// =========================================================
void handleCommands() {
  while (Serial.available()) {

    uint8_t cmd = (uint8_t)Serial.read();
    lastCommandTime = millis(); // keep-alive refresh

    // ---------------- KEEP ALIVE (0x02) ----------------
    if (cmd == 0x02) {
      return; // nothing else to read
    }

    // ---------------- FORCE DISCONNECT (0x70) ----------------
    if (cmd == 0x70) {
      forceDisconnect();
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
//                     INPUT POLLING
// =========================================================
void pollInputs() {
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
//                     STATUS PACKET
// =========================================================
void sendStatusPacket() {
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
  uint16_t sum = 0;
  for (uint8_t i = 0; i < 10; i++) sum += buf[i];
  buf[10] = (uint8_t)(sum & 0xFF);

  Serial.write(buf, 11);
}

// =========================================================
//                     FORCE DISCONNECT
// =========================================================
void forceDisconnect() {
  // Reset outputs
  for (uint8_t i = 0; i < 6; i++) {
    pwmValues[i] = 0;
    analogWrite(OUT_PINS[i], 0);
  }

  connected = false;

  // Flush serial buffer
  while (Serial.available()) Serial.read();
}
