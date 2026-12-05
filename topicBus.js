// Messages between LEGO Blockly apps (tabs / windows of the same browser, same address): topics + payloads.
//
// - One BroadcastChannel for the whole app. Every message = { app, v, topic, payload }.
// - While a program runs (main program or one of its tasks), the app keeps the LATEST payload of every topic
//   it hears, its own messages included. No subscribe: every topic is collected.
// - Reading a topic takes its payload and empties the slot ("new message?" = something arrived since the last read).
// - Run starts with every slot empty; STOP (or the end of the program and its tasks) empties them and stops collecting.
// - Topic: text, spaces at the ends and case ignored, not empty, no MQTT wildcards (+ #).
// - Payload: text, number, true / false or a list of those (lists in lists too), delivered exactly as sent.

const CHANNEL_NAME = "lego-blockly-messages";
const APP_ID = "lego-blockly";
const FORMAT = 1;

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
    this.slots = new Map();      // topic -> latest payload not read yet
    this._waiters = new Set();   // { topic, wake, timer }
    this._collecting = false;
    this.channel = null;
    try {
      this.channel = new BroadcastChannel(CHANNEL_NAME);
      this.channel.onmessage = e => this._receive(e.data);
    } catch (err) {
      console.warn("[Topics] BroadcastChannel not available: messages stay in this app.", err);
    }
  }

  // Run: start collecting with every slot empty
  start() {
    this.slots.clear();
    this._collecting = true;
  }

  // STOP: empty every slot and stop collecting; wakes the waits so they see the stop
  stop() {
    this._collecting = false;
    this.slots.clear();
    this._wakeAll();
  }

  // End of the main program: tasks may still run, they keep receiving until they end or STOP
  programEnded() {
    if (!this._programActive()) this.stop();
  }

  // Collect only while the program or one of its tasks runs
  _programActive() {
    if (window.stopRequested) return false;
    if (window.isProgramRunning) return true;
    return Object.values(window.NamedTaskState || {}).some(s => s?.running);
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
    if (!this._collecting || !this._programActive()) return;
    this.slots.set(msg.topic, msg.payload);
    for (const w of [...this._waiters]) {
      if (w.topic === msg.topic) this._wake(w);
    }
  }

  hasNew(topic) {
    return this.slots.has(normTopic(topic));
  }

  // The latest payload, removed from its slot; "" when nothing new
  read(topic) {
    const t = normTopic(topic);
    if (!this.slots.has(t)) return "";
    const v = this.slots.get(t);
    this.slots.delete(t);
    return v;
  }

  // Waits for a new message on the topic, then reads it. timeoutMs 0 = forever; "" after a timeout.
  // STOP ends the wait at once (shouldStop throws "Program stopped").
  async waitFor(topic, timeoutMs = 0) {
    const t = normTopic(topic);
    const ms = Math.max(0, Number(timeoutMs) || 0);
    const end = ms > 0 ? performance.now() + ms : Infinity;
    while (true) {
      if (this.slots.has(t)) return this.read(t);
      window.shouldStop?.();
      if (!this._collecting) throw new Error("Program stopped");   // STOP (stop() also wakes the wait)
      const left = end - performance.now();
      if (left <= 0) return "";
      await new Promise(resolve => {
        const w = { topic: t, wake: resolve, timer: null };
        // also wakes every 100 ms to see STOP (a message wakes it at once)
        w.timer = setTimeout(() => this._wake(w), Math.min(left, 100));
        this._waiters.add(w);
      });
    }
  }

  clear(topic) {
    this.slots.delete(normTopic(topic));
  }

  clearAll() {
    this.slots.clear();
  }

  _wake(w) {
    clearTimeout(w.timer);
    this._waiters.delete(w);
    w.wake();
  }

  _wakeAll() {
    for (const w of [...this._waiters]) this._wake(w);
  }
}

window.topicBus = new TopicBus();
export default window.topicBus;
