// Lego Interface A – Dual Protocol (TCLOGO + Blockly PF‑IR) – V4.1
// Board: Arduino UNO / NANO
// 115200 baud, TCLOGO bit‑bang + Blockly PF‑IR
// NON‑BLOCKING TCLOGO timing (no delayMicroseconds)
// Timerless software PWM on all 6 outputs (micros()-driven)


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
// TIMERLESS SOFTWARE PWM — 6 channels @ ~1 kHz
// =========================================================

volatile uint8_t softPWM_duty[6] = {0,0,0,0,0,0};
static uint8_t  softPWM_phase    = 0;
static uint32_t softPWM_lastUs   = 0;
const uint16_t  SOFTPWM_PERIOD_US = 1000; // 1 kHz frame

void SoftPWM_Init() {
  for (uint8_t i = 0; i < 6; i++) {
    pinMode(OUT_PINS[i], OUTPUT);
    digitalWrite(OUT_PINS[i], LOW);
    softPWM_duty[i] = 0;
  }
  softPWM_phase  = 0;
  softPWM_lastUs = micros();
}

void SoftPWM_Set(uint8_t channel, uint8_t duty) {
  if (channel < 6) {
    softPWM_duty[channel] = duty;
  }
}

// Call this frequently from loop() to update PWM
void SoftPWM_Update() {
  uint32_t now = micros();
  if ((uint32_t)(now - softPWM_lastUs) >= 4) {
    softPWM_lastUs = now;
    softPWM_phase++;

    for (uint8_t i = 0; i < 6; i++) {
      if (softPWM_phase < softPWM_duty[i])
        digitalWrite(OUT_PINS[i], HIGH);
      else
        digitalWrite(OUT_PINS[i], LOW);
    }
  }
}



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
// PF IR variables
// =========================================================
const uint8_t PF_IR_PIN = 2;   // D2 (PD2)

// PF mode
#define PF_COMBO_DIRECT_MODE     0x01
#define PF_SINGLE_PIN_CONTINUOUS 0x2
#define PF_SINGLE_PIN_TIMEOUT    0x3
#define PF_SINGLE_OUTPUT         0x4
#define PF_ESCAPE                0x4

// PF IR QUEUE (8‑slot ring buffer)
struct PfCmd {
  uint8_t code1;
  uint8_t code2;
  uint8_t channel;
};

PfCmd pf_queue[8];
volatile uint8_t pf_q_head = 0;
volatile uint8_t pf_q_tail = 0;

void pf_enqueue(uint8_t code1, uint8_t code2, uint8_t channel) {
  uint8_t next = (pf_q_head + 1) & 7;
  if (next == pf_q_tail) {
    return;
  }
  pf_queue[pf_q_head].code1 = code1;
  pf_queue[pf_q_head].code2 = code2;
  pf_queue[pf_q_head].channel = channel;
  pf_q_head = next;
}

// ---------------- PF IR STATE ----------------
volatile bool pf_busy = false;

volatile uint8_t pf_frame_bytes[2];  // code1, code2
volatile uint8_t pf_bit_index = 0;   // 0..7
volatile uint8_t pf_byte_index = 0;  // 0 or 1
volatile uint8_t pf_repeat = 0;      // 0..5

volatile uint8_t pf_toggle[4] = {0,0,0,0};
volatile uint8_t pf_channel = 0;

volatile bool pf_carrier_enabled = false;

enum PfState {
  PF_IDLE,
  PF_START_BIT_CARRIER,
  PF_START_BIT_PAUSE,
  PF_DATA_BIT_CARRIER,
  PF_DATA_BIT_PAUSE,
  PF_STOP_BIT_CARRIER,
  PF_STOP_BIT_PAUSE,
  PF_INTER_FRAME
};

volatile PfState pf_state = PF_IDLE;
volatile bool pf_current_bit = 0;
volatile uint8_t pf_message_count = 0;


// =========================================================
// TIMER HELPERS
// =========================================================

inline void pf_timer1Schedule(uint16_t us) {
  uint16_t ticks = us * 2; // 0.5 µs per tick
  OCR1A = TCNT1 + ticks;
}

// Timer2: 38 kHz carrier interrupt toggling D2
void pf_initTimer2_carrier() {
  pinMode(PF_IR_PIN, OUTPUT);
  digitalWrite(PF_IR_PIN, LOW);

  TCCR2A = 0;
  TCCR2B = 0;

  TCCR2A |= (1 << WGM21); // CTC
  TCCR2B |= (1 << CS21);  // prescaler 8

  OCR2A = 26; // ~13 µs half-period

  TIMSK2 |= (1 << OCIE2A);
}

ISR(TIMER2_COMPA_vect) {
  if (pf_carrier_enabled) {
    PIND = (1 << PIND2);
  }
}

// Timer1: PF bit timing
void pf_initTimer1_bits() {
  TCCR1A = 0;
  TCCR1B = 0;

  TCCR1B |= (1 << WGM12); // CTC
  TCCR1B |= (1 << CS11);  // prescaler 8

  TIMSK1 &= ~(1 << OCIE1A);
}


// =========================================================
// MESSAGE PAUSE (non-blocking)
// =========================================================
uint16_t pf_compute_message_pause_us(uint8_t channel, uint8_t count) {
  uint8_t a = 0;
  if (count == 0)
    a = 4 - channel + 1;
  else if (count == 1 || count == 2)
    a = 5;
  else if (count == 3 || count == 4)
    a = 5 + (channel + 1) * 2;

  return (uint16_t)a * 77;
}

// =========================================================
// START PF FRAME (non-blocking)
// =========================================================
void pf_startFrame(uint8_t code1, uint8_t code2, uint8_t channel) {
  if (pf_busy) {
    pf_enqueue(code1, code2, channel);
    return;
  }

  pf_frame_bytes[0] = code1;
  pf_frame_bytes[1] = code2;
  pf_bit_index = 0;
  pf_byte_index = 0;
  pf_repeat = 0;
  pf_message_count = 0;
  pf_channel = channel;

  pf_state = PF_START_BIT_CARRIER;
  pf_busy = true;

  TIMSK1 |= (1 << OCIE1A);

  uint16_t pause_us = pf_compute_message_pause_us(channel, pf_message_count);
  pf_message_count++;
  pf_timer1Schedule(pause_us);
}

// =========================================================
// TIMER1 ISR — PF BIT STATE MACHINE
// =========================================================
ISR(TIMER1_COMPA_vect) {
  switch (pf_state) {

    case PF_START_BIT_CARRIER:
      pf_carrier_enabled = true;
      pf_timer1Schedule(156);
      pf_state = PF_START_BIT_PAUSE;
      pf_current_bit = 0;
      break;

    case PF_START_BIT_PAUSE:
      pf_carrier_enabled = false;
      pf_timer1Schedule(1014);
      pf_state = PF_DATA_BIT_CARRIER;
      pf_bit_index = 0;
      pf_byte_index = 0;
      break;

    case PF_DATA_BIT_CARRIER: {
      uint8_t b = pf_frame_bytes[pf_byte_index];
      uint8_t mask = 0x80 >> pf_bit_index;
      pf_current_bit = (b & mask) ? 1 : 0;

      pf_carrier_enabled = true;
      pf_timer1Schedule(156);
      pf_state = PF_DATA_BIT_PAUSE;
      break;
    }

    case PF_DATA_BIT_PAUSE:
      pf_carrier_enabled = false;
      pf_timer1Schedule(pf_current_bit ? 546 : 260);

      pf_bit_index++;
      if (pf_bit_index >= 8) {
        pf_bit_index = 0;
        pf_byte_index++;
        if (pf_byte_index >= 2) {
          pf_state = PF_STOP_BIT_CARRIER;
        } else {
          pf_state = PF_DATA_BIT_CARRIER;
        }
      } else {
        pf_state = PF_DATA_BIT_CARRIER;
      }
      break;

    case PF_STOP_BIT_CARRIER:
      pf_carrier_enabled = true;
      pf_timer1Schedule(156);
      pf_state = PF_STOP_BIT_PAUSE;
      break;

    case PF_STOP_BIT_PAUSE:
      pf_carrier_enabled = false;
      pf_timer1Schedule(1014);
      pf_state = PF_INTER_FRAME;
      break;

    case PF_INTER_FRAME:
      pf_repeat++;
      if (pf_repeat >= 6) {
        pf_state = PF_IDLE;
        pf_busy = false;
        TIMSK1 &= ~(1 << OCIE1A);

        if (pf_q_tail != pf_q_head) {
          PfCmd cmd = pf_queue[pf_q_tail];
          pf_q_tail = (pf_q_tail + 1) & 7;
          pf_startFrame(cmd.code1, cmd.code2, cmd.channel);
        }
      } else {
        uint16_t pause_us = pf_compute_message_pause_us(pf_channel, pf_message_count);
        pf_message_count++;
        pf_timer1Schedule(pause_us);
        pf_state = PF_START_BIT_CARRIER;
      }
      break;

    case PF_IDLE:
    default:
      TIMSK1 &= ~(1 << OCIE1A);
      pf_busy = false;
      break;
  }
}

// =========================================================
// HIGH-LEVEL PF COMMANDS
// =========================================================
void pf_singleOutput(uint8_t pwm, uint8_t output, uint8_t channel) {
  uint8_t nib1 = pf_toggle[channel] | channel;
  uint8_t nib2 = PF_SINGLE_OUTPUT | output;
  uint8_t nib3 = pwm;
  uint8_t nib4 = 0xF ^ nib1 ^ nib2 ^ nib3;

  uint8_t code1 = (nib1 << 4) | nib2;
  uint8_t code2 = (nib3 << 4) | nib4;

  pf_startFrame(code1, code2, channel);

  pf_toggle[channel] = (pf_toggle[channel] == 0) ? 8 : 0;
}

void pf_comboPWM(uint8_t blue_pwm, uint8_t red_pwm, uint8_t channel) {
  uint8_t nib1 = PF_ESCAPE | channel;
  uint8_t nib2 = blue_pwm;
  uint8_t nib3 = red_pwm;
  uint8_t nib4 = 0xF ^ nib1 ^ nib2 ^ nib3;

  uint8_t code1 = (nib1 << 4) | nib2;
  uint8_t code2 = (nib3 << 4) | nib4;

  pf_startFrame(code1, code2, channel);
}


// =========================================================
// HANDSHAKE (Blockly)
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
// COMMAND HANDLING (Blockly)
// =========================================================
void handleCommands_Blockly() {
  while (Serial.available()) {

    uint8_t cmd = (uint8_t)Serial.read();
    lastCommandTime = millis();
    standby = false;   // any byte from the app ends the standby
    // A handshake while already in Blockly mode: answer it (its bytes are never command bytes)
    if (cmd == (uint8_t)HANDSHAKE_JS[blocklyHsIdx]) {
      if (++blocklyHsIdx >= strlen(HANDSHAKE_JS)) {
        blocklyHsIdx = 0;
        for (uint8_t i = 0; i < 6; i++) { pwmValues[i] = 0; SoftPWM_Set(i, 0); }
        Serial.print("ID="); Serial.print(boardId); Serial.print(";");
        Serial.print(HANDSHAKE_ARD);
        Serial.flush();
      }
      continue;
    }
    blocklyHsIdx = (cmd == (uint8_t)HANDSHAKE_JS[0]) ? 1 : 0;


    if (cmd == 0x02) {
      return;
    }

    if (cmd == 0x70) {
      for (uint8_t i = 0; i < 6; i++) {
        pwmValues[i] = 0;
        SoftPWM_Set(i, 0);
      }

      connected   = false;
      currentMode = MODE_NONE;

      while (Serial.available()) Serial.read();
      return;
    }

    if ((cmd & 0xF0) == 0x90) {
      while (!Serial.available());
      uint8_t val = (uint8_t)Serial.read();

      uint8_t port = cmd & 0x0F;
      if (port < 6) {
        pwmValues[port] = val;
        SoftPWM_Set(port, val);
      }
      return;
    }

    if ((cmd & 0xF0) == 0xA0) {
      while (!Serial.available());
      uint8_t val = (uint8_t)Serial.read();

      uint8_t ch     = cmd & 0x0F;
      uint8_t pf_out = (val & 0xF0) >> 4;
      uint8_t pf_pwm = val & 0x0F;
      if (ch < 4) {
        pf_singleOutput(pf_pwm, pf_out, ch);
      }
      return;
    }

    if ((cmd & 0xF0) == 0xB0) {
      while (!Serial.available());
      uint8_t val = (uint8_t)Serial.read();

      uint8_t ch       = cmd & 0x0F;
      uint8_t pf_pwm_b = (val & 0xF0) >> 4;
      uint8_t pf_pwm_r = val & 0x0F;
      if (ch < 4) {
        pf_comboPWM(pf_pwm_b, pf_pwm_r, ch);
      }
      return;
    }
  }
}


// =========================================================
// INPUT POLLING (Blockly)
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
// STATUS PACKET (Blockly)
// =========================================================
void sendStatusPacket_Blockly() {
  uint8_t buf[11];

  buf[0] = HEADER0;
  buf[1] = HEADER1;

  for (uint8_t i = 0; i < 6; i++) {
    buf[2 + i] = pwmValues[i];
  }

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
  uint8_t currentInputs = 0x00;
  if (digitalRead(IN_PINS[0]) == HIGH) currentInputs |= 0x40;
  if (digitalRead(IN_PINS[1]) == HIGH) currentInputs |= 0x80;
  bool forceUpdate = false;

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

      for (int i = 0; i < 6; i++) {
        uint8_t val = (legacyOutputByte & (1 << i)) ? 255 : 0;
        SoftPWM_Set(i, val);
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
// SETUP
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
  SoftPWM_Init();

  for (uint8_t i = 0; i < 2; i++) {
    pinMode(IN_PINS[i], INPUT_PULLUP);
    pinMode(OUT_STS_PINS[i], OUTPUT);
    digitalWrite(OUT_STS_PINS[i],0);
    lastInputState[i] = digitalRead(IN_PINS[i]) ? 1 : 0;
    inputState[i]     = lastInputState[i];
    edgeCount[i]      = 0;
  }

  pf_initTimer2_carrier();
  pf_initTimer1_bits();

  Serial.begin(115200);
  delay(50);
  Serial.println("READY");

  connected   = false;
  currentMode = MODE_NONE;
}


// =========================================================
// MAIN LOOP
// =========================================================
void loop() {
  SoftPWM_Update();

  if (!connected) {
    connected       = true;
    currentMode     = MODE_LEGACY;
    legacyStartMs   = millis();
    lastPacketTime  = micros();
    lastCommandTime = millis();
  }

  if (currentMode == MODE_BLOCKLY) {
    handleCommands_Blockly();

    if (!standby && (millis() - lastCommandTime) > KEEPALIVE_TIMEOUT_MS) {
      for (uint8_t i = 0; i < 6; i++) { pwmValues[i] = 0; SoftPWM_Set(i, 0); }
      standby = true;   // stays in Blockly mode, see 'standby'
    }
    if (standby && (millis() - lastCommandTime) > STANDBY_GIVEUP_MS) {
      standby = false;
      blocklyHsIdx = 0;
      for (uint8_t i = 0; i < 6; i++) { pwmValues[i] = 0; SoftPWM_Set(i, 0); }
      connected   = false;   // the next loop() goes back to legacy mode (as after 0x70)
      currentMode = MODE_NONE;
      return;
    }

    pollInputs_Blockly();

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
