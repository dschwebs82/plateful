// Fitness side of Plateful: Fitbit data read straight from the Google Health API into this phone's storage.
// Loaded before app.js and shares its helpers (S, day, shift, esc, toast...), so nothing here runs until fitBoot().
const GH = { id: '274773811762-ascecuokalk8aeuj1mjm66hhih6ohosd.apps.googleusercontent.com', api: 'https://health.googleapis.com/v4/users/me/dataTypes/',
  scope: ['activity_and_fitness', 'health_metrics_and_measurements'].map(s => `https://www.googleapis.com/auth/googlehealth.${s}.readonly`).join(' ') };
const blankFit = () => ({ days: {}, rhr: {}, hr: {}, w: [], at: 0, dev: '', way: '' });
const fd = k => S.fit.days[k] || {}, some = v => v != null;
const mi = () => S.set.unit !== 'kg', toDist = mm => mm / (mi() ? 1609344 : 1e6), distUnit = () => mi() ? 'miles' : 'km', dist = mm => toDist(mm).toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const short = n => n < 1000 ? r0(n) : (n / 1000).toFixed(1).replace('.0', '') + 'k';

/* ---------- Google sign-in: one-hour, read-only tokens ---------- */
// With the helper (helper/worker.js) the phone also holds a locked key that fetches new tokens by itself.
const HELPER = '';
const TOK = 'plateful.google', KEEP = 'plateful.keep';
const kept = () => { try { return HELPER ? localStorage.getItem(KEEP) : null; } catch (e) { return null; } };
const setKeep = v => { try { v ? localStorage.setItem(KEEP, v) : localStorage.removeItem(KEEP); } catch (e) {} };
async function helper(path, body) { const r = await fetch(HELPER + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), j = await r.json(); if (!r.ok) throw Error(j.error || 'helper'); return j; }
async function trade(code, redirect, verifier, way) { const j = await helper('/start', { code, redirect, verifier }); setTok(j.token, +j.secs || 3600, way); if (j.keep) setKeep(j.keep); }
// true when there's a usable token, fetching a new one if the helper can
async function ready() {
  if (live()) return true; const k = kept(); if (!k) return false;
  try { const j = await helper('/refresh', { keep: k }); setTok(j.token, +j.secs || 3600, S.fit.way); return true; }
  catch (e) { if (e.message === 'invalid_grant') { setKeep(null); return false; } throw Error("Couldn't reach the sign-in helper. Check the connection and try again."); }
}
let tok = null, busy = false, fitMsg = '';
const live = () => tok && tok.until > Date.now() + 60000;
function setTok(t, secs, way) { tok = { t, until: Date.now() + secs * 1000 }; S.fit.way = way; try { localStorage.setItem(TOK, JSON.stringify(tok)); } catch (e) {} save(); }
function dropTok() { tok = null; try { localStorage.removeItem(TOK); } catch (e) {} }
const loadGoogle = () => lib('https://accounts.google.com/gsi/client');
let signMsg = '';
const waitSheet = () => ({ title: 'Connect Fitbit', body: `${signMsg ? `<p class="card" style="margin-bottom:14px">${esc(signMsg)}</p>` : ''}<p>Sign in with the Google account your Fitbit uses, and check every box it offers. Plateful can only read your activity, never change it.</p><p class="soft" style="margin:12px 0">The numbers go from Google to this phone and stay here.</p><button class="go wide" data-a="${S.fit.way === 'page' ? 'gPage' : 'gPopup'}">Sign in with Google</button><p class="soft" style="margin:22px 0 8px">Signed in, but nothing happened here?</p><button class="alt wide" data-a="${S.fit.way === 'page' ? 'gPopup' : 'gPage'}">Sign in another way</button>` });
const popupTrouble = x => { signMsg = (x.type === 'popup_failed_to_open' ? 'The sign-in window was blocked. Use "Sign in another way".' : x.type === 'popup_closed' ? 'The sign-in window was closed.' : 'Sign-in failed. Try again.'); stack = []; push(waitSheet); signMsg = ''; };
async function popupSignIn() {
  try { await loadGoogle(); } catch (e) { return toast("Google's sign-in didn't load. Check the connection."); }
  if (HELPER) return google.accounts.oauth2.initCodeClient({ client_id: GH.id, scope: GH.scope, ux_mode: 'popup',
    callback: async r => { if (r.error) return toast('Google said: ' + (r.error_description || r.error)); try { await trade(r.code, 'postmessage', undefined, 'popup'); done(); fitSync(); } catch (e) { toast("Sign-in didn't finish. Try again."); } },
    error_callback: popupTrouble }).requestCode();
  google.accounts.oauth2.initTokenClient({ client_id: GH.id, scope: GH.scope,
    callback: r => { if (r.error) return toast('Google said: ' + (r.error_description || r.error)); setTok(r.access_token, +r.expires_in || 3600, 'popup'); done(); fitSync(); },
    error_callback: popupTrouble
  }).requestAccessToken({ prompt: '' });
}
// whole-page sign-in, for when a pop-up can't report back to a Home Screen app
const homeUrl = () => new URL('./', location.href).href;
async function pageSignIn() {
  const state = uid() + uid(), raw = crypto.getRandomValues(new Uint8Array(48)), url = a => btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, ''), verifier = url(raw);
  try { localStorage.setItem(TOK + '.state', JSON.stringify({ state, verifier })); } catch (e) {}
  const extra = HELPER ? { response_type: 'code', access_type: 'offline', prompt: 'consent', code_challenge_method: 'S256', code_challenge: url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)))) } : { response_type: 'token' };
  location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: GH.id, redirect_uri: homeUrl(), scope: GH.scope, state, ...extra });
}
async function pageReturn() {
  const p = new URLSearchParams(/access_token=|error=/.test(location.hash) ? location.hash.slice(1) : location.search); if (!p.get('state') || !(p.get('code') || p.get('access_token') || p.get('error'))) return false;
  let want = {}; try { want = JSON.parse(localStorage.getItem(TOK + '.state')) || {}; localStorage.removeItem(TOK + '.state'); } catch (e) {}
  history.replaceState(null, '', location.pathname);
  if (!want.state || p.get('state') !== want.state) return false;
  if (p.get('error')) { fitMsg = 'Google sign-in was cancelled.'; return false; }
  if (p.get('access_token')) { setTok(p.get('access_token'), +p.get('expires_in') || 3600, 'page'); return true; }
  try { await trade(p.get('code'), homeUrl(), want.verifier, 'page'); return true; } catch (e) { fitMsg = "Sign-in didn't finish. Try again."; return false; }
}

/* ---------- reading from Google ---------- */
async function gh(path, body) {
  let r; try { r = await fetch(GH.api + path, { method: body ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + tok.t, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body) }); }
  catch (e) { throw Error("Couldn't reach Google. Check the connection."); }
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) { dropTok(); throw Error('SIGNIN'); }
  if (!r.ok) throw Error(/scope/i.test(j.error?.message || '') ? 'A permission box was left unchecked at sign-in.' : r.status === 429 ? 'Google is busy. Try again in a minute.' : `Google answered ${r.status}${j.error?.status ? ' ' + j.error.status : ''}.`);
  return j;
}
const civil = k => { const d = day(k); return { date: { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() }, time: { hours: 0, minutes: 0, seconds: 0, nanos: 0 } }; };
const fromCivil = c => c?.date?.year ? `${c.date.year}-${String(c.date.month).padStart(2, '0')}-${String(c.date.day).padStart(2, '0')}` : null;
async function rollup(type, from, to, span, use) { // `to` is included
  for (let a = from; a <= to; a = shift(a, span)) {
    const end = shift(a, span) > to ? shift(to, 1) : shift(a, span); let page, n = 0;
    do { const j = await gh(type + '/dataPoints:dailyRollUp', { range: { start: civil(a), end: civil(end) }, windowSizeDays: 1, ...(page ? { pageToken: page } : {}) }); for (const p of j.rollupDataPoints || []) { const k = fromCivil(p.civilStartTime); if (k && k <= to) use(k, p); } page = j.nextPageToken; } while (page && ++n < 20);
  }
}
async function listAll(path, filter, size, use) { let page, n = 0; do { const j = await gh(path + '?' + new URLSearchParams({ filter, pageSize: size, ...(page ? { pageToken: page } : {}) })); for (const p of j.dataPoints || []) use(p); page = j.nextPageToken; } while (page && ++n < 40); }
const secs = v => parseFloat(v) || 0, int = v => v == null || !isFinite(v) ? null : Math.round(+v);
const ZN = ['LIGHT', 'MODERATE', 'VIGOROUS', 'PEAK'];
async function fitSync(quiet) {
  if (PREVIEW) return toast('Fitbit updates work in the installed app.');
  if (busy) return; busy = true; fitMsg = ''; if (!stack.length) render();
  let on = false; try { on = await ready(); } catch (e) { fitMsg = e.message; }
  if (!on) { busy = false; if (!stack.length) render(); if (!quiet) fitMsg ? toast(fitMsg) : signIn(); return; }
  const F0 = S.fit, now = today(), from = F0.at ? [shift(key(new Date(F0.at)), -3), shift(now, -89)].sort()[1] : shift(now, -89), from0 = from, bad = [];
  const put1 = (k, o) => { F0.days[k] = { ...F0.days[k], ...o }; };
  const jobs = [
    ['steps', () => rollup('steps', from, now, 90, (k, p) => some(int(p.steps?.countSum)) && put1(k, { s: int(p.steps.countSum) }))],
    ['distance', () => rollup('distance', from, now, 90, (k, p) => some(int(p.distance?.millimetersSum)) && put1(k, { mm: int(p.distance.millimetersSum) }))],
    ['active calories', () => rollup('active-energy-burned', from, now, 90, (k, p) => some(int(p.activeEnergyBurned?.kcalSum)) && put1(k, { act: int(p.activeEnergyBurned.kcalSum) }))],
    ['calories burned', () => rollup('total-calories', from, now, 14, (k, p) => some(int(p.totalCalories?.kcalSum)) && put1(k, { cal: int(p.totalCalories.kcalSum) }))],
    ['zone minutes', () => rollup('active-zone-minutes', from, now, 90, (k, p) => { const z = p.activeZoneMinutes; if (z) put1(k, { zm: (+z.sumInFatBurnHeartZone || 0) + (+z.sumInCardioHeartZone || 0) + (+z.sumInPeakHeartZone || 0) }); })],
    ['heart rate zones', () => rollup('time-in-heart-rate-zone', from, now, 90, (k, p) => { const l = p.timeInHeartRateZone?.timeInHeartRateZones; if (l) put1(k, { z: ZN.map(n => Math.round(l.filter(x => x.heartRateZone === n).reduce((a, x) => a + secs(x.duration), 0) / 60)) }); })],
    ['floors', () => rollup('floors', from, now, 90, (k, p) => int(p.floors?.countSum) && put1(k, { fl: int(p.floors.countSum) }))],
    ['weight', () => rollup('weight', from, now, 90, (k, p) => { const g = p.weight?.weightGramsAvg; if (g > 0 && !S.weight[k]) S.weight[k] = r1(g / 1000 * (S.set.unit === 'kg' ? 1 : 2.20462)); })],
    ['resting heart rate', () => listAll('daily-resting-heart-rate/dataPoints', `daily_resting_heart_rate.date >= "${from}"`, 100, p => { const d = p.dailyRestingHeartRate, k = fromCivil(d); if (k && +d.beatsPerMinute) F0.rhr[k] = Math.round(d.beatsPerMinute); F0.dev = bare(p.dataSource?.device?.displayName || F0.dev).slice(0, 40); })],
    ['heart rate', async () => { // 10-minute averages for the day chart, kept for two weeks: [minute of day, average, low, high]
      const old = shift(now, -13), a = Object.keys(F0.hr).length && from > old ? from : old, got = {}; let page, n = 0;
      do { const j = await gh('heart-rate/dataPoints:rollUp', { range: { startTime: day(a).toISOString(), endTime: new Date().toISOString() }, windowSize: '600s', ...(page ? { pageToken: page } : {}) });
        for (const p of j.rollupDataPoints || []) { const h = p.heartRate, d = new Date(p.startTime); if (h?.beatsPerMinuteAvg > 0) (got[key(d)] ||= []).push([d.getHours() * 60 + d.getMinutes(), ...['Avg', 'Min', 'Max'].map(i => Math.round(h['beatsPerMinute' + i]))]); } page = j.nextPageToken; } while (page && ++n < 20);
      for (const k in got) F0.hr[k] = got[k].sort((x, y) => x[0] - y[0]); for (const k in F0.hr) if (k < old) delete F0.hr[k]; }],
    ['workouts', async () => { const got = [], from = F0.wz ? from0 : shift(now, -89); // once: read older workouts again, for their heart rate zones
      await listAll('exercise/dataPoints:reconcile', `exercise.interval.civil_start_time >= "${from}"`, 25, p => { const x = fromExercise(p); if (x) got.push(x); }); F0.w = [...F0.w.filter(x => x.k < from), ...got].sort((a, b) => a.t < b.t ? 1 : -1); F0.wz = 1; }]
  ];
  const res = await Promise.all(jobs.map(([n, f]) => f().then(() => null, e => ({ n, m: e.message }))));
  busy = false; for (const r of res) if (r) bad.push(r);
  const out = bad.find(b => b.m === 'SIGNIN');
  if (S.fit !== F0) return render(); // a backup was restored meanwhile
  if (bad.length < jobs.length) {
    F0.at = bad.some(b => ['steps', 'active calories'].includes(b.n)) ? F0.at : Date.now();
    // steps and active calories feed the food side
    for (const k in F0.days) if (k >= from) { const d = F0.days[k], o = { ...(S.health[k] || {}) }; if (some(d.s)) o.steps = d.s; if (some(d.act)) o.burned = d.act; if (some(o.steps) || some(o.burned)) S.health[k] = o; }
  }
  fitMsg = out ? 'Google signed you out partway through. Tap Update to finish.' : bad.length === jobs.length ? bad[0].m : bad.length ? `Couldn't get ${bad.map(b => b.n).join(', ')}. ${bad[0].m}` : '';
  save(); if (!stack.length) { const y = scrollY; render(); scrollTo(0, y); }
  if (!quiet) toast(fitMsg || 'Updated from Fitbit');
}
function fromExercise(p) {
  const e = p.exercise, i = e?.interval, k = fromCivil(i?.civilStartTime) || (i?.startTime && key(new Date(i.startTime))); if (!k) return null;
  const m = e.metricsSummary || {}, min = Math.round((secs(e.activeDuration) || (new Date(i.endTime) - new Date(i.startTime)) / 1000 || 0) / 60), t = i.civilStartTime?.time, hm = t ? `${String(t.hours || 0).padStart(2, '0')}:${String(t.minutes || 0).padStart(2, '0')}` : new Date(i.startTime).toTimeString().slice(0, 5);
  if (min < 1) return null;
  return { k, t: `${k}T${hm}`, n: String(e.displayName || e.exerciseType || 'Workout').slice(0, 60), min, kcal: int(m.caloriesKcal), hr: int(m.averageHeartRateBeatsPerMinute), zm: int(m.activeZoneMinutes), mm: int(m.distanceMillimeters), z: zoneMins(m.heartRateZoneDurations) };
}
const zoneMins = h => h ? ['lightTime', 'moderateTime', 'vigorousTime', 'peakTime'].map(i => Math.round(secs(h[i]) / 6) / 10) : null;

/* ---------- numbers ---------- */
// Strain, 0 to 10: minutes with the heart rate up, harder zones counting more, flattening toward the top.
const load = k => { const d = fd(k); return d.z ? d.z[1] + 2 * d.z[2] + 3 * d.z[3] : d.zm ?? null; };
const toTen = l => l == null ? null : 10 * (1 - Math.exp(-l / 70));
const strain = k => toTen(load(k));
// the same score for one workout
const effort = w => toTen(w.hand ? null : w.z ? w.z[1] + 2 * w.z[2] + 3 * w.z[3] : w.zm ?? null);
const effortColor = e => e < 2 ? '#a9d8dc' : e < 5 ? '#8fd06c' : e < 7.5 ? '#ffd257' : '#ff9d73';
const strainWord = s => s < 2 ? 'Light' : s < 5 ? 'Moderate' : s < 7.5 ? 'Hard' : 'Very hard';
const worn = k => some(fd(k).s) && fd(k).s > 0;
const avg = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : null, add = l => l.reduce((a, b) => a + (b || 0), 0);
function balance() {
  const t = today(), days = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => shift(t, -(a + i))).filter(worn), w = days(1, 7), b = days(8, 35);
  if (w.length < 4 || b.length < 14) return { need: 1 };
  const x = avg(w.map(k => load(k) || 0)), y = avg(b.map(k => load(k) || 0)), r = x / Math.max(y, 4);
  return r > 1.3 ? { h: 'A lot more than usual', p: 'The last 7 days were well above your normal month. A lighter day would fit well.' } : r < .75 ? { h: 'Lighter than usual', p: 'The last 7 days were below your normal month. There\'s room for a bigger day if you feel like it.' } : { h: 'Right about your usual', p: 'The last 7 days match your normal month. Keep doing what you\'re doing.' };
}
// no goals: rings fill toward your own average over the 30 days you wore it before that day
const usualOf = (i, k) => { const v = []; for (let d = shift(k, -1), n = 0; n < 60 && v.length < 30; n++, d = shift(d, -1)) if (worn(d) && some(fd(d)[i])) v.push(fd(d)[i]); return v.length > 4 ? avg(v) : null; };
const same = (a, b) => { const f = x => plain(x).split(' ')[0].replace(/(ing|s)$/, ''); return f(a) === f(b); };
// Fitbit workouts plus ones added by hand, leaving out a hand entry the Fitbit also recorded
const workouts = k => { const f = S.fit.w.filter(x => x.k === k); return [...f, ...(S.acts[k] || []).filter(a => !(a.worn && f.some(x => same(x.n, a.n)))).map(a => ({ k, n: a.n, min: a.min, kcal: a.k, hand: 1 }))]; };

/* ---------- pieces ---------- */
function ring(v, goal, color, size, w, label, inner = '') {
  const R = size / 2 - w / 2 - 1, C = 2 * Math.PI * R, arc = C * .78, f = goal ? Math.min(1, (v || 0) / goal) : 0, c = size / 2, g = `cx="${c}" cy="${c}" r="${R}" fill="none" stroke-width="${w}" stroke-linecap="round" transform="rotate(129.6 ${c} ${c})"`;
  return `<svg viewBox="0 0 ${size} ${size}" role="img" aria-label="${label}"><circle ${g} stroke="#ffffff26" stroke-dasharray="${arc} ${C}"/>${f > .004 ? `<circle ${g} stroke="${color}" stroke-dasharray="${arc * f} ${C}"/>` : ''}${inner}</svg>`;
}
const when = t => { const d = new Date(t), n = new Date(); return (key(d) === key(n) ? '' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ', ') + d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); };
const updater = () => `<div class="foot"><span>${busy ? 'Updating…' : S.fit.at ? 'Updated ' + when(S.fit.at) : 'Not connected yet'}</span><button data-a="fsync" ${busy ? 'disabled' : ''}>${S.fit.at ? 'Update' : 'Connect Fitbit'}</button></div>${fitMsg ? `<p style="margin-top:10px;font-size:14px">${esc(fitMsg)}</p>` : ''}`;
const dayName = k => k === today() ? 'Today' : k === shift(today(), -1) ? 'Yesterday' : day(k).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
const workLine = w => [`${r0(w.min)} min`, w.t && new Date(w.t).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }), w.hr && `${w.hr} bpm average`, w.mm > 1e5 && `${dist(w.mm)} ${distUnit()}`, w.hand && 'added by hand'].filter(Boolean).join(', ');
const workRow = w => { const e = effort(w), tag = w.hand ? 'div' : 'button'; return `<${tag} class="item work" ${w.hand ? '' : `data-a="fwo" data-v="${esc(w.t)}"`}><span class="eff" ${e == null ? '' : `style="background:${effortColor(e)}" aria-label="Effort ${e.toFixed(1)}, ${strainWord(e)}"`}>${e == null ? '–' : e.toFixed(1)}</span><span class="x"><span class="nm">${esc(w.n)}</span><span class="soft">${e == null ? '' : strainWord(e) + ', '}${workLine(w)}</span></span>${some(w.kcal) ? `<span class="k">${r0(w.kcal)} cal</span>` : ''}</${tag}>`; };
const workSheet = t => () => {
  const w = S.fit.w.find(x => x.t === t); if (!w) return { title: 'Workout', body: '<p>This workout is no longer in your Fitbit data.</p>' };
  const e = effort(w), past = S.fit.w.filter(x => x.t < t && same(x.n, w.n)).slice(0, 10).map(effort).filter(some), u = past.length > 2 ? avg(past) : null, mx = w.z && Math.max(...w.z, 1), nm = esc(w.n);
  return { title: nm, body: `<p class="soft">${dayName(w.k)}, ${workLine(w)}${some(w.kcal) ? `, ${r0(w.kcal)} cal` : ''}</p>${e == null ? '<p style="margin-top:14px">No heart rate was recorded for this workout, so there\'s no effort score.</p>' : `
  <div class="row" style="margin-top:14px;align-items:baseline"><b class="big">${e.toFixed(1)}</b><span class="x">${strainWord(e)} effort, out of 10</span></div><div class="meter"><i style="width:${e * 10}%"></i></div>
  ${u == null ? '' : `<p>${e > u + .5 ? 'Harder than' : e < u - .5 ? 'Easier than' : 'About the same as'} usual for ${nm}, which averages ${u.toFixed(1)}.</p>`}
  ${w.z ? `<h3 style="margin:20px 0 6px">Time in each heart rate zone</h3>${[['Light', '#a9d8dc'], ['Moderate', '#7fc25b'], ['Vigorous', '#ffd257'], ['Peak', '#ff8a5c']].map(([n, c], i) => `<div class="zrow"><span>${n}</span><span class="zbar"><i style="width:${w.z[i] / mx * 100}%;background:${c}"></i></span><b>${w.z[i] > 0 && w.z[i] < 1 ? '<1' : r0(w.z[i])} min</b></div>`).join('')}` : ''}
  <p class="soft" style="margin-top:16px">Effort counts the minutes your heart rate was raised. Vigorous minutes count double and peak minutes count triple. It's the same 0 to 10 scale as the day's strain.</p>`}` };
};

const clock = m => new Date(2000, 0, 1, 0, m).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
function heart() {
  const H = S.fit.hr[cur] || [], rk = Object.keys(S.fit.rhr).filter(k => k <= cur && k >= shift(cur, -7)).sort().at(-1), rest = rk && S.fit.rhr[rk];
  if (!H.length && !rest) return '';
  const now = cur === today(), lo = Math.min(...H.map(h => h[2])), hi = Math.max(...H.map(h => h[3])), last = H.at(-1), tiles = [[rest || '–', rk && rk !== cur ? 'resting, ' + sd(rk) : 'resting'], ...(H.length ? [[lo, 'lowest'], [hi, 'highest']] : [])];
  let chart = '<p class="soft" style="margin-top:8px">The chart covers the last two weeks.</p>';
  if (H.length > 1) {
    const b = Math.floor((Math.min(lo, rest || lo) - 5) / 10) * 10, t = Math.ceil((hi + 3) / 10) * 10, x = m => 30 + m / 1440 * 304, y = v => 8 + (t - v) / (t - b) * 124, runs = [];
    H.forEach((h, i) => { if (!i || h[0] - H[i - 1][0] > 30) runs.push([]); runs.at(-1).push(h); }); // leave a gap where it wasn't worn
    const mid = Math.round((b + t) / 20) * 10;
    chart = `<svg viewBox="0 0 340 158" style="width:100%;margin-top:12px" role="img" aria-label="Heart rate through the day, from ${lo} to ${hi} beats per minute">${[b, mid, t].map(v => `<line x1="30" x2="334" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="24" y="${y(v) + 4}" text-anchor="end" font-size="12" fill="var(--soft)">${v}</text>`).join('')}${runs.map(R => R.length < 2 ? `<circle cx="${x(R[0][0])}" cy="${y(R[0][1])}" r="2.5" fill="#e0533d"/>` : `<polygon points="${[...R.map(h => x(h[0]).toFixed(1) + ',' + y(h[3]).toFixed(1)), ...[...R].reverse().map(h => x(h[0]).toFixed(1) + ',' + y(h[2]).toFixed(1))].join(' ')}" fill="#ff8a5c" opacity=".28"/><polyline points="${R.map(h => x(h[0]).toFixed(1) + ',' + y(h[1]).toFixed(1)).join(' ')}" fill="none" stroke="#e0533d" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`).join('')}${rest ? `<line x1="30" x2="334" y1="${y(rest)}" y2="${y(rest)}" stroke="var(--act)" stroke-width="1.5" stroke-dasharray="5 5"/>` : ''}<g font-size="12" fill="var(--soft)"><text x="30" y="152">12 AM</text><text x="182" y="152" text-anchor="middle">Noon</text><text x="334" y="152" text-anchor="end">12 AM</text></g></svg><p class="soft">The line is the average every 10 minutes, and the shading runs from low to high.${rest ? ' Dashed line: resting.' : ''}</p>`;
  }
  return `<section><h2>Heart rate</h2>${H.length ? `<div class="row" style="margin-top:8px;align-items:baseline"><b class="big">${now ? last[1] : Math.round(avg(H.map(h => h[1])))}</b><span class="x">bpm${now ? `, around ${clock(last[0])}` : ' on average'}</span></div>` : ''}<div class="three" style="margin-top:12px">${tiles.map(([v, l]) => `<div><b style="font-size:22px">${v}</b><div class="soft">${l}</div></div>`).join('')}</div>${chart}</section>`;
}

/* ---------- screens ---------- */
function fToday() {
  const now = today(); if (cur > now) cur = now;
  const d = fd(cur), s = strain(cur), W = workouts(cur), eaten = sum(entries(cur)).k, z = d.z, b = cur === now ? balance() : null;
  const U = i => usualOf(i, cur), us = U('s');
  const mini = (i, c, f, l) => { const v = d[i], g = U(i); return `<div>${ring(v, g, c, 100, 9, `${l}: ${some(v) ? f(v) : 'no data'}${g ? `, usually ${f(g)}` : ''}`, g ? `<text x="50" y="48" text-anchor="middle" font-size="15" fill="#cfe6e8">usually</text><text x="50" y="68" text-anchor="middle" font-size="19" font-weight="700" fill="#fff">${f(g)}</text>` : '')}<b>${some(v) ? f(v) : '–'}</b><span>${l}</span></div>`; };
  return `<div class="hero"><div class="date"><button data-a="day" data-v="-1" aria-label="Previous day">‹</button><b>${dayName(cur)}</b><button data-a="day" data-v="1" aria-label="Next day" ${cur >= now ? 'disabled' : ''}>›</button></div>
  <div class="bigring">${ring(d.s, us, 'var(--b)', 320, 20, `${some(d.s) ? r0(d.s) : 'No'} steps${us ? `, usually ${r0(us)}` : ''}`, `<text x="160" y="172" text-anchor="middle" font-size="66" font-weight="700" fill="#fff">${some(d.s) ? r0(d.s) : '–'}</text><text x="160" y="204" text-anchor="middle" font-size="20" fill="#cfe6e8">steps</text>${us ? `<text x="160" y="284" text-anchor="middle" font-size="18" fill="#cfe6e8">usually ${r0(us)}</text>` : ''}`)}</div>
  <div class="tiles minis">${mini('zm', '#7fc25b', r0, 'zone min')}${mini('mm', '#9fc9ff', dist, distUnit())}${mini('cal', '#ff9d73', r0, 'cal burned')}</div>${updater()}</div>
  ${!S.fit.at && !S.sample ? `<section><div class="card"><h2>Bring in your Fitbit</h2><p style="margin:8px 0 14px">Sign in with Google once and the last 90 days fill in here. Steps and active calories go to the Food side too.</p><button class="go wide" data-a="fsync">Connect Fitbit</button></div></section>` : ''}
  ${heart()}
  <section><h2>Strain</h2>${s == null ? '<p class="soft" style="margin-top:6px">No heart rate data for this day.</p>' : `<div class="row" style="margin-top:8px;align-items:baseline"><b class="big">${s.toFixed(1)}</b><span class="x">${strainWord(s)}</span></div><div class="meter"><i style="width:${s * 10}%"></i></div>${z ? `<div class="three zones">${[['Moderate', z[1], '#7fc25b'], ['Vigorous', z[2], '#ffd257'], ['Peak', z[3], '#ff8a5c']].map(([n, v, c]) => `<div><span class="dot" style="background:${c};display:inline-block;width:10px;height:10px"></span> <b>${r0(v)} min</b><div class="soft">${n}</div></div>`).join('')}</div>` : ''}`}</section>
  ${b && (S.fit.at || S.sample) ? `<section><div class="card"><h2>${b.need ? 'Training balance' : b.h}</h2><p style="margin-top:6px">${b.need ? 'This fills in after about three weeks of Fitbit data.' : b.p}</p></div></section>` : ''}
  <section><div class="row"><h2 class="x">Workouts</h2><button class="plus" data-a="act" aria-label="Add an activity">+</button></div>${W.length ? W.map(workRow).join('') : '<p class="soft" style="margin-top:4px">None this day.</p>'}</section>
  <section><h2>Food and activity</h2><div class="two" style="margin-top:8px"><div><b class="big" style="font-size:30px">${eaten ? r0(eaten) : '–'}</b><div class="soft">calories eaten</div></div><div><b class="big" style="font-size:30px">${some(d.cal) ? r0(d.cal) : '–'}</b><div class="soft">calories burned${cur === now ? ' so far' : ', whole day'}</div></div></div></section>`;
}
function weekStats(s) {
  const now = today(), D = Array.from({ length: 7 }, (_, i) => shift(s, i)), past = D.filter(k => k <= now), full = past.filter(k => k < now && worn(k)), A1 = full.length ? full : past.filter(worn);
  const has = i => past.some(k => some(fd(k)[i]));
  return { D, past, s: has('s') ? add(past.map(k => fd(k).s)) : null, mm: has('mm') ? add(past.map(k => fd(k).mm)) : null, zm: has('zm') ? add(past.map(k => fd(k).zm)) : null, fl: has('fl') ? add(past.map(k => fd(k).fl)) : null,
    cal: avg(A1.map(k => fd(k).cal).filter(some)), as: avg(A1.map(k => fd(k).s)), st: avg(A1.map(strain).filter(some)), ex: past.filter(k => workouts(k).some(w => w.min >= 10)).length, rhr: avg(past.map(k => S.fit.rhr[k]).filter(some)) };
}
let fwk = 0;
function fWeek() {
  const now = today(), s = shift(wkStart(now), -7 * fwk), w = weekStats(s), n = w.past.length, p = weekStats(shift(s, -7));
  // a week in progress is compared with the same days last week
  const pd = p.D.slice(0, n), P = fwk ? p : { ...p, s: pd.some(worn) ? add(pd.map(k => fd(k).s)) : null, mm: add(pd.map(k => fd(k).mm)), zm: add(pd.map(k => fd(k).zm)), fl: add(pd.map(k => fd(k).fl)), ex: pd.filter(k => workouts(k).some(x => x.min >= 10)).length };
  const than = fwk ? 'than the week before' : 'than this point last week', best = w.past.filter(worn).sort((a, b) => fd(b).s - fd(a).s)[0];
  const delta = (a, b, f, u = '') => a == null || b == null || P.s == null ? '' : Math.abs(a - b) < 1e-6 || f(Math.abs(a - b)) === f(0) ? 'same as before' : `${a > b ? '▲' : '▼'} ${f(Math.abs(a - b))}${u} ${a > b ? 'more' : 'less'}`;
  const tile = (v, l, x) => `<div class="card"><b class="big" style="font-size:30px">${v}</b><div>${l}</div><div class="soft">${x || '&nbsp;'}</div></div>`;
  return `<div class="hero"><div class="date"><button data-a="fwk" data-v="1" aria-label="Previous week">‹</button><b>${fwk ? `${sd(w.D[0])} – ${sd(w.D[6])}` : 'This week'}</b><button data-a="fwk" data-v="-1" aria-label="Next week" ${fwk ? '' : 'disabled'}>›</button></div>
  <div class="stars">${w.D.map(k => { const v = fd(k).s, b = k === best, hit = b, top = best ? fd(best).s : 1; return `<button data-a="fday" data-v="${k}" ${k > now ? 'disabled' : ''} class="${b ? 'best' : ''}" aria-label="${day(k).toLocaleDateString(undefined, { weekday: 'long' })}: ${some(v) ? r0(v) + ' steps' + (b ? ', best day' : '') : 'no steps'}"><span>${day(k).toLocaleDateString(undefined, { weekday: 'short' })}</span><svg viewBox="0 0 40 40" aria-hidden="true">${hit ? `<circle cx="20" cy="20" r="19" fill="var(--b)"/><path d="M20 8.5l3.5 7.3 8 1.1-5.8 5.6 1.4 8L20 26.7l-7.1 3.8 1.4-8-5.8-5.6 8-1.100z" fill="#0f4a52"/>` : `<circle cx="20" cy="20" r="17" fill="none" stroke="#ffffff30" stroke-width="4"/>${v ? `<circle cx="20" cy="20" r="17" fill="none" stroke="var(--b)" stroke-width="4" stroke-dasharray="${v / top * 106.8} 107" transform="rotate(-90 20 20)"/>` : ''}`}</svg><b>${some(v) ? short(v) : '–'}</b></button>`; }).join('')}</div>
  <div style="text-align:center;margin-top:14px"><b class="big" style="font-size:52px">${w.s == null ? '–' : r0(w.s)}</b><div style="color:#cfe6e8;margin-top:4px">total steps</div><div style="margin-top:8px">${w.as ? `Average ${r0(w.as)} a day` : 'No steps yet'}${best ? `<br>Best day: ${day(best).toLocaleDateString(undefined, { weekday: 'long' })}, ${r0(fd(best).s)}` : ''}${w.s != null && P.s != null ? w.s === P.s ? `<br>Same as ${fwk ? 'the week before' : 'this point last week'}` : `<br>${w.s >= P.s ? '▲' : '▼'} ${r0(Math.abs(w.s - P.s))} ${w.s >= P.s ? 'more' : 'fewer'} ${than}` : ''}</div></div>${updater()}</div>
  <section class="two">${tile(w.mm == null ? '–' : dist(w.mm), 'total ' + distUnit(), delta(w.mm, P.mm, dist))}${tile(w.cal == null ? '–' : r0(w.cal), 'calories burned a day', delta(w.cal, p.cal, r0))}${tile(w.zm == null ? '–' : r0(w.zm), 'zone minutes', delta(w.zm, P.zm, r0))}${tile(w.ex, w.ex === 1 ? 'day exercising' : 'days exercising', delta(w.ex, P.ex, r0))}${tile(w.st == null ? '–' : w.st.toFixed(1), 'average strain', delta(w.st, p.st, x => x.toFixed(1)))}${w.fl ? tile(r0(w.fl), 'floors', delta(w.fl, P.fl, r0)) : tile(w.rhr == null ? '–' : r0(w.rhr), 'resting heart rate', delta(w.rhr, p.rhr, r0, ' bpm'))}</section>
  <section><p class="soft">${fwk ? 'Arrows compare with the week before.' : 'This week is still going, so totals are compared with the same days last week.'} Daily averages leave out today until it's over. Tap a day to open it.</p></section>`;
}
let fAll = false;
function fWork() {
  const t = today(), days = [...new Set([...S.fit.w.map(x => x.k), ...Object.keys(S.acts).filter(k => S.acts[k].length)])].filter(k => k <= t).sort().reverse(), L = fAll ? days : days.slice(0, 14), m = days.filter(k => k.slice(0, 7) === t.slice(0, 7)).flatMap(workouts);
  return `<div class="hero"><h1 style="font-size:36px;margin:12px 0 4px">Workouts</h1><div class="two" style="margin-top:12px"><div><b class="big">${m.length}</b><div style="color:#cfe6e8">this month</div></div><div><b class="big">${r0(add(m.map(x => x.min)))}</b><div style="color:#cfe6e8">minutes</div></div></div>${updater()}</div>
  <section><button class="go wide" data-a="act">Add one by hand</button></section>
  ${L.map(k => `<section><h3>${dayName(k)}</h3>${workouts(k).map(workRow).join('')}</section>`).join('') || '<section class="soft">Workouts your Fitbit records will show up here.</section>'}
  ${days.length > L.length ? `<section><button class="alt wide" data-a="fmore">Show ${days.length - L.length} more days</button></section>` : ''}`;
}
let fspan = 'week';
function fTrends() {
  const t = today(), K = Object.keys(S.fit.days).filter(k => worn(k) && k < t).sort(), D = Array.from({ length: 30 }, (_, i) => shift(t, i - 29)), mx = Math.max(1, ...D.map(k => fd(k).s || 0)) * 1.08, G = {};
  for (const k of K) (G[fspan === 'week' ? wkStart(k) : k.slice(0, 7)] ||= []).push(k);
  const rows = Object.keys(G).sort().reverse().map(id => { const l = G[id]; return `<div class="avg av"><span><b style="font-size:16px;font-weight:500">${fspan === 'week' ? 'Week of ' + sd(id) : day(id + '-01').toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</b><span class="soft" style="display:block">${nDays(l.length)}, ${r0(add(l.map(k => fd(k).zm)))} zone min</span></span><b>${r0(avg(l.map(k => fd(k).s)))}</b><b>${some(avg(l.map(k => fd(k).cal).filter(some))) ? r0(avg(l.map(k => fd(k).cal).filter(some))) : '–'}</b></div>`; }).join('');
  const H = Object.entries(S.fit.rhr).sort((a, b) => a[0] < b[0] ? -1 : 1).slice(-90); let chart = '<p class="soft" style="margin-top:6px">Not enough readings yet.</p>';
  if (H.length > 2) {
    let a = H[0][1]; const tr = H.map(([, v]) => a += (v - a) * .2), t0 = +day(H[0][0]), t1 = +day(H.at(-1)[0]), all = H.map(h => h[1]), lo = Math.min(...all) - 2, hi = Math.max(...all) + 2, x = k => 8 + (day(k) - t0) / (t1 - t0) * 324, y = v => 10 + (hi - v) / (hi - lo) * 120;
    chart = `<svg viewBox="0 0 340 160" style="width:100%;margin-top:10px" role="img" aria-label="Resting heart rate, now about ${Math.round(tr.at(-1))} beats per minute">${H.map(([k, v]) => `<circle cx="${x(k)}" cy="${y(v)}" r="3" fill="var(--d)"/>`).join('')}<polyline points="${H.map(([k], i) => x(k) + ',' + y(tr[i])).join(' ')}" fill="none" stroke="var(--act)" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/><g font-size="13" fill="var(--soft)"><text x="8" y="154">${sd(H[0][0])}</text><text x="332" y="154" text-anchor="end">${sd(H.at(-1)[0])}</text></g></svg><p class="soft">Now about ${Math.round(tr.at(-1))} bpm. Follow the line, not single dots: readings are less exact without wearing the Fitbit overnight.</p>`;
  }
  const L30 = D.filter(k => worn(k) && k < t), m30 = avg(L30.map(k => fd(k).s)) || 0, b30 = Math.max(0, ...L30.map(k => fd(k).s));
  return `<div class="hero"><h1 style="font-size:36px;margin:12px 0 4px">Trends</h1><div class="two" style="margin-top:12px"><div><b class="big">${L30.length ? r0(avg(L30.map(k => fd(k).s))) : '–'}</b><div style="color:#cfe6e8">average steps, 30 days</div></div><div><b class="big">${b30 ? r0(b30) : '–'}</b><div style="color:#cfe6e8">best day</div></div></div>${updater()}</div>
  <section><h2>Steps, last 30 days</h2><div class="bars" style="gap:2px">${D.map(k => `<div style="height:${(fd(k).s || 0) / mx * 100}%;background:var(--l)" title="${sd(k)}: ${r0(fd(k).s)}"></div>`).join('')}${m30 ? `<hr style="bottom:${m30 / mx * 100}%">` : ''}</div><div class="row soft" style="justify-content:space-between"><span>${sd(D[0])}</span><span>${m30 ? 'Dashed line: average' : ''}</span><span>Today</span></div></section>
  <section><h2>Daily averages</h2><div class="seg plain" role="group">${[['week', 'By week'], ['month', 'By month']].map(([v, n]) => `<button data-a="fspan" data-v="${v}" aria-pressed="${fspan === v}">${n}</button>`).join('')}</div>${rows ? `<div class="avg soft"><span></span><span>Steps</span><span>Burned</span></div>${rows}` : '<p class="soft">Nothing yet.</p>'}</section>
  <section><h2>Resting heart rate</h2>${chart}</section>
  <section><p class="soft">${S.fit.dev ? `Connected to ${esc(S.fit.dev)}. ` : ''}Strain and workout effort are Plateful's own 0 to 10 scores. They add up the minutes your heart rate was raised, with harder zones counting more. They aren't medical advice.</p>${S.fit.at && (live() || kept()) ? '<button class="alt wide" style="margin-top:14px" data-a="unfit">Disconnect Fitbit</button>' : ''}</section>`;
}
const signIn = () => !S.fit.at || (HELPER && !kept()) ? push(waitSheet) : S.fit.way === 'page' ? pageSignIn() : popupSignIn();
const FA = {
  side(v) { side = v; view = v === 'fit' ? 'ftoday' : 'today'; try { localStorage.setItem('plateful.side', v); } catch (e) {} if (cur > today() && v === 'fit') cur = today(); if (v === 'fit' && !PREVIEW && !live() && !kept()) loadGoogle().catch(() => {}); render(); scrollTo(0, 0); fitAuto(); },
  fsync() { if (PREVIEW) return toast('Fitbit updates work in the installed app.'); if (live() || kept()) return fitSync(); signIn(); },
  async unfit() { const k = kept(); setKeep(null); dropTok(); fitMsg = ''; render(); toast('Disconnected. Your history stays here.'); if (k) helper('/stop', { keep: k }).catch(() => {}); },
  gPopup() { popupSignIn(); }, gPage() { pageSignIn(); },
  fwk(v) { fwk = Math.max(0, fwk + +v); render(); }, fday(v) { cur = v; view = 'ftoday'; render(); scrollTo(0, 0); },
  fwo(v) { push(workSheet(v)); },
  fmore() { fAll = true; const y = scrollY; render(); scrollTo(0, y); }, fspan(v) { fspan = v; const y = scrollY; render(); scrollTo(0, y); }
};
// refresh on opening while the hour-long sign-in is still good
function fitAuto() { if (!PREVIEW && (live() || kept()) && S.fit.at && Date.now() - S.fit.at > 6e5) fitSync(true); }
let side = 'food';
function fitBoot() {
  try { side = localStorage.getItem('plateful.side') === 'fit' ? 'fit' : 'food'; tok = JSON.parse(localStorage.getItem(TOK)); if (!live()) dropTok(); } catch (e) {}
  if (PREVIEW && !S.fit.at && !Object.keys(S.fit.days).length) fitSample();
  if (PREVIEW && S.sample && S.fit.w.some(w => !w.z)) { S.fit.w = []; fitSample(); }
  if (PREVIEW && S.sample && !Object.keys(S.fit.hr).length) sampleHeart();
  if (side === 'fit') view = 'ftoday'; render();
  if (PREVIEW) return;
  pageReturn().then(ok => { if (ok || fitMsg) { side = 'fit'; view = 'ftoday'; render(); } if (ok) return fitSync(); if (!live() && !kept() && (side === 'fit' || S.fit.at)) loadGoogle().catch(() => {}); fitAuto(); });
}
function fitSample() {
  for (let i = 0; i < 60; i++) { const k = shift(today(), -i), wv = [.2, -.15, .35, 0, .1, -.4, .25][(i * 3) % 7], s = i ? Math.round(11200 * (1 + wv) + i * 137 % 900) : 8432, hard = i % 3 === 1; S.fit.days[k] = { s, mm: s * 640, cal: 1750 + Math.round(s * .045), act: Math.round(s * .04), zm: hard ? 64 : 18 + i % 9, z: hard ? [60, 30, 15, 1] : [40, 18 + i % 9, 0, 0] }; S.fit.rhr[k] = 62 + [0, 1, -1, 2, 0][i % 5] + Math.round(i / 30); if (hard) S.fit.w.push({ k, t: k + (i % 2 ? 'T17:30' : 'T09:10'), n: i % 2 ? 'Ballet' : 'Walking', min: i % 2 ? 60 : 42, kcal: i % 2 ? 290 : 210, hr: i % 2 ? 118 : 109, mm: i % 2 ? null : 3500000, z: i % 2 ? [14, 30 - i % 5, 14 + i % 4, i % 3] : [20, 18 + i % 4, i % 3, 0] }); S.health[k] = { steps: s, burned: S.fit.days[k].act }; }
}
function sampleHeart() {
  const n = new Date(), stop = n.getHours() * 60 + n.getMinutes();
  for (let i = 0; i < 14; i++) { const l = []; for (let m = 410; m < 1330 && (i || m < Math.max(stop, 700)); m += 10) { const gym = i % 3 === 1 && m >= 1050 && m < 1110, walk = m > 720 && m < 760, v = Math.round(74 + 7 * Math.sin(m / 47 + i) + 4 * Math.sin(m / 13) + (gym ? 46 : walk ? 24 : 0)); l.push([m, v, v - 6, v + 9]); } S.fit.hr[shift(today(), -i)] = l; }
}
