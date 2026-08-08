"""boy.glb'ye iskelet + skinning agirligi ekler ve yuruyus dongusu yazar."""
import sys
import numpy as np
from glb import read_glb, mesh_world
from meshutil import weld, fill_holes, vertex_normals, orient_consistent
from glbskin import write_skinned_glb, quat_x, quat_y, quat_z

# ---------------------------------------------------------------- yardimcilar
def smoothstep(x, a, b):
    """a'da 0, b'de 1 (a > b ise ters yonde azalir)."""
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def seg_dist(p, a, b):
    """Nokta bulutunun a-b dogru parcasina uzakligi."""
    ab = b - a
    denom = float(ab @ ab) or 1e-12
    t = np.clip(((p - a) @ ab) / denom, 0, 1)
    return np.linalg.norm(p - (a + t[:, None] * ab), axis=1)


def cluster_x(xs):
    """1B iki kumeye ayirip merkezlerini dondurur (basit 2-ortalama)."""
    lo, hi = xs.min(), xs.max()
    c = np.array([lo + (hi - lo) * 0.25, lo + (hi - lo) * 0.75])
    for _ in range(40):
        lbl = np.abs(xs[:, None] - c[None, :]).argmin(1)
        for k in (0, 1):
            if (lbl == k).any():
                c[k] = xs[lbl == k].mean()
    return float(min(c)), float(max(c))


# ---------------------------------------------------------------- geometri
def load(path):
    g, binc = read_glb(path)
    pos, tri = mesh_world(g, binc)
    pos, tri, _ = weld(pos, tri)
    tri, _, _ = orient_consistent(pos, tri)
    pos, tri, filled = fill_holes(pos, tri)
    tri, _, _ = orient_consistent(pos, tri)
    pos, tri, nrm = vertex_normals(pos, tri, crease_deg=50.0)
    print(f'  mesh hazir: {len(pos):,} vertex / {len(tri):,} ucgen ({filled} delik kapatildi)')
    return pos, tri, nrm


def landmarks(pos):
    lo, hi = pos.min(0), pos.max(0)
    h = hi[1] - lo[1]
    Y = lambda t: lo[1] + t * h

    feet = pos[(pos[:, 1] - lo[1]) / h < 0.12]
    leg_a, leg_b = cluster_x(feet[:, 0])
    body_x = (leg_a + leg_b) / 2
    foot_z = float(np.median(feet[:, 2]))

    ty = (pos[:, 1] - lo[1]) / h
    arm_band = pos[(ty > 0.30) & (ty < 0.40)]
    outer = arm_band[np.abs(arm_band[:, 0] - body_x) > 0.12 * (hi[0] - lo[0])]
    arm_a, arm_b = cluster_x(outer[:, 0]) if len(outer) > 20 else (leg_a - 0.08, leg_b + 0.08)
    # atki gibi asiri uzak parcalari kirp
    reach = 0.30 * (hi[0] - lo[0])
    arm_a = max(arm_a, body_x - reach)
    arm_b = min(arm_b, body_x + reach)

    L = dict(h=h, body_x=body_x, body_z=float(np.median(pos[:, 2])), foot_z=foot_z,
             leg_a=leg_a, leg_b=leg_b, arm_a=arm_a, arm_b=arm_b,
             y_ankle=Y(0.075), y_knee=Y(0.165), y_hip=Y(0.275), y_spine=Y(0.380),
             y_chest=Y(0.500), y_neck=Y(0.625), y_top=Y(0.960),
             y_shoulder=Y(0.575), y_elbow=Y(0.450), y_hand=Y(0.330))
    print('  isaret noktalari:')
    print(f'    govde x={body_x:+.3f}   bacaklar x={leg_a:+.3f} / {leg_b:+.3f}'
          f'   kollar x={arm_a:+.3f} / {arm_b:+.3f}')
    print(f'    kalca y={L["y_hip"]:+.3f}  omuz y={L["y_shoulder"]:+.3f}'
          f'  boyun y={L["y_neck"]:+.3f}  ayak z={foot_z:+.3f}')
    return L


# ---------------------------------------------------------------- iskelet
def build_skeleton(L):
    bx, bz = L['body_x'], L['body_z']
    P = lambda x, y, z=None: np.array([x, y, bz if z is None else z])

    # (isim, ebeveyn, eklem konumu, kemik ucu) -- uc sadece agirlik icin
    spec = [
        ('hips',      -1, P(bx, L['y_hip']),                 P(bx, L['y_spine'])),
        ('spine',      0, P(bx, L['y_spine']),               P(bx, L['y_chest'])),
        ('chest',      1, P(bx, L['y_chest']),               P(bx, L['y_neck'])),
        ('head',       2, P(bx, L['y_neck']),                P(bx, L['y_top'])),

        ('armA_up',    2, P(L['arm_a'], L['y_shoulder']),    P(L['arm_a'], L['y_elbow'])),
        ('armA_lo',    4, P(L['arm_a'], L['y_elbow']),       P(L['arm_a'], L['y_hand'])),
        ('armB_up',    2, P(L['arm_b'], L['y_shoulder']),    P(L['arm_b'], L['y_elbow'])),
        ('armB_lo',    6, P(L['arm_b'], L['y_elbow']),       P(L['arm_b'], L['y_hand'])),

        ('legA_th',    0, P(L['leg_a'], L['y_hip']),         P(L['leg_a'], L['y_knee'])),
        ('legA_sh',    8, P(L['leg_a'], L['y_knee']),        P(L['leg_a'], L['y_ankle'])),
        ('legA_ft',    9, P(L['leg_a'], L['y_ankle']),       P(L['leg_a'], L['y_ankle'], L['foot_z'] + 0.12)),
        ('legB_th',    0, P(L['leg_b'], L['y_hip']),         P(L['leg_b'], L['y_knee'])),
        ('legB_sh',   11, P(L['leg_b'], L['y_knee']),        P(L['leg_b'], L['y_ankle'])),
        ('legB_ft',   12, P(L['leg_b'], L['y_ankle']),       P(L['leg_b'], L['y_ankle'], L['foot_z'] + 0.12)),
    ]

    bones = []
    for i, (name, parent, head, tail) in enumerate(spec):
        local = head - (spec[parent][2] if parent >= 0 else np.zeros(3))
        bones.append({'name': name, 'parent': parent, 'local': local,
                      'global': head, 'head': head, 'tail': tail})
    return bones


# ---------------------------------------------------------------- agirliklar
def skin_weights(pos, bones, L, max_inf=4):
    """Kemik parcasina uzakligin tersiyle agirlik; bolge maskeleriyle sinirlanir.

    Maskeler kritik: maskesiz haliyle kol kemikleri govdeyi, bacak kemikleri
    sarkan atkiyi yakalayip modeli yirtiyor.
    """
    h, bx = L['h'], L['body_x']
    ty = (pos[:, 1] - pos[:, 1].min()) / h
    lat = pos[:, 0] - bx                      # gövde ekseninden yanal uzaklik

    idx = {b['name']: i for i, b in enumerate(bones)}
    mask = np.ones((len(pos), len(bones)))

    # kafa: boyun altinda etkisiz
    mask[:, idx['head']] = smoothstep(ty, 0.60, 0.68)

    for side, sgn, ax in (('A', -1.0, L['arm_a']), ('B', +1.0, L['arm_b'])):
        # kollar: dogru tarafta, govdeden yeterince disarida, omuz altinda
        m = (smoothstep(sgn * lat, 0.06 * h, 0.14 * h)
             * smoothstep(ty, 0.22, 0.30)
             * (1 - smoothstep(ty, 0.60, 0.70)))
        for b in (f'arm{side}_up', f'arm{side}_lo'):
            mask[:, idx[b]] = m

    for side, lx in (('A', L['leg_a']), ('B', L['leg_b'])):
        # bacaklar: sadece palto etegi altinda ve ilgili bacagin yakininda
        m = ((1 - smoothstep(ty, 0.24, 0.34))
             * (1 - smoothstep(np.abs(pos[:, 0] - lx), 0.09 * h, 0.16 * h)))
        for b in (f'leg{side}_th', f'leg{side}_sh', f'leg{side}_ft'):
            mask[:, idx[b]] = m

    # ters mesafe agirligi
    w = np.zeros((len(pos), len(bones)))
    for i, b in enumerate(bones):
        d = seg_dist(pos, b['head'], b['tail']) / h
        w[:, i] = mask[:, i] / (d ** 4 + 1e-4)

    # en guclu max_inf kemigi tut
    keep = np.argsort(-w, axis=1)[:, :max_inf]
    jw = np.take_along_axis(w, keep, axis=1)
    s = jw.sum(1, keepdims=True)
    jw = np.where(s > 0, jw / np.where(s == 0, 1, s), 0.0)
    jw[s[:, 0] == 0, 0] = 1.0                 # guvenlik: koke bagla
    ji = np.where(s > 0, keep, 0)

    dominant = np.bincount(ji[np.arange(len(pos)), jw.argmax(1)], minlength=len(bones))
    print('  baskin kemik dagilimi:')
    for i, b in enumerate(bones):
        print(f'    {b["name"]:<9} {dominant[i]:5d}')
    return ji.astype(np.uint8), jw.astype(np.float32)


# ---------------------------------------------------------------- yuruyus
# Bir tam dongu: her bacak bir adim atar. Aci degerleri "one dogru pozitif".
PHASE = np.array([0.0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1.0])
THIGH = np.array([ 22,  12,   0,  -14, -22,   -6,  12,   20,  22], float)   # one/arkaya salinim
SHIN  = np.array([  3,   6,   8,    6,  18,   34,  28,   12,   3], float)   # diz bukulmesi (hep geriye)
FOOT  = np.array([-5,  -2,   0,    3,   6,    4,  -4,   -6,  -5], float)   # ayak bilegi


def roll(a, frac):
    """Diziyi dongusel olarak frac kadar kaydirir (ilk == son varsayimiyla)."""
    n = len(a) - 1
    k = int(round(frac * n))
    return np.concatenate([np.roll(a[:-1], -k), [np.roll(a[:-1], -k)[0]]])


def walk_clip(bones, L, duration=1.1):
    idx = {b['name']: i for i, b in enumerate(bones)}
    t = PHASE * duration
    rot, trans = {}, {}

    for side, ph in (('A', 0.0), ('B', 0.5)):
        th, sh, ft = roll(THIGH, ph), roll(SHIN, ph), roll(FOOT, ph)
        # +X donusu uzvu geriye sallar -> one dogru olan aci negatiflenir
        rot[idx[f'leg{side}_th']] = quat_x(-th)
        rot[idx[f'leg{side}_sh']] = quat_x(sh)
        rot[idx[f'leg{side}_ft']] = quat_x(ft)
        # kollar karsit fazda (bacak one giderken kol geriye)
        rot[idx[f'arm{side}_up']] = quat_x(th * 0.75)
        rot[idx[f'arm{side}_lo']] = quat_x(-np.abs(th) * 0.20 - 8)

    ph2 = 2 * np.pi * PHASE
    # kalca: adim basi bir kez alcalip yukselir (cift frekans) + hafif salinim
    bob = -0.012 * L['h'] * np.cos(2 * ph2)
    base = bones[idx['hips']]['local']
    trans[idx['hips']] = np.stack([np.full_like(bob, base[0]),
                                   base[1] + bob,
                                   np.full_like(bob, base[2])], axis=1)
    rot[idx['hips']] = _mul(quat_y(3.5 * np.sin(ph2)), quat_z(2.0 * np.sin(ph2)))
    # gövde hafif one egik (yuruyus durusu) + kalcanin tersine donus
    rot[idx['spine']] = _mul(quat_x(np.full_like(ph2, 3.0)), quat_y(-2.5 * np.sin(ph2)))
    rot[idx['chest']] = quat_y(-2.0 * np.sin(ph2))
    rot[idx['head']] = _mul(quat_x(np.full_like(ph2, -2.0)), quat_y(1.5 * np.sin(ph2)))
    return {'name': 'walk', 'times': t, 'rot': rot, 'trans': trans}


def _mul(q1, q2):
    """Kuaterniyon carpimi (x,y,z,w), dizi destekli."""
    x1, y1, z1, w1 = q1[..., 0], q1[..., 1], q1[..., 2], q1[..., 3]
    x2, y2, z2, w2 = q2[..., 0], q2[..., 1], q2[..., 2], q2[..., 3]
    return np.stack([
        w1 * x2 + x1 * w2 + y1 * z2 - z1 * y2,
        w1 * y2 - x1 * z2 + y1 * w2 + z1 * x2,
        w1 * z2 + x1 * y2 - y1 * x2 + z1 * w2,
        w1 * w2 - x1 * x2 - y1 * y2 - z1 * z2], axis=-1)


# ---------------------------------------------------------------- main
if __name__ == '__main__':
    d = sys.argv[1]
    print('[boy] rig')
    pos, tri, nrm = load(f'{d}\\boy.glb')
    L = landmarks(pos)
    bones = build_skeleton(L)
    ji, jw = skin_weights(pos, bones, L)
    clip = walk_clip(bones, L)
    out = f'{d}\\boy_walk.glb'
    size = write_skinned_glb(out, pos, tri, nrm, None, ji, jw, bones, [clip])
    print(f'  yazildi -> {out}  ({size:,} bayt, {len(bones)} kemik, '
          f'{len(clip["times"])} keyframe)')
