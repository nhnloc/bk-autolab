// Sinh hình SVG cho bài giảng ôn thi (Phần 7, đề EE3017 mã 2222) → assets/lectures/*.svg
//   node tools/lecture-figures.mjs
// Hình vẽ bằng tọa độ tay (lưu đồ, sơ đồ khối, sơ đồ đấu nối, mạch 4–20 mA). Nền trắng, chữ tối — hiển thị trong <img>.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'lectures');
mkdirSync(OUT, { recursive: true });

const C = { ink: '#25313c', mute: '#5d6b78', acc: '#1f6fb2', box: '#f3f6f9', dec: '#fff4dc', io: '#e8f5ec', start: '#e3eefa', warn: '#b4441c', wire: '#25313c', red: '#c0392b', blue: '#1f6fb2', green: '#2e8b57', amber: '#b7791f' };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function svgDoc(w, h, body, title) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" font-family="Segoe UI, Roboto, Arial, sans-serif" font-size="13">
<title>${esc(title)}</title>
<defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${C.ink}"/></marker>
<marker id="dot" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5"><circle cx="5" cy="5" r="4" fill="${C.ink}"/></marker></defs>
<rect x="0" y="0" width="${w}" height="${h}" fill="#ffffff"/>
${body}
</svg>
`;
}
/** Chữ nhiều dòng ("\n"), canh giữa quanh (x, y). */
function txt(x, y, s, { size = 13, anchor = 'middle', weight = 400, fill = C.ink, lh = 1.25, mono = false } = {}) {
  const lines = String(s).split('\n');
  const y0 = y - ((lines.length - 1) * size * lh) / 2 + size * 0.35;
  return `<text x="${x}" y="${y0}" text-anchor="${anchor}" font-size="${size}" font-weight="${weight}" fill="${fill}"${mono ? ' font-family="Consolas, Menlo, monospace"' : ''}>${lines.map((l, i) => `<tspan x="${x}" dy="${i ? size * lh : 0}">${esc(l)}</tspan>`).join('')}</text>`;
}
/** Hình lưu đồ: kind = start | proc | dec | io | sub | note. (x, y) = tâm. */
function node(kind, x, y, w, h, s, opt = {}) {
  const st = `stroke="${C.ink}" stroke-width="1.5"`;
  let shape;
  if (kind === 'start') shape = `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${h / 2}" fill="${C.start}" ${st}/>`;
  else if (kind === 'dec') shape = `<path d="M${x},${y - h / 2} L${x + w / 2},${y} L${x},${y + h / 2} L${x - w / 2},${y} Z" fill="${C.dec}" ${st}/>`;
  else if (kind === 'io') shape = `<path d="M${x - w / 2 + 14},${y - h / 2} L${x + w / 2},${y - h / 2} L${x + w / 2 - 14},${y + h / 2} L${x - w / 2},${y + h / 2} Z" fill="${C.io}" ${st}/>`;
  else if (kind === 'sub') shape = `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" fill="${C.box}" ${st}/><line x1="${x - w / 2 + 8}" y1="${y - h / 2}" x2="${x - w / 2 + 8}" y2="${y + h / 2}" ${st}/><line x1="${x + w / 2 - 8}" y1="${y - h / 2}" x2="${x + w / 2 - 8}" y2="${y + h / 2}" ${st}/>`;
  else if (kind === 'note') shape = `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="4" fill="#ffffff" stroke="${C.mute}" stroke-dasharray="4 3"/>`;
  else shape = `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="3" fill="${opt.fill || C.box}" ${st}/>`;
  return shape + txt(x, y, s, { size: opt.size || 12.5, mono: opt.mono, weight: opt.weight || 400 });
}
function arrow(pts, { label = '', lx, ly, anchor = 'start', dash = false, color = C.ink, head = true } = {}) {
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0]},${p[1]}`).join(' ');
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="1.5"${dash ? ' stroke-dasharray="6 4"' : ''}${head ? ' marker-end="url(#ar)"' : ''}/>` + (label ? txt(lx ?? pts[0][0] + 6, ly ?? pts[0][1] + 12, label, { size: 12, anchor, fill: C.acc, weight: 600 }) : '');
}
const wire = (pts, color = C.wire, w = 1.6, dash = false) => `<path d="${pts.map((p, i) => `${i ? 'L' : 'M'}${p[0]},${p[1]}`).join(' ')}" fill="none" stroke="${color}" stroke-width="${w}"${dash ? ' stroke-dasharray="6 4"' : ''}/>`;
const dotAt = (x, y) => `<circle cx="${x}" cy="${y}" r="3" fill="${C.ink}"/>`;
const rect = (x, y, w, h, { fill = C.box, rx = 4, stroke = C.ink, sw = 1.5, dash = false } = {}) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"${dash ? ' stroke-dasharray="6 4"' : ''}/>`;
const resistorH = (x, y, w = 40) => `<path d="M${x},${y} l6,0 l3,-6 l5,12 l5,-12 l5,12 l5,-12 l5,12 l3,-6 l${w - 37},0" fill="none" stroke="${C.ink}" stroke-width="1.5"/>`;
const resistorV = (x, y, h = 40) => `<path d="M${x},${y} l0,6 l-6,3 l12,5 l-12,5 l12,5 l-12,5 l12,5 l-6,3 l0,${h - 37}" fill="none" stroke="${C.ink}" stroke-width="1.5"/>`;
const gnd = (x, y) => `<path d="M${x},${y} l0,8 M${x - 10},${y + 8} l20,0 M${x - 6},${y + 12} l12,0 M${x - 2},${y + 16} l4,0" stroke="${C.ink}" stroke-width="1.5" fill="none"/>`;
const capV = (x, y) => `<path d="M${x},${y} l0,14 M${x - 10},${y + 14} l20,0 M${x - 10},${y + 20} l20,0 M${x},${y + 20} l0,14" stroke="${C.ink}" stroke-width="1.5" fill="none"/>`;
const opamp = (x, y, s = 1) => `<path d="M${x},${y - 30 * s} L${x + 56 * s},${y} L${x},${y + 30 * s} Z" fill="#fff" stroke="${C.ink}" stroke-width="1.5"/>` + txt(x + 9, y - 14 * s, '+', { size: 13 }) + txt(x + 9, y + 14 * s, '−', { size: 13 });
const files = {};

/* ================================================================== */
/* 1. Sơ đồ đấu nối PLC (Câu 1.1)                                     */
/* ================================================================== */
{
  let b = '';
  b += txt(500, 22, 'Câu 1.1 — Sơ đồ đấu nối S7-1200 cho bồn phản ứng R-101', { size: 16, weight: 700 });
  // nguồn
  b += rect(20, 50, 130, 70, { fill: '#fff' }) + txt(85, 76, 'PSU 24 VDC\n(PM 1207)', { size: 12.5, weight: 600 });
  b += txt(158, 66, 'L+', { size: 12, anchor: 'start', fill: C.red, weight: 700 }) + txt(158, 106, 'M', { size: 12, anchor: 'start', fill: C.blue, weight: 700 });
  b += wire([[150, 62], [960, 62]], C.red, 2) + wire([[150, 108], [960, 108]], C.blue, 2);
  b += txt(965, 66, '+24 V', { size: 11, anchor: 'start', fill: C.red }) + txt(965, 112, '0 V', { size: 11, anchor: 'start', fill: C.blue });
  // CPU
  b += rect(40, 140, 290, 360, { fill: '#eef3f8' }) + txt(185, 160, 'CPU 1214C DC/DC/DC', { size: 14, weight: 700 }) + txt(185, 178, '6ES7 214-1AG40-0XB0', { size: 11, fill: C.mute });
  const di = [['I0.0', 'Start (NO)'], ['I0.1', 'Stop (NC)'], ['I0.2', 'Reset (NO)'], ['I0.3', 'E-Stop (NC)'], ['I0.4', 'Auto/Man']];
  b += txt(70, 200, 'DI (sink, 1M = 0 V)', { size: 11.5, anchor: 'start', fill: C.mute, weight: 600 });
  di.forEach(([a, n], i) => { const y = 222 + i * 26; b += rect(50, y - 9, 46, 18, { fill: '#fff', rx: 2 }) + txt(73, y, a, { size: 11.5, mono: true }) + wire([[96, y], [128, y]]) + txt(132, y, n, { size: 11.5, anchor: 'start' }); });
  b += txt(70, 362, 'DQ (24 VDC, nguồn 3L+ / 3M)', { size: 11.5, anchor: 'start', fill: C.mute, weight: 600 });
  const dq = [['Q0.0', 'H_Run — đèn xanh'], ['Q0.1', 'H_Fault — đèn đỏ'], ['Q0.2', 'H_LevelHi — còi/đèn LAH-100'], ['Q0.4', 'PWM1 → SSR → HEAT PAD']];
  dq.forEach(([a, n], i) => { const y = 384 + i * 26; b += rect(50, y - 9, 46, 18, { fill: '#fff', rx: 2 }) + txt(73, y, a, { size: 11.5, mono: true }) + wire([[96, y], [128, y]]) + txt(132, y, n, { size: 11.5, anchor: 'start' }); });
  b += txt(185, 490, 'PROFINET X1 → PC (S7, 192.168.0.1)', { size: 11, fill: C.acc });
  // SSR + heat pad
  b += wire([[290, 462], [300, 462], [300, 540]]) + rect(250, 540, 110, 50, { fill: '#fff' }) + txt(305, 565, 'SSR DC/AC\n3–32 VDC / 25 A', { size: 11.5 });
  b += wire([[360, 565], [420, 565]]) + rect(420, 545, 110, 40, { fill: '#fde8df' }) + txt(475, 565, 'HEAT PAD\n220 VAC', { size: 11.5, weight: 600 });
  b += txt(305, 610, 'TCV-102: %QW1000 = độ rộng xung 0–100 %', { size: 11.5, fill: C.acc });
  // SM 1231
  b += rect(380, 140, 270, 370, { fill: '#eef3f8' }) + txt(515, 160, 'SM 1231 AI 8 × 13 bit', { size: 14, weight: 700 }) + txt(515, 178, '6ES7 231-4HF32-0XB0 · 4–20 mA, 2 dây', { size: 11, fill: C.mute });
  const ai = [['IW96', 'LIT-100', '0–100 %'], ['IW98', 'PT-101', '0–10 bar'], ['IW100', 'TT-102', '0–150 °C'], ['IW102', 'FT-101A', '0–150 Nm³/h'], ['IW104', 'FT-101B', '0–150 Nm³/h']];
  ai.forEach(([a, n, r], i) => {
    const y = 214 + i * 60;
    b += rect(392, y - 22, 70, 44, { fill: '#fff', rx: 2 }) + txt(427, y - 10, `ch${i}+`, { size: 11, mono: true }) + txt(427, y + 10, `ch${i}−`, { size: 11, mono: true });
    b += txt(470, y - 4, `%${a}`, { size: 12, anchor: 'start', mono: true, weight: 700 });
    // transmitter (2 dây) bên phải
    const tx = 720;
    b += `<circle cx="${tx}" cy="${y}" r="20" fill="#fff" stroke="${C.ink}" stroke-width="1.5"/>` + txt(tx, y, n.split('-')[0], { size: 11, weight: 700 });
    b += txt(tx + 28, y - 7, n, { size: 12, anchor: 'start', weight: 700 }) + txt(tx + 28, y + 9, r, { size: 11, anchor: 'start', fill: C.mute });
    b += wire([[tx, y - 20], [tx, y - 26], [940, y - 26], [940, 62]], C.red, 1.3);       // + nguồn vòng
    b += wire([[tx - 20, y], [462, y - 10]], C.ink, 1.3);                               // − TX → ch+
    b += wire([[462, y + 10], [560, y + 10], [560, 120], [560, 108]], C.blue, 1.3);      // ch− → M
    b += dotAt(940, y - 26 > 62 ? y - 26 : 62);
  });
  b += txt(515, 520, '+24 V → TX(+) ; TX(−) → chX+ ; chX− → 0 V (điện trở đo 250 Ω trong module)', { size: 11, fill: C.mute });
  b += txt(515, 536, '0..27648 ↔ 4..20 mA ; > 27648 vượt dải ; 32767 đứt dây', { size: 11, fill: C.mute });
  // SM 1232
  b += rect(380, 600, 270, 200, { fill: '#eef3f8' }) + txt(515, 620, 'SM 1232 AQ 4 × 14 bit', { size: 14, weight: 700 }) + txt(515, 638, '6ES7 232-4HD32-0XB0 · 4–20 mA', { size: 11, fill: C.mute });
  const aq = [['QW96', 'FCV-101A', 'nạp N2'], ['QW98', 'FCV-101B', 'xả VENT'], ['QW100', 'V-1', 'nước nóng, N.C'], ['QW102', 'V-2', 'ra hộ tiêu thụ, N.C']];
  aq.forEach(([a, n, r], i) => {
    const y = 666 + i * 34;
    b += rect(392, y - 12, 70, 24, { fill: '#fff', rx: 2 }) + txt(427, y, `${i * 2}  ${i * 2}M`, { size: 11, mono: true });
    b += txt(470, y, `%${a}`, { size: 12, anchor: 'start', mono: true, weight: 700 });
    b += wire([[462, y], [720, y]], C.ink, 1.3) + rect(720, y - 13, 110, 26, { fill: '#fff' }) + txt(775, y, `${n} (I/P)`, { size: 11.5, weight: 600 }) + txt(840, y, r, { size: 11, anchor: 'start', fill: C.mute });
  });
  b += txt(515, 812, 'Module cấp dòng 4–20 mA cho bộ định vị van (positioner); 0..27648 ↔ 4..20 mA', { size: 11, fill: C.mute });
  // nguồn cho module
  b += wire([[400, 140], [400, 108]], C.blue, 1.3) + wire([[420, 140], [420, 62]], C.red, 1.3);
  b += wire([[60, 140], [60, 108]], C.blue, 1.3) + wire([[80, 140], [80, 62]], C.red, 1.3);
  files['r101-wiring.svg'] = svgDoc(1000, 830, b, 'Sơ đồ đấu nối PLC R-101');
}

/* ================================================================== */
/* 2. Trình tự TIA Portal (Câu 1.3)                                   */
/* ================================================================== */
{
  let b = txt(300, 22, 'Câu 1.3 — Trình tự thực hiện với TIA Portal', { size: 16, weight: 700 });
  const steps = [
    ['start', 'Bắt đầu: Create new project'],
    ['proc', 'Add new device: CPU 1214C DC/DC/DC\n(đúng mã, đúng firmware)'],
    ['proc', 'Device view: thêm SM 1231 AI8 (slot 2), SM 1232 AQ4 (slot 3)\nI/O address: IW96…IW110, QW96…QW102'],
    ['proc', 'Từng kênh AI/AQ: Measurement type = Current,\nrange 4..20 mA; bật chẩn đoán đứt dây'],
    ['proc', 'Pulse generators → PWM1: Enable, output Q0.4,\nTime base ms, Cycle time 1000 ms, Pulse duration = Hundredth\n→ địa chỉ ngõ ra duty: %QW1000'],
    ['proc', 'Protection & Security: Full access, bật "Permit access\nwith PUT/GET" (cho phần mềm C# dùng S7 protocol)'],
    ['io', 'PLC tags: LIT100 %IW96 … TCV102 %QW1000'],
    ['proc', 'DB1 "Ctrl" (Global DB): bỏ "Optimized block access"\n→ biến có offset cố định cho C# (DB1.DBD…)'],
    ['proc', 'Add new block → OB30 Cyclic interrupt, Cyclic time = 100 ms\n→ viết TIC-102 (SCL): lọc, PD, giới hạn, khóa mức thấp'],
    ['proc', 'OB1: chuẩn hóa, chạy/dừng, giám sát mức (vòng 100),\nxuất V-1, V-2, %QW1000 := TOUT'],
    ['proc', 'Compile (Software + Hardware) → Download → RUN'],
    ['proc', 'Online: Watch table / Trace (TSP, T, TOUT)\nchỉnh Kp, Kd, Tf, U0 đến khi đạt yêu cầu'],
    ['start', 'Kết thúc'],
  ];
  let y = 60;
  steps.forEach(([k, s], i) => {
    const lines = s.split('\n').length, h = 22 + lines * 16;
    if (i) b += arrow([[300, y - 14], [300, y]]);
    b += node(k, 300, y + h / 2, 470, h, s);
    y += h + 14;
  });
  files['r101-tia-steps.svg'] = svgDoc(600, y + 10, b, 'Trình tự TIA Portal');
}

/* ================================================================== */
/* 3. Lưu đồ OB30 TIC-102 (Câu 1.3)                                   */
/* ================================================================== */
{
  let b = txt(320, 22, 'OB30 "TIC102" — mỗi 100 ms', { size: 16, weight: 700 });
  b += node('start', 260, 60, 200, 34, 'Ngắt chu kỳ OB30');
  b += arrow([[260, 77], [260, 98]]) + node('io', 260, 120, 300, 40, 'Đọc T (°C) đã chuẩn hóa trong OB1');
  b += arrow([[260, 140], [260, 160]]) + node('proc', 260, 186, 330, 48, 'Lọc thông thấp bậc 1:\nTPVf += Ts/(Tf+Ts)·(T − TPVf)');
  b += arrow([[260, 210], [260, 232]]) + node('dec', 260, 272, 260, 76, 'Run AND L ≥ LL ?');
  b += arrow([[390, 272], [470, 272], [470, 300]], { label: 'Không', lx: 400, ly: 262 }) + node('proc', 470, 322, 170, 40, 'TOUT := 0');
  b += arrow([[260, 310], [260, 336]], { label: 'Có', lx: 268, ly: 322 });
  b += node('proc', 260, 380, 360, 84, 'e = TSP − TPVf\nD = −Kd·(TPVf − TPVf1)/Ts\nU0 = (TSP − Ta)/K\nTOUT = LIMIT(0, U0 + Kp·e + D, 100)', { mono: true });
  b += arrow([[260, 422], [260, 446]]) + arrow([[470, 342], [470, 466], [432, 466]]);
  b += node('proc', 260, 466, 340, 36, 'TPVf1 := TPVf  (lưu cho chu kỳ sau)');
  b += arrow([[260, 484], [260, 506]]) + node('io', 260, 526, 300, 36, 'OB1: %QW1000 := REAL_TO_INT(TOUT)');
  b += arrow([[260, 544], [260, 566]]) + node('start', 260, 584, 160, 32, 'Kết thúc OB30');
  b += node('note', 530, 120, 200, 70, 'Đạo hàm theo PV:\nđổi TSP không làm\nngõ ra giật (derivative kick)');
  files['r101-tic-flow.svg'] = svgDoc(660, 615, b, 'Lưu đồ TIC-102');
}

/* ================================================================== */
/* 4. Lưu đồ phần mềm C# — PLC (Câu 1.4, 3.2)                         */
/* ================================================================== */
{
  let b = txt(330, 22, 'Phần mềm giám sát C# — S7 protocol (S7.Net / S7netplus)', { size: 16, weight: 700 });
  b += node('start', 250, 58, 220, 32, 'Form_Load');
  b += arrow([[250, 74], [250, 94]]) + node('proc', 250, 116, 330, 40, 'Khởi tạo giao diện, đồ thị, đọc cấu hình\n(IP 192.168.0.1, rack 0, slot 1)');
  b += arrow([[250, 136], [250, 156]]) + node('io', 250, 176, 300, 36, 'Nhấn "Kết nối": plc.Open()');
  b += arrow([[250, 194], [250, 212]]) + node('dec', 250, 246, 220, 64, 'plc.IsConnected ?');
  b += arrow([[360, 246], [470, 246]], { label: 'Không', lx: 368, ly: 236 }) + node('proc', 540, 246, 140, 44, 'Báo lỗi,\nthử lại sau 2 s');
  b += arrow([[540, 224], [540, 176], [400, 176]]);
  b += arrow([[250, 278], [250, 300]], { label: 'Có', lx: 258, ly: 290 }) + node('proc', 250, 322, 300, 40, 'Bật Timer 200 ms');
  b += arrow([[250, 342], [250, 362]]) + node('io', 250, 384, 360, 44, 'Timer_Tick: đọc DB1 (ReadClass / ReadBytes)\nL, P, T, TSP, TOUT, LevelHi, FSPA…');
  b += arrow([[250, 406], [250, 426]]) + node('proc', 250, 450, 360, 48, 'Cập nhật nhãn, thanh mức, đồ thị xu hướng,\nđèn cảnh báo LAH-100 (LevelHi)');
  b += arrow([[250, 474], [250, 494]]) + node('dec', 250, 530, 280, 70, 'Người dùng đổi\nTSP / Kp / Kd / V1 / V2 ?');
  b += arrow([[390, 530], [470, 530]], { label: 'Có', lx: 400, ly: 520 }) + node('io', 545, 530, 150, 56, 'plc.Write(\n"DB1.DBD…", value)');
  b += arrow([[545, 558], [545, 600], [250, 600]]);
  b += arrow([[250, 565], [250, 610]], { label: 'Không', lx: 258, ly: 584 });
  b += node('dec', 250, 642, 220, 60, 'Đóng form ?');
  b += arrow([[140, 642], [50, 642], [50, 384], [70, 384]], { label: 'Không', lx: 76, ly: 632 });
  b += arrow([[250, 672], [250, 694]], { label: 'Có', lx: 258, ly: 684 }) + node('start', 250, 712, 260, 32, 'Timer.Stop(); plc.Close()');
  files['cs-s7-flow.svg'] = svgDoc(660, 740, b, 'Lưu đồ phần mềm C# S7');
}

/* ================================================================== */
/* 5. Sơ đồ khối vòng 101 — tầng + phân dải                            */
/* ================================================================== */
{
  let b = txt(470, 22, 'Vòng 101 — điều khiển tầng PIC-101 → FIC-101A / FIC-101B, phân dải (split range)', { size: 16, weight: 700 });
  b += '<g transform="translate(0,30)">';
  b += txt(40, 120, 'PSP', { size: 13, weight: 700 }) + arrow([[60, 116], [96, 116]]);
  b += `<circle cx="110" cy="116" r="14" fill="#fff" stroke="${C.ink}" stroke-width="1.5"/>` + txt(110, 116, 'Σ', { size: 14 }) + txt(94, 140, '−', { size: 14 }) + txt(126, 96, '+', { size: 14 });
  b += arrow([[124, 116], [160, 116]]) + node('proc', 225, 116, 130, 56, 'PIC-101\nPD, nghịch\ne = P − PSP', { fill: '#e3eefa' });
  b += arrow([[290, 116], [330, 116]]) + txt(225, 160, 'u = −100…+100 %', { size: 12, fill: C.acc, weight: 600 });
  // split range chart
  b += rect(330, 60, 200, 120, { fill: '#fff' });
  b += wire([[350, 160], [510, 160]], C.mute, 1) + wire([[430, 70], [430, 166]], C.mute, 1);
  b += wire([[350, 72], [424, 158], [510, 158]], C.green, 2.4) + wire([[350, 158], [436, 158], [510, 72]], C.amber, 2.4);
  b += txt(352, 176, '−100', { size: 10 }) + txt(430, 176, '0', { size: 10 }) + txt(508, 176, '+100', { size: 10 });
  b += txt(362, 84, 'FSPA', { size: 11, anchor: 'start', fill: C.green, weight: 700 }) + txt(500, 84, 'FSPB', { size: 11, anchor: 'end', fill: C.amber, weight: 700 });
  b += txt(430, 192, 'vùng chết ±DB', { size: 10.5, fill: C.mute });
  // nhánh A
  b += arrow([[530, 90], [580, 90], [580, 70], [610, 70]], { label: 'FSPA', lx: 540, ly: 60 });
  b += `<circle cx="624" cy="70" r="12" fill="#fff" stroke="${C.ink}" stroke-width="1.5"/>` + txt(624, 70, 'Σ', { size: 12 });
  b += arrow([[636, 70], [664, 70]]) + node('proc', 714, 70, 100, 44, 'FIC-101A\nP + bias', { fill: '#e8f5ec' });
  b += arrow([[764, 70], [800, 70]]) + node('proc', 840, 70, 80, 36, 'FCV-101A');
  b += arrow([[880, 70], [920, 70], [920, 230], [910, 230]]) + txt(912, 140, 'N2 vào', { size: 12, anchor: 'end', fill: C.acc, weight: 600 });
  // nhánh B
  b += arrow([[530, 150], [580, 150], [580, 170], [610, 170]], { label: 'FSPB', lx: 540, ly: 182 });
  b += `<circle cx="624" cy="170" r="12" fill="#fff" stroke="${C.ink}" stroke-width="1.5"/>` + txt(624, 170, 'Σ', { size: 12 });
  b += arrow([[636, 170], [664, 170]]) + node('proc', 714, 170, 100, 44, 'FIC-101B\nP + bias', { fill: '#fdf1dc' });
  b += arrow([[764, 170], [800, 170]]) + node('proc', 840, 170, 80, 36, 'FCV-101B');
  b += arrow([[840, 188], [840, 212]], { label: 'xả VENT', lx: 790, ly: 204 });
  // quá trình
  b += node('proc', 760, 250, 240, 50, 'Bồn R-101 (khí): dP/dt ∝ (FA − FB + sinh khí)/Vkhí\n— quá trình TÍCH PHÂN', { size: 11.5 });
  b += txt(760, 300, 'nhiễu: mức dâng (nén khí), phản ứng sinh khí', { size: 11, fill: C.warn });
  // hồi tiếp
  b += arrow([[600, 250], [110, 250], [110, 130]], { label: 'PT-101 → P', lx: 300, ly: 240 });
  b += arrow([[840, 52], [840, 30], [624, 30], [624, 58]], { label: 'FT-101A', lx: 680, ly: 24, dash: true });
  b += arrow([[880, 158], [900, 158], [900, 120], [624, 120], [624, 158]], { label: 'FT-101B', lx: 680, ly: 114, dash: true });
  b += txt(470, 330, 'Mọi khâu lấy mẫu Ts = 100 ms (đề). u < 0: chỉ FCV-101A mở; u > 0: chỉ FCV-101B mở; |u| ≤ DB: cả hai đóng.', { size: 12, fill: C.mute });
  b += '</g>';
  files['r101-loop101.svg'] = svgDoc(960, 380, b, 'Sơ đồ khối vòng 101');
}

/* ================================================================== */
/* 6. Lưu đồ OB30 vòng 101 (Câu 3.1)                                  */
/* ================================================================== */
{
  let b = txt(330, 22, 'Câu 3.1 — OB30 "Loop101" (Ts = 100 ms)', { size: 16, weight: 700 });
  b += node('start', 300, 56, 200, 32, 'Ngắt chu kỳ OB30');
  b += arrow([[300, 72], [300, 90]]) + node('io', 300, 110, 360, 36, 'Đọc P, FPVA, FPVB (đã chuẩn hóa)');
  b += arrow([[300, 128], [300, 146]]) + node('proc', 300, 170, 380, 44, 'PPVf += Ts/(Tf+Ts)·(P − PPVf)\nPE = PPVf − PSP ; PD = PKd·(PPVf − PPVf1)/Ts', { mono: true, size: 11.5 });
  b += arrow([[300, 192], [300, 210]]) + node('dec', 300, 240, 160, 56, 'Run ?');
  b += arrow([[380, 240], [520, 240], [520, 262]], { label: 'Không', lx: 390, ly: 230 }) + node('proc', 520, 284, 190, 40, 'POUT = FSPA = FSPB\n= OUTA = OUTB = 0');
  b += arrow([[300, 268], [300, 288]], { label: 'Có', lx: 308, ly: 280 }) + node('proc', 300, 306, 380, 32, 'POUT = LIMIT(−100, PKp·PE + PD, 100)', { mono: true, size: 11.5 });
  b += arrow([[300, 322], [300, 340]]) + node('dec', 300, 372, 200, 60, 'POUT < −DB ?');
  b += arrow([[200, 372], [100, 372], [100, 400]], { label: 'Có', lx: 150, ly: 362 }) + node('proc', 100, 424, 170, 44, 'FSPA = −POUT·FMaxA/100\nFSPB = 0', { size: 11.5 });
  b += arrow([[300, 402], [300, 420]], { label: 'Không', lx: 308, ly: 412 }) + node('dec', 300, 450, 200, 56, 'POUT > DB ?');
  b += arrow([[400, 450], [520, 450], [520, 470]], { label: 'Có', lx: 410, ly: 440 }) + node('proc', 520, 492, 170, 44, 'FSPB = POUT·FMaxB/100\nFSPA = 0', { size: 11.5 });
  b += arrow([[300, 478], [300, 500]], { label: 'Không', lx: 308, ly: 490 }) + node('proc', 300, 518, 170, 32, 'FSPA = FSPB = 0');
  b += arrow([[100, 446], [100, 570], [210, 570]]) + arrow([[520, 514], [520, 570], [390, 570]]) + arrow([[300, 534], [300, 556]]);
  b += node('proc', 300, 586, 380, 60, 'FIC-101A: OUTA = FSPA>0 ? LIMIT(0, FSPA/FMaxA·100\n             + FKp·(FSPA − FPVA), 100) : 0\nFIC-101B: OUTB tương tự với FSPB, FPVB', { mono: true, size: 11 });
  b += arrow([[300, 616], [300, 636]]) + node('proc', 300, 652, 200, 30, 'PPVf1 := PPVf');
  b += arrow([[520, 304], [520, 340], [620, 340], [620, 680], [400, 680]]);
  b += arrow([[300, 667], [300, 694]]) + node('start', 300, 712, 160, 32, 'Kết thúc OB30');
  files['r101-loop101-flow.svg'] = svgDoc(660, 740, b, 'Lưu đồ vòng 101');
}

/* ================================================================== */
/* 7. Sơ đồ khối card STM32 (Câu 2.1)                                 */
/* ================================================================== */
{
  let b = txt(500, 22, 'Câu 2.1 — Sơ đồ khối card đo lường và điều khiển (STM32F103C8T6)', { size: 16, weight: 700 });
  // MCU
  b += rect(380, 70, 240, 420, { fill: '#e3eefa' }) + txt(500, 92, 'STM32F103C8T6', { size: 15, weight: 700 }) + txt(500, 110, 'Cortex-M3 72 MHz · ADC 12 bit', { size: 11, fill: C.mute });
  const pins = [[150, 'PA0–PA4 · ADC1 IN0–IN4\n(scan + DMA vòng)'], [250, 'PB6/PB7 · I2C1 (400 kHz)'], [330, 'PA6 · TIM3_CH1 PWM 1 Hz'], [410, 'PA9/PA10 · USART1\n57600-N-8-1, ngắt RX'], [470, 'PC13 LED · SWD (PA13/PA14)']];
  for (const [y, s] of pins) b += txt(500, y, s, { size: 11.5 });
  // inputs
  const ins = ['LIT-100', 'PT-101', 'TT-102', 'FT-101A', 'FT-101B'];
  ins.forEach((n, i) => { const y = 110 + i * 24; b += txt(30, y, `${n}  4–20 mA`, { size: 11.5, anchor: 'start' }); b += arrow([[150, y - 4], [176, y - 4]]); });
  b += node('proc', 270, 158, 180, 130, 'Mạch vào ×5\nPTC + TVS bảo vệ\nR shunt 150 Ω 0,1 %\n(4–20 mA → 0,6–3,0 V)\nRC lọc 1 kΩ/100 nF\nđệm MCP6004', { size: 11.5 });
  b += arrow([[360, 150], [380, 150]]);
  // DAC + VI
  b += arrow([[620, 250], [660, 250]]) + node('proc', 730, 250, 140, 60, 'MCP4728\nDAC 4 × 12 bit\nVref 2,048 V', { size: 11.5 });
  b += arrow([[800, 250], [830, 250]]) + node('proc', 880, 250, 100, 100, 'Bộ V/I ×4\nLM358 +\nBD139\nRs 100 Ω\n24 V', { size: 11.5 });
  ['FCV-101A', 'FCV-101B', 'V-1', 'V-2'].forEach((n, i) => { const y = 214 + i * 24; b += arrow([[930, y], [950, y]]); b += txt(955, y + 4, n, { size: 11, anchor: 'start' }); });
  b += txt(880, 316, '4–20 mA', { size: 11, fill: C.acc, weight: 700 });
  // PWM
  b += arrow([[620, 330], [660, 330], [660, 360], [680, 360]]) + node('proc', 740, 360, 120, 50, 'PC817 cách ly\n+ MOSFET 24 V', { size: 11.5 });
  b += arrow([[800, 360], [830, 360]]) + node('proc', 880, 360, 100, 40, 'SSR DC/AC', { size: 11.5 });
  b += arrow([[930, 360], [950, 360]]) + txt(955, 364, 'HEAT PAD', { size: 11, anchor: 'start' });
  b += txt(800, 400, 'TCV-102: PWM 0–100 % (10 bit: 0..1000)', { size: 11, fill: C.acc });
  // RS232
  b += arrow([[380, 410], [330, 410]]) + arrow([[330, 422], [380, 422]]) + node('proc', 270, 416, 120, 50, 'MAX3232\n(±5.5 V RS232)', { size: 11.5 });
  b += arrow([[210, 410], [160, 410]]) + arrow([[160, 422], [210, 422]]) + node('proc', 110, 416, 100, 50, 'DB9 cái\nTXD 2, RXD 3\nGND 5', { size: 11 });
  b += txt(110, 460, '→ cổng COM PC\n(hoặc cáp USB–RS232)', { size: 11, fill: C.mute });
  // nguồn
  b += node('proc', 140, 530, 200, 46, '24 VDC → LM2596 → 5 V\n→ AMS1117 → 3,3 V', { size: 11.5 });
  b += txt(270, 530, 'Nguồn 24 V cấp vòng 4–20 mA cho transmitter và bộ V/I;\n3,3 V cho MCU, op-amp, DAC; mass analog / mass số nối tại 1 điểm.', { size: 11.5, fill: C.mute, anchor: 'start' });
  files['card-block.svg'] = svgDoc(1040, 570, b, 'Sơ đồ khối card STM32');
}

/* ================================================================== */
/* 8. Mạch vào 4–20 mA                                                 */
/* ================================================================== */
{
  let b = txt(420, 22, 'Mạch ngõ vào 4–20 mA (1 kênh, lặp lại ×5)', { size: 16, weight: 700 });
  b += txt(40, 70, '+24 V', { size: 12, fill: C.red, weight: 700, anchor: 'start' }) + wire([[90, 66], [130, 66]], C.red, 2);
  b += `<circle cx="160" cy="66" r="26" fill="#fff" stroke="${C.ink}" stroke-width="1.5"/>` + txt(160, 66, 'TX\n2 dây', { size: 11 });
  b += wire([[186, 66], [230, 66]]) + rect(230, 56, 40, 20, { fill: '#fff' }) + txt(250, 66, 'PTC', { size: 10 });
  b += txt(250, 92, '50 mA', { size: 10, fill: C.mute });
  b += wire([[270, 66], [340, 66]]) + dotAt(340, 66);
  // shunt
  b += wire([[340, 66], [340, 100]]) + resistorV(340, 100, 50) + wire([[340, 150], [340, 180]]) + gnd(340, 180);
  b += txt(362, 126, 'R1 150 Ω\n0,1 % 0,25 W', { size: 11, anchor: 'start' });
  // TVS
  b += wire([[340, 66], [420, 66], [420, 100]]) + `<path d="M410,100 l20,0 l-10,16 z M410,116 l20,0" fill="none" stroke="${C.ink}" stroke-width="1.5"/>` + wire([[420, 116], [420, 180]]) + gnd(420, 180) + txt(436, 108, 'TVS\nSMBJ5.0A', { size: 10.5, anchor: 'start' });
  // RC + buffer
  b += wire([[420, 66], [500, 66]]) + resistorH(500, 66, 50) + wire([[550, 66], [600, 66]]) + txt(525, 50, 'R2 1 kΩ', { size: 11 });
  b += dotAt(580, 66) + wire([[580, 66], [580, 100]]) + capV(580, 100) + wire([[580, 134], [580, 180]]) + gnd(580, 180) + txt(596, 118, 'C1 100 nF', { size: 11, anchor: 'start' });
  b += wire([[600, 66], [640, 66], [640, 76], [650, 76]]) + opamp(650, 90) + wire([[650, 104], [640, 104], [640, 140], [720, 140], [720, 90]]);
  b += txt(678, 140, 'MCP6004\n(rail-to-rail 3,3 V)', { size: 10.5, anchor: 'start' });
  b += wire([[706, 90], [770, 90]]) + txt(776, 94, 'ADC_INx\n(PA0…PA4)', { size: 11.5, anchor: 'start', weight: 700 });
  b += txt(420, 240, 'V = I·150 Ω: 4 mA → 0,60 V ; 20 mA → 3,00 V ; ADC 12 bit, Vref = 3,3 V → mã = V/3,3·4095', { size: 12 });
  b += txt(420, 260, '4 mA → 745 ; 20 mA → 3723 ; dải đo dùng 2978 mức (≈ 11,5 bit > 10 bit yêu cầu). Mã < 620 (< 3,3 mA) → đứt dây.', { size: 12 });
  b += txt(420, 280, 'Giá trị kỹ thuật: PV = (mã − 745)/(3723 − 745)·(Max − Min) + Min', { size: 12, weight: 700, fill: C.acc });
  files['card-ai.svg'] = svgDoc(860, 300, b, 'Mạch vào 4-20 mA');
}

/* ================================================================== */
/* 9. Mạch ra 4–20 mA (V/I)                                            */
/* ================================================================== */
{
  let b = txt(420, 22, 'Mạch ngõ ra 4–20 mA (bộ chuyển V/I, 1 kênh ×4) và ngõ ra PWM', { size: 16, weight: 700 });
  b += rect(30, 60, 110, 70, { fill: '#e3eefa' }) + txt(85, 86, 'MCP4728\nVOUTx', { size: 11.5, weight: 600 }) + txt(85, 118, '0–2,048 V', { size: 10.5, fill: C.mute });
  b += wire([[140, 96], [200, 96], [200, 82], [220, 82]]) + opamp(220, 96);
  b += txt(250, 140, 'LM358\n(nguồn 24 V)', { size: 10.5 });
  b += wire([[276, 96], [300, 96]]) + resistorH(300, 96, 46) + wire([[346, 96], [370, 96]]) + txt(323, 80, '1 kΩ', { size: 10.5 });
  // BJT
  b += `<line x1="370" y1="80" x2="370" y2="112" stroke="${C.ink}" stroke-width="2"/><path d="M370,88 L396,70 M370,104 L396,122" stroke="${C.ink}" stroke-width="1.5" fill="none"/><path d="M388,114 l8,8 l-10,-1" fill="${C.ink}"/>` + txt(406, 100, 'Q1 BD139', { size: 10.5, anchor: 'start' });
  b += wire([[396, 70], [396, 40], [520, 40]]) + rect(520, 28, 120, 26, { fill: '#fff' }) + txt(580, 41, 'Van (I/P) 250 Ω', { size: 11 }) + wire([[640, 40], [700, 40]], C.red, 2) + txt(706, 44, '+24 V', { size: 11, fill: C.red, anchor: 'start', weight: 700 });
  b += wire([[396, 122], [396, 150]]) + dotAt(396, 150) + resistorV(396, 150, 46) + wire([[396, 196], [396, 210]]) + gnd(396, 210) + txt(414, 176, 'Rs 100 Ω 0,1 %', { size: 10.5, anchor: 'start' });
  b += wire([[396, 150], [210, 150], [210, 110], [220, 110]]);
  b += txt(420, 260, 'Hồi tiếp ép V(Rs) = V_DAC → I = V_DAC / 100 Ω: 0,4 V → 4 mA ; 2,0 V → 20 mA', { size: 12 });
  b += txt(420, 280, 'Mã DAC = V/2,048·4096 → 4 mA = 800 ; 20 mA = 4000 (3200 mức ≈ 11,6 bit). Nguồn 24 V đủ cho tải ≤ 900 Ω.', { size: 12 });
  // PWM
  b += txt(720, 90, 'PWM (TCV-102)', { size: 13, weight: 700, anchor: 'start' });
  b += txt(720, 112, 'PA6 → R 330 Ω → LED PC817', { size: 11.5, anchor: 'start' });
  b += txt(720, 130, 'phía 24 V: transistor PC817 → SSR (+)', { size: 11.5, anchor: 'start' });
  b += txt(720, 148, 'SSR zero-cross, chu kỳ 1 s,', { size: 11.5, anchor: 'start' });
  b += txt(720, 166, 'duty 0..1000 (0,1 %) = 10 bit', { size: 11.5, anchor: 'start' });
  b += txt(720, 194, 'TIM3: PSC 7199, ARR 9999', { size: 11.5, anchor: 'start', mono: true });
  b += txt(720, 212, '→ 72 MHz/7200/10000 = 1 Hz', { size: 11.5, anchor: 'start', mono: true });
  b += txt(720, 230, 'CCR1 = duty·10', { size: 11.5, anchor: 'start', mono: true });
  files['card-ao.svg'] = svgDoc(960, 300, b, 'Mạch ra 4-20 mA và PWM');
}

/* ================================================================== */
/* 10. Lưu đồ firmware (Câu 2.2)                                       */
/* ================================================================== */
{
  let b = txt(430, 22, 'Câu 2.2 — Firmware STM32 (HAL): chương trình chính và ngắt UART', { size: 16, weight: 700 });
  b += node('start', 200, 58, 160, 32, 'main()');
  const seq = [['proc', 'HAL_Init(); SystemClock 72 MHz'], ['proc', 'MX_GPIO, DMA, ADC1 (scan 5 kênh), I2C1,\nTIM3 PWM, USART1 57600-N-8-1'], ['proc', 'HAL_ADC_Start_DMA(adcBuf, 5) — chạy liên tục'], ['proc', 'HAL_TIM_PWM_Start(TIM3, CH1); DAC = 800 (4 mA)'], ['proc', 'HAL_UART_Receive_IT(&huart1, &rxByte, 1)']];
  let y = 74;
  for (const [k, s] of seq) { const h = s.includes('\n') ? 44 : 30; b += arrow([[200, y], [200, y + 16]]); b += node(k, 200, y + 16 + h / 2, 330, h, s, { size: 11.5 }); y += 16 + h; }
  b += arrow([[200, y], [200, y + 18]]); const yd = y + 18 + 32;
  b += node('dec', 200, yd, 220, 64, 'frameReady ?');
  b += arrow([[90, yd], [40, yd], [40, yd - 50], [200, yd - 50]], { label: 'Không', lx: 46, ly: yd - 8, head: false }) + arrow([[200, yd - 50], [200, yd - 33]]);
  b += arrow([[200, yd + 32], [200, yd + 52]], { label: 'Có', lx: 208, ly: yd + 44 });
  b += node('sub', 200, yd + 76, 300, 48, 'Frame_Process(rxFrame)\nkiểm tra → thực thi lệnh → gửi phản hồi', { size: 11.5 });
  b += arrow([[200, yd + 100], [200, yd + 120], [360, yd + 120], [360, yd - 50], [200, yd - 50]], { head: false });
  b += node('proc', 200, yd + 142, 300, 30, 'frameReady = 0 (quay lại vòng lặp)', { size: 11 });
  // ISR
  const X = 640;
  b += node('start', X, 58, 300, 32, 'HAL_UART_RxCpltCallback()');
  b += arrow([[X, 74], [X, 94]]) + node('dec', X, 126, 200, 60, 'rxByte == \'@\' ?');
  b += arrow([[X + 100, 126], [X + 170, 126], [X + 170, 150]], { label: 'Có', lx: X + 108, ly: 116 }) + node('proc', X + 170, 168, 110, 32, 'idx = 0', { size: 11.5 });
  b += arrow([[X, 156], [X, 176]], { label: 'Không', lx: X + 8, ly: 168 });
  b += arrow([[X + 170, 184], [X + 170, 206], [X + 152, 206]]);
  b += node('proc', X, 206, 300, 30, 'buf[idx++] = rxByte (idx < 16)', { size: 11.5 });
  b += arrow([[X, 221], [X, 240]]) + node('dec', X, 278, 300, 72, 'idx == 16 && buf[0]==\'@\'\n&& buf[14]==\'\\r\' && buf[15]==\'\\n\' ?', { size: 11 });
  b += arrow([[X, 314], [X, 336]], { label: 'Có', lx: X + 8, ly: 328 }) + node('proc', X, 356, 300, 40, 'memcpy(rxFrame, buf, 16);\nframeReady = 1; idx = 0', { size: 11.5 });
  b += arrow([[X + 150, 278], [X + 200, 278], [X + 200, 400], [X + 12, 400]], { label: 'Không', lx: X + 156, ly: 268 });
  b += arrow([[X, 376], [X, 400]]) + node('proc', X, 420, 300, 30, 'HAL_UART_Receive_IT(…, 1) — nhận byte kế', { size: 11.5 });
  b += arrow([[X, 435], [X, 456]]) + node('start', X, 472, 120, 30, 'return');
  b += node('note', X, 540, 360, 70, 'Không xử lý khung trong ISR: chỉ gom byte, đặt cờ.\nKhung xử lý ở vòng lặp chính → ISR ngắn, không trễ\nbyte kế tiếp (57600 bps: 1 byte ≈ 174 µs).', { size: 11 });
  files['card-fw-flow.svg'] = svgDoc(880, Math.max(yd + 175, 590), b, 'Lưu đồ firmware STM32');
}

/* ================================================================== */
/* 11. Lưu đồ phần mềm PC — card (Câu 2.4)                             */
/* ================================================================== */
{
  let b = txt(330, 22, 'Câu 2.4 — Phần mềm giám sát vòng 100 và 102 (C#, SerialPort)', { size: 16, weight: 700 });
  b += node('start', 260, 56, 200, 32, 'Form_Load');
  b += arrow([[260, 72], [260, 90]]) + node('proc', 260, 110, 360, 36, 'Liệt kê SerialPort.GetPortNames() vào ComboBox');
  b += arrow([[260, 128], [260, 146]]) + node('io', 260, 166, 380, 36, 'Nhấn Kết nối: Open COMx 57600-N-8-1, gửi @CON');
  b += arrow([[260, 184], [260, 200]]) + node('dec', 260, 234, 280, 64, 'Nhận @CON trong 500 ms ?');
  b += arrow([[400, 234], [500, 234]], { label: 'Không', lx: 408, ly: 224 }) + node('proc', 560, 234, 120, 40, 'Báo lỗi,\nđóng cổng');
  b += arrow([[260, 266], [260, 286]], { label: 'Có', lx: 268, ly: 278 }) + node('proc', 260, 304, 300, 32, 'Bật timerScan (Interval = 100 ms = Ts)');
  b += arrow([[260, 320], [260, 338]]) + node('io', 260, 358, 380, 36, 'Tick: gửi @RAA → nhận 5 khung @RAI (ngắt DataReceived)');
  b += arrow([[260, 376], [260, 394]]) + node('proc', 260, 414, 380, 36, 'Quy đổi mã ADC → L (%), T (°C) (… P, FA, FB để hiển thị)');
  b += arrow([[260, 432], [260, 450]]) + node('dec', 260, 484, 300, 64, 'Vòng 100: L ≥ LH ? (vùng trễ)');
  b += arrow([[410, 484], [480, 484]], { label: 'Có', lx: 418, ly: 474 }) + node('proc', 560, 484, 160, 52, 'Khóa V-1: V1 = 0,\nbáo động LAH-100');
  b += arrow([[260, 516], [260, 540]], { label: 'Không', lx: 268, ly: 530 }) + node('proc', 260, 556, 300, 32, 'V1 = giá trị người dùng đặt');
  b += arrow([[560, 510], [560, 590], [410, 590]]) + arrow([[260, 572], [260, 590]]);
  b += node('proc', 260, 614, 400, 48, 'Vòng 102: PD rời rạc (Ts = 0,1 s) → duty 0..100 %\nL < LL → duty = 0', { size: 12 });
  b += arrow([[260, 638], [260, 656]]) + node('io', 260, 676, 380, 36, 'Gửi @WAO03 (V-1), @WAO04 (V-2), @PWM01 (TCV-102)');
  b += arrow([[260, 694], [260, 712]]) + node('proc', 260, 730, 300, 32, 'Cập nhật giao diện, đồ thị, nhật ký');
  b += arrow([[110, 730], [40, 730], [40, 358], [70, 358]], { label: 'tick kế', lx: 46, ly: 720 });
  files['card-pc-flow.svg'] = svgDoc(680, 760, b, 'Lưu đồ phần mềm PC giám sát card');
}

/* ================================================================== */
/* 12. Giao diện HMI (mẫu WinForms) cho vòng 102 / 101                 */
/* ================================================================== */
function hmi(name, title, rows, mon, trend) {
  let b = rect(10, 10, 700, 420, { fill: '#f0f0f0', rx: 6 }) + rect(10, 10, 700, 28, { fill: '#2b579a', rx: 6 }) + txt(24, 24, title, { size: 13, anchor: 'start', fill: '#fff', weight: 600 });
  b += rect(24, 50, 200, 110, { fill: '#fff' }) + txt(34, 64, 'Kết nối', { size: 12, anchor: 'start', weight: 700 });
  b += txt(34, 88, rows.conn[0], { size: 11.5, anchor: 'start' }) + rect(120, 78, 90, 20, { fill: '#fff' }) + txt(126, 88, rows.conn[1], { size: 11, anchor: 'start', mono: true });
  b += txt(34, 114, rows.conn[2], { size: 11.5, anchor: 'start' }) + rect(120, 104, 90, 20, { fill: '#fff' }) + txt(126, 114, rows.conn[3], { size: 11, anchor: 'start', mono: true });
  b += rect(34, 130, 80, 22, { fill: '#e1e1e1' }) + txt(74, 141, 'Kết nối', { size: 11.5 }) + `<circle cx="140" cy="141" r="7" fill="#2e8b57"/>` + txt(152, 141, 'Online', { size: 11, anchor: 'start' });
  b += rect(24, 172, 200, 244, { fill: '#fff' }) + txt(34, 186, 'Thiết lập', { size: 12, anchor: 'start', weight: 700 });
  rows.set.forEach(([k, v], i) => { const y = 212 + i * 28; b += txt(34, y, k, { size: 11.5, anchor: 'start' }) + rect(130, y - 11, 80, 22, { fill: '#fff' }) + txt(204, y, v, { size: 11, anchor: 'end', mono: true }); });
  b += rect(240, 50, 456, 110, { fill: '#fff' }) + txt(250, 64, 'Giám sát', { size: 12, anchor: 'start', weight: 700 });
  mon.forEach(([k, v, col], i) => { const x = 252 + (i % 3) * 150, y = 96 + Math.floor(i / 3) * 40; b += txt(x, y - 12, k, { size: 11, anchor: 'start', fill: C.mute }) + txt(x, y + 6, v, { size: 17, anchor: 'start', weight: 700, fill: col || C.ink, mono: true }); });
  b += rect(240, 172, 456, 244, { fill: '#fff' }) + txt(250, 186, 'Đồ thị xu hướng (Chart)', { size: 12, anchor: 'start', weight: 700 });
  b += wire([[270, 396], [680, 396]], C.mute, 1) + wire([[270, 200], [270, 396]], C.mute, 1);
  for (const [pts, col] of trend) b += `<polyline points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="${col}" stroke-width="2"/>`;
  files[name] = svgDoc(720, 440, b, title);
}
{
  const xs = (f) => Array.from({ length: 42 }, (_, i) => [270 + i * 10, f(i)]);
  hmi('hmi-loop102.svg', 'R-101 · Vòng 102 — TIC-102 (C# WinForms, S7.Net)',
    { conn: ['IP PLC', '192.168.0.1', 'Rack/Slot', '0 / 1'], set: [['TSP (°C)', '80.0'], ['Kp (%/°C)', '8.0'], ['Kd (%·s/°C)', '40.0'], ['V-1 (%)', '20'], ['V-2 (%)', '20'], ['[Ghi xuống PLC]', '']] },
    [['T (°C)', '79.6', C.red], ['TSP (°C)', '80.0'], ['PWM (%)', '49.8', C.green], ['Mức L (%)', '52.3', C.blue], ['LAH-100', 'OK', C.green], ['Áp P (bar)', '3.00']],
    [[xs((i) => 396 - 0.85 * 120 * (1 - Math.exp(-i / 9)) - 60), C.red], [xs((i) => (i < 4 ? 336 : 216)), C.amber], [xs((i) => (i < 4 ? 340 : 300 - 60 * Math.exp(-i / 6))), C.green]]);
  hmi('hmi-loop101.svg', 'R-101 · Vòng 101 — PIC-101 / FIC-101A / FIC-101B',
    { conn: ['IP PLC', '192.168.0.1', 'Rack/Slot', '0 / 1'], set: [['PSP (bar)', '3.00'], ['PKp (%/bar)', '300'], ['PKd (%·s/bar)', '40'], ['FKp', '0.30'], ['DB (%)', '1.0'], ['[Ghi xuống PLC]', '']] },
    [['P (bar)', '3.00', '#7b52c7'], ['u PIC (%)', '-1.4'], ['Chế độ', 'NẠP N2', C.green], ['FSPA / FA', '1.7 / 1.6'], ['FSPB / FB', '0 / 0'], ['PSV', 'đóng', C.green]],
    [[xs((i) => 396 - 150 * (1 - Math.exp(-i / 7))), '#7b52c7'], [xs(() => 246), C.amber], [xs((i) => 260 + 120 * (1 - Math.exp(-i / 5))), C.green]]);
}

for (const [f, s] of Object.entries(files)) { writeFileSync(join(OUT, f), s); console.log('wrote', f, (s.length / 1024).toFixed(1), 'KB'); }
