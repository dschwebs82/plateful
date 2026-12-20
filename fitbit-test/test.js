'use strict';
// One-off check: can this page read Fitbit data from the Google Health API with no server? The token stays in memory only.
const $ = s => document.querySelector(s), API = 'https://health.googleapis.com/v4/users/me/', KEY = 'fitbit-test.client';
const SCOPES = ['sleep', 'health_metrics_and_measurements', 'activity_and_fitness'].map(s => `https://www.googleapis.com/auth/googlehealth.${s}.readonly`).join(' ');
let token = '', report = [];
const say = (t, bad) => { $('#msg').textContent = t; $('#msg').className = bad ? 'bad' : ''; };
const pad = n => String(n).padStart(2, '0'), ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const ago = n => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return d; };
const hm = m => `${Math.floor(m / 60)} h ${Math.round(m % 60)} min`;
try { $('#cid').value = localStorage.getItem(KEY) || $('#cid').value; } catch (e) {}

async function call(path, body) {
  let r; try { r = await fetch(API + path, { method: body ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + token, Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body) }); }
  catch (e) { throw Error('BLOCKED: no answer reached the page (offline, or Google does not allow direct reads)'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Error(`${r.status} ${j.error?.status || ''}: ${(j.error?.message || 'no details').slice(0, 220)}`);
  return j;
}
const q = o => '?' + new URLSearchParams(o);
// field names only, for the report
const shape = (v, d = 0) => Array.isArray(v) ? (v.length ? `[${shape(v[0], d)}]` : '[]') : v && typeof v === 'object' ? d > 4 ? '{…}' : `{${Object.entries(v).map(([k, x]) => k + (x && typeof x === 'object' ? ':' + shape(x, d + 1) : '')).join(',')}}` : typeof v;
const findNum = (o, re) => { for (const [k, v] of Object.entries(o || {})) { if (re.test(k) && v !== '' && typeof v !== 'object' && isFinite(v)) return +v; if (v && typeof v === 'object' && !Array.isArray(v)) { const x = findNum(v, re); if (x != null) return x; } } return null; };
const findDate = o => { for (const [k, v] of Object.entries(o || {})) { if (v?.year) return `${v.year}-${pad(v.month)}-${pad(v.day)}`; if (v && typeof v === 'object') { const x = findDate(v); if (x) return x; } } return ''; };
const when = s => s ? ' on ' + new Date(s + 'T12:00').toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' }) : '';
const device = j => { const d = j.dataPoints?.find(p => p.dataSource?.device)?.dataSource.device; return d ? d.displayName || d.model || '' : ''; };

const CHECKS = [
  ['Sleep', async () => {
    const j = await call('dataTypes/sleep/dataPoints:reconcile' + q({ pageSize: 25, filter: `sleep.interval.civil_end_time >= "${ymd(ago(7))}"` }));
    const l = (j.dataPoints || []).filter(p => p.sleep?.interval?.endTime).sort((a, b) => a.sleep.interval.endTime < b.sleep.interval.endTime ? 1 : -1), s = (l.find(p => p.sleep.metadata?.mainSleep !== false) || l[0])?.sleep;
    if (!s) return [j, null];
    const a = num(s.summary?.minutesAsleep), st = (s.summary?.stagesSummary || []).filter(x => /deep|rem|light/i.test(x.type)).map(x => `${x.type.toLowerCase() === 'rem' ? 'REM' : x.type.toLowerCase()} ${hm(+x.minutes)}`).join(', ');
    return [j, a == null ? 'Found, no total' : hm(a), `Asleep, night ending${when(ymd(new Date(s.interval.endTime))).replace(' on', '')}${st ? '. ' + st : ''}`];
  }],
  ['Heart rate variability', async () => daily('daily-heart-rate-variability', /average.*milliseconds|rmssd/i, 'ms')],
  ['Resting heart rate', async () => daily('daily-resting-heart-rate', /beatsPerMinute|bpm/i, 'bpm')],
  ['Steps', async () => {
    const t = n => { const d = ago(n); return { date: { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() }, time: { hours: 0, minutes: 0, seconds: 0, nanos: 0 } }; };
    const j = await call('dataTypes/steps/dataPoints:dailyRollUp', { range: { start: t(0), end: t(-1) }, windowSizeDays: 1 }), n = num(j.rollupDataPoints?.at(-1)?.steps?.countSum);
    return [j, n == null ? null : n.toLocaleString(), 'So far today'];
  }]
];
const num = v => v == null || v === '' || !isFinite(v) ? null : +v;
async function daily(type, re, unit) {
  const j = await call(`dataTypes/${type}/dataPoints` + q({ pageSize: 10 })), l = (j.dataPoints || []).map(p => [findDate(p), findNum({ ...p, dataSource: null, name: null }, re)]).filter(x => x[1] != null).sort((a, b) => a[0] < b[0] ? 1 : -1)[0];
  return [j, l ? `${Math.round(l[1])} ${unit}` : null, l ? 'Latest' + when(l[0]).replace(' on', ',') : ''];
}
function show(name, big, note, bad) {
  const s = document.createElement('section'), h = document.createElement('h2'); h.textContent = name; s.append(h);
  if (big) { const b = document.createElement('b'); b.textContent = big; s.append(b); }
  const p = document.createElement('p'); p.textContent = note; p.className = bad ? 'bad' : 'soft'; s.append(p); $('#out').append(s);
}
async function run() {
  $('#out').replaceChildren(); report = ['Fitbit test report (no health numbers)']; let ok = 0, dev = ''; say('Reading from Google…');
  for (const [name, f] of CHECKS) {
    try { const [j, big, note] = await f(); if (big) ok++; dev ||= device(j); show(name, big, big ? note : 'Connected, but Google sent no recent data for this.'); report.push(`${name}: ${big ? 'OK' : 'EMPTY'} ${shape(j).slice(0, 900)}`); }
    catch (e) { show(name, '', e.message, 1); report.push(`${name}: FAILED ${e.message}`); }
  }
  if (dev) report.push('Device: ' + dev);
  say(ok === CHECKS.length ? `It works. All ${ok} came straight to this phone.${dev ? ' Device: ' + dev + '.' : ''}` : ok ? `${ok} of ${CHECKS.length} worked. Copy the report and send it to Claude.` : 'Nothing came through yet. Copy the report and send it to Claude.', !ok);
  $('#copy').hidden = false;
}
$('#f').addEventListener('submit', e => {
  e.preventDefault(); const id = $('#cid').value.trim();
  if (/^GOCSPX/.test(id)) { $('#cid').value = ''; return say("That's the client secret, not the client ID. Keep it private. Paste the one ending in .apps.googleusercontent.com.", 1); }
  if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(id)) return say('Paste the client ID. It ends in .apps.googleusercontent.com.', 1);
  if (!window.google?.accounts?.oauth2) return say("Google's sign-in hasn't loaded. Check the connection, then reload this page.", 1);
  try { localStorage.setItem(KEY, id); } catch (x) {}
  say('Waiting for Google sign-in…');
  google.accounts.oauth2.initTokenClient({ client_id: id, scope: SCOPES,
    callback: r => { if (r.error) return say('Google said: ' + (r.error_description || r.error), 1); token = r.access_token; if (!google.accounts.oauth2.hasGrantedAllScopes(r, ...SCOPES.split(' '))) say('Some boxes were left unchecked, so parts may fail.'); run().catch(x => say('Something broke: ' + x.message, 1)); },
    error_callback: x => say(x.type === 'popup_failed_to_open' ? 'Safari blocked the sign-in window. Allow pop-ups for this site and try again.' : x.type === 'popup_closed' ? 'The sign-in window was closed. If it showed an error, send Claude what it said.' : 'Sign-in failed: ' + x.type, 1)
  }).requestAccessToken();
});
$('#copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(report.join('\n\n')); say('Copied. Paste it to Claude.'); } catch (e) { say("Couldn't copy. Take a screenshot instead.", 1); } });
