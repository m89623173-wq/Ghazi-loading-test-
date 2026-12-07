"""Merge the per-shard results.json files into one table (numbers only)."""
import glob, json
shards = [json.load(open(f)) for f in sorted(glob.glob("shards/*/results.json"))]
by = {}
for sh in shards:
    for r in sh["rows"]: by.setdefault(r["users"], []).append(r)
L = ["| total users | shards | total req/s | requests | fail % | p95 ms (worst shard) | p99 ms (worst shard) | generator CPU % (worst) | verdict |", "|--:|--:|--:|--:|--:|--:|--:|--:|:--|"]
last_good = 0; table = []
for n in sorted(by):
    rs = by[n]; reqs = sum(x["requests"] or 0 for x in rs)
    fail = sum((x["fail_pct"] / 100) * (x["requests"] or 0) for x in rs) / max(1, reqs) * 100
    p95 = max(x["p95_ms"] for x in rs); p99 = max(x["p99_ms"] for x in rs); rps = sum(x["rps"] for x in rs); gen = max(x["k6_cpu_pct"] for x in rs)
    ok = len(rs) == len(shards) and fail <= 5 and p95 <= 5000
    total = n * len(shards)
    if ok: last_good = max(last_good, total)
    table.append((total, rps, reqs, round(fail, 2), p95, p99, gen, ok, len(rs)))
for tot, rps, reqs, fail, p95, p99, gen, ok, ns in table:
    L.append(f"| {tot} | {ns}/{len(shards)} | {rps} | {reqs} | {fail} | {p95} | {p99} | {gen} | {'OK' if ok else 'LIMIT'}{' (generator near limit)' if gen >= 185 else ''} |")
L += ["", f"**Last step with fail<=5% and p95<=5000 ms: {last_good} concurrent users.**"]
open("merged.md", "w").write("\n".join(L) + "\n"); print("\n".join(L))
