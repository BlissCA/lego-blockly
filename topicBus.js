// Messages between LEGO Blockly apps (tabs / windows of the same browser, same address): topics + payloads.
//
// - One BroadcastChannel for the whole app. Every message = { app, v, topic, payload }.
// - While a program runs (main program or one of its tasks), the app keeps the LATEST payload of every topic
//   it hears, its own messages included, with a "new" flag. No subscribe: every topic is collected.
// - Reading a topic gives its latest payload (kept) and clears the "new" flag; every message sets the flag,
//   even with the same payload as before.
// - Run starts with every topic empty; STOP (or the end of the program and its tasks) empties them and stops collecting.
// - Topic: text, spaces at the ends and case ignored, not empty, no MQTT wildcards (+ #).
// - Payload: text, number, true / false or a list of those (lists in lists too), delivered exactly as sent.
//
// TopicStore (latest value + "new" flag per topic, waits) is shared with the MQTT client (mqttClient.js).

const CHANNEL_NAME = "lego-blockly-messages";
const APP_ID = "lego-blockly";
const FORMAT = 1;

// A program (main flow or one of its tasks) runs and was not stopped
export function programActive() {
  if (window.stopRequested) return false;
  if (window.isProgramRunning) return true;
  return Object.values(window.NamedTaskState || {}).some(s => s?.running);
}

// Latest value + "new" flag per topic
export class TopicStore {
  constructor() {
    this.slots = new Map();      // topic -> { value, isNew }
    this._waiters = new Set();   // { topic, wake, timer }
    this.lastTopic = "";         // topic of the latest message
  }

  put(topic, value) {
    this.slots.set(topic, { value, isNew: true });
    this.lastTopic = topic;
    for (const w of [...this._waiters]) {
      if (w.topic === topic) this._wake(w);
    }
  }

  hasNew(topic) {
    return this.slots.get(topic)?.isNew === true;
  }

  // The latest value (kept) and the "new" flag cleared; "" when nothing arrived yet
  read(topic) {
    const s = this.slots.get(topic);
    if (!s) return "";
    s.isNew = false;
    return s.value;
  }

  // Waits for a new message on the topic, then reads it. timeoutMs 0 = forever; "" after a timeout.
  // STOP ends the wait at once (shouldStop throws "Program stopped"; isStopped() is the owner's own stop).
  async waitFor(topic, timeoutMs, isStopped) {
    const ms = Math.max(0, Number(timeoutMs) || 0);
    const end = ms > 0 ? performance.now() + ms : Infinity;
    while (true) {
      if (this.hasNew(topic)) return this.read(topic);
      window.shouldStop?.();
      if (isStopped?.()) throw new Error("Program stopped");
      const left = end - performance.now();
      if (left <= 0) return "";
      await new Promise(resolve => {
        const w = { topic, wake: resolve, timer: null };
        // also wakes every 100 ms to see STOP (a message wakes it at once)
        w.timer = setTimeout(() => this._wake(w), Math.min(left, 100));
        this._waiters.add(w);
      });
    }
  }

  // Forgets the value and the flag
  clear(topic) {
    this.slots.delete(topic);
  }

  clearAll() {
    this.slots.clear();
    this.lastTopic = "";
  }

  wakeAll() {
    for (const w of [...this._waiters]) this._wake(w);
  }

  _wake(w) {
    clearTimeout(w.timer);
    this._waiters.delete(w);
    w.wake();
  }
}

function normTopic(topic) {
  const t = String(topic ?? "").trim().toLowerCase();
  if (!t) throw new Error("Topic is empty");
  if (/[+#]/.test(t)) throw new Error(`Topic "${String(topic).trim()}" must not contain + or #`);
  return t;
}

// Blockly values only: anything else becomes text (a value that cannot be sent would throw in postMessage)
function toPayload(v, depth = 0) {
  if (v === null || v === undefined) return "";
  const t = typeof v;
  if (t === "string" || t === "number" || t === "boolean") return v;
  if (Array.isArray(v)) return depth > 16 ? "" : v.map(x => toPayload(x, depth + 1));
  try { return String(v); } catch { return ""; }
}

class TopicBus {
  constructor() {
    this.store = new TopicStore();
    this._collecting = false;
    this.channel = null;
    try {
      this.channel = new BroadcastChannel(CHANNEL_NAME);
      this.channel.onmessage = e => this._receive(e.data);
    } catch (err) {
      console.warn("[Topics] BroadcastChannel not available: messages stay in this app.", err);
    }
  }

  get slots() { return this.store.slots; }

  // Run: start collecting with every topic empty
  start() {
    this.store.clearAll();
    this._collecting = true;
  }

  // STOP: empty every topic and stop collecting; wakes the waits so they see the stop
  stop() {
    this._collecting = false;
    this.store.clearAll();
    this.store.wakeAll();
  }

  // End of the main program: tasks may still run, they keep receiving until they end or STOP
  programEnded() {
    if (!programActive()) this.stop();
  }

  publish(topic, payload) {
    const msg = { app: APP_ID, v: FORMAT, topic: normTopic(topic), payload: toPayload(payload) };
    try {
      this.channel?.postMessage(msg);
    } catch (err) {
      console.warn("[Topics] publish failed:", err);
    }
    // BroadcastChannel never delivers to the sender: deliver it here too (a copy, as the other apps get)
    this._receive(structuredClone(msg));
  }

  _receive(msg) {
    if (!msg || msg.app !== APP_ID || msg.v !== FORMAT || typeof msg.topic !== "string") return;
    if (!this._collecting || !programActive()) return;
    this.store.put(msg.topic, msg.payload);
  }

  hasNew(topic) {
    return this.store.hasNew(normTopic(topic));
  }

  // The latest payload (kept), "new" flag cleared; "" when nothing arrived yet
  read(topic) {
    return this.store.read(normTopic(topic));
  }

  waitFor(topic, timeoutMs = 0) {
    return this.store.waitFor(normTopic(topic), timeoutMs, () => !this._collecting);
  }

  clear(topic) {
    this.store.clear(normTopic(topic));
  }

  clearAll() {
    this.store.clearAll();
  }
}

window.topicBus = new TopicBus();
export default window.topicBus;
