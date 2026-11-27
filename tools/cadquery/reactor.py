"""Bồn phản ứng R-101 (Phần 7 — ôn thi EE3017 đề 2222), dựng bằng CadQuery.

Theo P&ID của đề: bồn nằm ngang + tấm gia nhiệt (HEAT PAD, TCV-102), đường NITROGEN qua FT-101A → FCV-101A,
đường xả TO VENT qua FCV-101B → FT-101B, HOT WATER qua V-1, ra TO USER qua V-2, PT-101 trên đỉnh, PSV,
LIT-100 (buồng đo bên hông), TT-102 (giếng nhiệt ở chỏm trái), tủ điều khiển với 3 màn hình LED và đèn tháp.

Node động (src/sim/machines/reactor.js → visualParts):
  liquid         type 'level'  — mặt phẳng cắt theo chiều cao chất lỏng (zMinFC..zMaxFC)
  heatpad        type 'glow'   — phát sáng theo PWM
  stem_<VAN>     type 'translate' — ty van đi lên khi mở (FCV101A, FCV101B, V1, V2)
  display_L/P/T  màn hình 7 đoạn ; out_H_LevelHi đèn báo mức cao ; static_lamp_* đèn tháp
  inst_<TAG>, valve_<TAG>  để khoanh vị trí I/O (src/scene/ioNodes.js)

CQ-editor: File → Open file này → Render (F5).  Dòng lệnh: .venv/Scripts/python reactor.py
"""
import os
import sys

try:
    _HERE = os.path.dirname(os.path.abspath(__file__))
except NameError:                       # CQ-editor có thể chạy script không đặt __file__
    _HERE = os.path.join(os.getcwd(), 'tools', 'cadquery') if os.path.isdir(os.path.join(os.getcwd(), 'tools', 'cadquery')) else os.getcwd()
sys.path.insert(0, _HERE)
import importlib  # noqa: E402

import cadquery as cq  # noqa: E402
import cqlib  # noqa: E402

importlib.reload(cqlib)
from cqlib import V, box, cbox, cyl, cone, sphere, ellipsoid, pipe, flange, Model  # noqa: E402

ZC, R, HALF, HEAD = 1150.0, 450.0, 700.0, 225.0       # trục bồn, bán kính, nửa chiều dài thân, chiều sâu chỏm 2:1
T_SHELL = 8.0
ZTOP = ZC + R


def vessel(m):
    outer = cyl(R, (-HALF, 0, ZC), (HALF, 0, ZC)).fuse(ellipsoid(R, HEAD / R, (-HALF, 0, ZC))).fuse(ellipsoid(R, HEAD / R, (HALF, 0, ZC)))
    ri = R - T_SHELL
    inner = cyl(ri, (-HALF, 0, ZC), (HALF, 0, ZC)).fuse(ellipsoid(ri, (HEAD - T_SHELL) / ri, (-HALF, 0, ZC))).fuse(ellipsoid(ri, (HEAD - T_SHELL) / ri, (HALF, 0, ZC)))
    m.node('glass_shell', (0, 0, ZC), {}, [(outer.cut(inner), 'glass')])
    liq = cyl(ri - 2, (-HALF, 0, ZC), (HALF, 0, ZC)).fuse(ellipsoid(ri - 2, (HEAD - T_SHELL - 2) / (ri - 2), (-HALF, 0, ZC))).fuse(ellipsoid(ri - 2, (HEAD - T_SHELL - 2) / (ri - 2), (HALF, 0, ZC)))
    m.node('liquid', (0, 0, ZC), {'type': 'level', 'zMinFC': ZC - ri, 'zMaxFC': ZC + ri}, [(liq, 'water')])
    # đai hàn chỏm + đai giữa, bảng tên
    for x in (-HALF, 0.0, HALF):
        ring = cyl(R + 6, (x - 18, 0, ZC), (x + 18, 0, ZC)).cut(cyl(R - 1, (x - 20, 0, ZC), (x + 20, 0, ZC)))
        m.st([(ring, 'inox')])
    m.st([(box(-200, -R - 14, ZC - 60, 200, -R - 4, ZC + 60), 'white'),
          (box(-196, -R - 15, ZC - 56, -150, -R - 13, ZC + 56), 'accent')])
    # yên đỡ
    for x in (-430.0, 430.0):
        sad = box(x - 70, -360, 0, x + 70, 360, ZC - 150).cut(cyl(R + 2, (x - 80, 0, ZC), (x + 80, 0, ZC)))
        m.st([(sad, 'base'), (box(x - 110, -400, 0, x + 110, 400, 24), 'base')])
    # tấm gia nhiệt: vỏ cong ôm đáy bồn giữa hai yên
    shell = cyl(R + 46, (-330, 0, ZC), (330, 0, ZC)).cut(cyl(R + 4, (-340, 0, ZC), (340, 0, ZC)))
    pad = shell.intersect(box(-340, -300, ZC - R - 60, 340, 300, ZC - R + 160))
    m.node('heatpad', (0, 0, ZC - R - 25), {'type': 'glow', 'color': '#ff5a1f'}, [(pad, 'pad')])
    m.st([(box(330, -40, ZC - R - 120, 400, 40, ZC - R - 40), 'black'),            # hộp đấu dây tấm nhiệt
          (cyl(10, (365, 0, ZC - R - 120), (365, 0, 300)), 'black')])
    m.node('inst_TCV102', (365, 0, ZC - R - 80), {}, [(box(332, -42, ZC - R - 118, 398, -40, ZC - R - 42), 'warn')])


def nozzle(m, x, y, h=120, r=40, col='steel'):
    """ống nối thẳng đứng trên đỉnh bồn tại (x, y) → trả điểm miệng ống"""
    zs = ZC + (R * R - y * y) ** 0.5 - 30
    m.st([(cyl(r, (x, y, zs), (x, y, ZTOP + h)), col), flange((x, y, ZTOP + h), (0, 0, 1), r * 1.9, col)])
    return (x, y, ZTOP + h)


def control_valve(m, tag, c, axis='x', line_r=34, col='pipe'):
    """van điều khiển cầu (globe) + bộ chấp hành màng; ty van 'stem_<tag>' đi lên khi mở"""
    x, y, z = c
    a = (1, 0, 0) if axis == 'x' else (0, 1, 0)
    body = sphere(line_r * 2.0, c).fuse(cyl(line_r * 1.6, (x - a[0] * 110, y - a[1] * 110, z), (x + a[0] * 110, y + a[1] * 110, z)))
    parts = [(body, 'valve'),
             flange((x - a[0] * 110, y - a[1] * 110, z), a, line_r * 2.2, 'valve'),
             flange((x + a[0] * 110, y + a[1] * 110, z), a, line_r * 2.2, 'valve'),
             (cyl(line_r * 1.2, (x, y, z + line_r * 1.8), (x, y, z + 130)), 'valve'),                 # nắp (bonnet)
             (box(x - 6, y - 40, z + 130, x + 6, y - 28, z + 260), 'yoke'),                          # giá (yoke)
             (box(x - 6, y + 28, z + 130, x + 6, y + 40, z + 260), 'yoke'),
             (cyl(120, (x, y, z + 260), (x, y, z + 290)), 'actuator'),                              # màng
             (cone(120, 70, (x, y, z + 290), (x, y, z + 350)), 'actuator'),
             (cyl(16, (x, y, z + 350), (x, y, z + 372)), 'nickel'),
             (box(x + 60, y - 28, z + 200, x + 140, y + 28, z + 270), 'instr2'),                     # bộ định vị (positioner)
             (box(x + 62, y - 30, z + 252, x + 138, y - 28, z + 266), 'accent')]
    m.node('valve_' + tag, c, {}, parts)
    m.node('stem_' + tag, (x, y, z + 195), {'type': 'translate', 'axisFC': [0, 0, 1], 'travel': 30},
           [(cyl(9, (x, y, z + 130), (x, y, z + 262)), 'nickel'), (box(x - 22, y - 5, z + 188, x + 22, y + 5, z + 200), 'warn')])


def manual_nc_valve(m, tag, c, line_r=30):
    """V-1 / V-2: van điều khiển thường đóng nhỏ (cùng kiểu bộ chấp hành)"""
    control_valve(m, tag, c, 'x', line_r)


def transmitter(m, tag, c, up=(0, 0, 1), col='instr'):
    """đầu transmitter (vỏ tròn + nắp + ống dẫn dây) — node inst_<TAG>"""
    x, y, z = c
    parts = [(cyl(48, (x, y - 45, z), (x, y + 45, z)), col),
             (cyl(52, (x, y - 52, z), (x, y - 45, z)), 'nickel'),
             (cyl(30, (x, y - 54, z), (x, y - 52, z)), 'lcd'),
             (cyl(12, (x + 48, y, z), (x + 90, y, z)), 'black'),
             (box(x - 30, y - 47, z + 52, x + 30, y - 45, z + 72), 'white')]
    m.node('inst_' + tag, c, {}, parts)


def flowmeter(m, tag, c, line_r):
    x, y, z = c
    m.st([(cyl(line_r * 1.9, (x - 90, y, z), (x + 90, y, z)), 'steel'),
          flange((x - 90, y, z), (1, 0, 0), line_r * 2.3, 'steel'), flange((x + 90, y, z), (1, 0, 0), line_r * 2.3, 'steel'),
          (cyl(18, (x, y, z + line_r * 1.9), (x, y, z + 150)), 'steel')])
    transmitter(m, tag, (x, y, z + 190))


def lines(m):
    ZN, ZHW, YHW = ZC + 800, ZC + 600, -250.0
    # ---- NITROGEN → FT-101A → FCV-101A → bồn ----
    n2 = nozzle(m, -440, 0, col='n2')
    m.st(pipe([(-1500, 0, ZN), (-440, 0, ZN), n2], 32, 'n2'))
    m.st([(cone(60, 0.1, (-1560, 0, ZN), (-1500, 0, ZN)), 'n2')])          # đầu nguồn
    flowmeter(m, 'FT101A', (-1180, 0, ZN), 32)
    control_valve(m, 'FCV101A', (-800, 0, ZN), 'x', 32)
    # ---- bồn → FCV-101B → FT-101B → TO VENT ----
    vt = nozzle(m, 440, 0, col='vent')
    m.st(pipe([vt, (440, 0, ZN), (1700, 0, ZN), (1700, 0, ZN + 450)], 32, 'vent'))
    m.st([(cone(70, 40, (1700, 0, ZN + 450), (1700, 0, ZN + 520)), 'vent'), (cyl(90, (1700, 0, ZN + 560), (1700, 0, ZN + 572)), 'vent')])
    control_valve(m, 'FCV101B', (820, 0, ZN), 'x', 32)
    flowmeter(m, 'FT101B', (1220, 0, ZN), 32)
    # ---- HOT WATER → V-1 → bồn ----
    hw = nozzle(m, -230, YHW, col='hot')
    m.st(pipe([(-1500, YHW, ZHW), (-230, YHW, ZHW), hw], 30, 'hot'))
    m.st([(cone(56, 0.1, (-1560, YHW, ZHW), (-1500, YHW, ZHW)), 'hot')])
    manual_nc_valve(m, 'V1', (-820, YHW, ZHW), 30)
    # ---- PT-101 trên đỉnh ----
    pt = nozzle(m, 0, 0, h=80, r=26)
    m.st([(cyl(12, pt, (0, 0, ZTOP + 200)), 'nickel')])
    transmitter(m, 'PT101', (0, 0, ZTOP + 250))
    # ---- PSV ----
    ps = nozzle(m, 600, 120, h=60, r=30)
    m.st([(cyl(42, ps, (600, 120, ZTOP + 170)), 'red'), (cone(42, 20, (600, 120, ZTOP + 170), (600, 120, ZTOP + 260)), 'red'),
          (cyl(26, (600, 120, ZTOP + 120), (680, 120, ZTOP + 120)), 'red')])
    # ---- bồn → V-2 → TO USER ----
    zb = ZC - R
    m.st(pipe([(560, 0, zb + 40), (560, 0, 260), (1900, 0, 260)], 30, 'pipe'))
    m.st([(cone(56, 0.1, (1960, 0, 260), (1900, 0, 260)), 'pipe')])
    manual_nc_valve(m, 'V2', (1150, 0, 260), 30)
    # ---- LIT-100: buồng đo (bridle) bên chỏm phải ----
    xb = 1040.0
    for dz in (330.0, -330.0):
        xs = HALF + HEAD * (1 - (dz / R) ** 2) ** 0.5 - 20
        m.st(pipe([(xs, 0, ZC + dz), (xb, 0, ZC + dz)], 22, 'steel'))
    m.st([(cyl(44, (xb, 0, ZC - 420), (xb, 0, ZC + 420)), 'steel'), (cyl(60, (xb, 0, ZC + 420), (xb, 0, ZC + 440)), 'steel')])
    transmitter(m, 'LIT100', (xb, 0, ZC + 510))
    # ---- TT-102: giếng nhiệt ở chỏm trái ----
    m.st([(cyl(14, (-HALF - 120, 0, ZC - 160), (-HALF - 330, 0, ZC - 160)), 'nickel'), flange((-HALF - 200, 0, ZC - 160), (1, 0, 0), 40, 'steel')])
    transmitter(m, 'TT102', (-HALF - 400, 0, ZC - 160))


def seg7(c, w, h, t=6):
    """8 thanh 7 đoạn tĩnh (vật liệu 'seg') — trình xem ẩn và vẽ số lên mặt 'lcd'"""
    x, y, z = c
    hw, hh = w / 2, h / 2
    bars = [box(x - hw + t, y - 2, z + hh - t, x + hw - t, y, z + hh), box(x - hw + t, y - 2, z - t / 2, x + hw - t, y, z + t / 2),
            box(x - hw + t, y - 2, z - hh, x + hw - t, y, z - hh + t), box(x - hw, y - 2, z + t, x - hw + t, y, z + hh - t),
            box(x + hw - t, y - 2, z + t, x + hw, y, z + hh - t), box(x - hw, y - 2, z - hh + t, x - hw + t, y, z - t),
            box(x + hw - t, y - 2, z - hh + t, x + hw, y, z - t)]
    return [(b, 'seg') for b in bars]


def cabinet(m):
    cx, cy, W, H, D = 1650.0, 820.0, 640.0, 1500.0, 320.0
    yf = cy - D / 2
    m.st([(box(cx - W / 2, cy - D / 2, 120, cx + W / 2, cy + D / 2, 120 + H), 'cabinet'),
          (box(cx - W / 2 - 10, cy - D / 2 - 10, 0, cx + W / 2 + 10, cy + D / 2 + 10, 120), 'black'),
          (box(cx + W / 2 - 50, yf - 30, 900, cx + W / 2 - 38, yf - 4, 1100), 'black')])     # tay nắm
    for i, (tag, digits) in enumerate((('L', 3), ('P', 4), ('T', 4))):
        z = 120 + H - 170 - i * 190
        fw, fh = 360.0, 110.0
        m.st([(box(cx - fw / 2 - 16, yf - 8, z - fh / 2 - 16, cx + fw / 2 + 16, yf, z + fh / 2 + 16), 'black'),
              (box(cx - 90, yf - 2, z - fh / 2 - 48, cx + 90, yf, z - fh / 2 - 24), 'white')])
        disp = [(box(cx - fw / 2, yf - 12, z - fh / 2, cx + fw / 2, yf - 8, z + fh / 2), 'lcd')]
        for k in range(digits):
            disp += seg7((cx - fw / 2 + 40 + k * (fw - 60) / digits + 20, yf - 12, z), 52, 80)
        m.node('display_' + tag, (cx, yf - 12, z), {'type': 'static', 'role': 'display', 'tag': tag, 'digits': digits,
                                                   'faceNormalFC': [0, -1, 0], 'faceSizeMM': [fw, fh],
                                                   'uAxisFC': [1, 0, 0], 'vAxisFC': [0, 0, 1], 'faceMaterial': 'lcd', 'segmentMaterial': 'seg'}, disp)
    # đèn báo mức cao LAH-100 (H_LevelHi) + nút
    zl = 120 + 380
    m.st([(cyl(40, (cx - 160, yf, zl), (cx - 160, yf - 12, zl)), 'black'), (cyl(40, (cx + 160, yf, zl), (cx + 160, yf - 12, zl)), 'black')])
    m.node('out_H_LevelHi', (cx - 160, yf - 20, zl), {'tag': 'H_LevelHi', 'color': '#ff3b30'}, [(cyl(30, (cx - 160, yf - 12, zl), (cx - 160, yf - 34, zl)), 'red')])
    m.st([(cyl(30, (cx + 160, yf - 12, zl), (cx + 160, yf - 30, zl)), 'green'), (cyl(34, (cx, yf - 12, zl), (cx, yf - 26, zl)), 'red'),
          (cyl(46, (cx, yf - 4, zl), (cx, yf - 12, zl)), 'warn')])
    # đèn tháp
    zt = 120 + H
    m.st([(cyl(16, (cx + W / 2 - 80, cy, zt), (cx + W / 2 - 80, cy, zt + 120)), 'black')])
    for i, c in enumerate(('green', 'amber', 'red')):
        z0 = zt + 120 + i * 70
        m.node('static_lamp_' + c, (cx + W / 2 - 80, cy, z0 + 35), {'type': 'lamp', 'color': c, 'signal': {'green': 'H_Run', 'amber': 'H_LevelHi', 'red': 'H_Fault'}[c]},
               [(cyl(42, (cx + W / 2 - 80, cy, z0), (cx + W / 2 - 80, cy, z0 + 66)), c)])
    # máng cáp tủ → bồn
    m.st([(box(1040, cy - 40, 60, cx - W / 2, cy + 40, 110), "black"), (box(1000, -40, 60, 1080, cy + 40, 110), "black")])


def build():
    m = Model('reactor', 'Bồn phản ứng R-101 — mức, áp suất N2, nhiệt độ (EE3017 đề 2222)', accent='#2F7FB8')
    m.st([(box(-1700, -700, -20, 2100, 1100, 0), "floor")])
    vessel(m)
    lines(m)
    cabinet(m)
    m.refs = {'vesselAxisZ': ZC, 'radius': R, 'note': 'liquid = chiều cao chất lỏng / đường kính (0..1)'}
    return m


m = build()
if 'show_object' in globals():          # chạy trong CQ-editor
    show_object(m.assembly(), name='R-101')   # noqa: F821
elif __name__ == '__main__':
    m.export({'eye': (-0.62, 0.55, 1.25), 'fill': 0.62})
