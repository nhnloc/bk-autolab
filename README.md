# IMRL-AutoLab — Phòng lab ảo PLC S7-1200

Mô phỏng PLC kiểu Siemens S7-1200 (LAD, SCL) chạy hoàn toàn trên trình duyệt, kèm 8 máy công nghiệp 3D dựng bằng FreeCAD và chấm bài tự động. Phục vụ giảng dạy; không liên kết với Siemens AG.

## Chạy thử

```bash
python3 -m http.server 8000
```
Mở http://localhost:8000. Sinh viên tự **đăng ký** (Họ tên, Lớp, MSSV) rồi đăng nhập bằng MSSV.
Khi chạy trên máy (localhost) có thêm nút **Vào vai trò giảng viên**; bản trên web (GitHub Pages) chỉ có vai trò sinh viên.

**Danh sách lớp** nằm trong `data/classes.json`. Giảng viên sửa ở trang *Danh sách lớp* (chạy trên máy) → *Tải xuống classes.json* → thay file trong repo → `git push`.

**Lời giải mẫu** đặt ở `private/solutions.js` (không đưa lên git, xem `.gitignore`).

> Trang web tĩnh không có server: đăng ký, bài làm, điểm lưu trên trình duyệt của từng sinh viên.
Máy không có WebGL sẽ hiện sơ đồ 2D thay cho 3D.

## Chạy thử mẫu (cho sinh viên xem trước quy trình)

Trên trang lab có nút **Chạy thử mẫu**: mở một máy mô phỏng riêng chạy theo chương trình mẫu (chạy/tạm dừng, chạy lại, tốc độ 0,5–4×, tua, nhật ký diễn biến có chú thích). Bài làm của sinh viên không bị ảnh hưởng.

Bản chạy thử là "băng ghi" đầu ra PLC + thao tác nút trong `assets/demos/<lab>.json` — **không chứa code lời giải**, nên đưa lên web được. Ghi lại (trên máy giảng viên, cần `private/solutions.js`) mỗi khi sửa lời giải, mô phỏng máy hoặc kịch bản:
```bash
node tools/record-demos.mjs          # mọi lab (hoặc: node tools/record-demos.mjs L07 L09)
```
Script tự phát lại và so khớp từng lab; kịch bản thao tác (nút nào, lúc nào, chú thích) nằm trong `SCRIPTS` của script. Lab chưa có file thì nút bị mờ.

## Kiểm thử

```bash
node tests/plc.test.mjs          # lõi PLC (LAD, SCL, timer, FB/FC)
node tests/labs.test.mjs         # 8 lời giải mẫu phải đạt 100/100
node tests/lad-machine.test.mjs  # chương trình LAD trên máy cấp phôi
node tests/part1-neg.test.mjs    # chương trình sai điển hình Phần 1 phải bị trừ điểm
node tests/card.test.mjs         # card STM32 ảo (L33): khung, ADC/DAC, mã lỗi, watchdog
```
`tests/view3d.html?m=<machineId>` — trang xem 3D độc lập (chạy lời giải mẫu).

## Bài lab giai đoạn này

| Lab | Máy |
|---|---|
| L01 | Bàn thực hành PLC: nút, đèn, cảm biến PNP/NPN |
| L02 | Cửa cuốn: tự giữ, đảo chiều, khóa liên động |
| L03 | Máy nén khí: khởi động sao–tam giác |
| L04 | Băng tải đếm 12 lon/thùng |
| L06 | Bàn xoay chia 4 vị trí |
| L07 | Bộ cấp phôi từ ổ chứa |
| L08 | Bộ tách thùng trên băng tải tích lũy |
| L09 | Hệ phân phối thùng 3 làn |
| L10 | Máy dựng thùng carton |
| L11A | Máy dán thùng |
| L11B | Trạm gắp–đặt 2 trục khí nén |
| L18P | Máy xếp pallet (đồ án) |
| L21 | Lò điện trở: P&ID, tín hiệu analog, ON/OFF |
| L22 | Trạm khí nén: ON/OFF có vùng trễ |
| L23 | Lò điện trở: PI rời rạc, chu kỳ lấy mẫu, điều rộng xung SSR |
| L24 | Trạm khí nén: P, PI, PD với biến tần (vòng nhanh) |
| L25 | Trạm khí nén: PID + lọc thông thấp rời rạc, chồng phổ |
| L26 | Lò điện trở: nhận dạng FOPDT, chỉnh định và rời rạc hóa PID |
| L27 | Bồn chứa: mức ON/OFF có vùng trễ với bơm và van |
| L28 | Bồn chứa: vòng PI lưu lượng nhanh với van điều khiển |
| L29 | Bồn chứa: mức — quá trình tích phân, bộ P và PI |
| L30 | Bồn chứa: điều khiển tầng mức → lưu lượng |
| L31 | Ôn thi Bài 1 (EE3017 đề 2222): bồn phản ứng R-101 — I/O, giám sát mức, TIC-102 PD + PWM |
| L32 | Ôn thi Bài 3: vòng áp suất 101 — tầng PIC (PD) → FIC-101A/B (P), phân dải |
| L33 | Ôn thi Bài 2: card STM32 ảo + RS232 57600-N-8-1, phần mềm giám sát vòng 100 và 102 |

### Phần 6 — Điều khiển quá trình

Ba hệ quá trình (`furnace`, `pressure`, `tank` — bồn chứa mức/lưu lượng) có hai kiểu hiển thị, chuyển bằng nút **P&ID / 3D** ở góc khung máy: **sơ đồ P&ID động** (ký hiệu ISA-5.1, `src/scene/pid.js`) và **mô hình 3D** dựng bằng FreeCAD (`tools/freecad/furnace.py`, `pressure.py`, `tank.py` — cột nước trong vỏ bồn trong suốt dâng theo mức; cửa lò nâng, dây đốt phát sáng theo công suất, quạt, kim áp kế, van HV-202 / XV-206 bấm được trên mô hình), kèm đồ thị xu hướng SP/PV/đầu ra. **Chạy thử mẫu** có cho cả 6 bài (kịch bản trong `tools/demo-process.mjs`; băng ghi lưu thêm biến PLC SP/PV/OUT để vẽ đồ thị khi phát lại). Lò nhiệt là quá trình chậm (τ ≈ 70 s, θ ≈ 10 s), trạm khí nén là quá trình nhanh (τ ≈ 2 s khi đóng HV-202). Thanh công cụ có **Tốc độ mô phỏng ×1…×20** cho quá trình chậm.

- Bộ điều khiển đặt trong **OB ngắt theo chu kỳ (OB30..38)** — chỉnh **Chu kỳ ngắt** ở đầu khối; thêm khối OB → chọn *Cyclic interrupt*.
- Quy ước chấm: DB `"Ctrl"` (SP, PV, OUT, Ts, Kp, Ti, Td, Tf…). Bộ chấm ghi `"Ctrl".SP`, đo vọt lố, thời gian xác lập, sai lệch tĩnh, nhiễu đầu ra, kiểm tra `"Ctrl".Ts` khớp chu kỳ OB30, liên động an toàn.
- Nội dung: `src/labs/process.js`, `src/labs/processLevel.js` (L27–L30) (bài lab + kịch bản chấm), `src/labs/lecturesProcess.js` (bài giảng), bản dịch `src/i18n/en/process.js`, `src/i18n/en/lecturesProcess.js`.

### Phần 7 — Ôn tập thi cuối kỳ EE3017 (đề 2222)

Máy `reactor` (bồn phản ứng R-101, `src/sim/machines/reactor.js`) dựng đúng P&ID của đề: LIT-100, vòng áp suất N2
PIC-101 → FIC-101A (nạp) / FIC-101B (xả VENT), TIC-102 → TCV-102 (PWM) → tấm gia nhiệt, V-1 / V-2 đặt tay. Lab và chấm:
`src/labs/processReactor.js`; bài giảng (lời giải từng câu: SCL, C# S7.Net, firmware STM32 HAL, C# SerialPort):
`src/labs/lecturesReactor.js`; hình bài giảng sinh bằng `node tools/lecture-figures.mjs` → `assets/lectures/*.svg`.

- **L33** không có PLC: trang `src/app/pages/cardLab.js` gồm card STM32F103 ẢO (`src/sim/stm32card.js` — ADC 12 bit qua shunt
  150 Ω, DAC MCP4728 + V/I, PWM, khung `@CMD(3)+kênh(2)+giá trị(8)
`, watchdog 2 s), terminal COM và phần mềm giám sát
  vòng 100/102 (PD chạy phía "máy tính"). Tab **Bài tập**: 9 mục tự kiểm tra theo khung card nhận được (lưu theo SV trên trình duyệt).
  **C# thật**: `SerialBridge` (Web Serial, Chrome/Edge) cho card ảo nghe trên một cổng COM của máy; dùng cặp COM ảo
  com0com (COM5 ↔ COM6) — chương trình C# trong Visual Studio mở COM5, trang web mở COM6. Kiểm thử: `node tests/card.test.mjs`.
- **Mô hình 3D dựng bằng CadQuery** (không cần FreeCAD): `tools/cadquery/reactor.py` + `cqlib.py` (bộ ghi GLB cùng quy ước).
  Cài một lần: `cd tools/cadquery && uv venv --python 3.12 .venv && uv pip install --python .venv cadquery`.
  Xuất GLB + manifest + STEP: `tools/cadquery/.venv/Scripts/python tools/cadquery/reactor.py`. Xem/sửa: mở `reactor.py` trong CQ-editor.
  Hai kiểu node mới trong trình xem: `level` (mặt cắt động — chất lỏng trong bồn nằm ngang) và `glow` (phát sáng theo 0..1).

## Cấu trúc

- `src/plc/` soft-PLC · `src/sim/` mô phỏng máy · `src/labs/` nội dung lab, bài giảng (`lectures.js`), chấm bài
- `src/app/`, `src/scene/`, `styles/` giao diện · `assets/models/` mô hình GLB + nguồn FreeCAD
- `tools/freecad/` script dựng mô hình (chạy trong FreeCAD) · `docs/CONTRACT.md`, `docs/CHANGES.md` đặc tả kỹ thuật
- `vendor/three/` three.js r160 (MIT)

Muốn giảng viên xem được bài nộp và điểm của cả lớp cần thêm server/dịch vụ lưu trữ — giai đoạn sau.
