"""Samples CPU (% of ONE core) and RSS of the server and of k6 every 2 s -> metrics.csv (ts,step,server_cpu,server_rss_mb,k6_cpu,k6_rss_mb,load1)."""
import os, sys, time, subprocess
pid = int(open("server.pid").read().strip()) if os.path.exists("server.pid") else 0; out = open("metrics.csv", "a", buffering=1); hz = os.sysconf("SC_CLK_TCK")
def stat(p):
    try:
        f = open(f"/proc/{p}/stat").read().rsplit(")", 1)[1].split(); rss = int([l for l in open(f"/proc/{p}/status") if l.startswith("VmRSS")][0].split()[1]) / 1024
        return (int(f[11]) + int(f[12])) / hz, rss
    except Exception: return None
def k6pids():
    r = subprocess.run(["pgrep", "-x", "k6"], capture_output=True, text=True); return [int(x) for x in r.stdout.split()]
prev = {}; t0 = time.time()
while True:
    time.sleep(2); now = time.time(); step = open("step.txt").read().strip() if os.path.exists("step.txt") else "0"
    row = []
    for key, pids in (("srv", [pid]), ("k6", k6pids())):
        cpu = rss = 0.0
        for p in pids:
            s = stat(p)
            if s: 
                last = prev.get(p); 
                if last: cpu += (s[0] - last[0]) / max(0.001, now - last[1]) * 100
                prev[p] = (s[0], now); rss += s[1]
        row += [round(cpu), round(rss)]
    out.write(f"{int(now)},{step},{row[0]},{row[1]},{row[2]},{row[3]},{os.getloadavg()[0]:.1f}\n")
