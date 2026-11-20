// L21, L23, L26 — Lò điện trở (lò ủ nhiệt): quá trình CHẬM (τ ≈ 1 phút, trễ ≈ 5 s — đã thu nhỏ thời gian so với lò thật).
// Hai khối nhiệt: dây đốt (nhanh) → buồng lò + mẻ hàng (chậm) → cặp nhiệt TT-101 trong ống bảo vệ (quán tính + trễ).
import { Machine, clamp } from '../kit.js';
import { Trend } from '../trend.js';
import { rng, DelayLine, lag, toRaw, SwitchCounter } from '../process.js';

const AMB = 25;                   // °C môi trường
const T_LO = 0, T_HI = 1000;      // dải đo TT-101: 0..1000 °C ↔ 0..27648
const G_HEAT = 300;               // độ chênh dây đốt – buồng lò khi 100 % công suất (°C)
const TAU_H = 8000;               // ms — quán tính dây đốt
const TAU_C = 45000;              // ms — quán tính buồng lò
const TAU_S = 3000, DEAD = 2500;  // ms — cặp nhiệt trong ống bảo vệ + trễ vận chuyển
const TSHH = 950, TRIP = 990;     // °C — công tắc nhiệt độ rất cao (báo PLC) / cầu chì nhiệt phần cứng

export class Furnace extends Machine {
  constructor() {
    super({
      id: 'furnace',
      title: 'Lò điện trở — điều khiển nhiệt độ',
      summary: 'Lò ủ nhiệt 12 kW: dây đốt EH-101 cấp điện qua rơ-le bán dẫn SSR (TY-101, đóng/cắt) hoặc bộ điều công suất thyristor (TY-101A, analog 0–100 %). Cặp nhiệt TT-101 (0–1000 °C), công tắc nhiệt độ rất cao TSHH-102, công tắc cửa ZSC-103, quạt làm mát K-104. Quá trình chậm: hằng số thời gian khoảng 1 phút, trễ khoảng 5 s.',
      labs: ['L21', 'L23', 'L26'],
      view: 'pid',
      ioMap: {
        inputs: [
          { addr: '%I0.5', tag: 'TSHH102', desc: 'TSHH-102 công tắc nhiệt độ rất cao 950 °C (NC — 1 = bình thường, 0 = quá nhiệt)' },
          { addr: '%I0.6', tag: 'ZSC103', desc: 'ZSC-103 công tắc cửa lò (1 = cửa đóng)' },
          { addr: '%IW64', tag: 'TT101', type: 'Int', desc: 'TT-101 cặp nhiệt loại K: 0..27648 = 0..1000 °C (32767 = đứt cặp nhiệt)' },
        ],
        outputs: [
          { addr: '%Q0.2', tag: 'TY101', desc: 'TY-101 rơ-le bán dẫn SSR cấp điện dây đốt (1 = 100 % công suất)' },
          { addr: '%Q0.3', tag: 'FAN104', desc: 'K-104 quạt làm mát buồng lò' },
          { addr: '%Q0.4', tag: 'H_Ready', desc: 'Đèn báo lò đạt nhiệt độ (vàng)' },
          { addr: '%QW80', tag: 'TY101A', type: 'Int', desc: 'TY-101A bộ điều công suất thyristor: 0..27648 = 0..100 % công suất' },
        ],
      },
      buttons: [
        { id: 'Door', label: 'Mở cửa lò (ZSC-103)', kind: 'latching', color: 'grey' },
        { id: 'Charge', label: 'Nạp mẻ hàng nguội', kind: 'momentary', color: 'blue' },
        { id: 'TestTSHH', label: 'Thử công tắc TSHH-102', kind: 'momentary', color: 'yellow' },
      ],
      faults: [
        { id: 'tcBreak', label: 'Đứt cặp nhiệt TT-101 (đọc 32767)' },
        { id: 'noisy', label: 'Nhiễu điện từ lớn trên dây cặp nhiệt' },
        { id: 'weak', label: 'Một nhánh dây đốt bị đứt (còn 60 % công suất)' },
        { id: 'ssrStuck', label: 'SSR TY-101 bị chập (luôn dẫn)' },
      ],
      panelDefaults: { Door: false, Charge: false, TestTSHH: false },
    });
    this.trend = new Trend([
      { id: 'T', label: 'Nhiệt độ lò', unit: '°C', color: '#e0662f', max: 800 },
      { id: 'SP', label: 'Điểm đặt', unit: '°C', color: '#7a8794', max: 800 },
      { id: 'PV', label: 'PV (PLC)', unit: '°C', color: '#2a86c9', max: 800 },
      { id: 'U', label: 'Công suất', unit: '%', color: '#3aa35b', max: 100 },
    ], { dtMs: 500, points: 600 });
    this.init();
  }

  init() {
    this.rand = rng(101);
    this.Th = AMB; this.Tc = AMB; this.Ts = AMB; this.Tm = AMB;
    this.delay = new DelayLine(DEAD, AMB, 10);
    this.u = 0; this.uF = 0; this.tripped = false; this.overTemp = false; this.energy = 0;
    this.ssr = new SwitchCounter(); this.doorWarned = false; this.doorHeatMs = 0;
    this.doorPos = 0; this.fanAng = 0;
    this.trend?.clear();
  }

  physics(dt) {
    const p = this.panel;
    // ---- cơ cấu chấp hành: SSR (đóng/cắt) hoặc thyristor (analog) — lấy giá trị lớn hơn ----
    const ssrOn = this.act('TY101') || (this.faults.ssrStuck && !this.panel.EStop);
    const ao = this.powerOk ? clamp((+this.outputs.TY101A || 0) / 27648, 0, 1) : 0;
    let u = Math.max(ssrOn ? 1 : 0, ao);
    if (this.tripped) u = 0;
    this.u = u;
    this.uF = lag(this.uF, u, dt, 4000);            // công suất trung bình (hiển thị)
    const pw = u * (this.faults.weak ? 0.6 : 1);
    this.energy += (pw * 12 * dt) / 3600000;          // kWh (12 kW định mức)
    this.ssr.step(this.time, ssrOn && !this.tripped);

    // ---- nhiệt động: dây đốt ↔ buồng lò ↔ môi trường ----
    const loss = 1 + (p.Door ? 2.2 : 0) + (this.act('FAN104') ? 1.2 : 0);
    const dTh = (G_HEAT * pw - (this.Th - this.Tc)) / TAU_H;
    const dTc = (3 * (this.Th - this.Tc) - loss * (this.Tc - AMB)) / TAU_C;
    this.Th += dTh * dt; this.Tc += dTc * dt;
    if (p.Charge && !this._charged) { this.Tc -= (this.Tc - AMB) * 0.25; this._charged = true; this.log('Nạp mẻ hàng nguội: nhiệt độ buồng lò giảm đột ngột (nhiễu tải)', 'info'); }
    if (!p.Charge) this._charged = false;

    // cửa nâng (≈ 3 s hết hành trình) và quạt K-104 (cho mô hình 3D)
    this.doorPos += Math.max(-dt / 3000, Math.min(dt / 3000, (p.Door ? 1 : 0) - this.doorPos));
    this.fanSpd = lag(this.fanSpd || 0, this.act('FAN104') ? 1 : 0, dt, 1500);
    this.fanAng = (this.fanAng + this.fanSpd * dt * 0.004) % 1;

    // Gia nhiệt khi cửa mở: lãng phí năng lượng, nguy hiểm cho người vận hành
    if (p.Door && u > 0.05) {
      this.doorHeatMs += dt;
      if (this.doorHeatMs > 1500 && !this.doorWarned) { this.doorWarned = true; this.stats.defects++; this.log('Dây đốt vẫn cấp điện khi cửa lò mở — nguy hiểm cho người vận hành (cần khóa liên động với ZSC-103)', 'warn'); }
    } else { this.doorHeatMs = 0; if (!p.Door) this.doorWarned = false; }

    // ---- bảo vệ quá nhiệt phần cứng ----
    if (this.Tc >= TRIP && !this.tripped) {
      this.tripped = true; this.stats.defects++; this.effect('smoke', 'chamber', 6000, 0.8);
      this.log('Cầu chì nhiệt phần cứng tác động ở 990 °C — PLC đã không cắt dây đốt khi TSHH-102 báo quá nhiệt', 'error');
    }
    if (this.tripped && p.Reset && this.Tc < 900) { this.tripped = false; this.log('Đã reset cầu chì nhiệt', 'info'); }
    if (this.Tc >= TSHH && !this.overTemp) { this.overTemp = true; this.log('TSHH-102: nhiệt độ lò vượt 950 °C', 'warn'); }
    if (this.Tc < TSHH - 20) this.overTemp = false;

    // ---- cảm biến: ống bảo vệ (quán tính) + trễ + nhiễu ----
    this.Ts = lag(this.Ts, this.Tc, dt, TAU_S);
    this.Tm = this.delay.step(dt, this.Ts);
    const sigma = this.faults.noisy ? 8 : 1.2;
    const meas = this.Tm + sigma * this.rand.gauss();
    this.inputs.TT101 = this.faults.tcBreak ? 32767 : toRaw(meas, T_LO, T_HI);
    this.inputs.TSHH102 = !(this.Tc >= TSHH || p.TestTSHH);
    this.inputs.ZSC103 = !p.Door;

    this.trend.step(dt, () => ({ T: this.Tc, SP: this.readPlc('"Ctrl".SP') ?? 0, PV: this.readPlc('"Ctrl".PV') ?? 0, U: this.uF * 100 }));
  }

  /** Đọc biến trong PLC (để vẽ xu hướng SP/PV); undefined nếu chưa có. */
  readPlc(op) { const v = this.plc?.read?.(op); return typeof v === 'number' && Number.isFinite(v) ? v : undefined; }

  fxState() { return this.Tc > 300 ? [{ id: 'heat', type: 'heat', at: 'chamber', intensity: Math.min(1, (this.Tc - 300) / 600), age: 0 }] : []; }

  visualParts() {
    const p = this.visualBase();
    p.door = this.doorPos;
    p.fan = this.fanAng;
    return p;
  }

  getVisual() {
    const v = super.getVisual();
    const sp = this.readPlc('"Ctrl".SP');
    v.displays = [
      { id: 'T', label: 'TT-101', value: Math.round(this.Tm), unit: '°C', digits: 4 },
      { id: 'SP', label: 'Điểm đặt', value: sp === undefined ? '----' : Math.round(sp), unit: '°C', digits: 4 },
      { id: 'U', label: 'Công suất', value: Math.round(this.uF * 100), unit: '%', digits: 3 },
      { id: 'N', label: 'Đóng/cắt SSR mỗi phút', value: this.ssr.perMin, unit: '', digits: 4 },
    ];
    v.outs.TY101 = this.u > 0.02;   // dây đốt phát sáng theo công suất thực (SSR hoặc thyristor)
    v.trend = this.trend.view();
    v.process = {
      T: this.Tc, Tm: this.Tm, Th: this.Th, u: this.u, uAvg: this.uF, door: !!this.panel.Door,
      fan: this.act('FAN104'), tripped: this.tripped, overTemp: this.overTemp, energy: this.energy,
      sp, pv: this.readPlc('"Ctrl".PV'), out: this.readPlc('"Ctrl".OUT'), switches: this.ssr.perMin,
      tcBreak: !!this.faults.tcBreak,
    };
    return v;
  }
}
