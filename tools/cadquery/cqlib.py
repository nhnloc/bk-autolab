"""IMRL-AutoLab - thư viện CadQuery + bộ ghi GLB (tương đương tools/freecad/lib.py, không cần FreeCAD).

Quy ước giống docs/CONTRACT.md: mm, Z lên, X dọc máy, mặt trước = -Y. Gốc = sàn.
Một mô hình (Model) gồm:
    m.st(parts)                         phần tĩnh -> gộp theo màu thành node static_<màu>
    m.node(name, origin, meta, parts)   node riêng (chuyển động, hiển thị, phát sáng...) ; origin = tâm node
parts = list (cq.Shape, khóa màu). Toạ độ thế giới.

Ghi GLB: tessellate từng mặt (Face.tessellate), mỗi node một mesh, mỗi màu một primitive, vật liệu PBR theo PAL.
(x, y, z) mm Z-up -> three.js (x, z, -y)/1000. Node có faceSizeMM (màn hình LED) được gán TEXCOORD_0 0..1.

Chạy:  tools/cadquery/.venv/Scripts/python tools/cadquery/reactor.py   (xuất GLB + manifest + STEP)
Xem/sửa: mở tools/cadquery/reactor.py trong CQ-editor.exe (dùng show_object).
"""
import json
import math
import os
import struct

import cadquery as cq
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
MODELS = os.path.join(ROOT, 'assets', 'models')
V = cq.Vector

# khóa: (hex sRGB, metallic, roughness)
PAL = {
    'inox':    ('#D5D9DD', 0.85, 0.22),
    'steel':   ('#9AA3AD', 0.70, 0.35),
    'pipe':    ('#9097A0', 0.70, 0.35),
    'n2':      ('#6D8FB3', 0.55, 0.35),   # đường Nitrogen (sơn xanh xám)
    'hot':     ('#B5653A', 0.40, 0.45),   # đường nước nóng (cách nhiệt cam)
    'vent':    ('#A8A060', 0.40, 0.45),
    'base':    ('#5B6168', 0.20, 0.70),
    'floor':   ('#8A9097', 0.05, 0.85),
    'black':   ('#2B2F33', 0.05, 0.75),
    'valve':   ('#3A3F45', 0.20, 0.55),
    'actuator': ('#1F5FBF', 0.15, 0.45),
    'yoke':    ('#5E6670', 0.50, 0.40),
    'nickel':  ('#C9CED3', 0.90, 0.20),
    'instr':   ('#2F6FAF', 0.10, 0.45),
    'instr2':  ('#D9DCD6', 0.05, 0.55),
    'cabinet': ('#D9DCD6', 0.05, 0.55),
    'glass':   ('#9FD3F0', 0.00, 0.05),
    'water':   ('#3E8FD8', 0.05, 0.15),
    'pad':     ('#7A3B22', 0.10, 0.70),
    'warn':    ('#F2C200', 0.05, 0.50),
    'red':     ('#D7263D', 0.05, 0.40),
    'amber':   ('#F29F05', 0.05, 0.40),
    'green':   ('#23A55A', 0.05, 0.40),
    'white':   ('#F4F5F6', 0.05, 0.40),
    'lcd':     ('#0B1A12', 0.00, 0.60),
    'seg':     ('#1E3A2A', 0.00, 0.60),
    'accent':  ('#2F7FB8', 0.25, 0.40),
}


def _lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4))


# ----------------------------------------------------------------------------- hình cơ bản
def box(x0, y0, z0, x1, y1, z1):
    x0, x1 = min(x0, x1), max(x0, x1)
    y0, y1 = min(y0, y1), max(y0, y1)
    z0, z1 = min(z0, z1), max(z0, z1)
    return cq.Solid.makeBox(x1 - x0, y1 - y0, z1 - z0, V(x0, y0, z0))


def cbox(cx, cy, cz, dx, dy, dz):
    return box(cx - dx / 2, cy - dy / 2, cz - dz / 2, cx + dx / 2, cy + dy / 2, cz + dz / 2)


def cyl(r, p0, p1):
    p0, p1 = V(*p0), V(*p1)
    d = p1 - p0
    return cq.Solid.makeCylinder(r, d.Length, p0, d.normalized())


def cone(r0, r1, p0, p1):
    p0, p1 = V(*p0), V(*p1)
    d = p1 - p0
    return cq.Solid.makeCone(r0, r1, d.Length, p0, d.normalized())


def sphere(r, c):
    return cq.Solid.makeSphere(r, V(*c), angleDegrees1=-90, angleDegrees2=90)


def ellipsoid(r, sx, c):
    """mặt chỏm elip 2:1: cầu bán kính r co theo trục X với hệ số sx, tâm c"""
    s = cq.Solid.makeSphere(r, V(0, 0, 0), angleDegrees1=-90, angleDegrees2=90)
    m = cq.Matrix([[sx, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0]])
    return s.transformGeometry(m).translate(V(*c))


def pipe(pts, r, col):
    """ống gãy khúc qua các điểm, có khớp cầu ở góc"""
    out = []
    for i in range(len(pts) - 1):
        out.append((cyl(r, pts[i], pts[i + 1]), col))
        if 0 < i + 1 < len(pts) - 1:
            out.append((sphere(r * 1.08, pts[i + 1]), col))
    return out


def flange(c, axis, r, col='pipe', t=14):
    a = V(*axis).normalized()
    c = V(*c)
    return (cyl(r, c - a * (t / 2), c + a * (t / 2)), col)


# ----------------------------------------------------------------------------- mô hình
class Model:
    def __init__(self, mid, title, accent='#2F7FB8'):
        self.mid, self.title, self.accent = mid, title, accent
        self.static = []          # (shape, col)
        self.nodes = []           # (name, origin, meta, parts)
        self.refs = {}

    def st(self, parts):
        self.static += parts

    def node(self, name, origin, meta, parts):
        self.nodes.append((name, tuple(origin), meta or {}, parts))

    # --------------------------------------------------- xuất cho CQ-editor
    def assembly(self):
        asm = cq.Assembly(name=self.mid)
        groups = {}
        for s, c in self.static:
            groups.setdefault(c, []).append(s)
        for c, ss in groups.items():
            r, g, b = hex_rgb(PAL[c][0])
            asm.add(cq.Compound.makeCompound(ss), name='static_' + c, color=cq.Color(r, g, b, 0.3 if c == 'glass' else 1.0))
        for name, _o, _m, parts in self.nodes:
            for i, (s, c) in enumerate(parts):
                r, g, b = hex_rgb(PAL[c][0])
                asm.add(s, name=f'{name}_{i}', color=cq.Color(r, g, b, 0.3 if name.startswith('glass_') else 1.0))
        return asm

    # --------------------------------------------------- GLB
    def export(self, info=None, tol=0.8, angtol=0.25):
        info = info or {}
        nodes = []
        groups = {}
        for s, c in self.static:
            groups.setdefault(c, []).append(s)
        for c, ss in groups.items():
            nodes.append(('glass_static' if c == 'glass' else 'static_' + c, (0, 0, 0), {}, [(s, c) for s in ss]))
        nodes += self.nodes
        path = os.path.join(MODELS, self.mid + '.glb')
        res = write_glb(nodes, path, self.mid, tol, angtol)
        (x0, y0, z0), (x1, y1, z1) = res['bbox_fc']
        bb3 = [[x0 / 1000, z0 / 1000, -y1 / 1000], [x1 / 1000, z1 / 1000, -y0 / 1000]]
        bb3 = [[round(v, 4) for v in p] for p in bb3]
        cam = camera_for(bb3, eye=info.get('eye', (-0.75, 0.62, 1.2)), fill=info.get('fill', 0.78))
        mpath = os.path.join(MODELS, 'manifest.json')
        with open(mpath, encoding='utf8') as f:
            man = json.load(f)
        entry = {'file': self.mid + '.glb', 'title': self.title, 'accent': self.accent,
                 'bbox': bb3, 'bboxUnits': 'm (three.js, Y-up)',
                 'bboxFC': [[round(v, 1) for v in res['bbox_fc'][0]], [round(v, 1) for v in res['bbox_fc'][1]]],
                 'camera': cam, 'triangles': res['tris'], 'bytes': res['size'],
                 'generator': 'CadQuery %s (tools/cadquery)' % cq.__version__,
                 'nodes': {n: m for n, _o, m, _p in self.nodes if m}, 'refs': self.refs}
        man.setdefault('machines', {})[self.mid] = entry
        with open(mpath, 'w', encoding='utf8') as f:
            json.dump(man, f, indent=1)
        os.makedirs(os.path.join(MODELS, 'src'), exist_ok=True)
        try:
            cq.exporters.export(cq.Compound.makeCompound([s for s, _ in self.static] + [s for *_x, ps in self.nodes for s, _c in ps]),
                                os.path.join(MODELS, 'src', self.mid + '.step'))
        except Exception as e:  # STEP chỉ để tham khảo
            print('STEP export failed:', e)
        print('%s: %d tris, %.1f KB, %d nodes' % (self.mid, res['tris'], res['size'] / 1024.0, len(nodes)))
        return res


def camera_for(bb3, eye=(-0.75, 0.62, 1.2), fov=45.0, fill=0.78):
    c = [(bb3[0][i] + bb3[1][i]) / 2 for i in range(3)]
    c[1] = bb3[0][1] + (bb3[1][1] - bb3[0][1]) * 0.42
    R = 0.5 * math.sqrt(sum((bb3[1][i] - bb3[0][i]) ** 2 for i in range(3)))
    n = math.sqrt(sum(e * e for e in eye))
    d = R / math.tan(math.radians(fov / 2)) * fill
    return {'pos': [round(c[i] + eye[i] / n * d, 3) for i in range(3)], 'target': [round(v, 3) for v in c], 'fov': fov}


def tessellate(shape, tol, angtol):
    """-> (P (n,3) mm, N (n,3), F (m,3)) — pháp tuyến trơn trong từng mặt"""
    Ps, Ns, Fs, off = [], [], [], 0
    for f in shape.Faces():
        try:
            vs, tris = f.tessellate(tol, angtol)
        except Exception:
            continue
        if not tris:
            continue
        P = np.array([(v.x, v.y, v.z) for v in vs], dtype=np.float64)
        F = np.array(tris, dtype=np.int64)
        tn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
        N = np.zeros_like(P)
        for k in range(3):
            np.add.at(N, F[:, k], tn)
        ln = np.linalg.norm(N, axis=1, keepdims=True)
        ln[ln == 0] = 1
        N /= ln
        Ps.append(P); Ns.append(N); Fs.append(F + off); off += len(P)
    if not Ps:
        return None
    return np.concatenate(Ps), np.concatenate(Ns), np.concatenate(Fs)


def write_glb(nodes, path, root_name, tol, angtol):
    blob = bytearray()
    views, accs, meshes, gnodes, mats = [], [], [], [], []
    mat_idx = {}
    tri_total = 0
    bb_min = np.array([1e9] * 3); bb_max = np.array([-1e9] * 3)

    def add_view(arr, target):
        while len(blob) % 4:
            blob.append(0)
        off = len(blob)
        b = arr.tobytes()
        blob.extend(b)
        views.append({'buffer': 0, 'byteOffset': off, 'byteLength': len(b), 'target': target})
        return len(views) - 1

    def add_acc(arr, ctype, typ, target, minmax=False):
        v = add_view(arr, target)
        a = {'bufferView': v, 'componentType': ctype, 'count': int(arr.shape[0]), 'type': typ}
        if minmax:
            a['min'] = [float(x) for x in arr.min(axis=0)]
            a['max'] = [float(x) for x in arr.max(axis=0)]
        accs.append(a)
        return len(accs) - 1

    def material(key):
        if key in mat_idx:
            return mat_idx[key]
        hx, me, ro = PAL[key]
        r, g, b = hex_rgb(hx)
        m = {'name': key, 'pbrMetallicRoughness': {'baseColorFactor': [_lin(r), _lin(g), _lin(b), 1.0], 'metallicFactor': me, 'roughnessFactor': ro}}
        if key == 'glass':
            m['pbrMetallicRoughness']['baseColorFactor'][3] = 0.28
            m['alphaMode'] = 'BLEND'
            m['doubleSided'] = True
        if key == 'water':
            m['pbrMetallicRoughness']['baseColorFactor'][3] = 0.82
            m['alphaMode'] = 'BLEND'
            m['doubleSided'] = True
        mats.append(m)
        mat_idx[key] = len(mats) - 1
        return mat_idx[key]

    for name, origin, meta, parts in nodes:
        o = np.array(origin, dtype=np.float64)
        bycol = {}
        for s, c in parts:
            t = tessellate(s, tol, angtol)
            if t is None:
                continue
            bycol.setdefault(c, []).append(t)
        prims, ntri = [], 0
        uv = meta.get('faceSizeMM') and (meta['uAxisFC'], meta['vAxisFC'], meta['faceSizeMM'][0], meta['faceSizeMM'][1])
        for c, ts in bycol.items():
            off = 0
            Ps, Ns, Fs = [], [], []
            for P, N, F in ts:
                Ps.append(P); Ns.append(N); Fs.append(F + off); off += len(P)
            P = np.concatenate(Ps) - o; N = np.concatenate(Ns); F = np.concatenate(Fs)
            Pw = P + o
            bb_min = np.minimum(bb_min, Pw.min(axis=0)); bb_max = np.maximum(bb_max, Pw.max(axis=0))
            pos = np.stack([P[:, 0], P[:, 2], -P[:, 1]], axis=1) / 1000.0
            nor = np.stack([N[:, 0], N[:, 2], -N[:, 1]], axis=1)
            attrs = {'POSITION': add_acc(pos.astype(np.float32), 5126, 'VEC3', 34962, True),
                     'NORMAL': add_acc(nor.astype(np.float32), 5126, 'VEC3', 34962)}
            if uv:
                ua, va, fw, fh = uv
                u = P.dot(np.array(ua, dtype=float)) / fw + 0.5
                v = 0.5 - P.dot(np.array(va, dtype=float)) / fh
                attrs['TEXCOORD_0'] = add_acc(np.stack([u, v], axis=1).astype(np.float32), 5126, 'VEC2', 34962)
            idx = F.reshape(-1)
            ia = add_acc(idx.astype(np.uint16 if len(P) < 65535 else np.uint32), 5123 if len(P) < 65535 else 5125, 'SCALAR', 34963)
            prims.append({'attributes': attrs, 'indices': ia, 'material': material(c), 'mode': 4})
            ntri += len(F)
        tri_total += ntri
        gn = {'name': name, 'translation': [o[0] / 1000.0, o[2] / 1000.0, -o[1] / 1000.0]}
        if prims:
            meshes.append({'name': name, 'primitives': prims})
            gn['mesh'] = len(meshes) - 1
        gnodes.append(gn)
    root = {'name': root_name, 'children': list(range(1, len(gnodes) + 1))}
    gltf = {'asset': {'version': '2.0', 'generator': 'IMRL-AutoLab tools/cadquery/cqlib.py (CadQuery %s)' % cq.__version__},
            'scene': 0, 'scenes': [{'name': root_name, 'nodes': [0]}],
            'nodes': [root] + gnodes, 'meshes': meshes, 'materials': mats,
            'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': 0}]}
    while len(blob) % 4:
        blob.append(0)
    gltf['buffers'][0]['byteLength'] = len(blob)
    js = json.dumps(gltf, separators=(',', ':')).encode('utf8')
    while len(js) % 4:
        js += b' '
    total = 12 + 8 + len(js) + 8 + len(blob)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, total))
        f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
        f.write(struct.pack('<II', len(blob), 0x004E4942)); f.write(bytes(blob))
    return dict(tris=tri_total, size=total, bbox_fc=[bb_min.tolist(), bb_max.tolist()])
