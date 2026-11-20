# BK-AutoLab — Phòng lab ảo PLC S7-1200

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

### Phần 6 — Điều khiển quá trình

Ba hệ quá trình (`furnace`, `pressure`, `tank` — bồn chứa mức/lưu lượng) có hai kiểu hiển thị, chuyển bằng nút **P&ID / 3D** ở góc khung máy: **sơ đồ P&ID động** (ký hiệu ISA-5.1, `src/scene/pid.js`) và **mô hình 3D** dựng bằng FreeCAD (`tools/freecad/furnace.py`, `pressure.py`, `tank.py` — cột nước trong vỏ bồn trong suốt dâng theo mức; cửa lò nâng, dây đốt phát sáng theo công suất, quạt, kim áp kế, van HV-202 / XV-206 bấm được trên mô hình), kèm đồ thị xu hướng SP/PV/đầu ra. **Chạy thử mẫu** có cho cả 6 bài (kịch bản trong `tools/demo-process.mjs`; băng ghi lưu thêm biến PLC SP/PV/OUT để vẽ đồ thị khi phát lại). Lò nhiệt là quá trình chậm (τ ≈ 70 s, θ ≈ 10 s), trạm khí nén là quá trình nhanh (τ ≈ 2 s khi đóng HV-202). Thanh công cụ có **Tốc độ mô phỏng ×1…×20** cho quá trình chậm.

- Bộ điều khiển đặt trong **OB ngắt theo chu kỳ (OB30..38)** — chỉnh **Chu kỳ ngắt** ở đầu khối; thêm khối OB → chọn *Cyclic interrupt*.
- Quy ước chấm: DB `"Ctrl"` (SP, PV, OUT, Ts, Kp, Ti, Td, Tf…). Bộ chấm ghi `"Ctrl".SP`, đo vọt lố, thời gian xác lập, sai lệch tĩnh, nhiễu đầu ra, kiểm tra `"Ctrl".Ts` khớp chu kỳ OB30, liên động an toàn.
- Nội dung: `src/labs/process.js`, `src/labs/processLevel.js` (L27–L30) (bài lab + kịch bản chấm), `src/labs/lecturesProcess.js` (bài giảng), bản dịch `src/i18n/en/process.js`, `src/i18n/en/lecturesProcess.js`.

## Cấu trúc

- `src/plc/` soft-PLC · `src/sim/` mô phỏng máy · `src/labs/` nội dung lab, bài giảng (`lectures.js`), chấm bài
- `src/app/`, `src/scene/`, `styles/` giao diện · `assets/models/` mô hình GLB + nguồn FreeCAD
- `tools/freecad/` script dựng mô hình (chạy trong FreeCAD) · `docs/CONTRACT.md`, `docs/CHANGES.md` đặc tả kỹ thuật
- `vendor/three/` three.js r160 (MIT)

Muốn giảng viên xem được bài nộp và điểm của cả lớp cần thêm server/dịch vụ lưu trữ — giai đoạn sau.
