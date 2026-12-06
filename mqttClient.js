// MQTT client for the Messaging -> MQTT blocks (mqtt.js, loaded as the global `mqtt` by index.html).
//
// - One server at a time, over WebSocket (wss://; ws:// only works when the app itself is not on https).
// - Topics are exact (case-sensitive, nothing trimmed). Subscribe accepts the wildcards + and #; every message is
//   stored under its real topic: latest value + "new" flag (TopicStore, shared with the messages between apps).
// - The connection stays open after the program ends / STOP. Each Run starts with no subscriptions and no values;
//   STOP and the end of the program (and its tasks) unsubscribe everything.
// - Connect waits for the server's answer (10 s at most); already connected to the same server and user = instant.
//   A failure stops the program, unless the connect block is "optional" (reported once, the program goes on).
// - A connection lost during a run stops the program, unless optional: then the client reconnects in the
//   background (every 3 s) and subscribes again; publish does nothing while disconnected (no offline queue).
// - The password is asked in a dialog (hidden characters) and kept for this session; "Remember on this PC"
//   saves it in the browser's local storage for that server and user. A refused login forgets it.

import { TopicStore, programActive } from "./topicBus.js";

const CONNECT_TIMEOUT_MS = 10000;
const KEEPALIVE_S = 10;
const RECONNECT_MS = 3000;
const SUBACK_TIMEOUT_MS = 5000;
const RETAINED_SETTLE_MS = 100;   // after a subscribe: the server sends the retained values right after its answer
const PW_KEY = "legoBlockly.mqttPasswords";

function mqttLib() {
  const m = globalThis.mqtt;
  if (!m?.connect) throw new Error("MQTT library not loaded (was the Internet reachable when the app opened?)");
  return m;
}

function normUrl(address) {
  let a = String(address ?? "").trim();
  if (!a) throw new Error("MQTT: the server address is empty");
  if (!/^wss?:\/\//i.test(a)) {
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(a)) throw new Error(`MQTT: use a wss:// address (WebSocket), not ${a}`);
    a = "wss://" + a;
  }
  if (/^ws:\/\//i.test(a) && globalThis.location?.protocol === "https:") {
    throw new Error("MQTT: ws:// is blocked on an https page (this app): use wss://");
  }
  return a;
}

function topicText(topic) {
  const t = typeof topic === "number" ? String(topic) : String(topic ?? "");
  if (!t) throw new Error("MQTT: the topic is empty");
  if (t.includes("\u0000")) throw new Error("MQTT: the topic contains a null character");
  return t;
}

// A real topic (publish, read...): no wildcards
function exactTopic(topic) {
  const t = topicText(topic);
  if (/[+#]/.test(t)) throw new Error(`MQTT: use the real topic here, not a filter with + or # ("${t}")`);
  return t;
}

// A subscription filter: + = one whole level, # = the last level only
function filterTopic(topic) {
  const t = topicText(topic);
  const levels = t.split("/");
  levels.forEach((l, i) => {
    if (l.includes("#") && (l !== "#" || i !== levels.length - 1)) {
      throw new Error(`MQTT: # must be the whole last level of the topic ("${t}")`);
    }
    if (l.includes("+") && l !== "+") throw new Error(`MQTT: + must be a whole level of the topic ("${t}")`);
  });
  return t;
}

// Does a topic match a subscription filter (+ = one level, # = this level and every level below)?
function topicMatches(filter, topic) {
  if (filter === topic) return true;
  const f = filter.split("/");
  const t = topic.split("/");
  if (t[0].startsWith("$") && (f[0] === "+" || f[0] === "#")) return false;   // $SYS... only when named
  for (let i = 0; i < f.length; i++) {
    if (f[i] === "#") return true;
    if (i >= t.length) return false;
    if (f[i] !== "+" && f[i] !== t[i]) return false;
  }
  return f.length === t.length;
}

// Payload received: text, or a number when the text is exactly a number ("21.5" -> 21.5; "007", "21.50" stay text)
function fromPayload(payload) {
  const s = typeof payload === "string" ? payload : new TextDecoder().decode(payload);
  if (/^-?(0|[1-9]\d*)(\.\d+)?$/.test(s) && String(Number(s)) === s) return Number(s);
  return s;
}

// Payload sent: text as is, numbers / true / false as text, lists as JSON
function toText(v) {
  if (v === null || v === undefined) return "";
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  try { return JSON.stringify(v) ?? ""; } catch { return String(v); }
}

// ---------------- passwords: this session, and optionally the browser's local storage ----------------
const pwKey = (url, user) => `${user}@${url}`;
const sessionPasswords = new Map();
const savedPasswords = {
  _all() {
    try { return JSON.parse(localStorage.getItem(PW_KEY) || "{}") || {}; } catch { return {}; }
  },
  _write(all) {
    try { localStorage.setItem(PW_KEY, JSON.stringify(all)); } catch {}
  },
  get(key) {
    const v = this._all()[key];
    return typeof v === "string" ? v : undefined;
  },
  save(key, pw) { const a = this._all(); a[key] = pw; this._write(a); },
  forget(key) { const a = this._all(); delete a[key]; this._write(a); },
  forgetAll() {
    const n = Object.keys(this._all()).length;
    try { localStorage.removeItem(PW_KEY); } catch {}
    return n;
  }
};

// Password dialog: { password, remember } or null (Cancel, or STOP while it is open)
function askPasswordDialog(url, user) {
  return new Promise(resolve => {
    let dlg = document.getElementById("mqttPasswordDialog");
    if (!dlg) {
      dlg = document.createElement("dialog");
      dlg.id = "mqttPasswordDialog";
      dlg.innerHTML = `
        <form method="dialog" class="dialog-content">
          <p>MQTT server <b class="mqtt-url"></b><br>user <b class="mqtt-user"></b></p>
          <label for="mqttPasswordInput">Password:</label>
          <input id="mqttPasswordInput" type="password" autocomplete="off">
          <p><label><input id="mqttRememberInput" type="checkbox" checked> Remember on this PC</label></p>
          <div class="dialog-buttons">
            <button value="cancel">Cancel</button>
            <button value="ok" class="primary">OK</button>
          </div>
        </form>`;
      document.body.appendChild(dlg);
      // Enter = OK (the form's first button is Cancel)
      dlg.querySelector("#mqttPasswordInput").addEventListener("keydown", e => {
        if (e.key === "Enter") { e.preventDefault(); dlg.close("ok"); }
      });
    }
    const input = dlg.querySelector("#mqttPasswordInput");
    const remember = dlg.querySelector("#mqttRememberInput");
    dlg.querySelector(".mqtt-url").textContent = url;
    dlg.querySelector(".mqtt-user").textContent = user;
    input.value = "";
    dlg.returnValue = "";
    const poll = setInterval(() => { if (window.stopRequested) dlg.close("cancel"); }, 200);
    dlg.addEventListener("close", () => {
      clearInterval(poll);
      resolve(dlg.returnValue === "ok" ? { password: input.value, remember: remember.checked } : null);
    }, { once: true });
    dlg.showModal();
    input.focus();
  });
}

class MqttClient {
  constructor() {
    this.store = new TopicStore();
    this.client = null;          // mqtt.js client once connected
    this.url = "";
    this.user = "";
    this.optional = false;       // set by the connect block of this run
    this._subs = new Set();      // the program's subscriptions (filters)
    this._collecting = false;
    this._down = false;          // connection lost, reconnecting
    this._pending = null;        // { key, promise } of a connect in progress
    this._optFailLogged = false;
    this._lostLogged = false;
    this._reconnLogged = false;
    this._cancelled = new Set(); // password dialogs cancelled during this run (no new dialog at every retry)
    this.askPassword = askPasswordDialog;   // replaceable (tests)
  }

  isConnected() {
    return !!this.client?.connected;
  }

  // ---------------- program life ----------------
  start() {   // Run
    this._unsubscribeAll();
    this.store.clearAll();
    this._collecting = true;
    this.optional = false;
    this._optFailLogged = false;
    this._lostLogged = false;
    this._reconnLogged = false;
    this._cancelled.clear();
  }

  stop() {    // STOP: the connection stays open
    this._collecting = false;
    this._unsubscribeAll();
    this.store.clearAll();
    this.store.wakeAll();
  }

  programEnded() {   // end of the main flow: tasks may still run
    if (!programActive()) this.stop();
  }

  // ---------------- connection ----------------
  async connect(address, user, optional = false) {
    this.optional = !!optional;
    try {
      const url = normUrl(address);
      const u = String(user ?? "").trim();
      const key = pwKey(url, u);
      if (this.client && this.url === url && this.user === u && this.client.connected) return true;
      if (this._pending?.key === key) {
        await this._pending.promise;   // another task is connecting to the same server
      } else {
        const promise = this._open(url, u, key);
        this._pending = { key, promise };
        try { await promise; } finally { if (this._pending?.promise === promise) this._pending = null; }
      }
      this._optFailLogged = false;
      return true;
    } catch (err) {
      if (window.stopRequested || !this.optional) throw err;
      if (!this._optFailLogged) {
        this._optFailLogged = true;
        window.logStatus?.(`${err.message}: the program goes on (optional MQTT connection; further attempts are not reported).`);
      }
      console.warn("[MQTT]", err.message);
      return false;
    }
  }

  async _open(url, user, key) {
    this._close();
    let pw;
    let remember = false;
    if (user) {
      pw = sessionPasswords.get(key) ?? savedPasswords.get(key);
      if (pw === undefined) {
        if (this._cancelled.has(key)) throw new Error("MQTT: no password given");
        const answer = await this.askPassword(url, user);
        window.shouldStop?.();
        if (!answer) {
          this._cancelled.add(key);
          throw new Error("MQTT: no password given");
        }
        pw = answer.password;
        remember = answer.remember;
      }
    }
    try {
      await this._tryConnect(url, user, pw);
    } catch (err) {
      if (err.badLogin) {
        sessionPasswords.delete(key);
        savedPasswords.forget(key);
      }
      throw err;
    }
    if (user) {
      sessionPasswords.set(key, pw);
      if (remember) savedPasswords.save(key, pw);
    }
  }

  _tryConnect(url, user, pw) {
    return new Promise((resolve, reject) => {
      const client = mqttLib().connect(url, {
        username: user || undefined,
        password: user ? pw : undefined,
        clientId: "lego-blockly-" + Math.random().toString(16).slice(2, 10),
        keepalive: KEEPALIVE_S,
        connectTimeout: CONNECT_TIMEOUT_MS,
        reconnectPeriod: 0,      // no retry while connecting; set after the first success
        queueQoSZero: false,     // publish while disconnected = dropped, never sent later
        resubscribe: false,      // the program's subscriptions are restored here (_onUp)
        clean: true,
        protocolVersion: 4
      });
      let settled = false;
      const done = err => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        clearInterval(stopPoll);
        if (err) {
          try { client.end(true); } catch {}
          reject(err);
        } else {
          resolve();
        }
      };
      const timer = setTimeout(() => done(new Error(`MQTT: cannot reach ${url} (no answer in 10 s)`)), CONNECT_TIMEOUT_MS);
      const stopPoll = setInterval(() => { if (window.stopRequested) done(new Error("Program stopped")); }, 100);
      client.on("connect", () => {
        if (settled) return;
        this._attach(client, url, user);
        done();
      });
      client.on("error", err => done(describeError(err, url)));
      client.on("close", () => done(new Error(`MQTT: cannot reach ${url} (wrong address, server off, or certificate not accepted)`)));
    });
  }

  _attach(client, url, user) {
    this.client = client;
    this.url = url;
    this.user = user;
    this._down = false;
    client.options.reconnectPeriod = RECONNECT_MS;   // automatic reconnection from now on
    client.on("message", (topic, payload) => this._onMessage(topic, payload));
    client.on("close", () => this._onDown(client));
    client.on("connect", () => this._onUp(client));
    client.on("error", err => console.warn("[MQTT]", err?.message || err));
    window.logStatus?.(`MQTT connected to ${url}${user ? " as " + user : ""}`);
    if (this._subs.size) client.subscribe([...this._subs], { qos: 0 });   // subscribed before the connection
  }

  _onDown(client) {
    if (client !== this.client || this._down) return;
    this._down = true;
    console.warn("[MQTT] connection lost, reconnecting");
    if (!programActive()) {
      window.logStatus?.("MQTT connection lost (reconnecting in the background)");
      return;
    }
    if (this.optional) {
      if (!this._lostLogged) {
        this._lostLogged = true;
        window.logStatus?.("MQTT connection lost: the program goes on (optional), reconnecting...");
      }
    } else {
      window.logStatus?.("MQTT connection lost");
      window.stopRequested = true;
      window.logStatus?.("Program stopped due to MQTT connection loss.");
    }
  }

  _onUp(client) {
    if (client !== this.client || !this._down) return;
    this._down = false;
    console.log("[MQTT] reconnected");
    if (this._subs.size) client.subscribe([...this._subs], { qos: 0 });
    if (!programActive() || !this._reconnLogged) {
      if (programActive()) this._reconnLogged = true;
      window.logStatus?.("MQTT reconnected");
    }
  }

  disconnect() {
    if (this.client) window.logStatus?.("MQTT disconnected");
    this._close(false);
  }

  _close(force = true) {
    const c = this.client;
    this.client = null;
    this._down = false;
    if (c) { try { c.end(force); } catch {} }
  }

  // ---------------- subscriptions ----------------
  async subscribe(topic) {
    const f = filterTopic(topic);
    this._subs.add(f);
    if (!this.isConnected()) {
      if (this.optional) return;   // subscribed as soon as the connection is (back) up
      throw new Error("MQTT is not connected (use 'MQTT connect' first)");
    }
    const client = this.client;
    try {
      await new Promise((resolve, reject) => {
        const timer = setTimeout(resolve, SUBACK_TIMEOUT_MS);
        client.subscribe(f, { qos: 0 }, (err, granted) => {
          clearTimeout(timer);
          if (err && /^Subscribe error/i.test(err.message || "")) reject(new Error(`MQTT: the server refused the subscription to "${f}" (not allowed for this user?)`));
          else if (err) reject(new Error(`MQTT: subscribe to "${f}" failed (${err.message})`));
          else if (granted?.[0]?.qos === 128) reject(new Error(`MQTT: the server refused the subscription to "${f}" (not allowed for this user?)`));
          else resolve();
        });
      });
    } catch (err) {
      if (this.optional && !this.isConnected()) return;
      this._subs.delete(f);
      throw err;
    }
    await new Promise(r => setTimeout(r, RETAINED_SETTLE_MS));
  }

  unsubscribe(topic) {
    const f = filterTopic(topic);
    this._subs.delete(f);
    if (this.isConnected()) this.client.unsubscribe(f);
  }

  _unsubscribeAll() {
    if (this._subs.size && this.isConnected()) this.client.unsubscribe([...this._subs]);
    this._subs.clear();
  }

  _onMessage(topic, payload) {
    if (!this._collecting || !programActive()) return;
    // only the program's current subscriptions (a message may still arrive just after an unsubscribe / a new Run)
    if (![...this._subs].some(f => topicMatches(f, topic))) return;
    this.store.put(topic, fromPayload(payload));
  }

  // ---------------- publish ----------------
  publish(topic, payload, retain = false) {
    const t = exactTopic(topic);
    const text = toText(payload);
    if (!this.isConnected()) {
      if (this.optional) return;   // dropped: never sent later
      throw new Error("MQTT is not connected (use 'MQTT connect' first)");
    }
    this.client.publish(t, text, { qos: 0, retain: !!retain });
  }

  // ---------------- received values ----------------
  hasNew(topic) { return this.store.hasNew(exactTopic(topic)); }
  read(topic) { return this.store.read(exactTopic(topic)); }
  waitFor(topic, timeoutMs = 0) { return this.store.waitFor(exactTopic(topic), timeoutMs, () => !this._collecting); }
  clear(topic) { this.store.clear(exactTopic(topic)); }
  clearAll() { this.store.clearAll(); }
  lastTopic() { return this.store.lastTopic; }

  // A field of a JSON text: "temperature", "color.x", "list.0"; "" when missing or not JSON.
  // Objects come back as JSON text, lists as lists.
  jsonField(json, field) {
    let v = json;
    if (typeof v === "string") {
      try { v = JSON.parse(v); } catch { return ""; }
    }
    const path = String(field ?? "").trim();
    if (path) {
      for (const k of path.split(".")) {
        if (v === null || typeof v !== "object" || !Object.prototype.hasOwnProperty.call(v, k)) return "";
        v = v[k];
      }
    }
    return jsonOut(v);
  }

  forgetPasswords() {
    sessionPasswords.clear();
    return savedPasswords.forgetAll();
  }
}

function jsonOut(v, depth = 0) {
  if (v === null || v === undefined) return "";
  if (Array.isArray(v)) return depth > 16 ? "" : v.map(x => (x !== null && typeof x === "object" && !Array.isArray(x)) ? JSON.stringify(x) : jsonOut(x, depth + 1));
  if (typeof v === "object") return JSON.stringify(v);
  return v;
}

function describeError(err, url) {
  const code = err?.code;
  if (code === 4 || code === 5 || code === 134 || code === 135) {
    const e = new Error("MQTT: wrong user or password (refused by the server)");
    e.badLogin = true;
    return e;
  }
  if (typeof code === "number") return new Error(`MQTT: connection to ${url} refused (${err?.message || err})`);
  return new Error(`MQTT: cannot reach ${url} (${err?.message || err}; wrong address, server off, or certificate not accepted)`);
}

window.mqttClient = new MqttClient();
export default window.mqttClient;
