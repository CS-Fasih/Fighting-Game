#!/usr/bin/env python3
"""
Find the skeleton in a turnaround sheet's front view and write joints JSON for build_model.py.
Uses the open ViTPose model (Apache-2.0) for a first guess, then snaps joints to the middle of the limb.

usage: find_joints.py sheet.jpg id out.json [--height 1.75] [--debug dbg.png] [--fix '{"elbowR":[x,y]}'] [--cfg '{"depth":{...}}']
"""
import sys, json, argparse, os
import numpy as np, cv2
sys.path.insert(0, os.path.dirname(__file__))
from build_model import cutout

_m = None
def pose(img):
    global _m
    import torch
    from transformers import AutoProcessor, VitPoseForPoseEstimation
    if _m is None:
        n = "usyd-community/vitpose-base-simple"
        _m = (AutoProcessor.from_pretrained(n), VitPoseForPoseEstimation.from_pretrained(n))
    h, w = img.shape[:2]
    inp = _m[0](img, boxes=[[[0, 0, w, h]]], return_tensors="pt")
    with torch.no_grad(): out = _m[1](**inp)
    r = _m[0].post_process_pose_estimation(out, boxes=[[[0, 0, w, h]]])[0][0]
    return r["keypoints"].numpy()

def center(mask, p, d):
    """slide p to the middle of the limb, across direction d"""
    d = d / (np.linalg.norm(d) + 1e-9); n = np.array([-d[1], d[0]])
    def run(s):
        for i in range(1, 160):
            q = (p + n * s * i).astype(int)
            if not (0 <= q[1] < mask.shape[0] and 0 <= q[0] < mask.shape[1]) or not mask[q[1], q[0]]: return i
        return 160
    a, b = run(1), run(-1)
    return p + n * (a - b) / 2

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("sheet"); ap.add_argument("id"); ap.add_argument("out")
    ap.add_argument("--height", type=float, default=1.75); ap.add_argument("--debug"); ap.add_argument("--fix"); ap.add_argument("--cfg")
    a = ap.parse_args()
    im = cv2.cvtColor(cv2.imread(a.sheet), cv2.COLOR_BGR2RGB); front = im[:, : im.shape[1] // 2]
    m = cutout(front); y, x = np.nonzero(m)
    k = pose(front).astype(float)
    # COCO order: 5/6 shoulders, 7/8 elbows, 9/10 wrists, 11/12 hips, 13/14 knees, 15/16 ankles. Odd = the figure's left = viewer's right.
    J = {}
    for S, o in (("L", 0), ("R", 1)):
        sh, el, wr, hi, kn, an = (k[i + o] for i in (5, 7, 9, 11, 13, 15))
        el = center(m, el, wr - sh); wr = center(m, wr, wr - el)
        J["shoulder" + S], J["elbow" + S], J["wrist" + S] = sh, el, wr
        d = (wr - el) / np.linalg.norm(wr - el)
        tip = wr.copy()
        for i in range(1, 140):                                   # walk to the end of the fist
            q = (wr + d * i).astype(int)
            if not (0 <= q[1] < m.shape[0] and 0 <= q[0] < m.shape[1]) or not m[q[1], q[0]]: break
            tip = wr + d * i
        J["hand" + S] = wr + (tip - wr) * 0.62
        kn = center(m, kn, an - hi); an = center(m, an, an - kn)
        J["knee" + S], J["ankle" + S] = kn, an
        side = (x < x.mean()) if S == "R" else (x > x.mean())
        foot = side & (y > an[1])
        J["toe" + S] = np.array([x[foot & (y > y.max() - 26)].mean(), y[foot].max() - 14.0])
        J["hip" + S] = hi
    J["hips"] = (J["hipL"] + J["hipR"]) / 2 - [0, 0.10 * abs(J["kneeL"][1] - J["hipL"][1])]
    mid = (J["shoulderL"] + J["shoulderR"]) / 2
    sw = np.linalg.norm(J["shoulderL"] - J["shoulderR"])
    face = k[0:5].mean(0); nose = k[0]; eyes = (k[1] + k[2]) / 2
    chin = nose + (nose - eyes) * 1.9
    J["neck"] = mid * 0.72 + chin * 0.28; J["neck"][0] = (mid[0] + nose[0]) / 2
    J["head"] = np.array([(nose[0] + mid[0]) / 2, chin[1] - 0.18 * (chin[1] - eyes[1])])
    J["top"] = np.array([nose[0], y.min() + 4.0])
    J["chest"] = J["neck"] + (J["hips"] - J["neck"]) * 0.30
    J["spine"] = J["neck"] + (J["hips"] - J["neck"]) * 0.66
    if a.fix:
        for n, v in json.loads(a.fix).items(): J[n] = np.array(v, float)
    cfg = {"id": a.id, "height": a.height, "joints": {n: [round(float(v), 1) for v in p] for n, p in J.items()}}
    if a.cfg: cfg.update(json.loads(a.cfg))
    json.dump(cfg, open(a.out, "w"), indent=1)
    if a.debug:
        d = front.copy()
        for c in (("top", "head", "neck", "chest", "spine", "hips"), *((("shoulder" + S, "elbow" + S, "wrist" + S, "hand" + S)) for S in "LR"), *((("hip" + S, "knee" + S, "ankle" + S, "toe" + S)) for S in "LR")):
            for p, q in zip(c, c[1:]): cv2.line(d, tuple(int(v) for v in J[p]), tuple(int(v) for v in J[q]), (255, 0, 255), 3)
            for p in c: cv2.circle(d, tuple(int(v) for v in J[p]), 6, (255, 255, 0), -1); cv2.circle(d, tuple(int(v) for v in J[p]), 6, (0, 0, 0), 1)
        ed = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((3, 3), np.uint8)) > 0; d[ed] = (0, 255, 0)
        cv2.imwrite(a.debug, cv2.cvtColor(d, cv2.COLOR_RGB2BGR))

if __name__ == "__main__": main()
