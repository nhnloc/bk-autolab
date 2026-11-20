"""P6 furnace - electric resistance annealing furnace F-101 (Labs L21, L23, L26).
Chamber 680 x 680 x 660 lined with firebrick on a steel stand, vertical lift door (node `door`),
heating element coils on the side/back walls (`out_TY101`, glows with heater power), thermocouples
TT-101 / TSHH-102 through the roof, door switch ZSC-103, roof cooling fan K-104 (`fan`).
Right: control cabinet with S7-1200, SSR/thyristor, temperature + setpoint displays and stack light."""
from lib import *

PAL.update({
    'shell': ('#4B5866', 0.45, 0.45),    # painted steel shell
    'brick': ('#D8C7A6', 0.00, 0.90),    # firebrick / ceramic fibre lining
    'coil':  ('#8C6F5C', 0.60, 0.45),    # Kanthal element (unlit)
    'ceram': ('#EFEBE2', 0.00, 0.70),    # ceramic insulators
})

X0, X1, Y0, Y1 = 400.0, 1400.0, -420.0, 420.0     # shell
ZB, ZT = 520.0, 1440.0                              # shell bottom / top
CX0, CX1, CY1, CZ0, CZ1 = 560.0, 1240.0, 300.0, 640.0, 1300.0   # cavity (open to the front, -Y)
DZ0, DZ1 = 600.0, 1340.0                            # door panel
DOOR_TRAVEL = 720.0


def stand(m):
    st = []
    for x in (X0 + 30, X1 - 30):
        for y in (Y0 + 40, Y1 - 40):
            st.append((box(x - 40, y - 40, 0, x + 40, y + 40, ZB, ch=3), 'shell'))
            st.append((box(x - 70, y - 70, 0, x + 70, y + 70, 14, ch=2), 'black'))
    st.append((box(X0, Y0 + 20, ZB - 90, X1, Y1 - 20, ZB, ch=4), 'shell'))           # base frame
    st.append((box(X0 + 70, Y0 + 60, 180, X1 - 70, Y1 - 60, 220, ch=3), 'shell'))     # lower brace
    m.st(st)


def shell(m):
    body = box(X0, Y0, ZB, X1, Y1, ZT, ch=8)
    body = body.cut(box(CX0 - 20, Y0 - 10, CZ0 - 20, CX1 + 20, CY1 + 20, CZ1 + 20))
    m.st([(body, 'shell')])
    # front collar around the opening
    fr = box(CX0 - 70, Y0 - 25, CZ0 - 70, CX1 + 70, Y0, CZ1 + 70, ch=4).cut(box(CX0 - 20, Y0 - 30, CZ0 - 20, CX1 + 20, Y0 + 5, CZ1 + 20))
    m.st([(fr, 'nickel')])
    # firebrick lining (node `chamber`: the app makes it glow red-hot with the temperature)
    lin = box(CX0 - 20, Y0 + 2, CZ0 - 20, CX1 + 20, CY1 + 20, CZ1 + 20).cut(box(CX0, Y0 - 5, CZ0, CX1, CY1, CZ1))
    parts = [(lin, 'brick')]
    for z in (CZ0 + 120, CZ0 + 260, CZ0 + 400, CZ0 + 540):          # brick joints on the back wall
        parts.append((box(CX0, CY1 - 1, z, CX1, CY1, z + 4), 'ceram'))
    m.node('chamber', V((CX0 + CX1) / 2, (Y0 + CY1) / 2, (CZ0 + CZ1) / 2), {}, parts)
    # side insulation panels / rivets / nameplate
    npl = face_pl(V(0, Y0 - 1, 0), V(0, -1, 0))
    m.st([lbox(npl, X0 + 30, ZB + 30, 0, X0 + 190, ZB + 110, 2, 'inox', ch=1)])
    m.st(text(npl, 'F-101  12 kW', X0 + 110, ZB + 80, 16, 'black', 0.3, z=2))
    m.st(text(npl, '1000 °C', X0 + 110, ZB + 50, 14, 'black', 0.3, z=2))
    m.st(warn_label(V(X1 - 120, Y0 - 2, ZB + 150), V(0, -1, 0), 70))
    # load: rack + steel parts inside the chamber
    ld = [(box(CX0 + 60, -320, CZ0, CX1 - 60, 220, CZ0 + 20, ch=2), 'iron')]
    for i in range(4):
        x = CX0 + 110 + i * 130
        ld.append((box(x, -240, CZ0 + 20, x + 90, 160, CZ0 + 110, ch=4), 'iron'))
    m.st(ld)


def coils(m):
    p = []
    rows = [CZ0 + 80 + i * 95 for i in range(6)]
    for i, z in enumerate(rows):
        # back wall
        p.append((cyl(7, V(CX0 + 40, CY1 - 14, z), V(CX1 - 40, CY1 - 14, z)), 'coil'))
        # side walls
        for x in (CX0 + 14, CX1 - 14):
            p.append((cyl(7, V(x, Y0 + 70, z), V(x, CY1 - 30, z)), 'coil'))
        if i < len(rows) - 1:
            xe = CX1 - 40 if i % 2 == 0 else CX0 + 40
            p.append((cyl(7, V(xe, CY1 - 14, z), V(xe, CY1 - 14, z + 95)), 'coil'))
            for x in (CX0 + 14, CX1 - 14):
                ye = Y0 + 70 if i % 2 == 0 else CY1 - 30
                p.append((cyl(7, V(x, ye, z), V(x, ye, z + 95)), 'coil'))
    # ceramic insulators (static)
    ins = []
    for z in rows:
        for x in (CX0 + 200, CX1 - 200):
            ins.append((cyl(11, V(x, CY1, z), V(x, CY1 - 24, z)), 'ceram'))
    m.st(ins)
    m.node('out_TY101', V((CX0 + CX1) / 2, CY1 - 14, (CZ0 + CZ1) / 2), {'type': 'output', 'tag': 'TY101', 'color': '#ff5a1f'}, p)


def door(m):
    # guides + top beam with lifting gear
    st = []
    for x in (CX0 - 110, CX1 + 80):
        st.append((box(x, Y0 - 90, ZB, x + 30, Y0 - 25, DZ1 + DOOR_TRAVEL + 120, ch=2), 'nickel'))
    st.append((box(CX0 - 130, Y0 - 100, DZ1 + DOOR_TRAVEL + 120, CX1 + 130, Y0 - 20, DZ1 + DOOR_TRAVEL + 200, ch=4), 'shell'))
    st += gearmotor(V(CX1 + 60, Y0 - 60, DZ1 + DOOR_TRAVEL + 240), V(-1, 0, 0), V(0, 1, 0), 0.8)
    m.st(st)
    pan = [(box(CX0 - 70, Y0 - 85, DZ0, CX1 + 70, Y0 - 30, DZ1, ch=5), 'shell'),
           (box(CX0 - 10, Y0 - 31, DZ0 + 50, CX1 + 10, Y0 - 25, DZ1 - 50), 'brick'),
           (box(CX0 + 140, Y0 - 125, DZ0 + 90, CX1 - 140, Y0 - 105, DZ0 + 110, ch=3), 'black'),
           (box(CX0 + 140, Y0 - 108, DZ0 + 70, CX0 + 160, Y0 - 85, DZ0 + 110), 'black'),
           (box(CX1 - 160, Y0 - 108, DZ0 + 70, CX1 - 140, Y0 - 85, DZ0 + 110), 'black')]
    dpl = face_pl(V(0, Y0 - 86, 0), V(0, -1, 0))
    pan.append(lbox(dpl, 750, DZ1 - 140, 0, 1050, DZ1 - 80, 1.5, 'warn', ch=1))
    pan += text(dpl, 'HOT  >  60 °C', 900, DZ1 - 118, 22, 'black', 0.4, z=1.5)
    m.node('door', V((CX0 + CX1) / 2, Y0 - 60, DZ0), {'type': 'translate', 'axisFC': [0, 0, 1], 'travel': DOOR_TRAVEL}, pan)
    # door switch ZSC-103 (closed = door down presses the roller)
    zs = V(CX1 + 150, Y0 - 70, DZ0 + 40)
    m.st([(box(zs.x - 25, zs.y - 30, zs.z - 40, zs.x + 25, zs.y + 30, zs.z + 40, ch=3), 'sensor'),
          (cyl(10, V(zs.x - 25, zs.y, zs.z + 20), V(zs.x - 60, zs.y, zs.z + 20)), 'black')])
    m.sensor('ZSC103', V(zs.x, zs.y - 31, zs.z + 25))
    tpl = face_pl(V(0, zs.y - 32, 0), V(0, -1, 0))
    m.st(text(tpl, 'ZSC-103', zs.x, zs.z - 25, 9, 'white', 0.3))


def roof(m):
    st = []
    # thermocouples (TT-101 analog, TSHH-102 switch) through the roof
    for x, tag in ((760.0, 'TT-101'), (1040.0, 'TSHH-102')):
        st.append((cyl(9, V(x, -60, CZ1 - 120), V(x, -60, ZT + 60)), 'ceram'))
        st.append((cyl(16, V(x, -60, ZT), V(x, -60, ZT + 40)), 'nickel'))
        st.append((box(x - 40, -100, ZT + 60, x + 40, -20, ZT + 140, ch=6), 'inox' if tag == 'TT-101' else 'sensor'))
        st.append((cyl(9, V(x + 40, -60, ZT + 100), V(x + 70, -60, ZT + 100)), 'black'))
        hpl = face_pl(V(0, -101, 0), V(0, -1, 0))
        st += text(hpl, tag, x, ZT + 115, 11, 'black', 0.3)
    m.st(st)
    m.sensor('TSHH102', V(1040.0, -101, ZT + 85))
    # cooling fan K-104 (motor on a stool, blades on top under a guard)
    fx, fy = 900.0, 180.0
    m.st([(cyl(130, V(fx, fy, ZT), V(fx, fy, ZT + 30), ch=4), 'shell'),
          (cyl(70, V(fx, fy, ZT + 30), V(fx, fy, ZT + 210), ch=6), 'motor'),
          (cyl(125, V(fx, fy, ZT + 300), V(fx, fy, ZT + 306)).cut(cyl(115, V(fx, fy, ZT + 290), V(fx, fy, ZT + 310))), 'black')])
    for k in range(6):
        a = math.radians(30 * k)
        m.st([(box(-120, -3, ZT + 303, 120, 3, ZT + 305).rotated(V(0, 0, 0), V(0, 0, 1), 30 * k).translated(V(fx, fy, 0)), 'black')])
    for k in range(4):
        a = math.radians(45 + 90 * k)
        p = V(fx + 120 * math.cos(a), fy + 120 * math.sin(a), 0)
        m.st([(cyl(4, V(p.x, p.y, ZT + 30), V(p.x, p.y, ZT + 300)), 'black')])
    bl = [(cyl(22, V(fx, fy, ZT + 210), V(fx, fy, ZT + 250)), 'nickel')]
    for k in range(5):
        b = box(10, -24, ZT + 225, 110, 24, ZT + 235, ch=2).rotated(V(0, 0, 0), V(0, 0, 1), 72 * k)
        bl.append((b.rotated(V(0, 0, ZT + 230), V(1, 0, 0), 0).translated(V(fx, fy, 0)), 'accent'))
    m.node('fan', V(fx, fy, ZT + 230), {'type': 'rotate', 'axisFC': [0, 0, 1], 'travel': 360, 'continuous': True}, bl)
    fpl = face_pl(V(0, fy - 131, 0), V(0, -1, 0))
    m.st(text(fpl, 'K-104', fx, ZT + 8, 10, 'white', 0.3))
    # exhaust stack
    m.st([(cyl(70, V(1250, 280, ZT), V(1250, 280, ZT + 330)), 'shell'),
          (cyl(85, V(1250, 280, ZT + 330), V(1250, 280, ZT + 350)), 'shell')])


def cabinet_unit(m):
    cx, yb = 2050.0, 460.0
    plinth = 100.0
    m.st([(box(cx - 300, yb - 260, 0, cx + 300, yb, plinth, ch=3), 'black')])
    H = 1000.0
    cab = cabinet(V(cx, yb, plinth), V(0, -1, 0), 600, H, 260)
    m.st(cab['static'])
    pp = cab['pl_plate']
    m.st(din_rail(pp, -250, 250, 330))
    m.st(mcb(pp, -200, 330, 3)); m.st(mcb(pp, -135, 330, 1)); m.st(psu(pp, -75, 330, w=55)); m.st(s7_1200(pp, 40, 330))
    # door: two LED displays (PV / SP), lamps, main switch
    dp = cab['pl_door']
    for i, (tag, lab) in enumerate((('T', 'TT-101  °C'), ('SP', 'SP  °C'))):
        y = 300 - i * 170
        W, Hd = 380.0, 120.0
        m.st([lbox(dp, -W / 2 - 15, y - Hd / 2 - 15, 0, W / 2 + 15, y + Hd / 2 + 15, 8, 'black', ch=3)])
        disp = [lbox(dp, -W / 2, y - Hd / 2, 8, W / 2, y + Hd / 2, 10, 'lcd')]
        for k in range(4):
            disp += seg7_digit(dp, -W / 2 + 30 + k * 85, y - 40, 80, 10)
        m.node('display_' + tag, lp(dp, 0, y, 10), {'type': 'static', 'role': 'display', 'tag': tag, 'digits': 4,
                                                   'faceNormalFC': [0, -1, 0], 'faceSizeMM': [W, Hd],
                                                   'uAxisFC': [1, 0, 0], 'vAxisFC': [0, 0, 1],
                                                   'faceMaterial': 'lcd', 'segmentMaterial': 'seg'}, disp)
        m.st(label_plate(dp, 0, y - Hd / 2 - 35, lab, w=150))
    for i, (c, lab) in enumerate((('green', 'RUN'), ('amber', 'READY'), ('red', 'FAULT'))):
        x = -150 + i * 150
        st, lens, o = pilot_lamp(dp, x, -150, c)
        m.st(st + lens)
        m.st(label_plate(dp, x, -190, lab, w=60))
    m.st(text(dp, 'TIC-101  FURNACE F-101', 0, -330, 18, 'black', 0.4))
    m.st(warn_label(lp(dp, 0, -400, 0.5), V(0, -1, 0), 55))
    base, lamps = lamp_tower(V(cx + 200, yb - 130, plinth + H))
    m.st(base)
    m.lamps(lamps, amber='H_Ready')
    # conduit to the furnace
    pts = [V(cx - 200, yb - 130, plinth), V(cx - 200, yb - 130, 30), V(X1 + 60, yb - 130, 30), V(X1 + 60, yb - 130, ZB + 200), V(X1, yb - 130, ZB + 200)]
    for i in range(len(pts) - 1):
        m.st([(cyl(16, pts[i], pts[i + 1]), 'black'), (Part.makeSphere(16, pts[i + 1]), 'black')])


def build(doc):
    m = Machine('furnace', 'Lò điện trở F-101 — điều khiển nhiệt độ', accent='#C0562B')
    m.previewEye = (-0.75, -1.3, 0.7)
    m.previewZoom = 0.7
    m.st(floor_plate(-200, 2600, -900, 700))
    stand(m)
    shell(m)
    coils(m)
    door(m)
    roof(m)
    cabinet_unit(m)
    m.refs = {'cavityFC': [[CX0, Y0, CZ0], [CX1, CY1, CZ1]], 'doorTravel': DOOR_TRAVEL}
    return m.export(doc)
