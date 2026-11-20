// L22, L24, L25 — Trạm khí nén: máy nén trục vít chạy biến tần, bình đệm V-201 và bình chứa lớn V-202.
// Quá trình NHANH khi đóng HV-202 (chỉ bình đệm nhỏ: τ ≈ 2 s) và CHẬM khi mở HV-202 (thêm bình chứa lớn: τ ≈ 20 s).
// Áp suất đo PT-201 có nhiễu xung (pulsation) của máy nén → cần lọc thông thấp trước khi lấy vi phân.
import { Machine, clamp } from '../kit.js';
import { Trend } from '../trend.js';
import { rng, lag, toRaw, SwitchCounter } from '../process.js';

const P_HI = 10;               // dải đo PT-201: 0..10 bar ↔ 0..27648
const P_SHUT = 12;             // áp suất máy nén không còn đẩy được khí
const C_BUF = 0.143, C_RECV = 1.3;   // "dung tích" bình đệm / bình chứa lớn (bar⁻¹ · đơn vị lưu lượng · s)
const D_BASE = 0.113;          // hệ số tiêu thụ khí danh định
const RAMP = 1000;             // ms biến tần tăng 0 → 100 %
const PSHH = 9.0, PSV = 9.5;   // bar — công tắc áp suất rất cao / van an toàn

export class Pressure extends Machine {
  constructor() {
    super({
      id: 'pressure',
      title: 'Trạm khí nén — điều khiển áp suất',
      summary: 'Máy nén trục vít K-201 chạy biến tần SC-201 nạp khí vào bình đệm V-201; van tay HV-202 nối thêm bình chứa lớn V-202. Cảm biến áp suất PT-201 (0–10 bar), công tắc áp suất rất cao PSHH-203, van an toàn PSV-204 (9,5 bar), van tiêu thụ thêm XV-206. Đóng HV-202: quá trình nhanh (τ ≈ 2 s); mở HV-202: quá trình chậm (τ ≈ 20 s).',
      labs: ['L22', 'L24', 'L25'],
      view: 'pid',
      ioMap: {
        inputs: [
          { addr: '%I0.5', tag: 'PSHH203', desc: 'PSHH-203 công tắc áp suất rất cao 9,0 bar (NC — 1 = bình thường)' },
          { addr: '%I0.6', tag: 'M1_Fb', desc: 'Biến tần SC-201 báo động cơ đang chạy' },
          { addr: '%IW64', tag: 'PT201', type: 'Int', desc: 'PT-201 áp suất bình đệm: 0..27648 = 0..10 bar' },
          { addr: '%IW66', tag: 'SI201', type: 'Int', desc: 'SI-201 tốc độ thực của động cơ: 0..27648 = 0..100 %' },
        ],
        outputs: [
          { addr: '%Q0.2', tag: 'M1_Run', desc: 'Lệnh chạy biến tần SC-201 (máy nén K-201)' },
          { addr: '%Q0.3', tag: 'H_Press', desc: 'Đèn báo áp suất đạt (xanh)' },
          { addr: '%QW80', tag: 'SC201', type: 'Int', desc: 'SC-201 tốc độ đặt biến tần: 0..27648 = 0..100 %' },
        ],
      },
      buttons: [
        { id: 'Receiver', label: 'Mở van HV-202 (nối bình chứa lớn)', kind: 'latching', color: 'grey' },
        { id: 'Demand', label: 'Mở XV-206 (thêm hộ tiêu thụ)', kind: 'latching', color: 'blue' },
        { id: 'TestPSHH', label: 'Thử công tắc PSHH-203', kind: 'momentary', color: 'yellow' },
        { id: 'NoDamper', label: 'Tháo bộ giảm chấn xung (đo nhiễu lớn)', kind: 'latching', color: 'grey' },
      ],
      faults: [
        { id: 'pulsation', label: 'Bộ giảm chấn xung hỏng — nhiễu áp suất lớn' },
        { id: 'leak', label: 'Rò rỉ khí trên đường ống (+40 % tiêu thụ)' },
        { id: 'ptFail', label: 'Cảm biến PT-201 hỏng (đọc 0 bar)' },
        { id: 'vfdTrip', label: 'Biến tần SC-201 báo lỗi quá dòng' },
      ],
      panelDefaults: { Receiver: true, Demand: false, TestPSHH: false, NoDamper: false },
    });
    this.trend = new Trend([
      { id: 'P', label: 'Áp suất', unit: 'bar', color: '#2a86c9', max: 10 },
      { id: 'SP', label: 'Điểm đặt', unit: 'bar', color: '#7a8794', max: 10 },
      { id: 'PV', label: 'PV (PLC)', unit: 'bar', color: '#e0662f', max: 10 },
      { id: 'S', label: 'Tốc độ', unit: '%', color: '#3aa35b', max: 100 },
    ], { dtMs: 50, points: 600 });
    this.init();
  }

  init() {
    this.rand = rng(202);
    this.P = 0; this.Pm = 0; this.speed = 0; this.phase = 0; this.fanAng = 0;
    this.starts = new SwitchCounter(); this.shortWarnAt = -1e9; this.psvOpen = false; this.vent = 0;
    this.trend?.clear();
  }

  physics(dt) {
    const p = this.panel;
    // ---- biến tần: lệnh chạy + tốc độ đặt, có dốc tăng/giảm tốc ----
    const run = this.act('M1_Run') && !this.faults.vfdTrip;
    const ref = run ? clamp((+this.outputs.SC201 || 0) / 27648, 0, 1) : 0;
    const ds = dt / RAMP;
    this.speed += clamp(ref - this.speed, -ds, ds);
    const n = this.starts.step(this.time, run);
    if (n > 8 && this.time - this.shortWarnAt > 60000) {
      this.shortWarnAt = this.time; this.stats.defects++;
      this.log(`Máy nén khởi động ${n} lần trong 1 phút — đóng cắt quá dày làm nóng động cơ và mòn tiếp điểm (cần vùng trễ)`, 'warn');
    }

    // ---- cân bằng khối lượng khí: C · dP/dt = Q_nén − Q_tiêu thụ − Q_xả ----
    const C = C_BUF + (p.Receiver ? C_RECV : 0);
    const qIn = this.speed * Math.max(0, 1 - this.P / P_SHUT);
    const d = D_BASE * (1 + (p.Demand ? 0.5 : 0) + (this.faults.leak ? 0.4 : 0));
    const qOut = d * Math.sqrt(Math.max(0, this.P) + 1) - d;   // = 0 khi P = 0 (áp suất dư)
    if (this.P >= PSV && !this.psvOpen) { this.psvOpen = true; this.stats.defects++; this.effect('steam', 'psv', 3000, 1); this.log('Van an toàn PSV-204 mở xả ở 9,5 bar — PLC không dừng máy nén khi PSHH-203 tác động', 'error'); }
    if (this.P < PSV - 0.5) this.psvOpen = false;
    this.vent = this.psvOpen ? 0.6 * (this.P - (PSV - 0.6)) : 0;
    this.P = Math.max(0, this.P + ((qIn - qOut - Math.max(0, this.vent)) / C) * (dt / 1000));

    this.fanAng = (this.fanAng + this.speed * dt * 0.0025) % 1;

    // ---- cảm biến: nhiễu xung theo tốc độ trục vít + nhiễu trắng ----
    this.phase += (2 * Math.PI * (9 + 14 * this.speed) * dt) / 1000;
    const big = this.faults.pulsation || p.NoDamper ? 5 : 1;
    const puls = 0.05 * big * this.speed * Math.sin(this.phase) + 0.02 * big * this.rand.gauss();
    this.Pm = lag(this.Pm, this.P, dt, 15);
    this.inputs.PT201 = this.faults.ptFail ? 0 : toRaw(this.Pm + puls, 0, P_HI);
    this.inputs.SI201 = Math.round(this.speed * 27648);
    this.inputs.M1_Fb = run && this.speed > 0.02;
    this.inputs.PSHH203 = !(this.P >= PSHH || p.TestPSHH);

    this.trend.step(dt, () => ({ P: this.P, SP: this.readPlc('"Ctrl".SP') ?? 0, PV: this.readPlc('"Ctrl".PV') ?? 0, S: this.speed * 100 }));
  }

  visualParts() {
    const p = this.visualBase();
    p.fan = this.fanAng;
    p.needle_P = Math.min(10, Math.max(0, this.Pm)) / 10;
    return p;
  }

  readPlc(op) { const v = this.plc?.read?.(op); return typeof v === 'number' && Number.isFinite(v) ? v : undefined; }

  getVisual() {
    const v = super.getVisual();
    const sp = this.readPlc('"Ctrl".SP');
    v.displays = [
      { id: 'P', label: 'PT-201', value: +this.Pm.toFixed(2), unit: 'bar', digits: 4 },
      { id: 'SP', label: 'Điểm đặt', value: sp === undefined ? '----' : +sp.toFixed(2), unit: 'bar', digits: 4 },
      { id: 'S', label: 'Tốc độ', value: Math.round(this.speed * 100), unit: '%', digits: 3 },
      { id: 'N', label: 'Số lần khởi động mỗi phút', value: this.starts.perMin, unit: '', digits: 3 },
    ];
    v.trend = this.trend.view();
    v.process = {
      P: this.P, Pm: this.Pm, speed: this.speed, run: this.act('M1_Run'), receiver: !!this.panel.Receiver,
      demand: !!this.panel.Demand, psv: this.psvOpen, vfdTrip: !!this.faults.vfdTrip, starts: this.starts.perMin,
      sp, pv: this.readPlc('"Ctrl".PV'), out: this.readPlc('"Ctrl".OUT'),
    };
    return v;
  }
}
