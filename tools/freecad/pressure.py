"""P6 pressure - compressed-air station (Labs L22, L24, L25).
Left: VFD-driven screw compressor K-201 on a skid (motor + rotating coupling `rotor`, airend, oil
separator, cooler with fan `fan`) and the VFD / control panel SC-201 with PT and speed displays.
Middle: vertical buffer vessel V-201 with PT-201, PSHH-203 (sen), PSV-204 (`psv`), pressure gauge
(`needle_P`). Right: header to the air users (HV-205), solenoid valve XV-206 (`btn_Demand`, click),
ball valve HV-202 (`btn_Receiver`, handle turns 90°, click) to the large horizontal receiver V-202."""
from lib import *

PAL.update({
    'vessel': ('#C9CED4', 0.35, 0.40),
    'pipe':   ('#9097A0', 0.70, 0.35),
    'brass':  ('#C9A33B', 0.85, 0.30),
})

ZH = 950.0                     # header height
VX, VR, VZ0, VZ1 = 2050.0, 260.0, 380.0, 1500.0     # V-201 vertical vessel
RX0, RX1, RY, RZ, RR = 2350.0, 3350.0, 900.0, 520.0, 330.0   # V-202 horizontal receiver
PR = 22.0                      # pipe radius


def pipe(pts, r=PR, col='pipe'):
    out = []
    for i in range(len(pts) - 1):
        out.append((cyl(r, pts[i], pts[i + 1]), col))
        if i < len(pts) - 2:
            out.append((Part.makeSphere(r * 1.15, pts[i + 1]), col))
    return out


def dish(c, axis, R, depth, col):
    h = Part.makeSphere(R, V(0, 0, 0), V(axis), 0, 90, 360)
    mtx = App.Matrix()
    a = V(axis)
    mtx.scale(1 if abs(a.x) < 0.5 else depth / R, 1 if abs(a.y) < 0.5 else depth / R, 1 if abs(a.z) < 0.5 else depth / R)
    h = h.transformGeometry(mtx)
    h.translate(V(c))
    return (h, col)


def compressor(m):
    st = [(box(80, -480, 0, 1560, 480, 120, ch=4), 'base')]
    for x in (120, 1520):
        st.append((box(x - 30, -470, 120, x + 30, 470, 160, ch=3), 'base'))
    # motor along X
    c = V(520, -40, 430)
    R = 190.0
    st.append((cyl(R, V(260, c.y, c.z), V(760, c.y, c.z), ch=8), 'motor'))
    for i in range(14):
        rib = box(260 + 20, -4, R - 4, 760 - 20, 4, R + 14).rotated(V(0, 0, 0), V(1, 0, 0), -70 + i * 10)
        st.append((rib.translated(V(0, c.y, c.z)), 'motor'))
    st.append((box(330, c.y - 150, 160, 700, c.y + 150, c.z - 120, ch=4), 'motor'))
    st.append((box(420, c.y - 70, c.z + R - 5, 560, c.y + 70, c.z + R + 90, ch=6), 'motor'))       # terminal box
    st.append((cyl(R - 10, V(200, c.y, c.z), V(260, c.y, c.z), ch=4), 'black'))                     # fan cowl
    npl = face_pl(V(0, c.y - R - 1, 0), V(0, -1, 0))
    st += text(npl, '37 kW  IE3', 510, c.z, 18, 'white', 0.3)
    # coupling guard (open lattice) + airend + inlet filter
    st.append((box(800, -150, 230, 840, 150, 630, ch=2), 'warn'))
    st.append((box(850, -230, 200, 1230, 190, 640, ch=14), 'accent'))
    st.append((cyl(80, V(1040, -20, 640), V(1040, -20, 760)), 'accent'))
    st.append((cyl(130, V(1040, -20, 760), V(1040, -20, 940), ch=10), 'black'))
    apl = face_pl(V(0, -231, 0), V(0, -1, 0))
    st += text(apl, 'K-201', 1040, 470, 30, 'white', 0.4)
    st += text(apl, 'SCREW AIREND', 1040, 420, 16, 'white', 0.3)
    # oil separator + cooler
    st.append((cyl(170, V(1360, 250, 160), V(1360, 250, 1000), ch=10), 'accent'))
    st.append(dish(V(1360, 250, 1000), V(0, 0, 1), 170, 90, 'accent'))
    st.append((box(250, 330, 160, 1150, 470, 1200, ch=8), 'cylcap'))
    st.append((box(300, 325, 220, 1100, 331, 1140), 'black'))
    for k in range(12):
        z = 260 + k * 70
        st.append((box(310, 322, z, 1090, 326, z + 18), 'cylcap'))
    m.st(st)
    # rotating coupling (follows the cooler fan)
    cp = [(cyl(95, V(770, c.y, c.z), V(830, c.y, c.z), ch=4), 'nickel')]
    for k in range(6):
        b = box(-12, -18, 60, 12, 18, 95).rotated(V(0, 0, 0), V(1, 0, 0), 60 * k)
        cp.append((b.translated(V(800, c.y, c.z)), 'black'))
    cp.append((box(828, c.y - 6, c.z + 50, 832, c.y + 6, c.z + 95), 'warn'))
    m.node('rotor', V(800, c.y, c.z), {'type': 'rotate', 'axisFC': [1, 0, 0], 'travel': 360, 'continuous': True, 'follow': 'fan', 'ratio': 3}, cp)
    # cooler fan behind a guard on the back face
    fc = V(700, 480, 680)
    m.st([(cyl(330, V(fc.x, 470, fc.z), V(fc.x, 480, fc.z)).cut(cyl(310, V(fc.x, 460, fc.z), V(fc.x, 490, fc.z))), 'black')])
    for k in range(6):
        m.st([(box(-320, 482, -3, 320, 486, 3).rotated(V(0, 0, 0), V(0, 1, 0), 30 * k).translated(V(fc.x, 0, fc.z)), 'black')])
    fb = [(cyl(50, V(fc.x, 440, fc.z), V(fc.x, 470, fc.z)), 'nickel')]
    for k in range(7):
        b = box(40, 445, -40, 300, 465, 40, ch=3).rotated(V(0, 0, 0), V(0, 1, 0), 360.0 * k / 7)
        fb.append((b.translated(V(fc.x, 0, fc.z)), 'accent'))
    m.node('fan', V(fc.x, 455, fc.z), {'type': 'rotate', 'axisFC': [0, 1, 0], 'travel': 360, 'continuous': True}, fb)
    # discharge: separator -> check valve -> V-201
    m.st(pipe([V(1360, 250, 1090), V(1360, 250, 1250), V(1360, 0, 1250), V(VX - VR - 10, 0, 1250)]))
    m.st([(ngon(36, V(1600, 0, 1250), V(1680, 0, 1250), 6), 'brass'),
          (box(1610, -6, 1290, 1670, 6, 1310), 'brass')])
    return c


def panel(m):
    # VFD + controller cabinet SC-201 on the skid front
    cx, yb = 1380.0, -260.0
    cab = cabinet(V(cx, yb, 160), V(0, -1, 0), 420, 780, 220)
    m.st(cab['static'])
    m.node('glass_vfd', cab['glass'][0][0].BoundBox.Center, {}, cab['glass']) if cab['glass'] else None
    dp = cab['pl_door']
    for i, (tag, lab) in enumerate((('P', 'PT-201  bar'), ('S', 'SC-201  %'))):
        y = 250 - i * 160
        W, Hd = 300.0, 100.0
        m.st([lbox(dp, -W / 2 - 12, y - Hd / 2 - 12, 0, W / 2 + 12, y + Hd / 2 + 12, 8, 'black', ch=3)])
        disp = [lbox(dp, -W / 2, y - Hd / 2, 8, W / 2, y + Hd / 2, 10, 'lcd')]
        for k in range(4):
            disp += seg7_digit(dp, -W / 2 + 25 + k * 66, y - 33, 66, 10)
        m.node('display_' + tag, lp(dp, 0, y, 10), {'type': 'static', 'role': 'display', 'tag': tag, 'digits': 4,
                                                   'faceNormalFC': [0, -1, 0], 'faceSizeMM': [W, Hd],
                                                   'uAxisFC': [1, 0, 0], 'vAxisFC': [0, 0, 1],
                                                   'faceMaterial': 'lcd', 'segmentMaterial': 'seg'}, disp)
        m.st(label_plate(dp, 0, y - Hd / 2 - 28, lab, w=130))
    for i, (c, lab) in enumerate((('green', 'RUN'), ('amber', 'P OK'), ('red', 'FAULT'))):
        x = -120 + i * 120
        st, lens, o = pilot_lamp(dp, x, -120, c)
        m.st(st + lens)
        m.st(label_plate(dp, x, -158, lab, w=60))
    m.st(text(dp, 'PIC-201 / SC-201', 0, -270, 18, 'black', 0.4))
    base, lamps = lamp_tower(V(cx + 150, yb - 110, 160 + 780))
    m.st(base)
    m.lamps(lamps, amber='H_Press')


def buffer_vessel(m):
    st = []
    for k in range(3):
        a = math.radians(90 + 120 * k)
        p = V(VX + (VR - 20) * math.cos(a), (VR - 20) * math.sin(a), 0)
        st.append((box(p.x - 30, p.y - 30, 0, p.x + 30, p.y + 30, VZ0 + 60, ch=3), 'base'))
        st.append((box(p.x - 60, p.y - 60, 0, p.x + 60, p.y + 60, 12, ch=2), 'black'))
    st.append((cyl(VR, V(VX, 0, VZ0), V(VX, 0, VZ1), ch=2), 'vessel'))
    st.append(dish(V(VX, 0, VZ1), V(0, 0, 1), VR, 120, 'vessel'))
    st.append(dish(V(VX, 0, VZ0), V(0, 0, -1), VR, 120, 'vessel'))
    for z in (VZ0 + 10, VZ1 - 10):
        st.append((cyl(VR + 3, V(VX, 0, z - 5), V(VX, 0, z + 5)), 'vessel'))
    npl = face_pl(V(0, -VR - 2, 0), V(0, -1, 0))
    st.append(lbox(npl, VX - 110, 760, -4, VX + 110, 880, 0, 'inox', ch=1))
    st += text(npl, 'V-201  300 L', VX, 840, 22, 'black', 0.3)
    st += text(npl, 'PS 11 bar', VX, 795, 18, 'black', 0.3)
    st.append((cyl(14, V(VX, 0, VZ0 - 120), V(VX, 0, VZ0 - 230)), 'brass'))                 # drain
    m.st(st)
    # header out of V-201 -> air users
    m.st(pipe([V(VX + VR, 0, ZH), V(3500, 0, ZH)]))
    # pressure gauge on the vessel front
    gpl = face_pl(V(VX, -VR - 70, 1150), V(0, -1, 0))
    m.st([(cyl(12, V(VX, -VR + 5, 1150), V(VX, -VR - 70, 1150)), 'brass')])
    g, needle, piv, ax = gauge(gpl, 0, 0, R=80, sweep=-270, zero_deg=225, depth=40,
                               zones=[(0.0, 0.7, 'green'), (0.7, 0.9, 'amber'), (0.9, 1.0, 'red')], label='bar')
    m.st(g)
    for i in range(0, 11, 2):
        a = math.radians(225 - 27 * i)
        m.st(text(gpl, str(i), 80 * 0.55 * math.cos(a), 80 * 0.55 * math.sin(a) - 4, 10, 'black', 0.3, z=40))
    m.node('needle_P', piv, {'type': 'rotate', 'axisFC': [round(v, 4) for v in ax], 'travel': -270,
                             'zeroDeg': 225, 'range': [0, 10], 'unit': 'bar'}, needle)
    # top manifold: PT-201, PSHH-203, PSV-204
    top = VZ1 + 120
    m.st(pipe([V(VX, 0, top - 10), V(VX, 0, top + 110)], r=20))
    m.st([(box(VX - 160, -30, top + 110, VX + 160, 30, top + 160, ch=4), 'pipe')])
    # PT-201 transmitter
    x = VX - 120
    m.st([(cyl(14, V(x, 0, top + 160), V(x, 0, top + 230)), 'inox'),
          (cyl(45, V(x, 0, top + 230), V(x, 0, top + 330), ch=6), 'inox')])
    tpl = face_pl(V(0, -46, 0), V(0, -1, 0))
    m.st(text(tpl, 'PT-201', x, top + 275, 13, 'black', 0.3))
    # PSHH-203 switch
    x = VX
    m.st([(cyl(12, V(x, 0, top + 160), V(x, 0, top + 210)), 'brass'),
          (box(x - 50, -45, top + 210, x + 50, 45, top + 320, ch=6), 'sensor')])
    m.sensor('PSHH203', V(x, -46, top + 290))
    m.st(text(tpl, 'PSHH-203', x, top + 240, 11, 'white', 0.3, z=1))
    # PSV-204 (node `psv`: steam effect anchor)
    x = VX + 120
    sv = [(cyl(16, V(x, 0, top + 160), V(x, 0, top + 230)), 'brass'),
          (cyl(26, V(x, 0, top + 230), V(x, 0, top + 300), ch=4), 'brass'),
          (cyl(14, V(x, 0, top + 300), V(x, 0, top + 360)), 'brass'),
          (Part.makeSphere(10, V(x, 0, top + 370)), 'red'),
          (cyl(12, V(x, 0, top + 265), V(x + 70, 0, top + 265)), 'brass')]
    m.node('psv', V(x + 70, 0, top + 265), {}, sv)
    m.st(text(tpl, 'PSV-204', x, top + 395, 12, 'black', 0.3))


def receiver(m):
    # branch from the header -> HV-202 -> V-202
    bx = 2700.0
    m.st(pipe([V(bx, 0, ZH), V(bx, RY - 380, ZH), V(bx, RY - 380, RZ + RR + 120), V(bx, RY, RZ + RR + 120), V(bx, RY, RZ + RR - 20)]))
    # HV-202 ball valve body + handle (btn_Receiver, rotates 90° = open)
    hy = 300.0
    m.st([(cyl(36, V(bx, hy - 70, ZH), V(bx, hy + 70, ZH)), 'brass'),
          (Part.makeSphere(48, V(bx, hy, ZH)), 'brass'),
          (cyl(9, V(bx, hy, ZH + 40), V(bx, hy, ZH + 80)), 'nickel')])
    hd = [(box(bx - 160, hy - 14, ZH + 78, bx + 10, hy + 14, ZH + 96, ch=4), 'red'),
          (cyl(20, V(bx, hy, ZH + 78), V(bx, hy, ZH + 100)), 'red')]
    m.node('btn_Receiver', V(bx, hy, ZH + 90), {'type': 'rotate', 'axisFC': [0, 0, 1], 'travel': -90, 'kind': 'latching'}, hd)
    lpl = face_pl(V(0, hy - 60, 0), V(0, -1, 0))
    m.st([lbox(face_pl(V(0, hy - 49, 0), V(0, -1, 0)), bx + 60, ZH - 90, 0, bx + 220, ZH - 40, 2, 'white', ch=1)])
    m.st(text(face_pl(V(0, hy - 47, 0), V(0, -1, 0)), 'HV-202', bx + 140, ZH - 72, 20, 'black', 0.3))
    # V-202 horizontal receiver on saddles
    st = [(cyl(RR, V(RX0, RY, RZ), V(RX1, RY, RZ), ch=2), 'vessel'),
          dish(V(RX0, RY, RZ), V(-1, 0, 0), RR, 140, 'vessel'),
          dish(V(RX1, RY, RZ), V(1, 0, 0), RR, 140, 'vessel')]
    for x in (RX0 + 180, RX1 - 180):
        st.append((box(x - 50, RY - 230, 0, x + 50, RY + 230, RZ - RR * 0.6, ch=3), 'base'))
    npl = face_pl(V(0, RY - RR - 2, 0), V(0, -1, 0))
    st.append(lbox(npl, (RX0 + RX1) / 2 - 170, RZ - 60, -4, (RX0 + RX1) / 2 + 170, RZ + 60, 0, 'inox', ch=1))
    st += text(npl, 'V-202  RECEIVER 2000 L', (RX0 + RX1) / 2, RZ + 15, 22, 'black', 0.3)
    st += text(npl, 'PS 11 bar', (RX0 + RX1) / 2, RZ - 30, 18, 'black', 0.3)
    m.st(st)


def users(m):
    # HV-205 ball valve on the header + air users manifold
    x = 3300.0
    m.st([(cyl(34, V(x - 60, 0, ZH), V(x + 60, 0, ZH)), 'brass'),
          (Part.makeSphere(44, V(x, 0, ZH)), 'brass'),
          (box(x - 10, -12, ZH + 70, x + 140, 12, ZH + 86, ch=4), 'red'),
          (cyl(9, V(x, 0, ZH + 40), V(x, 0, ZH + 78)), 'nickel')])
    m.st([(box(3500, -120, ZH - 120, 3580, 120, ZH + 120, ch=6), 'pipe')])
    for k in range(3):
        y = -80 + k * 80
        m.st(pipe([V(3580, y, ZH), V(3680, y, ZH), V(3680, y, 200)], r=12, col='fitblue'))
    m.st([(box(3600, -160, 120, 3760, 160, 200, ch=4), 'base')])
    spl = face_pl(V(0, -170, 0), V(0, -1, 0))
    m.st([lbox(spl, 3460, 1150, 0, 3720, 1230, 3, 'white', ch=2)])
    m.st(text(face_pl(V(0, -173, 0), V(0, -1, 0)), 'AIR USERS', 3590, 1180, 26, 'black', 0.4))
    m.st([(box(3580, -172, 1100, 3600, -168, 1150), 'pipe')])
    # XV-206 extra demand: branch up and solenoid valve (btn_Demand, click)
    bxp = 3100.0
    m.st(pipe([V(bxp, 0, ZH), V(bxp, 0, ZH + 300), V(3500, 0, ZH + 300)], r=16))
    m.st([(box(bxp + 150, -40, ZH + 260, bxp + 270, 40, ZH + 340, ch=6), 'brass')])
    sol = [(box(bxp + 170, -45, ZH + 340, bxp + 250, 45, ZH + 450, ch=6), 'valve'),
           (box(bxp + 185, -48, ZH + 420, bxp + 235, -44, ZH + 440), 'warn')]
    m.node('btn_Demand', V(bxp + 210, 0, ZH + 395), {'kind': 'latching'}, sol)
    m.st(text(face_pl(V(0, -46, 0), V(0, -1, 0)), 'XV-206', bxp + 210, ZH + 470, 18, 'black', 0.3))


def build(doc):
    m = Machine('pressure', 'Trạm khí nén — điều khiển áp suất', accent='#1F6FB2')
    m.previewEye = (-0.75, -1.3, 0.75)
    m.previewZoom = 0.7
    m.st(floor_plate(-150, 3900, -800, 1350))
    compressor(m)
    panel(m)
    buffer_vessel(m)
    receiver(m)
    users(m)
    m.refs = {'vesselFC': [VX, 0, (VZ0 + VZ1) / 2], 'receiverAxisFC': [[RX0, RY, RZ], [RX1, RY, RZ]], 'headerZ': ZH}
    return m.export(doc)
