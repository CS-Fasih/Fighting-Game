"""One heavy job at a time. queue.txt holds one shell command per line; the first line runs next."""
import subprocess, time, os
B = "/work/"; os.chdir(B)
while True:
    L = [l for l in open("queue.txt").read().split("\n") if l.strip()] if os.path.exists("queue.txt") else []
    if not L: time.sleep(4); continue
    c = L[0]; open("queue.txt", "w").write("\n".join(L[1:]) + "\n"); t = time.time(); open("runq.log", "a").write(time.strftime("%H:%M:%S ") + "start " + c[:150] + "\n")
    r = subprocess.run(c, shell=True, stdout=open("job.log", "a"), stderr=subprocess.STDOUT).returncode; open("runq.log", "a").write(time.strftime("%H:%M:%S ") + f"exit {r} after {time.time()-t:.0f}s\n")
