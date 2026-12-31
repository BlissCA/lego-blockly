# LEGO Blockly gateways V3 (Interface A and B over ESP-NOW): plan

Status: design discussed with the owner on 2026-12-30. Phase 0 (measuring tools, C++ and MicroPython) built the same day,
the C++ version measured on real boards (section 10, phase 0), the MicroPython version on an ESP32 as a member and as a USB and BLE master. "Owner" marks a decision; the rest is a proposal.

Goal: several Interface A and Interface B gateways (ESP32) controlled through **one** USB or BLE connection. The gateway
connected to the PC passes the data to the others by ESP-NOW.

```
                         ESP-NOW     +--> gateway LegoA2 --- Interface A
PC (Chrome) == USB/BLE ==> gateway --+
                           LegoA1    +--> gateway LegoB1 --- Interface B
                           |
                           Interface A
```

## 1. Words used here

| Word | Meaning |
|---|---|
| Gateway | one ESP32 with one LEGO interface (A or B), or none (a bridge) |
| Bridge | a gateway without LEGO interface, connected to the PC by USB: it only passes the data to the others (the owner's usual setup) |
| Master | the gateway connected to the PC. It is a **role for the time of the connection**, not a kind of gateway: any gateway of the group can be it |
| Group | the gateways that work together ("Train"). Its ID and name are saved in each member; it does not depend on the PC or on which gateway is the master |
| Node | a gateway's number (1, 2, 3...) in the protocol, given by the master |

## 2. Owner's decisions (2026-12-30)

1. New drivers beside the existing ones; V2 and the current Interface B driver stay as they are.
2. Data on change, kept in an IO table that the blocks read. Fast inputs, counters and analog values must stay quick.
3. USB and BLE both supported.
4. The same sketch in every gateway.
5. Interface A and Interface B gateways can be mixed. One gateway serves A **or** B, not both at once.
6. One compact, standard protocol between app and master.
7. Automatic detection, simple setup, names that can be changed.
8. The existing blocks are kept.
9. Boards: ESP-WROOM-32 and ESP32-S3; ESP32-C3 if it is good enough.
10. No TC Logo legacy mode in V3 (the V6 sketch keeps it).
11. A lost gateway stops the program, unless the device is optional (as today).
12. Pairing: a click on **Add** is enough, no button press on the gateway.
13. Phase 0 measures both a C++ and a MicroPython gateway.
14. The autonomous gateway (section 9) is part of the plan, as a later phase.
15. Usual setup: a **bridge** on USB, and all the Interface A / B gateways remote, by ESP-NOW. BLE is for special cases
    (for example an Android phone), not the recommended link.
16. Targets, C++ and MicroPython: 99 % of the round trips under 25 ms by USB, 120 ms by BLE.
17. (2026-12-31) **C++** for the bridge and the normal gateways, **MicroPython** for the autonomous ones.
18. The normal gateways are remote I/O of a host "PLC" (Lego Blockly): speed, regularity and reliability come first, with
    ESP-NOW as a virtual cable. An autonomous gateway is not remote I/O: it runs its program locally, and the host only
    exchanges messages with it and starts / stops programs.
19. About 6 gateways is already a very big project: design and test for 6 (the protocol allows more).
20. Interface A and B first. The other functions of a universal gateway (section 9a) are decided later.

## 3. Protocol (version 1)

### 3.1 Principles

- **State** (inputs, outputs): always the full value, never "+1". The newest replaces the oldest, so a lost message is
  repaired by the next one. Not acknowledged.
- **Event** (PF IR, VLL, "on for", settings): done exactly once: sequence number, acknowledgement, repeated if there is
  no answer; a gateway that gets the same event twice acknowledges it again but does not redo it.
- The same frames on USB, BLE and ESP-NOW: the master forwards them without decoding A or B data.

### 3.2 Frame

| Byte | Content |
|---|---|
| 0 | type |
| 1 | node: 0 = the link / master itself, 1...n = a gateway, 0xFF = all |
| 2-3 | sequence number (16 bits, low byte first) |
| 4 | data length |
| 5... | data (numbers low byte first) |

| Link | Around the frame |
|---|---|
| USB | frame + CRC-16, COBS-encoded, ended by 0x00. Finds its place again after an error, and ignores the ESP32 boot text |
| BLE | one or more frames per write / notification (BLE has its own error check) |
| ESP-NOW | `'L' 'G'`, protocol version, group ID (4 bytes), then one or more frames, 250 bytes at most |

### 3.3 Messages

| Type | Direction | Name | Content |
|---|---|---|---|
| 0x01 | app -> master | HELLO | protocol version, app session number |
| 0x81 | master -> app | WELCOME | protocol version, firmware, board ID, group ID and name |
| 0x02 | app -> master | ALIVE | sent when nothing else was sent for 1 s |
| 0x82 | master -> app | NODE | a gateway appeared, changed or was lost: see 3.4 |
| 0x10 | app -> gateway | OUT | all the outputs of one gateway: see 3.5 |
| 0x90 | gateway -> app | IN | the inputs that changed, or all of them: see 3.5 |
| 0x91 | gateway -> app | OUT_NOW | outputs as really applied (full refresh only) |
| 0x11 | app -> gateway | EVENT | event code + parameters |
| 0x92 | gateway -> app | ACK | sequence number of the event, result: received / done / cancelled / error |
| 0x12 | app -> all | STOP | all outputs off, VLL and timers cancelled |
| 0x20 | app -> gateway | CONFIG | add, release, rename, identify, interface type, channel, analog deadband |
| 0x9F | gateway -> app | LOG | text for the console |
| 0x30-0x3F, 0xB0-0xBF | both | reserved | local programs and messages between gateways (section 9) |

### 3.4 NODE: the description of a gateway

Node number, board ID (last 3 bytes of the Bluetooth MAC, the same ID as the V6 sketch), state (`in the group`, `new`,
`in another group`, `lost`), interface type (A / B), interface answering or not (B), board type, firmware, start number
(changes at each restart), radio signal, name, group name.

A new kind of device later = a new interface type; the frame does not change.

### 3.5 IO data

| | Interface A | Interface B |
|---|---|---|
| OUT | 6 bytes, PWM 0-255 | 8 bytes, one per output: mode (off / on / float / timed), direction, power 0-7 |
| IN: start | flags (standby), mask of the inputs that follow | flags (standby, red stop button), mask of the inputs that follow |
| IN: per input | state, edges (16 bits), "on" count (16 bits) = 5 bytes | raw word (value + state), rotation (16 bits, signed), "on" count (16 bits) = 6 bytes |
| Events | PF IR single, PF IR combo | on for, VLL send, VLL cancel |

- Rotation and counts are running totals that wrap around; the driver adds the difference. "Reset" blocks only change an
  offset in the driver. After a gateway restart (new start number) the driver takes a new reference: no jump.
- "Reverse" is worked out in the driver, which sends the resulting direction. This also fixes the current driver, where
  `on left`, `reverse`, `on left` skips the last command.
- Mode `timed` = the output is held by an event (on for, VLL): the OUT refresh does not disturb it; off at the end.

### 3.6 When data is sent

| Data | Sent |
|---|---|
| Digital input | at once |
| Rotation, counts | on change, at most every 10 ms |
| Analog value (B) | on change beyond the deadband, at most every 20 ms (Interface B itself sends about 50 packets/s) |
| Outputs | at once; several changes waiting = one message with the newest values |
| Full refresh gateway -> app | every 500 ms |
| Full refresh app -> master | every 1 s |
| Full refresh master -> gateways | every 200 ms |

The gateway samples Interface A inputs at 1 kHz or more and counts by itself, so a short pulse is not lost between
messages. The master puts the frames of several gateways in the same USB / BLE transfer.

### 3.7 Losses and safety

| Case | What happens |
|---|---|
| No message from the app for 3 s, or the USB / BLE link closed | the master tells all gateways: outputs off |
| A gateway hears no master for 1 s | outputs off (standby); restored when the master is back |
| The master hears no gateway for 3 s | NODE `lost`: `handleDeviceLost` for that device only |
| A gateway restarted | outputs stay off until the program sends a new command |
| The master is lost | all its devices are lost |
| STOP | STOP frame sent 3 times to all, acknowledged by each gateway |

The 1 s app refresh and 3 s limit allow for Chrome slowing the timers of a hidden page (to be tested in phase 0).

## 4. Groups and pairing

- **First connection:** every gateway without a group is offered with **Add**, also the one connected to the PC (it can stay
  a bridge, section 5.2). The first **Add** creates the group (random ID, name asked, default "Gateways1") and saves it in
  the gateway on the PC and in the added one. A gateway used alone: one click on its own **Add**, the first time only.
- **New gateways:** a gateway without a group announces itself about once per second on channels 1, 6 and 11. The master
  tells the app: it appears in the Devices list in 1-3 s, also while a program runs.
- **Known gateways:** a member powered on later joins its master by itself, no click.
- **Two apps, two groups:** a master only talks to its own group. A new gateway shows in both apps; the first **Add** gets
  it. A gateway of another group shows as "in use by Crane", without Add (only if it is heard on the same channel).
- **Two apps, the same group:** the second connection is refused: "This group is already controlled by another app".
- **Leaving:** **Release** in the app; without that app, hold the gateway's BOOT button for 5 s while it runs.
- **Channel:** 6 by default for a group (channel test, section 10); can be changed in the group's settings.
- No encryption at first: the group ID prevents mistakes, not attacks.

## 5. In the app

### 5.1 Connect list

Two entries (owner's wording), because Chrome uses a different picker for each (same choice as the NXT):

- `Interface A/B Gateway (USB)`
- `Interface A/B Gateway (BLE)`

The word "master" is not used there: you may connect to any gateway of the group, and it becomes the master. The old
entries stay ("Interface A + PF IR" could become "Interface A + PF IR (V2)").

### 5.2 Devices list

A connection gets a **group row**, with its gateways under it:

```
 Devices
 +--------------------------------------------+
 | # Train - USB, 3 of 4 connected            |   group row
 |    # LegoA1 - Connected (USB)              |   the master: the gateway the PC is connected to
 |    # LegoA2 - Connected                    |
 |    # LegoB1 - Connected                    |
 |    o LegoA3 - not connected                |   grey: switched off or out of range
 |    + New: Interface A  3F2A1C       [Add]  |
 +--------------------------------------------+
 [Connect] [Disconnect] [Connect all] [Gateway...]
```

The master is an ordinary device too (its own Interface A or B). The group row is not a device: it is never offered in
the blocks. Before the first Add its text is "Gateway - USB".

**Bridge:** the gateway connected to the PC is not added by itself; it is offered with [Add] like the others. Add the
remote gateways only, and it stays a bridge: no setting to make, no device "LegoA" that does not exist in the blocks. The
group row then shows "Train - USB bridge". The bridge keeps the group ID, so it works again after a restart, and
**Gateway...** on the group row can still add its interface later. Any other member can replace a broken bridge.

### 5.3 Where the commands are

| Command | Where |
|---|---|
| Add | button on the "New" row |
| Identify, Rename, Release, Interface type (Auto / A / B / none) | **Gateway...** button under the list, or right-click on the gateway |
| Rename the group, channel | the same button with the group row selected |
| Connect / Disconnect | the existing buttons |

- **Gateway...** is only enabled when a V3 row is selected; it opens a small dialog.
- Identify is also in the "New" row's right-click menu, to see which one it is before adding it.
- Disconnect on one gateway: its outputs go off and it turns grey; the others go on. This also holds for the master's own
  interface: the link stays open. Disconnect on the group row closes the link.
- Rename, Release and Add are refused while a program runs.
- The panel rebuilds its rows only when the names change (`refreshDevicesPanel`): keep that rule, now with the "New"
  rows, otherwise the buttons get no click. Today a right-click on a grey row = forget: for V3 rows it becomes a menu.

### 5.4 Names

- Default names stay `LegoA1`, `LegoB1`...: old projects find their device. The board ID shows in the tooltip and dialog.
- The name is saved in the gateway, so it is the same on another PC.
- **Free names need a change:** `getLegoADropdown` / `getLegoBDropdown` filter on names starting with "LegoA" / "LegoB".
  They must also accept the V3 classes, or a gateway called "Crane" would not show in the blocks.
- Rename changes the name in the blocks of the open program too.
- The project saves name + board ID. If the same board has another name when the project is loaded, the app offers to
  update the blocks.
- Name already used in the app (two groups with a LegoA1): the second gets the next free name for this session.

## 6. Existing blocks

| Blocks | V3 |
|---|---|
| `legoa2_*`, PF IR (`legopf_*`) | unchanged: the driver has the same methods (`inputOn`, `getRot`, `getCountOn`, `outPwm`, `outCombo`, `portsOff`, `pf_Single`, `pf_Combo`...) |
| `legoa_*` (V1) | the driver also gets the old names (`outOn`, `comboL`, `pwm`...); check each against the V1 driver |
| Interface B | unchanged: same methods as `LegoInterfaceB` |
| VLL | `sendVLL` still ends when the sending ends and returns `{ sent, total, cancelled }`; the blocks write `vllPreambleMs` / `vllUnitMs` directly, so these stay properties |
| Optional / connected? | unchanged, they work by device name |

No new block is needed at first.

## 7. The gateway sketch

One sketch, `SketchArduino/LegoGateway/`, with one pin map per board in a header.

- **Interface type:** `Auto` at first: A, but it regularly tries the Interface B handshake; an answer makes it B, and this
  is saved. Interface A cannot be detected (no answer possible). The type can be forced in the app. A bridge has the type
  `none`: it leaves the interface pins alone.
- **Interface A pins (WROOM-32):** as the V6 sketch: outputs 13, 12, 14, 27, 26, 25; inputs 33, 32; IR 4.
- **Interface B pins (WROOM-32):** a hardware serial port on 16 / 17 (not on WROVER boards), through an RS-232 converter
  (MAX3232, supplied with 3.3 V): Interface B uses RS-232 levels, which would damage the ESP32. The gateway replaces the PC on the cable.
- **Interface B side:** 9600 baud, handshake, keep-alive about every 2 s and the 19-byte packets are done in the gateway,
  with a check of the packets (the current driver only counts 19 bytes and has no way to find its place again).
- **VLL:** timed by the ESP32 instead of the browser.
- **BLE:** NimBLE, own service, manufacturer data `FF FF 'L' 'B' 'g' 'w'` for the picker filter (as ESP32io), 7.5-15 ms
  connection interval asked. A gateway that already has a master does not advertise.
- **Boards:** the C3 has one core and just enough PWM channels (6). USB master or member first; BLE master only if
  phase 0 shows it is good enough. A small C3 or S3 board would suit a bridge (no interface pins needed).

## 8. App files

- `device/gatewayProtocol.js` (frames done, for phase 0): frames, COBS, CRC, message layouts; no serial, no BLE, no DOM (testable without hardware).
- `device/gatewayLink.js`: USB and BLE links.
- `device/DeviceLegoGateway.js`: the connection: nodes, refresh, acknowledgements, group commands.
- `device/DeviceLegoA_v3.js`, `device/DeviceLegoB_v3.js`: IO table + the methods of the blocks.

**One generic driver, or one per kind of gateway?** Both, in two layers:

```
 Blocks:   Interface A blocks     PF IR blocks     Interface B blocks     (later: ESP32io blocks)
                  |                    |                  |                       |
 Devices:         +---- LegoA_v3 ------+              LegoB_v3               (later: Io_v3)       one small file per function
                           |                              |                       |
 Connection:               +------------- DeviceLegoGateway ----------------------+               generic, only one
                                                |
 Link:                              gatewayLink: USB or BLE                                       generic, only one
```

| Layer | What it does | Knows about Interface A / B? |
|---|---|---|
| Link + connection (generic) | USB / BLE, frames, which gateways are there, Add / Release / Rename, repeats, losses, STOP | no |
| Device (one per function) | what the blocks call (`outPwm`, `getRot`...) and the meaning of the IO bytes | yes, its own only |

- Why not one single driver: the blocks need a separate device for each gateway (`LegoA1`, `LegoB1`), with its own name,
  dropdown, optional setting and loss. Interface A and B also have different methods.
- Why a generic connection: the difficult part (radio, losses, safety) is written and tested once.
- A new function later (I/O board...) = one device file + one part in the sketch + its interface type. Link, connection and
  existing devices do not change.
- PF IR is not a gateway of its own at first: it belongs to the Interface A gateway, as in V2. If infrared is added to the
  other functions (section 9a), its methods go in one shared file that the devices use.
- The sketch has the same two layers: a common part (USB, BLE, ESP-NOW, group) and one part per function.
- `deviceManager.js`, `main.js`, `index.html`, `styles.css`, `service-worker.js`: usual checklist of CLAUDE.md, plus:
  devices that share one link, group rows, reconnecting through any gateway of the group.

## 9. Autonomous gateway (later phase)

Interface A or B used like an RCX or NXT: direct commands from the app, **or** a program stored in the gateway that runs
without the PC.

- **Language:** MicroPython on the ESP32 (ESP-NOW, PWM and infrared timing are built in). The owner already wrote a
  MicroPython driver for Interface B: a good base, and a reference for the Interface B phase.
- **Role:** the local program takes the master role. It controls its own interface and the other gateways of its group,
  which may be C++ or MicroPython: the protocol is the same.
- **Messages:** gateways can send messages to each other by ESP-NOW, like the RCX by infrared.
- **Start / stop:** button, power-up (optional), or the app. A program error or STOP = all outputs off. When the app
  connects while a program runs, it shows it and can stop it before taking control.
- **In Lego Blockly**, not a separate IDE: a choice "Run on PC" / "Download to gateway". Blockly generates Python for the
  standard blocks; the Interface A / B blocks get Python generators. Tasks and waits become `asyncio`. Blocks that need
  the PC (HMI, hubs, gamepads...) are refused with a clear message. The programs are stored apart from the firmware.

**One firmware or two?** Decided after phase 0: two (decision 17, second line of the table).

| Phase 0 result for MicroPython | Choice |
|---|---|
| within the targets on WROOM-32 and S3, as member and as master | one MicroPython firmware for everything |
| too slow or irregular | C++ for the gateway, MicroPython for the autonomous version, same protocol |

**Installation (both cases):** a web page with an Install button (ESP Web Tools, Chrome, Web Serial). The user downloads
nothing else: MicroPython and the gateway modules are one firmware (frozen modules), built automatically on GitHub. The
firmware is written in parts, not as one merged file, so that an update keeps the name and the group. USB is shared with
the MicroPython console: keep a way back to it (BOOT held after a reset).

## 9a. Universal gateway (idea of the owner, 2026-12-31; to be decided after Interface A and B)

The PF IR and ESP32io boards as members of a group. Not the Circuit Cubes bridge: it needs Bluetooth all the time.

One sketch, and each gateway has a **function**, chosen in the app and saved:

| Function | Also possible on the same board |
|---|---|
| None (bridge) | infrared send / receive |
| Interface A | infrared send / receive |
| Interface B | infrared send / receive |
| I/O board (ESP32io) | infrared send / receive, on pins that are not used by the I/O |

- **Infrared send:** already in the Interface A sketch V6 (pin 4). There the loop waits until the message is sent: in V3 the
  ESP32 hardware (RMT) sends it in the background, so that inputs and radio go on.
- **Infrared receive:** exists in the PF IR sketches (TSOP receiver on pin 16). In V3: received by the RMT hardware, sent to
  the app as an event. Pin 16 is also the planned Interface B serial port: another pin is needed there. While the gateway
  sends, its own receiver is ignored.
- **I/O board:** the processor is not the problem: encoders are counted by hardware, the speed control runs every 5 ms.
  The steppers cost the most (20000 interrupts per second). Pins are the problem: Interface A uses 8 of the pins that
  ESP32io offers, plus pin 4. So I/O and Interface A or B are not combined on one board at first: one more ESP32 is simple
  and cheap, and a fault stays on one board.
- The closed loops (speed, position, steppers) stay in the gateway: a radio delay does not disturb them. Loss of the
  master = outputs off.
- The existing ESP32io text commands can travel in the frames of section 3, so the driver and the blocks change little.
- To measure: ESP32io with ESP-NOW running, motor control and steppers at the same time. The present separate bridges stay.

## 10. Phases

Owner's hardware: many ESP-WROOM-32, a few ESP32-S3, one real Interface A, one real Interface B, MAX3232 converters.
No C3 mentioned: C3 support waits until there is one to test. The other gateways of a test group are bare boards (a wire
from an input to GND = sensor, an LED with its resistor on an output = lamp).

0. **Measurements** (tools built): `gateway-test.html` + `gateway-test.js`, with the sketch `SketchArduino/GatewayTest/` or
   `MicroPython/GatewayTest/` (install: its README) in every board. No LEGO interface needed. Measures the round trip, lost
   pings, a stream of inputs, the longest pause of each board, and the effect of a hidden page. To try: C++ and
   MicroPython as master, by USB and by BLE, WROOM-32 and S3, 3 boards then 5 or more.
   Targets (first guess: 15 / 50 ms): 99 % of round trips under 25 ms by USB and 120 ms by BLE; at most 1 % of pings lost (the test never
   repeats a message); no silence longer than 200 ms by USB, 300 ms by BLE.
   Known before measuring: a MicroPython gateway cannot ask Windows for a shorter BLE connection interval (no such
   function), the C++ one can.
   First measurements (2026-12-30, version 1, C++, 3 WROOM-32 + 1 S3): USB alone 5 ms, never a lost ping. Radio with a
   USB master: nothing lost, median 5-8 ms at light load, but 99 % = 57-77 ms at any load: cause not known yet. BLE
   master: 34 ms median, 79 ms at 99 %, without the radio; once its ESP-NOW stopped sending until the end of the run
   (it still received).
   Version 2 of the sketch: one packet at a time (waits for the confirmation), frames for one gateway grouped in a
   packet, radio restarted after 0.3 s without confirmation, radio speed 1 / 6 / 24 Mbit/s, and unused Bluetooth off
   (to see if sharing the radio with Bluetooth causes the slow 1 %).
   Version 2, C++, same 4 boards, 100 ms ping and stream, 8 runs of 1 minute: 18400 pings, none lost, no radio restart.
   Members, median / 99 % of the round trips:
   | Master | 1 Mbit/s | 6 Mbit/s | 1 Mbit/s, Bluetooth off | 6 Mbit/s, Bluetooth off |
   |---|---|---|---|---|
   | USB | 13-15 / 43-61 ms | 9-10 / 37-72 ms | 13-14 / 48-57 ms | 9-10 / 19-23 ms |
   | BLE (interval 15 ms) | 51-56 / 81-104 ms | 55-56 / 121-149 ms | 34-39 / 94-139 ms | 32-33 / 105-115 ms |
   So the gateway sketch gets: one packet at a time, 6 Mbit/s, and Bluetooth off in every gateway that does not need it
   (a member, or a master by USB; on again when it has no master). USB is the recommended link for a group.
   First run with a MicroPython member (2026-12-30, C++ USB master, 6 Mbit/s, Bluetooth off, 0 lost): MicroPython median
   16 ms, 99 % 44 ms; the C++ members 9 ms, but 99 % 36 to 47 ms instead of 19 to 23 ms (not caused by
   the MicroPython board, see the next runs). MicroPython lost up to 10 ms at each wait (one system tick, not ended by a
   radio packet): the loop does not wait any more. Its USB port (ESP32) needs the 80 MHz clock.

   Next three runs (same evening, same settings, 0 lost), median / 99 % in ms:

   | Master by USB | C++ members | MicroPython member |
   |---|---|---|
   | C++, without MicroPython board | 8 / 40 to 51 | - |
   | C++, 1 minute later | 9 / 14 to 16 | 12 / 21 |
   | MicroPython | 27 to 35 / 53 to 63 | - |

   - MicroPython as a member: within the target. As a USB master: works, but too slow (even the median is over 25 ms).
   - So: C++ for the bridge and the normal gateways, MicroPython for the autonomous ones (decision 17).
   - The slowest 1 % of the C++ boards changes from one minute to the next (14 to 51 ms) with the same boards. Probably other
     2.4 GHz traffic (not proven; the owner's home has more than 60 Wi-Fi devices).
     Version 3 of the test has "Compare channels": 1, 6 and 11, three times each, in turn.
     The owner's router (Asus RT-AC68U) uses channel 11 at 20 MHz. All the runs above were on channel 1.
     The house also has many Zigbee devices (Zigbee channel 25) and a few BLE devices with ESPHome Bluetooth proxies.
     Zigbee channels 11-14 share the air with Wi-Fi channel 1, 15-19 with 6, 21-24 with 11; 25 and 26 are mostly free.

   Channel test (2026-12-30, C++ USB master, 6 Mbit/s, Bluetooth off, 9 runs of 1 minute in turn), 99 % in ms:

   | Wi-Fi channel | C++ members | their longest | MicroPython member |
   |---|---|---|---|
   | 1 | 43 to 93 | 73 to 151 | 49 to 66 |
   | 6 | 14 to 15 | 16 to 21 | 28 to 29 |
   | 11 (the owner's Wi-Fi) | 16 to 20 | 21 to 47 | 19 to 22 |

   - Channel 1 was bad in each of its 3 runs, 6 and 11 good in each of theirs: something in the air on channel 1 (source not
     known). The C++ boards are within the target on 6 and 11.
   - Default channel: **6**. The channel stays a setting, with a test like this one, because each house is different.
   - MicroPython was slower on channel 6 than on 11, unlike the C++ boards: cause not known.
   - Known problem, for the autonomous phase: the MicroPython board restarted once by itself at the start of the first run,
     probably while it switched Bluetooth off. The 6 lost pings of the whole test come from that.
   - MicroPython as BLE master (Windows, 4 boards, 0 lost): median 102 to 105 ms, 99 % 183 to 243 ms: over the target of 120.
     Windows chose a connection interval of 60 ms; the C++ version asks for a shorter one and got 15 ms (median 32 to 33,
     99 % 105 to 115). MicroPython 1.29 has no function to ask for it, on any board.
   - Not measured: MicroPython on the S3, Android.
1. **One Interface A gateway by USB:** protocol, drivers, existing A blocks, STOP, loss, reconnect.
2. **ESP-NOW:** several gateways, Add / Release / Rename / Identify, group rows.
3. **BLE link.**
4. **Interface B:** handshake, inputs, outputs, on for, VLL; mixed A + B group.
5. **Finish:** two groups side by side, channel setting, README, firmware instructions.
6. **Installation page** (section 9).
7. **Autonomous gateway** (section 9): Python generators, download, start / stop, messages between gateways.
8. **Universal gateway** (section 9a), to be decided after Interface A and B: the infrared functions, then the I/O board functions.

If phase 0 shows a BLE master is not good enough: USB master only, and BLE for a gateway used alone.

## 11. Still open

- Pins for the S3 and the C3.
- USB speed: 460800 baud proposed; to be tried with the USB chips of the owner's boards.
- Identify LED: the pin differs per board, some boards have none.
