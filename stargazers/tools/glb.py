"""GLB okuma/yazma yardimcilari (saf stdlib + numpy)."""
import json, struct
import numpy as np

COMP = {5120: np.int8, 5121: np.uint8, 5122: np.int16,
        5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}

JSON_CHUNK, BIN_CHUNK = 0x4E4F534A, 0x004E4942


def read_glb(path):
    data = open(path, 'rb').read()
    magic, ver, total = struct.unpack_from('<III', data, 0)
    assert magic == 0x46546C67, 'GLB degil'
    off, chunks = 12, {}
    while off < total:
        clen, ctype = struct.unpack_from('<II', data, off)
        chunks[ctype] = data[off + 8: off + 8 + clen]
        off += 8 + clen + (-clen % 4)
    return json.loads(chunks[JSON_CHUNK].decode('utf-8')), chunks.get(BIN_CHUNK, b'')


def accessor(g, binc, idx):
    """Accessor'u numpy dizisine cozer (interleaved stride destekli)."""
    a = g['accessors'][idx]
    n, dt = NC[a['type']], COMP[a['componentType']]
    itemsize, count = np.dtype(dt).itemsize, a['count']

    bv = g['bufferViews'][a.get('bufferView')]
    base = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    stride = bv.get('byteStride') or (itemsize * n)

    if stride == itemsize * n:
        arr = np.frombuffer(binc, dtype=dt, count=count * n, offset=base).reshape(count, n)
    else:
        raw = np.frombuffer(binc, dtype=np.uint8, count=count * stride, offset=base)
        arr = raw.reshape(count, stride)[:, :itemsize * n].copy().view(dt).reshape(count, n)

    return arr.astype(np.float64) if a.get('normalized') else arr


def node_matrix(node):
    if 'matrix' in node:
        return np.array(node['matrix'], dtype=np.float64).reshape(4, 4).T
    m = np.eye(4)
    if 'scale' in node:
        m = np.diag(list(node['scale']) + [1.0]) @ m
    if 'rotation' in node:
        x, y, z, w = node['rotation']
        r = np.array([
            [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 0],
            [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 0],
            [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y), 0],
            [0, 0, 0, 1]], dtype=np.float64)
        m = r @ m
    if 'translation' in node:
        t = np.eye(4); t[:3, 3] = node['translation']
        m = t @ m
    return m


def mesh_world(g, binc):
    """Sahnedeki ilk mesh'i dunya uzayinda (pozisyon, indeks) olarak dondurur."""
    world = {}

    def walk(ni, parent):
        node = g['nodes'][ni]
        m = parent @ node_matrix(node)
        world[ni] = m
        for c in node.get('children', []):
            walk(c, m)

    for ni in g['scenes'][g.get('scene', 0)]['nodes']:
        walk(ni, np.eye(4))

    for ni, m in world.items():
        node = g['nodes'][ni]
        if 'mesh' not in node:
            continue
        prim = g['meshes'][node['mesh']]['primitives'][0]
        pos = accessor(g, binc, prim['attributes']['POSITION']).astype(np.float64)
        pos = (m[:3, :3] @ pos.T).T + m[:3, 3]
        idx = accessor(g, binc, prim['indices']).ravel().astype(np.int64)
        return pos, idx.reshape(-1, 3)

    raise RuntimeError('mesh bulunamadi')


def write_glb(path, pos, tri, nrm=None, col=None, material=None):
    """Float pozisyon/normal + ubyte renk iceren duz bir GLB yazar."""
    pos = np.ascontiguousarray(pos, dtype=np.float32)
    idx_dt = np.uint16 if pos.shape[0] < 65536 else np.uint32
    idx = np.ascontiguousarray(tri.ravel(), dtype=idx_dt)

    buf, views, accs, attrs = bytearray(), [], [], {}

    def add(arr, target, comp_type, typ, extra=None):
        while len(buf) % 4:
            buf.append(0)
        off = len(buf)
        raw = arr.tobytes()
        buf.extend(raw)
        views.append({'buffer': 0, 'byteOffset': off, 'byteLength': len(raw), 'target': target})
        a = {'bufferView': len(views) - 1, 'componentType': comp_type,
             'count': int(arr.shape[0]), 'type': typ}
        if extra:
            a.update(extra)
        accs.append(a)
        return len(accs) - 1

    attrs['POSITION'] = add(pos, 34962, 5126, 'VEC3',
                            {'min': pos.min(0).tolist(), 'max': pos.max(0).tolist()})
    if nrm is not None:
        attrs['NORMAL'] = add(np.ascontiguousarray(nrm, np.float32), 34962, 5126, 'VEC3')
    if col is not None:
        attrs['COLOR_0'] = add(np.ascontiguousarray(col, np.uint8), 34962, 5121, 'VEC3',
                               {'normalized': True})
    idx_acc = add(idx, 34963, 5123 if idx_dt == np.uint16 else 5125, 'SCALAR')

    # doubleSided: parcali kabuklarda ince aralikten ic yuzey gorunmesini onler
    mat = material or {
        'name': 'painted',
        'doubleSided': True,
        'pbrMetallicRoughness': {
            'baseColorFactor': [1, 1, 1, 1], 'metallicFactor': 0.0, 'roughnessFactor': 0.75}}

    g = {
        'asset': {'version': '2.0', 'generator': 'claude-glb-tool'},
        'scene': 0,
        'scenes': [{'nodes': [0]}],
        'nodes': [{'mesh': 0, 'name': 'character'}],
        'meshes': [{'primitives': [{'attributes': attrs, 'indices': idx_acc, 'material': 0}]}],
        'materials': [mat],
        'accessors': accs,
        'bufferViews': views,
        'buffers': [{'byteLength': len(buf)}],
    }

    js = json.dumps(g, separators=(',', ':')).encode('utf-8')
    js += b' ' * (-len(js) % 4)
    bn = bytes(buf) + b'\x00' * (-len(buf) % 4)

    total = 12 + 8 + len(js) + 8 + len(bn)
    out = struct.pack('<III', 0x46546C67, 2, total)
    out += struct.pack('<II', len(js), JSON_CHUNK) + js
    out += struct.pack('<II', len(bn), BIN_CHUNK) + bn
    open(path, 'wb').write(out)
    return total
