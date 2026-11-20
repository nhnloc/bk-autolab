// Bài giảng Phần 6 — Điều khiển quá trình (P&ID, ON/OFF, PID rời rạc, lọc thông thấp, chu kỳ lấy mẫu).
// Cùng dạng với LECTURES trong lectures.js; được gộp vào LECTURES.

export const PROCESS_LECTURES = {
  L21: {
    durationMin: 40,
    outcomes: [
      { code: 'L21.1', text: 'Đọc sơ đồ P&ID theo ISA-5.1: mã chữ thiết bị đo, ký hiệu bong bóng, loại đường tín hiệu, vòng điều khiển và liên động.' },
      { code: 'L21.2', text: 'Chuẩn hóa tín hiệu analog S7-1200 (0..27648) sang đơn vị kỹ thuật; nhận biết vượt dải và đứt dây.' },
      { code: 'L21.3', text: 'Lập trình điều khiển ON/OFF và giải thích vì sao quá trình có trễ luôn dao động quanh điểm đặt.' },
      { code: 'L21.4', text: 'Thiết kế liên động an toàn độc lập với vòng điều khiển (TSHH, công tắc cửa, lỗi cảm biến).' },
    ],
    sections: [
      {
        title: '1. P&ID là gì?',
        body: `**P&ID** (Piping and Instrumentation Diagram — sơ đồ đường ống và thiết bị đo) là bản vẽ "ngôn ngữ chung" giữa kỹ sư công nghệ, kỹ sư điều khiển và người vận hành. Nó cho biết: thiết bị chính (lò, bồn, bơm, máy nén), đường ống, van, **thiết bị đo** và **vòng điều khiển** nối chúng với nhau.

Ký hiệu theo tiêu chuẩn **ANSI/ISA-5.1**. Mỗi thiết bị đo là một **bong bóng** chứa mã chữ (chức năng) và số vòng (loop number):

| Bong bóng | Ý nghĩa |
|---|---|
| Tròn trơn | Thiết bị đặt tại hiện trường (cảm biến, công tắc, bộ chấp hành) |
| Tròn có vạch ngang | Lắp trên tủ/bảng điều khiển, người vận hành thấy được |
| Tròn trong hình vuông | Chức năng thực hiện trong hệ điều khiển dùng chung (PLC/DCS), có hiển thị trên HMI |
| Hình thoi chữ I | Logic liên động (interlock) |

| Đường | Ý nghĩa |
|---|---|
| Liền đậm | Đường công nghệ (ống, dòng năng lượng) |
| Nét đứt | Tín hiệu điện (4–20 mA, 24 V) |
| Chấm tròn | Liên kết phần mềm / dữ liệu bên trong PLC |`,
      },
      {
        title: '2. Mã chữ thiết bị đo',
        body: `**Chữ đầu** = đại lượng đo; **các chữ sau** = chức năng.

| Chữ đầu | Đại lượng | Chữ sau | Chức năng |
|---|---|---|---|
| T | Nhiệt độ | T | Transmitter — bộ chuyển đổi/truyền tín hiệu |
| P | Áp suất | I | Indicator — chỉ thị |
| F | Lưu lượng | C | Controller — bộ điều khiển |
| L | Mức | Y | Relay/compute — rơ-le, bộ chuyển đổi, bộ chấp hành điện |
| S | Tốc độ | S | Switch — công tắc |
| Z | Vị trí | H / HH / L | Ngưỡng cao / rất cao / thấp |

Ví dụ trên lò F-101: **TT-101** cặp nhiệt + bộ chuyển đổi; **TIC-101** bộ điều khiển chỉ thị nhiệt độ (trong PLC); **TY-101** rơ-le bán dẫn SSR; **TSHH-102** công tắc nhiệt độ rất cao; **ZSC-103** công tắc vị trí "cửa đóng" (C = closed).

Các thiết bị cùng **số vòng** (101) thuộc một vòng điều khiển: TT-101 → TIC-101 → TY-101 → dây đốt EH-101.`,
      },
      {
        title: '3. Tín hiệu analog trong S7-1200',
        body: `Cảm biến công nghiệp xuất **4–20 mA** hoặc **0–10 V**. Module analog số hóa thành số nguyên:

| Mã số | Ý nghĩa |
|---|---|
| 0 | Đầu dải (0 °C, 0 bar, 4 mA) |
| 27648 | Cuối dải (1000 °C, 10 bar, 20 mA) |
| 27649..32511 | Vượt dải (overrange) — vẫn đọc được |
| 32767 (7FFF hex) | Đứt dây / lỗi kênh |

Chuẩn hóa sang đơn vị kỹ thuật: \`PV = lo + (raw / 27648)·(hi − lo)\`. Trong PLC dùng hai lệnh:
- \`NORM_X(MIN := 0, VALUE := "TT101", MAX := 27648)\` → số thực 0..1
- \`SCALE_X(MIN := 0.0, VALUE := …, MAX := 1000.0)\` → °C

**Luôn kiểm tra lỗi kênh trước khi điều khiển.** Đứt cặp nhiệt → raw = 32767 → PV đọc 1185 °C: bộ ON/OFF sẽ tắt nhiệt (an toàn), nhưng bộ làm mát lại chạy hết công suất! Phải báo lỗi và đưa đầu ra về trạng thái an toàn.`,
      },
      {
        title: '4. Điều khiển ON/OFF (hai vị trí)',
        body: `Luật đơn giản nhất: \`u = 100 % (PV < SP); u = 0 (PV ≥ SP)\`.

Vì quá trình có **quán tính** và **thời gian trễ** θ (nhiệt cần thời gian truyền từ dây đốt tới cặp nhiệt), khi PV vừa chạm SP thì nhiệt "đang trên đường" vẫn làm PV tăng tiếp → **vọt lố**; khi PV xuống dưới SP, dây đốt bật nhưng phải sau θ nhiệt độ mới tăng → **hụt**. Kết quả: PV **luôn dao động** quanh SP, biên độ tăng theo θ và theo công suất dư.

Thêm nhiễu đo: khi PV ≈ SP, mỗi chu kỳ quét nhiễu làm PV vượt qua lại SP → đầu ra **đóng cắt liên tục** (chattering). SSR chịu được, nhưng contactor hay máy nén sẽ hỏng nhanh → cần **vùng trễ** (bài L22) hoặc điều khiển liên tục PID (L23).`,
      },
      {
        title: '5. Liên động an toàn',
        body: `Vòng điều khiển (TIC) giữ chất lượng; **liên động** (interlock) giữ an toàn — hai chức năng phải tách biệt:
- **TSHH-102** (950 °C): công tắc riêng, không phụ thuộc TT-101. Tác động → cắt dây đốt, **chốt lỗi**, chỉ Reset được khi đã hết quá nhiệt.
- **ZSC-103**: mở cửa → cắt dây đốt (bảo vệ người).
- Dự phòng cuối cùng là **cầu chì nhiệt phần cứng** 990 °C (trong mô phỏng: chạm tới là bị tính lỗi).

Trên P&ID, liên động vẽ bằng hình thoi chữ **I**, có đường tín hiệu tới thiết bị bị cắt (TY-101).`,
      },
    ],
    quiz: [
      { q: 'Bong bóng "PIC-201" vẽ tròn trong hình vuông nghĩa là gì?', options: ['Đồng hồ áp suất cơ tại hiện trường', 'Bộ điều khiển áp suất có chỉ thị, thực hiện trong PLC/DCS', 'Công tắc áp suất'], answer: 1, explain: 'P = áp suất, I = chỉ thị, C = điều khiển; tròn trong vuông = chức năng trong hệ điều khiển dùng chung.' },
      { q: 'Kênh analog S7-1200 đọc 32767. Nguyên nhân?', options: ['Áp suất đúng bằng cuối dải', 'Đứt dây / lỗi kênh', 'Nhiễu'], answer: 1, explain: '27648 là cuối dải; 32767 (7FFF hex) là giá trị báo lỗi kênh.' },
      { q: 'Vì sao ON/OFF trên lò luôn dao động quanh điểm đặt?', options: ['Do PLC quét quá chậm', 'Do quán tính và thời gian trễ của quá trình', 'Do SSR bị hỏng'], answer: 1, explain: 'Nhiệt "đang trên đường" sau khi cắt làm vọt lố; sau khi bật phải chờ θ mới tăng.' },
    ],
  },

  L22: {
    durationMin: 30,
    outcomes: [
      { code: 'L22.1', text: 'Lập trình ON/OFF có vùng trễ (Schmitt trigger) bằng bit nhớ.' },
      { code: 'L22.2', text: 'Chọn độ rộng vùng trễ theo biên độ nhiễu và giới hạn số lần khởi động động cơ.' },
      { code: 'L22.3', text: 'Ước lượng chu kỳ dao động từ tốc độ nạp/xả và giải thích ảnh hưởng của dung tích bình chứa.' },
    ],
    sections: [
      {
        title: '1. Vùng trễ (hysteresis)',
        body: `Dùng **hai ngưỡng** thay vì một:
- PV ≤ \`SP − H/2\` → **bật** máy nén
- PV ≥ \`SP + H/2\` → **tắt** máy nén
- Ở giữa → **giữ nguyên** trạng thái trước (cần một bit nhớ)

Trong SCL: \`IF PV <= SP - H/2 THEN Comp := TRUE; END_IF;\` và \`IF PV >= SP + H/2 THEN Comp := FALSE; END_IF;\`

H phải **lớn hơn biên độ nhiễu đỉnh–đỉnh** của PV, nếu không vẫn còn đóng cắt dày. Đây chính là công tắc áp suất cơ "cut-in 6 bar / cut-out 8 bar" của máy nén thật (bài L03).`,
      },
      {
        title: '2. Độ rộng vùng trễ ↔ số lần khởi động',
        body: `Chu kỳ một lần bật–tắt: \`T ≈ H / v_in + H / v_out\`, với v_in, v_out là tốc độ tăng/giảm áp (bar/s) đọc trên đồ thị.

| H nhỏ | H lớn |
|---|---|
| Áp suất ổn định hơn | Áp suất dao động nhiều |
| Khởi động nhiều lần/giờ → nóng động cơ, mòn tiếp điểm | Ít khởi động, động cơ bền |

Động cơ máy nén thật thường cho phép khoảng **6–15 lần khởi động/giờ**. Ngoài vùng trễ còn dùng **thời gian nghỉ tối thiểu** (anti short-cycle) và **thời gian chạy tối thiểu** bằng TON. (Mô phỏng đã thu nhỏ thời gian nên số lần/phút cao hơn thực tế.)`,
      },
      {
        title: '3. Dung tích bình chứa quyết định động học',
        body: `Cân bằng khối lượng khí: \`C·dP/dt = Q_in − Q_out\` (Q_in: máy nén, Q_out: hộ tiêu thụ). Dung tích C càng lớn, áp suất đổi càng chậm.

| HV-202 | Dung tích | τ quá trình | Phù hợp |
|---|---|---|---|
| Mở (có V-202) | Lớn | ≈ 20 s | ON/OFF có vùng trễ, Ts ≈ 0,1–0,5 s |
| Đóng (chỉ V-201) | Nhỏ | ≈ 2 s | Biến tần + PI/PID, Ts ≈ 20–100 ms |

Thử đóng HV-202 khi đang chạy ON/OFF: số lần khởi động tăng vọt — hệ nhanh không hợp ON/OFF. Đó là lý do trạm khí nén hiện đại dùng **biến tần + PID** (L24).`,
      },
    ],
    quiz: [
      { q: 'SP = 7 bar, H = 1 bar. Máy nén đang tắt, PV = 6,8 bar. Máy nén sẽ…', options: ['Bật', 'Giữ tắt', 'Bật nửa tốc độ'], answer: 1, explain: '6,8 bar vẫn ở trong vùng trễ (6,5..7,5) → giữ trạng thái cũ.' },
      { q: 'Tăng độ rộng vùng trễ H thì…', options: ['Ít lần khởi động hơn, áp suất dao động nhiều hơn', 'Nhiều lần khởi động hơn', 'Không thay đổi gì'], answer: 0, explain: 'Chu kỳ T ≈ H/v_in + H/v_out tăng theo H.' },
      { q: 'Vì sao đóng HV-202 làm ON/OFF đóng cắt dày hơn?', options: ['Dung tích nhỏ → áp suất đổi nhanh', 'Biến tần yếu đi', 'Cảm biến nhiễu hơn'], answer: 0, explain: 'C·dP/dt = ΔQ: C nhỏ thì dP/dt lớn.' },
    ],
  },

  L23: {
    durationMin: 45,
    outcomes: [
      { code: 'L23.1', text: 'Mô tả quá trình bằng mô hình bậc nhất có trễ (FOPDT) K, τ, θ.' },
      { code: 'L23.2', text: 'Chọn chu kỳ lấy mẫu Ts theo τ và θ; giải thích hậu quả khi Ts quá nhỏ hoặc quá lớn.' },
      { code: 'L23.3', text: 'Rời rạc hóa bộ PI từ hàm truyền bằng Euler lùi / Tustin, viết dạng vị trí và dạng vận tốc.' },
      { code: 'L23.4', text: 'Tách chu kỳ lấy mẫu (OB30) và chu kỳ điều rộng xung SSR; chống bão hòa tích phân.' },
    ],
    sections: [
      {
        title: '1. Mô hình quá trình FOPDT',
        body: `Phần lớn quá trình nhiệt, áp suất, mức gần đúng bằng **bậc nhất có trễ**:

\`G(s) = K·e^(−θs) / (τs + 1)\`

| Tham số | Ý nghĩa | Lò F-101 | Bình V-201 (HV-202 đóng) |
|---|---|---|---|
| K | Hệ số khuếch đại: ΔPV / ΔOUT | ≈ 9 °C/% | ≈ 0,1 bar/% |
| τ | Hằng số thời gian (tới 63 %) | ≈ 70 s | ≈ 2 s |
| θ | Thời gian trễ | ≈ 10 s | ≈ 0,1 s (+ dốc biến tần 1 s) |

Lò thật có τ hàng chục phút; mô phỏng đã thu nhỏ để kịp làm trong buổi lab (dùng ×5, ×10 trên thanh công cụ).`,
      },
      {
        title: '2. Chọn chu kỳ lấy mẫu Ts',
        body: `Bộ điều khiển số chỉ "nhìn" quá trình mỗi Ts giây. Quy tắc thực hành:
- \`Ts ≈ τ/20 … τ/10\` (thời gian đáp ứng vòng kín chứa 10–20 mẫu)
- \`Ts ≤ θ/4\` khi trễ chiếm ưu thế
- Lấy mẫu chậm thêm vào vòng một độ trễ khoảng **Ts/2** → giảm độ dự trữ ổn định.

| Vòng điều khiển | Ts điển hình |
|---|---|
| Lưu lượng, áp suất chất lỏng | 0,1 – 0,5 s |
| Áp suất khí (bình nhỏ), tốc độ | 10 – 100 ms |
| Mức | 1 – 5 s |
| Nhiệt độ (lò, bồn) | 1 – 10 s |
| Nồng độ, pH chậm | 10 – 60 s |

**Quá nhanh** (Ts ≪ τ/50): lượng tử hóa làm \`e[k] − e[k−1]\` gần như chỉ còn nhiễu → khâu D vô dụng; tốn tài nguyên CPU. **Quá chậm** (Ts > τ/5): đáp ứng kém, dễ dao động, chồng phổ nhiễu (L25).

Trong PLC dùng **OB ngắt theo chu kỳ (Cyclic interrupt, OB30..38)**: được gọi đều đặn đúng Ts, còn OB1 thì thời gian quét thay đổi. Trong PLC Studio: thêm khối OB → chọn "Cyclic interrupt", đặt **Chu kỳ ngắt** ở đầu khối. Hằng số \`Ts\` dùng trong công thức **phải bằng** chu kỳ OB30.`,
      },
      {
        title: '3. Rời rạc hóa hàm truyền',
        body: `Thay toán tử s bằng xấp xỉ theo z (z⁻¹ = "mẫu trước"):

| Phương pháp | Thay s bằng | Đặc điểm |
|---|---|---|
| Euler tiến | \`(z − 1)/Ts\` | Đơn giản, có thể mất ổn định khi Ts lớn |
| Euler lùi | \`(1 − z⁻¹)/Ts\` | Luôn ổn định, dùng phổ biến trong PLC |
| Tustin (song tuyến) | \`(2/Ts)·(z − 1)/(z + 1)\` | Chính xác nhất về tần số |

Bộ PI \`C(s) = Kp·(1 + 1/(Ti·s))\`, Euler lùi cho khâu tích phân:

**Dạng vị trí** (dùng trong bài):
- \`I[k] = I[k−1] + Kp·(Ts/Ti)·e[k]\`
- \`u[k] = Kp·e[k] + I[k]\`

**Dạng vận tốc** (tăng dần, tự chống bão hòa khi kẹp u):
- \`u[k] = u[k−1] + Kp·(e[k] − e[k−1]) + Kp·(Ts/Ti)·e[k]\`

Tustin cho khâu tích phân: \`I[k] = I[k−1] + Kp·Ts/(2Ti)·(e[k] + e[k−1])\`.`,
      },
      {
        title: '4. Bão hòa tích phân (windup)',
        body: `Khi đầu ra đã 100 % (khởi động lò, cửa mở) mà sai lệch còn lớn, tích phân vẫn cộng dồn → khi PV về gần SP, I quá lớn làm **vọt lố mạnh**. Chống bão hòa:
- **Kẹp (clamping)**: giới hạn I trong 0..100 % hoặc ngừng tích phân khi u bão hòa cùng chiều với e.
- **Tính ngược (back-calculation)**: \`I += (Ts/Tt)·(u_sat − u)\` (u_sat: đầu ra đã giới hạn).`,
      },
      {
        title: '5. Chu kỳ điều khiển: điều rộng xung SSR',
        body: `SSR chỉ BẬT/TẮT. Để có công suất trung bình OUT %, dùng **điều rộng xung tỉ lệ thời gian**: trong mỗi chu kỳ \`PwmT\`, bật \`OUT/100·PwmT\` giây.

Chọn PwmT:
- **Nhỏ hơn nhiều** quán tính dây đốt/quá trình (ở đây dây đốt ≈ 8 s) → nhiệt độ không gợn theo xung.
- **Lớn hơn nhiều** độ phân giải thời gian: OB31 gọi mỗi 100 ms, PwmT = 2 s → độ phân giải 5 %.
- SSR: 1–5 s; contactor: ≥ 20–60 s (tuổi thọ cơ khí).
- Thường \`PwmT ≥ Ts\` để mỗi giá trị OUT được "phát" trọn ít nhất một chu kỳ.

Hai chu kỳ khác nhau, hai OB khác nhau: **OB30 (Ts = 1 s)** tính PI, **OB31 (100 ms)** phát xung.`,
      },
    ],
    quiz: [
      { q: 'Lò có τ = 70 s, θ = 10 s. Ts nào hợp lý nhất?', options: ['10 ms', '1 s', '30 s'], answer: 1, explain: 'τ/20..τ/10 = 3,5..7 s và θ/4 = 2,5 s → chọn khoảng 1 s là an toàn.' },
      { q: 'Đặt OB30 chu kỳ 500 ms nhưng "Ctrl".Ts = 1.0. Bộ PI sẽ…', options: ['Không đổi', 'Tích phân nhanh gấp 2 (Ti thực bằng một nửa)', 'Tích phân chậm gấp 2'], answer: 1, explain: 'Mỗi giây gọi 2 lần, mỗi lần cộng Kp·1,0/Ti·e → tích phân gấp đôi.' },
      { q: 'Điều rộng xung với PwmT = 60 s cho lò có dây đốt τ ≈ 8 s sẽ…', options: ['Nhiệt độ gợn sóng mạnh theo xung', 'Tốt hơn PwmT = 2 s', 'Không ảnh hưởng'], answer: 0, explain: 'PwmT phải nhỏ hơn nhiều quán tính của quá trình.' },
    ],
  },

  L24: {
    durationMin: 35,
    outcomes: [
      { code: 'L24.1', text: 'So sánh bộ P, PI, PD về sai lệch tĩnh, tốc độ đáp ứng và độ nhạy với nhiễu.' },
      { code: 'L24.2', text: 'Rời rạc hóa khâu vi phân và giải thích hiện tượng "đá vi phân" (derivative kick).' },
      { code: 'L24.3', text: 'Chọn Ts cho vòng nhanh có biến tần; giới hạn đầu ra analog.' },
    ],
    sections: [
      {
        title: '1. Ba thành phần P, I, D',
        body: `\`u(t) = Kp·[ e + (1/Ti)∫e dt + Td·de/dt ]\`

| Bộ | Ưu điểm | Nhược điểm |
|---|---|---|
| **P** \`u = U0 + Kp·e\` | Đơn giản, nhanh | Còn **sai lệch tĩnh** khi tải khác điểm làm việc U0: \`e_ss = (u_req − U0)/Kp\` (u_req: đầu ra cần thiết) |
| **PI** | Triệt tiêu sai lệch tĩnh | Chậm hơn, dễ vọt lố nếu Ti nhỏ |
| **PD** \`u = U0 + Kp·e + D\` | Đáp ứng nhanh, giảm vọt lố (dự báo) | Vẫn còn sai lệch tĩnh; **khuếch đại nhiễu đo** |
| **PID** | Đủ cả ba | Phải lọc khâu D (L25) |

Tăng Kp để giảm sai lệch của bộ P → dao động, mất ổn định. Đó là lý do cần khâu I.`,
      },
      {
        title: '2. Rời rạc hóa khâu D',
        body: `Euler lùi: \`D[k] = Kp·Td·(e[k] − e[k−1]) / Ts\`

- **Độ khuếch đại nhiễu**: một nhiễu δ trên PV làm D thay đổi \`Kp·Td·δ/Ts\`. Ts càng nhỏ, D càng nhạy nhiễu → không nên lấy mẫu nhanh vô ích.
- **Đá vi phân**: khi SP nhảy bậc, e nhảy theo → D thành xung rất lớn. Khắc phục: lấy vi phân theo **giá trị đo**: \`D[k] = −Kp·Td·(PV[k] − PV[k−1]) / Ts\` (SP không đổi giữa các bước nên trên đồ thị ổn định giống nhau).
- Lưu e[k−1] (hoặc PV[k−1]) ở **cuối** mỗi lần gọi OB30.`,
      },
      {
        title: '3. Vòng nhanh với biến tần',
        body: `Bình V-201 (HV-202 đóng): τ ≈ 2 s; biến tần tăng tốc 0 → 100 % trong 1 s (như một giới hạn tốc độ thay đổi). Chọn \`Ts = 20 … 100 ms\`; PLC quét OB1 mỗi 10 ms nên chu kỳ OB30 nhỏ nhất là 10 ms.

Đầu ra: \`SC201 := REAL_TO_INT(OUT·276.48)\` với OUT đã **giới hạn 0..100 %** — nếu không, OUT âm sẽ thành số âm, OUT > 118 % tràn kiểu Int.

Gợi ý chỉnh: bắt đầu bộ P (Ti rất lớn, Td = 0), tăng Kp tới khi hơi dao động rồi lùi một nửa; thêm I với Ti ≈ τ; thử D nhỏ (Td ≈ 0,05–0,1 s).`,
      },
    ],
    quiz: [
      { q: 'Bộ P (Kp = 10 %/bar, U0 = 50 %) cần 70 % tốc độ để giữ áp suất. Sai lệch tĩnh ≈ ?', options: ['0 bar', '2 bar', '0,2 bar'], answer: 1, explain: 'e = (70 − 50)/10 = 2 bar.' },
      { q: 'Vì sao lấy vi phân theo PV thay vì theo sai lệch e?', options: ['Tránh xung lớn khi SP nhảy bậc', 'Để có tích phân', 'Để chạy nhanh hơn'], answer: 0, explain: 'SP nhảy bậc làm de/dt rất lớn trong một mẫu (derivative kick).' },
      { q: 'Giảm Ts từ 50 ms xuống 10 ms (Td giữ nguyên), nhiễu trên khâu D sẽ…', options: ['Giảm 5 lần', 'Tăng khoảng 5 lần', 'Không đổi'], answer: 1, explain: 'D ≈ Kp·Td·δ/Ts.' },
    ],
  },

  L25: {
    durationMin: 40,
    outcomes: [
      { code: 'L25.1', text: 'Rời rạc hóa bộ lọc thông thấp bậc 1 và tính hệ số α từ Tf và Ts.' },
      { code: 'L25.2', text: 'Chọn Tf cân bằng giữa lọc nhiễu và trễ thêm vào vòng điều khiển.' },
      { code: 'L25.3', text: 'Giải thích hiện tượng chồng phổ (aliasing) và cách chống: lấy mẫu đủ nhanh, lọc trước khi giảm tần số mẫu.' },
      { code: 'L25.4', text: 'Ứng dụng lọc số trong PID (khâu D), hiển thị HMI, cân, đo mức.' },
    ],
    sections: [
      {
        title: '1. Bộ lọc thông thấp bậc 1',
        body: `\`G(s) = 1 / (Tf·s + 1)\` — tần số cắt \`fc = 1/(2π·Tf)\`. Thành phần tần số f bị suy giảm \`1/√(1 + (f/fc)²)\`.

Rời rạc hóa (Euler lùi): \`y[k] = y[k−1] + α·(x[k] − y[k−1])\`, với **\`α = Ts / (Tf + Ts)\`**

| Cách rời rạc | α |
|---|---|
| Euler lùi | \`Ts / (Tf + Ts)\` |
| Chính xác (ZOH) | \`1 − e^(−Ts/Tf)\` |
| Tustin | \`y[k] = a·y[k−1] + b·(x[k] + x[k−1])\`, \`a = (2Tf − Ts)/(2Tf + Ts)\`, \`b = Ts/(2Tf + Ts)\` |

Ví dụ Ts = 20 ms, Tf = 0,15 s → α ≈ 0,118; fc ≈ 1,06 Hz; nhiễu 20 Hz giảm khoảng 19 lần.

Chỉ cần **một biến nhớ** y[k−1] — rất nhẹ cho PLC. Đây còn gọi là "lọc trung bình trượt hàm mũ" (EMA).`,
      },
      {
        title: '2. Chọn Tf',
        body: `- \`fc\` thấp hơn tần số nhiễu vài lần (nhiễu xung máy nén 10–25 Hz → fc ≈ 1 Hz).
- \`Tf\` nhỏ hơn khoảng **τ/10** của quá trình: bộ lọc là một khâu quán tính thêm vào vòng, Tf lớn làm vòng chậm và dễ dao động.
- \`Tf ≥ Ts\`; nếu Tf ≈ 0 thì α ≈ 1, không lọc.

Lọc **giá trị đo** dùng cho cả khâu P và D; hoặc chỉ lọc khâu D theo dạng chuẩn \`Td·s / (Td/N·s + 1)\` với N = 5..20.`,
      },
      {
        title: '3. Chồng phổ (aliasing)',
        body: `Định lý lấy mẫu Shannon: muốn thấy đúng tín hiệu tần số f, phải lấy mẫu \`fs > 2f\`. Thành phần nhiễu f > fs/2 không biến mất mà **giả dạng** thành tần số thấp \`|f − n·fs|\`.

Ví dụ: nhiễu 19 Hz, Ts = 100 ms (fs = 10 Hz) → thấy dao động "giả" **1 Hz** trên PV. Bộ lọc số chạy SAU khi lấy mẫu **không thể** phân biệt dao động giả này với dao động thật → bộ PID phản ứng sai.

Cách chống:
- Lọc analog **trước** khi lấy mẫu (bộ lọc của module AI: chọn 50 Hz / tích phân 20 ms).
- Lấy mẫu **nhanh** (OB30 10–20 ms) + lọc số, rồi nếu cần mới chạy PID chậm hơn (giảm tần số mẫu — decimation).`,
      },
      {
        title: '4. Ứng dụng khác của lọc số',
        body: `| Ứng dụng | Gợi ý |
|---|---|
| Hiển thị HMI (số nhảy liên tục) | Tf = 0,5–2 s chỉ cho hiển thị, không cho điều khiển |
| Cân điện tử, loadcell | Lọc mạnh + trung bình trượt, dừng lọc khi cân thay đổi lớn |
| Mức chất lỏng sóng sánh | Tf vài giây, kết hợp vùng trễ cho bơm ON/OFF |
| Khâu D của PID | Luôn lọc (N = 5..20) |
| Cảnh báo ngưỡng | Lọc + vùng trễ + trễ thời gian để tránh báo động giả |

Trung bình trượt N mẫu (FIR) cũng lọc tốt nhưng tốn N ô nhớ; EMA bậc 1 (IIR) chỉ tốn 1 ô nhớ.`,
      },
    ],
    quiz: [
      { q: 'Ts = 50 ms, Tf = 0,45 s. α = ?', options: ['0,1', '0,9', '0,05'], answer: 0, explain: 'α = 0,05/(0,45 + 0,05) = 0,1.' },
      { q: 'Nhiễu 23 Hz, lấy mẫu Ts = 50 ms (20 Hz). Trên PV thấy dao động khoảng…', options: ['23 Hz', '3 Hz', 'Không thấy gì'], answer: 1, explain: '|23 − 20| = 3 Hz — chồng phổ.' },
      { q: 'Tăng Tf quá lớn (Tf ≈ τ) gây ra…', options: ['Vòng điều khiển chậm và dễ dao động', 'Nhiễu tăng', 'Không ảnh hưởng'], answer: 0, explain: 'Bộ lọc là một khâu quán tính thêm vào vòng.' },
    ],
  },

  L26: {
    durationMin: 50,
    outcomes: [
      { code: 'L26.1', text: 'Thực hiện thí nghiệm bước ở chế độ bằng tay và nhận dạng K, τ, θ (phương pháp 28 % – 63 %).' },
      { code: 'L26.2', text: 'Tính tham số PID theo Ziegler–Nichols, Cohen–Coon, IMC/lambda và so sánh đáp ứng.' },
      { code: 'L26.3', text: 'Rời rạc hóa PID đầy đủ có lọc khâu D, chống bão hòa tích phân, chuyển chế độ không giật.' },
    ],
    sections: [
      {
        title: '1. Thí nghiệm bước — nhận dạng FOPDT',
        body: `1. Chế độ **bằng tay**, chờ PV ổn định, ghi PV₀ và OUT₀.
2. Đổi OUT một bước ΔU (ví dụ 0 → 30 %), ghi đồ thị PV tới khi ổn định PV∞.
3. \`K = (PV∞ − PV₀) / ΔU\`
4. Đọc t₂₈ (PV đạt 28,3 % độ thay đổi) và t₆₃ (63,2 %):
   - \`τ = 1.5·(t₆₃ − t₂₈)\`
   - \`θ = t₆₃ − τ\`

Lò F-101 (ΔU = 30 %): PV tăng ≈ 270 °C → K ≈ 9 °C/%. Kết quả đo của bạn có thể khác chút do nhiễu và mức nhiệt ban đầu.`,
      },
      {
        title: '2. Công thức chỉnh định',
        body: `| Phương pháp | Kp | Ti | Td |
|---|---|---|---|
| Ziegler–Nichols (đường cong đáp ứng) | \`1.2·τ/(K·θ)\` | \`2θ\` | \`0.5θ\` |
| Cohen–Coon (PI) | \`(τ/(K·θ))·(0.9 + θ/(12τ))\` | \`θ·(30 + 3θ/τ)/(9 + 20θ/τ)\` | — |
| IMC / lambda (PID) | \`(τ + θ/2)/(K·(λ + θ/2))\` | \`τ + θ/2\` | \`τθ/(2τ + θ)\` |

- **Ziegler–Nichols**: nhanh nhưng dao động mạnh (tỉ số tắt dần ¼) — thường phải giảm Kp.
- **IMC/lambda**: chọn λ = hằng số thời gian vòng kín mong muốn; λ ≈ θ…3θ — λ lớn thì êm, ít vọt lố, bền vững.

Ví dụ lò (K = 9, τ = 70, θ = 10), IMC với λ = 15 s: Kp ≈ 0,4 %/°C, Ti = 75 s, Td ≈ 4,7 s.`,
      },
      {
        title: '3. PID rời rạc đầy đủ',
        body: `\`C(s) = Kp·[1 + 1/(Ti·s) + Td·s/(Tf·s + 1)]\` — rời rạc hóa Euler lùi, D theo PV đã lọc:

1. \`PVf[k] = PVf[k−1] + Ts/(Tf + Ts)·(PV[k] − PVf[k−1])\`
2. \`e[k] = SP − PV[k]\`
3. \`D[k] = −Kp·Td·(PVf[k] − PVf[k−1]) / Ts\`
4. \`u = Kp·e + I + D\`; nếu u chưa bão hòa (hoặc e kéo u ra khỏi bão hòa): \`I += Kp·Ts/Ti·e\`
5. \`OUT = LIMIT(0, Kp·e + I + D, 100)\`; lưu \`PVf[k−1] := PVf[k]\`

Chọn \`Tf ≈ Td/N\` (N = 5..10) nhưng không nhỏ hơn Ts.`,
      },
      {
        title: '4. Chuyển bằng tay ↔ tự động không giật',
        body: `Khi bằng tay: \`OUT = ManOut\`. Nếu khi chuyển sang tự động I = 0 thì \`OUT = Kp·e\` → nhảy đột ngột (có thể từ 30 % lên 80 %).

**Bám tích phân** (integral tracking): trong chế độ bằng tay liên tục gán \`I := ManOut − Kp·e\`. Khi chuyển sang tự động, \`Kp·e + I = ManOut\` → đầu ra liên tục, sau đó PID mới đưa dần PV về SP.

Ngược lại, khi chuyển tự động → bằng tay, nên gán \`ManOut := OUT\` để người vận hành bắt đầu từ giá trị hiện tại.

Khối **PID_Compact** của TIA Portal làm sẵn tất cả những việc này (tự chỉnh định, chống bão hòa, bumpless) — tự viết một lần giúp hiểu và cấu hình đúng khối chuẩn.`,
      },
    ],
    quiz: [
      { q: 'ΔU = 20 %, PV tăng 180 °C, t₂₈ = 30 s, t₆₃ = 70 s. τ và θ ≈ ?', options: ['τ = 60 s, θ = 10 s', 'τ = 70 s, θ = 30 s', 'τ = 40 s, θ = 30 s'], answer: 0, explain: 'τ = 1,5·(70 − 30) = 60 s; θ = 70 − 60 = 10 s.' },
      { q: 'Tăng λ trong IMC thì…', options: ['Kp giảm, đáp ứng êm và bền vững hơn', 'Kp tăng, nhanh hơn', 'Ti giảm'], answer: 0, explain: 'Kp = (τ + θ/2)/(K(λ + θ/2)).' },
      { q: 'Bám tích phân khi bằng tay là gán…', options: ['I := 0', 'I := ManOut − Kp·e', 'I := ManOut'], answer: 1, explain: 'Để Kp·e + I = ManOut tại thời điểm chuyển.' },
    ],
  },
};
