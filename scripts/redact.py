import json, os, sys
v = set()
for x in json.loads(os.environ.get("ALL_SECRETS") or "{}").values():
    x = str(x).strip()
    if len(x) >= 6: v.add(x)
    for p in x.split("\n"):
        if len(p.strip()) >= 12: v.add(p.strip())
v = sorted(v, key=len, reverse=True)
for line in sys.stdin:
    for x in v: line = line.replace(x, "***")
    sys.stdout.write(line)
