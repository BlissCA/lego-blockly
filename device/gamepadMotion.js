// device/gamepadMotion.js
// Tilt, heading and shake from a gyro and an accelerometer (no HID, no DOM: testable without a gamepad).
// Pad axes: x right, y up, z towards the player; the gyro turns counter-clockwise around them (seen from their tip).
// The blocks count forward and right as positive, so the three rotations change sign here.

const RAD = Math.PI / 180;
const TILT_TAU = 0.5;        // s: the gyro gives the fast part of the tilt, gravity the slow part
const MAX_GAP = 0.5;         // s without data: start again from gravity
const STILL_TIME = 1;        // s of lying still before the gyro's zero error is measured
const STILL_GYRO = 0.5;      // degrees/s (standard deviation)
const STILL_ACCEL = 0.02;    // g (standard deviation)
const MAX_BIAS = 3;          // degrees/s: more is a slow turn, not an error
const SHAKE_TAU = 0.015;     // s: hides the pad's own rumble
const SHAKE_ON = 1.8, SHAKE_OFF = 1.4;   // g
const SHAKE_PEAKS = 3, SHAKE_WINDOW = 1, SHAKE_HOLD = 0.5;   // 3 peaks in 1 s, then true for 0.5 s after the last one

const length = v => Math.hypot(v[0], v[1], v[2]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = v => { const n = length(v); return n > 0.01 ? v.map(x => x / n) : null; };

export class GamepadMotion {
  constructor() {
    this.bias = [0, 0, 0];   // the gyro's reading at rest
    this.resetZero();
    this.resetHeading();
    this.silent();
  }

  /** No data any more: at rest for the blocks. The heading stays: 0 could move a motor that follows it. */
  silent() {
    this.up = null;          // which way is up, seen from the pad (unit vector)
    this.gyro = [0, 0, 0];
    this.accel = [0, 0, 0];
    this._time = null;
    this._clock = 0;
    this._smooth = null;
    this._high = false;
    this._peaks = [];
    this._startWindow();
  }

  /** gyro in degrees/s, accel in g, time: the pad's own clock (32 bits, 3 counts per microsecond) */
  add(gyro, accel, time) {
    const dt = this._time === null ? 0 : ((time - this._time) >>> 0) / 3e6;
    this._time = time;
    this.accel = accel;
    const w = this.gyro = gyro.map((v, i) => v - this.bias[i]);
    if (!this.up || dt > MAX_GAP) {
      this.up = unit(accel);
      this._smooth = null;
      this._peaks = [];
      this._startWindow();
      return;
    }
    if (!dt) return;
    this._clock += dt;

    // Up stays where it is while the pad turns; then a little towards what gravity says, unless the pad is being pushed
    const turn = cross(w, this.up);
    const g = length(accel);
    const trust = Math.max(0, 1 - Math.abs(g - 1) / 0.3) * Math.min(1, dt / TILT_TAU);
    this.up = unit(this.up.map((u, i) => {
      const moved = u - turn[i] * RAD * dt;
      return trust ? moved + (accel[i] / g - moved) * trust : moved;
    })) || unit(accel);
    if (this.up) this.heading -= dot(w, this.up) * dt;   // around the vertical, however the pad is held

    this._shake(accel, dt);
    this._still(gyro, accel, dt);
  }

  _shake(accel, dt) {
    const k = dt / (SHAKE_TAU + dt);
    this._smooth = this._smooth ? this._smooth.map((s, i) => s + (accel[i] - s) * k) : accel;
    const g = length(this._smooth);
    if (!this._high && g > SHAKE_ON) {
      this._high = true;
      this._peaks = [...this._peaks.filter(t => this._clock - t < SHAKE_WINDOW), this._clock];
      if (this._peaks.length >= SHAKE_PEAKS) this._shakenUntil = this._clock + SHAKE_HOLD;
    } else if (this._high && g < SHAKE_OFF) this._high = false;
  }

  _startWindow() {
    this._window = { time: 0, n: 0, sum: [0, 0, 0, 0, 0, 0], squares: [0, 0, 0, 0, 0, 0] };
    this._shakenUntil ??= 0;
    if (!this._clock) this._shakenUntil = 0;
  }

  /** Lying still: what the gyro shows is its error. Without this the heading drifts faster. */
  _still(gyro, accel, dt) {
    const w = this._window;
    [...gyro, ...accel].forEach((v, i) => { w.sum[i] += v; w.squares[i] += v * v; });
    w.n++;
    w.time += dt;
    if (w.time < STILL_TIME) return;
    const mean = w.sum.map(s => s / w.n);
    const deviation = w.squares.map((s, i) => Math.sqrt(Math.max(0, s / w.n - mean[i] ** 2)));
    if (w.n >= 20 && deviation.every((d, i) => d < (i < 3 ? STILL_GYRO : STILL_ACCEL)) &&
        mean.slice(0, 3).every(m => Math.abs(m) < MAX_BIAS)) this.bias = mean.slice(0, 3);
    this._startWindow();
  }

  // ---------------- Results ----------------
  /** Degrees, -90 ... 90, from the zero position. forward: front edge down; right: right side down */
  tilt() {
    if (!this.up) return { forward: 0, right: 0 };
    // Turn "up" by the rotation that brings the zero position to flat
    const z = this.zero, u = this.up;
    const axis = cross(z, [0, 1, 0]), c = z[1];
    const a = c < -0.999 ? [u[0], -u[1], -u[2]]   // zero taken upside down
      : cross(axis, u).map((v, i) => u[i] * c + v + axis[i] * dot(axis, u) / (1 + c));
    return {
      forward: Math.atan2(a[2], Math.hypot(a[0], a[1])) / RAD,
      right: Math.atan2(-a[0], Math.hypot(a[1], a[2])) / RAD,
    };
  }

  /** Degrees/s: forward, right (leaning), turn (to the right) */
  speed() {
    return { forward: -this.gyro[0], right: -this.gyro[2], turn: -this.gyro[1] };
  }

  /** g, gravity included: flat and still = 1 up */
  acceleration() {
    return { right: this.accel[0], up: this.accel[1], forward: -this.accel[2] };
  }

  shaken() {
    return this._clock < this._shakenUntil;
  }

  setZero() { if (this.up) this.zero = this.up; }
  resetZero() { this.zero = [0, 1, 0]; }
  resetHeading() { this.heading = 0; }
}
