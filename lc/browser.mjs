import { chromium } from 'playwright'; import fs from 'node:fs';
const L = 'https://gh-998852aeed494c54a7652d8edd383f34.ecs.ap-southeast-2.on.aws'; const out = [];
const b = await chromium.launch(); const ctx = await b.newContext(); const p = await ctx.newPage(); const seen = {};
const kind = u => /sentry\.io/.test(u) ? 'sentry' : /posthog/.test(u) ? 'posthog' : /google-analytics|googletagmanager|analytics\.google/.test(u) ? 'ga4' : null;
p.on('response', r => { const k = kind(r.url()); if (k) (seen[k] ||= []).push(r.status()); });
p.on('requestfailed', r => { const k = kind(r.url()); if (k) (seen[k] ||= []).push('FAILED ' + (r.failure()?.errorText || '')); });
const csp = []; p.on('console', m => { if (/Content Security Policy|violates/i.test(m.text())) csp.push(m.text().slice(0, 120)); });
const html = await (await fetch(L + '/')).text(); const js = [...html.matchAll(/\/assets\/[\w.-]+\.js/g)].map(m => m[0]); let all = ''; for (const j of new Set(js)) all += await (await fetch(L + j)).text();
out.push('bundle has: sentry DSN=' + /https:\/\/[0-9a-f]+@[\w.]*sentry\.io\/\d+/.test(all) + ' | posthog key=' + /phc_[A-Za-z0-9]{20,}/.test(all) + ' | GA id=' + /G-[A-Z0-9]{8,12}/.test(all));
await p.goto(L, { waitUntil: 'networkidle' }).catch(() => {}); await p.waitForTimeout(3000);
for (let i = 0; i < 12; i++) { await p.evaluate(i => { setTimeout(() => { throw new Error('tracking-audit test error ' + i + ' (safe to ignore)'); }, 10); }, i); await p.waitForTimeout(500); } await p.waitForTimeout(4000);
await p.evaluate(() => window.dispatchEvent(new PromiseRejectionEvent('unhandledrejection', { promise: Promise.resolve(), reason: new Error('tracking-audit rejection (safe to ignore)') }))).catch(() => {}); await p.waitForTimeout(3000);
const dsn = all.match(/https:\/\/([0-9a-f]+)@([\w.]*sentry\.io)\/(\d+)/);
if (dsn) { const [, k, host, pid] = dsn; const ev = { event_id: 'a'.repeat(32), timestamp: Date.now() / 1000, message: 'tracking-audit direct ingest test (safe to ignore)', level: 'info', platform: 'javascript' }; const env = JSON.stringify({ event_id: ev.event_id, sent_at: new Date().toISOString() }) + '\n' + JSON.stringify({ type: 'event' }) + '\n' + JSON.stringify(ev); const r = await fetch(`https://${host}/api/${pid}/envelope/?sentry_key=${k}&sentry_version=7`, { method: 'POST', body: env }); out.push('Sentry direct ingest: HTTP ' + r.status + ' ' + (await r.text()).slice(0, 80)); }
out.push('network responses by tracker: ' + JSON.stringify(seen)); out.push('CSP violations in console: ' + (csp.length ? JSON.stringify(csp) : 'none'));
await b.close(); fs.mkdirSync('lc-out', { recursive: true }); fs.writeFileSync('lc-out/r.txt', out.join('\n') + '\n');
