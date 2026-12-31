# gwcore.py - logic of the gateway phase 0 test (GATEWAY_PLAN.md, sections 3 and 9), without any hardware code.
# Same logic and same messages as SketchArduino/GatewayTest/GatewayTest_core.h (the message list is there).
from array import array
from micropython import const
import struct

T_HELLO = const(0x01)
T_WELCOME = const(0x81)
T_NODE = const(0x82)
T_ANNOUNCE = const(0x60)
T_PING = const(0x70)
T_PONG = const(0xF0)
T_START = const(0x71)
T_STREAM = const(0xF1)
T_STATS_REQ = const(0x72)
T_STATS = const(0xF2)
T_EXIT = const(0x7E)

PROTO_VERSION = const(1)
FW_VERSION = const(3)
KIND_MPY = const(2)
NODE_SELF = const(1)
MAX_MEMBERS = const(10)
HEADER_LEN = const(5)
RADIO_HEADER = const(7)
RADIO_MAX = const(250)
DATA_MAX = const(238)
APP_TIMEOUT_MS = const(5000)
MEMBER_TIMEOUT_MS = const(3000)
ANNOUNCE_MS = const(1000)
RADIO_STUCK_US = const(300000)  # no confirmation of a packet for so long: restart the radio
RADIO_SLOW_US = const(20000)
OUT_MAX = const(14)
HOME_CHANNEL = const(1)  # where the gateways find each other
CHANNEL_DELAY_MS = const(300)  # between T_START and the change: every gateway must have it first
CHANNEL_HOLD_MS = const(5000)  # master: back to the home channel when no T_START came for so long

RADIO_ALL = b"\xff\xff\xff\xff\xff\xff"

# ticks (ms or us) wrap at 2**30 like time.ticks_ms()
_MASK = const(0x3FFFFFFF)
_HALF = const(0x20000000)


def since(now, then):
    return (now - then) & _MASK


def _crc_table():
    t = array("H", bytes(512))
    for i in range(256):
        c = i << 8
        for _ in range(8):
            c = ((c << 1) ^ 0x1021) if c & 0x8000 else c << 1
        t[i] = c & 0xFFFF
    return t


_CRC = _crc_table()


def crc16(data):  # CRC-16/CCITT-FALSE
    t = _CRC
    c = 0xFFFF
    for b in data:
        c = ((c << 8) & 0xFF00) ^ t[(c >> 8) ^ b]
    return c


def usb_encode(frame):  # COBS(frame + CRC) + 0x00
    c = crc16(frame)
    parts = (bytes(frame) + bytes((c & 0xFF, c >> 8))).split(b"\x00")
    out = bytearray()
    last = len(parts) - 1
    for i, p in enumerate(parts):
        while len(p) >= 254:
            out.append(255)
            out += p[:254]
            p = p[254:]
            if not p and i == last:
                break
        else:
            out.append(len(p) + 1)
            out += p
    out.append(0)
    return out


def usb_decode(d):  # the bytes between two 0x00 -> frame, or None
    n = len(d)
    if n < 3 or n > 258:
        return None
    out = bytearray()
    i = 0
    while i < n:
        code = d[i]
        if i + code > n:
            return None
        out += d[i + 1:i + code]
        i += code
        if code != 255 and i < n:
            out.append(0)
    o = len(out) - 2
    if o < HEADER_LEN or o != HEADER_LEN + out[4]:
        return None
    if crc16(memoryview(out)[:o]) != out[o] | out[o + 1] << 8:
        return None
    return out[:o]


class Member:
    def __init__(self, mac):
        self.mac = mac
        self.present = True
        self.info = b""
        self.rssi = 0
        self.last_ms = 0
        self.ping_seq = array("i", [-1] * 32)
        self.ping_us = array("i", [0] * 32)


class GatewayCore:
    # hw: to_app(frame) -> bool, to_radio(mac, packet) -> bool, radio_fails() -> int, free_memory() -> int, us() -> int,
    #     radio_busy() -> bool (the last packet is not confirmed yet), radio_reset(), set_options(rate, bluetooth_off),
    #     more_stats() -> last radio error, BLE interval (x 1.25 ms, 0 = unknown), Bluetooth (1 on, 2 off), radio speed,
    #     Wi-Fi channel; set_channel(channel), never called while a packet is leaving
    def __init__(self, hw, board, board_id, start_number, now_ms=0):
        self.hw = hw
        self.kind = KIND_MPY
        self.info = bytes((KIND_MPY, board)) + bytes(board_id) + bytes((start_number,))
        self.head = b"LG" + bytes((PROTO_VERSION,)) + b"TEST"
        self.master = False
        self.link = 0  # 1 USB, 2 BLE
        self.members = []
        self.exit = False
        self.last_app = self.last_master = self.last_announce = now_ms
        self.up_from = now_ms
        self.up_s = 0
        self.master_mac = None
        self.my_node = 0
        self.seq = 0
        self.stream_ms = 0
        self.stream_size = 16
        self.next_stream = 0
        self.stream_count = 0
        self.stream_pad = bytes(12)
        self.last_tick = None
        self.run = 0
        self.max_loop = 0
        self.slow_loops = 0
        self.refused = 0
        self.app_drops = 0
        self.fails_at_start = 0
        self.out = []  # [mac, packet]: frames for one destination leave together when the previous packet is confirmed
        self.sending = False
        self.sent_us = 0
        self.refused_since = None
        self.channel = self.want_channel = HOME_CHANNEL
        self.channel_at = self.last_start = now_ms
        self.packets = self.max_send = self.slow_sends = self.radio_errors = self.radio_resets = 0

    def has_master(self, now_ms):
        return self.master_mac is not None and since(now_ms, self.last_master) < MEMBER_TIMEOUT_MS

    # One frame from the app
    def app_frame(self, f, link, now_ms, now_us):
        if len(f) < HEADER_LEN or len(f) != HEADER_LEN + f[4]:
            return
        kind = f[0]
        if kind == T_HELLO:
            if not self.master:
                self.stream_ms = 0
                self.members = []
            self.master = True
            self.link = link
            self.last_app = now_ms
            self._go_home(now_ms)
            i = self.info
            self._emit(T_WELCOME, 0, self._next(), bytes((PROTO_VERSION, i[0], i[1], link, i[2], i[3], i[4], FW_VERSION)))
            for n in range(len(self.members) + 1):
                self._send_node(n + 1)
            return
        if not self.master or link != self.link:
            return
        self.last_app = now_ms
        node = f[1]
        if node == NODE_SELF:
            self._own(f, now_us, 0, now_ms)
            return
        if node < 2 or node - 2 >= len(self.members):
            return
        m = self.members[node - 2]
        if kind == T_PING:
            s = f[2] | f[3] << 8
            m.ping_seq[s & 31] = s
            m.ping_us[s & 31] = now_us
        self._radio(m.mac, f)

    # One ESP-NOW packet; rx_us = when it arrived
    def radio_packet(self, mac, p, rssi, rx_us, now_ms):
        n = len(p)
        if n < RADIO_HEADER or p[:RADIO_HEADER] != self.head:
            return
        i = RADIO_HEADER
        while i + HEADER_LEN <= n:
            end = i + HEADER_LEN + p[i + 4]
            if end > n:
                return
            f = p[i:end]
            if self.master:
                self._from_member(mac, f, rssi, rx_us, now_ms)
            elif f[0] < 0x80 and f[0] != T_ANNOUNCE:
                if self.master_mac != mac:
                    self.master_mac = bytes(mac)
                self.last_master = now_ms
                self.my_node = f[1]
                self._own(f, rx_us, rssi, now_ms)
            i = end

    # Every loop. now_us also measures the longest pause between two calls
    def tick(self, now_ms, now_us):
        if self.last_tick is not None:
            gap = since(now_us, self.last_tick)
            if gap > self.max_loop:
                self.max_loop = gap
            if gap > 10000:
                self.slow_loops += 1
        self.last_tick = now_us
        if since(now_ms, self.up_from) >= 1000:
            self.up_from = (self.up_from + 1000) & _MASK
            self.up_s += 1

        if self.master and since(now_ms, self.last_app) > APP_TIMEOUT_MS:
            self.app_gone()
        if self.master:
            for k, m in enumerate(self.members):
                if m.present and since(now_ms, m.last_ms) > MEMBER_TIMEOUT_MS:
                    m.present = False
                    self._send_node(k + 2)
        elif since(now_ms, self.last_announce) >= ANNOUNCE_MS:
            self.last_announce = now_ms
            self._radio(RADIO_ALL, bytes((T_ANNOUNCE, 0, 0, 0, 6)) + self.info)

        if self.stream_ms:
            if not self.master and not self.has_master(now_ms):
                self.stream_ms = 0
            elif since(now_ms, self.next_stream) < _HALF:
                self.next_stream = (self.next_stream + self.stream_ms) & _MASK
                if since(now_ms, self.next_stream) < _HALF:  # late: no burst to catch up
                    self.next_stream = (now_ms + self.stream_ms) & _MASK
                d = struct.pack("<I", self.stream_count) + self.stream_pad
                self.stream_count += 1
                self._emit(T_STREAM, NODE_SELF if self.master else self.my_node, self._next(), d)
        if self.want_channel != HOME_CHANNEL and (
            since(now_ms, self.last_start) > CHANNEL_HOLD_MS if self.master else not self.has_master(now_ms)
        ):
            self._go_home(now_ms)
        if self.sending or self.out or self.channel != self.want_channel:
            self._pump(now_ms)

    def _go_home(self, now_ms):
        if self.want_channel != HOME_CHANNEL:
            self.want_channel = HOME_CHANNEL
            self.channel_at = now_ms

    # The next tick does not count the time since the last one (after a slow but wanted action)
    def skip_loop_time(self):
        self.last_tick = None
        self.max_loop = self.slow_loops = 0

    # The app closed the link (or is silent)
    def app_gone(self):
        self.master = False
        self.stream_ms = 0
        self.members = []
        self.out = []

    def _next(self):
        s = self.seq
        self.seq = (s + 1) & 0xFFFF
        return s

    def _radio(self, mac, f):
        if RADIO_HEADER + len(f) > RADIO_MAX:
            return
        for o in self.out:
            if o[0] == mac and len(o[1]) + len(f) <= RADIO_MAX:
                o[1] += f
                return
        if len(self.out) >= OUT_MAX:
            self.refused += 1
            return
        self.out.append([mac, bytearray(self.head + f)])

    def _restart_radio(self):
        self.radio_resets += 1
        self.out = []  # old by now
        self.sending = False
        self.refused_since = None
        self.hw.radio_reset()

    # One packet at a time
    def _pump(self, now_ms):
        hw = self.hw
        us = hw.us()
        if self.sending:
            took = since(us, self.sent_us)
            if hw.radio_busy():
                if took > RADIO_STUCK_US:
                    self._restart_radio()
                return
            self.sending = False
            if took > self.max_send:
                self.max_send = took
            if took > RADIO_SLOW_US:
                self.slow_sends += 1
        if self.channel != self.want_channel and since(now_ms, self.channel_at) < _HALF:
            self.channel = self.want_channel
            hw.set_channel(self.channel)
        if not self.out:
            return
        mac, packet = self.out[0]
        if hw.to_radio(mac, packet):
            self.out.pop(0)
            self.sending = True
            self.sent_us = us
            self.refused_since = None
            self.packets += 1
        else:  # kept for the next try
            self.radio_errors += 1
            if self.refused_since is None:
                self.refused_since = us
            elif since(us, self.refused_since) > RADIO_STUCK_US:
                self._restart_radio()

    def _emit(self, kind, node, seq, d):
        f = bytes((kind, node, seq & 0xFF, seq >> 8, len(d))) + d
        if self.master:
            if not self.hw.to_app(f):
                self.app_drops += 1
        elif self.master_mac:
            self._radio(self.master_mac, f)

    def _send_node(self, node):
        if node == NODE_SELF:
            state, i, rssi = 1, self.info, 0
        else:
            m = self.members[node - 2]
            state, i, rssi = (1 if m.present else 2), m.info, m.rssi
        self._emit(T_NODE, node, self._next(), bytes((state,)) + i[:5] + bytes((rssi & 0xFF, i[5])))

    # A frame for this gateway's own interface (here: the test functions)
    def _own(self, f, rx_us, rssi, now_ms):
        kind = f[0]
        n = f[4]
        if kind == T_PING and n >= 11:
            r = bytearray(f)
            r[0] = T_PONG
            r[9] = r[10] = r[11] = r[12] = 0
            us = min(since(self.hw.us(), rx_us), 65535)
            r[13] = us & 0xFF
            r[14] = us >> 8
            r[15] = rssi & 0xFF
            if self.master:
                if not self.hw.to_app(r):
                    self.app_drops += 1
            else:
                self._radio(self.master_mac, bytes(r))
        elif kind == T_START and n >= 4:
            ms = f[5] | f[6] << 8
            if f[8] != self.run:  # new run
                self.run = f[8]
                self.stream_count = 0
                self.max_loop = self.slow_loops = self.refused = self.app_drops = 0
                self.packets = self.max_send = self.slow_sends = self.radio_errors = self.radio_resets = 0
                self.fails_at_start = self.hw.radio_fails()
                self.stream_ms = 0
            if ms and not self.stream_ms:
                self.next_stream = (now_ms + ms) & _MASK
            self.stream_ms = ms
            size = max(4, min(f[7], DATA_MAX))
            if size - 4 != len(self.stream_pad):
                self.stream_pad = bytes(size - 4)
            if n >= 6:
                self.hw.set_options(f[9], bool(f[10]) and not (self.master and self.link == 2))
            if n >= 7 and 1 <= f[11] <= 13:
                self.last_start = now_ms
                if f[11] != self.want_channel:
                    self.want_channel = f[11]
                    self.channel_at = (now_ms + CHANNEL_DELAY_MS) & _MASK
        elif kind == T_STATS_REQ:
            hw = self.hw
            self._emit(T_STATS, f[1], f[2] | f[3] << 8, struct.pack(
                "<BIHHHHIIHHIIHHHBBB", self.run, self.max_loop, min(self.slow_loops, 65535),
                (hw.radio_fails() - self.fails_at_start) & 0xFFFF, self.refused & 0xFFFF, self.app_drops & 0xFFFF,
                hw.free_memory(), self.up_s, self.radio_resets & 0xFFFF, self.radio_errors & 0xFFFF, self.packets,
                self.max_send, self.slow_sends & 0xFFFF, *hw.more_stats()))
        elif kind == T_EXIT and self.master:
            self.exit = True

    # Master: a frame from a member
    def _from_member(self, mac, f, rssi, rx_us, now_ms):
        at = -1
        for k, m in enumerate(self.members):
            if m.mac == mac:
                at = k
                break
        kind = f[0]
        if kind == T_ANNOUNCE and f[4] >= 6:
            tell = False
            if at < 0:
                if len(self.members) >= MAX_MEMBERS:
                    return
                m = Member(bytes(mac))
                self.members.append(m)
                at = len(self.members) - 1
                tell = True
            info = bytes(f[5:11])
            if not m.present or m.info != info:
                tell = True
            m.info = info
            m.present = True
            m.rssi = rssi
            m.last_ms = now_ms
            if tell:
                self._send_node(at + 2)
            return
        if at < 0 or kind < 0x80:
            return
        m.last_ms = now_ms
        m.rssi = rssi
        r = bytearray(f)
        r[1] = at + 2
        if kind == T_PONG and f[4] >= 11:
            s = f[2] | f[3] << 8
            if m.ping_seq[s & 31] == s:
                struct.pack_into("<I", r, 9, since(rx_us, m.ping_us[s & 31]))
        if not self.hw.to_app(r):
            self.app_drops += 1
