// L27–L30 — Bồn chứa T-301: điều khiển MỨC (quá trình tích phân, chậm) và LƯU LƯỢNG (nhanh, nhiễu).
// Bơm cấp P-301 → đồng hồ lưu lượng FT-301 → van điều khiển FV-301 → bồn T-301 → bơm xả P-302 (lưu lượng cố định = tải).
// Đầu ra là bơm lưu lượng cố định nên bồn là khâu TÍCH PHÂN: dh/dt = (Q_vào − Q_ra)/A (không tự cân bằng).
import { Machine, clamp } from '../kit.js';
import { Trend } from '../trend.js';
import { rng, lag, toRaw, SwitchCounter } from '../process.js';

const H_MAX = 2000;            // mm — chiều cao bồn = dải đo LT-301
const F_MAX = 200;             // L/min — dải đo FT-301
const Q_MAX = 180;             // L/min — lưu lượng lớn nhất khi van mở 100 %
const AREA = 0.1;              // m² — tiết diện bồn (đã thu nhỏ thời gian: 100 L/min ≈ 16,7 mm/s)
const STROKE = 4000;           // ms — van FV-301 chạy hết hành trình 0 → 100 %
const LSL = 200, LSH = 1600, LSHH = 1850;
const D_BASE = 60, D_EXTRA = 40;   // L/min — tải xả P-302 và hộ tiêu thụ thêm XV-303

export class Tank extends Machine {
  constructor() {
    super({
      id: 'tank',
      title: 'Bồn chứa — điều khiển mức và lưu lượng',
      summary: 'Bơm cấp P-301 đưa nước qua đồng hồ lưu lượng FT-301 (0–200 L/min) và van điều khiển FV-301 vào bồn T-301 (cao 2 m). Bơm xả P-302 rút nước với lưu lượng cố định (tải), van XV-303 thêm hộ tiêu thụ. Cảm biến mức LT-301 (0–2000 mm), công tắc mức LSL-301, LSH-301, LSHH-301. Mức là quá trình tích phân chậm; lưu lượng là quá trình nhanh, nhiễu.',
      labs: ['L27', 'L28', 'L29', 'L30'],
      view: 'pid',
      ioMap: {
        inputs: [
          { addr: '%I0.5', tag: 'LSL301', desc: 'LSL-301 công tắc mức thấp 200 mm (1 = nước ngập công tắc)' },
          { addr: '%I0.6', tag: 'LSH301', desc: 'LSH-301 công tắc mức cao 1600 mm (1 = nước ngập công tắc)' },
          { addr: '%I0.7', tag: 'LSHH301', desc: 'LSHH-301 công tắc mức rất cao 1850 mm (NC — 1 = bình thường, 0 = sắp tràn)' },
          { addr: '%I1.0', tag: 'P301_Fb', desc: 'Bơm cấp P-301 đang chạy (tiếp điểm phụ contactor)' },
          { addr: '%IW64', tag: 'LT301', type: 'Int', desc: 'LT-301 mức nước: 0..27648 = 0..2000 mm' },
          { addr: '%IW66', tag: 'FT301', type: 'Int', desc: 'FT-301 lưu lượng vào bồn: 0..27648 = 0..200 L/min' },
          { addr: '%IW68', tag: 'ZT301', type: 'Int', desc: 'ZT-301 vị trí thực của van FV-301: 0..27648 = 0..100 %' },
        ],
        outputs: [
          { addr: '%Q0.2', tag: 'P301', desc: 'Contactor bơm cấp P-301' },
          { addr: '%Q0.3', tag: 'H_Level', desc: 'Đèn báo mức đạt (vàng)' },
          { addr: '%QW80', tag: 'FV301', type: 'Int', desc: 'FV-301 độ mở đặt van điều khiển: 0..27648 = 0..100 %' },
        ],
      },
      buttons: [
        { id: 'Drain', label: 'Bơm xả P-302 (tải 60 L/min)', kind: 'latching', color: 'grey' },
        { id: 'Demand', label: 'Mở XV-303 (thêm 40 L/min)', kind: 'latching', color: 'blue' },
        { id: 'SupplyDrop', label: 'Giảm áp nguồn cấp (nhiễu lưu lượng)', kind: 'latching', color: 'grey' },
        { id: 'TestLSHH', label: 'Thử công tắc LSHH-301', kind: 'momentary', color: 'yellow' },
      ],
      faults: [
        { id: 'stiction', label: 'Van FV-301 bị kẹt dính (vùng chết 4 %)' },
        { id: 'ltNoisy', label: 'Mặt nước dao động mạnh — LT-301 nhiễu lớn' },
        { id: 'ftFail', label: 'Đồng hồ FT-301 hỏng (đọc 0)' },
        { id: 'pumpTrip', label: 'Bơm P-301 nhảy rơ-le nhiệt' },
      ],
      panelDefaults: { Drain: true, Demand: false, SupplyDrop: false, TestLSHH: false },
    });
    this.trend = new Trend([
      { id: 'L', label: 'Mức', unit: 'mm', color: '#2a86c9', max: 2000 },
      { id: 'SP', label: 'Điểm đặt', unit: '', color: '#7a8794', max: 2000 },
      { id: 'F', label: 'Lưu lượng', unit: 'L/min', color: '#e0662f', max: 200 },
      { id: 'FSP', label: 'Lưu lượng đặt', unit: 'L/min', color: '#b0761c', max: 200 },
      { id: 'V', label: 'Độ mở van', unit: '%', color: '#3aa35b', max: 100 },
    ], { dtMs: 200, points: 600 });
    this.init();
  }

  init() {
    this.rand = rng(303);
    this.h = 600; this.x = 0; this.xc = 0; this.q = 0; this.qm = 0; this.pumpSpd = 0;
    this.slosh = 0; this.pumpAng = 0; this.drainAng = 0;
    this.overflow = false; this.deadWarn = false; this.deadMs = 0; this.dryWarn = false;
    this.starts = new SwitchCounter(); this.shortWarnAt = -1e9;
    this.trend?.clear();
  }

  physics(dt) {
    const p = this.panel;
    // ---- bơm cấp P-301 ----
    const run = this.act('P301') && !this.faults.pumpTrip;
    this.pumpSpd = lag(this.pumpSpd, run ? 1 : 0, dt, 600);
    const n = this.starts.step(this.time, run);
    if (n > 10 && this.time - this.shortWarnAt > 60000) { this.shortWarnAt = this.time; this.stats.defects++; this.log(`Bơm P-301 khởi động ${n} lần trong 1 phút — đóng cắt quá dày (cần vùng trễ)`, 'warn'); }
    // ---- van FV-301: bộ chấp hành chạy hết hành trình trong 4 s, có thể kẹt dính ----
    const ref = this.powerOk ? clamp((+this.outputs.FV301 || 0) / 27648, 0, 1) : 0;
    if (this.faults.stiction) { if (Math.abs(ref - this.xc) > 0.04) this.xc = ref; }   // chỉ nhích khi lệch > vùng chết
    else this.xc = ref;
    this.x += clamp(this.xc - this.x, -dt / STROKE, dt / STROKE);
    // ---- lưu lượng vào: đặc tính van + áp nguồn ----
    const head = p.SupplyDrop ? 0.65 : 1;
    const qTarget = Q_MAX * this.pumpSpd * head * Math.pow(this.x, 1.3);
    this.q = lag(this.q, qTarget, dt, 300);
    // bơm chạy khi van gần đóng: chạy "tắc đầu đẩy", nóng bơm
    if (run && this.x < 0.05) { this.deadMs += dt; if (this.deadMs > 5000 && !this.deadWarn) { this.deadWarn = true; this.stats.defects++; this.log('Bơm P-301 chạy khi van FV-301 đóng — bơm quay "tắc đầu đẩy", nóng và hỏng phớt', 'warn'); } }
    else { this.deadMs = 0; if (!run) this.deadWarn = false; }
    // ---- lưu lượng ra: bơm xả P-302 (lưu lượng cố định) + XV-303 ----
    const qOut = this.h > 20 ? (p.Drain ? D_BASE : 0) + (p.Demand ? D_EXTRA : 0) : 0;
    if (this.h <= 20 && p.Drain && !this.dryWarn) { this.dryWarn = true; this.stats.defects++; this.log('Bồn cạn — bơm xả P-302 chạy khô', 'warn'); }
    if (this.h > 100) this.dryWarn = false;
    // ---- cân bằng thể tích: A·dh/dt = Q_vào − Q_ra (L/min → mm/s: ×1/60000 m³/s ÷ A ×1000) ----
    this.h += ((this.q - qOut) / 60000 / AREA) * 1000 * (dt / 1000);
    if (this.h >= H_MAX) {
      this.h = H_MAX;
      if (!this.overflow) { this.overflow = true; this.stats.defects++; this.effect('steam', 'overflow', 3000, 0.8); this.log('TRÀN BỒN T-301 — PLC không dừng cấp nước khi LSHH-301 tác động', 'error'); }
    }
    if (this.h < H_MAX - 100) this.overflow = false;
    this.h = Math.max(0, this.h);
    // ---- cảm biến ----
    this.slosh += (dt / 1000) * 2 * Math.PI * 0.6;
    const wave = (this.faults.ltNoisy ? 40 : 6) * (0.3 + this.q / Q_MAX) * Math.sin(this.slosh);
    const ltm = this.h + wave + (this.faults.ltNoisy ? 15 : 3) * this.rand.gauss();
    this.qm = lag(this.qm, this.q, dt, 100);
    const ftm = this.qm + 2.5 * this.rand.gauss() * (this.q > 1 ? 1 : 0.2);
    this.inputs.LT301 = toRaw(ltm, 0, H_MAX);
    this.inputs.FT301 = this.faults.ftFail ? 0 : toRaw(Math.max(0, ftm), 0, F_MAX);
    this.inputs.ZT301 = Math.round(this.x * 27648);
    this.inputs.LSL301 = this.h >= LSL;
    this.inputs.LSH301 = this.h >= LSH;
    this.inputs.LSHH301 = !(this.h >= LSHH || p.TestLSHH);
    this.inputs.P301_Fb = run;
    // ---- hiển thị ----
    this.pumpAng = (this.pumpAng + this.pumpSpd * dt * 0.004) % 1;
    if (qOut > 0) this.drainAng = (this.drainAng + dt * 0.003) % 1;
    this.trend.step(dt, () => ({ L: this.h, SP: this.readPlc('"Ctrl".SP') ?? 0, F: this.q, FSP: this.readPlc('"Ctrl".FSP') ?? 0, V: this.x * 100 }));
  }

  readPlc(op) { const v = this.plc?.read?.(op); return typeof v === 'number' && Number.isFinite(v) ? v : undefined; }

  visualParts() {
    const p = this.visualBase();
    p.liquid = this.h / H_MAX;
    p.pump1 = this.pumpAng;
    p.pump2 = this.drainAng;
    p.stem_FV301 = this.x;
    return p;
  }

  getVisual() {
    const v = super.getVisual();
    const sp = this.readPlc('"Ctrl".SP') ?? this.readPlc('"Ctrl".FSP');
    v.displays = [
      { id: 'L', label: 'LT-301', value: Math.round(this.h), unit: 'mm', digits: 4 },
      { id: 'SP', label: 'Điểm đặt', value: sp === undefined ? '----' : Math.round(sp), unit: '', digits: 4 },
      { id: 'F', label: 'FT-301', value: Math.round(this.qm), unit: 'L/min', digits: 3 },
      { id: 'V', label: 'Độ mở van', value: Math.round(this.x * 100), unit: '%', digits: 3 },
    ];
    v.trend = this.trend.view();
    v.process = {
      h: this.h, q: this.qm, x: this.x, pump: this.pumpSpd > 0.5, drain: !!this.panel.Drain, demand: !!this.panel.Demand,
      supplyDrop: !!this.panel.SupplyDrop, overflow: this.overflow, starts: this.starts.perMin,
      lsl: this.inputs.LSL301, lsh: this.inputs.LSH301, lshh: !this.inputs.LSHH301,
      sp, pv: this.readPlc('"Ctrl".PV'), out: this.readPlc('"Ctrl".OUT'), fsp: this.readPlc('"Ctrl".FSP'), fpv: this.readPlc('"Ctrl".FPV'),
    };
    return v;
  }
}
