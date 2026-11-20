// Phần 6 — Điều khiển quá trình: P&ID, lò nhiệt (chậm), áp suất khí nén (nhanh).
// ON/OFF, ON/OFF có vùng trễ, P, PI, PD, PID rời rạc, lọc thông thấp, chọn chu kỳ lấy mẫu.
// Quy ước chung cho mọi bài: DB toàn cục "Ctrl" chứa SP (điểm đặt), PV (giá trị đo, đơn vị kỹ thuật), OUT (%), tham số bộ điều khiển.
// Bộ chấm ghi "Ctrl".SP và đọc "Ctrl".* — không đổi tên các trường có sẵn.

/* ------------------------------------------------------------------ */
/* Project khởi đầu                                                    */
/* ------------------------------------------------------------------ */

export const F = (name, type, init, comment = '') => ({ name, type, init: init === undefined ? '' : String(init), comment });

const FURNACE_BASE = `// ===== Viết sẵn (đã làm ở L21): chuẩn hóa TT-101, chạy/dừng, an toàn =====
"Ctrl".PV := SCALE_X(MIN := 0.0, VALUE := NORM_X(MIN := 0, VALUE := "TT101", MAX := 27648), MAX := 1000.0);
IF NOT "TSHH102" OR "TT101" > 32000 THEN "Ctrl".Fault := TRUE; END_IF;          // quá nhiệt / đứt cặp nhiệt
IF "Reset" AND "TSHH102" AND "TT101" <= 32000 THEN "Ctrl".Fault := FALSE; END_IF;
IF "Start" AND "Stop" AND "EStop" AND NOT "Ctrl".Fault THEN "Ctrl".Run := TRUE; END_IF;
IF NOT "Stop" OR NOT "EStop" OR "Ctrl".Fault THEN "Ctrl".Run := FALSE; END_IF;
"H_Run" := "Ctrl".Run;
"H_Fault" := "Ctrl".Fault;
"H_Ready" := "Ctrl".Run AND ABS("Ctrl".SP - "Ctrl".PV) < 5.0;
`;

const PRESSURE_BASE = `// ===== Viết sẵn (đã làm ở L22): chuẩn hóa PT-201, chạy/dừng, an toàn =====
"Ctrl".PV := SCALE_X(MIN := 0.0, VALUE := NORM_X(MIN := 0, VALUE := "PT201", MAX := 27648), MAX := 10.0);
IF NOT "PSHH203" THEN "Ctrl".Fault := TRUE; END_IF;
IF "Reset" AND "PSHH203" THEN "Ctrl".Fault := FALSE; END_IF;
IF "Start" AND "Stop" AND "EStop" AND NOT "Ctrl".Fault THEN "Ctrl".Run := TRUE; END_IF;
IF NOT "Stop" OR NOT "EStop" OR "Ctrl".Fault THEN "Ctrl".Run := FALSE; END_IF;
"H_Run" := "Ctrl".Run;
"H_Fault" := "Ctrl".Fault;
"H_Press" := "Ctrl".Run AND ABS("Ctrl".SP - "Ctrl".PV) < 0.2;
`;

const STARTERS = {
  L21: {
    fields: [F('SP', 'Real', 250.0, 'Điểm đặt nhiệt độ (°C)'), F('PV', 'Real', 0.0, 'Nhiệt độ đo (°C)'), F('Run', 'Bool', 'FALSE', 'Đang điều khiển'), F('Fault', 'Bool', 'FALSE', 'Lỗi chốt (cần Reset)')],
    blocks: [{ name: 'Main', number: 1, source: `// L21 — Điều khiển ON/OFF lò nhiệt. Viết chương trình của bạn ở đây (SCL), hoặc xóa khối và tạo Main bằng LAD.
// 1) Chuẩn hóa: "Ctrl".PV (°C) từ "TT101" (0..27648 = 0..1000 °C) — dùng NORM_X và SCALE_X.
// 2) Chạy/dừng: Start, Stop (NC), EStop (NC) → "Ctrl".Run.
// 3) ON/OFF: "TY101" bật khi PV < SP, tắt khi PV >= SP — chỉ khi Run và cửa đóng ("ZSC103").
// 4) An toàn: TSHH102 = 0 hoặc TT101 > 32000 (đứt cặp nhiệt) → tắt dây đốt, "Ctrl".Fault := TRUE, H_Fault sáng tới khi nhấn Reset.
"H_Run" := "Ctrl".Run;
` }],
    watch: ['"Ctrl".SP', '"Ctrl".PV', '"TT101"', '"TY101"'],
  },
  L22: {
    fields: [F('SP', 'Real', 7.0, 'Áp suất đặt (bar)'), F('Hyst', 'Real', 1.0, 'Độ rộng vùng trễ (bar)'), F('PV', 'Real', 0.0, 'Áp suất đo (bar)'),
      F('Run', 'Bool', 'FALSE'), F('Fault', 'Bool', 'FALSE'), F('Comp', 'Bool', 'FALSE', 'Yêu cầu chạy máy nén'), F('TOff', 'TON', '', 'Thời gian nghỉ tối thiểu')],
    blocks: [{ name: 'Main', number: 1, source: `// L22 — ON/OFF có vùng trễ cho máy nén khí. Mở van HV-202 (bình chứa lớn) trước khi chạy.
// 1) "Ctrl".PV (bar) từ "PT201" (0..27648 = 0..10 bar).
// 2) Máy nén CHẠY khi PV <= SP − Hyst/2, DỪNG khi PV >= SP + Hyst/2 (giữa hai ngưỡng: giữ trạng thái cũ).
// 3) Biến tần chạy 100 %: "SC201" := 27648 khi chạy. Sau khi dừng phải nghỉ ít nhất 3 s mới được chạy lại ("Ctrl".TOff).
// 4) PSHH203 = 0 → dừng máy nén, H_Fault chốt tới khi Reset. H_Press sáng khi PV nằm trong vùng trễ.
"H_Run" := "Ctrl".Run;
` }],
    watch: ['"Ctrl".SP', '"Ctrl".Hyst', '"Ctrl".PV', '"M1_Run"'],
  },
  L23: {
    fields: [F('SP', 'Real', 300.0, 'Điểm đặt (°C)'), F('PV', 'Real', 0.0, 'Nhiệt độ đo (°C)'), F('Run', 'Bool', 'FALSE'), F('Fault', 'Bool', 'FALSE'),
      F('Ts', 'Real', 1.0, 'Chu kỳ lấy mẫu (s) — phải bằng chu kỳ OB30'), F('Kp', 'Real', 0.0, 'Hệ số tỉ lệ (%/°C)'), F('Ti', 'Real', 60.0, 'Thời gian tích phân (s)'),
      F('E', 'Real', 0.0, 'Sai lệch e[k]'), F('I', 'Real', 0.0, 'Thành phần tích phân (%)'), F('OUT', 'Real', 0.0, 'Đầu ra bộ PI (0..100 %)'),
      F('PwmT', 'Real', 2.0, 'Chu kỳ điều rộng xung (s)'), F('PwmAcc', 'Real', 0.0, 'Bộ đếm thời gian trong chu kỳ PWM (s)'), F('PwmOut', 'Bool', 'FALSE', 'Xung ra SSR')],
    blocks: [
      { name: 'Main', number: 1, source: FURNACE_BASE + `// Liên động: chỉ cấp nhiệt khi đang chạy và cửa đóng
"TY101" := "Ctrl".Run AND "ZSC103" AND "Ctrl".PwmOut;
` },
      { name: 'PI_Loop', number: 30, cycleMs: 1000, source: `// OB30 — gọi mỗi Ts (đặt "Chu kỳ ngắt" ở đầu khối và "Ctrl".Ts cho khớp).
// Bộ PI rời rạc (Euler lùi):  I[k] = I[k-1] + Kp·Ts/Ti·e[k] ;  OUT[k] = Kp·e[k] + I[k]  (giới hạn 0..100 %, chống bão hòa tích phân)
// Khi không Run: I := 0, OUT := 0.
` },
      { name: 'PWM', number: 31, cycleMs: 100, source: `// OB31 — điều rộng xung tỉ lệ thời gian (time-proportioning), gọi mỗi 100 ms.
// Trong mỗi chu kỳ PwmT giây: SSR dẫn OUT % thời gian đầu, ngắt phần còn lại.
// PwmAcc := PwmAcc + 0.1; nếu PwmAcc >= PwmT thì PwmAcc := 0;  PwmOut := PwmAcc < OUT/100·PwmT
` },
    ],
    watch: ['"Ctrl".SP', '"Ctrl".PV', '"Ctrl".OUT', '"Ctrl".I'],
  },
  L24: {
    fields: [F('SP', 'Real', 6.0, 'Áp suất đặt (bar)'), F('PV', 'Real', 0.0), F('Run', 'Bool', 'FALSE'), F('Fault', 'Bool', 'FALSE'),
      F('Mode', 'Int', 2, '1 = P, 2 = PI, 3 = PD'), F('Ts', 'Real', 0.05, 'Chu kỳ lấy mẫu (s)'), F('Kp', 'Real', 0.0, '%/bar'), F('Ti', 'Real', 2.0, 's'), F('Td', 'Real', 0.0, 's'),
      F('U0', 'Real', 50.0, 'Độ lệch đầu ra cho bộ P/PD (%)'), F('E', 'Real', 0.0), F('E1', 'Real', 0.0, 'e[k-1]'), F('I', 'Real', 0.0), F('D', 'Real', 0.0), F('OUT', 'Real', 0.0, '0..100 %')],
    blocks: [
      { name: 'Main', number: 1, source: PRESSURE_BASE + `"M1_Run" := "Ctrl".Run;
"SC201" := REAL_TO_INT("Ctrl".OUT * 276.48);   // 0..100 % → 0..27648
` },
      { name: 'PID_Loop', number: 30, cycleMs: 50, source: `// OB30 — vòng áp suất NHANH: Ts vài chục ms. "Ctrl".Ts phải bằng chu kỳ OB30.
// Mode 1 (P):  OUT = U0 + Kp·e
// Mode 2 (PI): I[k] = I[k-1] + Kp·Ts/Ti·e[k];  OUT = Kp·e + I   (giới hạn 0..100 %, chống bão hòa)
// Mode 3 (PD): D[k] = Kp·Td·(e[k] − e[k-1])/Ts;  OUT = U0 + Kp·e + D
// Khi không Run: OUT := 0, I := 0.
` },
    ],
    watch: ['"Ctrl".SP', '"Ctrl".PV', '"Ctrl".OUT', '"Ctrl".Mode'],
  },
  L25: {
    fields: [F('SP', 'Real', 6.0, 'Áp suất đặt (bar)'), F('PV', 'Real', 0.0, 'Áp suất đo thô (bar)'), F('PV_f', 'Real', 0.0, 'Áp suất sau lọc (bar)'), F('Run', 'Bool', 'FALSE'), F('Fault', 'Bool', 'FALSE'),
      F('Ts', 'Real', 0.02, 'Chu kỳ lấy mẫu (s)'), F('Tf', 'Real', 0.15, 'Hằng số thời gian bộ lọc (s)'), F('Kp', 'Real', 0.0, '%/bar'), F('Ti', 'Real', 2.0, 's'), F('Td', 'Real', 0.0, 's'),
      F('E', 'Real', 0.0), F('I', 'Real', 0.0), F('D', 'Real', 0.0), F('PVf1', 'Real', 0.0, 'PV_f[k-1]'), F('OUT', 'Real', 0.0, '0..100 %')],
    blocks: [
      { name: 'Main', number: 1, source: PRESSURE_BASE + `"M1_Run" := "Ctrl".Run;
"SC201" := REAL_TO_INT("Ctrl".OUT * 276.48);
` },
      { name: 'PID_Loop', number: 30, cycleMs: 20, source: `// OB30 — lọc thông thấp + PID. Ts nhỏ (10..50 ms) để không bị chồng phổ (aliasing) nhiễu xung 10–25 Hz.
// 1) Lọc:  α = Ts/(Tf + Ts);  PV_f[k] = PV_f[k-1] + α·(PV[k] − PV_f[k-1])
// 2) PID trên PV_f:  e = SP − PV_f;  I += Kp·Ts/Ti·e;  D = −Kp·Td·(PV_f[k] − PV_f[k-1])/Ts  (vi phân theo giá trị đo)
//    OUT = Kp·e + I + D, giới hạn 0..100 %, chống bão hòa tích phân.
` },
    ],
    watch: ['"Ctrl".PV', '"Ctrl".PV_f', '"Ctrl".OUT', '"Ctrl".D'],
  },
  L26: {
    fields: [F('SP', 'Real', 300.0, 'Điểm đặt (°C)'), F('PV', 'Real', 0.0), F('Run', 'Bool', 'FALSE'), F('Fault', 'Bool', 'FALSE'),
      F('Auto', 'Bool', 'FALSE', 'TRUE = tự động (PID), FALSE = bằng tay'), F('ManOut', 'Real', 0.0, 'Đầu ra bằng tay (%)'),
      F('Ts', 'Real', 1.0, 's'), F('Kp', 'Real', 0.0, '%/°C'), F('Ti', 'Real', 60.0, 's'), F('Td', 'Real', 0.0, 's'), F('Tf', 'Real', 2.0, 'Lọc khâu D (s)'),
      F('E', 'Real', 0.0), F('I', 'Real', 0.0), F('D', 'Real', 0.0), F('PVf', 'Real', 0.0), F('PVf1', 'Real', 0.0), F('OUT', 'Real', 0.0, '0..100 %')],
    blocks: [
      { name: 'Main', number: 1, source: FURNACE_BASE + `// Bộ điều công suất thyristor (analog): 0..100 % → 0..27648, chỉ khi chạy và cửa đóng
IF "Ctrl".Run AND "ZSC103" THEN "TY101A" := REAL_TO_INT("Ctrl".OUT * 276.48); ELSE "TY101A" := 0; END_IF;
"TY101" := FALSE;
` },
      { name: 'PID_Loop', number: 30, cycleMs: 1000, source: `// OB30 — PID rời rạc đầy đủ:
//  • Bằng tay (Auto = FALSE): OUT := ManOut; bám tích phân I := ManOut − Kp·e để chuyển sang tự động không bị giật (bumpless).
//  • Tự động: lọc khâu D: PVf += Ts/(Tf+Ts)·(PV − PVf);  D = −Kp·Td·(PVf − PVf1)/Ts
//             I += Kp·Ts/Ti·e (chỉ tích phân khi đầu ra chưa bão hòa — chống bão hòa tích phân);  OUT = LIMIT(0, Kp·e + I + D, 100)
` },
    ],
    watch: ['"Ctrl".SP', '"Ctrl".PV', '"Ctrl".OUT', '"Ctrl".Auto', '"Ctrl".ManOut'],
  },
};

/** Project khởi đầu cho một bài Phần 6 (tags do labs/index.js thêm). */
export function processStarter(lab, base) {
  const s = lab.starterSpec || STARTERS[lab.id];
  base.blocks = [
    { name: 'Ctrl', type: 'DB', number: 1, fields: s.fields.map((f) => ({ ...f })) },
    ...s.blocks.map((b) => ({ name: b.name, type: 'OB', number: b.number, lang: 'SCL', ...(b.cycleMs ? { cycleMs: b.cycleMs } : {}), source: b.source })),
  ];
  base.watch = s.watch.map((op) => ({ op }));
  return base;
}

/* ------------------------------------------------------------------ */
/* Công cụ chấm                                                        */
/* ------------------------------------------------------------------ */

export const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : NaN);
export const rd = (c, op) => c.plc.read(op);
export const wr = (c, op, v) => { try { c.plc.write(op, v); return true; } catch { return false; } };
export const f1 = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d) : '—');
export const yieldUi = () => (typeof window !== 'undefined' ? new Promise((r) => setTimeout(r, 0)) : null);

/** Chạy ms mili giây, cứ every ms gọi fn() và gom kết quả (nhường giao diện định kỳ). */
export async function record(c, ms, every, fn) {
  const out = []; let k = 0;
  for (let t = 0; t < ms; t += every) {
    c.plc.runFor(every);
    out.push(fn());
    if (++k % Math.max(1, Math.round(400 / every)) === 0) await yieldUi();
  }
  return out;
}
export const mean = (a) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);
export const std = (a) => { const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))); };

/** OB ngắt theo chu kỳ và chu kỳ của chúng. */
export function cyclicObs(project) {
  return (project?.blocks || []).filter((b) => b.type === 'OB' && ((b.number >= 30 && b.number <= 38) || b.event === 'cyclic')).map((b) => ({ name: b.name, ms: b.cycleMs || 100 }));
}
/** Kiểm tra Ts: có OB30.. trong [lo, hi] ms và "Ctrl".Ts (s) khớp chu kỳ OB đó. */
export function checkTs(c, pts, lo, hi, gate = true) {
  const obs = cyclicObs(c.project);
  const ts = num(rd(c, '"Ctrl".Ts')) * 1000;
  const ok = obs.some((o) => o.ms >= lo && o.ms <= hi && Math.abs(ts - o.ms) <= Math.max(1, o.ms * 0.02));
  const list = obs.map((o) => `${o.name} = ${o.ms} ms`).join(', ') || '—';
  c.add('ts', `Chu kỳ lấy mẫu phù hợp: OB ngắt chu kỳ ${lo}–${hi} ms và "Ctrl".Ts khớp`, pts, gate && ok, ok ? '' : `OB ngắt chu kỳ: ${list}; "Ctrl".Ts = ${f1(ts / 1000, 3)} s`);
}

export async function startRun(c) { await c.press('Start', 200); }
/** Dừng khẩn: mọi đầu ra tắt, nhả không tự chạy lại. */
export async function estopCheck(c, pts, gate, analog) {
  await startRun(c); await c.run(1500);
  c.m.press('EStop', true); await c.run(100);
  const outs = c.m.def.ioMap.outputs.filter((o) => o.tag !== 'H_Fault');
  const off = outs.every((o) => !c.m.outputs[o.tag]) && !(+c.m.outputs[analog] > 0);
  await c.run(500); c.m.press('EStop', true); await c.run(1500);
  const noRestart = !c.m.outputs.H_Run;
  c.add('estop', 'Dừng khẩn tắt mọi đầu ra, nhả không tự chạy lại', pts, gate && off && noRestart, !off ? 'Còn đầu ra bật sau khi nhấn Dừng khẩn' : !noRestart ? 'Hệ tự chạy lại khi nhả Dừng khẩn' : '');
}

/* ------------------------------------------------------------------ */
/* Kịch bản chấm từng bài                                              */
/* ------------------------------------------------------------------ */

async function gradeL21(c) {
  const { m } = c;
  await c.run(2000);
  const idle = !m.outputs.TY101 && !m.outputs.H_Run;
  wr(c, '"Ctrl".SP', 250);
  await startRun(c);
  const scale = [];
  const s = await record(c, 150000, 250, () => { const pv = num(rd(c, '"Ctrl".PV')); scale.push(Math.abs(pv - m.Tm)); return m.Tc; });
  const tail = s.slice(-240);
  const avg = mean(tail), dev = Math.max(...tail.map((x) => Math.abs(x - 250)));
  const reg = Math.abs(avg - 250) <= 25 && dev <= 70;   // ON/OFF + trễ θ ≈ 10 s: dao động vài chục °C là bản chất
  const sErr = mean(scale), sMax = Math.max(...scale);
  c.add('scale', 'Chuẩn hóa TT-101 → "Ctrl".PV đúng (°C)', 15, sErr < 2.5 && sMax < 10, `Sai khác trung bình ${f1(sErr)} °C, lớn nhất ${f1(sMax)} °C`);
  c.add('onoff', 'ON/OFF giữ nhiệt độ quanh điểm đặt 250 °C (trung bình ±25 °C, lệch ≤ 70 °C)', 25, reg, `Nhiệt độ trung bình 60 s cuối: ${f1(avg)} °C, lệch lớn nhất ${f1(dev)} °C`);
  c.add('idle', 'Không cấp nhiệt trước khi nhấn Start', 5, idle && reg, idle ? '' : 'Dây đốt hoặc H_Run bật trước khi nhấn Start');
  // cửa lò
  c.set('Door', true); await c.run(300);
  const door = await record(c, 1500, 50, () => !m.outputs.TY101);
  c.set('Door', false); await c.run(500);
  c.add('door', 'Mở cửa lò (ZSC-103 = 0): ngắt dây đốt', 10, reg && door.every(Boolean), door.every(Boolean) ? '' : 'TY101 vẫn bật khi cửa mở');
  // TSHH
  wr(c, '"Ctrl".SP', 400); await c.run(1000);
  m.press('TestTSHH', true); await c.run(500);
  const cut = !m.outputs.TY101 && !!m.outputs.H_Fault;
  m.press('TestTSHH', false); await c.run(3000);
  const latched = !m.outputs.TY101 && !!m.outputs.H_Fault;
  await c.press('Reset', 300); await c.run(500);
  const cleared = !m.outputs.H_Fault;
  c.add('tshh', 'TSHH-102 tác động: ngắt dây đốt, H_Fault chốt tới khi Reset', 15, reg && cut && latched && cleared,
    !cut ? 'Không ngắt dây đốt / không bật H_Fault khi TSHH-102 = 0' : !latched ? 'Lỗi không được chốt: tự cấp nhiệt lại khi TSHH-102 trở về 1' : !cleared ? 'Nhấn Reset không xóa được H_Fault' : '');
  // đứt cặp nhiệt
  await startRun(c); await c.run(1000);
  m.setFault('tcBreak', true); await c.run(800);
  const brk = !m.outputs.TY101 && !!m.outputs.H_Fault;
  m.setFault('tcBreak', false); await c.run(300); await c.press('Reset', 300); await c.run(300);
  c.add('tcbreak', 'Đứt cặp nhiệt (TT101 = 32767): ngắt dây đốt, báo lỗi', 10, reg && brk, brk ? '' : 'Vẫn cấp nhiệt khi đứt cặp nhiệt — PV đọc thành 1185 °C nên ON/OFF tắt, nhưng phải báo lỗi H_Fault');
  wr(c, '"Ctrl".SP', 250);
  await estopCheck(c, 10, reg, 'TY101A');
}

async function gradeL22(c) {
  const { m } = c;
  c.set('Receiver', true); c.set('Demand', false);
  await c.run(4000);
  const idle = !m.outputs.M1_Run && !m.outputs.H_Run;
  wr(c, '"Ctrl".SP', 7.0); wr(c, '"Ctrl".Hyst', 1.0);
  await startRun(c);
  await c.run(35000);
  const edges = { on: [], off: [] }; let last = !!m.outputs.M1_Run, lastOff = -1, offDur = [];
  const ps = await record(c, 120000, 20, () => {
    const r = !!m.outputs.M1_Run;
    if (r && !last) { edges.on.push(m.P); if (lastOff >= 0) offDur.push(m.time - lastOff); }
    if (!r && last) { edges.off.push(m.P); lastOff = m.time; }
    last = r; return m.P;
  });
  const lo = Math.min(...ps), hi = Math.max(...ps);
  const band = lo >= 6.5 - 0.35 && hi <= 7.5 + 0.35 && edges.on.length >= 2;
  c.add('band', 'Áp suất dao động trong vùng 6,5–7,5 bar (SP = 7, Hyst = 1)', 25, band, `Áp suất nhỏ nhất ${f1(lo, 2)} bar, lớn nhất ${f1(hi, 2)} bar, số lần khởi động ${edges.on.length}`);
  const onP = mean(edges.on), offP = mean(edges.off);
  const pts = band && Math.abs(onP - 6.5) <= 0.25 && Math.abs(offP - 7.5) <= 0.25;
  c.add('edges', 'Đóng máy nén ở SP − Hyst/2, cắt ở SP + Hyst/2', 15, pts, `Áp suất khi chạy ${f1(onP, 2)} bar, khi dừng ${f1(offP, 2)} bar`);
  const perMin = edges.on.length / 2;
  c.add('starts', 'Không đóng cắt quá dày (≤ 6 lần khởi động/phút)', 15, band && perMin <= 6, `${f1(perMin)} lần/phút`);
  // đổi Hyst → ngưỡng phải đổi theo (không viết cứng)
  wr(c, '"Ctrl".Hyst', 0.4);
  await c.run(15000);
  const e2 = { on: [], off: [] }; last = !!m.outputs.M1_Run; lastOff = -1; offDur = [];
  await record(c, 60000, 20, () => {
    const r = !!m.outputs.M1_Run;
    if (r && !last) { e2.on.push(m.P); if (lastOff >= 0) offDur.push(m.time - lastOff); }
    if (!r && last) { e2.off.push(m.P); lastOff = m.time; }
    last = r; return 0;
  });
  const usesH = e2.off.length >= 2 && Math.abs(mean(e2.off) - 7.2) <= 0.15;
  const minOff = offDur.length ? Math.min(...offDur) : 0;
  c.add('param', 'Ngưỡng theo "Ctrl".Hyst (Hyst = 0,4 → cắt ở 7,2 bar) và nghỉ ≥ 3 s giữa hai lần chạy', 10, band && usesH && minOff >= 2900,
    `Áp suất khi dừng ${f1(mean(e2.off), 2)} bar; thời gian nghỉ ngắn nhất ${f1(minOff / 1000)} s`);
  wr(c, '"Ctrl".Hyst', 1.0);
  c.add('idle', 'Không chạy máy nén trước khi nhấn Start', 5, idle && band, idle ? '' : 'M1_Run hoặc H_Run bật trước khi nhấn Start');
  // PSHH
  await c.run(500);
  m.press('TestPSHH', true); await c.run(400);
  const cut = !m.outputs.M1_Run && !!m.outputs.H_Fault;
  m.press('TestPSHH', false); await c.run(2000);
  const latched = !m.outputs.M1_Run && !!m.outputs.H_Fault;
  await c.press('Reset', 300);
  c.add('pshh', 'PSHH-203 tác động: dừng máy nén, H_Fault chốt tới khi Reset', 10, band && cut && latched, !cut ? 'Không dừng máy nén / không bật H_Fault khi PSHH-203 = 0' : !latched ? 'Lỗi không được chốt' : '');
  await estopCheck(c, 10, band, 'SC201');
}

/** Phân tích đáp ứng bậc thang: vọt lố (đơn vị kỹ thuật), thời gian xác lập (ms) vào dải ±band, sai lệch tĩnh trung bình đuôi. */
export function stepInfo(series, sp, from, band, dtMs, tailN) {
  const dir = Math.sign(sp - from) || 1;
  const over = Math.max(0, Math.max(...series.map((y) => dir * (y - sp))));
  let settle = series.length;
  for (let i = series.length - 1; i >= 0; i--) { if (Math.abs(series[i] - sp) > band) { settle = i + 1; break; } if (i === 0) settle = 0; }
  const tail = series.slice(-tailN);
  return { over, settleMs: settle * dtMs, ss: mean(tail.map((y) => Math.abs(y - sp))), tailMax: Math.max(...tail.map((y) => Math.abs(y - sp))) };
}

async function gradeL23(c) {
  const { m } = c;
  await c.run(2000);
  const idle = !m.outputs.TY101 && !m.outputs.H_Run;
  wr(c, '"Ctrl".SP', 300);
  await startRun(c);
  let sw = 0, lastS = false;
  const s = await record(c, 300000, 500, () => m.Tc);
  const st = stepInfo(s, 300, 25, 5, 500, 120);
  const reached = Math.max(...s) > 250;
  c.add('over', 'Vọt lố ≤ 20 °C khi đặt 300 °C', 15, reached && st.over <= 20, `Vọt lố ${f1(st.over)} °C`);
  c.add('settle', 'Vào dải ±5 °C trong 220 s', 10, reached && st.settleMs <= 220000, `Thời gian xác lập ${f1(st.settleMs / 1000, 0)} s`);
  c.add('ss', 'Sai lệch tĩnh nhỏ (trung bình 60 s cuối < 2 °C)', 20, reached && st.ss < 2 && st.tailMax < 6, `Sai lệch trung bình ${f1(st.ss, 2)} °C, lớn nhất ${f1(st.tailMax, 1)} °C`);
  // điều rộng xung: đếm xung SSR trong 60 s xác lập
  await record(c, 60000, 10, () => { const o = !!m.outputs.TY101; if (o && !lastS) sw++; lastS = o; return 0; });
  const pwmOk = reached && sw >= 6 && sw <= 60;
  c.add('pwm', 'SSR điều rộng xung với chu kỳ 1–10 s (6–60 xung/phút)', 10, pwmOk, `${sw} xung/phút`);
  c.add('idle', 'Không cấp nhiệt trước khi nhấn Start', 5, idle && reached, idle ? '' : 'Dây đốt hoặc H_Run bật trước khi nhấn Start');
  // nhiễu tải: mở cửa 15 s
  c.set('Door', true); await c.run(15000); c.set('Door', false);
  const d = await record(c, 200000, 500, () => m.Tc);
  const rec = mean(d.slice(-40).map((y) => Math.abs(y - 300)));
  c.add('dist', 'Khử nhiễu: mở cửa 15 s rồi đóng — sau 200 s trở lại ±8 °C', 10, reached && rec < 8, `Sai lệch trung bình 20 s cuối: ${f1(rec, 2)} °C`);
  checkTs(c, 10, 200, 5000, reached);
  await estopCheck(c, 10, reached, 'TY101A');
}

async function gradeL24(c) {
  const { m } = c;
  c.set('Receiver', false); c.set('Demand', false); c.set('NoDamper', false);
  await c.run(2000);
  const idle = !m.outputs.M1_Run && !m.outputs.H_Run;
  wr(c, '"Ctrl".Mode', 2); wr(c, '"Ctrl".SP', 6.0);
  await startRun(c);
  let minRef = 0;
  const watchRef = () => { minRef = Math.min(minRef, +m.outputs.SC201 || 0); };
  await record(c, 15000, 20, watchRef);
  wr(c, '"Ctrl".SP', 7.0);
  const s = await record(c, 12000, 20, () => { watchRef(); return m.P; });
  const st = stepInfo(s, 7, 6, 0.1, 20, 100);
  const ok0 = Math.max(...s) > 6.5;
  c.add('over', 'PI: vọt lố ≤ 0,15 bar khi SP 6 → 7 bar', 15, ok0 && st.over <= 0.15, `Vọt lố ${f1(st.over, 3)} bar`);
  c.add('settle', 'PI: vào dải ±0,1 bar trong 6 s', 15, ok0 && st.settleMs <= 6000, `Thời gian xác lập ${f1(st.settleMs / 1000, 2)} s`);
  c.add('ss', 'PI: sai lệch tĩnh < 0,05 bar', 10, ok0 && st.ss < 0.05, `Sai lệch trung bình 2 s cuối ${f1(st.ss, 3)} bar`);
  // nhiễu tải
  c.set('Demand', true);
  const d = await record(c, 15000, 20, () => { watchRef(); return m.P; });
  const rec = mean(d.slice(-100).map((y) => Math.abs(y - 7)));
  c.add('dist', 'PI: thêm hộ tiêu thụ (XV-206) — áp suất trở lại ±0,1 bar trong 15 s', 10, ok0 && rec < 0.1, `Sai lệch trung bình 2 s cuối ${f1(rec, 3)} bar`);
  // bộ P: có sai lệch tĩnh
  wr(c, '"Ctrl".Mode', 1);
  const pS = await record(c, 10000, 20, () => { watchRef(); return m.P; });
  const pErr = mean(pS.slice(-100).map((y) => Math.abs(y - 7)));
  wr(c, '"Ctrl".Mode', 2);
  const pOk = ok0 && pErr > 0.08 && Math.max(...pS.slice(-100)) > 1;
  c.add('pmode', 'Mode = 1 là bộ P thuần (không tích phân): còn sai lệch tĩnh khi tải lớn', 10, pOk, `Sai lệch với bộ P: ${f1(pErr, 3)} bar`);
  c.set('Demand', false); await c.run(3000);
  c.add('range', 'Tốc độ đặt SC201 luôn trong 0..27648 (giới hạn đầu ra)', 5, ok0 && minRef >= 0, minRef < 0 ? `SC201 xuống tới ${minRef}` : '');
  c.add('idle', 'Không chạy máy nén trước khi nhấn Start', 5, idle && ok0, idle ? '' : 'M1_Run hoặc H_Run bật trước khi nhấn Start');
  checkTs(c, 10, 10, 200, ok0);
  await estopCheck(c, 10, ok0, 'SC201');
}

async function gradeL25(c) {
  const { m } = c;
  c.set('Receiver', false); c.set('Demand', false); c.set('NoDamper', true);
  wr(c, '"Ctrl".SP', 6.0);
  await startRun(c);
  await c.run(15000);
  const raw = [], filt = [], ref = [];
  await record(c, 5000, 10, () => { raw.push(num(rd(c, '"Ctrl".PV')) - m.Pm); filt.push(num(rd(c, '"Ctrl".PV_f')) - m.Pm); ref.push(+m.outputs.SC201 / 276.48); return 0; });
  const sRaw = std(raw), sF = std(filt), bias = Math.abs(mean(filt));
  const ran = Math.abs(m.P - 6) < 0.5;
  c.add('filter', 'Bộ lọc thông thấp giảm nhiễu đo ≥ 3 lần (độ lệch chuẩn PV_f so với PV)', 15, ran && sF < sRaw / 3 && bias < 0.05, `σ(PV) = ${f1(sRaw, 3)} bar, σ(PV_f) = ${f1(sF, 3)} bar`);
  const sOut = std(ref);
  c.add('smooth', 'Đầu ra biến tần êm: độ lệch chuẩn tốc độ đặt < 1,5 % khi xác lập', 15, ran && sOut < 1.5, `σ(tốc độ đặt) = ${f1(sOut, 2)} %`);
  const td = num(rd(c, '"Ctrl".Td'));
  c.add('dterm', 'Có dùng thành phần vi phân (Td > 0) trên tín hiệu đã lọc', 5, ran && td > 0, `Td = ${f1(td, 3)} s`);
  wr(c, '"Ctrl".SP', 7.0);
  const s = await record(c, 10000, 20, () => m.P);
  const st = stepInfo(s, 7, 6, 0.15, 20, 100);
  c.add('over', 'Vọt lố ≤ 0,2 bar khi SP 6 → 7 bar', 10, ran && st.over <= 0.2, `Vọt lố ${f1(st.over, 3)} bar`);
  c.add('settle', 'Vào dải ±0,15 bar trong 8 s', 15, ran && st.settleMs <= 8000, `Thời gian xác lập ${f1(st.settleMs / 1000, 2)} s`);
  c.add('ss', 'Sai lệch tĩnh < 0,06 bar', 10, ran && st.ss < 0.06, `Sai lệch trung bình 2 s cuối ${f1(st.ss, 3)} bar`);
  c.set('Demand', true);
  const d = await record(c, 15000, 20, () => m.P);
  const rec = mean(d.slice(-100).map((y) => Math.abs(y - 7)));
  c.set('Demand', false);
  c.add('dist', 'Khử nhiễu tải (XV-206 mở): trở lại ±0,1 bar trong 15 s', 10, ran && rec < 0.1, `Sai lệch trung bình 2 s cuối ${f1(rec, 3)} bar`);
  checkTs(c, 10, 10, 50, ran);
  await estopCheck(c, 10, ran, 'SC201');
}

async function gradeL26(c) {
  const { m } = c;
  wr(c, '"Ctrl".Auto', false); wr(c, '"Ctrl".ManOut', 30); wr(c, '"Ctrl".SP', 300);
  await startRun(c);
  await c.run(60000);
  const ao = (+m.outputs.TY101A || 0) / 276.48;
  const man = Math.abs(ao - 30) < 1;
  c.add('manual', 'Chế độ bằng tay: TY101A = ManOut (30 %)', 10, man, `TY101A = ${f1(ao)} %`);
  // chuyển sang tự động: không giật
  const before = ao;
  wr(c, '"Ctrl".Auto', true);
  const jumps = await record(c, 1500, 100, () => (+m.outputs.TY101A || 0) / 276.48);
  const jump = Math.max(...jumps.map((x) => Math.abs(x - before)));
  c.add('bumpless', 'Chuyển bằng tay → tự động không giật (đầu ra đổi < 8 % trong 1,5 s đầu)', 15, man && jump < 8, `Đầu ra thay đổi ${f1(jump)} %`);
  const from = m.Tc;
  const s = await record(c, 300000, 500, () => m.Tc);
  const st = stepInfo(s, 300, from, 3, 500, 120);
  const reached = Math.max(...s) > 260;
  c.add('over', 'Vọt lố ≤ 5 % bước đặt', 15, reached && st.over <= 0.05 * (300 - from) + 1, `Vọt lố ${f1(st.over)} °C (bước ${f1(300 - from)} °C)`);
  c.add('ss', 'Sai lệch tĩnh < 1,5 °C (60 s cuối)', 15, reached && st.ss < 1.5 && st.tailMax < 5, `Sai lệch trung bình ${f1(st.ss, 2)} °C`);
  // chống bão hòa tích phân: mở cửa + SP cao → bão hòa 100 %, rồi đóng cửa
  wr(c, '"Ctrl".SP', 500); c.set('Door', true);
  await c.run(90000);
  c.set('Door', false);
  const w = await record(c, 260000, 500, () => m.Tc);
  const overW = Math.max(...w) - 500;
  const reachedW = Math.max(...w) > 480;
  c.add('windup', 'Chống bão hòa tích phân: sau 90 s đầu ra bão hòa, vọt lố ≤ 15 °C', 15, reached && reachedW && overW <= 15, reachedW ? `Vọt lố ${f1(Math.max(0, overW))} °C` : `Nhiệt độ chỉ đạt ${f1(Math.max(...w))} °C`);
  wr(c, '"Ctrl".SP', 300);
  checkTs(c, 10, 250, 5000, reached);
  await estopCheck(c, 10, reached, 'TY101A');
}

/* ------------------------------------------------------------------ */
/* Nội dung bài lab                                                    */
/* ------------------------------------------------------------------ */

const PROC_SAFETY = 'Start (Auto, Stop và Dừng khẩn không nhấn) bắt đầu điều khiển; Stop/Dừng khẩn tắt mọi đầu ra; nhả Dừng khẩn không tự chạy lại.';

export const PROCESS_LABS = [
  {
    id: 'L21', part: 6, week: 16, machineId: 'furnace', level: 2, durationMin: 120, process: true,
    title: 'P&ID, tín hiệu analog và điều khiển ON/OFF lò nhiệt',
    objectives: ['Đọc sơ đồ P&ID theo ISA-5.1: ký hiệu TT, TIC, TY, TSHH, ZSC, đường tín hiệu', 'Chuẩn hóa tín hiệu analog 0..27648 thành đơn vị kỹ thuật (°C) bằng NORM_X / SCALE_X', 'Điều khiển ON/OFF hai vị trí và nhận ra nhược điểm: dao động, đóng cắt liên tục do nhiễu', 'Liên động an toàn: cửa lò, công tắc quá nhiệt, đứt cặp nhiệt'],
    tasks: [
      'Đọc P&ID bên phải: tìm vòng điều khiển TIC-101 (TT-101 → TIC-101 → TY-101 → EH-101) và đối chiếu từng bong bóng với bảng I/O (bấm vào bong bóng để chỉ I/O).',
      'Chuẩn hóa: "Ctrl".PV (°C) := TT101 quy đổi 0..27648 → 0..1000 °C.',
      'ON/OFF: TY101 (SSR) bật khi PV < "Ctrl".SP, tắt khi PV ≥ SP — chỉ khi đang chạy và cửa đóng (ZSC103 = 1).',
      'An toàn: TSHH102 = 0 (quá nhiệt) hoặc TT101 > 32000 (đứt cặp nhiệt) → ngắt dây đốt, bật H_Fault và chốt tới khi nhấn Reset.',
      'Thí nghiệm: chạy ×5, đặt SP = 250 °C, quan sát đồ thị và bảng "Đóng/cắt SSR mỗi phút". Vì sao SSR đóng cắt liên tục quanh điểm đặt? Nếu dùng contactor thì sao?',
      PROC_SAFETY,
    ],
    hints: ['NORM_X(MIN:=0, VALUE:="TT101", MAX:=27648) cho 0..1; SCALE_X(MIN:=0.0, VALUE:=…, MAX:=1000.0) cho °C.', 'Bộ chấm ghi điểm đặt vào "Ctrl".SP — đừng viết cứng 250.', 'Dùng nút ×5 / ×10 trên thanh công cụ: lò là quá trình chậm.'],
    grading: { scenario: gradeL21 },
  },
  {
    id: 'L22', part: 6, week: 16, machineId: 'pressure', level: 2, durationMin: 120, process: true, setup: { Receiver: true, Demand: false, NoDamper: false },
    title: 'ON/OFF có vùng trễ: máy nén khí và bình chứa',
    objectives: ['Điều khiển hai vị trí có vùng trễ (hysteresis) — bộ so sánh Schmitt', 'Chọn độ rộng vùng trễ: dao động áp suất ↔ số lần khởi động động cơ', 'Thời gian nghỉ tối thiểu chống khởi động dày (anti short-cycle)', 'Liên động áp suất rất cao PSHH'],
    tasks: [
      'Mở van HV-202 (bình chứa lớn V-202) — hệ CHẬM, phù hợp ON/OFF.',
      '"Ctrl".PV (bar) := PT201 quy đổi 0..27648 → 0..10 bar.',
      'Máy nén chạy (M1_Run = 1, SC201 = 27648) khi PV ≤ SP − Hyst/2, dừng khi PV ≥ SP + Hyst/2; ở giữa giữ nguyên trạng thái.',
      'Sau khi dừng, máy nén phải nghỉ ít nhất 3 s mới được chạy lại (TON "Ctrl".TOff).',
      'PSHH203 = 0 → dừng máy nén, H_Fault chốt tới khi Reset. H_Press sáng khi PV trong vùng trễ.',
      'Thí nghiệm: đổi Hyst = 0,2 / 0,5 / 1,0 bar và đóng HV-202. Ghi số lần khởi động mỗi phút và biên độ dao động vào báo cáo.',
      PROC_SAFETY,
    ],
    hints: ['Vùng trễ = bit nhớ: IF PV <= thấp THEN Comp := TRUE; IF PV >= cao THEN Comp := FALSE.', 'Bộ chấm đổi "Ctrl".Hyst lúc đang chạy — ngưỡng phải tính từ Hyst.'],
    grading: { scenario: gradeL22 },
  },
  {
    id: 'L23', part: 6, week: 17, machineId: 'furnace', level: 3, durationMin: 150, process: true,
    title: 'Lò nhiệt: bộ PI rời rạc, chu kỳ lấy mẫu và điều rộng xung',
    objectives: ['Chọn chu kỳ lấy mẫu Ts theo hằng số thời gian và thời gian trễ của quá trình', 'Rời rạc hóa bộ PI từ hàm truyền C(s) = Kp(1 + 1/(Ti·s)) bằng Euler lùi', 'Tách chu kỳ lấy mẫu (OB30) và chu kỳ điều rộng xung SSR (OB31)', 'Chống bão hòa tích phân bằng kẹp (clamping)'],
    tasks: [
      'Đặt chu kỳ OB30 "PI_Loop" (ô "Chu kỳ ngắt") và "Ctrl".Ts cho khớp — gợi ý 0,5–2 s cho lò có τ ≈ 70 s, θ ≈ 10 s.',
      'Viết bộ PI trong OB30: I[k] = I[k−1] + Kp·Ts/Ti·e[k], OUT = Kp·e + I, giới hạn 0..100 %, kẹp I khi bão hòa. Không Run: I = OUT = 0.',
      'Viết OB31 "PWM" (100 ms): SSR dẫn OUT % của chu kỳ PwmT = 2 s.',
      'Chỉnh Kp, Ti để đặt 300 °C: vọt lố ≤ 20 °C, sai lệch tĩnh < 2 °C. Gợi ý bắt đầu: Kp ≈ 0,2 %/°C, Ti ≈ 70 s.',
      'Thí nghiệm: đổi Ts = 0,2 s / 1 s / 5 s / 10 s (nhớ đổi cả hai chỗ) và PwmT = 1 s / 10 s. Quan sát đồ thị, giải thích.',
      PROC_SAFETY,
    ],
    hints: ['Phần chuẩn hóa, chạy/dừng, an toàn đã viết sẵn trong Main.', 'Nếu Ts trong công thức khác chu kỳ OB30 thì Ti "thực" bị sai theo tỉ lệ.', 'Chạy ×10 khi chỉnh thông số; bộ chấm dùng thời gian mô phỏng.'],
    grading: { scenario: gradeL23 },
  },
  {
    id: 'L24', part: 6, week: 17, machineId: 'pressure', level: 3, durationMin: 150, process: true, setup: { Receiver: false, Demand: false, NoDamper: false },
    title: 'Áp suất: bộ P, PI, PD với biến tần (vòng nhanh)',
    objectives: ['Chọn Ts cho quá trình nhanh (τ ≈ 2 s): vài chục ms', 'So sánh P, PI, PD: sai lệch tĩnh, tốc độ đáp ứng, độ nhạy với nhiễu', 'Rời rạc hóa khâu vi phân: D[k] = Kp·Td·(e[k] − e[k−1])/Ts', 'Giới hạn đầu ra analog 0..27648 cho biến tần'],
    tasks: [
      'Đóng HV-202 (chỉ còn bình đệm V-201 — hệ NHANH). Đặt OB30 và "Ctrl".Ts khớp nhau trong khoảng 10–200 ms.',
      'Viết OB30 theo "Ctrl".Mode: 1 = P (OUT = U0 + Kp·e), 2 = PI, 3 = PD; giới hạn OUT 0..100 %.',
      'PI: SP 6 → 7 bar vọt lố ≤ 0,15 bar, vào ±0,1 bar trong 6 s; mở XV-206 (tải tăng) áp suất trở lại SP.',
      'So sánh trên đồ thị: bộ P và PD còn sai lệch tĩnh khi tải đổi; PD đáp ứng nhanh hơn nhưng đầu ra rung theo nhiễu đo.',
      PROC_SAFETY,
    ],
    hints: ['Mô hình gần đúng quanh 6 bar: K ≈ 0,1 bar/%, τ ≈ 2 s, biến tần tăng tốc 1 s. Gợi ý PI: Kp ≈ 10 %/bar, Ti ≈ 2 s.', 'Ghi e[k−1] vào "Ctrl".E1 ở CUỐI mỗi lần gọi OB30.'],
    grading: { scenario: gradeL24 },
  },
  {
    id: 'L25', part: 6, week: 18, machineId: 'pressure', level: 3, durationMin: 150, process: true, setup: { Receiver: false, Demand: false, NoDamper: true },
    title: 'PID có lọc thông thấp rời rạc cho tín hiệu nhiễu',
    objectives: ['Rời rạc hóa bộ lọc thông thấp bậc 1 G(s) = 1/(Tf·s + 1): y[k] = y[k−1] + α(x[k] − y[k−1]), α = Ts/(Tf + Ts)', 'Chọn Tf: đủ lọc nhiễu nhưng không làm chậm vòng điều khiển', 'Hiện tượng chồng phổ (aliasing) khi Ts quá lớn so với tần số nhiễu', 'Khâu D trên giá trị đo đã lọc (không lấy vi phân sai lệch)'],
    tasks: [
      'Bấm "Tháo bộ giảm chấn xung": PT-201 có nhiễu xung 10–25 Hz biên độ ±0,25 bar. Đóng HV-202.',
      'OB30 (10–50 ms): lọc PV → "Ctrl".PV_f, rồi PID trên PV_f với D = −Kp·Td·(PV_f[k] − PV_f[k−1])/Ts.',
      'Yêu cầu: σ(PV_f) nhỏ hơn 3 lần σ(PV); tốc độ đặt biến tần rung < 1,5 %; SP 6 → 7 bar xác lập trong 8 s.',
      'Thí nghiệm: Tf = 0 / 0,05 / 0,15 / 0,5 s và Ts = 20 ms / 100 ms. Vì sao Ts = 100 ms thấy dao động chậm "giả" trên đồ thị PV?',
      PROC_SAFETY,
    ],
    hints: ['Tf càng lớn càng êm nhưng thêm trễ vào vòng: giữ Tf nhỏ hơn khoảng τ/10.', 'Ts = 20 ms → tần số Nyquist 25 Hz, vẫn sát tần số nhiễu: cần lọc.'],
    grading: { scenario: gradeL25 },
  },
  {
    id: 'L26', part: 6, week: 18, machineId: 'furnace', level: 4, durationMin: 180, process: true,
    title: 'Lò nhiệt: nhận dạng mô hình, rời rạc hóa và chỉnh định PID',
    objectives: ['Thí nghiệm bước ở chế độ bằng tay, nhận dạng mô hình FOPDT: K, τ, θ', 'Chỉnh định PID theo IMC / lambda, Ziegler–Nichols, Cohen–Coon và so sánh', 'Rời rạc hóa PID có lọc khâu D (Euler lùi / Tustin), chống bão hòa tích phân', 'Chuyển bằng tay ↔ tự động không giật (bumpless transfer)'],
    tasks: [
      'Chế độ bằng tay ("Ctrl".Auto = FALSE): TY101A theo "Ctrl".ManOut. Đặt ManOut = 30 %, ghi đồ thị, tính K = ΔT/ΔU, θ và τ (phương pháp 28 % – 63 %).',
      'Tính Kp, Ti, Td theo IMC (λ ≈ θ … 2θ) và thử thêm Ziegler–Nichols. Ghi bảng so sánh vào báo cáo.',
      'Viết OB30: PID rời rạc có lọc khâu D (Tf), vi phân theo PV, chống bão hòa tích phân, bám tích phân khi bằng tay.',
      'Yêu cầu: chuyển sang tự động không giật; vọt lố ≤ 5 %; sai lệch tĩnh < 1,5 °C; sau 90 s bão hòa (mở cửa, SP = 500 °C) vọt lố ≤ 15 °C.',
      PROC_SAFETY,
    ],
    hints: ['IMC cho FOPDT: Kp = (τ + θ/2)/(K(λ + θ/2)), Ti = τ + θ/2, Td = τθ/(2τ + θ).', 'K tính theo %/°C → Kp có đơn vị %/°C.', 'Bám tích phân: khi Auto = FALSE, I := ManOut − Kp·e.'],
    grading: { scenario: gradeL26 },
  },
];
