"""Skin (iskelet + agirlik) ve animasyon iceren glTF 2.0 binary yazici."""
import json, struct
import numpy as np

JSON_CHUNK, BIN_CHUNK = 0x4E4F534A, 0x004E4942


class BufferBuilder:
    def __init__(self):
        self.buf = bytearray()
        self.views = []
        self.accs = []

    def add(self, arr, comp_type, typ, target=None, normalized=False, minmax=False):
        while len(self.buf) % 4:
            self.buf.append(0)
        off = len(self.buf)
        arr = np.ascontiguousarray(arr)
        raw = arr.tobytes()
        self.buf.extend(raw)

        view = {'buffer': 0, 'byteOffset': off, 'byteLength': len(raw)}
        if target is not None:
            view['target'] = target
        self.views.append(view)

        acc = {'bufferView': len(self.views) - 1, 'componentType': comp_type,
               'count': int(arr.shape[0]), 'type': typ}
        if normalized:
            acc['normalized'] = True
        if minmax:
            a2 = arr.reshape(arr.shape[0], -1)
            acc['min'] = a2.min(0).astype(float).tolist()
            acc['max'] = a2.max(0).astype(float).tolist()
        self.accs.append(acc)
        return len(self.accs) - 1


def write_skinned_glb(path, pos, tri, nrm, col, jidx, jwt, bones, clips):
    """Iskeletli ve animasyonlu GLB yazar.

    bones : [{'name', 'parent' (-1 = kok), 'local' (3,), 'global' (3,)}]
    clips : [{'name', 'times' (T,), 'rot': {bone: (T,4) xyzw}, 'trans': {bone: (T,3)}}]
    """
    B = BufferBuilder()
    nb = len(bones)

    attrs = {
        'POSITION':  B.add(np.asarray(pos, np.float32), 5126, 'VEC3', 34962, minmax=True),
        'NORMAL':    B.add(np.asarray(nrm, np.float32), 5126, 'VEC3', 34962),
        'JOINTS_0':  B.add(np.asarray(jidx, np.uint8),  5121, 'VEC4', 34962),
        'WEIGHTS_0': B.add(np.asarray(jwt, np.float32), 5126, 'VEC4', 34962),
    }
    if col is not None:
        attrs['COLOR_0'] = B.add(np.asarray(col, np.uint8), 5121, 'VEC3', 34962, normalized=True)

    idx_dt = np.uint16 if len(pos) < 65536 else np.uint32
    idx_acc = B.add(np.asarray(tri, idx_dt).ravel(), 5123 if idx_dt == np.uint16 else 5125,
                    'SCALAR', 34963)

    # ters bind matrisleri: bind duruşu sadece oteleme oldugundan tersi -konum
    ibm = np.tile(np.eye(4, dtype=np.float32), (nb, 1, 1))
    for i, b in enumerate(bones):
        ibm[i, :3, 3] = -np.asarray(b['global'], np.float32)
    # glTF sutun-oncelikli saklar
    ibm_acc = B.add(np.ascontiguousarray(ibm.transpose(0, 2, 1), np.float32), 5126, 'MAT4')

    # --- dugumler: 0 = mesh, 1..nb = eklemler ---
    nodes = [{'name': 'character', 'mesh': 0, 'skin': 0}]
    for b in bones:
        nodes.append({'name': b['name'],
                      'translation': [float(v) for v in b['local']]})
    for i, b in enumerate(bones):
        if b['parent'] >= 0:
            nodes[1 + b['parent']].setdefault('children', []).append(1 + i)

    roots = [1 + i for i, b in enumerate(bones) if b['parent'] < 0]

    # --- animasyonlar ---
    animations = []
    for clip in clips:
        t_acc = B.add(np.asarray(clip['times'], np.float32), 5126, 'SCALAR', minmax=True)
        samplers, channels = [], []
        for path_name, key in (('rotation', 'rot'), ('translation', 'trans')):
            for bone, values in clip.get(key, {}).items():
                v = np.asarray(values, np.float32)
                acc = B.add(v, 5126, 'VEC4' if path_name == 'rotation' else 'VEC3')
                samplers.append({'input': t_acc, 'output': acc, 'interpolation': 'LINEAR'})
                channels.append({'sampler': len(samplers) - 1,
                                 'target': {'node': 1 + bone, 'path': path_name}})
        animations.append({'name': clip['name'], 'samplers': samplers, 'channels': channels})

    g = {
        'asset': {'version': '2.0', 'generator': 'claude-glb-rig'},
        'scene': 0,
        'scenes': [{'nodes': [0] + roots}],
        'nodes': nodes,
        'meshes': [{'primitives': [{'attributes': attrs, 'indices': idx_acc, 'material': 0}]}],
        'materials': [{'name': 'painted', 'doubleSided': True,
                       'pbrMetallicRoughness': {'baseColorFactor': [1, 1, 1, 1],
                                                'metallicFactor': 0.0,
                                                'roughnessFactor': 0.75}}],
        'skins': [{'inverseBindMatrices': ibm_acc, 'joints': [1 + i for i in range(nb)],
                   'skeleton': roots[0]}],
        'accessors': B.accs,
        'bufferViews': B.views,
        'buffers': [{'byteLength': len(B.buf)}],
    }
    if animations:
        g['animations'] = animations

    js = json.dumps(g, separators=(',', ':')).encode('utf-8')
    js += b' ' * (-len(js) % 4)
    bn = bytes(B.buf) + b'\x00' * (-len(B.buf) % 4)

    total = 12 + 8 + len(js) + 8 + len(bn)
    out = struct.pack('<III', 0x46546C67, 2, total)
    out += struct.pack('<II', len(js), JSON_CHUNK) + js
    out += struct.pack('<II', len(bn), BIN_CHUNK) + bn
    open(path, 'wb').write(out)
    return total


def quat_x(deg):
    """X ekseni etrafinda donus -> (x,y,z,w). Uzuvlari one/arkaya sallar."""
    a = np.radians(np.asarray(deg, dtype=np.float64)) / 2
    q = np.zeros(a.shape + (4,))
    q[..., 0] = np.sin(a)
    q[..., 3] = np.cos(a)
    return q


def quat_y(deg):
    a = np.radians(np.asarray(deg, dtype=np.float64)) / 2
    q = np.zeros(a.shape + (4,))
    q[..., 1] = np.sin(a)
    q[..., 3] = np.cos(a)
    return q


def quat_z(deg):
    a = np.radians(np.asarray(deg, dtype=np.float64)) / 2
    q = np.zeros(a.shape + (4,))
    q[..., 2] = np.sin(a)
    q[..., 3] = np.cos(a)
    return q
