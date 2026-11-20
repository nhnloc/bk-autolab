"""P6 tank - storage tank T-301 with level + flow control (Labs L27-L30).
Supply pump P-301 (`pump1` coupling) -> magnetic flow meter FT-301 -> globe control valve FV-301
(diaphragm actuator, stem node `stem_FV301`) -> riser into tank T-301 (transparent shell `glass_tank`,
water column node `liquid` rises with the level), ultrasonic LT-301 on the roof, float switches
LSL/LSH/LSHH-301 (sen), discharge pump P-302 (`pump2`, click = btn_Drain), solenoid valve XV-303
(btn_Demand). Control cabinet with level / flow displays and stack light."""
from lib import *

PAL.update({
    'water': ('#3E8FD8', 0.05, 0.15),
    'pipe':  ('#9097A0', 0.70, 0.35),
    'pvc':   ('#5D7FA3', 0.05, 0.55),
    'brass': ('#C9A33B', 0.85, 0.30),
})

TX, TY, TR = 2100.0, 0.0, 450.0          # tank axis / radius
TZ0, TH = 420.0, 2000.0                   # tank bottom (= 0 mm level) and height
ZP = 300.0                                # pump discharge pipe height
PR = 30.0


def pipe(pts, r=PR, col='pipe'):
    out = []
    for i in range(len(pts) - 1):
        out.append((cyl(r, pts[i], pts[i + 1]), col))
        if i < len(pts) - 2:
            out.append((Part.makeSphere(r * 1.12, pts[i + 1]), col))
    return out


def flange(c, axis, r=PR):
    a = V(axis)
    return (cyl(r * 2.0, c - a * 8, c + a * 8), 'pipe')


def pump_unit(m, name, x, y, flip=1, btn=None):
    """horizontal centrifugal pump + motor on a baseplate along X, discharge up. -> (suction, discharge)"""
    st = [(box(x - 380, y - 170, 0, x + 300, y + 170, 60, ch=3), 'base')]
    st.append((cyl(130, V(x - 330, y, 210), V(x - 30, y, 210), ch=6), 'motor'))           # motor
    for i in range(10):
        rib = box(x - 320, -3, 125, x - 40, 3, 140).rotated(V(0, 0, 0), V(1, 0, 0), -80 + i * 18)
        st.append((rib.translated(V(0, y, 210)), 'motor'))
    st.append((box(x - 300, y - 100, 60, x - 60, y + 100, 120, ch=3), 'motor'))
    st.append((cyl(115, V(x - 380, y, 210), V(x - 330, y, 210)), 'black'))
    st.append((box(x + 20, y - 60, 60, x + 120, y + 60, 120, ch=3), 'accent'))
    st.append((cyl(140, V(x + 40, y, 210), V(x + 180, y, 210), ch=10), 'accent'))           # volute
    st.append((cyl(PR, V(x + 180, y, 210), V(x + 300, y, 210)), 'pipe'))                  # suction (axial)
    st.append((cyl(PR, V(x + 110, y, 330), V(x + 110, y, 210)), 'pipe'))
    m.st(st)
    cp = [(cyl(70, V(x - 25, y, 210), V(x + 35, y, 210), ch=3), 'nickel')]
    for k in range(4):
        b = box(-10, -12, 45, 10, 12, 72).rotated(V(0, 0, 0), V(1, 0, 0), 90 * k)
        cp.append((b.translated(V(x + 5, y, 210)), 'black'))
    cp.append((box(x + 33, y - 5, 260, x + 36, y + 5, 280), 'warn'))
    m.node(name, V(x + 5, y, 210), {'type': 'rotate', 'axisFC': [1, 0, 0], 'travel': 360, 'continuous': True}, cp)
    if btn:
        hit = [(box(x - 330, y - 140, 300, x - 30, y + 140, 304), 'motor')]   # thin plate on the motor top = click target
        m.node('btn_' + btn, V(x - 180, y, 302), {'kind': 'latching'}, hit)
    return V(x + 300, y, 210), V(x + 110, y, 330)


def supply(m):
    suc, dis = pump_unit(m, 'pump1', 300, -250)
    m.st(pipe([V(-150, -250, 210), suc]))
    m.st([(cyl(220, V(-350, -250, 0), V(-350, -250, 700), ch=10), 'pvc')])            # supply cistern
    m.st(pipe([V(-130, -250, 210), V(-150, -250, 210)]))
    m.st(text(face_pl(V(0, -250 - 221, 0), V(0, -1, 0)), 'P-301', 200, 380, 40, 'black', 0.4))
    # discharge -> FT-301 -> FV-301 -> riser
    pts = [dis, V(410, -250, ZP + 300), V(1500, -250, ZP + 300)]
    m.st(pipe(pts))
    # flow meter FT-301 (flanged body + transmitter head)
    fx = 800.0
    m.st([flange(V(fx - 110, -250, ZP + 300), V(1, 0, 0)), flange(V(fx + 110, -250, ZP + 300), V(1, 0, 0)),
          (cyl(55, V(fx - 100, -250, ZP + 300), V(fx + 100, -250, ZP + 300)), 'accent'),
          (cyl(20, V(fx, -250, ZP + 355), V(fx, -250, ZP + 420)), 'nickel'),
          (box(fx - 80, -320, ZP + 420, fx + 80, -180, ZP + 540, ch=10), 'inox')])
    fpl = face_pl(V(0, -321, 0), V(0, -1, 0))
    disp = [lbox(fpl, fx - 60, ZP + 445, 0, fx + 60, ZP + 515, 2, 'lcd')]
    for k in range(3):
        disp += seg7_digit(fpl, fx - 52 + k * 36, ZP + 455, 50, 2)
    m.node('display_F', lp(fpl, fx, ZP + 480, 2), {'type': 'static', 'role': 'display', 'tag': 'F', 'digits': 3,
                                                  'faceNormalFC': [0, -1, 0], 'faceSizeMM': [120, 70],
                                                  'uAxisFC': [1, 0, 0], 'vAxisFC': [0, 0, 1], 'faceMaterial': 'lcd', 'segmentMaterial': 'seg'}, disp)
    m.st(text(fpl, 'FT-301', fx, ZP + 552, 22, 'black', 0.3))
    # control valve FV-301 (globe body + yoke + diaphragm actuator)
    vx = 1250.0
    m.st([flange(V(vx - 120, -250, ZP + 300), V(1, 0, 0)), flange(V(vx + 120, -250, ZP + 300), V(1, 0, 0)),
          (Part.makeSphere(85, V(vx, -250, ZP + 300)), 'iron'),
          (cyl(PR, V(vx - 120, -250, ZP + 300), V(vx + 120, -250, ZP + 300)), 'iron'),
          (cyl(50, V(vx, -250, ZP + 360), V(vx, -250, ZP + 400)), 'iron')])
    for dy in (-45, 45):
        m.st([(box(vx - 10, -250 + dy - 8, ZP + 400, vx + 10, -250 + dy + 8, ZP + 620), 'nickel')])
    m.st([(cyl(170, V(vx, -250, ZP + 620), V(vx, -250, ZP + 650), ch=4), 'accent'),
          (cyl(170, V(vx, -250, ZP + 650), V(vx, -250, ZP + 720), ch=20), 'accent'),
          (box(vx + 170, -290, ZP + 560, vx + 260, -210, ZP + 680, ch=6), 'sensor')])     # positioner ZT-301
    stem = [(cyl(9, V(vx, -250, ZP + 395), V(vx, -250, ZP + 620)), 'rod'),
            (box(vx - 22, -265, ZP + 500, vx + 22, -235, ZP + 512), 'warn')]               # travel indicator
    m.node('stem_FV301', V(vx, -250, ZP + 500), {'type': 'translate', 'axisFC': [0, 0, 1], 'travel': 40}, stem)
    vpl = face_pl(V(0, -421, 0), V(0, -1, 0))
    m.st([(box(vx - 22, -260, ZP + 470, vx - 16, -240, ZP + 560), 'black')])
    m.st(text(face_pl(V(0, -291, 0), V(0, -1, 0)), 'FV-301', vx + 215, ZP + 700, 22, 'black', 0.3))
    # riser into the tank top
    top = TZ0 + TH + 120
    m.st(pipe([V(1500, -250, ZP + 300), V(1500, -250, top + 200), V(TX - 200, -250, top + 200), V(TX - 200, -250, top - 60)]))


def tank(m):
    st = []
    # skirt + legs (opaque: hides the water column below the bottom)
    st.append((cyl(TR + 10, V(TX, TY, 0), V(TX, TY, TZ0), ch=4), 'inox'))
    st.append((cyl(TR + 40, V(TX, TY, TZ0 - 20), V(TX, TY, TZ0), ch=3), 'inox'))       # bottom flange
    st.append((cyl(TR + 40, V(TX, TY, TZ0 + TH), V(TX, TY, TZ0 + TH + 20), ch=3), 'inox'))
    st.append((cyl(TR + 20, V(TX, TY, TZ0 + TH + 20), V(TX, TY, TZ0 + TH + 100), ch=10), 'inox'))   # roof
    for k in range(6):                                       # tie rods
        a = math.radians(30 + 60 * k)
        p = V(TX + (TR + 25) * math.cos(a), TY + (TR + 25) * math.sin(a), 0)
        st.append((cyl(8, V(p.x, p.y, TZ0 - 20), V(p.x, p.y, TZ0 + TH + 20)), 'nickel'))
    # level scale (mm ticks every 200 mm) on the front
    for i in range(11):
        z = TZ0 + i * 200
        st.append((box(TX - 30, TY - TR - 8, z - 2, TX + 30 if i % 5 == 0 else TX + 10, TY - TR - 4, z + 2), 'black'))
    spl = face_pl(V(0, TY - TR - 9, 0), V(0, -1, 0))
    for i in range(0, 11, 5):
        st += text(spl, str(i * 200), TX + 80, TZ0 + i * 200 - 10, 30, 'black', 0.3)
    npl = face_pl(V(0, TY - TR - 25, 0), V(0, -1, 0))
    st.append(lbox(face_pl(V(0, TY - TR - 12, 0), V(0, -1, 0)), TX - 180, 150, 0, TX + 180, 300, 3, 'white', ch=2))
    st += text(face_pl(V(0, TY - TR - 16, 0), V(0, -1, 0)), 'T-301  2 m3', TX, 200, 50, 'black', 0.4)
    m.st(st)
    # transparent shell
    shell = cyl(TR, V(TX, TY, TZ0), V(TX, TY, TZ0 + TH)).cut(cyl(TR - 8, V(TX, TY, TZ0 - 1), V(TX, TY, TZ0 + TH + 1)))
    m.node('glass_tank', V(TX, TY, TZ0 + TH / 2), {}, [(shell, 'glass')])
    # water column: top at the tank bottom when empty, travels +Z by the full height
    m.node('liquid', V(TX, TY, TZ0), {'type': 'translate', 'axisFC': [0, 0, 1], 'travel': TH, 'clipBelowZFC': TZ0},
           [(cyl(TR - 12, V(TX, TY, TZ0 - TH), V(TX, TY, TZ0)), 'water')], quality=(1.5, 0.3))
    # ultrasonic LT-301 on the roof
    lx = TX + 220
    m.st([(cyl(40, V(lx, TY, TZ0 + TH + 100), V(lx, TY, TZ0 + TH + 160)), 'nickel'),
          (cyl(70, V(lx, TY, TZ0 + TH + 160), V(lx, TY, TZ0 + TH + 300), ch=10), 'sensor')])
    m.st(text(face_pl(V(0, TY - 71, 0), V(0, -1, 0)), 'LT-301', lx, TZ0 + TH + 215, 24, 'white', 0.3, z=1))
    # float switches LSL / LSH / LSHH on the right side (front quadrant)
    sx = TX + TR * 0.72
    sy = TY - TR * 0.72
    for tag, mm in (('LSL301', 200), ('LSH301', 1600), ('LSHH301', 1850)):
        z = TZ0 + mm
        m.st([(cyl(18, V(sx, sy, z), V(sx + 90, sy - 90, z)), 'nickel'),
              (box(sx + 80, sy - 130, z - 45, sx + 170, sy - 50, z + 45, ch=6), 'sensor')])
        m.sensor(tag, V(sx + 125, sy - 131, z + 20))
        m.st(text(face_pl(V(0, sy - 132, 0), V(0, -1, 0)), tag.replace('301', '-301'), sx + 125, z - 25, 14, 'white', 0.3, z=1))
    # outlet -> P-302 -> users, XV-303 branch
    m.st(pipe([V(TX, TY, 120), V(TX + 500, TY, 120), V(TX + 500, TY - 500, 120), V(2800, -500, 210)], r=28))
    suc, dis = pump_unit(m, 'pump2', 3100, -500, btn='Drain')
    m.st(pipe([V(2800, -500, 210), V(3100 - 380 - 30, -500, 210)], r=28))
    m.st(pipe([dis, V(3210, -500, 900), V(3700, -500, 900)], r=24))
    m.st(text(face_pl(V(0, -500 - 171, 0), V(0, -1, 0)), 'P-302', 3000, 380, 40, 'black', 0.4))
    # XV-303: second outlet from the tank side
    m.st(pipe([V(TX + TR, TY, TZ0 + 100), V(TX + 900, TY, TZ0 + 100), V(3700, TY, TZ0 + 100)], r=22))
    xv = V(TX + 1000, TY, TZ0 + 100)
    m.st([(box(xv.x - 70, xv.y - 45, xv.z - 45, xv.x + 70, xv.y + 45, xv.z + 45, ch=6), 'brass')])
    sol = [(box(xv.x - 45, xv.y - 50, xv.z + 45, xv.x + 45, xv.y + 50, xv.z + 160, ch=6), 'valve'),
           (box(xv.x - 30, xv.y - 53, xv.z + 120, xv.x + 30, xv.y - 49, xv.z + 140), 'warn')]
    m.node('btn_Demand', V(xv.x, xv.y, xv.z + 100), {'kind': 'latching'}, sol)
    m.st(text(face_pl(V(0, xv.y - 51, 0), V(0, -1, 0)), 'XV-303', xv.x, xv.z + 180, 26, 'black', 0.3))


def cabinet_unit(m):
    cx, yb = 700.0, 700.0
    m.st([(box(cx - 300, yb - 260, 0, cx + 300, yb, 100, ch=3), 'black')])
    H = 900.0
    cab = cabinet(V(cx, yb, 100), V(0, -1, 0), 600, H, 250)
    m.st(cab['static'])
    pp = cab['pl_plate']
    m.st(din_rail(pp, -250, 250, 300))
    m.st(mcb(pp, -200, 300, 3)); m.st(psu(pp, -110, 300, w=55)); m.st(s7_1200(pp, 20, 300))
    dp = cab['pl_door']
    for i, (tag, lab) in enumerate((('L', 'LT-301  mm'), ('SP', 'SP'))):
        y = 270 - i * 170
        W, Hd = 380.0, 120.0
        m.st([lbox(dp, -W / 2 - 15, y - Hd / 2 - 15, 0, W / 2 + 15, y + Hd / 2 + 15, 8, 'black', ch=3)])
        disp = [lbox(dp, -W / 2, y - Hd / 2, 8, W / 2, y + Hd / 2, 10, 'lcd')]
        for k in range(4):
            disp += seg7_digit(dp, -W / 2 + 30 + k * 85, y - 40, 80, 10)
        m.node('display_' + tag, lp(dp, 0, y, 10), {'type': 'static', 'role': 'display', 'tag': tag, 'digits': 4,
                                                   'faceNormalFC': [0, -1, 0], 'faceSizeMM': [W, Hd],
                                                   'uAxisFC': [1, 0, 0], 'vAxisFC': [0, 0, 1], 'faceMaterial': 'lcd', 'segmentMaterial': 'seg'}, disp)
        m.st(label_plate(dp, 0, y - Hd / 2 - 35, lab, w=150))
    for i, (c, lab) in enumerate((('green', 'RUN'), ('amber', 'LEVEL'), ('red', 'FAULT'))):
        x = -150 + i * 150
        st, lens, o = pilot_lamp(dp, x, -170, c)
        m.st(st + lens)
        m.st(label_plate(dp, x, -210, lab, w=60))
    m.st(text(dp, 'LIC-301 / FIC-301', 0, -330, 18, 'black', 0.4))
    base, lamps = lamp_tower(V(cx + 200, yb - 125, 100 + H))
    m.st(base)
    m.lamps(lamps, amber='H_Level')


def build(doc):
    m = Machine('tank', 'Bồn chứa T-301 — điều khiển mức và lưu lượng', accent='#2F7FB8')
    m.previewEye = (-0.7, -1.3, 0.75)
    m.previewZoom = 0.72
    m.st(floor_plate(-650, 3900, -900, 1000))
    supply(m)
    tank(m)
    cabinet_unit(m)
    m.refs = {'tankAxisFC': [TX, TY], 'levelZeroZ': TZ0, 'levelSpanMM': TH}
    return m.export(doc)
