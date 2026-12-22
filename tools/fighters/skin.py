"""raw sculpt -> outer skin, saved as hi.npz, and a proper picture of it from all sides"""
import sys, numpy as np, time; sys.path.insert(0, __file__.rsplit("/", 1)[0])
from hull import *
d = sys.argv[1]; t = time.time(); A = [int(x) for x in sys.argv[2:]]; A = [4, 0, 7] if not A or A == [10] else A + [0] * (3 - len(A))      # bodies: trouser legs and sleeves are open, so what counts is how much of the sky a point sees
v, f, a, res = outer(d + "/raw.npz", A[0], cut=A[1], see=A[2]); v, f, a = pieces(v, f, a); n = normals(v, f)
np.savez(d + "/hi.npz", v=v, f=f, a=a, n=n, res=res); vol = np.einsum("ij,ij->i", v[f[:, 0]], np.cross(v[f[:, 1]], v[f[:, 2]])).sum() / 6; print("points", len(v), "faces", len(f), "volume", vol, round(time.time() - t, 1), "s")
