"""Weld / delik bulma / delik doldurma / normal hesaplama."""
import numpy as np


def weld(pos, tri, tol=1e-6):
    q = np.round(pos / tol).astype(np.int64)
    _, first, inv = np.unique(q, axis=0, return_index=True, return_inverse=True)
    return pos[first].copy(), inv[tri], inv


def boundary_loops(tri):
    """Kapali sinir dongulerini yonlu kenarlardan zincirler."""
    e = np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]])
    key = np.sort(e, axis=1)
    uniq, counts = np.unique(key, axis=0, return_counts=True)
    bset = {tuple(x) for x in uniq[counts == 1]}
    if not bset:
        return []

    nxt = {}
    for a, b in e:
        if (min(a, b), max(a, b)) in bset:
            nxt[int(a)] = int(b)

    loops, seen = [], set()
    for start in nxt:
        if start in seen:
            continue
        loop, cur = [], start
        while cur in nxt and cur not in seen:
            seen.add(cur)
            loop.append(cur)
            cur = nxt[cur]
        if len(loop) >= 3 and cur == start:
            loops.append(loop)
    return loops


def orient_consistent(pos, tri):
    """Ucgen winding'ini baglantili bilesen bazinda tutarli hale getirir.

    Once paylasilan kenarlar uzerinden BFS ile her bileseni kendi icinde
    tutarli kilar, sonra isaretli hacme bakip bileseni disa donuk cevirir.
    Ters donmus yuzeyler (backface olarak kirmizi/siyah gorunen lekeler) boyle temizlenir.
    """
    tri = tri.copy()
    nf = len(tri)

    edge_faces = {}
    for f, (a, b, c) in enumerate(tri):
        for u, v in ((a, b), (b, c), (c, a)):
            edge_faces.setdefault((min(u, v), max(u, v)), []).append(f)

    def directed(f):
        a, b, c = tri[f]
        return {(a, b), (b, c), (c, a)}

    visited = np.zeros(nf, dtype=bool)
    flipped = 0
    components = []

    for seed in range(nf):
        if visited[seed]:
            continue
        visited[seed] = True
        comp, stack = [seed], [seed]
        while stack:
            f = stack.pop()
            fd = directed(f)
            a, b, c = tri[f]
            for u, v in ((a, b), (b, c), (c, a)):
                for g in edge_faces.get((min(u, v), max(u, v)), ()):
                    if g == f or visited[g]:
                        continue
                    # ayni yonlu kenar iki yuzde de varsa komsu ters donmus demektir
                    if directed(g) & fd:
                        tri[g] = tri[g][::-1]
                        flipped += 1
                    visited[g] = True
                    comp.append(g)
                    stack.append(g)
        components.append(comp)

    # her bileseni disa donuk yap (isaretli hacim pozitif olmali)
    for comp in components:
        t = tri[comp]
        v0, v1, v2 = pos[t[:, 0]], pos[t[:, 1]], pos[t[:, 2]]
        vol = np.einsum('ij,ij->i', v0, np.cross(v1, v2)).sum() / 6.0
        if vol < 0:
            tri[comp] = tri[comp][:, ::-1]
            flipped += len(comp)

    return tri, flipped, len(components)


def fill_holes(pos, tri, max_verts=200, dome=0.35):
    """Her sinir dongusunu merkez vertexli ucgen yelpazesiyle kapatir.

    Yonlu kenar (a->b) tek ucgene aitse, yama ucgeni (b, a, merkez) olmali;
    boylece winding komsu yuzeyle tutarli kalir.

    `dome` > 0 ise merkez vertex dongunun disa bakan normali boyunca disari
    itilir, yani duz bir kapak yerine hafif kubbe olusur ve yuzey egrisine
    daha iyi oturur.
    """
    loops = boundary_loops(tri)
    if not loops:
        return pos, tri, 0

    mesh_center = pos.mean(0)
    new_pos, new_tri, filled = [pos], [tri], 0
    base = len(pos)

    for loop in loops:
        if len(loop) > max_verts:
            continue
        ring = pos[loop]
        center = ring.mean(0)

        if dome > 0:
            # Newell yontemiyle dongu duzleminin normali
            nrm = np.cross(ring - center, np.roll(ring, -1, axis=0) - center).sum(0)
            ln = np.linalg.norm(nrm)
            if ln > 1e-12:
                nrm /= ln
                if np.dot(nrm, center - mesh_center) < 0:
                    nrm = -nrm
                radius = np.linalg.norm(ring - center, axis=1).mean()
                center = center + nrm * radius * dome

        ci = base + len(new_pos) - 1
        new_pos.append(center[None, :])
        fan = [(loop[(i + 1) % len(loop)], loop[i], ci) for i in range(len(loop))]
        new_tri.append(np.array(fan, dtype=tri.dtype))
        filled += 1

    return np.vstack(new_pos), np.vstack(new_tri), filled


def vertex_normals(pos, tri, crease_deg=50.0):
    """Alan agirlikli yumusak normal; crease acisini asan kenarlarda vertex bolunur.

    Duz (faceted) gorunumu yok eder ama keskin kenarlari korur.
    Dondurulen (pos, tri, nrm) yeni bir vertex duzenine sahiptir.
    """
    v0, v1, v2 = pos[tri[:, 0]], pos[tri[:, 1]], pos[tri[:, 2]]
    fn = np.cross(v1 - v0, v2 - v0)
    area = np.linalg.norm(fn, axis=1, keepdims=True)
    unit = fn / np.where(area == 0, 1, area)

    # her (vertex, ucgen) cifti icin corner listesi
    corners = np.repeat(np.arange(len(tri)), 3)
    vids = tri.ravel()
    order = np.argsort(vids, kind='stable')
    vids_s, corners_s = vids[order], corners[order]
    starts = np.searchsorted(vids_s, np.arange(len(pos)))
    ends = np.searchsorted(vids_s, np.arange(len(pos)), side='right')

    cos_thr = np.cos(np.radians(crease_deg))
    out_pos, out_nrm = [], []
    remap = {}   # (vertex, ucgen) -> yeni indeks

    for v in range(len(pos)):
        faces = corners_s[starts[v]:ends[v]]
        if len(faces) == 0:
            continue
        groups = []   # her grup: (temsili normal, [ucgenler])
        for f in faces:
            n = unit[f]
            for gi, (gn, gf) in enumerate(groups):
                if float(np.dot(gn, n)) >= cos_thr:
                    gf.append(f)
                    groups[gi] = (gn, gf)
                    break
            else:
                groups.append((n, [f]))

        for gn, gf in groups:
            acc = (unit[gf] * area[gf]).sum(0)
            ln = np.linalg.norm(acc)
            nrm = acc / ln if ln > 0 else gn
            idx = len(out_pos)
            out_pos.append(pos[v])
            out_nrm.append(nrm)
            for f in gf:
                remap[(v, int(f))] = idx

    new_tri = np.empty_like(tri)
    for f in range(len(tri)):
        for k in range(3):
            new_tri[f, k] = remap[(int(tri[f, k]), f)]

    return np.array(out_pos), new_tri, np.array(out_nrm)
