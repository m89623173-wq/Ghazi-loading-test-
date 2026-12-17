import { chromium } from 'playwright'; import fs from 'node:fs';
const L = 'https://gh-998852aeed494c54a7652d8edd383f34.ecs.ap-southeast-2.on.aws'; const out = [];
const b = await chromium.launch(); const p = await (await b.newContext()).newPage();
await p.goto(L, { waitUntil: 'networkidle' }).catch(() => {}); await p.waitForTimeout(2000);
const r = await p.evaluate(async () => {
  const o = {}; const s = await fetch('/api/settings', { headers: { 'accept-encoding': 'gzip' } }); const t = await s.text(); o.settings = { status: s.status, decodedBytes: t.length };
  try { const j = JSON.parse(t); const d = j.data || j; o.settings.hasLogsKey = 'logs' in d; o.settings.keys = Object.keys(d).length; } catch { o.settings.parse = 'failed'; }
  const pk = await fetch('/api/auth/passkey/login/options', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'nobody-layout-check@example.com' }) }); const pt = await pk.text();
  o.passkey = { status: pk.status, code: (pt.match(/"code":"([A-Z_]+)"/) || [])[1] || null, rpMismatch: /RPID_MISMATCH|does not match configured/.test(pt), untrustedOrigin: /UNTRUSTED/.test(pt), snippet: pt.slice(0, 160) };
  return o;
});
out.push(JSON.stringify(r, null, 1)); await b.close(); fs.mkdirSync('lc-out', { recursive: true }); fs.writeFileSync('lc-out/r.txt', out.join('\n') + '\n');
