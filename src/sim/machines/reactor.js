// Ôn tập cuối kỳ EE3017 (đề 2222) — Bồn phản ứng R-101: giám sát mức (vòng 100), áp suất N2 điều khiển tầng
// PIC-101 → FIC-101A (nạp N2) / FIC-101B (xả VENT) (vòng 101), nhiệt độ TIC-102 với tấm gia nhiệt PWM (vòng 102).
// V-1 (nước nóng vào) và V-2 (ra hộ tiêu thụ) là van điều khiển thường đóng 4–20 mA, đặt tay từ giao diện.
//
// Mô hình (thời gian đã thu nhỏ cho phòng lab):
//   Mức:      dV/dt = Q1 − Q2;  Q1 = 240 L/min·x1;  Q2 = 240 L/min·x2·√((Pg + 0,2)/3,2)   (bồn 1 m³)
//   Áp suất:  lượng khí n (Nm³): dn/dt = (Fa − Fb − rò)/3600;  Pabs = 1,013·n / Vkhí;  Vkhí = 1 m³ − V_lỏng + 0,05
//             → mức dâng nén khí làm áp tăng (nhiễu cho vòng 101). Không nạp/xả: áp đứng yên = quá trình TÍCH PHÂN.
//   Nhiệt:    dT/dt = (Ta + K·u − T)/τ(V) + Q1/V·(T_nước − T);  K = 1 °C/%, τ = 60 s ở 50 % mức; trễ 2 s, tấm nhiệt lag 5 s
import { Machine, clamp } from '../kit.js';
import { Trend } from '../trend.js';
import { rng, lag, toRaw, DelayLine } from '../process.js';

const VT = 1.0;                 // m³ — thể tích bồn
const Q12 = 240;                // L/min — lưu lượng lớn nhất V-1 / V-2
const FA = 120, FB = 120;       // Nm³/h — lưu lượng lớn nhất FCV-101A (nguồn N2 8 bar) / FCV-101B (ở 3 bar)
const F_SPAN = 150;             // Nm³/h — dải đo FT-101A / FT-101B
const P_SPAN = 10;              // bar g — dải đo PT-101
const T_SPAN = 150;             // °C — dải đo TT-102
const PATM = 1.013;
const STROKE = 2000;            // ms — van điều khiển chạy hết hành trình
const TA = 30, KH = 1.0;        // °C môi trường, °C cho mỗi % PWM (xác lập)
const PSV = 8.0;                // bar g — van an toàn

/** Tiết diện tròn: tỉ lệ diện tích f = (θ − sin θ)/2π, θ = 2·acos(1 − 2h) → giải h theo f (chia đôi). */
function heightFrac(f) {
  f = clamp(f, 0, 1);
  let lo = 0, hi = 1;
  for (let i = 0; i < 24; i++) {
    const x = (lo + hi) / 2, th = 2 * Math.acos(1 - 2 * x);
    if ((th - Math.sin(th)) / (2 * Math.PI) < f) lo = x; else hi = x;
  }
  return (lo + hi) / 2;
}

export class Reactor extends Machine {
  constructor() {
    super({
      id: 'reactor',
      title: 'Bồn phản ứng R-101 — mức, áp suất N2, nhiệt độ',
      summary: 'Bồn phản ứng 1 m³ (đề thi EE3017 mã 2222). Vòng 100: LIT-100 giám sát mức. Vòng 101: PT-101 → PIC-101 (PD) điều khiển tầng hai bộ FIC-101A (P, nạp Nitrogen qua FCV-101A) và FIC-101B (P, xả ra VENT qua FCV-101B) — ngõ ra PIC < 0 nạp khí, > 0 xả khí. Vòng 102: TT-102 → TIC-102 (PD) → TCV-102 (PWM 0–100 %) cấp cho tấm gia nhiệt. Van V-1 (nước nóng vào) và V-2 (ra hộ tiêu thụ) thường đóng, 4–20 mA, đặt tay từ giao diện. Mọi bộ điều khiển lấy mẫu 100 ms.',
      labs: ['L31', 'L32', 'L33'],
      view: 'pid',
      ioMap: {
        inputs: [
          { addr: '%IW96', tag: 'LIT100', type: 'Int', desc: 'LIT-100 mức (SM 1231 AI ch0, 4–20 mA): 0..27648 = 0..100 %' },
          { addr: '%IW98', tag: 'PT101', type: 'Int', desc: 'PT-101 áp suất bồn (AI ch1, 4–20 mA): 0..27648 = 0..10 bar' },
          { addr: '%IW100', tag: 'TT102', type: 'Int', desc: 'TT-102 nhiệt độ (AI ch2, 4–20 mA): 0..27648 = 0..150 °C' },
          { addr: '%IW102', tag: 'FT101A', type: 'Int', desc: 'FT-101A lưu lượng N2 nạp (AI ch3, 4–20 mA): 0..27648 = 0..150 Nm³/h' },
          { addr: '%IW104', tag: 'FT101B', type: 'Int', desc: 'FT-101B lưu lượng khí xả VENT (AI ch4, 4–20 mA): 0..27648 = 0..150 Nm³/h' },
        ],
        outputs: [
          { addr: '%Q0.2', tag: 'H_LevelHi', desc: 'Đèn/còi báo mức cao LAH-100' },
          { addr: '%QW96', tag: 'FCV101A', type: 'Int', desc: 'FCV-101A van nạp N2 (SM 1232 AQ ch0, 4–20 mA): 0..27648 = 0..100 %' },
          { addr: '%QW98', tag: 'FCV101B', type: 'Int', desc: 'FCV-101B van xả VENT (AQ ch1, 4–20 mA): 0..27648 = 0..100 %' },
          { addr: '%QW100', tag: 'V1', type: 'Int', desc: 'V-1 van nước nóng vào, thường đóng (AQ ch2, 4–20 mA): 0..27648 = 0..100 %' },
          { addr: '%QW102', tag: 'V2', type: 'Int', desc: 'V-2 van ra hộ tiêu thụ, thường đóng (AQ ch3, 4–20 mA): 0..27648 = 0..100 %' },
          { addr: '%QW1000', tag: 'TCV102', type: 'Int', desc: 'TCV-102 độ rộng xung PWM1 (chân %Q0.4) cho tấm gia nhiệt: 0..100 = 0..100 %' },
        ],
      },
      buttons: [
        { id: 'ColdWater', label: 'Nước nóng nguội đi (70 → 40 °C)', kind: 'latching', color: 'blue' },
        { id: 'N2Low', label: 'Áp nguồn Nitrogen giảm 50 %', kind: 'latching', color: 'grey' },
        { id: 'GasLoad', label: 'Phản ứng sinh khí (+15 Nm³/h)', kind: 'latching', color: 'yellow' },
      ],
      faults: [
        { id: 'ttFail', label: 'Đứt dây TT-102 (AI báo 32767)' },
        { id: 'ptFail', label: 'Đứt dây PT-101 (AI báo 32767)' },
        { id: 'fcvAStuck', label: 'Van FCV-101A kẹt ở 0 %' },
        { id: 'heaterOpen', label: 'Tấm gia nhiệt đứt (không phát nhiệt)' },
      ],
      panelDefaults: { ColdWater: false, N2Low: false, GasLoad: false },
    });
    this.trend = new Trend([
      { id: 'L', label: 'Mức', unit: '%', color: '#2a86c9', max: 100 },
      { id: 'P', label: 'Áp suất ×10', unit: 'bar', color: '#7b52c7', max: 100 },
      { id: 'T', label: 'Nhiệt độ', unit: '°C', color: '#e0662f', max: 150 },
      { id: 'TSP', label: 'TIC SP', unit: '°C', color: '#b0761c', max: 150 },
      { id: 'H', label: 'PWM', unit: '%', color: '#3aa35b', max: 100 },
    ], { dtMs: 250, points: 720 });
    this.init();
  }

  init() {
    this.rand = rng(2222);
    this.vl = 0.5;                       // m³ chất lỏng
    this.n = (1.0 + PATM) * (VT - this.vl + 0.05) / PATM;   // khí ban đầu: 1,0 bar g
    this.T = 30; this.Tm = 30; this.heat = 0;
    this.heatDelay = new DelayLine(2000, 0, 50);
    this.x = { A: 0, B: 0, V1: 0, V2: 0 };
    this.fa = 0; this.fb = 0; this.fam = 0; this.fbm = 0; this.q1 = 0; this.q2 = 0;
    this.psvOpen = false; this.dryWarn = false; this.hotWarn = false; this.bothWarnAt = -1e9; this.bothMs = 0; this.overflow = false;
    this.trend?.clear();
  }

  get level() { return (this.vl / VT) * 100; }
  get vgas() { return VT - this.vl + 0.05; }
  get pg() { return (PATM * this.n) / this.vgas - PATM; }

  valve(key, tag, dt) {
    const ref = this.powerOk ? clamp((+this.outputs[tag] || 0) / 27648, 0, 1) : 0;   // mất nguồn 24 V → van thường đóng tự đóng
    this.x[key] += clamp(ref - this.x[key], -dt / STROKE, dt / STROKE);
    return this.x[key];
  }

  physics(dt) {
    const p = this.panel, s = dt / 1000;
    // ---- van ----
    const xa = this.faults.fcvAStuck ? (this.x.A = 0) : this.valve('A', 'FCV101A', dt);
    const xb = this.valve('B', 'FCV101B', dt), x1 = this.valve('V1', 'V1', dt), x2 = this.valve('V2', 'V2', dt);
    const pg = this.pg;
    // ---- lưu lượng khí ----
    const supply = (p.N2Low ? 0.5 : 1) * clamp((8.0 - pg) / 5.0, 0, 1);        // nguồn N2 8 bar g
    this.fa = lag(this.fa, FA * xa * Math.sqrt(supply), dt, 300);
    const dpv = Math.max(0, pg);
    this.fb = lag(this.fb, FB * xb * Math.sqrt((dpv * (dpv + 2 * PATM)) / (3 * (3 + 2 * PATM))), dt, 300);
    const leak = 0.6 * Math.sqrt(dpv);                                        // rò rỉ nhỏ (Nm³/h)
    const gen = p.GasLoad ? 15 : 0;
    this.psvOpen = pg > PSV || (this.psvOpen && pg > PSV - 0.3);
    const psv = this.psvOpen ? 400 : 0;
    if (xa > 0.05 && xb > 0.05) { this.bothMs += dt; if (this.bothMs > 3000 && this.time - this.bothWarnAt > 30000) { this.bothWarnAt = this.time; this.stats.defects++; this.log('FCV-101A và FCV-101B cùng mở — nạp N2 rồi xả thẳng ra VENT, lãng phí khí (cần phân dải split-range)', 'warn'); } }
    else this.bothMs = 0;
    // ---- chất lỏng ----
    this.q1 = Q12 * x1;                                                       // L/min
    this.q2 = this.vl > 0.01 ? Q12 * x2 * Math.sqrt(Math.max(0, pg + 0.2) / 3.2) : 0;
    const vl0 = this.vl;
    this.vl = clamp(this.vl + ((this.q1 - this.q2) / 60000) * s, 0, VT - 0.02);
    if (this.vl >= VT - 0.021 && this.q1 > this.q2) {
      if (!this.overflow) { this.overflow = true; this.stats.defects++; this.log('BỒN ĐẦY — chất lỏng tràn vào đường khí, PLC không khóa V-1 khi mức cao', 'error'); this.effect('steam', 'overflow', 3000, 0.8); }
    } else if (this.level < 95) this.overflow = false;
    // ---- khí (lượng khí n tính theo Nm³) ----
    this.n = Math.max(0.01, this.n + ((this.fa - this.fb - leak + gen - psv) / 3600) * s);
    if (this.psvOpen && !this._psvLog) { this._psvLog = true; this.stats.defects++; this.log(`Van an toàn PSV mở ở ${pg.toFixed(2)} bar — áp suất vượt ${PSV} bar`, 'error'); }
    if (!this.psvOpen) this._psvLog = false;
    // ---- nhiệt ----
    const duty = this.powerOk ? clamp(+this.outputs.TCV102 || 0, 0, 100) : 0;
    this.heat = lag(this.heat, this.faults.heaterOpen ? 0 : duty, dt, 5000);
    const hd = this.heatDelay.step(dt, this.heat);
    const tau = clamp(60 * (this.vl / 0.5), 12, 120);
    const tw = p.ColdWater ? 40 : 70;
    const dry = this.vl < 0.08;
    let dT = (TA + KH * hd * (dry ? 3 : 1) - this.T) / (dry ? 12 : tau);
    if (this.vl > 0.02) dT += ((this.q1 / 60000) / this.vl) * (tw - this.T);
    this.T += dT * s;
    if (dry && duty > 5) { if (!this.dryWarn) { this.dryWarn = true; this.stats.defects++; this.log('Tấm gia nhiệt chạy khi bồn gần cạn — quá nhiệt cục bộ (cần khóa TCV-102 khi mức thấp)', 'warn'); } }
    else if (this.level > 12) this.dryWarn = false;
    if (this.T > 120 && !this.hotWarn) { this.hotWarn = true; this.stats.defects++; this.log(`Nhiệt độ bồn ${this.T.toFixed(0)} °C — quá nhiệt`, 'error'); }
    if (this.T < 110) this.hotWarn = false;
    void vl0;
    // ---- cảm biến (4–20 mA → 0..27648) ----
    this.Tm = lag(this.Tm, this.T, dt, 1500);                                 // giếng nhiệt TT-102
    this.fam = lag(this.fam, this.fa, dt, 150); this.fbm = lag(this.fbm, this.fb, dt, 150);
    const lv = this.level + 0.25 * this.rand.gauss();
    this.inputs.LIT100 = toRaw(lv, 0, 100);
    this.inputs.PT101 = this.faults.ptFail ? 32767 : toRaw(pg + 0.004 * this.rand.gauss(), 0, P_SPAN);
    this.inputs.TT102 = this.faults.ttFail ? 32767 : toRaw(this.Tm + 0.08 * this.rand.gauss(), 0, T_SPAN);
    this.inputs.FT101A = toRaw(Math.max(0, this.fam + 0.6 * this.rand.gauss() * (this.fa > 0.5 ? 1 : 0.2)), 0, F_SPAN);
    this.inputs.FT101B = toRaw(Math.max(0, this.fbm + 0.6 * this.rand.gauss() * (this.fb > 0.5 ? 1 : 0.2)), 0, F_SPAN);
    this.trend.step(dt, () => ({ L: this.level, P: this.pg * 10, T: this.T, TSP: this.readPlc('"Ctrl".TSP') ?? this.extSP?.T ?? 0, H: duty }));
  }

  readPlc(op) { const v = this.plc?.read?.(op); return typeof v === 'number' && Number.isFinite(v) ? v : undefined; }

  visualParts() {
    const p = this.visualBase();
    p.liquid = heightFrac(this.level / 100);           // bồn nằm ngang: % thể tích → chiều cao / đường kính
    p.stem_FCV101A = this.x.A; p.stem_FCV101B = this.x.B; p.stem_V1 = this.x.V1; p.stem_V2 = this.x.V2;
    p.heatpad = clamp(this.heat / 100, 0, 1);
    return p;
  }

  getVisual() {
    const v = super.getVisual();
    v.displays = [
      { id: 'L', label: 'LIT-100', value: Math.round(this.level), unit: '%', digits: 3 },
      { id: 'P', label: 'PT-101', value: this.pg.toFixed(2), unit: 'bar', digits: 4 },
      { id: 'T', label: 'TT-102', value: this.Tm.toFixed(1), unit: '°C', digits: 4 },
      { id: 'H', label: 'TCV-102', value: Math.round(this.heat), unit: '%', digits: 3 },
    ];
    v.trend = this.trend.view();
    v.process = {
      level: this.level, p: this.pg, T: this.Tm, heat: this.heat, fa: this.fam, fb: this.fbm, q1: this.q1, q2: this.q2,
      xa: this.x.A, xb: this.x.B, x1: this.x.V1, x2: this.x.V2, psv: this.psvOpen, overflow: this.overflow, levelHi: !!this.outputs.H_LevelHi,
      cold: !!this.panel.ColdWater, n2low: !!this.panel.N2Low, gas: !!this.panel.GasLoad,
      psp: this.readPlc('"Ctrl".PSP') ?? this.extSP?.P, tsp: this.readPlc('"Ctrl".TSP') ?? this.extSP?.T, pout: this.readPlc('"Ctrl".POUT'),
    };
    return v;
  }
}
