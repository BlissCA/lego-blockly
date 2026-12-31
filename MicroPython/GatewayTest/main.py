# main.py - MicroPython version of the gateway phase 0 test (GATEWAY_PLAN.md). Works together with the C++ version.
# Files to copy to the board: main.py and gwcore.py. Written for MicroPython 1.29.
#
# The test uses the USB port of the console (REPL) at 460800 baud. To get the console back (115200 baud):
#   - "MicroPython: back to the console" in gateway-test.html, or
#   - press RESET, then hold BOOT within 2 seconds, or press Ctrl-C within these 2 seconds.
import sys
import time

USB_BAUD = 460800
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
        self.restart = machine.reset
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
        self.mtu_asked = False
        self.ble_in = False
        self.ble_closed = False
        self.ble_out = bytearray()
        self.advertising = False
        self.ble_interval = 0  # x 1.25 ms, known after the first change

        self.sta = network.WLAN(network.STA_IF)
        self.radio = espnow.ESPNow()
        self.radio.config(rxbuf=4096)
        self.rates = {1: espnow.RATE_1M, 6: espnow.RATE_6M, 24: espnow.RATE_24M}
        self.rate = self.wanted_rate = 1
        self.channel = 1
        self.want_ble_off = False
        self.radio_error = 0
        self.start_radio()

        self.poll = select.poll()
        self.poll.register(sys.stdin, select.POLLIN)
        self.usb_byte = bytearray(1)
        self.usb_in = bytearray()
        self.usb_speed(USB_BAUD)

    # Only the speed: the console keeps the port. MicroPython 1.29 sets the speed, then raises ESP_ERR_INVALID_STATE,
    # because the console does not use the UART driver of ESP-IDF.
    # On the ESP32 the console port runs from a 1 MHz clock, too slow to receive at 460800 baud: use the 80 MHz one
    # (UART0 register CONF0, bit 27). The S3 and C3 already use a fast clock.
    def usb_speed(self, baud):
        from machine import UART, mem32

        if self.board == 1:
            mem32[0x3FF40020] |= 1 << 27
        try:
            UART(0, baudrate=baud)
        except OSError:
            pass

    def start_radio(self):
        self.sta.active(True)
        self.sta.config(channel=self.channel)
        if self.ble is None:
            self.sta.config(pm=0)  # no power saving
        self.radio.active(True)
        self.peers = set()
        if self.rate != 1:
            self.radio.config(rate=self.rates[self.rate])

    # The radio does not confirm or accept packets any more. Stopping Wi-Fi also frees its send buffers.
    def radio_reset(self):
        self.radio.active(False)
        self.sta.active(False)
        self.start_radio()

    def set_channel(self, channel):
        self.channel = channel
        self.sta.config(channel=channel)

    def radio_busy(self):
        s = self.radio.stats()
        return s[1] < s[0]

    def set_options(self, rate, bluetooth_off):
        self.wanted_rate = rate if rate in self.rates else 1
        self.want_ble_off = bluetooth_off

    # True after a slow change
    def apply_options(self):
        if self.wanted_rate != self.rate:
            self.rate = self.wanted_rate
            self.radio.config(rate=self.rates[self.rate])
        if self.want_ble_off and self.ble is not None and self.conn is None:
            self.ble.active(False)
            self.ble = None
            self.advertising = False
            self.sta.config(pm=0)  # the receiver is always on; refused (by a crash) while Bluetooth is on
            return True
        return False

    def more_stats(self):
        interval = self.ble_interval if self.conn is not None else 0
        return self.radio_error, interval, 1 if self.ble else 2, self.rate, self.sta.config("channel")

    def _ble_event(self, event, data):
        # The MTU (21) and the connection parameters (27) may come before "connected": reset them at the end of a connection
        if event == 1:  # connected
            self.conn = data[0]
        elif event == 2:  # disconnected
            self.conn = None
            self.mtu = 23
            self.mtu_asked = False
            self.ble_interval = 0
            self.ble_closed = True
            self.advertising = False
        elif event == 3:  # written
            self.ble_in = True
        elif event == 21:  # MTU
            self.mtu = data[1]
        elif event == 27:  # connection parameters changed
            self.ble_interval = data[1]

    def radio_fails(self):
        return self.radio.stats()[2]

    def to_radio(self, mac, packet):
        try:
            if mac not in self.peers:
                self.radio.add_peer(mac)
                self.peers.add(mac)
            self.radio.send(mac, packet, False)
            return True
        except OSError as e:
            self.radio_error = abs(e.errno or 0) & 0xFFFF
            return False

    def to_app(self, frame):
        if self.link() == 1:
            sys.stdout.buffer.write(self.encode(frame))
            return True
        if self.conn is None or len(self.ble_out) + len(frame) > 1024:
            return False
        if len(frame) > self.mtu - 3:  # too long for this link: counted as dropped
            if not self.mtu_asked:  # the app side did not ask for longer packets: do it from here
                self.mtu_asked = True
                try:
                    self.ble.gattc_exchange_mtu(self.conn)
                except OSError:
                    pass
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
        if self.ble is None or want == self.advertising:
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
    sys.stdout.buffer.write(b"\r\nGatewayTest MicroPython v3  " + hw.name.encode() + b"\r\n\x00")
    try:
        while loops and not core.exit:
            loops -= 1

            # USB: take everything that is waiting. Never wait here: the shortest wait of MicroPython is one system tick
            # (up to 10 ms), and a radio packet does not end it.
            ready = False
            for _ in ipoll(0):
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
            if hw.apply_options():
                core.skip_loop_time()
            # Nobody uses this gateway any more: restart, to be found again by Bluetooth
            if hw.ble is None and not core.master and not core.has_master(ms()):
                hw.restart()
            if hw.ble_out:
                hw.flush_ble()
            # Advertise only while nobody uses this gateway: the radio is shared with ESP-NOW
            hw.advertise(hw.conn is None and not core.master and not core.has_master(ms()))
    finally:
        time.sleep_ms(50)
        hw.usb_speed(115200)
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
    try:
        run()
    except Exception as e:  # kept in a file: the USB port is not a console during the test
        with open("error.txt", "w") as f:
            sys.print_exception(e, f)
        raise


if __name__ == "__main__":
    start()
