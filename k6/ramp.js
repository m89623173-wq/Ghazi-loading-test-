// Student-browsing load: public pages + (optionally) logged-in quota calls. One request every THINK_MIN..THINK_MAX s per virtual user.
import http from 'k6/http';
import { check, sleep } from 'k6';
import { SharedArray } from 'k6/data';

const T = (__ENV.TARGET_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const MAX = Number(__ENV.MAX_VUS || 100), RAMP = Number(__ENV.RAMP || 30), HOLD = Number(__ENV.HOLD || 60);
const TMIN = Number(__ENV.THINK_MIN || 2), TMAX = Number(__ENV.THINK_MAX || 4);
const tokens = __ENV.TOKENS_FILE ? new SharedArray('tokens', () => JSON.parse(open(__ENV.TOKENS_FILE))) : [];
const s = (x) => `${Math.max(1, Math.round(x))}s`;
export const options = {
  scenarios: { students: { executor: 'ramping-vus', startVUs: 0, gracefulRampDown: '10s', gracefulStop: '20s', stages: [
    { duration: s(RAMP * 0.3), target: Math.max(1, Math.round(MAX * 0.2)) }, { duration: s(RAMP * 0.7), target: MAX }, { duration: s(HOLD), target: MAX }, { duration: '10s', target: 0 } ] } },
  systemTags: ['status', 'method', 'name', 'scenario', 'expected_response'],
  thresholds: { http_req_failed: [{ threshold: 'rate<0.10', abortOnFail: true, delayAbortEval: '20s' }] },  // stop early if >10% fail
  summaryTrendStats: ['avg', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};
const UA = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36';
const PUBLIC = [['/', 6], ['/api/jobs', 30], ['/api/jobs/official-sources', 10], ['/api/settings', 10], ['/api/health', 6], ['/api/leaderboard', 8], ['/api/live/status', 4], ['/api/jobs/sync-log-latest', 4]];
const AUTHED = ['/api/jobs/candidate/quota', '/api/candidate/quiz-quota', '/api/ai/mentor/quota'];
function pickPublic() { let r = Math.random() * 78; for (const [p, w] of PUBLIC) { if ((r -= w) < 0) return p; } return '/api/health'; }
export default function () {
  let path, headers = { 'User-Agent': UA, 'Accept-Encoding': 'gzip' };
  if (tokens.length && Math.random() < 0.3) { path = AUTHED[Math.floor(Math.random() * AUTHED.length)]; headers.Authorization = 'Bearer ' + tokens[__VU % tokens.length]; }
  else path = pickPublic();
  const res = http.get(T + path, { headers, timeout: '15s', tags: { name: path } });
  check(res, { 'status 200': (r) => r.status === 200 });
  sleep(TMIN + Math.random() * (TMAX - TMIN));
}
