"""Turn picked pieces of recordings into the game's body poses (see src/render/skeleton.ts)."""
import numpy as np, json, os, sys, struct
from scipy.ndimage import gaussian_filter1d as gf
D = os.path.dirname(os.path.abspath(__file__)) + "/"; sys.path.insert(0, D); from load import JI, qmul, qrot
BONES = ['hips','spine','chest','neck','head','clavL','armL','foreL','handL','clavR','armR','foreR','handR','thighL','shinL','footL','toeL','thighR','shinR','footR','toeR']
SRC = dict(hips='root', spine='lowerback', chest='thorax', neck='lowerneck', head='head', clavL='lclavicle', armL='lhumerus', foreL='lradius', handL='lhand', clavR='rclavicle', armR='rhumerus', foreR='rradius', handR='rhand', thighL='lfemur', shinL='ltibia', footL='lfoot', toeL='ltoes', thighR='rfemur', shinR='rtibia', footR='rfoot', toeR='rtoes')
MIR = [0,1,2,3,4,9,10,11,12,5,6,7,8,17,18,19,20,13,14,15,16]
def frame(d, p):
    d = d / np.linalg.norm(d); p = p - d * (p @ d); p = p / np.linalg.norm(p); return np.stack([d, p, np.cross(d, p)], 1)
def m2q(m):
    t = np.trace(m)
    if t > 0: s = np.sqrt(t + 1) * 2; q = [(m[2,1]-m[1,2])/s, (m[0,2]-m[2,0])/s, (m[1,0]-m[0,1])/s, s/4]
    else:
        i = int(np.argmax(np.diag(m))); j, k = (i+1)%3, (i+2)%3; s = np.sqrt(1 + m[i,i] - m[j,j] - m[k,k]) * 2; q = [0]*4; q[i] = s/4; q[3] = (m[k,j]-m[j,k])/s; q[j] = (m[j,i]+m[i,j])/s; q[k] = (m[k,i]+m[i,k])/s
    q = np.array(q); return q / np.linalg.norm(q)
def align(off):
    """per bone: rotation from the recording's rest limb to the shared T-pose limb, inverted"""
    X, Y, Z = np.eye(3); o = lambda n: off[JI[n]].astype(float); A = {}
    def c(a, ap, b, bp): return m2q(frame(np.array(b, float), np.array(bp, float)) @ frame(np.array(a, float), np.array(ap, float)).T)   # rest -> T
    A['armL'] = c(o('lradius'), -Z, X, -Z); A['foreL'] = c(o('lwrist'), -Z, X, -Z); A['handL'] = c(o('lfingers'), Z, X, Z)
    A['armR'] = c(o('rradius'), -Z, -X, -Z); A['foreR'] = c(o('rwrist'), -Z, -X, -Z); A['handR'] = c(o('rfingers'), Z, -X, Z)
    for s, S in (('l', 'L'), ('r', 'R')): A['thigh' + S] = c(o(s + 'tibia'), Z, -Y, Z); A['shin' + S] = c(o(s + 'foot'), Z, -Y, Z); t = o(s + 'toes').copy(); t[1] = 0; A['foot' + S] = c(t, Y, Z, Y)
    return [np.array(A[b]) * [-1, -1, -1, 1] if b in A else np.array([0, 0, 0, 1.]) for b in BONES]      # inverse
def yawq(a): return np.array([0, np.sin(a / 2), 0, np.cos(a / 2)])
def piece(clip, a, b, fwd, mirror=False, base='line', still=None):
    """poses for frames a..b. fwd = horizontal direction in the recording that becomes 'toward the opponent' (+x)."""
    z = np.load(f'{D}npz/{clip}.npz'); q, p, off = z['q'], z['p'].astype(float), z['off']; a, b = max(0, a), min(len(p) - 1, b); A = align(off)
    g = np.percentile(np.minimum(p[:, JI['lfoot'], 1], p[:, JI['rfoot'], 1]), 4); leg = np.linalg.norm(off[JI['ltibia']]) + np.linalg.norm(off[JI['lfoot']])
    fwd = np.array(fwd, float); fwd[1] = 0; fwd /= np.linalg.norm(fwd)
    if mirror: q = q * [1, -1, -1, 1]; p = p * [-1, 1, 1]; fwd = fwd * [-1, 1, 1]; A = [x * [1, -1, -1, 1] for x in A]
    Y = yawq(-np.arctan2(-fwd[2], fwd[0])); P = qrot(np.broadcast_to(Y, (*p.shape[:2], 4)), p); Q = qmul(np.broadcast_to(Y, q.shape), q)
    n = b - a + 1; out = np.zeros((n, 21, 4), np.float32)
    for i, bn in enumerate(BONES): out[:, i] = qmul(Q[a:b + 1, JI[SRC[bn]]], np.broadcast_to(A[i], (n, 4)))
    if SRC['spine'] == 'lowerback':          # spread the bend of the three back joints over two
        u = Q[a:b + 1, JI['upperback']]; s = out[:, 1]; s = s + u * np.sign((s * u).sum(1, keepdims=True)); out[:, 1] = s / np.linalg.norm(s, axis=1, keepdims=True)
        u = Q[a:b + 1, JI['upperneck']]; s = out[:, 3]; s = s + u * np.sign((s * u).sum(1, keepdims=True)); out[:, 3] = s / np.linalg.norm(s, axis=1, keepdims=True)
    lf, rf, hip = P[a:b + 1, JI['lfoot']].copy(), P[a:b + 1, JI['rfoot']].copy(), (P[a:b + 1, JI['lfemur']] + P[a:b + 1, JI['rfemur']]) / 2
    if mirror: out = out[:, MIR]; lf, rf = rf, lf
    # where the fighter 'stands': straight line from the first to the last hip spot (or fixed)
    t = np.linspace(0, 1, n)[:, None]; e = 5 if n > 14 else 1; h0, h1 = hip[:e].mean(0), hip[-e:].mean(0)
    root = h0 * (1 - t) + h1 * t if base == 'line' else np.repeat(h0[None] if base == 'start' else hip.mean(0)[None], n, 0) if base != 'follow' else gf(hip, 12, axis=0)
    root = root.copy(); root[:, 1] = 0; W = lambda v: (v - root - [0, g, 0]) / leg
    hp, L, R = W(hip), W(lf), W(rf)
    for i in range(1, n): out[i] *= np.sign((out[i] * out[i - 1]).sum(1, keepdims=True) + 1e-9)
    sp = lambda f: np.linalg.norm(np.gradient(gf(f, 1.5, axis=0), axis=0), axis=1) * 60; grip = np.stack([np.clip(1.4 - sp(f) / .9, 0, 1) * np.clip(1.6 - (f[:, 1] - g) / .07, 0, 1) for f in (lf, rf)], 1)
    return dict(q=out, hip=hp.astype(np.float32), foot=np.concatenate([L, R], 1).astype(np.float32), grip=gf(grip, 2, axis=0).astype(np.float32), dt=1 / 60)
