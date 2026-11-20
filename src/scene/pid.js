// Sơ đồ P&ID động (ký hiệu ISA-5.1) cho các hệ điều khiển quá trình: lò điện trở, trạm khí nén.
// Cùng giao diện với MachineViewer / Fallback2D: setSource, load, highlight, setButtonHandler, applyTheme, dispose.
// Bong bóng thiết bị đo bấm được → chỉ I/O tương ứng (onPick); van tay / cửa lò bấm được → nút trên máy.
import { svg } from '../app/dom.js';
import { t } from '../app/i18n.js';

const fmt = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v.toFixed(d) : '—');
const lerp = (a, b, k) => a + (b - a) * k;
/** Màu buồng lò theo nhiệt độ: xám → đỏ sẫm → cam → vàng. */
function heatColor(T) {
  const stops = [[25, [96, 104, 112]], [300, [120, 40, 30]], [550, [200, 70, 20]], [800, [245, 150, 40]], [1000, [255, 225, 120]]];
  let i = 0; while (i < stops.length - 2 && T > stops[i + 1][0]) i++;
  const [t0, c0] = stops[i], [t1, c1] = stops[i + 1];
  const k = Math.max(0, Math.min(1, (T - t0) / (t1 - t0)));
  return `rgb(${c0.map((c, j) => Math.round(lerp(c, c1[j], k))).join(',')})`;
}

/* ---------- ký hiệu ---------- */
/** Bong bóng thiết bị ISA: loc 'field' (tròn), 'plc' (tròn trong vuông — chức năng trong PLC/DCS), 'panel' (tròn có vạch ngang). */
function bubble(x, y, code, num, loc = 'field') {
  const g = svg('g', { class: 'pid-bubble', transform: `translate(${x} ${y})` });
  if (loc === 'plc') g.append(svg('rect', { x: -27, y: -27, width: 54, height: 54, class: 'pid-sym' }));
  g.append(svg('circle', { r: 24, class: 'pid-sym pid-fill' }));
  if (loc === 'plc' || loc === 'panel') g.append(svg('line', { x1: -24, y1: 0, x2: 24, y2: 0, class: 'pid-sym' }));
  g.append(svg('text', { y: -6, class: 'pid-code' }, code), svg('text', { y: 15, class: 'pid-num' }, num));
  return g;
}
const line = (pts, cls = 'pid-proc') => svg('polyline', { points: pts.map((p) => p.join(',')).join(' '), class: cls });
const text = (x, y, s, cls = 'pid-label', anchor = 'middle') => svg('text', { x, y, class: cls, 'text-anchor': anchor }, s);
/** Van cổng (bowtie) nằm ngang, tâm (x,y). */
function valve(x, y, vertical = false) {
  const g = svg('g', { class: 'pid-valve', transform: `translate(${x} ${y}) rotate(${vertical ? 90 : 0})` });
  g.append(svg('path', { d: 'M-14,-9 L14,9 L14,-9 L-14,9 Z', class: 'pid-sym pid-fill' }));
  return g;
}
const value = (x, y, anchor = 'start') => svg('text', { x, y, class: 'pid-value', 'text-anchor': anchor });
function interlock(x, y) {
  const g = svg('g', { transform: `translate(${x} ${y})` });
  g.append(svg('path', { d: 'M0,-20 L20,0 L0,20 L-20,0 Z', class: 'pid-sym pid-fill' }), svg('text', { y: 5, class: 'pid-code' }, 'I'));
  return g;
}
function legend(x, y) {
  const g = svg('g', { class: 'pid-legend', transform: `translate(${x} ${y})` });
  g.append(
    line([[0, 0], [34, 0]]), text(42, 4, t('pid.lgProcess'), 'pid-small', 'start'),
    line([[0, 18], [34, 18]], 'pid-elec'), text(42, 22, t('pid.lgElec'), 'pid-small', 'start'),
    line([[0, 36], [34, 36]], 'pid-data'), svg('circle', { cx: 11, cy: 36, r: 3, class: 'pid-sym pid-fill' }), svg('circle', { cx: 23, cy: 36, r: 3, class: 'pid-sym pid-fill' }),
    text(42, 40, t('pid.lgData'), 'pid-small', 'start'),
  );
  return g;
}

/* ---------- bản vẽ từng hệ ---------- */
const BUILD = {
  furnace(v) {
    const R = {};
    const root = svg('g');
    // lò
    root.append(svg('rect', { x: 318, y: 138, width: 324, height: 294, rx: 6, class: 'pid-refr' }));
    R.chamber = svg('rect', { x: 340, y: 160, width: 280, height: 250, rx: 3, class: 'pid-chamber' });
    root.append(R.chamber);
    // dây đốt EH-101 (zigzag)
    let d = 'M352,388'; for (let i = 0; i < 16; i++) d += ` L${360 + i * 16},${i % 2 ? 388 : 372}`;
    R.coil = svg('path', { d, class: 'pid-coil' });
    root.append(R.coil, text(480, 404, 'EH-101', 'pid-inner'));
    R.temp = text(480, 270, '', 'pid-big');
    root.append(R.temp, text(480, 296, t('pid.chamberT'), 'pid-inner'));
    root.append(text(480, 456, 'F-101 · ' + t('pid.furnace'), 'pid-title'));
    // cửa lò (bên phải)
    R.door = svg('g', { class: 'pid-door pid-click', 'data-btn': 'Door' });
    R.doorPanel = svg('rect', { x: 642, y: 205, width: 12, height: 160, class: 'pid-sym pid-fill' });
    R.door.append(R.doorPanel, svg('rect', { x: 638, y: 200, width: 40, height: 170, class: 'pid-hit' }));
    root.append(R.door);
    // ZSC-103
    root.append(line([[654, 230], [740, 230]], 'pid-proc thin'));
    R.ZSC103 = bubble(764, 230, 'ZSC', '103'); root.append(R.ZSC103);
    R.vZ = value(794, 235); root.append(R.vZ);
    // quạt K-104 trên nóc
    root.append(line([[480, 138], [480, 104]], 'pid-proc thin'));
    R.FAN104 = svg('g', { transform: 'translate(480 80)', class: 'pid-fan' });
    R.fanBlades = svg('g');
    for (let k = 0; k < 3; k++) R.fanBlades.append(svg('path', { d: 'M0,0 C6,-8 6,-16 0,-20 C-6,-16 -6,-8 0,0', class: 'pid-blade', transform: `rotate(${k * 120})` }));
    R.FAN104.append(svg('circle', { r: 24, class: 'pid-sym pid-fill' }), R.fanBlades);
    root.append(R.FAN104, text(520, 76, 'K-104', 'pid-tagtxt', 'start'), text(520, 92, t('pid.fan'), 'pid-small', 'start'));
    // TT-101 → TIC-101
    root.append(line([[340, 262], [250, 262]], 'pid-proc thin'), svg('rect', { x: 330, y: 258, width: 40, height: 8, class: 'pid-sym pid-fill' }));
    R.TT101 = bubble(226, 262, 'TT', '101'); root.append(R.TT101);
    R.vTT = value(226, 306, 'middle'); root.append(R.vTT);
    root.append(line([[226, 238], [226, 150]], 'pid-elec'));
    R.TIC101 = bubble(226, 122, 'TIC', '101', 'plc'); root.append(R.TIC101);
    R.vTIC = value(262, 112); R.vTIC2 = value(262, 132); root.append(R.vTIC, R.vTIC2);
    // TIC-101 → TY-101 → dây đốt
    root.append(line([[199, 122], [120, 122], [120, 398], [202, 398]], 'pid-data'));
    R.TY101 = bubble(226, 398, 'TY', '101'); root.append(R.TY101);
    R.vTY = value(226, 444, 'middle'); root.append(R.vTY);
    root.append(line([[250, 398], [352, 388]], 'pid-elec'));
    root.append(line([[226, 422], [226, 486], [120, 486]], 'pid-power'), text(112, 490, t('pid.mains'), 'pid-small', 'end'));
    // TSHH-102 + liên động
    root.append(line([[600, 160], [600, 112], [690, 112]], 'pid-proc thin'));
    R.TSHH102 = bubble(714, 112, 'TSHH', '102'); root.append(R.TSHH102);
    R.vTS = value(744, 90); root.append(R.vTS);
    root.append(line([[738, 112], [830, 112]], 'pid-elec'), interlock(852, 112), line([[852, 132], [852, 520], [226, 520], [226, 486]], 'pid-elec'));
    root.append(text(864, 160, t('pid.ilHeat'), 'pid-small', 'start'));
    root.append(legend(24, 30));
    v.append(root);
    return R;
  },
  tank(v) {
    const R = {};
    const root = svg('g');
    const pump = (x, y) => { const g = svg('g', { transform: `translate(${x} ${y})` }); g.append(svg('circle', { r: 26, class: 'pid-sym pid-fill' }), svg('path', { d: 'M-14,-14 L18,0 L-14,14', class: 'pid-sym' })); return g; };
    // nguồn → P-301 → FT-301 → FV-301 → bồn
    root.append(text(48, 404, t('pid.supply'), 'pid-small'), line([[24, 420], [104, 420]], 'pid-proc'));
    R.P301 = pump(130, 420); root.append(R.P301, text(130, 466, 'P-301', 'pid-tagtxt'));
    R.vP1 = value(130, 486, 'middle'); root.append(R.vP1);
    R.supAlarm = text(130, 380, '', 'pid-alarm'); root.append(R.supAlarm);
    root.append(line([[156, 420], [450, 420], [450, 95], [600, 95], [600, 120]], 'pid-proc'));
    R.flowIn = line([[156, 420], [450, 420], [450, 95], [600, 95], [600, 120]], 'pid-flow'); root.append(R.flowIn);
    root.append(svg('rect', { x: 232, y: 410, width: 36, height: 20, class: 'pid-sym pid-fill' }), text(250, 424, 'FE', 'pid-small'));
    root.append(line([[250, 410], [250, 384]], 'pid-proc thin'));
    R.FT301 = bubble(250, 360, 'FT', '301'); root.append(R.FT301);
    R.vFT = value(280, 372); root.append(R.vFT);
    root.append(line([[250, 336], [250, 287]], 'pid-elec'));
    R.FIC301 = bubble(250, 260, 'FIC', '301', 'plc'); root.append(R.FIC301);
    R.vFIC = value(214, 250, 'end'); R.vFIC2 = value(214, 270, 'end'); root.append(R.vFIC, R.vFIC2);
    root.append(line([[277, 260], [380, 260], [380, 366]], 'pid-data'));
    R.vFV = value(380, 470, 'middle');
    root.append(valve(380, 420), line([[380, 411], [380, 384]], 'pid-proc thin'), svg('path', { d: 'M362,384 A18,18 0 0 1 398,384 Z', class: 'pid-sym pid-fill' }));
    root.append(text(380, 452, 'FV-301', 'pid-tagtxt'), R.vFV);
    // bồn T-301
    root.append(svg('rect', { x: 540, y: 120, width: 220, height: 360, rx: 10, class: 'pid-vessel' }));
    R.water = svg('rect', { x: 543, y: 300, width: 214, height: 177, rx: 6, class: 'pid-water' }); root.append(R.water);
    R.vL = text(650, 300, '', 'pid-big'); root.append(R.vL, text(650, 322, 'mm', 'pid-small'));
    root.append(text(650, 500, 'T-301 · ' + t('pid.tank'), 'pid-title'));
    // công tắc mức (vách trái)
    const yH = (mm) => 478 - (mm / 2000) * 355;
    for (const [tag, code, mm] of [['LSHH301', 'LSHH', 1850], ['LSH301', 'LSH', 1600], ['LSL301', 'LSL', 200]]) {
      const y = yH(mm);
      root.append(line([[520, y], [540, y]], 'pid-proc thin'));
      R[tag] = bubble(500, y, code, '301'); R[tag].setAttribute('transform', `translate(500 ${y}) scale(0.8)`); root.append(R[tag]);
    }
    // LT-301 → LIC-301 → (tầng) FIC-301
    root.append(line([[760, 150], [816, 150]], 'pid-proc thin'));
    R.LT301 = bubble(840, 150, 'LT', '301'); root.append(R.LT301);
    R.vLT = value(840, 194, 'middle'); root.append(R.vLT);
    root.append(line([[840, 126], [840, 87]], 'pid-elec'));
    R.LIC301 = bubble(840, 60, 'LIC', '301', 'plc'); root.append(R.LIC301);
    R.vLIC = value(806, 26, 'end'); R.vLIC2 = value(806, 44, 'end'); root.append(R.vLIC, R.vLIC2);
    root.append(line([[813, 60], [250, 60], [250, 233]], 'pid-data'), text(420, 78, t('pid.cascade'), 'pid-small'));
    // ra: P-302 (tải) và XV-303
    root.append(line([[650, 480], [650, 515], [734, 515]], 'pid-proc'));
    R.P302 = svg('g', { class: 'pid-click', 'data-btn': 'Drain' });
    R.P302.append(pump(760, 515), svg('rect', { x: 730, y: 486, width: 60, height: 58, class: 'pid-hit' }));
    root.append(R.P302, text(790, 543, 'P-302 · ' + t('pid.drain'), 'pid-tagtxt', 'start'));
    root.append(line([[786, 515], [930, 515]], 'pid-proc'), svg('path', { d: 'M930,507 L946,515 L930,523 Z', class: 'pid-sym pid-fill' }));
    R.flowOut = line([[650, 480], [650, 515], [930, 515]], 'pid-flow'); root.append(R.flowOut);
    root.append(line([[760, 455], [930, 455]], 'pid-proc'), svg('path', { d: 'M930,447 L946,455 L930,463 Z', class: 'pid-sym pid-fill' }));
    R.XV303 = svg('g', { class: 'pid-click', 'data-btn': 'Demand' });
    R.xvBody = valve(860, 455);
    R.XV303.append(R.xvBody, svg('rect', { x: 852, y: 422, width: 16, height: 14, class: 'pid-sym pid-fill' }), line([[860, 436], [860, 446]], 'pid-proc thin'), svg('rect', { x: 836, y: 416, width: 48, height: 52, class: 'pid-hit' }));
    root.append(R.XV303, text(860, 410, 'XV-303', 'pid-tagtxt'), text(944, 440, t('pid.extra'), 'pid-small', 'end'));
    R.overflow = text(650, 112, '', 'pid-alarm'); root.append(R.overflow);
    root.append(legend(24, 30));
    v.append(root);
    return R;
  },
  pressure(v) {
    const R = {};
    const root = svg('g');
    // lọc gió → máy nén K-201
    root.append(text(48, 352, t('pid.intake'), 'pid-small'), line([[28, 372], [70, 372]], 'pid-proc'));
    root.append(svg('rect', { x: 70, y: 358, width: 26, height: 28, class: 'pid-sym pid-fill' }), line([[70, 358], [96, 386]], 'pid-proc thin'), line([[96, 372], [128, 372]], 'pid-proc'));
    R.K201 = svg('g', { transform: 'translate(160 372)' });
    R.K201.append(svg('circle', { r: 32, class: 'pid-sym pid-fill' }), line([[-22, -24], [26, -12]], 'pid-sym'), line([[-22, 24], [26, 12]], 'pid-sym'));
    R.rotor = svg('g'); R.rotor.append(svg('path', { d: 'M-10,0 L10,0 M0,-10 L0,10', class: 'pid-sym' })); R.K201.append(R.rotor);
    root.append(R.K201, text(160, 326, 'K-201', 'pid-tagtxt'));
    // động cơ M + biến tần SC-201
    root.append(line([[160, 404], [160, 438]], 'pid-proc thin'));
    root.append(svg('circle', { cx: 160, cy: 462, r: 22, class: 'pid-sym pid-fill' }), text(160, 468, 'M', 'pid-code'));
    root.append(line([[182, 462], [250, 462]], 'pid-elec'));
    R.SC201 = bubble(274, 462, 'SC', '201'); root.append(R.SC201);
    R.vSC = value(304, 498); root.append(R.vSC);
    // ống đẩy → van một chiều → V-201
    root.append(line([[192, 372], [330, 372]], 'pid-proc'));
    root.append(svg('path', { d: 'M236,360 L236,384 M236,372 L258,360 L258,384 Z', class: 'pid-sym pid-fill' }));
    R.flowIn = line([[192, 372], [330, 372]], 'pid-flow'); root.append(R.flowIn);
    // bình đệm V-201 (đứng)
    R.v201 = svg('rect', { x: 330, y: 250, width: 70, height: 190, rx: 35, class: 'pid-vessel' });
    R.v201fill = svg('rect', { x: 333, y: 253, width: 64, height: 184, rx: 32, class: 'pid-gas' });
    root.append(R.v201, R.v201fill, text(365, 462, 'V-201', 'pid-tagtxt'));
    R.vP = text(365, 350, '', 'pid-big'); root.append(R.vP, text(365, 372, 'bar', 'pid-small'));
    // PT-201 → PIC-201 → SC-201
    root.append(line([[352, 250], [352, 192]], 'pid-proc thin'));
    R.PT201 = bubble(352, 168, 'PT', '201'); root.append(R.PT201);
    R.vPT = value(320, 172, 'end'); root.append(R.vPT);
    root.append(line([[352, 144], [352, 92], [250, 92]], 'pid-elec'));
    R.PIC201 = bubble(226, 92, 'PIC', '201', 'plc'); root.append(R.PIC201);
    R.vPIC = value(150, 70, 'end'); R.vPIC2 = value(150, 90, 'end'); root.append(R.vPIC, R.vPIC2);
    root.append(line([[226, 116], [226, 300], [274, 300], [274, 438]], 'pid-data'));
    // PSHH-203 + liên động
    root.append(line([[396, 280], [500, 214]], 'pid-proc thin'));
    R.PSHH203 = bubble(520, 200, 'PSHH', '203'); root.append(R.PSHH203);
    R.vPS = value(548, 178); root.append(R.vPS);
    root.append(line([[544, 200], [596, 200]], 'pid-elec'), interlock(616, 200), line([[616, 220], [616, 530], [274, 530], [274, 486]], 'pid-elec'));
    root.append(text(628, 240, t('pid.ilComp'), 'pid-small', 'start'));
    // PSV-204
    root.append(line([[378, 254], [378, 214], [400, 214]], 'pid-proc thin'));
    R.PSV = svg('g', { transform: 'translate(410 150)' });
    R.PSV.append(svg('path', { d: 'M-12,64 L0,46 L12,64 Z M-10,40 L10,52 L10,40 L-10,52 Z', class: 'pid-sym pid-fill' }));
    R.psvText = text(436, 206, 'PSV-204', 'pid-tagtxt', 'start');
    root.append(text(436, 222, '9,5 bar', 'pid-small', 'start'));
    R.vent = text(410, 180, '', 'pid-alarm');
    root.append(R.PSV, R.psvText, R.vent);
    // ống góp ra → hộ tiêu thụ
    root.append(line([[400, 330], [900, 330]], 'pid-proc'));
    R.flowOut = line([[400, 330], [900, 330]], 'pid-flow'); root.append(R.flowOut);
    root.append(valve(820, 330), text(820, 352, 'HV-205', 'pid-tagtxt'), text(916, 318, t('pid.users'), 'pid-small', 'end'));
    root.append(svg('path', { d: 'M900,322 L916,330 L900,338 Z', class: 'pid-sym pid-fill' }));
    // XV-206 (tiêu thụ thêm)
    root.append(line([[720, 330], [720, 262], [900, 262]], 'pid-proc'));
    R.XV206 = svg('g', { class: 'pid-click', 'data-btn': 'Demand' });
    R.xvBody = valve(800, 262);
    R.XV206.append(R.xvBody, svg('rect', { x: 792, y: 228, width: 16, height: 14, class: 'pid-sym pid-fill' }), line([[800, 242], [800, 253]], 'pid-proc thin'), svg('rect', { x: 776, y: 222, width: 48, height: 52, class: 'pid-hit' }));
    root.append(R.XV206, text(800, 214, 'XV-206', 'pid-tagtxt'), text(916, 250, t('pid.extra'), 'pid-small', 'end'));
    root.append(svg('path', { d: 'M900,254 L916,262 L900,270 Z', class: 'pid-sym pid-fill' }));
    // HV-202 → bình chứa lớn V-202
    root.append(line([[640, 330], [640, 444]], 'pid-proc'));
    R.HV202 = svg('g', { class: 'pid-click', 'data-btn': 'Receiver' });
    R.hvBody = valve(640, 392, true);
    R.HV202.append(R.hvBody, svg('rect', { x: 620, y: 370, width: 40, height: 44, class: 'pid-hit' }));
    root.append(R.HV202, text(662, 396, 'HV-202', 'pid-tagtxt', 'start'));
    R.hvState = text(662, 412, '', 'pid-small', 'start'); root.append(R.hvState);
    R.v202 = svg('rect', { x: 600, y: 444, width: 280, height: 66, rx: 33, class: 'pid-vessel' });
    R.v202fill = svg('rect', { x: 603, y: 447, width: 274, height: 60, rx: 30, class: 'pid-gas' });
    root.append(R.v202, R.v202fill, text(740, 482, 'V-202 · ' + t('pid.receiver'), 'pid-tagtxt'));
    root.append(legend(24, 498));
    v.append(root);
    return R;
  },
};

/* Tag I/O → phần tử trên bản vẽ */
const TAG_EL = {
  tank: { LT301: 'LT301', FT301: 'FT301', FV301: 'vFV', ZT301: 'vFV', P301: 'P301', P301_Fb: 'P301', LSL301: 'LSL301', LSH301: 'LSH301', LSHH301: 'LSHH301', Drain: 'P302', Demand: 'XV303', TestLSHH: 'LSHH301', SupplyDrop: 'P301' },
  furnace: { TT101: 'TT101', TSHH102: 'TSHH102', ZSC103: 'ZSC103', TY101: 'TY101', TY101A: 'TY101', FAN104: 'FAN104', Door: 'door', TestTSHH: 'TSHH102' },
  pressure: { PT201: 'PT201', PSHH203: 'PSHH203', M1_Run: 'SC201', SC201: 'SC201', SI201: 'SC201', M1_Fb: 'SC201', Receiver: 'HV202', Demand: 'XV206', TestPSHH: 'PSHH203' },
};
const PICK = { TT101: 'TT101', TIC101: 'TY101', TY101: 'TY101', TSHH102: 'TSHH102', ZSC103: 'ZSC103', FAN104: 'FAN104', PT201: 'PT201', PIC201: 'SC201', SC201: 'SC201', PSHH203: 'PSHH203', LT301: 'LT301', LIC301: 'vFV', FT301: 'FT301', FIC301: 'vFV', LSL301: 'LSL301', LSH301: 'LSH301', LSHH301: 'LSHH301' };

export class PidView {
  constructor(container, { machineId } = {}) {
    this.container = container; this.machineId = machineId; this.isPlaceholder = false; this.source = null;
    this.svg = svg('svg', { class: 'pid-svg', viewBox: '0 0 960 545', preserveAspectRatio: 'xMidYMid meet', role: 'img', 'aria-label': t('pid.aria') });
    container.appendChild(this.svg);
    this.R = (BUILD[machineId] || (() => ({})))(this.svg);
    this.ring = svg('circle', { r: 36, class: 'pid-ring', visibility: 'hidden' });
    this.ringLabel = svg('text', { class: 'pid-ringlabel', 'text-anchor': 'middle', visibility: 'hidden' });
    this.svg.append(this.ring, this.ringLabel);
    // bấm vào bong bóng → chỉ I/O; bấm van/cửa → nút trên máy
    for (const [key, el] of Object.entries(this.R)) if (PICK[key] && el?.classList?.contains('pid-bubble')) { el.classList.add('pid-click'); el.addEventListener('click', () => this.onPick?.(PICK[key])); }
    this.svg.addEventListener('pointerdown', (e) => {
      const b = e.target.closest?.('[data-btn]'); if (!b || !this.btn) return;
      const id = b.getAttribute('data-btn'); if (!this.btn.has(id)) return;
      e.preventDefault(); this.btn.press(id, true); setTimeout(() => this.btn.press(id, false), 120);
    });
    this.flowOff = 0; this.rot = 0; this.last = performance.now();
    this._loop = this._loop.bind(this); this._raf = requestAnimationFrame(this._loop);
  }
  async load() {}
  setSource(fn) { this.source = fn; }
  setButtonHandler(hd) { this.btn = hd; }
  setView() {}
  applyTheme() {}
  highlight(tag, label = '') {
    const key = TAG_EL[this.machineId]?.[tag];
    const el = key && this.R[key];
    if (!el) { this.ring.setAttribute('visibility', 'hidden'); this.ringLabel.setAttribute('visibility', 'hidden'); return 0; }
    const b = el.getBBox(); const m = el.transform?.baseVal?.consolidate?.()?.matrix;
    const cx = (m ? m.e : 0) + b.x + b.width / 2, cy = (m ? m.f : 0) + b.y + b.height / 2;
    this.ring.setAttribute('cx', cx); this.ring.setAttribute('cy', cy); this.ring.setAttribute('r', Math.max(b.width, b.height) / 2 + 10);
    this.ringLabel.setAttribute('x', cx); this.ringLabel.setAttribute('y', cy - Math.max(b.width, b.height) / 2 - 16); this.ringLabel.textContent = label || tag;
    this.ring.setAttribute('visibility', 'visible'); this.ringLabel.setAttribute('visibility', 'visible');
    return 1;
  }
  _loop(now) {
    if (this.disposed) return;
    this._raf = requestAnimationFrame(this._loop);
    const dt = Math.min(100, now - this.last); this.last = now;
    const v = this.source?.(); if (!v?.process) return;
    try { ({ furnace: this._furnace, pressure: this._pressure, tank: this._tank })[this.machineId]?.call(this, v, dt); } catch (e) { /* bỏ qua một khung hình */ }
  }
  _furnace(v, dt) {
    const p = v.process, R = this.R;
    R.chamber.style.fill = heatColor(p.T);
    R.temp.textContent = `${fmt(p.T)} °C`;
    R.coil.style.stroke = p.u > 0.01 ? heatColor(300 + 700 * Math.min(1, p.uAvg * 1.2 + 0.2)) : '';
    R.coil.classList.toggle('on', p.u > 0.01);
    R.doorPanel.setAttribute('transform', p.door ? 'rotate(-70 654 205)' : '');
    R.vZ.textContent = p.door ? t('pid.open') : t('pid.closed');
    R.vZ.classList.toggle('warn', p.door);
    R.vTT.textContent = p.tcBreak ? t('pid.break') : `${fmt(p.Tm)} °C`;
    R.vTT.classList.toggle('alarm', p.tcBreak);
    R.vTIC.textContent = `SP ${fmt(p.sp)} °C`;
    R.vTIC2.textContent = `PV ${fmt(p.pv)} °C` + (p.out !== undefined ? ` · OUT ${fmt(p.out)} %` : '');
    R.vTY.textContent = p.tripped ? t('pid.tripped') : `${fmt(p.uAvg * 100)} %`;
    R.vTY.classList.toggle('alarm', p.tripped);
    R.vTS.textContent = p.overTemp ? t('pid.trip') : 'OK';
    R.vTS.classList.toggle('alarm', p.overTemp);
    if (p.fan) this.rot = (this.rot + dt * 0.9) % 360;
    R.fanBlades.setAttribute('transform', `rotate(${this.rot})`);
    R.FAN104.classList.toggle('on', !!p.fan);
  }
  _pressure(v, dt) {
    const p = v.process, R = this.R;
    const k = Math.min(1, p.P / 10);
    R.v201fill.style.opacity = String(0.15 + 0.75 * k);
    R.v202fill.style.opacity = p.receiver ? String(0.15 + 0.75 * k) : '0.06';
    R.vP.textContent = fmt(p.P, 2);
    R.vPT.textContent = `${fmt(p.Pm, 2)} bar`;
    R.vPIC.textContent = `SP ${fmt(p.sp, 2)} bar`;
    R.vPIC2.textContent = `PV ${fmt(p.pv, 2)}` + (p.out !== undefined ? ` · OUT ${fmt(p.out)} %` : '');
    R.vSC.textContent = p.vfdTrip ? t('pid.vfdTrip') : `${fmt(p.speed * 100)} %` + (p.run ? ' · RUN' : '');
    R.vSC.classList.toggle('alarm', p.vfdTrip);
    R.vPS.textContent = p.P >= 9 ? t('pid.trip') : 'OK';
    R.vPS.classList.toggle('alarm', p.P >= 9);
    R.vent.textContent = p.psv ? t('pid.venting') : '';
    R.hvBody.classList.toggle('closed', !p.receiver);
    R.hvState.textContent = p.receiver ? t('pid.open') : t('pid.closed');
    R.xvBody.classList.toggle('closed', !p.demand);
    this.rot = (this.rot + dt * p.speed * 1.5) % 360;
    R.rotor.setAttribute('transform', `rotate(${this.rot})`);
    this.flowOff -= dt * 0.06 * p.speed;
    R.flowIn.style.strokeDashoffset = String(this.flowOff);
    R.flowIn.style.opacity = p.speed > 0.02 ? '1' : '0';
    this.flowOut = (this.flowOut || 0) - dt * 0.02 * Math.sqrt(Math.max(0, p.P));
    R.flowOut.style.strokeDashoffset = String(this.flowOut);
    R.flowOut.style.opacity = p.P > 0.1 ? '1' : '0';
  }
  _tank(v, dt) {
    const p = v.process, R = this.R;
    const k = Math.max(0, Math.min(1, p.h / 2000));
    R.water.setAttribute('y', String(478 - k * 355)); R.water.setAttribute('height', String(Math.max(0, k * 355 - 1)));
    R.vL.textContent = fmt(p.h);
    R.vLT.textContent = `${fmt(p.h)} mm`;
    R.vFT.textContent = `${fmt(p.q, 1)} L/min`;
    R.vFV.textContent = `${fmt(p.x * 100)} %`;
    R.vLIC.textContent = p.sp !== undefined ? `SP ${fmt(p.sp)} mm` : '';
    R.vLIC2.textContent = p.pv !== undefined ? `PV ${fmt(p.pv)} mm` : '';
    R.vFIC.textContent = p.fsp !== undefined ? `SP ${fmt(p.fsp, 1)} L/min` : '';
    R.vFIC2.textContent = p.out !== undefined ? `OUT ${fmt(p.out)} %` : '';
    R.vP1.textContent = p.pump ? 'RUN' : 'STOP';
    R.vP1.classList.toggle('warn', !p.pump);
    R.supAlarm.textContent = p.supplyDrop ? '−35 %' : '';
    R.xvBody.classList.toggle('closed', !p.demand);
    R.P302.classList.toggle('off', !p.drain);
    for (const [tag, on] of [['LSL301', p.lsl], ['LSH301', p.lsh], ['LSHH301', p.lshh]]) R[tag].classList.toggle('pid-on', !!on);
    R.overflow.textContent = p.overflow ? 'OVERFLOW!' : '';
    this.flowOff -= dt * 0.04 * Math.min(1, p.q / 100);
    R.flowIn.style.strokeDashoffset = String(this.flowOff); R.flowIn.style.opacity = p.q > 1 ? '1' : '0';
    this.flowOut = (this.flowOut || 0) - dt * 0.03;
    R.flowOut.style.strokeDashoffset = String(this.flowOut); R.flowOut.style.opacity = p.drain && p.h > 20 ? '1' : '0';
  }
  dispose() { this.disposed = true; cancelAnimationFrame(this._raf); this.svg.remove(); }
}
