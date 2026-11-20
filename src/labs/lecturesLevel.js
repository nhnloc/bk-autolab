// Bài giảng Phần 6 (tiếp) — mức chất lỏng, lưu lượng, điều khiển tầng. Gộp vào LECTURES qua lecturesProcess.js.

export const LEVEL_LECTURES = {
  L27: {
    durationMin: 30,
    outcomes: [
      { code: 'L27.1', text: 'Đọc P&ID bồn chứa: LT, LSL/LSH/LSHH, FT, FV, bơm cấp, bơm xả.' },
      { code: 'L27.2', text: 'Phân biệt bồn tự cân bằng (xả trọng lực) và bồn tích phân (xả bằng bơm lưu lượng cố định).' },
      { code: 'L27.3', text: 'Lập trình điều khiển mức ON/OFF có vùng trễ và trình tự an toàn cho bơm.' },
    ],
    sections: [
      {
        title: '1. P&ID bồn chứa T-301',
        body: `| Ký hiệu | Thiết bị | I/O |
|---|---|---|
| LT-301 | Cảm biến mức (siêu âm/áp suất thủy tĩnh), 0–2000 mm | %IW64 |
| LSL / LSH-301 | Công tắc mức thấp 200 mm / cao 1600 mm | %I0.5 / %I0.6 |
| LSHH-301 | Công tắc mức rất cao 1850 mm (NC) — chống tràn | %I0.7 |
| FT-301 | Đồng hồ lưu lượng điện từ, 0–200 L/min | %IW66 |
| FV-301 | Van điều khiển có bộ chấp hành (0–100 %), ZT-301 báo vị trí | %QW80 / %IW68 |
| P-301 | Bơm cấp | %Q0.2 |
| P-302 | Bơm xả (tải, lưu lượng cố định 60 L/min) | nút trên máy |

Hai vòng điều khiển trên cùng một van: **LIC-301** (mức) và **FIC-301** (lưu lượng). Trong bài L30 chúng ghép **tầng**: LIC đặt điểm đặt cho FIC.`,
      },
      {
        title: '2. Bồn tự cân bằng và bồn tích phân',
        body: `Cân bằng thể tích: \`A·dh/dt = Q_in − Q_out\` (A: tiết diện bồn).

| Kiểu xả | Q_out | Đặc tính |
|---|---|---|
| Trọng lực qua van tay | \`k·√h\` — tăng theo mức | **Tự cân bằng**: mức tự dừng ở một giá trị (giống lò, bình khí) |
| Bơm lưu lượng cố định | Không phụ thuộc mức | **Tích phân**: chỉ đứng yên khi Q_in = Q_out đúng bằng nhau; lệch một chút là mức dâng/tụt mãi |

Bồn T-301 xả bằng bơm P-302 → **quá trình tích phân**: \`G(s) = Ki/s\`. Tiết diện 0,1 m²: chênh 100 L/min làm mức đổi khoảng 16,7 mm/s.`,
      },
      {
        title: '3. Điều khiển mức ON/OFF có vùng trễ',
        body: `Rất phổ biến cho bể chứa, bể nước sinh hoạt, bể nước thải — mức không cần chính xác, chỉ cần không tràn và không cạn:
- PV ≤ \`SP − H/2\` → cấp nước; PV ≥ \`SP + H/2\` → ngừng.
- Có thể dùng thẳng hai công tắc LSL/LSH thay cho cảm biến analog.

**Trình tự an toàn cho bơm:**
1. Mở van trước, rồi mới chạy bơm (bơm chạy khi van đóng = "tắc đầu đẩy": nóng bơm, hỏng phớt).
2. Dừng bơm trước, rồi mới đóng van (tránh búa nước).
3. Thời gian nghỉ tối thiểu giữa hai lần chạy.
4. LSHH độc lập với vòng điều khiển: chống tràn, chốt lỗi.`,
      },
    ],
    quiz: [
      { q: 'Bồn xả bằng bơm lưu lượng cố định là quá trình…', options: ['Tự cân bằng', 'Tích phân', 'Có trễ thuần túy'], answer: 1, explain: 'Q_out không phụ thuộc mức nên dh/dt = (Q_in − Q_out)/A không tự về 0.' },
      { q: 'Thứ tự đúng khi bắt đầu cấp nước?', options: ['Chạy bơm rồi mở van', 'Mở van rồi chạy bơm', 'Đồng thời'], answer: 1, explain: 'Tránh bơm chạy khi đầu đẩy bị chặn.' },
      { q: 'A = 0,1 m², Q_in − Q_out = 60 L/min. Mức đổi khoảng?', options: ['1 mm/s', '10 mm/s', '100 mm/s'], answer: 1, explain: '60 L/min = 0,001 m³/s; ÷ 0,1 m² = 0,01 m/s = 10 mm/s.' },
    ],
  },

  L28: {
    durationMin: 30,
    outcomes: [
      { code: 'L28.1', text: 'Mô tả đặc trưng vòng lưu lượng: nhanh, nhiễu, phi tuyến van, giới hạn tốc độ bộ chấp hành.' },
      { code: 'L28.2', text: 'Chọn Ts và lọc cho vòng lưu lượng; chỉnh PI với Kp nhỏ, Ti ngắn.' },
      { code: 'L28.3', text: 'Giải thích ảnh hưởng của đặc tính van và kẹt dính (stiction).' },
    ],
    sections: [
      {
        title: '1. Đặc trưng vòng lưu lượng',
        body: `- **Nhanh**: lưu lượng đổi gần như tức thời theo độ mở van (τ ≈ 0,3 s). Thứ chậm nhất là **bộ chấp hành van**: FV-301 chạy hết hành trình trong 4 s (giới hạn 25 %/s).
- **Nhiễu**: dòng chảy rối làm FT dao động vài %. Lọc nhẹ (Tf 0,2–0,5 s), không lọc mạnh vì vòng nhanh.
- **Phi tuyến**: đặc tính van \`Q ≈ Qmax·x^1.3\` — độ khuếch đại tăng khi van mở lớn; áp nguồn giảm cũng làm giảm độ khuếch đại.

Ts thường 50–200 ms (nhỏ hơn nhiều so với 4 s hành trình van).`,
      },
      {
        title: '2. Chỉnh PI lưu lượng',
        body: `Quy tắc kinh nghiệm cho vòng lưu lượng: **Kp nhỏ (0,1–0,5), Ti ngắn (0,3–2 s)** — gần như một bộ tích phân thuần.

Lý do: quá trình gần như không có quán tính, nhiễu lớn. Kp lớn khuếch đại nhiễu và làm lệnh van "chạy trước" bộ chấp hành (bị giới hạn tốc độ) → dao động. Khâu D hầu như không dùng.

Thử nghiệm bước: đặt van 40 % → 50 %, đọc ΔQ để tính độ khuếch đại K (L/min cho mỗi %). Với K ≈ 1,8: Kp ≈ 0,2 %/(L/min), Ti ≈ 0,5 s.`,
      },
      {
        title: '3. Kẹt dính van (stiction)',
        body: `Van có ma sát tĩnh: lệnh thay đổi nhỏ hơn vùng chết thì van đứng yên, tích phân cộng dồn tới khi đủ lực → van **nhảy** một bước → vượt quá → lặp lại. Kết quả: **dao động chu kỳ giới hạn** (limit cycle) hình răng cưa trên lệnh van và hình vuông trên lưu lượng.

Nhận biết trên đồ thị: lệnh van (OUT) hình tam giác, vị trí van ZT-301 hình bậc thang. Cách xử lý: bảo trì van, dùng bộ định vị (positioner), giảm tích phân hoặc thêm vùng chết cho sai lệch. (Giảng viên có thể cài lỗi "Van FV-301 bị kẹt dính".)`,
      },
    ],
    quiz: [
      { q: 'Vì sao vòng lưu lượng dùng Kp nhỏ, Ti ngắn?', options: ['Quá trình nhanh, nhiễu lớn, van bị giới hạn tốc độ', 'Vì quá trình là tích phân', 'Để tiết kiệm CPU'], answer: 0, explain: 'Kp lớn khuếch đại nhiễu và vượt tốc độ bộ chấp hành.' },
      { q: 'Lệnh van hình tam giác, vị trí van hình bậc thang là dấu hiệu của…', options: ['Đứt dây FT', 'Van kẹt dính (stiction)', 'Ts quá nhỏ'], answer: 1, explain: 'Van chỉ nhích khi lực vượt ma sát tĩnh.' },
      { q: 'Ts hợp lý cho vòng lưu lượng có van chạy hết hành trình 4 s?', options: ['10 s', '100 ms', '1 µs'], answer: 1, explain: 'Nhỏ hơn nhiều động học van nhưng không cần nhỏ hơn chu kỳ quét.' },
    ],
  },

  L29: {
    durationMin: 35,
    outcomes: [
      { code: 'L29.1', text: 'Nhận dạng quá trình tích phân và hệ số Ki từ đồ thị.' },
      { code: 'L29.2', text: 'Giải thích tác dụng của bộ P và PI trên quá trình tích phân (đổi SP và đổi tải).' },
      { code: 'L29.3', text: 'Chỉnh PI cho quá trình tích phân theo lambda.' },
    ],
    sections: [
      {
        title: '1. Quá trình tích phân',
        body: `\`G(s) = Ki·e^(−θs) / s\` — đầu ra không dừng ở giá trị mới mà **tăng đều** với tốc độ tỉ lệ đầu vào.

Nhận dạng: giữ OUT không đổi lệch khỏi điểm cân bằng ΔU, đo tốc độ đổi mức: \`Ki = (dh/dt) / ΔU\` [mm/s mỗi %]. Bồn T-301: 1 % độ mở van ≈ 1,8 L/min ≈ **0,3 mm/s** → Ki ≈ 0,3.

Ví dụ khác: mức bồn có bơm xả, vị trí trục động cơ (từ tốc độ), áp suất bình kín không xả.`,
      },
      {
        title: '2. Bộ P và PI trên quá trình tích phân',
        body: `| | Đổi SP | Tải thay đổi (thêm XV-303) |
|---|---|---|
| **P** \`OUT = U0 + Kp·e\` | Không sai lệch tĩnh (quá trình đã có tích phân) | Còn sai lệch: \`e = (u_req − U0)/Kp\` |
| **PI** | Có **vọt lố** khi đổi SP (luôn có với PI trên khâu tích phân) | Sai lệch về 0 |

Khác bồn tự cân bằng: ở đó bộ P luôn có sai lệch tĩnh kể cả khi đổi SP.

Với mức bồn đệm (surge tank), nhiều khi **chỉ dùng P** (hoặc PI rất mềm) để mức "nhún" hấp thụ dao động lưu lượng cho thiết bị sau — gọi là **điều khiển mức trung bình**.`,
      },
      {
        title: '3. Chỉnh PI theo lambda cho quá trình tích phân',
        body: `Với \`G(s) = Ki·e^(−θs)/s\` và hằng số thời gian vòng kín mong muốn λ:
- \`Kp = (2λ + θ) / (Ki·(λ + θ)²)\`
- \`Ti = 2λ + θ\`

Bồn T-301 (Ki = 0,3, θ ≈ 2 s do van và lọc), λ = 10 s: Kp ≈ 0,5 %/mm, Ti ≈ 22 s.

**Chọn Ts**: quá trình tích phân chậm → Ts 0,2–1 s. **Lọc LT**: sóng mặt nước làm PV dao động ±5–40 mm; Tf ≈ 1 s.

Chú ý: chống bão hòa tích phân rất quan trọng — khi bồn cạn hoặc đầy, van bão hòa lâu.`,
      },
    ],
    quiz: [
      { q: 'Bộ P trên quá trình tích phân, đổi SP (không đổi tải): sai lệch tĩnh?', options: ['Bằng 0', 'Khác 0', 'Vô cùng'], answer: 0, explain: 'Bản thân quá trình đã có khâu tích phân.' },
      { q: 'Van cố định lệch 10 % so với điểm cân bằng, mức tăng 3 mm/s. Ki = ?', options: ['0,3 mm/s/%', '3 mm/s/%', '30 mm/s/%'], answer: 0, explain: 'Ki = 3/10 = 0,3.' },
      { q: 'Lambda: Ki = 0,3, θ = 2 s, λ = 10 s. Ti = ?', options: ['10 s', '22 s', '12 s'], answer: 1, explain: 'Ti = 2λ + θ = 22 s.' },
    ],
  },

  L30: {
    durationMin: 40,
    outcomes: [
      { code: 'L30.1', text: 'Mô tả cấu trúc điều khiển tầng (cascade) và điều kiện để tầng có lợi.' },
      { code: 'L30.2', text: 'Chọn chu kỳ lấy mẫu cho vòng trong/vòng ngoài; thứ tự chỉnh định.' },
      { code: 'L30.3', text: 'Lập trình hai OB ngắt theo chu kỳ phối hợp qua DB, chống bão hòa ở cả hai vòng.' },
    ],
    sections: [
      {
        title: '1. Điều khiển tầng là gì?',
        body: `Hai bộ điều khiển lồng nhau:
- **Vòng ngoài (master) LIC-301**: đo mức, đầu ra là **lưu lượng đặt** FSP.
- **Vòng trong (slave) FIC-301**: đo lưu lượng, điều khiển van để Q = FSP.

Trên P&ID: đường tín hiệu từ LIC-301 tới **điểm đặt** của FIC-301 (cascade setpoint).

**Lợi ích**: nhiễu tác động vào vòng trong (áp nguồn giảm, van phi tuyến, kẹt dính) được vòng trong khử trong vài giây — **trước khi** kịp làm đổi mức. Vòng đơn LIC chỉ phát hiện nhiễu khi mức đã lệch.

Ví dụ thực tế: nhiệt độ lò → lưu lượng nhiên liệu; nhiệt độ bồn phản ứng → nhiệt độ áo làm mát; vị trí → tốc độ → dòng điện (biến tần, servo).`,
      },
      {
        title: '2. Điều kiện và chu kỳ lấy mẫu',
        body: `- Vòng trong phải **nhanh hơn** vòng ngoài ít nhất **3–5 lần** (thường 5–10).
- Mỗi vòng một OB ngắt theo chu kỳ: vòng trong OB30 (100 ms), vòng ngoài OB31 (1 s). Hai OB trao đổi qua DB: \`"Ctrl".FSP\`.
- Vòng ngoài thấy vòng trong như một khâu gần như tức thời: với bồn, \`h\` tăng 0,167 mm/s cho mỗi L/min chênh lệch.

| Vòng | Quá trình | Ts |
|---|---|---|
| Trong FIC | van + lưu lượng (τ ≈ 0,3 s, van 4 s) | 50–200 ms |
| Ngoài LIC | tích phân, Ki ≈ 0,167 mm/s/(L/min) | 0,5–2 s |`,
      },
      {
        title: '3. Chỉnh định và vận hành',
        body: `1. Để vòng ngoài ở **bằng tay**, chỉnh vòng trong (như L28) cho bám FSP nhanh, ít vọt lố.
2. Đóng vòng ngoài, chỉnh theo lambda cho quá trình tích phân: \`LKp = (2λ + θ)/(Ki·(λ + θ)²)\`, \`LTi = 2λ + θ\` (θ ≈ thời gian đáp ứng vòng trong).
3. **Chống bão hòa**: khi vòng trong bão hòa (van mở 100 % mà vẫn thiếu lưu lượng), vòng ngoài phải ngừng tích phân — nếu không sẽ windup.
4. Chuyển chế độ: vòng ngoài bằng tay → FSP do người vận hành đặt; vòng trong bằng tay → vòng ngoài phải bám (tracking) lưu lượng đo.`,
      },
    ],
    quiz: [
      { q: 'Trong điều khiển tầng mức → lưu lượng, đầu ra của LIC là…', options: ['Độ mở van', 'Điểm đặt lưu lượng cho FIC', 'Tốc độ bơm xả'], answer: 1, explain: 'Vòng ngoài đặt điểm đặt cho vòng trong.' },
      { q: 'Nhiễu nào điều khiển tầng khử tốt hơn hẳn vòng đơn?', options: ['Áp nguồn cấp giảm (tác động vào vòng trong)', 'Đổi điểm đặt mức', 'Nhiễu đo LT'], answer: 0, explain: 'Vòng trong khử nhiễu phía cấp trước khi mức kịp thay đổi.' },
      { q: 'Vòng ngoài Ts = 1 s. Vòng trong Ts hợp lý?', options: ['2 s', '1 s', '0,1 s'], answer: 2, explain: 'Vòng trong nhanh hơn ít nhất 5 lần.' },
    ],
  },
};
