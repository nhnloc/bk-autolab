// Kịch bản "Chạy thử mẫu" cho Phần 6 (lò nhiệt, trạm khí nén) — dùng bởi tools/record-demos.mjs.
// s: { run(ms), press(id, ms), hold(id, on), note(vi, en), write(op, v), quiet(tags), speed(x) }

export const PROCESS_SCRIPTS = {
  L27: async (s) => {
    s.speed(4); s.quiet(['H_Level']);
    s.note('Bồn T-301: bơm xả P-302 rút 60 L/min liên tục. SP = 1000 mm, vùng trễ 400 mm → cấp nước ở 800 mm, ngừng ở 1200 mm.', 'Tank T-301: discharge pump P-302 draws 60 L/min continuously. SP = 1000 mm, hysteresis 400 mm → fill at 800 mm, stop at 1200 mm.');
    await s.run(2000);
    s.note('Nhấn Start: mức 600 mm < 800 mm → mở van FV-301 100 % TRƯỚC, khi van mở quá nửa mới chạy bơm P-301.', 'Press Start: level 600 mm < 800 mm → open valve FV-301 to 100 % FIRST, start pump P-301 once the valve is more than half open.');
    await s.press('Start');
    await s.run(45000);
    s.note('Tới 1200 mm: dừng bơm, đóng van. Mức tụt đều 10 mm/s (bồn tích phân: Q_ra cố định) tới 800 mm thì cấp lại.', 'At 1200 mm: pump stops, valve closes. The level falls steadily at 10 mm/s (integrating tank: fixed Q_out) down to 800 mm, then filling restarts.');
    await s.run(90000);
    s.note('Mở thêm XV-303 (+40 L/min): mức tụt nhanh hơn, nạp chậm hơn — chu kỳ thay đổi.', 'Open XV-303 too (+40 L/min): the level falls faster and fills slower — the cycle changes.');
    await s.press('Demand', 100);
    await s.run(60000);
    await s.press('Demand', 100);
    s.note('Thử LSHH-301 (chống tràn): bơm dừng, van đóng, lỗi được chốt. Reset rồi Start để chạy lại.', 'Test LSHH-301 (overflow protection): pump stops, valve closes, the fault latches. Reset, then Start to run again.');
    await s.press('TestLSHH', 1000);
    await s.run(4000);
    await s.press('Reset', 300); await s.run(500); await s.press('Start');
    await s.run(20000);
    s.note('Nhấn Stop.', 'Press Stop.');
    await s.press('Stop', 150);
    await s.run(3000);
  },
  L28: async (s) => {
    s.speed(1);
    s.note('Vòng lưu lượng FIC-301 (OB30 mỗi 100 ms): đo FT-301, chỉnh van FV-301. Van chỉ chạy 25 %/s — đây là phần chậm nhất của vòng.', 'Flow loop FIC-301 (OB30 every 100 ms): measures FT-301, moves valve FV-301. The valve can only move 25 %/s — the slowest part of the loop.');
    await s.run(1500);
    await s.press('Start');
    await s.run(10000);
    s.note('Đổi FSP 50 → 90 L/min: van mở thêm, lưu lượng vào SP trong khoảng 2 s.', 'Change FSP 50 → 90 L/min: the valve opens further, the flow reaches SP in about 2 s.');
    s.write('"Ctrl".FSP', 90);
    await s.run(8000);
    s.note('"Giảm áp nguồn" 35 %: cùng độ mở van cho ít nước hơn — PI mở van thêm để giữ đúng 90 L/min.', '"Supply pressure drop" 35 %: the same valve opening gives less water — the PI opens the valve further to keep 90 L/min.');
    await s.press('SupplyDrop', 100);
    await s.run(8000);
    await s.press('SupplyDrop', 100);
    await s.run(5000);
    s.note('FSP 90 → 40 L/min.', 'FSP 90 → 40 L/min.');
    s.write('"Ctrl".FSP', 40);
    await s.run(8000);
    s.note('Nhấn Stop.', 'Press Stop.');
    await s.press('Stop', 150);
    await s.run(3000);
  },
  L29: async (s) => {
    s.speed(4); s.quiet(['H_Level']);
    s.note('Vòng mức LIC-301 (OB30 mỗi 0,5 s) điều khiển thẳng van FV-301. Bồn có bơm xả lưu lượng cố định → quá trình TÍCH PHÂN.', 'Level loop LIC-301 (OB30 every 0.5 s) drives valve FV-301 directly. The tank has a fixed-flow discharge pump → an INTEGRATING process.');
    await s.run(2000);
    await s.press('Start');
    await s.run(70000);
    s.note('Đổi SP 1000 → 1300 mm: PI trên quá trình tích phân luôn vọt lố một chút khi đổi SP.', 'Change SP 1000 → 1300 mm: a PI on an integrating process always overshoots a little on a setpoint change.');
    s.write('"Ctrl".SP', 1300);
    await s.run(80000);
    s.note('Mở XV-303 (+40 L/min): mức tụt rồi tích phân mở van thêm, mức trở về SP.', 'Open XV-303 (+40 L/min): the level dips, the integral opens the valve further and the level returns to SP.');
    await s.press('Demand', 100);
    await s.run(70000);
    s.note('Chuyển Mode = 1 (bộ P): khi có tải, mức ổn định THẤP hơn SP — sai lệch tĩnh do tải.', 'Switch to Mode = 1 (P controller): under load the level settles BELOW SP — load-induced steady-state error.');
    s.write('"Ctrl".Mode', 1);
    await s.run(60000);
    s.write('"Ctrl".Mode', 2);
    await s.press('Demand', 100);
    await s.run(30000);
    s.note('Nhấn Stop.', 'Press Stop.');
    await s.press('Stop', 150);
    await s.run(3000);
  },
  L30: async (s) => {
    s.speed(4); s.quiet(['H_Level']);
    s.note('Điều khiển TẦNG: LIC-301 (OB31 mỗi 1 s) tính lưu lượng đặt FSP cho FIC-301 (OB30 mỗi 100 ms), FIC điều khiển van.', 'CASCADE control: LIC-301 (OB31 every 1 s) computes the flow setpoint FSP for FIC-301 (OB30 every 100 ms), the FIC moves the valve.');
    await s.run(2000);
    await s.press('Start');
    await s.run(70000);
    s.note('Đổi SP 1000 → 1300 mm: vòng ngoài tăng FSP, vòng trong bám FSP ngay (xem hai đường lưu lượng trên đồ thị).', 'Change SP 1000 → 1300 mm: the outer loop raises FSP, the inner loop tracks it at once (see the two flow lines on the trend).');
    s.write('"Ctrl".SP', 1300);
    await s.run(90000);
    s.note('"Giảm áp nguồn" 35 %: vòng trong khử nhiễu trong vài giây — mức gần như không đổi (với vòng đơn L29, mức lệch khoảng 25 mm).', '"Supply pressure drop" 35 %: the inner loop removes it within seconds — the level hardly moves (with the single loop of L29 it deviates about 25 mm).');
    await s.press('SupplyDrop', 100);
    await s.run(40000);
    await s.press('SupplyDrop', 100);
    s.note('Mở XV-303 (+40 L/min): nhiễu phía ra, vòng ngoài tăng FSP để giữ mức.', 'Open XV-303 (+40 L/min): an outlet disturbance, the outer loop raises FSP to hold the level.');
    await s.press('Demand', 100);
    await s.run(70000);
    await s.press('Demand', 100);
    await s.run(20000);
    s.note('Nhấn Stop.', 'Press Stop.');
    await s.press('Stop', 150);
    await s.run(3000);
  },
  L21: async (s) => {
    s.speed(5); s.quiet(['TY101', 'H_Ready']);
    s.note('Lò nguội 25 °C, SP = 250 °C. Bấm vào bong bóng TT-101, TIC-101, TY-101 trên sơ đồ P&ID để xem I/O tương ứng.', 'Furnace cold at 25 °C, SP = 250 °C. Click the TT-101, TIC-101, TY-101 bubbles on the P&ID to see their I/O.');
    await s.run(3000);
    s.note('Nhấn Start: PV < SP nên SSR TY-101 đóng 100 % công suất — nhiệt độ tăng sau một khoảng trễ.', 'Press Start: PV < SP so SSR TY-101 is on at 100 % power — the temperature rises after a dead time.');
    await s.press('Start');
    await s.run(60000);
    s.note('ON/OFF: chạm SP thì cắt, nhưng nhiệt "đang trên đường" làm nhiệt độ vọt lố; dưới SP thì đóng lại. Nhiễu đo làm SSR đóng cắt liên tục quanh SP — xem bảng "Đóng/cắt SSR mỗi phút".', 'ON/OFF: at SP the heater switches off, but the heat "on its way" causes overshoot; below SP it switches on again. Measurement noise makes the SSR chatter around SP — see "SSR switchings per minute".');
    await s.run(70000);
    s.note('Mở cửa lò: ZSC-103 = 0 → liên động cắt dây đốt, nhiệt độ buồng lò tụt nhanh.', 'Open the furnace door: ZSC-103 = 0 → the interlock cuts the heater, the chamber temperature drops fast.');
    await s.press('Door', 100);
    await s.run(10000);
    s.note('Đóng cửa: tiếp tục gia nhiệt về SP.', 'Close the door: heating resumes towards SP.');
    await s.press('Door', 100);
    await s.run(25000);
    s.note('Thử công tắc TSHH-102: dây đốt bị cắt, đèn Fault sáng và CHỐT — nhả nút thử vẫn không tự gia nhiệt lại.', 'Test switch TSHH-102: the heater is cut, the Fault lamp lights and LATCHES — releasing the test button does not restart heating.');
    await s.press('TestTSHH', 1000);
    await s.run(6000);
    s.note('Nhấn Reset rồi Start để chạy lại.', 'Press Reset then Start to run again.');
    await s.press('Reset', 300); await s.run(500); await s.press('Start');
    await s.run(15000);
    s.note('Nhấn Stop: tắt dây đốt, lò nguội dần.', 'Press Stop: heater off, the furnace slowly cools down.');
    await s.press('Stop', 150);
    await s.run(5000);
  },
  L22: async (s) => {
    s.speed(2); s.quiet(['H_Press']);
    s.note('HV-202 mở: bình chứa lớn V-202 làm quá trình CHẬM. SP = 7 bar, vùng trễ Hyst = 1 bar.', 'HV-202 open: the large receiver V-202 makes the process SLOW. SP = 7 bar, hysteresis Hyst = 1 bar.');
    await s.run(2000);
    s.note('Nhấn Start: máy nén chạy 100 % tới 7,5 bar (SP + Hyst/2) thì dừng.', 'Press Start: the compressor runs at 100 % up to 7.5 bar (SP + Hyst/2), then stops.');
    await s.press('Start');
    await s.run(45000);
    s.note('Áp suất giảm tới 6,5 bar (SP − Hyst/2) thì máy nén chạy lại. Giữa hai ngưỡng máy giữ nguyên trạng thái — nhiễu không làm đóng cắt dày.', 'Pressure falls to 6.5 bar (SP − Hyst/2), then the compressor restarts. Between the thresholds it keeps its state — noise causes no chattering.');
    await s.run(50000);
    s.note('Giảm Hyst xuống 0,4 bar: dao động nhỏ hơn nhưng khởi động nhiều lần hơn.', 'Reduce Hyst to 0.4 bar: smaller ripple but more starts.');
    s.write('"Ctrl".Hyst', 0.4);
    await s.run(40000);
    s.note('Đóng HV-202 (chỉ còn bình đệm nhỏ V-201): áp suất đổi rất nhanh — chỉ có thời gian nghỉ tối thiểu 3 s giới hạn số lần khởi động. Hệ nhanh không hợp với ON/OFF.', 'Close HV-202 (only the small buffer V-201 remains): pressure changes very fast — only the 3 s minimum rest limits the starts. A fast process does not suit ON/OFF.');
    await s.press('Receiver', 100);
    await s.run(30000);
    s.note('Nhấn Stop.', 'Press Stop.');
    await s.press('Stop', 150);
    await s.run(3000);
  },
  L23: async (s) => {
    s.speed(10); s.quiet(['TY101', 'H_Ready']);
    s.note('Bộ PI chạy trong OB30 mỗi Ts = 1 s; OB31 (100 ms) điều rộng xung SSR với chu kỳ 2 s. SP = 300 °C.', 'The PI runs in OB30 every Ts = 1 s; OB31 (100 ms) pulse-width modulates the SSR with a 2 s period. SP = 300 °C.');
    await s.run(3000);
    s.note('Nhấn Start: đầu ra bão hòa 100 % lúc đầu (sai lệch lớn), tích phân được kẹp để không bão hòa.', 'Press Start: the output saturates at 100 % at first (large error); the integral is clamped against windup.');
    await s.press('Start');
    await s.run(90000);
    s.note('Gần SP: OUT giảm dần, SSR đóng cắt theo xung — công suất trung bình đúng bằng OUT %. Nhiệt độ vào SP gần như không vọt lố.', 'Near SP: OUT decreases, the SSR switches in pulses — average power equals OUT %. The temperature settles at SP with almost no overshoot.');
    await s.run(150000);
    s.note('Mở cửa 15 s (nhiễu tải): nhiệt độ tụt, tích phân tăng đầu ra để bù.', 'Door open for 15 s (load disturbance): the temperature drops, the integral raises the output to compensate.');
    await s.press('Door', 100);
    await s.run(15000);
    await s.press('Door', 100);
    await s.run(160000);
    s.note('Nhấn Stop.', 'Press Stop.');
    await s.press('Stop', 150);
    await s.run(5000);
  },
  L24: async (s) => {
    s.speed(1); s.quiet(['H_Press']);
    s.note('HV-202 đóng: chỉ bình đệm V-201 — quá trình NHANH (τ ≈ 2 s). Bộ PI chạy trong OB30 mỗi 50 ms, xuất tốc độ cho biến tần SC-201.', 'HV-202 closed: only the buffer V-201 — FAST process (τ ≈ 2 s). The PI runs in OB30 every 50 ms and sends a speed reference to VFD SC-201.');
    await s.run(1500);
    await s.press('Start');
    s.note('Start: áp suất lên 6 bar.', 'Start: pressure rises to 6 bar.');
    await s.run(15000);
    s.note('Đổi SP 6 → 7 bar: PI đưa áp suất lên SP trong vài giây, không còn sai lệch tĩnh.', 'Change SP 6 → 7 bar: the PI brings the pressure to SP within seconds, no steady-state error.');
    s.write('"Ctrl".SP', 7);
    await s.run(12000);
    s.note('Mở XV-206 (tải tăng): áp suất tụt rồi khâu tích phân tăng tốc độ máy nén để trở về SP.', 'Open XV-206 (more load): the pressure dips, then the integral raises the compressor speed back to SP.');
    await s.press('Demand', 100);
    await s.run(15000);
    s.note('Chuyển Mode = 1 (bộ P): không có tích phân → áp suất ổn định THẤP hơn SP (sai lệch tĩnh).', 'Switch to Mode = 1 (P controller): no integral → the pressure settles BELOW SP (steady-state error).');
    s.write('"Ctrl".Mode', 1);
    await s.run(12000);
    s.note('Mode = 3 (bộ PD): đáp ứng nhanh hơn nhưng vẫn còn sai lệch tĩnh, đầu ra rung theo nhiễu đo.', 'Mode = 3 (PD controller): faster but still a steady-state error, the output jitters with measurement noise.');
    s.write('"Ctrl".Mode', 3);
    await s.run(12000);
    s.note('Trở lại Mode = 2 (PI): sai lệch về 0.', 'Back to Mode = 2 (PI): the error returns to 0.');
    s.write('"Ctrl".Mode', 2);
    await s.run(12000);
    await s.press('Demand', 100);
    await s.run(6000);
    s.note('Nhấn Stop.', 'Press Stop.');
    await s.press('Stop', 150);
    await s.run(3000);
  },
  L25: async (s) => {
    s.speed(1); s.quiet(['H_Press']);
    s.note('Đã tháo bộ giảm chấn: PT-201 có nhiễu xung 10–25 Hz. OB30 chạy mỗi 20 ms: lọc thông thấp (Tf = 0,15 s) rồi PID trên giá trị đã lọc.', 'Damper removed: PT-201 carries 10–25 Hz pulsation noise. OB30 runs every 20 ms: low-pass filter (Tf = 0.15 s), then PID on the filtered value.');
    await s.run(1500);
    await s.press('Start');
    await s.run(15000);
    s.note('So sánh trên đồ thị: PV (cam) nhiễu mạnh, áp suất thật (xanh) và tốc độ biến tần (lục) êm.', 'Compare on the trend: PV (orange) is very noisy, the real pressure (blue) and the VFD speed (green) are smooth.');
    await s.run(6000);
    s.note('Đặt Tf = 0 (bỏ lọc): khâu D khuếch đại nhiễu, tốc độ biến tần rung mạnh.', 'Set Tf = 0 (no filter): the D term amplifies the noise, the VFD speed jitters strongly.');
    s.write('"Ctrl".Tf', 0);
    await s.run(8000);
    s.note('Trả Tf = 0,15 s: đầu ra êm trở lại.', 'Restore Tf = 0.15 s: the output is smooth again.');
    s.write('"Ctrl".Tf', 0.15);
    await s.run(6000);
    s.note('Đổi SP 6 → 7 bar và mở XV-206: PID có lọc vẫn bám điểm đặt.', 'Change SP 6 → 7 bar and open XV-206: the filtered PID still tracks the setpoint.');
    s.write('"Ctrl".SP', 7);
    await s.run(10000);
    await s.press('Demand', 100);
    await s.run(15000);
    await s.press('Demand', 100);
    s.note('Nhấn Stop.', 'Press Stop.');
    await s.press('Stop', 150);
    await s.run(3000);
  },
  L26: async (s) => {
    s.speed(10); s.quiet(['H_Ready']);
    s.note('Thí nghiệm bước ở chế độ BẰNG TAY: Auto = FALSE, ManOut = 30 %. Thyristor TY-101A cấp 30 % công suất cố định.', 'Step test in MANUAL mode: Auto = FALSE, ManOut = 30 %. Thyristor TY-101A supplies a fixed 30 % power.');
    s.write('"Ctrl".ManOut', 30);
    await s.run(2000);
    await s.press('Start');
    await s.run(150000);
    s.note('Đọc đồ thị: ΔT ≈ 270 °C cho ΔU = 30 % → K ≈ 9 °C/%; trễ θ ≈ 10 s; τ ≈ 70 s (phương pháp 28 %–63 %).', 'Read the trend: ΔT ≈ 270 °C for ΔU = 30 % → K ≈ 9 °C/%; dead time θ ≈ 10 s; τ ≈ 70 s (28 %–63 % method).');
    await s.run(30000);
    s.note('Chuyển sang TỰ ĐỘNG (SP = 300 °C): nhờ bám tích phân, đầu ra không giật; PID (IMC: Kp = 0,5, Ti = 60 s, Td = 4,5 s) đưa nhiệt độ về SP.', 'Switch to AUTOMATIC (SP = 300 °C): thanks to integral tracking the output does not jump; the PID (IMC: Kp = 0.5, Ti = 60 s, Td = 4.5 s) brings the temperature to SP.');
    s.write('"Ctrl".SP', 300);
    s.write('"Ctrl".Auto', true);
    await s.run(150000);
    s.note('Đổi SP lên 450 °C: đầu ra bão hòa 100 % một lúc; chống bão hòa tích phân giữ vọt lố nhỏ.', 'Raise SP to 450 °C: the output saturates at 100 % for a while; anti-windup keeps the overshoot small.');
    s.write('"Ctrl".SP', 450);
    await s.run(200000);
    s.note('Nhấn Stop.', 'Press Stop.');
    await s.press('Stop', 150);
    await s.run(5000);
  },
};
