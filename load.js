import http from 'k6/http';
import { check, sleep } from 'k6';
const BASE = 'https://gh-998852aeed494c54a7652d8edd383f34.ecs.ap-southeast-2.on.aws';
export const options = {
  discardResponseBodies: true,
  stages: [{ duration: '2m', target: 500 }, { duration: '2m', target: 2000 }, { duration: '2m', target: 2000 }, { duration: '20s', target: 0 }],
  // Stop early if the site is clearly failing.
  thresholds: { http_req_failed: [{ threshold: 'rate<0.10', abortOnFail: true, delayAbortEval: '40s' }] },
  summaryTrendStats: ['med', 'p(95)', 'p(99)'],
};
export default function () {
  const p = ['/', '/api/settings', '/api/payments/paddle/quote'][Math.floor(Math.random() * 3)];
  const r = http.get(BASE + p, { headers: { 'User-Agent': 'Mozilla/5.0 (GhaziLoadTest)' }, timeout: '20s', tags: { name: p } });
  check(r, { ok: (x) => x.status === 200 });
  sleep(3 + Math.random() * 4);
}
export function handleSummary(d) {
  const m = d.metrics, t = m.http_req_duration.values;
  const line = `shard=${__ENV.SHARD} requests=${m.http_reqs.values.count} rps=${m.http_reqs.values.rate.toFixed(0)} failed=${(m.http_req_failed.values.rate * 100).toFixed(2)}% med=${t.med.toFixed(0)}ms p95=${t['p(95)'].toFixed(0)}ms p99=${t['p(99)'].toFixed(0)}ms maxVUs=${m.vus_max.values.value}`;
  return { stdout: `\n::notice title=k6::${line}\n` };
}
