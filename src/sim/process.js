// Linh kiện mô phỏng cho hệ điều khiển quá trình (lò nhiệt, áp suất): nhiễu có hạt giống, trễ vận chuyển, khâu quán tính.

/** Bộ sinh số ngẫu nhiên có hạt giống (mulberry32) — chấm bài lặp lại được. */
export function rng(seed = 1) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  /** Phân phối chuẩn N(0,1) (Box–Muller). */
  next.gauss = () => { const u = Math.max(1e-12, next()); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * next()); };
  return next;
}

/** Trễ vận chuyển (dead time) θ ms: lưu mẫu theo bước dtMs. */
export class DelayLine {
  constructor(delayMs, init = 0, dtMs = 10) { this.dtMs = dtMs; this.n = Math.max(1, Math.round(delayMs / dtMs)); this.reset(init); }
  reset(v) { this.buf = new Array(this.n).fill(v); this.i = 0; this.acc = 0; this.out = v; }
  step(dt, x) {
    this.acc += dt;
    while (this.acc >= this.dtMs) { this.acc -= this.dtMs; this.out = this.buf[this.i]; this.buf[this.i] = x; this.i = (this.i + 1) % this.n; }
    return this.out;
  }
}

/** Khâu quán tính bậc nhất 1/(τs+1), rời rạc chính xác theo bước dt. */
export const lag = (y, x, dtMs, tauMs) => (tauMs <= 0 ? x : y + (x - y) * (1 - Math.exp(-dtMs / tauMs)));

/** Analog S7-1200: giá trị kỹ thuật → mã 0..27648 (vượt dải tới 32511, đứt dây 32767). */
export function toRaw(v, lo, hi) {
  const r = Math.round(((v - lo) / (hi - lo)) * 27648);
  return Math.max(-4864, Math.min(32511, r));
}

/** Ghi lại các điểm chuyển mạch của một đầu ra số để đếm số lần đóng/cắt trong 60 s gần nhất. */
export class SwitchCounter {
  constructor() { this.reset(); }
  reset() { this.last = false; this.times = []; this.total = 0; }
  step(t, on) {
    if (on && !this.last) { this.times.push(t); this.total++; }
    this.last = on;
    while (this.times.length && t - this.times[0] > 60000) this.times.shift();
    return this.times.length;
  }
  get perMin() { return this.times.length; }
}
