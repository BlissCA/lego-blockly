# Gateway test, MicroPython version

Phase 0 of `GATEWAY_PLAN.md`. Same test as `SketchArduino/GatewayTest`; both kinds of board work together.
In the commands, replace `COM5` with the board's port. Run them in this folder.

## Install

1. Once on the PC:

   ```
   py -m pip install esptool mpremote
   ```

2. Download MicroPython 1.29.0 into this folder:
   - ESP-WROOM-32: <https://micropython.org/resources/firmware/ESP32_GENERIC-20260824-v1.29.0.bin>
   - ESP32-S3: <https://micropython.org/resources/firmware/ESP32_GENERIC_S3-20260824-v1.29.0.bin>

3. Erase the board (this deletes everything on it), then install MicroPython. The address is not the same for both boards:

   ```
   py -m esptool --port COM5 erase-flash
   ```

   ESP-WROOM-32:

   ```
   py -m esptool --port COM5 --baud 460800 write-flash 0x1000 ESP32_GENERIC-20260824-v1.29.0.bin
   ```

   ESP32-S3:

   ```
   py -m esptool --port COM5 --baud 460800 write-flash 0 ESP32_GENERIC_S3-20260824-v1.29.0.bin
   ```

   If it cannot connect, hold BOOT while the command starts.

4. Copy the test and restart the board:

   ```
   py -m mpremote connect COM5 cp main.py gwcore.py : + reset
   ```

The test starts 2 seconds after each power-up. Then open `gateway-test.html`.

## Change the files later

The running test uses the USB port, so `mpremote` cannot connect. First give the port back to the console:
click **MicroPython: back to the console** in the test page, or press RESET and then hold BOOT within 2 seconds.
Then repeat step 4.

## The page cannot find the board

First get the console: press RESET, then hold BOOT for 3 seconds. Close the test page's connection, because only one
program at a time can use the port.

1. Are both files on the board? The list must show `main.py` and `gwcore.py`:

   ```
   py -m mpremote connect COM5 ls
   ```

2. Did the test stop with an error? This shows it ("No such file" = no error so far):

   ```
   py -m mpremote connect COM5 cat :error.txt
   ```

   The file stays after the problem is solved. To delete it: `py -m mpremote connect COM5 rm :error.txt`

Then press RESET to start the test again.
