import json, os
S = json.loads(os.environ.get("ALL_SECRETS") or "{}")
with open("app/.env", "w", encoding="utf-8") as f:
    n = 0
    for k, v in sorted(S.items()):
        if k.upper().startswith(("PRIV_", "GITHUB")) or not str(v).strip(): continue
        f.write(f"{k}={str(v).replace(chr(13), '').replace(chr(10), chr(92) + 'n')}\n"); n += 1
    f.write("NODE_ENV=production\nPORT=3000\nAPP_URL=http://127.0.0.1:3000\n")
print(f"wrote app/.env with {n} variables (names are not printed)")
