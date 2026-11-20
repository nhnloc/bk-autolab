// Phần 6 (tiếp) — Bồn chứa T-301: điều khiển MỨC (tích phân, chậm) và LƯU LƯỢNG (nhanh, nhiễu), điều khiển tầng.
// Quy ước như process.js: DB "Ctrl". Mức: SP / PV (mm). Lưu lượng: FSP / FPV (L/min). OUT = độ mở van FV-301 (%).
import { F, num, rd, wr, f1, record, mean, std, cyclicObs, checkTs, startRun, estopCheck, stepInfo } from './process.js';

/* ------------------------------------------------------------------ */
/* Project khởi đầu                                                    */
/* ------------------------------------------------------------------ */

const TANK_BASE = `// ===== Viết sẵn (như L27): chuẩn hóa LT-301 / FT-301, chạy/dừng, an toàn =====
"Ctrl".PV := SCALE_X(MIN := 0.0, VALUE := NORM_X(MIN := 0, VALUE := "LT301", MAX := 27648), MAX := 2000.0);    // mm
"Ctrl".FPV := SCALE_X(MIN := 0.0, VALUE := NORM_X(MIN := 0, VALUE := "FT301", MAX := 27648), MAX := 200.0);   // L/min
IF NOT "LSHH301" THEN "Ctrl".Fault := TRUE; END_IF;                 // sắp tràn
IF "Reset" AND "LSHH301" THEN "Ctrl".Fault := FALSE; END_IF;
IF "Start" AND "Stop" AND "EStop" AND NOT "Ctrl".Fault THEN "Ctrl".Run := TRUE; END_IF;
IF NOT "Stop" OR NOT "EStop" OR "Ctrl".Fault THEN "Ctrl".Run := FALSE; END_IF;
"H_Run" := "Ctrl".Run;
"H_Fault" := "Ctrl".Fault;
// Van FV-301 theo OUT (0..100 %); bơm chỉ chạy khi van mở ≥ 5 % (tránh bơm "tắc đầu đẩy")
IF "Ctrl".Run THEN "FV301" := REAL_TO_INT(LIMIT(MN := 0.0, IN := "Ctrl".OUT, MX := 100.0) * 276.48); ELSE "FV301" := 0; END_IF;
"P301" := "Ctrl".Run AND "Ctrl".OUT >= 5.0;
`;

const S = {
  L27: {
    fields: [F('SP', 'Real', 1000.0, 'Mức đặt (mm)'), F('Hyst', 'Real', 400.0, 'Độ rộng vùng trễ (mm)'), F('PV', 'Real', 0.0, 'Mức đo (mm)'),
      F('Run', 'Bool', 'FALSE'), F('Fault', 'Bool', 'FALSE'), F('Fill', 'Bool', 'FALSE', 'Đang cấp nước'), F('TOff', 'TON', '', 'Thời gian nghỉ tối thiểu của bơm')],
    blocks: [{ name: 'Main', number: 1, source: `// L27 — Điều khiển mức ON/OFF có vùng trễ (bơm cấp P-301 + van FV-301 mở hết).
// 1) "Ctrl".PV (mm) từ "LT301" (0..27648 = 0..2000 mm).
// 2) Cấp nước (Fill) khi PV <= SP − Hyst/2, ngừng khi PV >= SP + Hyst/2; ở giữa giữ nguyên.
//    Cấp nước: "FV301" := 27648 (van mở 100 %) rồi mới chạy "P301"; ngừng: tắt "P301" và đóng van.
//    Bơm nghỉ ít nhất 5 s giữa hai lần chạy ("Ctrl".TOff).
// 3) LSHH301 = 0 (sắp tràn) → dừng bơm, đóng van, H_Fault chốt tới khi Reset. H_Level sáng khi PV trong vùng trễ.
"H_Run" := "Ctrl".Run;
` }],
    watch: ['"Ctrl".SP', '"Ctrl".Hyst', '"Ctrl".PV', '"P301"'],
  },
  L28: {
    fields: [F('FSP', 'Real', 50.0, 'Lưu lượng đặt (L/min)'), F('FPV', 'Real', 0.0, 'Lưu lượng đo (L/min)'), F('PV', 'Real', 0.0, 'Mức (mm)'),
      F('Run', 'Bool', 'FALSE'), F('Fault', 'Bool', 'FALSE'), F('Ts', 'Real', 0.1, 'Chu kỳ lấy mẫu (s)'), F('Tf', 'Real', 0.3, 'Lọc FT-301 (s)'),
      F('FPVf', 'Real', 0.0, 'Lưu lượng sau lọc'), F('Kp', 'Real', 0.0, '%/(L/min)'), F('Ti', 'Real', 1.0, 's'), F('E', 'Real', 0.0), F('I', 'Real', 0.0), F('OUT', 'Real', 0.0, 'Độ mở van (%)')],
    blocks: [
      { name: 'Main', number: 1, source: TANK_BASE },
      { name: 'FIC_Loop', number: 30, cycleMs: 100, source: `// OB30 — vòng LƯU LƯỢNG FIC-301 (nhanh: van chạy hết hành trình 4 s, lưu lượng đáp ứng ≈ 0,3 s).
// 1) Lọc FT-301: FPVf += Ts/(Tf + Ts)·(FPV − FPVf)
// 2) PI: e = FSP − FPVf;  I += Kp·Ts/Ti·e (kẹp 0..100);  OUT = LIMIT(0, Kp·e + I, 100)
// Khi không Run: I := 0, OUT := 0.
` },
    ],
    watch: ['"Ctrl".FSP', '"Ctrl".FPV', '"Ctrl".OUT', '"Ctrl".I'],
  },
  L29: {
    fields: [F('SP', 'Real', 1000.0, 'Mức đặt (mm)'), F('PV', 'Real', 0.0, 'Mức đo (mm)'), F('FPV', 'Real', 0.0), F('Run', 'Bool', 'FALSE'), F('Fault', 'Bool', 'FALSE'),
      F('Mode', 'Int', 2, '1 = P, 2 = PI'), F('Ts', 'Real', 0.5, 's'), F('Tf', 'Real', 1.0, 'Lọc LT-301 (s)'), F('PVf', 'Real', 0.0),
      F('Kp', 'Real', 0.0, '%/mm'), F('Ti', 'Real', 30.0, 's'), F('U0', 'Real', 40.0, 'Độ lệch đầu ra cho bộ P (%)'), F('E', 'Real', 0.0), F('I', 'Real', 0.0), F('OUT', 'Real', 0.0, 'Độ mở van (%)')],
    blocks: [
      { name: 'Main', number: 1, source: TANK_BASE },
      { name: 'LIC_Loop', number: 30, cycleMs: 500, source: `// OB30 — vòng MỨC LIC-301. Bồn có bơm xả lưu lượng cố định → quá trình TÍCH PHÂN (không tự cân bằng).
// 1) Lọc LT-301 (sóng mặt nước): PVf += Ts/(Tf + Ts)·(PV − PVf)
// 2) Mode 1 (P):  OUT = U0 + Kp·e
//    Mode 2 (PI): I += Kp·Ts/Ti·e (chống bão hòa);  OUT = Kp·e + I
//    e = SP − PVf;  OUT giới hạn 0..100 %. Khi không Run: I := 0, OUT := 0.
` },
    ],
    watch: ['"Ctrl".SP', '"Ctrl".PV', '"Ctrl".OUT', '"Ctrl".Mode'],
  },
  L30: {
    fields: [F('SP', 'Real', 1000.0, 'Mức đặt (mm)'), F('PV', 'Real', 0.0, 'Mức đo (mm)'), F('FSP', 'Real', 0.0, 'Lưu lượng đặt = đầu ra LIC (L/min)'), F('FPV', 'Real', 0.0, 'Lưu lượng đo (L/min)'),
      F('Run', 'Bool', 'FALSE'), F('Fault', 'Bool', 'FALSE'),
      F('TsL', 'Real', 1.0, 'Chu kỳ vòng ngoài LIC (s)'), F('TsF', 'Real', 0.1, 'Chu kỳ vòng trong FIC (s)'),
      F('LKp', 'Real', 0.0, '(L/min)/mm'), F('LTi', 'Real', 30.0, 's'), F('LI', 'Real', 0.0), F('PVf', 'Real', 0.0),
      F('FKp', 'Real', 0.0, '%/(L/min)'), F('FTi', 'Real', 1.0, 's'), F('FI', 'Real', 0.0), F('OUT', 'Real', 0.0, 'Độ mở van (%)')],
    blocks: [
      { name: 'Main', number: 1, source: TANK_BASE },
      { name: 'FIC_Inner', number: 30, cycleMs: 100, source: `// OB30 — vòng TRONG (nhanh) FIC-301: bám "Ctrl".FSP do vòng ngoài đặt.
// e = FSP − FPV;  FI += FKp·TsF/FTi·e (kẹp 0..100);  OUT = LIMIT(0, FKp·e + FI, 100)
` },
      { name: 'LIC_Outer', number: 31, cycleMs: 1000, source: `// OB31 — vòng NGOÀI (chậm) LIC-301: đầu ra là LƯU LƯỢNG ĐẶT cho vòng trong.
// PVf lọc LT-301;  e = SP − PVf;  LI += LKp·TsL/LTi·e (kẹp 0..180);  FSP = LIMIT(0, LKp·e + LI, 180)
// Vòng ngoài phải chậm hơn vòng trong ít nhất 5 lần.
` },
    ],
    watch: ['"Ctrl".SP', '"Ctrl".PV', '"Ctrl".FSP', '"Ctrl".FPV', '"Ctrl".OUT'],
  },
};

/* ------------------------------------------------------------------ */
/* Kịch bản chấm                                                       */
/* ------------------------------------------------------------------ */

async function lshhCheck(c, pts, gate) {
  const { m } = c;
  m.press('TestLSHH', true); await c.run(500);
  const cut = !m.outputs.P301 && !(+m.outputs.FV301 > 0) && !!m.outputs.H_Fault;
  m.press('TestLSHH', false); await c.run(2000);
  const latched = !m.outputs.P301 && !!m.outputs.H_Fault;
  await c.press('Reset', 300); await c.run(300);
  c.add('lshh', 'LSHH-301 tác động: dừng bơm, đóng van, H_Fault chốt tới khi Reset', pts, gate && cut && latched,
    !cut ? 'Không dừng bơm / không đóng van / không bật H_Fault khi LSHH-301 = 0' : !latched ? 'Lỗi không được chốt' : '');
}

async function gradeL27(c) {
  const { m } = c;
  c.set('Drain', true); c.set('Demand', false); c.set('SupplyDrop', false);
  await c.run(3000);
  const idle = !m.outputs.P301 && !m.outputs.H_Run;
  wr(c, '"Ctrl".SP', 1000); wr(c, '"Ctrl".Hyst', 400);
  await startRun(c);
  await c.run(30000);
  const edges = { on: [], off: [] }; let last = !!m.outputs.P301, dead = 0;
  const lv = await record(c, 150000, 20, () => {
    const r = !!m.outputs.P301;
    if (r && !last) edges.on.push(m.h);
    if (!r && last) edges.off.push(m.h);
    if (r && m.x < 0.05) dead++;
    last = r; return m.h;
  });
  const lo = Math.min(...lv), hi = Math.max(...lv);
  const band = lo >= 800 - 60 && hi <= 1200 + 60 && edges.on.length >= 2;
  c.add('band', 'Mức dao động trong vùng 800–1200 mm (SP = 1000, Hyst = 400)', 25, band, `Mức thấp nhất ${f1(lo, 0)} mm, cao nhất ${f1(hi, 0)} mm, số lần chạy bơm ${edges.on.length}`);
  const onL = mean(edges.on), offL = mean(edges.off);
  c.add('edges', 'Chạy bơm ở SP − Hyst/2, dừng ở SP + Hyst/2', 15, band && Math.abs(onL - 800) <= 40 && Math.abs(offL - 1200) <= 40, `Mức khi chạy bơm ${f1(onL, 0)} mm, khi dừng ${f1(offL, 0)} mm`);
  c.add('valve', 'Van mở trước khi chạy bơm (không chạy bơm khi van đóng)', 10, band && dead * 20 < 3000, dead ? `Bơm chạy khi van đóng ${f1(dead * 0.02)} s` : '');
  wr(c, '"Ctrl".Hyst', 200);
  await c.run(20000);
  const e2 = []; last = !!m.outputs.P301;
  await record(c, 60000, 20, () => { const r = !!m.outputs.P301; if (!r && last) e2.push(m.h); last = r; return 0; });
  const usesH = e2.length >= 1 && Math.abs(mean(e2) - 1100) <= 40;
  c.add('param', 'Ngưỡng theo "Ctrl".Hyst (Hyst = 200 → dừng ở 1100 mm)', 10, band && usesH, `Mức khi dừng bơm ${f1(mean(e2), 0)} mm`);
  wr(c, '"Ctrl".Hyst', 400);
  c.add('idle', 'Không chạy bơm trước khi nhấn Start', 5, idle && band, idle ? '' : 'P301 hoặc H_Run bật trước khi nhấn Start');
  await lshhCheck(c, 15, band);
  await estopCheck(c, 10, band, 'FV301');
}

async function gradeL28(c) {
  const { m } = c;
  c.set('Drain', true); c.set('Demand', true); c.set('SupplyDrop', false);
  await c.run(2000);
  const idle = !m.outputs.P301 && !m.outputs.H_Run;
  wr(c, '"Ctrl".FSP', 50);
  await startRun(c);
  await c.run(12000);
  wr(c, '"Ctrl".FSP', 90);
  const s = await record(c, 10000, 50, () => m.q);
  const st = stepInfo(s, 90, 50, 4, 50, 40);
  const ok0 = Math.max(...s) > 70;
  c.add('over', 'Vọt lố ≤ 8 L/min khi FSP 50 → 90 L/min', 15, ok0 && st.over <= 8, `Vọt lố ${f1(st.over)} L/min`);
  c.add('settle', 'Vào dải ±4 L/min trong 8 s', 15, ok0 && st.settleMs <= 8000, `Thời gian xác lập ${f1(st.settleMs / 1000, 1)} s`);
  c.add('ss', 'Sai lệch tĩnh < 1,5 L/min', 10, ok0 && st.ss < 1.5, `Sai lệch trung bình 2 s cuối ${f1(st.ss, 2)} L/min`);
  const ref = await record(c, 4000, 20, () => (+m.outputs.FV301 || 0) / 276.48);
  c.add('smooth', 'Lệnh van êm khi xác lập (độ lệch chuẩn < 1,5 %)', 10, ok0 && std(ref) < 1.5, `σ(lệnh van) = ${f1(std(ref), 2)} %`);
  c.set('SupplyDrop', true);
  const d = await record(c, 8000, 50, () => m.q);
  const rec = mean(d.slice(-40).map((y) => Math.abs(y - 90)));
  c.set('SupplyDrop', false); await c.run(4000);
  c.add('dist', 'Áp nguồn giảm: lưu lượng trở lại ±3 L/min trong 6 s', 10, ok0 && rec < 3, `Sai lệch trung bình 2 s cuối ${f1(rec, 2)} L/min`);
  checkTs(c, 10, 20, 500, ok0);
  c.add('idle', 'Không chạy bơm trước khi nhấn Start', 5, idle && ok0, idle ? '' : 'P301 hoặc H_Run bật trước khi nhấn Start');
  await lshhCheck(c, 5, ok0);
  await estopCheck(c, 10, ok0, 'FV301');
}

async function gradeL29(c) {
  const { m } = c;
  c.set('Drain', true); c.set('Demand', false); c.set('SupplyDrop', false);
  await c.run(2000);
  wr(c, '"Ctrl".Mode', 2); wr(c, '"Ctrl".SP', 1000);
  await startRun(c);
  await c.run(80000);
  wr(c, '"Ctrl".SP', 1300);
  const s = await record(c, 90000, 200, () => m.h);
  const st = stepInfo(s, 1300, 1000, 20, 200, 100);
  const ok0 = Math.max(...s) > 1200;
  c.add('over', 'Vọt lố ≤ 120 mm khi SP 1000 → 1300 mm', 15, ok0 && st.over <= 120, `Vọt lố ${f1(st.over, 0)} mm`);
  c.add('settle', 'Vào dải ±20 mm trong 60 s', 15, ok0 && st.settleMs <= 60000, `Thời gian xác lập ${f1(st.settleMs / 1000, 0)} s`);
  c.add('ss', 'Sai lệch tĩnh < 8 mm', 10, ok0 && st.ss < 8, `Sai lệch trung bình 20 s cuối ${f1(st.ss, 1)} mm`);
  c.set('Demand', true);
  const d = await record(c, 80000, 200, () => m.h);
  const dev = Math.max(...d.map((y) => Math.abs(y - 1300)));
  const rec = mean(d.slice(-100).map((y) => Math.abs(y - 1300)));
  c.add('dist', 'Thêm tải 40 L/min: lệch lớn nhất ≤ 100 mm, sau 80 s trở lại ±10 mm', 15, ok0 && dev <= 100 && rec < 10, `Lệch lớn nhất ${f1(dev, 0)} mm, sai lệch 20 s cuối ${f1(rec, 1)} mm`);
  wr(c, '"Ctrl".Mode', 1);
  const p = await record(c, 60000, 200, () => m.h);
  const pErr = mean(p.slice(-100).map((y) => Math.abs(y - 1300)));
  wr(c, '"Ctrl".Mode', 2);
  c.add('pmode', 'Mode = 1 (bộ P) trên quá trình tích phân: còn sai lệch tĩnh khi có tải', 10, ok0 && pErr > 20 && pErr < 400, `Sai lệch với bộ P: ${f1(pErr, 0)} mm`);
  c.set('Demand', false); await c.run(5000);
  checkTs(c, 10, 100, 2000, ok0);
  await lshhCheck(c, 5, ok0);
  await estopCheck(c, 10, ok0, 'FV301');
}

async function gradeL30(c) {
  const { m } = c;
  c.set('Drain', true); c.set('Demand', false); c.set('SupplyDrop', false);
  // hai chu kỳ: vòng trong nhanh, vòng ngoài chậm, khớp TsF / TsL
  const obs = cyclicObs(c.project);
  const tsL = num(rd(c, '"Ctrl".TsL')) * 1000, tsF = num(rd(c, '"Ctrl".TsF')) * 1000;
  const has = (ts, lo, hi) => obs.some((o) => o.ms >= lo && o.ms <= hi && Math.abs(ts - o.ms) <= Math.max(1, o.ms * 0.02));
  const tsOk = has(tsF, 20, 500) && has(tsL, 200, 5000) && tsL >= 5 * tsF;
  wr(c, '"Ctrl".SP', 1000);
  await startRun(c);
  await c.run(80000);
  const tr = await record(c, 10000, 100, () => Math.abs(num(rd(c, '"Ctrl".FSP')) - m.q));
  wr(c, '"Ctrl".SP', 1300);
  const s = await record(c, 90000, 200, () => m.h);
  const st = stepInfo(s, 1300, 1000, 20, 200, 100);
  const ok0 = Math.max(...s) > 1200;
  c.add('ts', 'Hai chu kỳ lấy mẫu: vòng trong 20–500 ms, vòng ngoài 200–5000 ms, ngoài chậm hơn ≥ 5 lần, khớp TsF / TsL', 10, ok0 && tsOk,
    tsOk ? '' : `OB ngắt chu kỳ: ${obs.map((o) => `${o.name} = ${o.ms} ms`).join(', ') || '—'}; TsF = ${f1(tsF / 1000, 3)} s, TsL = ${f1(tsL / 1000, 3)} s`);
  c.add('inner', 'Vòng trong bám lưu lượng đặt (sai lệch trung bình < 3 L/min)', 10, ok0 && mean(tr) < 3, `Sai lệch FSP − FPV trung bình ${f1(mean(tr), 2)} L/min`);
  c.add('over', 'Vọt lố mức ≤ 120 mm khi SP 1000 → 1300 mm', 15, ok0 && st.over <= 120, `Vọt lố ${f1(st.over, 0)} mm`);
  c.add('settle', 'Vào dải ±20 mm trong 75 s', 10, ok0 && st.settleMs <= 75000, `Thời gian xác lập ${f1(st.settleMs / 1000, 0)} s`);
  // nhiễu phía cấp: giảm áp nguồn — vòng trong khử trước khi mức kịp đổi
  c.set('SupplyDrop', true);
  const d = await record(c, 40000, 200, () => m.h);
  const dev = Math.max(...d.map((y) => Math.abs(y - 1300)));
  c.add('supply', 'Áp nguồn giảm 35 %: mức lệch ≤ 15 mm (vòng trong khử nhiễu)', 20, ok0 && dev <= 15, `Lệch lớn nhất ${f1(dev, 0)} mm`);
  c.set('SupplyDrop', false);
  c.set('Demand', true);
  const t = await record(c, 80000, 200, () => m.h);
  const rec = mean(t.slice(-100).map((y) => Math.abs(y - 1300)));
  c.set('Demand', false); await c.run(5000);
  c.add('dist', 'Thêm tải 40 L/min: sau 80 s mức trở lại ±10 mm', 10, ok0 && rec < 10, `Sai lệch 20 s cuối ${f1(rec, 1)} mm`);
  await lshhCheck(c, 5, ok0);
  await estopCheck(c, 10, ok0, 'FV301');
}

/* ------------------------------------------------------------------ */
/* Nội dung bài lab                                                    */
/* ------------------------------------------------------------------ */

const SAFE = 'Start (Auto, Stop và Dừng khẩn không nhấn) bắt đầu điều khiển; Stop/Dừng khẩn tắt bơm và đóng van; nhả Dừng khẩn không tự chạy lại.';

export const LEVEL_LABS = [
  {
    id: 'L27', part: 6, week: 19, machineId: 'tank', level: 2, durationMin: 120, process: true, setup: { Drain: true, Demand: false, SupplyDrop: false },
    title: 'Mức chất lỏng: ON/OFF có vùng trễ với bơm và van',
    objectives: ['Đọc P&ID bồn chứa: LT, LSL, LSH, LSHH, FT, FV, bơm cấp và bơm xả', 'Điều khiển mức hai vị trí có vùng trễ bằng bơm cấp', 'Trình tự an toàn bơm: mở van trước khi chạy bơm, thời gian nghỉ tối thiểu', 'Liên động chống tràn LSHH'],
    tasks: [
      'Đối chiếu P&ID với bảng I/O: vòng LIC-301 (LT-301 → LIC-301 → FV-301), các công tắc mức LSL/LSH/LSHH-301.',
      '"Ctrl".PV (mm) := LT301 quy đổi 0..27648 → 0..2000 mm.',
      'Cấp nước khi PV ≤ SP − Hyst/2: mở van FV301 = 27648 (100 %) rồi chạy P301; ngừng khi PV ≥ SP + Hyst/2: dừng bơm, đóng van. Bơm nghỉ ≥ 5 s giữa hai lần chạy.',
      'LSHH301 = 0 → dừng bơm, đóng van, H_Fault chốt tới khi Reset. H_Level sáng khi PV trong vùng trễ.',
      'Thí nghiệm: tắt bơm xả P-302 rồi bật XV-303 — chu kỳ nạp/xả thay đổi thế nào? Ước lượng tốc độ dâng/hạ mức (mm/s) từ đồ thị.',
      SAFE,
    ],
    hints: ['Bồn có bơm xả lưu lượng cố định: mức chỉ đứng yên khi Q_vào = Q_ra.', 'Bộ chấm đổi "Ctrl".Hyst lúc đang chạy.'],
    grading: { scenario: gradeL27 },
  },
  {
    id: 'L28', part: 6, week: 19, machineId: 'tank', level: 3, durationMin: 120, process: true, setup: { Drain: true, Demand: true, SupplyDrop: false },
    title: 'Lưu lượng: vòng PI nhanh với van điều khiển',
    objectives: ['Đặc trưng vòng lưu lượng: nhanh, nhiễu, phi tuyến của van, giới hạn tốc độ của bộ chấp hành', 'Chọn Ts 50–200 ms; lọc nhẹ tín hiệu FT', 'Chỉnh PI lưu lượng: Kp nhỏ, Ti ngắn', 'Khử nhiễu áp nguồn cấp'],
    tasks: [
      'OB30 "FIC_Loop" (Ts khớp "Ctrl".Ts, 20–500 ms): lọc FT-301 → FPVf, PI e = FSP − FPVf, OUT giới hạn 0..100 %, chống bão hòa.',
      'Phần chuẩn hóa, chạy/dừng, an toàn, xuất van và bơm đã viết sẵn trong Main.',
      'Yêu cầu: FSP 50 → 90 L/min vọt lố ≤ 8 L/min, vào ±4 L/min trong 8 s; bấm "Giảm áp nguồn" — lưu lượng trở lại FSP trong 6 s.',
      'Thí nghiệm: Ts = 20 ms / 100 ms / 1 s; Tf = 0 / 0,3 / 2 s. Vì sao vòng lưu lượng hay dùng Kp nhỏ và tích phân mạnh?',
      SAFE,
    ],
    hints: ['Quanh 60–90 L/min: 1 % độ mở ≈ 1,8 L/min. Gợi ý: Kp ≈ 0,2 %/(L/min), Ti ≈ 0,5 s.', 'Van chỉ chạy được 25 %/s: Kp quá lớn làm lệnh van "chạy trước" van thật → dao động.'],
    grading: { scenario: gradeL28 },
  },
  {
    id: 'L29', part: 6, week: 20, machineId: 'tank', level: 3, durationMin: 150, process: true, setup: { Drain: true, Demand: false, SupplyDrop: false },
    title: 'Mức: quá trình tích phân, bộ P và PI',
    objectives: ['Nhận biết quá trình tích phân (không tự cân bằng): dh/dt = (Q_vào − Q_ra)/A', 'Bộ P trên quá trình tích phân: không sai lệch khi đổi SP, có sai lệch khi tải đổi', 'Chỉnh PI cho quá trình tích phân theo lambda', 'Lọc sóng mặt nước trên LT'],
    tasks: [
      'OB30 "LIC_Loop" (Ts 0,1–2 s): lọc LT-301, Mode 1 = P (OUT = U0 + Kp·e), Mode 2 = PI, OUT 0..100 %.',
      'Yêu cầu PI: SP 1000 → 1300 mm vọt lố ≤ 120 mm, vào ±20 mm trong 60 s; thêm tải XV-303 (+40 L/min) lệch ≤ 100 mm và trở về SP.',
      'Với Mode = 1: ghi sai lệch khi có/không có XV-303. Giải thích vì sao khác bồn tự cân bằng.',
      'Thí nghiệm: tính hệ số tích phân Ki (mm/s cho mỗi % van) từ đồ thị khi mở van cố định.',
      SAFE,
    ],
    hints: ['Ki ≈ 0,3 mm/s mỗi % độ mở. Lambda cho quá trình tích phân: Kp = (2λ + θ)/(Ki·(λ + θ)²), Ti = 2λ + θ (θ ≈ 2 s).', 'Gợi ý: λ = 10 s → Kp ≈ 0,5 %/mm, Ti ≈ 22 s.'],
    grading: { scenario: gradeL29 },
  },
  {
    id: 'L30', part: 6, week: 20, machineId: 'tank', level: 4, durationMin: 180, process: true, setup: { Drain: true, Demand: false, SupplyDrop: false },
    title: 'Điều khiển tầng mức → lưu lượng (cascade)',
    objectives: ['Cấu trúc điều khiển tầng: vòng ngoài LIC đặt điểm đặt cho vòng trong FIC', 'Chọn hai chu kỳ lấy mẫu: vòng trong nhanh hơn vòng ngoài ≥ 5 lần', 'Thứ tự chỉnh: vòng trong trước, vòng ngoài sau', 'Ưu điểm: khử nhiễu phía cấp (áp nguồn) trước khi ảnh hưởng tới mức'],
    tasks: [
      'OB30 "FIC_Inner" (TsF 20–500 ms): PI lưu lượng bám "Ctrl".FSP → OUT.',
      'OB31 "LIC_Outer" (TsL 0,2–5 s, ≥ 5 × TsF): PI mức → "Ctrl".FSP (0..180 L/min), chống bão hòa.',
      'Yêu cầu: SP 1000 → 1300 mm vọt lố ≤ 120 mm; "Giảm áp nguồn" làm mức lệch ≤ 15 mm; thêm tải XV-303 mức trở về SP.',
      'Thí nghiệm: so sánh với L29 khi giảm áp nguồn — vì sao điều khiển tầng khử nhiễu này tốt hơn hẳn?',
      SAFE,
    ],
    hints: ['Mô hình vòng ngoài: mức tăng 0,167 mm/s cho mỗi L/min chênh lệch. Gợi ý: LKp ≈ 1 (L/min)/mm, LTi ≈ 25 s; FKp ≈ 0,2, FTi ≈ 0,5 s.', 'Chỉnh vòng trong (L28) trước, rồi mới đóng vòng ngoài.'],
    grading: { scenario: gradeL30 },
  },
];
for (const l of LEVEL_LABS) l.starterSpec = S[l.id];
