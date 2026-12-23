"""Sound for a film: puts the logged effects, voices and music together like the game does.  film_mix.py log.json out.wav"""
import sys, json, subprocess, os, wave, numpy as np
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."); A = R + "/public/assets/audio/"; I = json.load(open(R + "/src/audio/index.json")); SR = 48000; J = json.load(open(sys.argv[1])); n = int((J["end"] + .2) * SR); cache = {}
def load(f):
    if f not in cache:
        x = np.frombuffer(subprocess.run(["ffmpeg", "-loglevel", "error", "-i", A + f + ".mp3", "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], capture_output=True).stdout, np.float32).reshape(-1, 2); off = 0
        if not f.startswith("m_"): off = int(np.abs(x[:int(SR * .2), 0]).argmax())
        cache[f] = (x, off)
    return cache[f]
fx, vo, mu = (np.zeros((n, 2), np.float32) for _ in range(3)); duck = np.ones(n, np.float32)
def put(bus, f, at, t, vol, rate=1., pan=0.):
    x, off = load(f); a = off + int(at[0] * SR); y = x[a:a + int((at[1] + .03) * SR)]
    if abs(rate - 1) > .003: q = np.arange(0, len(y) - 1, rate); i = q.astype(int); w = (q - i)[:, None]; y = y[i] * (1 - w) + y[i + 1] * w
    p = max(-.7, min(.7, pan)); g = np.array([min(1, 1 - p), min(1, 1 + p)], np.float32) * vol; i = int(t * SR); m = min(len(y), n - i)
    if m > 0 and i >= 0: bus[i:i + m] += y[:m] * g
last = {}; songs = []
for e in J["list"]:
    t = e["t"] + e.get("wait", 0)
    if e["kind"] == "sfx":
        if t - last.get(e["name"], -9) < .035 or e["name"] not in I["sfx"]: continue
        last[e["name"]] = t; put(fx, "sfx", I["sfx"][e["name"]], t, e["vol"], e["rate"], e["pan"])
    elif e["kind"] == "say" and e["name"] in I["voice"].get(e["who"], {}):
        put(vo, "v_" + e["who"], I["voice"][e["who"]][e["name"]], t, e["vol"], 1, e["pan"])
        if e["who"] == "ann": a, b = int(t * SR), int((t + e["n"] + .2) * SR); duck[a:b] = .55
    elif e["kind"] == "music" and e["name"]: songs.append((e["t"], e["name"]))
songs = [s for k, s in enumerate(songs) if k == 0 or s[1] != songs[k - 1][1]]
for k, (t, name) in enumerate(songs):
    x, _ = load("m_" + name); L = int(I["music"][name] * SR); s0 = int(.12 * SR); a = int(t * SR); b = int(songs[k + 1][0] * SR) if k + 1 < len(songs) else n; loop = x[s0:s0 + L]; m = b - a
    if m <= 0: continue
    y = np.tile(loop, (m // len(loop) + 1, 1))[:m].copy(); f = min(m // 2, int(.35 * SR)); y[:f] *= np.linspace(0, 1, f)[:, None]; y[-f:] *= np.linspace(1, 0, f)[:, None]; mu[a:b] += y
k = np.hanning(122)[1:-1]; k /= k.sum(); d = np.convolve(np.pad(duck[::100], 60, "edge"), k, "same")[60:-60]; duck = np.interp(np.arange(n), np.arange(len(d)) * 100, d).astype(np.float32); y = mu * duck[:, None] * .36 * .8 + fx * .73 + vo * 1.0; env = np.maximum(np.abs(y).max(1), 1e-6); w = int(SR * .01); peak = np.convolve(np.maximum.reduceat(env, np.arange(0, n, w)), np.ones(5) / 5, "same"); g = np.minimum(1, .89 / np.maximum(peak, 1e-6)) ** .85; y *= np.interp(np.arange(n), np.arange(len(g)) * w, g)[:, None]; y[-int(SR * .4):] *= np.linspace(1, 0, int(SR * .4))[:, None]
o = wave.open(sys.argv[2], "wb"); o.setnchannels(2); o.setsampwidth(2); o.setframerate(SR); o.writeframes((np.clip(y, -1, 1) * 32767).astype(np.int16).tobytes()); o.close(); print("sound", round(n / SR, 1), "s,", len(J["list"]), "events, loudest", round(float(np.abs(y).max()), 2))
