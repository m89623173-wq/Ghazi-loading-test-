"""Runs the load in steps; stops at the first step that breaks the limits; writes results.md / results.json (numbers only)."""
import csv, json, os, subprocess, sys, time
steps = [int(x) for x in os.environ["STEPS"].split(",") if x.strip()]
ramp, hold = int(os.environ.get("RAMP", 40)), int(os.environ.get("HOLD", 60))
MAX_FAIL, MAX_P95 = float(os.environ.get("MAX_FAIL", 0.05)), float(os.environ.get("MAX_P95", 5000))
rows, last_good, stopped = [], 0, None
def m(d, k, f):
    v = d.get("metrics", {}).get(k, {}); return v.get(f, v.get("values", {}).get(f))
for n in steps:
    open("step.txt", "w").write(str(n)); t0 = time.time()
    env = {**os.environ, "MAX_VUS": str(n), "RAMP": str(ramp), "HOLD": str(hold)}
    cmd = ([] if os.environ.get("REMOTE") else ["taskset", "-c", os.environ.get("K6_CPUS", "2,3")]) + ["/tmp/k6", "run", "--tag", f"testid={os.environ['TESTID']}", "--tag", f"step={n}", "--summary-export", f"k6_{n}.json", "k6/ramp.js"]
    if os.environ.get("TO_GRAFANA") == "1": cmd[4:4] = ["-o", "experimental-prometheus-rw"]
    with open(f"k6_{n}.log", "w") as lg: rc = subprocess.run(["timeout", str(ramp + hold + 90)] + cmd, env=env, stdout=lg, stderr=subprocess.STDOUT).returncode
    t1 = time.time(); d = json.load(open(f"k6_{n}.json")) if os.path.exists(f"k6_{n}.json") else {}
    cpu = rss = kcpu = 0
    for r in (csv.reader(open("metrics.csv")) if os.path.exists("metrics.csv") else []):
        if len(r) >= 7 and r[1] == str(n): cpu, rss, kcpu = max(cpu, int(r[2])), max(rss, int(r[3])), max(kcpu, int(r[4]))
    fail = m(d, "http_req_failed", "value"); fail = m(d, "http_req_failed", "rate") if fail is None else fail
    p95, p99, rps, reqs = m(d, "http_req_duration", "p(95)"), m(d, "http_req_duration", "p(99)"), m(d, "http_reqs", "rate"), m(d, "http_reqs", "count")
    gen_limited = kcpu >= 185
    ok = d != {} and fail is not None and fail <= MAX_FAIL and (p95 or 0) <= MAX_P95 and rc in (0, 99)
    rows.append({"users": n, "requests": reqs, "rps": round(rps or 0), "p95_ms": round(p95 or 0), "p99_ms": round(p99 or 0), "fail_pct": round((fail or 0) * 100, 2),
                 "server_cpu_pct_of_1_core": cpu, "server_rss_mb": rss, "k6_cpu_pct": kcpu, "generator_limited": gen_limited, "k6_exit": rc, "ok": ok})
    print(rows[-1], flush=True)
    if ok: last_good = n
    else: stopped = f"stopped at {n} users: " + ("k6 produced no result" if not d else f"fail {round((fail or 0)*100,2)}% / p95 {round(p95 or 0)} ms"); break
    time.sleep(8)
json.dump({"rows": rows, "last_good_users": last_good, "stopped": stopped}, open("results.json", "w"), indent=1)
L = ["| users | req/s | p95 ms | p99 ms | fail % | server CPU (% of 1 core) | server RAM MB | k6 CPU % | verdict |", "|--:|--:|--:|--:|--:|--:|--:|--:|:--|"]
for r in rows: L.append(f"| {r['users']} | {r['rps']} | {r['p95_ms']} | {r['p99_ms']} | {r['fail_pct']} | {r['server_cpu_pct_of_1_core']} | {r['server_rss_mb']} | {r['k6_cpu_pct']} | {'OK' if r['ok'] else 'LIMIT'}{' (generator near its limit)' if r['generator_limited'] else ''} |")
L += ["", f"**Last step with fail<={MAX_FAIL*100:.0f}% and p95<={MAX_P95:.0f} ms: {last_good} users.**", stopped or "No step broke the limits."]
open("results.md", "w").write("\n".join(L) + "\n")
