# main.py - MicroPython version of the gateway phase 0 test (GATEWAY_PLAN.md). Works together with the C++ version.
# Files to copy to the board: main.py and gwcore.py. Written for MicroPython 1.29.
#
# The test uses the USB port of the console (REPL) at 460800 baud. To get the console back (115200 baud):
#   - "MicroPython: back to the console" in gateway-test.html, or
#   - press RESET, then hold BOOT within 2 seconds, or press Ctrl-C within these 2 seconds.
import sys
import time

USB_BAUD = 460800
RADIO_CHANNEL = 1
_SERVICE = "7a0f0001-4c42-4777-8a01-476174657761"
_RX = "7a0f0002-4c42-4777-8a01-476174657761"  # app -> gateway
_TX = "7a0f0003-4c42-4777-8a01-476174657761"  # gateway -> app


class Hardware:
    def __init__(self):
        import bluetooth
        import espnow
        import gc
        import machine
        import network
        import os
        import select

        self.us = time.ticks_us
        self.free_memory = gc.mem_free
        name = os.uname().machine
        self.board = 2 if "S3" in name else 3 if "C3" in name else 1
        self.start_number = os.urandom(1)[0]

        # BLE first, then Wi-Fi. Wi-Fi power saving stays at the default: the ESP32 refuses "none" with Bluetooth on
        self.ble = ble = bluetooth.BLE()
        ble.active(True)
        self.id = ble.config("mac")[1][3:]
        self.name = "GwTest_%02X%02X%02X" % tuple(self.id)
        ble.config(gap_name=self.name, mtu=247)
        ble.irq(self._ble_event)
        service = bluetooth.UUID(_SERVICE)
        ((self.tx, self.rx),) = ble.gatts_register_services(((service, (
            (bluetooth.UUID(_TX), bluetooth.FLAG_NOTIFY),
            (bluetooth.UUID(_RX), bluetooth.FLAG_WRITE | bluetooth.FLAG_WRITE_NO_RESPONSE),
        )),))
        ble.gatts_set_buffer(self.rx, 1024, True)  # writes are added one after the other until they are read
        self.adv = b"\x02\x01\x06\x11\x07" + bytes(service)
        self.scan = bytes((len(self.name) + 1, 9)) + self.name.encode()
        self.conn = None
        self.mtu = 23
        self.ble_in = False
        self.ble_closed = False
        self.ble_out = bytearray()
        self.advertising = False

        sta = network.WLAN(network.STA_IF)
        sta.active(True)
        sta.config(channel=RADIO_CHANNEL)
        self.radio = radio = espnow.ESPNow()
        radio.config(rxbuf=4096)
        radio.active(True)
        self.peers = set()

        self.poll = select.poll()
        self.poll.register(sys.stdin, select.POLLIN)
        self.usb_byte = bytearray(1)
        self.usb_in = bytearray()
        self.uart = machine.UART(0, baudrate=USB_BAUD)  # only the speed: the console keeps the port

    def _ble_event(self, event, data):
        if event == 1:  # connected
            self.conn = data[0]
            self.mtu = 23
        elif event == 2:  # disconnected
            self.conn = None
            self.ble_closed = True
            self.advertising = False
        elif event == 3:  # written
            self.ble_in = True
        elif event == 21:  # MTU
            self.mtu = data[1]

    def radio_fails(self):
        return self.radio.stats()[2]

    def to_radio(self, mac, packet):
        try:
            if mac not in self.peers:
                self.radio.add_peer(mac)
                self.peers.add(mac)
            self.radio.send(mac, packet, False)
            return True
        except OSError:
            return False

    def to_app(self, frame):
        if self.link() == 1:
            sys.stdout.buffer.write(self.encode(frame))
            return True
        if self.conn is None or len(self.ble_out) + len(frame) > 1024:
            return False
        self.ble_out += frame
        return True

    # Send the waiting frames: as many whole frames per notification as fit
    def flush_ble(self):
        out = self.ble_out
        room = self.mtu - 3
        while out and self.conn is not None:
            n = 0
            while n < len(out):
                end = n + 5 + out[n + 4]
                if end > room:
                    break
                n = end
            if n == 0:  # a frame longer than the link allows: cannot be sent
                self.ble_out = bytearray()
                return
            try:
                self.ble.gatts_notify(self.conn, self.tx, bytes(out[:n]))
            except OSError:  # no free buffer: next loop
                break
            out = out[n:]
        self.ble_out = out

    def advertise(self, want):
        if want == self.advertising:
            return
        self.advertising = want
        if want:
            self.ble.gap_advertise(30000, self.adv, resp_data=self.scan)
        else:
            self.ble.gap_advertise(None)


def run(loops=-1):
    import gc
    import gwcore
    import micropython

    hw = Hardware()
    core = gwcore.GatewayCore(hw, hw.board, hw.id, hw.start_number, time.ticks_ms())
    hw.link = lambda: core.link
    hw.encode = gwcore.usb_encode
    decode = gwcore.usb_decode
    ipoll, stdin, byte, usb_in = hw.poll.ipoll, sys.stdin.buffer, hw.usb_byte, hw.usb_in
    ms, us = time.ticks_ms, time.ticks_us
    radio, table = hw.radio, hw.radio.peers_table
    gc.collect()
    micropython.kbd_intr(-1)  # from now on 0x03 is data, not Ctrl-C
    sys.stdout.buffer.write(b"\r\nGatewayTest MicroPython v1  " + hw.name.encode() + b"\r\n\x00")
    try:
        while loops and not core.exit:
            loops -= 1

            # USB: wait up to 1 ms for a byte, then take everything that is waiting
            wait = 0 if radio.any() or hw.ble_in else 1
            ready = False
            for _ in ipoll(wait):
                ready = True
            while ready:
                ready = False
                stdin.readinto(byte)
                b = byte[0]
                if b:
                    if len(usb_in) < 300:
                        usb_in.append(b)
                else:
                    f = decode(usb_in)
                    usb_in = bytearray()
                    if f:
                        core.app_frame(f, 1, ms(), us())
                for _ in ipoll(0):
                    ready = True

            while radio.any():
                mac, packet = radio.recv(0)
                if packet:
                    seen = table.get(mac)
                    core.radio_packet(mac, packet, seen[0] if seen else 0, us(), ms())

            if hw.ble_in:
                hw.ble_in = False
                data = hw.ble.gatts_read(hw.rx)
                i = 0
                while i + 5 <= len(data):
                    end = i + 5 + data[i + 4]
                    if end > len(data):
                        break
                    core.app_frame(data[i:end], 2, ms(), us())
                    i = end
            if hw.ble_closed:
                hw.ble_closed = False
                hw.ble_out = bytearray()
                if core.link == 2:
                    core.app_gone()

            core.tick(ms(), us())
            if hw.ble_out:
                hw.flush_ble()
            # Advertise only while nobody uses this gateway: the radio is shared with ESP-NOW
            hw.advertise(hw.conn is None and not core.master and not core.has_master(ms()))
    finally:
        time.sleep_ms(50)
        hw.uart.init(baudrate=115200)
        micropython.kbd_intr(3)
    return core


def start():
    from machine import Pin
    import os

    boot = Pin(9 if "C3" in os.uname().machine else 0, Pin.IN, Pin.PULL_UP)
    print("GatewayTest starts in 2 s (hold BOOT or press Ctrl-C to stay in the console)")
    for _ in range(40):
        time.sleep_ms(50)
        if not boot.value():
            print("BOOT held: console")
            return
    run()


if __name__ == "__main__":
    start()
