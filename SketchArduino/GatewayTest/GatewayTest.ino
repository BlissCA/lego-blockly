/*
  GatewayTest - phase 0 of the Interface A/B gateways (GATEWAY_PLAN.md): measures the delay and the losses of
  PC <-> USB or BLE <-> master <-> ESP-NOW <-> members. No LEGO interface needed.

  The same sketch goes in every board; the one that gateway-test.html connects to becomes the master.
  It works together with the MicroPython version (MicroPython/GatewayTest).

  Boards:    ESP32 Dev Module (ESP-WROOM-32), ESP32S3 Dev Module (use the USB connector marked UART / COM)
  Library:   NimBLE-Arduino 2.x (h2zero)
  Version 2: one radio packet at a time, frames grouped, radio restarted when it is stuck, radio speed and Bluetooth off
  Version 3: the Wi-Fi channel is chosen in the page (compare 1, 6 and 11)
  Partition: the default one is large enough (the sketch takes about 1.14 MB of its 1.25 MB)
*/
#include <Arduino.h>
#include <NimBLEDevice.h>
#include <WiFi.h>
#include <esp_wifi.h>
#include <esp_now.h>
#include <esp_mac.h>
#include <esp_bt.h>
#include "GatewayTest_types.h"

const uint32_t USB_BAUD   = 460800;
const char*    BLE_SERVICE = "7a0f0001-4c42-4777-8a01-476174657761";
const char*    BLE_RX      = "7a0f0002-4c42-4777-8a01-476174657761";   // app -> gateway
const char*    BLE_TX      = "7a0f0003-4c42-4777-8a01-476174657761";   // gateway -> app

GatewayCore core;
UsbReader   usb;
QueueHandle_t radioQueue, bleQueue;
volatile uint16_t radioFailCount = 0;
volatile bool     radioWaiting = false;   // a packet is not confirmed yet
volatile uint32_t radioDoneAt = 0;
uint16_t radioError = 0;
uint8_t  radioRate = 1, wantedRate = 1;   // Mbit/s
uint8_t  radioChannel = HOME_CHANNEL;
bool     bluetoothOn = false, wantBluetoothOff = false;

NimBLECharacteristic* bleTx = nullptr;
volatile bool     bleOpen = false, bleClosed = false;
volatile uint16_t bleHandle = 0;
uint8_t  bleOut[1024];   // frames waiting for the next notification
size_t   bleOutLen = 0;
bool     advertising = false;

// ---------------- Radio ----------------
void onRadio(const esp_now_recv_info_t* info, const uint8_t* data, int len) {
  RadioPacket p;
  if (len < 1 || len > (int)sizeof(p.data)) return;
  p.us = micros();
  memcpy(p.mac, info->src_addr, 6);
  p.rssi = info->rx_ctrl->rssi;
  p.len = len;
  memcpy(p.data, data, len);
  xQueueSend(radioQueue, &p, 0);
}

void onRadioSent(const esp_now_send_info_t*, esp_now_send_status_t status) {
  if (status != ESP_NOW_SEND_SUCCESS) radioFailCount = radioFailCount + 1;
  radioDoneAt = micros();
  radioWaiting = false;
  RadioPacket p;
  p.len = 0;   // only wakes loop(): the next packet can leave
  xQueueSend(radioQueue, &p, 0);
}

void setPeerRate(const uint8_t* mac) {
  esp_now_rate_config_t c = {};
  c.phymode = radioRate == 1 ? WIFI_PHY_MODE_11B : WIFI_PHY_MODE_11G;
  c.rate = radioRate == 24 ? WIFI_PHY_RATE_24M : radioRate == 6 ? WIFI_PHY_RATE_6M : WIFI_PHY_RATE_1M_L;
  esp_err_t e = esp_now_set_peer_rate_config(mac, &c);
  if (e != ESP_OK) radioError = e;
}

bool toRadio(const uint8_t* mac, const uint8_t* packet, size_t n) {
  if (!esp_now_is_peer_exist(mac)) {
    esp_now_peer_info_t peer = {};
    memcpy(peer.peer_addr, mac, 6);
    peer.channel = 0;   // the current one
    peer.ifidx = WIFI_IF_STA;
    esp_err_t e = esp_now_add_peer(&peer);
    if (e != ESP_OK) { radioError = e; return false; }
    if (!(mac[0] & 1)) setPeerRate(mac);   // packets to everybody stay at 1 Mbit/s
  }
  radioWaiting = true;
  esp_err_t e = esp_now_send(mac, packet, n);
  if (e == ESP_OK) return true;
  radioWaiting = false;
  radioError = e;
  return false;
}

bool     radioBusy()   { return radioWaiting; }
uint32_t radioDoneUs() { return radioDoneAt; }

bool startEspNow() {
  esp_wifi_set_channel(radioChannel, WIFI_SECOND_CHAN_NONE);
  bool ok = esp_now_init() == ESP_OK;
  esp_now_register_recv_cb(onRadio);
  esp_now_register_send_cb(onRadioSent);
  return ok;
}

// The radio does not confirm or accept packets any more. Stopping Wi-Fi also frees its send buffers.
void radioReset() {
  esp_now_deinit();
  esp_wifi_stop();
  esp_wifi_start();
  radioWaiting = false;
  startEspNow();
}

void setChannel(uint8_t channel) {
  radioChannel = channel;
  esp_err_t e = esp_wifi_set_channel(channel, WIFI_SECOND_CHAN_NONE);
  if (e != ESP_OK) radioError = e;
}

// ---------------- Options of a run ----------------
void setOptions(uint8_t rate, bool bluetoothOff) {
  wantedRate = (rate == 6 || rate == 24) ? rate : 1;
  wantBluetoothOff = bluetoothOff;
}

void applyOptions() {
  if (wantedRate != radioRate) {
    radioRate = wantedRate;
    esp_now_peer_info_t peer;
    for (bool first = true; esp_now_fetch_peer(first, &peer) == ESP_OK; first = false) {
      if (!(peer.peer_addr[0] & 1)) setPeerRate(peer.peer_addr);
    }
  }
  if (wantBluetoothOff && bluetoothOn && !bleOpen) {
    bluetoothOn = false;
    advertising = false;
    NimBLEDevice::deinit(true);
    bleTx = nullptr;
    // Without power saving the receiver is always on. Refused (by a crash) while Bluetooth is on.
    if (esp_bt_controller_get_status() == ESP_BT_CONTROLLER_STATUS_IDLE) esp_wifi_set_ps(WIFI_PS_NONE);
    core.skipLoopTime();
  }
  // Nobody uses this gateway any more: restart, to be found again by Bluetooth
  if (!bluetoothOn && !core.master && !core.hasMaster(millis())) ESP.restart();
}

void moreStats(uint8_t* d) {
  put16(d, radioError);
  put16(d + 2, bluetoothOn && bleOpen ? NimBLEDevice::getServer()->getPeerInfoByHandle(bleHandle).getConnInterval() : 0);
  d[4] = bluetoothOn ? 1 : 2;
  d[5] = radioRate;
  uint8_t channel = 0;
  wifi_second_chan_t second;
  esp_wifi_get_channel(&channel, &second);
  d[6] = channel;   // the real one
}

// ---------------- App link ----------------
bool toApp(uint8_t* frame, size_t n) {
  if (core.link == 1) {
    uint8_t out[RADIO_MAX + 8];
    size_t len = usbEncode(frame, n, out);
    if (Serial.availableForWrite() < (int)len) return false;
    Serial.write(out, len);
    return true;
  }
  if (!bleOpen || bleOutLen + n > sizeof(bleOut)) return false;
  memcpy(bleOut + bleOutLen, frame, n);
  bleOutLen += n;
  return true;
}

// Send the waiting frames: as many whole frames per notification as fit
void flushBle() {
  while (bleOutLen && bleOpen) {
    size_t room = NimBLEDevice::getServer()->getPeerMTU(bleHandle);
    room = room > 23 ? room - 3 : 20;
    size_t n = 0;
    while (n < bleOutLen) {
      size_t len = HEADER_LEN + bleOut[n + 4];
      if (n + len > room) break;
      n += len;
    }
    if (n == 0) { bleOutLen = 0; return; }        // a frame longer than the link allows: cannot be sent
    if (!bleTx->notify(bleOut, n)) return;        // no free buffer: next loop
    bleOutLen -= n;
    memmove(bleOut, bleOut + n, bleOutLen);
  }
}

class ServerEvents : public NimBLEServerCallbacks {
  void onConnect(NimBLEServer* s, NimBLEConnInfo& info) override {
    bleHandle = info.getConnHandle();
    s->updateConnParams(bleHandle, 6, 12, 0, 200);   // 7.5 - 15 ms, 2 s timeout
    bleOpen = true;
  }
  void onDisconnect(NimBLEServer*, NimBLEConnInfo&, int) override { bleOpen = false; bleClosed = true; }
};

class RxEvents : public NimBLECharacteristicCallbacks {
  void onWrite(NimBLECharacteristic* c, NimBLEConnInfo&) override {
    const NimBLEAttValue& v = c->getValue();
    BleWrite w;
    if (v.size() < 1 || v.size() > sizeof(w.data)) return;
    w.len = v.size();
    memcpy(w.data, v.data(), w.len);
    xQueueSend(bleQueue, &w, 0);
  }
};

uint32_t microsNow()  { return micros(); }
uint32_t freeMemory() { return ESP.getFreeHeap(); }
uint16_t radioFails() { return radioFailCount; }

void setup() {
  Serial.setRxBufferSize(1024);
  Serial.setTxBufferSize(2048);
  Serial.begin(USB_BAUD);

  uint8_t mac[6] = {0};
  esp_read_mac(mac, ESP_MAC_BT);
  memcpy(core.id, mac + 3, 3);
#if CONFIG_IDF_TARGET_ESP32
  core.board = 1;
#elif CONFIG_IDF_TARGET_ESP32S3
  core.board = 2;
#elif CONFIG_IDF_TARGET_ESP32C3
  core.board = 3;
#endif
  core.startNumber = esp_random();
  core.hw = {toApp, toRadio, radioBusy, radioDoneUs, radioReset, setOptions, moreStats, radioFails, freeMemory, setChannel};
  core.microsNow = microsNow;

  radioQueue = xQueueCreate(24, sizeof(RadioPacket));
  bleQueue   = xQueueCreate(8, sizeof(BleWrite));

  char name[20];
  snprintf(name, sizeof(name), "GwTest_%02X%02X%02X", mac[3], mac[4], mac[5]);
  NimBLEDevice::init(name);
  NimBLEDevice::setMTU(247);
  NimBLEServer* server = NimBLEDevice::createServer();
  server->setCallbacks(new ServerEvents());
  server->advertiseOnDisconnect(false);
  NimBLEService* service = server->createService(BLE_SERVICE);
  bleTx = service->createCharacteristic(BLE_TX, NIMBLE_PROPERTY::NOTIFY);
  service->createCharacteristic(BLE_RX, NIMBLE_PROPERTY::WRITE | NIMBLE_PROPERTY::WRITE_NR)->setCallbacks(new RxEvents());
  server->start();
  NimBLEAdvertising* adv = NimBLEDevice::getAdvertising();
  NimBLEAdvertisementData advData, scanData;
  advData.setFlags(BLE_HS_ADV_F_DISC_GEN | BLE_HS_ADV_F_BREDR_UNSUP);
  advData.setCompleteServices(NimBLEUUID(BLE_SERVICE));
  scanData.setName(name);
  adv->setAdvertisementData(advData);
  adv->setScanResponseData(scanData);
  adv->enableScanResponse(true);
  bluetoothOn = true;

  // Wi-Fi power saving stays at the default (minimum modem sleep): the ESP32 refuses "none" with Bluetooth on
  WiFi.mode(WIFI_STA);
  bool ok = startEspNow();

  Serial.printf("\r\nGatewayTest C++ v%u  %s  ESP-NOW %s\r\n", FW_VERSION, name, ok ? "ready" : "FAILED");
  Serial.write((uint8_t)0);   // ends the text for the frame reader of the app
}

void loop() {
  RadioPacket p;
  // Wait up to 1 ms for a radio packet, then take everything that is waiting
  if (xQueueReceive(radioQueue, &p, 1) == pdTRUE) {
    do if (p.len) core.radioPacket(p.mac, p.data, p.len, p.rssi, p.us, millis());
    while (xQueueReceive(radioQueue, &p, 0) == pdTRUE);
  }

  for (int n = Serial.available(); n > 0; n--) {
    size_t len = usb.push(Serial.read());
    if (len) core.appFrame(usb.buf, len, 1, millis(), micros());
  }

  BleWrite w;
  while (xQueueReceive(bleQueue, &w, 0) == pdTRUE) {
    for (size_t i = 0; i + HEADER_LEN <= w.len;) {
      size_t len = HEADER_LEN + w.data[i + 4];
      if (i + len > w.len) break;
      core.appFrame(w.data + i, len, 2, millis(), micros());
      i += len;
    }
  }
  if (bleClosed) {
    bleClosed = false;
    bleOutLen = 0;
    if (core.link == 2) core.appGone();
  }

  core.tick(millis(), micros());
  applyOptions();
  flushBle();

  // Advertise only while nobody uses this gateway: the radio is shared with ESP-NOW
  bool want = bluetoothOn && !bleOpen && !core.master && !core.hasMaster(millis());
  if (want != advertising) {
    if (want) NimBLEDevice::startAdvertising(); else NimBLEDevice::stopAdvertising();
    advertising = want;
  }
}
