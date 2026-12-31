// Types used by GatewayTest.ino (in a header: the Arduino IDE writes the function prototypes above types of the .ino)
#pragma once
#include "GatewayTest_core.h"

struct RadioPacket {
  uint8_t  mac[6];
  int8_t   rssi;
  uint8_t  len;
  uint32_t us;
  uint8_t  data[RADIO_MAX];
};

struct BleWrite {
  uint8_t len;
  uint8_t data[244];
};
