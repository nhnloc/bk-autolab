// Phần 7 — Ôn tập thi cuối kỳ EE3017 (đề 2222): bồn phản ứng R-101.
// L31 = Bài 1 (PLC: I/O, giám sát mức + khóa V-1, vòng nhiệt độ 102 PD + PWM).
// L32 = Bài 3 (vòng áp suất 101: PIC-101 PD → phân dải → FIC-101A / FIC-101B bộ P).
// L33 = Bài 2 (card STM32 + RS232) — không có PLC: card ảo + phần mềm giám sát (src/app/pages/cardLab.js).
// Quy ước như process.js: DB "Ctrl"; mọi bộ điều khiển chạy trong OB30 chu kỳ 100 ms (đề: Ts = 100 ms).
import { F, num, rd, wr, f1, record, mean, std, cyclicObs, startRun, estopCheck, stepInfo } from './process.js';

/* ------------------------------------------------------------------ */
/* Project khởi đầu                                                    */
/* ------------------------------------------------------------------ */

const RUN_BASE = `// ===== Chạy / dừng (viết sẵn) =====
IF "Start" AND "Stop" AND "EStop" AND "AutoMan" THEN "Ctrl".Run := TRUE; END_IF;
IF NOT "Stop" OR NOT "EStop" THEN "Ctrl".Run := FALSE; END_IF;
"H_Run" := "Ctrl".Run;
`;

/** Main viết sẵn cho L32: chuẩn hóa, chạy/dừng, V-1/V-2 theo giao diện, khóa V-1 khi mức cao (đã làm ở L31). */
const L32_MAIN = `// ===== Viết sẵn (đã làm ở Bài 1 / L31) =====
"Ctrl".L := SCALE_X(MIN := 0.0, VALUE := NORM_X(MIN := 0, VALUE := "LIT100", MAX := 27648), MAX := 100.0);      // %
"Ctrl".P := SCALE_X(MIN := 0.0, VALUE := NORM_X(MIN := 0, VALUE := "PT101", MAX := 27648), MAX := 10.0);        // bar
"Ctrl".FPVA := SCALE_X(MIN := 0.0, VALUE := NORM_X(MIN := 0, VALUE := "FT101A", MAX := 27648), MAX := 150.0);   // Nm³/h
"Ctrl".FPVB := SCALE_X(MIN := 0.0, VALUE := NORM_X(MIN := 0, VALUE := "FT101B", MAX := 27648), MAX := 150.0);   // Nm³/h
IF "Start" AND "Stop" AND "EStop" AND "AutoMan" THEN "Ctrl".Run := TRUE; END_IF;
IF NOT "Stop" OR NOT "EStop" THEN "Ctrl".Run := FALSE; END_IF;
"H_Run" := "Ctrl".Run;
// Vòng 100: mức cao → khóa V-1 (vùng trễ 5 %)
IF "Ctrl".L >= 80.0 THEN "Ctrl".LevelHi := TRUE; ELSIF "Ctrl".L <= 75.0 THEN "Ctrl".LevelHi := FALSE; END_IF;
"H_LevelHi" := "Ctrl".LevelHi;
IF "Ctrl".Run AND NOT "Ctrl".LevelHi THEN
  "V1" := REAL_TO_INT(LIMIT(MN := 0.0, IN := "Ctrl".V1_SP, MX := 100.0) * 276.48);
ELSE
  "V1" := 0;
END_IF;
IF "Ctrl".Run THEN "V2" := REAL_TO_INT(LIMIT(MN := 0.0, IN := "Ctrl".V2_SP, MX := 100.0) * 276.48); ELSE "V2" := 0; END_IF;
"TCV102" := 0;   // vòng 102 không dùng trong bài này
// Xuất hai van khí theo OUTA / OUTB do OB30 tính
IF "Ctrl".Run THEN
  "FCV101A" := REAL_TO_INT(LIMIT(MN := 0.0, IN := "Ctrl".OUTA, MX := 100.0) * 276.48);
  "FCV101B" := REAL_TO_INT(LIMIT(MN := 0.0, IN := "Ctrl".OUTB, MX := 100.0) * 276.48);
ELSE
  "FCV101A" := 0; "FCV101B" := 0;
END_IF;
`;

const S = {
  L31: {
    fields: [
      F('Run', 'Bool', 'FALSE'), F('L', 'Real', 0.0, 'Mức LIT-100 (%)'), F('P', 'Real', 0.0, 'Áp suất PT-101 (bar)'), F('T', 'Real', 0.0, 'Nhiệt độ TT-102 (°C)'),
      F('LH', 'Real', 80.0, 'Mức an toàn (%) — vượt thì khóa V-1'), F('LHyst', 'Real', 5.0, 'Vùng trễ mở lại V-1 (%)'), F('LL', 'Real', 15.0, 'Mức thấp nhất cho phép gia nhiệt (%)'),
      F('LevelHi', 'Bool', 'FALSE', 'Báo mức cao LAH-100'), F('V1_SP', 'Real', 0.0, 'Độ mở V-1 đặt từ giao diện (%)'), F('V2_SP', 'Real', 0.0, 'Độ mở V-2 đặt từ giao diện (%)'),
      F('TSP', 'Real', 60.0, 'Nhiệt độ đặt (°C)'), F('Ts', 'Real', 0.1, 'Chu kỳ lấy mẫu (s)'), F('Tf', 'Real', 1.0, 'Lọc TT-102 (s)'),
      F('Kp', 'Real', 0.0, '%/°C'), F('Kd', 'Real', 0.0, '%·s/°C'), F('U0', 'Real', 0.0, 'Độ lệch đầu ra bộ PD (%)'),
      F('TPVf', 'Real', 0.0, 'Nhiệt độ sau lọc'), F('TPVf1', 'Real', 0.0, 'TPVf chu kỳ trước'), F('E', 'Real', 0.0), F('D', 'Real', 0.0), F('TOUT', 'Real', 0.0, 'Độ rộng xung TCV-102 (%)'),
    ],
    blocks: [
      { name: 'Main', number: 1, source: `// L31 — Bài 1, đề EE3017 mã 2222. Bảng tag = Câu 1.1 (địa chỉ AI/AQ/PWM của S7-1200 + SM 1231 + SM 1232).
${RUN_BASE}
// Câu 1.1 — chuẩn hóa: "Ctrl".L (0..100 %) từ "LIT100", "Ctrl".P (0..10 bar) từ "PT101", "Ctrl".T (0..150 °C) từ "TT102".
// Câu 1.2 — giám sát mức (vòng 100):
//   L >= LH → "Ctrl".LevelHi := TRUE, "H_LevelHi" sáng, KHÓA V-1 ("V1" := 0) dù giao diện đặt bao nhiêu.
//   L <= LH − LHyst → LevelHi := FALSE, V-1 lại theo "Ctrl".V1_SP.
//   Khi chạy: "V1" := V1_SP·276,48 (nếu không khóa), "V2" := V2_SP·276,48. Không chạy: hai van đóng (thường đóng).
// Câu 1.3 — vòng 102 viết trong OB30 "TIC102" (100 ms). Ở đây xuất "TCV102" := REAL_TO_INT("Ctrl".TOUT) (PWM 0..100).
` },
      { name: 'TIC102', number: 30, cycleMs: 100, source: `// OB30 — TIC-102, bộ PD, Ts = 100 ms (= chu kỳ OB30 = "Ctrl".Ts).
// 1) Lọc: TPVf += Ts/(Tf + Ts)·(T − TPVf)
// 2) e = TSP − TPVf;  D = −Kd·(TPVf − TPVf1)/Ts  (đạo hàm theo PV — không giật khi đổi SP)
// 3) TOUT = LIMIT(0, U0 + Kp·e + D, 100);  TPVf1 := TPVf
// 4) Không Run hoặc L < LL (tấm gia nhiệt không được chạy khô) → TOUT := 0.
` },
    ],
    watch: ['"Ctrl".L', '"Ctrl".T', '"Ctrl".TSP', '"Ctrl".TOUT', '"Ctrl".V1_SP', '"Ctrl".LevelHi'],
  },
  L32: {
    fields: [
      F('Run', 'Bool', 'FALSE'), F('L', 'Real', 0.0, 'Mức (%)'), F('P', 'Real', 0.0, 'Áp suất PT-101 (bar)'), F('LevelHi', 'Bool', 'FALSE'),
      F('V1_SP', 'Real', 0.0, 'Độ mở V-1 (%)'), F('V2_SP', 'Real', 0.0, 'Độ mở V-2 (%)'),
      F('PSP', 'Real', 3.0, 'Áp suất đặt (bar)'), F('Ts', 'Real', 0.1, 'Chu kỳ lấy mẫu (s)'), F('Tf', 'Real', 0.3, 'Lọc PT-101 (s)'),
      F('PKp', 'Real', 0.0, 'PIC: %/bar'), F('PKd', 'Real', 0.0, 'PIC: %·s/bar'), F('PPVf', 'Real', 0.0), F('PPVf1', 'Real', 0.0), F('PE', 'Real', 0.0), F('PD', 'Real', 0.0),
      F('POUT', 'Real', 0.0, 'Ngõ ra PIC −100..+100 % (< 0 nạp N2, > 0 xả)'), F('DB', 'Real', 1.0, 'Vùng chết quanh 0 (%)'),
      F('FMaxA', 'Real', 120.0, 'Lưu lượng lớn nhất FCV-101A (Nm³/h)'), F('FMaxB', 'Real', 120.0, 'Lưu lượng lớn nhất FCV-101B ở 3 bar (Nm³/h)'),
      F('FSPA', 'Real', 0.0, 'Điểm đặt FIC-101A (Nm³/h)'), F('FSPB', 'Real', 0.0, 'Điểm đặt FIC-101B (Nm³/h)'), F('FPVA', 'Real', 0.0, 'FT-101A (Nm³/h)'), F('FPVB', 'Real', 0.0, 'FT-101B (Nm³/h)'),
      F('FKp', 'Real', 0.0, 'FIC: %/(Nm³/h)'), F('OUTA', 'Real', 0.0, 'Độ mở FCV-101A (%)'), F('OUTB', 'Real', 0.0, 'Độ mở FCV-101B (%)'),
    ],
    blocks: [
      { name: 'Main', number: 1, source: L32_MAIN },
      { name: 'Loop101', number: 30, cycleMs: 100, source: `// OB30 — Vòng 101 (Bài 3), Ts = 100 ms cho cả PIC và hai FIC (đề: chu kỳ lấy mẫu giống nhau).
// 1) PIC-101 (PD), tác động NGHỊCH: áp cao hơn SP → u > 0 → xả.
//      PPVf += Ts/(Tf + Ts)·(P − PPVf);  PE = PPVf − PSP;  PD = PKd·(PPVf − PPVf1)/Ts
//      POUT = LIMIT(−100, PKp·PE + PD, 100);  PPVf1 := PPVf
// 2) Phân dải (split range), có vùng chết DB:
//      POUT < −DB → FSPA = −POUT/100·FMaxA, FSPB = 0      (nạp Nitrogen)
//      POUT >  DB → FSPB =  POUT/100·FMaxB, FSPA = 0      (xả ra VENT)
//      còn lại   → FSPA = FSPB = 0
// 3) FIC-101A / FIC-101B — bộ P có độ lệch (bias) theo đặc tính van:
//      OUTA = LIMIT(0, FSPA/FMaxA·100 + FKp·(FSPA − FPVA), 100); OUTB tương tự. FSP = 0 → đóng hẳn van (OUT = 0).
// Không Run: POUT, FSPA, FSPB, OUTA, OUTB := 0.
` },
    ],
    watch: ['"Ctrl".P', '"Ctrl".PSP', '"Ctrl".POUT', '"Ctrl".FSPA', '"Ctrl".FPVA', '"Ctrl".FSPB', '"Ctrl".FPVB'],
  },
};

/* ------------------------------------------------------------------ */
/* Kịch bản chấm                                                       */
/* ------------------------------------------------------------------ */

const pct = (c, tag) => (+c.m.outputs[tag] || 0) / 276.48;
const near = (a, b, tol) => Number.isFinite(a) && Math.abs(a - b) <= tol;

/** Chỉ chấp nhận OB ngắt chu kỳ đúng 100 ms và "Ctrl".Ts = 0,1 s (đề cho Ts = 100 ms). */
function checkTs100(c, pts, gate) {
  const obs = cyclicObs(c.project);
  const ts = num(rd(c, '"Ctrl".Ts')) * 1000;
  const ok = obs.some((o) => o.ms === 100) && Math.abs(ts - 100) < 1;
  c.add('ts', 'Chu kỳ lấy mẫu đúng đề: OB ngắt chu kỳ 100 ms và "Ctrl".Ts = 0,1 s', pts, gate && ok,
    ok ? '' : `OB ngắt chu kỳ: ${obs.map((o) => `${o.name} = ${o.ms} ms`).join(', ') || '—'}; "Ctrl".Ts = ${f1(ts / 1000, 3)} s`);
}

async function gradeL31(c) {
  const { m } = c;
  c.set('ColdWater', false); c.set('N2Low', false); c.set('GasLoad', false);
  wr(c, '"Ctrl".V1_SP', 30); wr(c, '"Ctrl".V2_SP', 20); wr(c, '"Ctrl".TSP', 60);
  await c.run(2000);
  const idle = !m.outputs.H_Run && !(+m.outputs.TCV102 > 0) && !(+m.outputs.V1 > 0) && !(+m.outputs.V2 > 0);
  await startRun(c);
  await c.run(2000);
  // Câu 1.1 — chuẩn hóa
  const sc = near(num(rd(c, '"Ctrl".L')), m.level, 1.0) && near(num(rd(c, '"Ctrl".T')), m.Tm, 1.5) && near(num(rd(c, '"Ctrl".P')), m.pg, 0.06);
  c.add('scale', 'Chuẩn hóa analog: "Ctrl".L (%), "Ctrl".P (bar), "Ctrl".T (°C)', 5, sc,
    `L = ${f1(num(rd(c, '"Ctrl".L')))} (thật ${f1(m.level)}), P = ${f1(num(rd(c, '"Ctrl".P')), 2)} (thật ${f1(m.pg, 2)}), T = ${f1(num(rd(c, '"Ctrl".T')))} (thật ${f1(m.Tm)})`);
  // V-1 / V-2 đặt tay từ giao diện
  const manOk = near(pct(c, 'V1'), 30, 1.5) && near(pct(c, 'V2'), 20, 1.5);
  c.add('manual', 'V-1, V-2 xuất 4–20 mA theo "Ctrl".V1_SP / V2_SP (đặt từ giao diện)', 5, manOk, `V1 = ${f1(pct(c, 'V1'))} %, V2 = ${f1(pct(c, 'V2'))} %`);
  wr(c, '"Ctrl".V1_SP', 20); wr(c, '"Ctrl".V2_SP', 20);
  // Câu 1.3 — vòng 102
  await c.run(180000);
  wr(c, '"Ctrl".TSP', 80);
  const s = await record(c, 200000, 500, () => m.Tm);
  const st = stepInfo(s, 80, 60, 2, 500, 60);
  const ok0 = Math.max(...s) > 70;
  c.add('over', 'TIC-102: vọt lố ≤ 4 °C khi TSP 60 → 80 °C', 10, ok0 && st.over <= 4, `Vọt lố ${f1(st.over)} °C`);
  c.add('settle', 'TIC-102: vào dải ±2 °C trong 150 s', 10, ok0 && st.settleMs <= 150000, `Thời gian xác lập ${f1(st.settleMs / 1000, 0)} s`);
  c.add('ss', 'TIC-102: sai lệch tĩnh ≤ 1,5 °C (bộ PD cần độ lệch U0 phù hợp)', 10, ok0 && st.ss <= 1.5, `Sai lệch trung bình 30 s cuối ${f1(st.ss, 2)} °C`);
  const pw = await record(c, 10000, 100, () => +m.outputs.TCV102 || 0);
  c.add('smooth', 'Ngõ ra PWM êm khi xác lập (σ < 6 %) — lọc trước khâu D', 5, ok0 && std(pw) < 6, `σ(TCV102) = ${f1(std(pw), 2)} %`);
  checkTs100(c, 10, ok0);
  // Câu 1.2 — giám sát mức, khóa V-1
  wr(c, '"Ctrl".V2_SP', 0); wr(c, '"Ctrl".V1_SP', 100);
  let lockOk = true, seenHi = false, maxL = 0, hiMs = 0;
  await record(c, 150000, 100, () => {
    maxL = Math.max(maxL, m.level);
    if (m.level >= 79.5) seenHi = true;
    hiMs = m.level > 80.3 ? hiMs + 100 : 0;
    if (hiMs > 3000 && (pct(c, 'V1') > 1 || !m.outputs.H_LevelHi)) lockOk = false;   // quá 80 % hơn 3 s mà V-1 chưa đóng
    return 0;
  });
  c.add('lock', 'Mức vượt mức an toàn LH = 80 %: khóa V-1 (dù V1_SP = 100 %) và bật H_LevelHi; mức không vượt 83 %', 15,
    seenHi && lockOk && maxL <= 83, !seenHi ? `Mức cao nhất ${f1(maxL)} % — chưa tới 80 %?` : !lockOk ? 'V-1 vẫn mở hoặc H_LevelHi tắt khi mức > 81 %' : `Mức cao nhất ${f1(maxL)} %`);
  wr(c, '"Ctrl".V2_SP', 60);
  let reopened = false;
  await record(c, 120000, 200, () => { if (m.level < 76 && pct(c, 'V1') > 90 && !m.outputs.H_LevelHi) reopened = true; return 0; });
  c.add('reopen', 'Mức xuống dưới LH − LHyst: bỏ khóa, V-1 lại theo V1_SP, H_LevelHi tắt', 5, seenHi && lockOk && reopened, reopened ? '' : 'V-1 không mở lại khi mức đã thấp');
  // khóa gia nhiệt khi mức thấp
  wr(c, '"Ctrl".V1_SP', 0); wr(c, '"Ctrl".V2_SP', 100);
  let heatLow = false, low = false;
  await record(c, 400000, 200, () => { if (m.level < 13) { low = true; if (+m.outputs.TCV102 > 0) heatLow = true; } return 0; });
  c.add('dry', 'Mức < LL = 15 %: tắt TCV-102 (không gia nhiệt khi bồn gần cạn)', 10, ok0 && low && !heatLow, !low ? 'Mức không xuống dưới 13 %' : heatLow ? 'TCV102 vẫn > 0 khi mức < 13 %' : '');
  wr(c, '"Ctrl".V2_SP', 0); wr(c, '"Ctrl".V1_SP', 40);
  await c.run(60000); wr(c, '"Ctrl".V1_SP', 0);
  c.add('idle', 'Không xuất van / PWM trước khi nhấn Start', 5, idle && ok0, idle ? '' : 'Có ngõ ra bật trước khi nhấn Start');
  await estopCheck(c, 10, ok0, 'TCV102');
}

async function gradeL32(c) {
  const { m } = c;
  c.set('ColdWater', false); c.set('N2Low', false); c.set('GasLoad', false);
  wr(c, '"Ctrl".PSP', 3.0);
  await c.run(2000);
  const idle = !m.outputs.H_Run && !(+m.outputs.FCV101A > 0) && !(+m.outputs.FCV101B > 0);
  let both = 0;
  const watch = () => { if (m.x.A > 0.05 && m.x.B > 0.05) both += 1; };
  await startRun(c);
  // nạp từ 1 bar lên 3 bar
  const fill = await record(c, 10000, 100, () => { watch(); return [pct(c, 'FCV101A'), pct(c, 'FCV101B')]; });
  const filling = mean(fill.slice(-50).map((x) => x[0])) > 5 && Math.max(...fill.slice(-50).map((x) => x[1])) < 1;
  const sc = near(num(rd(c, '"Ctrl".FPVA')), m.fam, 3) && near(num(rd(c, '"Ctrl".P')), m.pg, 0.06);
  c.add('scale', 'Chuẩn hóa FT-101A / FT-101B (Nm³/h) và PT-101 (bar)', 5, sc, `FPVA = ${f1(num(rd(c, '"Ctrl".FPVA')))} (thật ${f1(m.fam)}), P = ${f1(num(rd(c, '"Ctrl".P')), 2)} (thật ${f1(m.pg, 2)})`);
  c.add('fillA', 'Áp thấp hơn SP (u < 0): mở FCV-101A nạp N2, FCV-101B đóng', 10, filling, `FCV-101A trung bình ${f1(mean(fill.slice(-50).map((x) => x[0])))} %, FCV-101B lớn nhất ${f1(Math.max(...fill.slice(-50).map((x) => x[1])))} %`);
  const r1 = await record(c, 80000, 200, () => { watch(); return m.pg; });
  const reach = r1.slice(-50).every((y) => Math.abs(y - 3) < 0.06);
  c.add('reach', 'Đạt PSP = 3,0 bar (±0,06 bar) — PD trên quá trình tích phân không có sai lệch tĩnh', 10, reach, `Áp suất cuối ${f1(r1[r1.length - 1], 3)} bar`);
  wr(c, '"Ctrl".PSP', 4.0);
  const s = await record(c, 60000, 200, () => { watch(); return m.pg; });
  const st = stepInfo(s, 4, 3, 0.06, 200, 50);
  const ok0 = reach && Math.max(...s) > 3.7;
  c.add('over', 'PSP 3 → 4 bar: vọt lố ≤ 0,2 bar', 10, ok0 && st.over <= 0.2, `Vọt lố ${f1(st.over, 3)} bar`);
  c.add('settle', 'PSP 3 → 4 bar: vào dải ±0,06 bar trong 40 s', 10, ok0 && st.settleMs <= 40000, `Thời gian xác lập ${f1(st.settleMs / 1000, 1)} s`);
  wr(c, '"Ctrl".PSP', 2.5);
  let ventB = 0, ventA = 0;
  const s2 = await record(c, 60000, 200, () => { watch(); if (m.pg > 2.8) { ventB = Math.max(ventB, pct(c, 'FCV101B')); ventA = Math.max(ventA, pct(c, 'FCV101A')); } return m.pg; });
  const st2 = stepInfo(s2, 2.5, 4, 0.06, 200, 50);
  c.add('ventB', 'PSP 4 → 2,5 bar (u > 0): xả qua FCV-101B, FCV-101A đóng; vào ±0,06 bar trong 40 s', 10, ok0 && ventB > 10 && ventA < 1 && st2.settleMs <= 40000,
    `FCV-101B lớn nhất ${f1(ventB)} %, FCV-101A lớn nhất ${f1(ventA)} %, xác lập ${f1(st2.settleMs / 1000, 1)} s`);
  // nhiễu: nạp nước nóng (mức dâng nén khí) và phản ứng sinh khí
  wr(c, '"Ctrl".V1_SP', 60);
  const d1 = await record(c, 40000, 200, () => { watch(); return m.pg; });
  wr(c, '"Ctrl".V1_SP', 0);
  c.set('GasLoad', true);
  const inner = [];
  const d2 = await record(c, 40000, 200, () => {
    watch();
    const fsp = num(rd(c, '"Ctrl".FSPB'));
    if (fsp > 5) inner.push(Math.abs(fsp - m.fbm));
    return m.pg;
  });
  c.set('GasLoad', false);
  const dev1 = Math.max(...d1.map((y) => Math.abs(y - 2.5))), dev2 = Math.max(...d2.slice(-50).map((y) => Math.abs(y - 2.5)));
  c.add('dist', 'Nhiễu: nạp V-1 60 % (mức dâng) lệch ≤ 0,2 bar; phản ứng sinh khí +15 Nm³/h: sau 30 s lệch ≤ 0,2 bar', 10, ok0 && dev1 <= 0.2 && dev2 <= 0.2,
    `Lệch lớn nhất khi nạp nước ${f1(dev1, 3)} bar; lệch khi sinh khí ${f1(dev2, 3)} bar`);
  const tail = inner.slice(-50);
  c.add('inner', 'FIC-101B (bộ P + bias) bám điểm đặt lưu lượng khi xả ổn định: sai lệch trung bình < 2 Nm³/h', 5, ok0 && tail.length >= 20 && mean(tail) < 2,
    tail.length < 20 ? 'FIC-101B không nhận điểm đặt khi có khí sinh ra (FSPB ≈ 0)' : `Sai lệch trung bình ${f1(mean(tail), 2)} Nm³/h`);
  await c.run(20000);
  c.add('both', 'Không bao giờ mở đồng thời FCV-101A và FCV-101B (> 5 % quá 1 s)', 10, ok0 && both * 0.1 <= 1.0, both ? `Hai van cùng mở ${f1(both * 0.1, 1)} s` : '');
  checkTs100(c, 5, ok0);
  c.add('idle', 'Không mở van khí trước khi nhấn Start', 5, idle && ok0, idle ? '' : 'Có van mở trước khi nhấn Start');
  await estopCheck(c, 10, ok0, 'FCV101A');
}

/* ------------------------------------------------------------------ */
/* Nội dung bài lab                                                    */
/* ------------------------------------------------------------------ */

const SAFE = 'Start (Auto, Stop và Dừng khẩn không nhấn) bắt đầu điều khiển; Stop/Dừng khẩn đóng mọi van (thường đóng), PWM = 0; nhả Dừng khẩn không tự chạy lại.';
const SETUP = { ColdWater: false, N2Low: false, GasLoad: false };

export const REACTOR_LABS = [
  {
    id: 'L31', part: 7, week: 21, machineId: 'reactor', level: 3, durationMin: 150, process: true, setup: SETUP,
    title: 'Ôn thi Bài 1: PLC S7-1200 — I/O, giám sát mức, vòng nhiệt độ 102 (PD + PWM)',
    objectives: ['Câu 1.1: chọn I/O, module mở rộng, sơ đồ đấu nối 4–20 mA, địa chỉ vùng nhớ', 'Câu 1.2: giám sát mức, khóa V-1 khi mức cao hơn mức an toàn', 'Câu 1.3: vòng 102 — bộ PD rời rạc Ts = 100 ms trong OB30, xuất PWM', 'Câu 1.4: chuẩn bị DB cho phần mềm giám sát C# (S7 protocol)'],
    tasks: [
      'Câu 1.1 — xem bảng tag (đã cấu hình): LIT-100, PT-101, TT-102, FT-101A, FT-101B vào SM 1231 AI8; FCV-101A, FCV-101B, V-1, V-2 ra SM 1232 AQ4; TCV-102 là PWM1 (%QW1000). Vẽ sơ đồ đấu nối như trong bài giảng.',
      'Chuẩn hóa: "Ctrl".L (%), "Ctrl".P (bar), "Ctrl".T (°C).',
      'Câu 1.2 — L ≥ LH (80 %) → LevelHi, H_LevelHi, "V1" := 0 dù V1_SP lớn; L ≤ LH − LHyst → V-1 lại theo V1_SP. V-2 theo V2_SP.',
      'Câu 1.3 — OB30 "TIC102" (100 ms): lọc TT-102, PD có độ lệch U0, TOUT 0..100 %; Main xuất "TCV102" := REAL_TO_INT(TOUT). L < LL → TOUT = 0.',
      'Yêu cầu TIC-102: TSP 60 → 80 °C vọt lố ≤ 4 °C, vào ±2 °C trong 150 s, sai lệch tĩnh ≤ 1,5 °C.',
      'Câu 1.4 — mở tab HMI và bảng theo dõi: đây là các biến DB mà chương trình C# đọc/ghi qua S7 (DB1, "Optimized block access" tắt).',
      SAFE,
    ],
    hints: ['Mô hình nhiệt: xác lập T = 30 + 1·u (°C, u = % PWM), τ ≈ 60 s ở 50 % mức, trễ ≈ 2 s. Độ lệch hợp lý: U0 = (TSP − 30)/1.', 'Gợi ý chỉnh: Kp ≈ 8 %/°C, Kd ≈ 40 %·s/°C, Tf ≈ 1 s. Không lọc thì khâu D khuếch đại nhiễu ở Ts = 100 ms.', 'Bộ chấm đổi V1_SP / V2_SP như người vận hành trên giao diện.'],
    grading: { scenario: gradeL31 },
  },
  {
    id: 'L32', part: 7, week: 21, machineId: 'reactor', level: 4, durationMin: 150, process: true, setup: SETUP,
    title: 'Ôn thi Bài 3: vòng áp suất 101 — tầng PIC (PD) → FIC-101A/B (P), phân dải',
    objectives: ['Câu 3.1: lưu đồ giải thuật + chương trình PLC vòng 101: điều khiển tầng + phân dải (split range)', 'PIC tác động nghịch: u < 0 nạp N2 qua FIC-101A, u > 0 xả VENT qua FIC-101B', 'Bộ PD trên quá trình tích phân (áp suất bình kín) và bộ P có bias cho vòng lưu lượng', 'Câu 3.2: giao diện C# thiết lập và giám sát vòng 101'],
    tasks: [
      'Main đã viết sẵn chuẩn hóa, chạy/dừng, V-1/V-2, khóa mức cao, xuất "FCV101A"/"FCV101B" từ OUTA/OUTB.',
      'OB30 "Loop101" (100 ms): PIC-101 PD → POUT (−100..+100 %) → phân dải có vùng chết → FSPA / FSPB → FIC-101A / FIC-101B bộ P → OUTA / OUTB.',
      'Yêu cầu: từ 1 bar lên PSP = 3 bar bằng FCV-101A; 3 → 4 bar vọt lố ≤ 0,2 bar, xác lập 40 s; 4 → 2,5 bar xả bằng FCV-101B; hai van không bao giờ cùng mở.',
      'Nhiễu: nạp nước nóng (mức dâng nén khí) và "Phản ứng sinh khí" — áp suất lệch ≤ 0,2 bar.',
      'Thí nghiệm: PKd = 0 — điều gì xảy ra? Vì sao PD (không có I) vẫn hết sai lệch khi đổi SP nhưng còn lệch khi có khí sinh ra liên tục?',
      SAFE,
    ],
    hints: ['Không nạp/xả thì áp đứng yên → quá trình tích phân: 1 % độ mở FCV-101A ≈ 1,2 Nm³/h ≈ 0,7 mbar/s ở 50 % mức.', 'Gợi ý: PKp ≈ 300 %/bar, PKd ≈ 40 %·s/bar, Tf ≈ 0,3 s; FKp ≈ 0,3 %/(Nm³/h), DB ≈ 1 %.', 'FIC bộ P thuần (không bias) sẽ không bao giờ đạt điểm đặt: OUT = Kp·e cần e ≠ 0 để van mở.'],
    grading: { scenario: gradeL32 },
  },
  {
    id: 'L33', part: 7, week: 21, machineId: 'reactor', level: 4, durationMin: 150, card: true, setup: SETUP,
    title: 'Ôn thi Bài 2: card STM32 + RS232 57600-N-8-1, phần mềm giám sát vòng 100 và 102',
    objectives: ['Câu 2.1: thiết kế card — 5 ngõ vào 4–20 mA, 4 ngõ ra 4–20 mA, 1 ngõ ra PWM, RS232, ADC/DAC ≥ 10 bit', 'Câu 2.2: firmware STM32 (HAL): ADC + DMA, DAC ngoài, PWM, UART ngắt, xử lý khung @CMD…\\r\\n', 'Câu 2.3: hàm C# khởi tạo kết nối, đọc ngõ vào, xuất ngõ ra', 'Câu 2.4: phần mềm giám sát vòng 100 và 102 (PD chạy trên máy tính)'],
    tasks: [
      'Kết nối COM ảo (57600-N-8-1) tới card STM32 ảo đang gắn vào bồn R-101.',
      'Gõ khung lệnh ở terminal: @CON0000000000 (kết nối), @RAI0300000000 (đọc TT-102), @RAA0000000000 (đọc cả 5 ngõ vào), @WAO0300002400 (V-1 = 50 %), @PWM0100000500 (TCV-102 = 50 %) — quan sát phản hồi, đèn TX/RX, van trên P&ID.',
      'Bật phần mềm giám sát: vòng 100 (mức, khóa V-1) và vòng 102 (PD, Ts = 100 ms) chạy trên "máy tính" — chỉ trao đổi với card qua khung truyền.',
      'Đối chiếu từng khung trên nhật ký với code C# và firmware trong bài giảng.',
    ],
    hints: ['Khung luôn dài 16 byte: "@" + 3 byte lệnh + 10 byte dữ liệu + "\\r\\n".', 'ADC 12 bit: 4–20 mA qua điện trở 150 Ω → 0,6–3,0 V → mã 745..3723.'],
    grading: null,
  },
];
for (const l of REACTOR_LABS) if (S[l.id]) l.starterSpec = S[l.id];
