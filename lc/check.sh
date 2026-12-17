set +e
L=https://gh-998852aeed494c54a7652d8edd383f34.ecs.ap-southeast-2.on.aws; O=lc-out; mkdir -p $O
curl -s -o $O/health.txt -w "health HTTP %{http_code}\n" $L/api/health | tee $O/r.txt
curl -s -H 'accept-encoding: gzip' $L/api/settings -o $O/settings.gz -w "settings HTTP %{http_code} bytes(gz)=%{size_download} time=%{time_total}s\n" | tee -a $O/r.txt
python3 - <<'PY' | tee -a $O/r.txt
import gzip,json
raw=open('lc-out/settings.gz','rb').read()
try: raw=gzip.decompress(raw)
except Exception: pass
d=json.loads(raw); data=d.get('data',d)
print('settings: decoded bytes =',len(raw),'| has "logs" key =','logs' in data,'| top-level keys =',len(data))
PY
for o in "https://gh-998852aeed494c54a7652d8edd383f34.ecs.ap-southeast-2.on.aws" "https://evil.example.com"; do
  echo "passkey login/options origin=$o:" | tee -a $O/r.txt
  curl -s -X POST -H "content-type: application/json" -H "origin: $o" -d '{"email":"nobody-layout-check@example.com"}' $L/api/auth/passkey/login/options -w "\n  HTTP %{http_code}\n" | cut -c1-260 | tee -a $O/r.txt
done
export CHROME_PATH="$(node -e "import('playwright').then(m=>console.log(m.chromium.executablePath()))")"
for i in 1 2 3; do rm -rf .lighthouseci; npx --yes @lhci/cli@0.14.0 collect --url=$L/ --numberOfRuns=1 --settings.chromeFlags="--no-sandbox --headless=new" >/dev/null 2>&1; node -e "const fs=require('fs');const f=fs.readdirSync('.lighthouseci').find(f=>/^lhr-.*json$/.test(f));const r=JSON.parse(fs.readFileSync('.lighthouseci/'+f));const a=r.audits;console.log('LIVE mobile run $i: perf',Math.round(r.categories.performance.score*100),'a11y',Math.round(r.categories.accessibility.score*100),'bp',Math.round(r.categories['best-practices'].score*100),'seo',Math.round(r.categories.seo.score*100),'| FCP',a['first-contentful-paint'].displayValue,'LCP',a['largest-contentful-paint'].displayValue,'TBT',a['total-blocking-time'].displayValue,'CLS',a['cumulative-layout-shift'].displayValue)" | tee -a $O/r.txt; done
