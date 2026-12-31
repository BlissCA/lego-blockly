// GatewayTest_core.h - logic of the gateway phase 0 test (GATEWAY_PLAN.md, sections 3 and 9), without any hardware
// code: frames, roles (master / member), ping, stream, statistics. MicroPython/GatewayTest/gwcore.py is the same logic.
//
// Frame:  type, node, sequence (16 bits, low byte first), data length, data
// USB:    COBS(frame + CRC-16) + 0x00     BLE: frames one after the other     ESP-NOW: 'L' 'G' 1 + group (4) + frames
#pragma once
#include <stdint.h>
#include <stddef.h>
#include <string.h>

// ---------------- Message types ----------------
const uint8_t T_HELLO     = 0x01;   // app -> master: protocol version
const uint8_t T_ALIVE     = 0x02;   // app -> master
const uint8_t T_WELCOME   = 0x81;   // protocol, firmware kind, board, link, board ID (3), version
const uint8_t T_NODE      = 0x82;   // state (1 present, 2 lost), firmware kind, board, board ID (3), rssi, start number
const uint8_t T_ANNOUNCE  = 0x60;   // member -> everybody (radio only): firmware kind, board, board ID (3), start number
const uint8_t T_PING      = 0x70;   // tag (4), 7 bytes filled on the way back, padding
const uint8_t T_PONG      = 0xF0;   // tag (4), radio time us (4, by the master), handling time us (2), rssi, padding
const uint8_t T_START     = 0x71;   // stream period ms (2, 0 = off), stream data size, run number (new run = statistics at 0),
                                    // version 2: radio speed Mbit/s, 1 = Bluetooth off where the app does not use it,
                                    // version 3: Wi-Fi channel (all gateways change together, see CHANNEL_DELAY_MS)
const uint8_t T_STREAM    = 0xF1;   // counter (4), padding
const uint8_t T_STATS_REQ = 0x72;
const uint8_t T_STATS     = 0xF2;   // run, longest loop us (4), loops > 10 ms (2), radio failures (2), radio refused (2),
                                    // app messages dropped (2), free memory (4), up time s (4), version 2: see StatsV2
const uint8_t T_EXIT      = 0x7E;   // MicroPython only: back to the console

const uint8_t  PROTO_VERSION = 1;
const uint8_t  FW_VERSION    = 3;
const uint8_t  KIND_CPP      = 1;   // (2 = MicroPython)
const uint8_t  NODE_LINK     = 0;
const uint8_t  NODE_SELF     = 1;   // the master's own number; members get 2, 3...
const uint8_t  MAX_MEMBERS   = 10;
const uint8_t  HEADER_LEN    = 5;
const uint8_t  RADIO_HEADER  = 7;
const uint16_t RADIO_MAX     = 250;
const uint8_t  DATA_MAX      = RADIO_MAX - RADIO_HEADER - HEADER_LEN;   // 238
const uint32_t APP_TIMEOUT_MS    = 5000;
const uint32_t MEMBER_TIMEOUT_MS = 3000;
const uint32_t ANNOUNCE_MS       = 1000;
const uint32_t RADIO_STUCK_US    = 300000;   // no confirmation of a packet for so long: restart the radio
const uint32_t RADIO_SLOW_US     = 20000;
const uint8_t  HOME_CHANNEL      = 1;        // where the gateways find each other
const uint32_t CHANNEL_DELAY_MS  = 300;      // between T_START and the change: every gateway must have it first
const uint32_t CHANNEL_HOLD_MS   = 5000;     // master: back to the home channel when no T_START came for so long

static inline void     put16(uint8_t* p, uint16_t v) { p[0] = v; p[1] = v >> 8; }
static inline void     put32(uint8_t* p, uint32_t v) { p[0] = v; p[1] = v >> 8; p[2] = v >> 16; p[3] = v >> 24; }
static inline uint16_t get16(const uint8_t* p) { return p[0] | (uint16_t)(p[1] << 8); }

// ---------------- USB framing ----------------
static inline uint16_t crc16(const uint8_t* p, size_t n) {   // CRC-16/CCITT-FALSE
  uint16_t c = 0xFFFF;
  while (n--) {
    c ^= (uint16_t)(*p++) << 8;
    for (uint8_t i = 0; i < 8; i++) c = (c & 0x8000) ? (uint16_t)((c << 1) ^ 0x1021) : (uint16_t)(c << 1);
  }
  return c;
}

// frame (n bytes, room for 2 more) -> out (at least n + 5 bytes); returns the number of bytes, final 0x00 included
static inline size_t usbEncode(uint8_t* frame, size_t n, uint8_t* out) {
  uint16_t c = crc16(frame, n);
  frame[n++] = c & 0xFF;
  frame[n++] = c >> 8;
  size_t codeAt = 0, o = 1;
  uint8_t code = 1;
  for (size_t i = 0; i < n; i++) {
    if (frame[i]) { out[o++] = frame[i]; code++; }
    if (!frame[i] || code == 0xFF) { out[codeAt] = code; codeAt = o++; code = 1; }
  }
  out[codeAt] = code;
  out[o++] = 0;
  return o;
}

// Collects the bytes from USB; push() returns the length of a complete valid frame (in buf), else 0
struct UsbReader {
  uint8_t buf[RADIO_MAX + 8];
  size_t  len = 0;
  bool    tooLong = false;
  size_t push(uint8_t b) {
    if (b) {
      if (len < sizeof(buf)) buf[len++] = b; else tooLong = true;
      return 0;
    }
    size_t n = len;
    bool bad = tooLong;
    len = 0;
    tooLong = false;
    if (bad || n < 3) return 0;
    size_t i = 0, o = 0;
    while (i < n) {   // decoded in place: the output is never longer than what was read
      uint8_t code = buf[i++];
      for (uint8_t k = 1; k < code; k++) {
        if (i >= n) return 0;
        buf[o++] = buf[i++];
      }
      if (code != 0xFF && i < n) buf[o++] = 0;
    }
    if (o < (size_t)HEADER_LEN + 2 || crc16(buf, o - 2) != get16(buf + o - 2)) return 0;
    o -= 2;
    return (o == (size_t)HEADER_LEN + buf[4]) ? o : 0;
  }
};

// ---------------- Hardware functions given by the sketch ----------------
struct GatewayHw {
  bool (*toApp)(uint8_t* frame, size_t n);                               // false: dropped (2 spare bytes after the frame)
  bool (*toRadio)(const uint8_t* mac, const uint8_t* packet, size_t n);  // false: refused by the radio
  bool (*radioBusy)();                                                   // the last packet is not confirmed yet
  uint32_t (*radioDoneUs)();                                             // when the last packet was confirmed
  void (*radioReset)();                                                  // restart the radio
  void (*setOptions)(uint8_t rate, bool bluetoothOff);                   // from T_START
  void (*moreStats)(uint8_t* d);                                         // last radio error (2), BLE interval x 1.25 ms (2),
                                                                         // Bluetooth 1 on 2 off, radio speed, Wi-Fi channel
  uint16_t (*radioFails)();                                              // packets without acknowledgement so far
  uint32_t (*freeMemory)();
  void (*setChannel)(uint8_t channel);                                   // Wi-Fi channel, never while a packet is leaving
};

const uint8_t RADIO_ALL[6] = {0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF};

// Frames waiting for one destination: they leave together, in one packet, when the previous packet is confirmed
struct RadioOut {
  uint8_t len = 0;
  uint8_t data[RADIO_MAX];
};

struct Member {
  bool     used = false, present = false;
  uint8_t  mac[6] = {0};
  uint8_t  info[6] = {0};       // announce: firmware kind, board, ID (3), start number
  int8_t   rssi = 0;
  uint32_t lastMs = 0;
  uint16_t pingSeq[32] = {0};   // when each ping left by radio
  uint32_t pingUs[32] = {0};
};

class GatewayCore {
 public:
  GatewayHw hw = {};
  uint8_t  kind = KIND_CPP, board = 0, id[3] = {0}, startNumber = 0;
  bool     master = false;
  uint8_t  link = 0;            // 1 USB, 2 BLE
  uint8_t  group[4] = {'T', 'E', 'S', 'T'};

  bool hasMaster(uint32_t nowMs) const { return masterSeen && nowMs - lastMasterMs < MEMBER_TIMEOUT_MS; }

  // One frame from the app
  void appFrame(const uint8_t* f, size_t n, uint8_t fromLink, uint32_t nowMs, uint32_t nowUs) {
    if (n < HEADER_LEN || n != (size_t)HEADER_LEN + f[4]) return;
    if (f[0] == T_HELLO) {
      if (!master) { streamMs = 0; for (auto& m : members) m.used = false; }
      master = true;
      link = fromLink;
      lastAppMs = nowMs;
      goHome(nowMs);
      uint8_t d[8] = {PROTO_VERSION, kind, board, link, id[0], id[1], id[2], FW_VERSION};
      emit(T_WELCOME, NODE_LINK, seqOut++, d, sizeof(d));
      sendNode(NODE_SELF);
      for (uint8_t i = 0; i < MAX_MEMBERS; i++) if (members[i].used) sendNode(i + 2);
      return;
    }
    if (!master || fromLink != link) return;
    lastAppMs = nowMs;
    uint8_t node = f[1];
    if (node == NODE_SELF) { ownFrame(f, n, nowUs, 0, nowMs); return; }
    if (node < 2 || node >= 2 + MAX_MEMBERS || !members[node - 2].used) return;
    Member& m = members[node - 2];
    if (f[0] == T_PING) {
      uint16_t s = get16(f + 2);
      m.pingSeq[s & 31] = s;
      m.pingUs[s & 31] = nowUs;
    }
    radio(node - 2, f, n);
  }

  // One ESP-NOW packet; rxUs = when it arrived
  void radioPacket(const uint8_t* mac, const uint8_t* p, size_t n, int8_t rssi, uint32_t rxUs, uint32_t nowMs) {
    if (n < RADIO_HEADER || p[0] != 'L' || p[1] != 'G' || p[2] != PROTO_VERSION || memcmp(p + 3, group, 4)) return;
    for (size_t i = RADIO_HEADER; i + HEADER_LEN <= n;) {
      size_t len = HEADER_LEN + p[i + 4];
      if (i + len > n) return;
      const uint8_t* f = p + i;
      if (master) fromMember(mac, f, len, rssi, rxUs, nowMs);
      else if (f[0] < 0x80 && f[0] != T_ANNOUNCE) {
        memcpy(masterMac, mac, 6);
        masterSeen = true;
        lastMasterMs = nowMs;
        myNode = f[1];
        ownFrame(f, len, rxUs, rssi, nowMs);
      }
      i += len;
    }
  }

  // Every loop. nowUs also measures the longest pause between two calls
  void tick(uint32_t nowMs, uint32_t nowUs) {
    if (lastTickUs) {
      uint32_t gap = nowUs - lastTickUs;
      if (gap > maxLoopUs) maxLoopUs = gap;
      if (gap > 10000 && slowLoops < 65535) slowLoops++;
    }
    lastTickUs = nowUs ? nowUs : 1;

    if (master && nowMs - lastAppMs > APP_TIMEOUT_MS) appGone();
    if (master) {
      for (uint8_t i = 0; i < MAX_MEMBERS; i++) {
        Member& m = members[i];
        if (m.used && m.present && nowMs - m.lastMs > MEMBER_TIMEOUT_MS) { m.present = false; sendNode(i + 2); }
      }
    } else if (nowMs - lastAnnounceMs >= ANNOUNCE_MS) {
      lastAnnounceMs = nowMs;
      uint8_t f[HEADER_LEN + 6] = {T_ANNOUNCE, 0, 0, 0, 6, kind, board, id[0], id[1], id[2], startNumber};
      radio(TO_ALL, f, sizeof(f));
    }

    if (streamMs && !master && !hasMaster(nowMs)) streamMs = 0;
    if (streamMs && (int32_t)(nowMs - nextStreamMs) >= 0) {
      nextStreamMs += streamMs;
      if ((int32_t)(nowMs - nextStreamMs) >= 0) nextStreamMs = nowMs + streamMs;   // late: no burst to catch up
      uint8_t d[DATA_MAX] = {0};
      put32(d, streamCount++);
      emit(T_STREAM, master ? NODE_SELF : myNode, seqOut++, d, streamSize);
    }
    if (master ? nowMs - lastStartMs > CHANNEL_HOLD_MS : !hasMaster(nowMs)) goHome(nowMs);
    pump(nowMs);
  }

  // The next tick does not count the time since the last one (after a slow but wanted action)
  void skipLoopTime() { lastTickUs = 0; maxLoopUs = 0; slowLoops = 0; }

  // The app closed the link (or is silent)
  void appGone() { master = false; streamMs = 0; for (auto& m : members) m.used = false; clearRadio(); }

  uint16_t appDrops = 0;

 private:
  Member   members[MAX_MEMBERS];
  uint32_t lastAppMs = 0, lastMasterMs = 0, lastAnnounceMs = 0, lastTickUs = 0;
  bool     masterSeen = false;
  uint8_t  masterMac[6] = {0}, myNode = 0;
  uint16_t seqOut = 0;
  uint16_t streamMs = 0;
  uint8_t  streamSize = 16, run = 0;
  uint32_t nextStreamMs = 0, streamCount = 0;
  uint32_t maxLoopUs = 0;
  uint16_t slowLoops = 0, radioRefused = 0, failsAtStart = 0;

  // Radio output: one place per member, then the master, then everybody
  static const uint8_t TO_MASTER = MAX_MEMBERS, TO_ALL = MAX_MEMBERS + 1, OUTS = MAX_MEMBERS + 2;
  RadioOut outs[OUTS];
  uint8_t  nextOut = 0;
  bool     sending = false, refusing = false;
  uint32_t sentUs = 0, refusedSinceUs = 0;
  uint32_t packets = 0, maxSendUs = 0;
  uint16_t slowSends = 0, radioErrors = 0, radioResets = 0;
  uint8_t  channel = HOME_CHANNEL, wantChannel = HOME_CHANNEL;
  uint32_t channelAtMs = 0, lastStartMs = 0;

  void goHome(uint32_t nowMs) {
    if (wantChannel == HOME_CHANNEL) return;
    wantChannel = HOME_CHANNEL;
    channelAtMs = nowMs;
  }

  void clearRadio() { for (auto& o : outs) o.len = 0; }

  void radio(uint8_t to, const uint8_t* f, size_t n) {
    RadioOut& o = outs[to];
    size_t at = o.len ? o.len : RADIO_HEADER;
    if (at + n > RADIO_MAX) { radioRefused++; return; }
    if (!o.len) {
      const uint8_t h[RADIO_HEADER] = {'L', 'G', PROTO_VERSION, group[0], group[1], group[2], group[3]};
      memcpy(o.data, h, sizeof(h));
    }
    memcpy(o.data + at, f, n);
    o.len = at + n;
  }

  void restartRadio() {
    radioResets++;
    clearRadio();   // old by now
    sending = refusing = false;
    hw.radioReset();
  }

  // One packet at a time, each destination in turn
  void pump(uint32_t nowMs) {
    uint32_t us = microsNow();
    if (sending) {
      if (hw.radioBusy()) { if (us - sentUs > RADIO_STUCK_US) restartRadio(); return; }
      sending = false;
      uint32_t took = hw.radioDoneUs() - sentUs;
      if (took < RADIO_STUCK_US * 2) {
        if (took > maxSendUs) maxSendUs = took;
        if (took > RADIO_SLOW_US) slowSends++;
      }
    }
    if (channel != wantChannel && (int32_t)(nowMs - channelAtMs) >= 0) {
      channel = wantChannel;
      hw.setChannel(channel);
    }
    for (uint8_t k = 0; k < OUTS; k++) {
      uint8_t i = (nextOut + k) % OUTS;
      RadioOut& o = outs[i];
      if (!o.len) continue;
      if (i < MAX_MEMBERS && !members[i].used) { o.len = 0; continue; }
      sentUs = us;
      if (hw.toRadio(i == TO_ALL ? RADIO_ALL : i == TO_MASTER ? masterMac : members[i].mac, o.data, o.len)) {
        o.len = 0;
        nextOut = i + 1;
        sending = true;
        refusing = false;
        packets++;
      } else {   // kept for the next try
        radioErrors++;
        if (!refusing) { refusing = true; refusedSinceUs = us; }
        else if (us - refusedSinceUs > RADIO_STUCK_US) restartRadio();
      }
      return;
    }
  }

  // Build a frame and send it to the app (master) or to the master (member)
  void emit(uint8_t type, uint8_t node, uint16_t seq, const uint8_t* d, uint8_t n) {
    uint8_t f[HEADER_LEN + DATA_MAX + 2] = {type, node, (uint8_t)seq, (uint8_t)(seq >> 8), n};
    memcpy(f + HEADER_LEN, d, n);
    if (master) { if (!hw.toApp(f, HEADER_LEN + n)) appDrops++; }
    else if (masterSeen) radio(TO_MASTER, f, HEADER_LEN + n);
  }

  void sendNode(uint8_t node) {
    uint8_t d[8] = {1, kind, board, id[0], id[1], id[2], 0, startNumber};
    if (node != NODE_SELF) {
      const Member& m = members[node - 2];
      d[0] = m.present ? 1 : 2;
      memcpy(d + 1, m.info, 5);
      d[6] = (uint8_t)m.rssi;
      d[7] = m.info[5];
    }
    emit(T_NODE, node, seqOut++, d, sizeof(d));
  }

  // A frame for this gateway's own interface (here: the test functions)
  void ownFrame(const uint8_t* f, size_t n, uint32_t rxUs, int8_t rssi, uint32_t nowMs) {
    const uint8_t* d = f + HEADER_LEN;
    uint8_t len = f[4];
    if (f[0] == T_PING && len >= 11 && len <= DATA_MAX) {
      uint8_t r[DATA_MAX];
      memcpy(r, d, len);
      put32(r + 4, 0);
      uint32_t us = microsNow() - rxUs;
      put16(r + 8, us > 65535 ? 65535 : us);
      r[10] = (uint8_t)rssi;
      emit(T_PONG, f[1], get16(f + 2), r, len);
    } else if (f[0] == T_START && len >= 4) {
      uint16_t ms = get16(d);
      if (d[3] != run) {   // new run
        run = d[3];
        streamCount = 0;
        maxLoopUs = 0;
        slowLoops = radioRefused = appDrops = 0;
        packets = maxSendUs = 0;
        slowSends = radioErrors = radioResets = 0;
        failsAtStart = hw.radioFails();
        streamMs = 0;
      }
      if (ms && !streamMs) nextStreamMs = nowMs + ms;
      streamMs = ms;
      streamSize = d[2] < 4 ? 4 : (d[2] > DATA_MAX ? DATA_MAX : d[2]);
      if (len >= 6) hw.setOptions(d[4], d[5] && !(master && link == 2));
      if (len >= 7 && d[6] >= 1 && d[6] <= 13) {
        lastStartMs = nowMs;
        if (d[6] != wantChannel) { wantChannel = d[6]; channelAtMs = nowMs + CHANNEL_DELAY_MS; }
      }
    } else if (f[0] == T_STATS_REQ) {
      uint8_t s[42] = {0};
      s[0] = run;
      put32(s + 1, maxLoopUs);
      put16(s + 5, slowLoops);
      put16(s + 7, hw.radioFails() - failsAtStart);
      put16(s + 9, radioRefused);
      put16(s + 11, appDrops);
      put32(s + 13, hw.freeMemory());
      put32(s + 17, nowMs / 1000);
      put16(s + 21, radioResets);   // StatsV2
      put16(s + 23, radioErrors);
      put32(s + 25, packets);
      put32(s + 29, maxSendUs);
      put16(s + 33, slowSends);
      hw.moreStats(s + 35);
      emit(T_STATS, f[1], get16(f + 2), s, sizeof(s));
    }
  }

  // Master: a frame from a member
  void fromMember(const uint8_t* mac, const uint8_t* f, size_t n, int8_t rssi, uint32_t rxUs, uint32_t nowMs) {
    int at = -1;
    for (uint8_t i = 0; i < MAX_MEMBERS; i++) if (members[i].used && !memcmp(members[i].mac, mac, 6)) at = i;
    if (f[0] == T_ANNOUNCE && f[4] >= 6) {
      bool tell = false;
      if (at < 0) {
        for (uint8_t i = 0; i < MAX_MEMBERS && at < 0; i++) if (!members[i].used) at = i;
        if (at < 0) return;
        members[at] = Member();
        members[at].used = true;
        memcpy(members[at].mac, mac, 6);
        tell = true;
      }
      Member& m = members[at];
      if (!m.present || memcmp(m.info, f + HEADER_LEN, 6)) tell = true;
      memcpy(m.info, f + HEADER_LEN, 6);
      m.present = true;
      m.rssi = rssi;
      m.lastMs = nowMs;
      if (tell) sendNode(at + 2);
      return;
    }
    if (at < 0 || f[0] < 0x80) return;
    Member& m = members[at];
    m.lastMs = nowMs;
    m.rssi = rssi;
    uint8_t d[DATA_MAX];
    if (f[4] > DATA_MAX) return;
    memcpy(d, f + HEADER_LEN, f[4]);
    uint16_t s = get16(f + 2);
    if (f[0] == T_PONG && f[4] >= 11 && m.pingSeq[s & 31] == s) put32(d + 4, rxUs - m.pingUs[s & 31]);
    emit(f[0], at + 2, s, d, f[4]);
  }

 public:
  uint32_t (*microsNow)() = nullptr;
};
