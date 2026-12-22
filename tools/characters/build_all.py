#!/usr/bin/env python3
"""Build every fighter listed in roster.json. usage: build_all.py [id ...] [--joints] [--debug dir]"""
import sys, os, json, runpy, concurrent.futures as cf, subprocess
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.join(here, "..", "..")
args = [a for a in sys.argv[1:] if not a.startswith("--")]
dbg = sys.argv[sys.argv.index("--debug") + 1] if "--debug" in sys.argv else None
if dbg: args = [a for a in args if a != dbg]
roster = json.load(open(f"{here}/roster.json")); ids = args or list(roster)
sys.path.insert(0, here)
if "--joints" in sys.argv or any(not os.path.exists(f"{root}/art/joints/{i}.json") for i in ids):
    import find_joints                                        # one process, so the pose model loads once
    for i in ids:
        r = roster[i]
        sys.argv = ["find_joints.py", f"{root}/art/sheets/{i}.jpg", i, f"{root}/art/joints/{i}.json", "--height", str(r["height"]),
                    "--fix", json.dumps(r.get("fix", {})), "--cfg", json.dumps(r.get("cfg", {}))] + (["--debug", f"{dbg}/j_{i}.png"] if dbg else [])
        find_joints.main(); print("joints", i, flush=True)
def build(i):
    c = [sys.executable, f"{here}/build_model.py", f"{root}/art/sheets/{i}.jpg", f"{root}/art/joints/{i}.json", f"{root}/public/assets/fighters"] + (["--debug", f"{dbg}/m_{i}.png"] if dbg else [])
    p = subprocess.run(c, capture_output=True, text=True); return (p.stdout + p.stderr[-600:]).strip()
with cf.ThreadPoolExecutor(3) as ex:
    for o in ex.map(build, ids): print(o, flush=True)
