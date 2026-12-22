#!/usr/bin/env python3
"""
Painted sheet -> rigged 3D fighter.

Takes a turnaround painting (front view on the left half, back view on the right half,
A-pose, flat light, plain light background) plus a small JSON file of joint positions and writes
a skinned mesh whose texture IS the painting:

  <out>/<id>.bin   vertices, normals, uvs, bone indices/weights, triangles
  <out>/<id>.json  layout of the .bin, skeleton, scale
  <out>/<id>.webp  texture atlas (front | back)

How it works
  1. cut the figure out of the background, drop the painted outer ink line
  2. inflate the silhouette into a body (Poisson height field), thinner through the chest,
     rounder at the head, with real boots that point forward
  3. bind every vertex to the bones it lies on, blending only across real joints

usage: build_model.py sheet.png joints.json outdir [--debug dbg.png]
"""
import sys, json, os, argparse
import numpy as np, cv2
from scipy import ndimage as ndi
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import cg
from skimage import measure

BONES = ["hips", "spine", "chest", "neck", "head",
         "armR", "foreR", "handR", "armL", "foreL", "handL",
         "thighR", "shinR", "footR", "thighL", "shinL", "footL"]
PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15]
B = {n: i for i, n in enumerate(BONES)}


def cutout(img):
    """Foreground mask of one view. Background is the pale, colourless area touching the border."""
    lab = cv2.cvtColor(img.astype(np.float32) / 255, cv2.COLOR_RGB2LAB)
    h, w = lab.shape[:2]
    border = np.concatenate([lab[:8].reshape(-1, 3), lab[:, :6].reshape(-1, 3), lab[:, -6:].reshape(-1, 3)])
    bg = np.median(border, 0)
    chroma = np.hypot(lab[..., 1] - bg[1], lab[..., 2] - bg[2])
    close = np.sqrt(((lab - bg) ** 2).sum(-1)) < 7
    shadow = (chroma < 5.5) & (lab[..., 0] > bg[0] * 0.52) & (np.arange(h)[:, None] > h * 0.80)
    cand = close | shadow
    lbl, _ = ndi.label(cand)
    edge = np.unique(np.concatenate([lbl[0], lbl[-1], lbl[:, 0], lbl[:, -1]]))
    back = np.isin(lbl, edge[edge > 0])
    # background trapped between limbs (e.g. arm and hip): big pale pockets that match the backdrop closely
    for i, s in enumerate(ndi.sum(np.ones_like(lbl), lbl, np.arange(lbl.max() + 1))):
        if i and s > 500 and not back[lbl == i].any():
            m = lbl == i
            if np.median(np.sqrt(((lab[m] - bg) ** 2).sum(-1))) < 3.0:
                back |= m
    fg = ~back
    fg = ndi.binary_opening(fg, iterations=1)
    lbl, n = ndi.label(fg)
    sizes = ndi.sum(fg, lbl, np.arange(n + 1))
    fg = lbl == int(np.argmax(sizes))
    return ndi.binary_fill_holes(fg) & ~(back & (ndi.distance_transform_edt(back) > 3))


def bleed(img, mask, ring):
    """
    Texture clean-up. Near the outline the surface turns away from the painter, so anything drawn there would
    smear across the side of the body. Fade the painting into a line-free version of its own colours at the edge,
    and extend that colour outward so nothing of the backdrop can leak in.
    """
    d = ndi.distance_transform_edt(mask)
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13))
    src = img.copy(); src[~mask] = 0
    clean = cv2.morphologyEx(src, cv2.MORPH_CLOSE, k)            # dark thin lines vanish, flat colour stays
    clean = cv2.medianBlur(clean, 9)
    idx = ndi.distance_transform_edt(~(d > ring + 3), return_distances=False, return_indices=True)
    side = cv2.GaussianBlur(clean[idx[0], idx[1]], (0, 0), 2.2).astype(np.float32)
    local = ndi.grey_dilation(d, size=(31, 31))                  # half width of the limb we are on
    lo = ring + 1.5
    hi = ring + 1.5 + np.clip(0.26 * local, 4, 15)
    t = np.clip((d - lo) / (hi - lo), 0, 1)[..., None]; t = t * t * (3 - 2 * t)
    return side, t


def inflate(mask):
    """Height field with circular cross sections: solve -lap(u)=4, u=0 on the outline, h=sqrt(u/2)."""
    h, w = mask.shape
    idx = -np.ones(mask.shape, int)
    ys, xs = np.nonzero(mask)
    idx[ys, xs] = np.arange(len(ys))
    n = len(ys)
    rows, cols, vals = [np.arange(n)], [np.arange(n)], [np.full(n, 4.0)]
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        yy, xx = np.clip(ys + dy, 0, h - 1), np.clip(xs + dx, 0, w - 1)
        j = idx[yy, xx]
        ok = j >= 0
        rows.append(np.arange(n)[ok]); cols.append(j[ok]); vals.append(np.full(ok.sum(), -1.0))
    A = coo_matrix((np.concatenate(vals), (np.concatenate(rows), np.concatenate(cols))), shape=(n, n)).tocsr()
    d = ndi.distance_transform_edt(mask)[ys, xs]
    u, _ = cg(A, np.full(n, 4.0), x0=d * d, rtol=1e-4, maxiter=900)
    out = np.zeros(mask.shape)
    out[ys, xs] = np.sqrt(np.maximum(u, 0) / 2)
    return out


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a + 1e-9), 0, 1)
    return t * t * (3 - 2 * t)


def seg(p, a, b):
    """distance to segment ab and parameter along it"""
    a, b = np.asarray(a, float), np.asarray(b, float)
    ab = b - a
    t = ((p - a) @ ab) / (ab @ ab + 1e-9)
    q = a + np.clip(t, 0, 1)[:, None] * ab
    return np.linalg.norm(p - q, axis=1), t


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("sheet"); ap.add_argument("joints"); ap.add_argument("out")
    ap.add_argument("--debug"); ap.add_argument("--step", type=float, default=9.0)
    ap.add_argument("--tex", type=int, default=1024)
    a = ap.parse_args()
    cfg = json.load(open(a.joints))
    J = {k: np.array(v, float) for k, v in cfg["joints"].items()}
    sheet = cv2.cvtColor(cv2.imread(a.sheet), cv2.COLOR_BGR2RGB)
    H, W = sheet.shape[:2]
    split = cfg.get("split", W // 2)
    front, back = sheet[:, :split], sheet[:, split:]
    mf, mb = cutout(front), cutout(back)
    ring = cfg.get("ring", 5)
    for x0_, y0_, x1_, y1_ in cfg.get("cuts", []):
        m_ = mf.astype(np.uint8).copy(); cv2.line(m_, (int(x0_), int(y0_)), (int(x1_), int(y1_)), 0, cfg.get("cutWidth", 5)); mf = m_ > 0

    # the back view shows the figure from behind: flip it so left/right line up with the front view
    back = back[:, ::-1]; mb = mb[:, ::-1]

    def box(m):
        y, x = np.nonzero(m); return x.min(), x.max(), y.min(), y.max()
    fx0, fx1, fy0, fy1 = box(mf); bx0, bx1, by0, by1 = box(mb)
    # row-wise warp of the back view onto the front silhouette, so sleeves meet sleeves
    M = cv2.getAffineTransform(np.float32([[bx0, by0], [bx1, by0], [bx0, by1]]), np.float32([[fx0, fy0], [fx1, fy0], [fx0, fy1]]))
    size = (front.shape[1], front.shape[0])
    back_w = cv2.warpAffine(back, M, size, flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    mb_w = cv2.warpAffine(mb.astype(np.uint8), M, size, flags=cv2.INTER_NEAREST) > 0

    side_f, mix_f = bleed(front, mf, ring)
    side_b, mix_b = bleed(back_w, mb_w, ring)

    shared = 0.5 * (side_f + side_b)
    far = ndi.distance_transform_edt(mf)[..., None]
    s_t = np.clip((far - ring - 6) / 16, 0, 1)
    rowy = np.arange(H, dtype=float)[:, None, None]
    chin_y = J["head"][1]
    headpix = (1 - smooth(chin_y - 4, chin_y + 14, rowy)) * np.ones((1, front.shape[1], 1))
    hw_ = ndi.grey_dilation(far[..., 0], size=(61, 61))[..., None]
    t_head = np.clip((far - ring - 1.5) / (0.30 * hw_ + 1e-6), 0, 1); t_head = t_head * t_head * (3 - 2 * t_head)
    def paint(img, side, t, is_front):
        edge = shared * (1 - s_t) + side * s_t
        if is_front:
            # beside the face use the back of the head (hair), but below the ears the back view shows the collar: keep the cheek
            top_y = J["top"][1]; jaw = smooth(top_y + (chin_y - top_y) * .50, top_y + (chin_y - top_y) * .74, rowy)
            edge = edge * (1 - headpix) + (side_b * (1 - jaw) + side_f * jaw) * headpix
            t = t * (1 - headpix) + np.minimum(t, t_head) * headpix
        return np.clip(edge * (1 - t) + img.astype(np.float32) * t, 0, 255)
    tex_f = paint(front, side_f, mix_f, True)
    tex_b = paint(back_w, side_b, mix_b, False)
    armpix = np.zeros(mf.shape, np.float32)
    gy_, gx_ = np.mgrid[0:H, 0:front.shape[1]]
    grid = np.c_[gx_.ravel(), gy_.ravel()].astype(float)
    wS = np.linalg.norm(J["shoulderR"] - J["shoulderL"])
    for S, sg in (("R", -1), ("L", 1)):
        d1, t1 = seg(grid, J["shoulder" + S], J["elbow" + S]); d2, _ = seg(grid, J["elbow" + S], J["hand" + S])
        rad = 0.55 * np.linalg.norm(J["shoulder" + S] - J["elbow" + S])
        w = smooth(1.0, 0.72, np.minimum(d1, d2) / rad) * np.maximum(smooth(0.15, 0.45, t1), (d2 < d1) * 1.0) * ((grid[:, 0] - J["hips"][0]) * sg > 0.38 * wS)
        armpix = np.maximum(armpix, w.reshape(mf.shape).astype(np.float32))
    armpix = cv2.GaussianBlur(armpix, (0, 0), 4)[..., None]
    if cfg.get("armsFromFront", True): tex_b = tex_b * (1 - armpix) + tex_f * armpix
    tex_f, tex_b = tex_f.astype(np.uint8), tex_b.astype(np.uint8)

    # geometry works on the silhouette without its painted outline
    body = ndi.binary_erosion(mf, iterations=max(1, ring - 1))
    lbl, n = ndi.label(body)
    if n > 1:
        body = lbl == 1 + int(np.argmax(ndi.sum(body, lbl, np.arange(1, n + 1))))
    k = 2
    small = body[::k, ::k]
    hf = cv2.resize(inflate(small).astype(np.float32) * k, size, interpolation=cv2.INTER_LINEAR)
    hf = cv2.GaussianBlur(hf, (0, 0), 2.0) * body

    # ---- triangulate: outline points + a hex grid inside ----
    step = a.step
    contour = max(measure.find_contours(cv2.GaussianBlur(body.astype(np.float32), (0, 0), 1.6), 0.5), key=len)[:, ::-1]
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(contour, axis=0), axis=1))]
    m = int(s[-1] / (step * 0.8))
    u = np.linspace(0, s[-1], m, endpoint=False)
    rim = np.c_[np.interp(u, s, contour[:, 0]), np.interp(u, s, contour[:, 1])]
    dist = ndi.distance_transform_edt(body)
    gy = np.arange(fy0, fy1, step * 0.866)
    pts = []
    for r, y in enumerate(gy):
        xs = np.arange(fx0 + (r % 2) * step / 2, fx1, step)
        pts.append(np.c_[xs, np.full(len(xs), y)])
    pts = np.concatenate(pts)
    dd = dist[np.clip(pts[:, 1].astype(int), 0, H - 1), np.clip(pts[:, 0].astype(int), 0, size[0] - 1)]
    pts = pts[dd > step * 0.55]
    # an extra ring close to the edge keeps the rounded side smooth
    nrm = np.roll(rim, -1, 0) - np.roll(rim, 1, 0)
    nrm = np.c_[-nrm[:, 1], nrm[:, 0]]; nrm /= np.linalg.norm(nrm, axis=1, keepdims=True) + 1e-9
    test = rim + nrm * 3
    inside = body[np.clip(test[:, 1].astype(int), 0, H - 1), np.clip(test[:, 0].astype(int), 0, size[0] - 1)]
    if inside.mean() < 0.5: nrm = -nrm
    near = rim + nrm * 2.6
    P = np.concatenate([rim, near, pts])
    from scipy.spatial import Delaunay
    tri = Delaunay(P).simplices
    c = P[tri].mean(1)
    fat = ndi.binary_dilation(body, iterations=2)
    ok = fat[np.clip(c[:, 1].astype(int), 0, H - 1), np.clip(c[:, 0].astype(int), 0, size[0] - 1)]
    e = np.stack([np.linalg.norm(P[tri[:, i]] - P[tri[:, (i + 1) % 3]], axis=1) for i in range(3)], 1).max(1)
    tri = tri[ok & (e < step * 3.2)]
    e1, e2 = P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]]
    ar = e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]
    tri[ar < 0] = tri[ar < 0][:, ::-1]
    nR = len(rim); nP = len(P)

    hh = ndi.map_coordinates(hf, [P[:, 1], P[:, 0]], order=1, mode="nearest")
    hh[:nR] = 0

    # ---- body shaping: how deep is each part compared with its width ----
    D = {"head": 1.22, "neck": 1.0, "chest": 0.70, "spine": 0.66, "hips": 0.80, "arm": 1.0, "leg": 1.04}
    D.update(cfg.get("depth", {}))
    y, x = P[:, 1], P[:, 0]
    trunk = np.full(nP, D["leg"])
    trunk = np.where(y < J["hips"][1] + 0.35 * (J["kneeR"][1] - J["hips"][1]), D["leg"] + (D["hips"] - D["leg"]) * (1 - smooth(J["hips"][1], J["hips"][1] + 0.35 * (J["kneeR"][1] - J["hips"][1]), y)), trunk)
    trunk = np.where(y < J["hips"][1], D["hips"] + (D["spine"] - D["hips"]) * (1 - smooth(J["spine"][1], J["hips"][1], y)), trunk)
    trunk = np.where(y < J["spine"][1], D["spine"] + (D["chest"] - D["spine"]) * (1 - smooth(J["chest"][1], J["spine"][1], y)), trunk)
    trunk = np.where(y < J["chest"][1], D["chest"], trunk)
    trunk = np.where(y < J["neck"][1], D["neck"] + (D["head"] - D["neck"]) * (1 - smooth(J["head"][1] - 8, J["neck"][1], y)), trunk)
    armw = np.zeros(nP)
    for S in "RL":
        d1, t1 = seg(P, J["shoulder" + S], J["elbow" + S]); d2, t2 = seg(P, J["elbow" + S], J["hand" + S])
        rad = 0.5 * np.linalg.norm(J["shoulder" + S] - J["elbow" + S])
        w1 = np.clip(1 - np.minimum(d1, d2) / rad, 0, 1) * smooth(0.0, 0.45, np.maximum(t1, t2 * 2))
        armw = np.maximum(armw, np.clip(w1 * 1.6, 0, 1))
    k_d = trunk * (1 - armw) + D["arm"] * armw
    zf, zb = hh * k_d, -hh * k_d

    # posture: chest slightly forward, seat slightly back, so the profile is not a plank
    sh = 0.5 * np.linalg.norm(J["shoulderR"] - J["shoulderL"])
    pos = cfg.get("posture", {})
    bulge = pos.get("chest", 0.10) * sh * np.exp(-((y - (J["chest"][1] + 0.35 * (J["spine"][1] - J["chest"][1]))) / (0.42 * sh + 30)) ** 2)
    belly = pos.get("belly", 0.0) * sh * np.exp(-((y - J["spine"][1]) / (0.45 * sh + 30)) ** 2)
    seat = pos.get("seat", 0.16) * sh * np.exp(-((y - (J["hips"][1] + 14)) / (0.34 * sh + 24)) ** 2)
    core = np.clip(hh / (0.55 * sh), 0, 1) * (1 - armw)
    zf = zf + (bulge + belly) * core
    zb = zb - seat * core

    hc_ = J["top"] * 0.46 + J["head"] * 0.54
    row = np.nonzero(body[int(hc_[1])])[0]
    hx_, hr_ = 0.5 * (row.min() + row.max()), 0.5 * (row.max() - row.min())
    hry = 0.56 * (J["head"][1] - J["top"][1])
    e2_ = np.clip(1 - ((x - hx_) / (hr_ * 1.0)) ** 2 - ((y - hc_[1]) / hry) ** 2, 0, 1) * (y < J["neck"][1])
    ball = np.sqrt(e2_) * hr_
    keep_edge = np.clip(hh / (0.35 * hr_), 0, 1) ** 0.5
    zf = np.maximum(zf, ball * D.get("headFront", 0.98) * keep_edge); zb = np.minimum(zb, -ball * D.get("headBack", 1.12) * keep_edge)

    # boots: push the front of each foot forward, the heel a little back
    for S in "RL":
        an, toe = J["ankle" + S], J["toe" + S]
        sel = (y > an[1] - 6) & (np.abs(x - toe[0]) < 1.4 * abs(toe[1] - an[1]) + 40) & ((x < J["hips"][0]) == (toe[0] < J["hips"][0]))
        if not sel.any(): continue
        half = 0.5 * (x[sel].max() - x[sel].min()) + 1e-6
        L = cfg.get("foot", 1.18) * 2 * half
        t = smooth(an[1] - 4, an[1] + 0.62 * (toe[1] - an[1]), y[sel])
        cx = np.clip((x[sel] - 0.5 * (x[sel].max() + x[sel].min())) / half, -1, 1)
        dome = np.maximum(0, 1 - np.abs(cx) ** 4) ** 0.5
        inner = np.clip(hh[sel] / (0.22 * half), 0, 1) ** 0.5
        zf[sel] += (L * 0.62) * t * dome * inner
        zb[sel] -= (L * 0.12) * t * dome * inner

    head_shift = pos.get("head", 0.10) * sh * (1 - smooth(J["head"][1], J["neck"][1] + 20, y)) * (1 - armw)
    zf += head_shift; zb += head_shift
    zr = head_shift

    # ---- assemble: front sheet, back sheet, welded along the outline ----
    px = np.concatenate([P, P[nR:]])
    pz = np.concatenate([np.where(np.arange(nP) < nR, zr, zf), zb[nR:]])
    remap = np.r_[np.arange(nR), np.arange(nP, nP + nP - nR)]
    F = np.concatenate([tri[:, ::-1], remap[tri]])
    V = np.c_[px[:, 0], px[:, 1], pz]
    for _ in range(2):                                    # light Laplacian pass on depth only
        acc = np.zeros(len(V)); cnt = np.zeros(len(V))
        for i in range(3):
            np.add.at(acc, F[:, i], V[F[:, (i + 1) % 3], 2]); np.add.at(cnt, F[:, i], 1)
        V[:, 2] = 0.55 * V[:, 2] + 0.45 * acc / np.maximum(cnt, 1)

    # to metres: feet on the ground, centred on the hips, y up
    ground = max(J["toeR"][1], J["toeL"][1]) if cfg.get("groundToes") else P[:, 1].max()
    height_px = ground - fy0
    sc = cfg.get("height", 1.75) / height_px
    cx0 = J["hips"][0]
    to = lambda q: np.array([(q[0] - cx0) * sc, (ground - q[1]) * sc, 0.0])
    X = np.c_[(V[:, 0] - cx0) * sc, (ground - V[:, 1]) * sc, V[:, 2] * sc]
    n_ = np.cross(X[F[:, 1]] - X[F[:, 0]], X[F[:, 2]] - X[F[:, 0]])
    if (n_[: len(tri), 2]).mean() < 0:
        F = F[:, ::-1]; n_ = -n_
    N = np.zeros_like(X)
    for i in range(3): np.add.at(N, F[:, i], n_)
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12

    # ---- skin weights ----
    seg_of = {
        "hips": (J["hips"], J["hips"] + 0.55 * (J["spine"] - J["hips"])), "spine": (J["spine"], J["chest"]),
        "chest": (J["chest"], J["neck"]), "neck": (J["neck"], J["head"]), "head": (J["head"], J["top"]),
        "armR": (J["shoulderR"], J["elbowR"]), "foreR": (J["elbowR"], J["wristR"]), "handR": (J["wristR"], J["handR"]),
        "armL": (J["shoulderL"], J["elbowL"]), "foreL": (J["elbowL"], J["wristL"]), "handL": (J["wristL"], J["handL"]),
        "thighR": (J["hipR"], J["kneeR"]), "shinR": (J["kneeR"], J["ankleR"]), "footR": (J["ankleR"], J["toeR"]),
        "thighL": (J["hipL"], J["kneeL"]), "shinL": (J["kneeL"], J["ankleL"]), "footL": (J["ankleL"], J["toeL"])}
    p2 = px
    nv = len(p2)
    Wt = np.zeros((nv, len(BONES)))
    shoulder_w = np.linalg.norm(J["shoulderR"] - J["shoulderL"])
    # Where does a limb begin? Find the armpit and the crotch (the backdrop pixel that pokes furthest in between two
    # limbs), cut the silhouette from there across the joint, and blend a little to both sides of the cut.
    by, bx = np.nonzero(~mf)
    bgp = np.c_[bx, by].astype(float)
    def notch(o, u, v):                                  # deepest backdrop point inside the wedge o->u, o->v
        w = bgp - o
        den = u[0] * v[1] - u[1] * v[0]
        s_ = (w[:, 0] * v[1] - w[:, 1] * v[0]) / den; t_ = (u[0] * w[:, 1] - u[1] * w[:, 0]) / den
        k_ = (s_ > 0.02) & (t_ > 0.02)
        return bgp[k_][np.argmin((w[k_] ** 2).sum(1))]
    def far_side(o, d):                                  # walk to the outline
        d = d / np.linalg.norm(d); q = o.copy()
        for _ in range(400):
            n2 = q + d * 2
            if not (0 <= n2[1] < H and 0 <= n2[0] < size[0]) or not mf[int(n2[1]), int(n2[0])]: break
            q = n2
        return q + d * 6
    crotch = notch(J["hips"], J["ankleR"] - J["hips"], J["ankleL"] - J["hips"])
    limb = {}
    for S in "RL":
        sh_, el_, hp_ = J["shoulder" + S], J["elbow" + S], J["hip" + S]
        pit = notch(sh_, el_ - sh_, hp_ - sh_)
        up = sh_ - pit; up = up / np.linalg.norm(up) + 0.35 * np.array([0, -1.0])
        hip_out = np.array([hp_[0] - J["hips"][0], -0.55 * abs(hp_[0] - J["hips"][0])])
        for nm, c0, c1, inside_pt, zone in (("arm" + S, pit, far_side(sh_, up), J["wrist" + S], cfg.get("shoulderZone", 0.17) * shoulder_w),
                                            ("thigh" + S, crotch, far_side(hp_, hip_out), J["knee" + S], cfg.get("hipZone", 0.22) * shoulder_w)):
            cut = mf.astype(np.uint8).copy()
            cv2.line(cut, tuple(int(v) for v in c0), tuple(int(v) for v in c1), 0, 3)
            n_l, lab = cv2.connectedComponents(cut, connectivity=4)
            q = inside_pt.astype(int); want = lab[q[1], q[0]]
            onlimb = ndi.map_coordinates((lab == want).astype(float), [p2[:, 1], p2[:, 0]], order=1, mode="nearest") > 0.4
            dc, _ = seg(p2, c0, c1)
            limb[nm] = smooth(-0.8 * zone, zone, np.where(onlimb, dc, -dc))
            limb[nm] = np.where(~onlimb & (dc > zone), 0, limb[nm])
    if a.debug: dbg_pts = [crotch]
    # split arms into arm / forearm / hand and legs into thigh / shin / foot
    for S in "RL":
        for root, chain, joints, zs in ((limb["arm" + S], ["arm" + S, "fore" + S, "hand" + S], ["shoulder", "elbow", "wrist", "hand"], (0.17, 0.12)),
                                        (limb["thigh" + S], ["thigh" + S, "shin" + S, "foot" + S], ["hip", "knee", "ankle", "toe"], (0.15, 0.09))):
            a_, b_, c_, d_ = (J[j + S] for j in joints)
            L1, L2 = np.linalg.norm(b_ - a_), np.linalg.norm(c_ - b_)
            bis = (b_ - a_) / L1 + (c_ - b_) / L2; bis /= np.linalg.norm(bis)
            t2 = smooth(-zs[0] * L1, zs[0] * L1, (p2 - b_) @ bis)
            bis3 = (c_ - b_) / L2
            t3 = smooth(-zs[1] * L2, zs[1] * L2, (p2 - c_) @ bis3)
            Wt[:, B[chain[0]]] += root * (1 - t2)
            Wt[:, B[chain[1]]] += root * t2 * (1 - t3)
            Wt[:, B[chain[2]]] += root * t2 * t3
    rest = np.clip(1 - Wt.sum(1), 0, 1)
    yy = p2[:, 1]
    z1 = 0.5 * abs(J["hips"][1] - J["spine"][1]); z2 = 0.5 * abs(J["spine"][1] - J["chest"][1])
    up_spine = 1 - smooth(J["spine"][1] - z1 * .6, J["spine"][1] + z1, yy)
    up_chest = 1 - smooth(J["chest"][1] - z2 * .6, J["chest"][1] + z2, yy)
    neck_in = np.abs(p2[:, 0] - J["neck"][0]) < 0.30 * shoulder_w
    nk = np.linalg.norm(J["neck"] - J["head"])
    up_neck = (1 - smooth(J["neck"][1] - nk * .45, J["neck"][1] + nk * .35, yy)) * neck_in
    up_head = (1 - smooth(J["head"][1] - nk * .30, J["head"][1] + nk * .35, yy))
    up_neck = np.maximum(up_neck, up_head)
    Wt[:, B["head"]] += rest * up_head
    Wt[:, B["neck"]] += rest * (up_neck - up_head).clip(0)
    Wt[:, B["chest"]] += rest * (up_chest - up_neck).clip(0)
    Wt[:, B["spine"]] += rest * (up_spine - np.maximum(up_chest, up_neck)).clip(0)
    Wt[:, B["hips"]] += rest * (1 - np.maximum.reduce([up_spine, up_chest, up_neck])).clip(0)
    order = np.argsort(-Wt, 1)[:, :4]
    w4 = np.take_along_axis(Wt, order, 1); w4 /= w4.sum(1, keepdims=True) + 1e-9

    arm_t = {S: Wt[:, [B["arm" + S], B["fore" + S], B["hand" + S]]].sum(1) for S in "RL"}
    leg_t = {S: Wt[:, [B["thigh" + S], B["shin" + S], B["foot" + S]]].sum(1) for S in "RL"}
    span = lambda v: v[F].max(1) - v[F].min(1)
    bridge = (span(arm_t["R"]) > 0.80) | (span(arm_t["L"]) > 0.80) | ((leg_t["R"][F].max(1) > 0.8) & (leg_t["L"][F].max(1) > 0.8))
    keep = ~bridge
    nt = int(keep[: len(tri)].sum())
    F = F[keep]

    # ---- texture atlas: front | back, cropped to the figure ----
    pad = 14
    x0, x1, y0, y1 = max(0, fx0 - pad), min(size[0], fx1 + pad), max(0, fy0 - pad), min(H, fy1 + pad)
    atlas = np.concatenate([tex_f[y0:y1, x0:x1], tex_b[y0:y1, x0:x1]], 1)
    th = int(round(a.tex * atlas.shape[0] / atlas.shape[1] / 4) * 4)
    atlas = cv2.resize(atlas, (a.tex, th), interpolation=cv2.INTER_AREA if a.tex < atlas.shape[1] else cv2.INTER_CUBIC)
    uv = np.c_[(px[:, 0] - x0) / (x1 - x0) * 0.5, 1 - (px[:, 1] - y0) / (y1 - y0)]
    # outline vertices are shared by both sheets; duplicate them for the back half of the atlas
    X2 = np.concatenate([X, X[:nR]]); N2 = np.concatenate([N, N[:nR]])
    uv2 = np.concatenate([uv, uv[:nR]]); o2 = np.concatenate([order, order[:nR]]); w2 = np.concatenate([w4, w4[:nR]])
    is_back = np.zeros(len(X2), bool); is_back[nP:] = True
    uv2[is_back, 0] += 0.5
    Fb = F[nt:].copy(); Fb[Fb < nR] += len(X)
    F2 = np.concatenate([F[:nt], Fb])

    os.makedirs(a.out, exist_ok=True)
    cid = cfg["id"]
    blobs, layout, off = [], {}, 0
    def put(name, arr):
        nonlocal off
        b = arr.tobytes(); b += b"\0" * (-len(b) % 4)
        layout[name] = {"offset": off, "count": int(arr.size), "type": str(arr.dtype)}
        blobs.append(b); off += len(b)
    q = np.abs(X2).max() * 1.0001
    put("position", np.round(X2 / q * 32767).astype(np.int16))
    put("normal", np.round(N2 * 127).astype(np.int8))
    put("uv", np.round(np.clip(uv2, 0, 1) * 65535).astype(np.uint16))
    put("skinIndex", o2.astype(np.uint8))
    put("skinWeight", np.round(w2 * 255).astype(np.uint8))
    put("index", F2.astype(np.uint16))
    open(f"{a.out}/{cid}.bin", "wb").write(b"".join(blobs))
    joints3 = {n: [round(float(v), 4) for v in to(p)] for n, p in {
        "hips": J["hips"], "spine": J["spine"], "chest": J["chest"], "neck": J["neck"], "head": J["head"], "top": J["top"],
        "armR": J["shoulderR"], "foreR": J["elbowR"], "handR": J["wristR"], "tipR": J["handR"],
        "armL": J["shoulderL"], "foreL": J["elbowL"], "handL": J["wristL"], "tipL": J["handL"],
        "thighR": J["hipR"], "shinR": J["kneeR"], "footR": J["ankleR"], "toeR": J["toeR"],
        "thighL": J["hipL"], "shinL": J["kneeL"], "footL": J["ankleL"], "toeL": J["toeL"]}.items()}
    hc = []
    for S in "RL":
        q_ = J["hand" + S]; m_ = np.zeros(mf.shape, np.uint8); cv2.circle(m_, (int(q_[0]), int(q_[1])), 16, 1, -1)
        px_ = front[(m_ > 0) & mf].astype(float)
        if len(px_): hc.append(px_[px_.mean(1) > np.percentile(px_.mean(1), 45)])
    hand_rgb = np.median(np.concatenate(hc), 0) if hc else np.array([200, 140, 100])
    hand_hex = cfg.get("hand", "#%02x%02x%02x" % tuple(int(v) for v in hand_rgb))
    meta = {"id": cid, "hand": hand_hex, "verts": len(X2), "tris": len(F2), "scale": float(q), "layout": layout, "bones": BONES, "parent": PARENT, "joints": joints3,
            "footLen": round(float(cfg.get("foot", 1.18) * 0.12), 3)}
    json.dump(meta, open(f"{a.out}/{cid}.json", "w"), separators=(",", ":"))
    cv2.imwrite(f"{a.out}/{cid}.webp", cv2.cvtColor(atlas, cv2.COLOR_RGB2BGR), [cv2.IMWRITE_WEBP_QUALITY, 86])
    print(f"{cid}: {len(X2)} verts {len(F2)} tris, bin {off//1024} KB, tex {atlas.shape[1]}x{atlas.shape[0]} {os.path.getsize(f'{a.out}/{cid}.webp')//1024} KB")

    if a.debug:
        dbg = front.copy()
        col = (np.random.RandomState(3).rand(len(BONES), 3) * 200 + 40).astype(np.uint8)
        for i in range(nP):
            cv2.circle(dbg, (int(P[i, 0]), int(P[i, 1])), 2, tuple(int(v) for v in (col[order[i]] * w4[i][:, None]).sum(0)), -1)
        for nme, (p, q_) in seg_of.items():
            cv2.line(dbg, tuple(int(v) for v in p), tuple(int(v) for v in q_), (255, 0, 255), 2); cv2.circle(dbg, tuple(int(v) for v in p), 5, (255, 255, 0), -1)
        side = np.concatenate([dbg, tex_f, tex_b], 1)
        cv2.imwrite(a.debug, cv2.cvtColor(side, cv2.COLOR_RGB2BGR))


if __name__ == "__main__":
    main()
