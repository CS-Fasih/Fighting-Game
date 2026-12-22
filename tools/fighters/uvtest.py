import sys, numpy as np, time; sys.path.insert(0, "t2")
from bake import *; from body import taubin
import xatlas
z = np.load("t2/out/joule_r/game.npz") if False else None
q = np.load("t2/out/joule_r/lo0.npz"); v, f = q["v"], q["f"]
for it, cost, nd in ((12, 6, 1.0), (25, 10, .6)):
    s = taubin(v, f, it, .6, 0.0); n = normals(s, f); t = time.time(); at = xatlas.Atlas(); at.add_mesh(s, f.astype(np.uint32), n)
    c = xatlas.ChartOptions(); c.max_iterations = 2; c.normal_deviation_weight = nd; c.normal_seam_weight = .5; c.roundness_weight = .01; c.straightness_weight = 2.; c.max_cost = cost
    p = xatlas.PackOptions(); p.resolution = 2048; p.padding = 6; p.bilinear = True; at.generate(c, p); print(it, cost, at.chart_count, at.width, at.height, at.atlas_count, at.utilization, round(time.time() - t, 1))
