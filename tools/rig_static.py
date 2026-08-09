"""boy.glb / girl.glb icin iskelet + skinning agirligi uretir (animasyon yok).

Sahne kafayi ve govdeyi kemikten dondurecek; bu yuzden klip gerekmiyor,
sadece 'head' ve 'spine' eklemlerinin dogru agirliklanmasi yeterli.
"""
import sys
import numpy as np
from glb import read_glb, mesh_world
from meshutil import weld, fill_holes, vertex_normals, orient_consistent
from glbskin import write_skinned_glb
from rig import landmarks, build_skeleton, skin_weights


def prepare(path):
    g, binc = read_glb(path)
    pos, tri = mesh_world(g, binc)
    pos, tri, _ = weld(pos, tri)
    tri, _, _ = orient_consistent(pos, tri)
    pos, tri, filled = fill_holes(pos, tri)
    tri, _, _ = orient_consistent(pos, tri)
    pos, tri, nrm = vertex_normals(pos, tri, crease_deg=50.0)
    return pos, tri, nrm, filled


def run(src, dst, name):
    print(f'\n[{name}]')
    pos, tri, nrm, filled = prepare(src)
    print(f'  {len(pos):,} vertex / {len(tri):,} ucgen ({filled} delik kapatildi)')

    L = landmarks(pos)
    bones = build_skeleton(L)
    ji, jw = skin_weights(pos, bones, L)

    size = write_skinned_glb(dst, pos, tri, nrm, None, ji, jw, bones, [])
    names = [b['name'] for b in bones]
    print(f'  yazildi -> {dst}  ({size:,} bayt)')
    print(f'  kemikler: {", ".join(names)}')

    lo, hi = pos.min(0), pos.max(0)
    print(f'  bbox y {lo[1]:.3f} -> {hi[1]:.3f}   yukseklik {hi[1]-lo[1]:.3f}')


if __name__ == '__main__':
    src_dir, out_dir = sys.argv[1], sys.argv[2]
    for n in ('boy', 'girl'):
        run(f'{src_dir}\\{n}.glb', f'{out_dir}\\{n}_rigged.glb', n)
