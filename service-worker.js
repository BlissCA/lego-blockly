// ------------------------------
// FINAL AUTO-UPDATE SERVICE WORKER
// ------------------------------
importScripts("./version.js");

const CACHE_NAME = "lego-blockly-cache-" + LEGO_BLOCKLY_VERSION;

const ASSETS = [
  "./",
  "./index.html",
  "./main.js",
  "./topicBus.js",
  "./mqttClient.js",
  "./hmiTags.js",
  "./hmiHost.js",
  "./hmi/hmi.html",
  "./hmi/hmi.css",
  "./hmi/hmi.js",
  "./hmi/hmiRuntime.js",
  "./hmi/hmiDesigner.js",
  "./hmi/colorPicker.js",
  "./hmi/widgets/registry.js",
  "./hmi/widgets/inputs.js",
  "./hmi/widgets/outputs.js",
  "./hmi/widgets/shapes.js",
  "./styles.css",
  "./manifest.json",

  // Blocks
  "./blocks/lego_blocks.js",
  "./blocks/hmi_blocks.js",
  "./blocks/keyboard_blocks.js",
  "./blocks/gamepad_blocks.js",

  // Generators
  "./generators/lego_generators.js",
  "./generators/hmi_generators.js",
  "./generators/gamepad_generators.js",

  // Toolbox
  "./toolbox/toolbox.js",

  // Devices
  "./device/deviceManager.js",
  "./device/DeviceLegoA.js",
  "./device/DeviceLegoA_v2.js",
  "./device/DeviceLegoA_ws.js",
  "./device/DeviceLegoB.js",
  "./device/DeviceLegoRcx.js",
  "./device/DeviceLegoWeDo1.js",
  "./device/DeviceLegoVLL.js",
  "./device/DeviceLegoLPF2.js",
  "./device/DeviceLegoSpike3.js",
  "./device/SpikeMotorHelper.js",
  "./device/DeviceLegoToyPad.js",
  "./device/DeviceSBrick.js",
  "./device/DeviceLegoPFIR.js",
  "./device/DeviceLegoPFIRrcx.js",
  "./device/DeviceCCubesESP32BLE.js",
  "./device/DeviceESP32io.js",
  "./device/gamepadCommon.js",
  "./device/gamepadMotion.js",
  "./device/DeviceGamepad.js",
  "./device/DeviceDualSense.js",
  "./device/dualSenseProtocol.js",

  // Icons
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

// Install: cache all assets and activate immediately
self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS))
  );

  self.skipWaiting();
});

// Activate: remove old caches and take control immediately
self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== CACHE_NAME)
          .map(key => caches.delete(key))
      )
    )
  );

  self.clients.claim();
});

// Fetch: network-only for version.js, network-first for everything else
self.addEventListener("fetch", event => {
  const url = event.request.url;

  // Do NOT intercept local bridge traffic
  if (url.startsWith("https://127.0.0.1:7890")) {
    return; // Let the browser handle it normally
  }

  // Always fetch version.js fresh
  if (url.endsWith("version.js")) {
    return event.respondWith(
      fetch(event.request, { cache: "no-store" })
    );
  }

  // Normal network-first strategy. The app's own files are revalidated with the server ("no-cache": a 304 when
  // unchanged): a plain fetch could take main.js from the browser's HTTP cache (GitHub Pages keeps files 10 min)
  // and run an old main.js with a new index.html ("Unknown device type: NXTUSB").
  const sameOrigin = new URL(url).origin === self.location.origin;
  event.respondWith(
    fetch(event.request, sameOrigin && event.request.method === "GET" ? { cache: "no-cache" } : undefined)
      .catch(() => caches.match(event.request))
  );
});


self.addEventListener("message", event => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});
