// Types used in function signatures of CCubesESP32BLEBridge_V3.ino
#pragma once
#include <Arduino.h>
#include <NimBLEDevice.h>

enum AssignState { AS_IDLE, AS_SEARCHING, AS_CONNECTING };

struct CubeSlot {
  int id;
  String macAddress;
  NimBLEClient* pClient;
  NimBLERemoteCharacteristic* pRxChar;
  bool isConnected;
  int portPower[3];

  // background ASSIGN
  AssignState assign;
  uint32_t deadline;
  int attempt;
  NimBLEAddress foundAddr;        // written by the scan callback before foundFlag is set
  volatile bool foundFlag;
  volatile bool connectOkFlag;    // set by the client callbacks
  volatile bool connectFailFlag;
};

