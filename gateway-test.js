// gateway-test.js - measuring engine of gateway-test.html (phase 0 of GATEWAY_PLAN.md): no DOM, no serial, no BLE
import { makeFrame, parseFrame } from "./device/gatewayProtocol.js";

const T = { HELLO: 0x01, ALIVE: 0x02, WELCOME: 0x81, NODE: 0x82, PING: 0x70, PONG: 0xF0, START: 0x71, STREAM: 0xF1,
  STATS_REQ: 0x72, STATS: 0xF2, EXIT: 0x7E };
const KINDS = { 1: "C++", 2: "MicroPython" };
const BOARDS = { 1: "ESP32", 2: "ESP32-S3", 3: "ESP32-C3" };
const PING_TIMEOUT_MS = 1000;   // an answer later than this is a lost ping
const WARM_UP_MS = 2500;        // not measured at the start of a run (Bluetooth may be switched off then)

const hex = (b) => [...b].map(x => x.toString(16).padStart(2, "0")).join("").toUpperCase();
const u16 = (d, i) => d[i] | (d[i + 1] << 8);
const u32 = (d, i) => (d[i] | (d[i + 1] << 8) | (d[i + 2] << 16) | (d[i + 3] << 24)) >>> 0;
const s8 = (v) => (v > 127 ? v - 256 : v);

export function percentile(sorted, p) {
  return sorted.length ? sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * p) - 1)] : null;
}

function newBucket() {
  return { sent: 0, lost: 0, rtt: [], radio: [], proc: [], streamGot: 0, streamLost: 0, streamGap: 0 };
}

export class GatewayTest {
  // send(frames): gives an array of frames to the link; returns false when the link is still busy with older ones
  constructor({ send, now = () => performance.now(), onChange = () => {}, log = () => {} }) {
    Object.assign(this, { send, now, onChange, log });
    this.nodes = new Map();
    this.master = null;
    this.seq = 0;
    this.runId = Math.floor(Math.random() * 255);   // the boards keep their statistics while the number stays the same
    this.running = false;
    this.hidden = false;
    this.pending = new Map();
    this.welcome = null;
  }

  next() { return this.seq = (this.seq + 1) & 0xFFFF; }
  hello() { this.send([makeFrame(T.HELLO, 0, this.next(), [1])]); }
  alive() { this.send([makeFrame(T.ALIVE, 0, this.next())]); }
  exitToConsole() { this.send([makeFrame(T.EXIT, 1, this.next())]); }

  present() { return [...this.nodes.values()].filter(n => n.present); }

  // opts: { pingMs, size, streamMs, streamSize, rate, btOff, channel }
  start(opts) {
    this.opts = opts;
    this.runId = (this.runId % 255) + 1;
    this.t0 = this.now();
    this.pending.clear();
    this.lastTick = null;
    this.pageGap = { visible: 0, hidden: 0 };
    this.time = { visible: 0, hidden: 0 };
    this.linkBusy = 0;
    this.running = true;
    this.nextPing = this.t0;
    this.nextStart = this.t0;
    for (const n of this.nodes.values()) {
      n.b = { visible: newBucket(), hidden: newBucket() };
      n.stats = null;
      n.lastCount = null;
      n.lastStreamAt = null;
      n.drops = 0;
    }
  }

  measuring(t) { return this.running && t - this.t0 >= WARM_UP_MS; }
  seg() { return this.hidden ? "hidden" : "visible"; }

  // Called every few ms by a timer while a run is active
  tick() {
    if (!this.running) return;
    const t = this.now();
    const seg = this.seg();
    if (this.lastTick !== null && this.measuring(t)) {
      const gap = t - this.lastTick;
      this.time[seg] += gap;
      if (gap > this.pageGap[seg]) this.pageGap[seg] = gap;
    }
    this.lastTick = t;

    for (const [key, p] of this.pending) {
      if (t - p.t > PING_TIMEOUT_MS) { this.pending.delete(key); if (p.b) p.b.lost++; }
    }

    const out = [];
    const o = this.opts;
    if (t >= this.nextStart) {   // repeated: a lost START is repaired, and the members see that the master is there
      this.nextStart = t + 1000;
      for (const n of this.present()) {
        out.push(makeFrame(T.START, n.node, this.next(), [o.streamMs & 0xFF, o.streamMs >> 8, o.streamSize, this.runId,
          o.rate || 1, o.btOff ? 1 : 0, o.channel || 1]));
      }
    }
    if (t >= this.nextPing) {
      this.nextPing += o.pingMs;
      if (this.nextPing <= t) this.nextPing = t + o.pingMs;
      for (const n of this.present()) {
        const seq = this.next();
        const data = new Uint8Array(Math.max(11, o.size));
        data[0] = this.runId;
        out.push(makeFrame(T.PING, n.node, seq, data));
        const b = this.measuring(t) ? n.b?.[seg] : null;
        if (b) b.sent++;
        this.pending.set(seq, { t, b, node: n.node });
      }
    }
    if (out.length && this.send(out) === false) this.linkBusy++;
  }

  // Ends the measurement; the statistics of the gateways are asked separately (askStats)
  stop() {
    this.running = false;
    const t = this.now();
    for (const p of this.pending.values()) if (p.b && t - p.t > PING_TIMEOUT_MS / 2) p.b.lost++; else if (p.b) p.b.sent--;
    this.pending.clear();
    for (const n of this.nodes.values()) {   // a stream that stopped before the end
      if (n.b && n.lastStreamAt !== null && this.opts.streamMs) {
        const b = n.b[this.seg()];
        b.streamGap = Math.max(b.streamGap, t - n.lastStreamAt);
      }
    }
  }
  askStats() {
    const list = this.present().filter(n => !n.stats || n.stats.run !== this.runId);
    if (list.length) this.send(list.map(n => makeFrame(T.STATS_REQ, n.node, this.next())));
    return list.length;
  }
  stopStream() {
    this.send(this.present().map(n => makeFrame(T.START, n.node, this.next(), [0, 0, 16, this.runId])));
  }

  onFrame(frame) {
    const { type, node, seq, data: d } = parseFrame(frame);
    const t = this.now();
    if (type === T.WELCOME && d.length >= 8) {
      this.master = { proto: d[0], kind: KINDS[d[1]] || "?", board: BOARDS[d[2]] || "?", link: d[3] === 1 ? "USB" : "BLE",
        id: hex(d.subarray(4, 7)), version: d[7] };
      this.welcome?.(this.master);
      this.onChange();
    } else if (type === T.NODE && d.length >= 8) {
      let n = this.nodes.get(node);
      if (!n) {
        n = { node, b: null, drops: 0, lastCount: null, lastStreamAt: null, stats: null };
        this.nodes.set(node, n);
        if (this.running) n.b = { visible: newBucket(), hidden: newBucket() };
      }
      const present = d[0] === 1;
      if (n.present && !present) { n.drops++; this.log(`${hex(d.subarray(3, 6))}: lost`); }
      if (!n.present && present) this.log(`${hex(d.subarray(3, 6))}: ${n.id ? "back" : "found"} (${KINDS[d[1]]}, ${BOARDS[d[2]]})`);
      if (n.start !== undefined && n.start !== d[7]) this.log(`${hex(d.subarray(3, 6))}: restarted`);
      Object.assign(n, { present, kind: KINDS[d[1]] || "?", board: BOARDS[d[2]] || "?", id: hex(d.subarray(3, 6)),
        rssi: node === 1 ? null : s8(d[6]), start: d[7], isMaster: node === 1 });
      this.onChange();
    } else if (type === T.PONG && d.length >= 11) {
      const p = this.pending.get(seq);
      if (!p || p.node !== node || d[0] !== this.runId) return;
      this.pending.delete(seq);
      const n = this.nodes.get(node);
      if (n && node !== 1) n.rssi = s8(d[10]);
      if (!p.b) return;
      const ms = t - p.t;
      if (ms > PING_TIMEOUT_MS) { p.b.lost++; return; }
      p.b.rtt.push(ms);
      p.b.radio.push(u32(d, 4) / 1000);
      p.b.proc.push(u16(d, 8) / 1000);
    } else if (type === T.STREAM && d.length >= 4) {
      const n = this.nodes.get(node);
      if (!n?.b || !this.running) return;
      const count = u32(d, 0);
      if (this.measuring(t) && n.lastCount !== null) {
        const b = n.b[this.seg()];
        const missed = count - n.lastCount - 1;
        b.streamGot++;
        if (missed > 0) b.streamLost += missed;
        if (missed >= 0) b.streamGap = Math.max(b.streamGap, t - n.lastStreamAt);
      }
      n.lastCount = count;
      n.lastStreamAt = t;
    } else if (type === T.STATS && d.length >= 21) {
      const n = this.nodes.get(node);
      if (n) n.stats = { run: d[0], loopMs: u32(d, 1) / 1000, slowLoops: u16(d, 5), radioFails: u16(d, 7), radioRefused: u16(d, 9),
        appDrops: u16(d, 11), freeKB: Math.round(u32(d, 13) / 1024), upS: u32(d, 17) };
      if (n && d.length >= 41) Object.assign(n.stats, { resets: u16(d, 21), errors: u16(d, 23), packets: u32(d, 25), maxSendMs: u32(d, 29) / 1000,
        slowSends: u16(d, 33), lastError: u16(d, 35), bleMs: u16(d, 37) * 1.25, bluetooth: d[39] === 2 ? "off" : "on", rate: d[40], channel: d[41] });   // channel: version 3
    }
  }

  // Result of the run: one entry per gateway and per window state (visible / hidden)
  result(label = "") {
    const rows = [], limit = targets(this.master)[0];
    for (const n of this.nodes.values()) {
      if (!n.b) continue;
      for (const seg of ["visible", "hidden"]) {
        const b = n.b[seg];
        if (!b.sent) continue;
        const rtt = [...b.rtt].sort((x, y) => x - y);
        const radio = [...b.radio].sort((x, y) => x - y);
        const proc = [...b.proc].sort((x, y) => x - y);
        const total = b.streamGot + b.streamLost;
        rows.push({ id: n.id, kind: n.kind, board: n.board, master: n.isMaster, seg, rssi: n.rssi, sent: b.sent, lost: b.lost,
          lostPct: 100 * b.lost / b.sent, avg: rtt.length ? rtt.reduce((s, v) => s + v, 0) / rtt.length : null,
          p50: percentile(rtt, 0.5), p95: percentile(rtt, 0.95), p99: percentile(rtt, 0.99), max: rtt.length ? rtt.at(-1) : null,
          radioP50: percentile(radio, 0.5), radioP99: percentile(radio, 0.99), procP99: percentile(proc, 0.99),
          late: rtt.filter(v => v > limit).length + b.lost,
          streamPct: total ? 100 * b.streamLost / total : null, streamGap: b.streamGap, drops: n.drops, stats: n.stats });
      }
    }
    return { label, master: this.master, opts: this.opts, rows, pageGap: this.pageGap, time: this.time, linkBusy: this.linkBusy };
  }
}

const f1 = (v) => (v === null || v === undefined ? "-" : v.toFixed(1));

// Targets of the plan: 99 % of the round trips under 25 ms by USB and 120 ms by BLE, no silence longer than 200 / 300 ms
const targets = (master) => (master?.link === "BLE" ? [120, 300] : [25, 200]);

export function verdict(r) {
  const [limit, silence] = targets(r.master);
  const rows = r.rows.filter(x => x.seg === "visible");
  const problems = [];
  if (!rows.length) return { ok: false, text: "nothing measured" };
  for (const x of rows) {
    if (x.p99 === null || x.p99 > limit) problems.push(`${x.id}: 99 % = ${f1(x.p99)} ms (target ${limit})`);
    if (x.streamPct === null && r.opts.streamMs) problems.push(`${x.id}: no input stream`);
    if (x.streamGap > silence) problems.push(`${x.id}: silence of ${Math.round(x.streamGap)} ms (target ${silence})`);
    if (x.lostPct > 1) problems.push(`${x.id}: ${x.lostPct.toFixed(1)} % of the pings lost (target 1 %)`);
    if (x.stats?.resets) problems.push(`${x.id}: radio restarted ${x.stats.resets} time(s)`);
    const wanted = r.opts.channel || 1;
    if (x.stats && (x.stats.channel ?? 1) !== wanted) {
      problems.push(`${x.id}: on channel ${x.stats.channel ?? 1} instead of ${wanted}${x.stats.channel ? "" : " (version 3 of the test is needed)"}`);
    }
    if (x.drops) problems.push(`${x.id}: lost ${x.drops} time(s)`);
  }
  return { ok: !problems.length, text: problems.length ? problems.join("; ") : "within the targets" };
}

// One line per Wi-Fi channel when several were tried: all the pings to the members (the master does not use the radio)
export function channelSummary(runs) {
  const list = new Map();
  const settings = (r) => [r.master?.id, r.master?.link, r.opts.rate, r.opts.btOff, r.opts.pingMs, r.opts.size, r.opts.streamMs, r.opts.streamSize].join();
  for (const r of runs) {
    if (settings(r) !== settings(runs.at(-1))) continue;   // only runs that can be compared with the last one
    const ch = r.opts.channel || 1, rows = r.rows.filter(x => !x.master && x.seg === "visible");
    if (!rows.length) continue;
    if (!list.has(ch)) list.set(ch, { channel: ch, sent: 0, late: 0, worst: [] });
    const c = list.get(ch);
    for (const x of rows) { c.sent += x.sent; c.late += x.late; }
    c.worst.push(Math.max(...rows.map(x => x.p99 ?? Infinity)));
  }
  if (list.size < 2) return [];
  return [...list.values()].sort((a, b) => a.channel - b.channel).map(c =>
    `Channel ${c.channel}: ${(100 * c.late / c.sent).toFixed(2)} % of ${c.sent} pings over the target or lost; ` +
    `slowest gateway in each run, 99 % = ${c.worst.map(v => (v === Infinity ? "-" : v.toFixed(1))).join(" / ")} ms`);
}

export function runToText(r, i) {
  const m = r.master || {};
  const lines = [
    `Run ${i}${r.label ? ` "${r.label}"` : ""}: master ${m.id} ${m.kind} ${m.board} by ${m.link}; ` +
      `ping ${r.opts.pingMs} ms / ${r.opts.size} bytes, stream ${r.opts.streamMs} ms / ${r.opts.streamSize} bytes; ` +
      `radio ${r.opts.rate || 1} Mbit/s, unused Bluetooth ${r.opts.btOff ? "off" : "on"}, channel ${r.opts.channel || 1}; ` +
      `visible ${Math.round(r.time.visible / 1000)} s, hidden ${Math.round(r.time.hidden / 1000)} s`,
    `  ${verdict(r).ok ? "OK" : "NOT OK"}: ${verdict(r).text}`,
    `  page: longest pause ${f1(r.pageGap.visible)} ms visible, ${f1(r.pageGap.hidden)} ms hidden; link busy ${r.linkBusy}`
  ];
  for (const x of r.rows) {
    lines.push(`  ${x.id} ${x.kind} ${x.board}${x.master ? " MASTER" : ""} [${x.seg}] rssi ${x.rssi ?? "-"} | sent ${x.sent} lost ${x.lost} (${x.lostPct.toFixed(2)} %)` +
      ` | round trip ms avg ${f1(x.avg)} 50% ${f1(x.p50)} 95% ${f1(x.p95)} 99% ${f1(x.p99)} max ${f1(x.max)}` +
      ` | radio 50% ${f1(x.radioP50)} 99% ${f1(x.radioP99)}, handling 99% ${f1(x.procP99)}` +
      ` | stream lost ${x.streamPct === null ? "-" : x.streamPct.toFixed(2) + " %"}, longest silence ${f1(x.streamGap)}`);
    if (x.stats && x.seg === "visible") {
      const s = x.stats;
      lines.push(`      board: longest loop ${f1(s.loopMs)} ms, loops > 10 ms ${s.slowLoops}, radio fails ${s.radioFails}, refused ${s.radioRefused}, ` +
        `app drops ${s.appDrops}, free ${s.freeKB} KB, up ${s.upS} s${x.drops ? `, LOST ${x.drops} time(s)` : ""}`);
      if (s.bluetooth) lines.push(`      radio: ${s.channel ? `channel ${s.channel}, ` : ""}${s.rate} Mbit/s, Bluetooth ${s.bluetooth}, packets ${s.packets}, longest send ${f1(s.maxSendMs)} ms, sends > 20 ms ${s.slowSends}, ` +
        `errors ${s.errors}${s.lastError ? ` (last 0x${s.lastError.toString(16)})` : ""}, restarts ${s.resets}${s.bleMs ? `, BLE interval ${s.bleMs} ms` : ""}`);
      else lines.push("      radio: version 1 of the test: the radio settings are ignored");
    }
  }
  return lines.join("\n");
}
