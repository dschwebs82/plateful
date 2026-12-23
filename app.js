'use strict';
/* Plateful: everything is stored on this device. Food = nutrients per 100 g plus servings [{l,g}]. */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const num = v => { const x = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(x) && x >= 0 ? x : null; };
const r0 = x => Math.round(x || 0).toLocaleString();
const r1 = x => +(x || 0).toFixed(1);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const key = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const day = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const shift = (k, n) => { const d = day(k); d.setDate(d.getDate() + n); return key(d); };
const today = () => key(new Date());
const PREVIEW = /claude/.test(location.hostname) || 'claude' in window;
const MEALS = [['b', 'Breakfast'], ['l', 'Lunch'], ['d', 'Dinner'], ['s', 'Snacks']];
const COL = { b: 'var(--b)', l: 'var(--l)', d: 'var(--d)', s: 'var(--s)' };
const NUT = ['k', 'p', 'c', 'f', 'fib', 'sug', 'add', 'sat', 'na'];

/* ---------- storage ---------- */
const STORE = 'plateful.v1';
const blank = () => ({ v: 1, set: { target: null, back: 50, unit: 'lb', key: '', mode: 'pts', week: 0, goal: {}, carry: null, streak: 1, body: {}, tips: 1, first: 0 }, foods: [], log: {}, health: {}, weight: {}, miss: [], hist: null, hz: null, memo: [], acts: {}, fit: blankFit() });
function merge(o) { const b = blank(); return { ...b, ...o, memo: Array.isArray(o.memo) ? o.memo : [], acts: o.acts && typeof o.acts === 'object' ? o.acts : {}, fit: { ...b.fit, ...(o.fit || {}) }, set: { ...b.set, ...(o.set || {}) } }; }
// a restored file is checked: only names, brands, servings and notes may hold special characters
const FREE = ['name', 'brand', 'kw', 'l', 't', 'n', 'miss'], bare = x => String(x).replace(/[<>"'`&]/g, '');
const clean = (v, k) => typeof v === 'string' ? (FREE.includes(k) ? v : bare(v)) : Array.isArray(v) ? v.map(x => clean(x, k)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([a, b]) => [bare(a), clean(b, a)])) : v;
let S = blank(), hadData = false;
try { const t = localStorage.getItem(STORE); if (t) { S = merge(JSON.parse(t)); hadData = true; } } catch (e) {}
function save() {
  try { localStorage.setItem(STORE, JSON.stringify(S)); }
  catch (e) { toast("This phone wouldn't save that. Storage may be full or turned off."); }
}

/* ---------- nutrition ---------- */
const scale = (n, g) => { const o = {}; for (const i of NUT) if (n[i] != null) o[i] = n[i] * g / 100; return o; };
const grams = e => e.qty * e.sv.g;
const eat = e => scale(e.food.n, grams(e));
// added sugar per 100 g: from the label, or none for whole foods and foods with no sugar at all; null when unknown
const addOf = f => { const v = f.n.add ?? (/^b\d/.test(f.id) ? BASIC.find(b => b.id === f.id)?.n.add : null); return v != null ? v : f.whole || (f.n.sug != null && f.n.sug < .5) ? 0 : null; };
const addG = e => { const v = addOf(e.food); return v == null ? null : v * grams(e) / 100; };
const ADD_LIMIT = () => S.set.goal.add || 25;
// foods with calories but no added sugar number, such as quick calories and restaurant drinks
const noSug = l => l.filter(e => addG(e) == null && eat(e).k >= 5).length;
function sum(list) {
  const t = {}; for (const i of NUT) t[i] = 0;
  for (const e of list) { const n = eat(e); for (const i of NUT) t[i] += n[i] || 0; }
  return t;
}
/* Score, 1 to 10: starts at 5. Protein and fiber raise it; sugar, saturated fat and sodium lower it, all per 100 kcal. */
function score(food) {
  const n = food.n;
  if (!(n.k >= 5) || n.p == null || n.sat == null || (n.sug == null && n.add == null && !food.whole)) return null;
  const per = v => (v || 0) / n.k * 100;
  const sugar = food.whole ? 0 : n.add != null ? per(n.add) : per(Math.max(0, n.sug - 2 * (n.fib || 0)));
  const s = 5 + Math.min(3, per(n.p) * .4) + Math.min(3, per(n.fib)) - Math.min(3, sugar * .2) - Math.min(3, per(n.sat) * .7) - Math.min(2, per(n.na) / 200);
  return Math.max(1, Math.min(10, Math.round(s)));
}
function dayScore(list) {
  let a = 0, b = 0;
  for (const e of list) { const s = score(e.food), k = eat(e).k; if (s && k) { a += s * k; b += k; } }
  return b ? Math.round(a / b) : null;
}
const badge = s => `<span class="sc ${s == null ? '' : s >= 7 ? 'hi' : s >= 4 ? 'mid' : 'lo'}" aria-label="${s == null ? 'No score' : 'Score ' + s + ' of 10'}">${s ?? '–'}</span>`;
const entries = k => S.log[k] || [];

/* Points: Plateful's own measure. 50 calories is 1 point, less for high-scoring foods (30% off at 10) and more for low ones (24% extra at 1). */
const pts = () => S.set.mode !== 'kcal';
const toPts = (food, k) => { const s = score(food); return Math.round(k / 50 * (s == null ? 1 : 1.3 - .06 * s)); };
const U = e => pts() ? toPts(e.food, eat(e).k) : eat(e).k;
const total = l => l.reduce((a, e) => a + U(e), 0);
// her own entries count only when the Fitbit wasn't worn, so nothing is counted twice
const extraAct = k => (S.acts[k] || []).reduce((a, x) => a + (x.worn ? 0 : x.k), 0);
const burned = k => (S.health[k]?.burned || 0) + extraAct(k);
const inU = k => pts() ? Math.round(k / 50) : Math.round(k);
const unit = n => pts() ? (n === 1 ? 'point' : 'points') : 'calories';
const goal = i => S.set.goal[i] || (S.set.target || 0) * { p: .2 / 4, c: .5 / 4, f: .3 / 9 }[i];
const wkStart = k => shift(k, -((day(k).getDay() - S.set.first + 7) % 7));
const week = k => { const s = wkStart(k); return Array.from({ length: 7 }, (_, i) => shift(s, i)); };
/* The weekly extra is set aside from the daily target, so target x 7 stays the whole week's total. */
const dayBudget = () => inU(Math.max(0, (S.set.target || 0) - (S.set.week || 0) / 7));
/* Food uses the daily budget first, then activity, then the weekly extra (which restarts on the chosen first day). */
function usage(k) {
  const E = total(entries(k)), D = dayBudget(), A = inU(burned(k) * S.set.back / 100), over = Math.max(0, E - D), act = Math.min(over, A);
  return { E, D, A, act, wk: over - act };
}
function status(k) {
  const u = usage(k), before = week(k).filter(d => d < k).reduce((a, d) => a + usage(d).wk, 0), pool = Math.max(0, inU(S.set.week) - before);
  return { ...u, actLeft: u.A - u.act, weekLeft: Math.max(0, pool - u.wk), over: Math.max(0, u.wk - pool) };
}
function streak() {
  let k = today(), n = 0; if (!entries(k).length) k = shift(k, -1);
  while (entries(k).length) { n++; k = shift(k, -1); }
  const c = S.set.carry; return n + (c && k < c.from ? c.n : 0);
}

/* ---------- views ---------- */
let view = 'today', cur = today(), lastToday = today();
function render() {
  const fit = side === 'fit'; document.documentElement.classList.toggle('fit', fit);
  $('#tabs').innerHTML = (fit ? [['ftoday', 'Today'], ['fweek', 'Week'], null, ['fwork', 'Workouts'], ['ftrends', 'Trends']] : [['today', 'Today'], ['foods', 'My foods'], null, ['trends', 'Progress'], ['set', 'Settings']]).map(t => t
    ? `<button data-a="tab" data-v="${t[0]}" ${view === t[0] ? 'aria-current="page"' : ''}>${t[1]}</button>`
    : `<button class="add" data-a="${fit ? 'act' : 'add'}" aria-label="${fit ? 'Add activity' : 'Add food'}">+</button>`).join('');
  const sides = `<div class="sides" role="group" aria-label="Side">${[['food', 'Food'], ['fit', 'Fitness']].map(([v, n]) => `<button data-a="side" data-v="${v}" aria-pressed="${side === v}">${n}</button>`).join('')}</div>`;
  $('#app').innerHTML = { today: vToday, foods: vFoods, trends: vTrends, set: vSet, ftoday: fToday, fweek: fWeek, fwork: fWork, ftrends: fTrends }[view]().replace('<div class="hero">', '<div class="hero">' + sides);
}
function plate(list, st) {
  const R = 132, C = 2 * Math.PI * R, tot = st.E, bud = st.D, den = Math.max(bud, tot, 1);
  let at = 0;
  const arcs = MEALS.map(([m]) => {
    const len = total(list.filter(e => e.meal === m)) / den * C, o = at; at += len;
    return len > 1 ? `<circle cx="160" cy="160" r="${R}" fill="none" style="stroke:${COL[m]}" stroke-width="22" stroke-dasharray="${Math.max(0, len - 3)} ${C}" stroke-dashoffset="${-o}" transform="rotate(-90 160 160)"/>` : '';
  }).join('');
  const left = bud - tot;
  return `<svg class="plate" viewBox="0 0 320 320" role="img" aria-label="${r0(tot)} of ${r0(bud)} ${unit(bud)} eaten">
  <ellipse cx="160" cy="168" rx="154" ry="152" fill="#4e0d2b"/><circle cx="160" cy="160" r="154" fill="#fff"/><circle cx="160" cy="160" r="${R}" fill="none" stroke="#f0e2e8" stroke-width="22"/>${arcs}
  <circle cx="160" cy="160" r="108" fill="#fdf8fa" stroke="#eadfe4" stroke-width="2"/>
  <text x="160" y="166" text-anchor="middle" font-size="62" font-weight="700" fill="#2b1320">${r0(left >= 0 ? left : st.over || -left)}</text>
  <text x="160" y="194" text-anchor="middle" font-size="19" fill="#6d5160">${left >= 0 ? unit(left) + ' left' : st.over ? unit(st.over) + ' over' : 'from extras'}</text>
  <text x="160" y="112" text-anchor="middle" font-size="16" fill="#6d5160">${r0(tot)} of ${r0(bud)}</text></svg>`;
}
function vToday() {
  const L = entries(cur), t = sum(L), h = S.health[cur] || {}, sc = dayScore(L), now = today(), st = status(cur), run = streak();
  const label = cur === now ? 'Today' : cur === shift(now, -1) ? 'Yesterday' : cur === shift(now, 1) ? 'Tomorrow' : day(cur).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  return `<div class="hero"><div class="date"><button data-a="day" data-v="-1" aria-label="Previous day">‹</button><b>${label}</b><button data-a="day" data-v="1" aria-label="Next day" ${cur >= shift(now, 13) ? 'disabled' : ''}>›</button></div>
  <div class="week">${week(cur).map(k => { const n = entries(k).length, u = n && usage(k); return `<button data-a="goto" data-v="${k}" ${k > shift(now, 13) ? 'disabled' : ''} ${k === cur ? 'aria-current="date"' : ''} aria-label="${day(k).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}${n ? (k > now ? ', planned' : ', logged') : ''}"><span>${day(k).toLocaleDateString(undefined, { weekday: 'narrow' })}</span><b>${day(k).getDate()}</b><i class="${!n ? '' : k > now ? 'plan' : u.wk ? 'some' : 'in'}"></i></button>`; }).join('')}</div>
  ${S.set.target ? `<div class="seg" role="group" aria-label="Main number"><button data-a="mode" data-v="pts" aria-pressed="${pts()}">Points</button><button data-a="mode" data-v="kcal" aria-pressed="${!pts()}">Calories</button></div>` + plate(L, st) : `<form id="setup" class="stackv" style="padding:30px 6px"><h1 style="font-size:38px;line-height:1.05">What's your daily calorie target?</h1><input id="f-first" type="number" inputmode="numeric" min="1" placeholder="Calories per day" aria-label="Calories per day" style="background:#fff;color:#2b1320" required><button class="go" style="background:var(--b);color:#2b1320">Start tracking</button><button type="button" style="background:#ffffff24;font-weight:700" data-a="calc">Work it out from height and weight</button><p style="color:#f3d3e0;font-size:14px">A doctor or dietitian can help pick a number. You can change it any time in Settings.</p></form>`}
  ${S.set.target ? `<div class="tiles"><div><b>${r0(st.actLeft)}</b><span>Activity left</span></div><div><b>${sc == null ? '–' : sc + '/10'}</b><span>Score</span></div><div><b>${S.set.week ? r0(st.weekLeft) : '–'}</b><span>Weekly extra</span></div></div>
  <div class="macros">${[['Protein', t.p, goal('p'), ' g', 'p'], ['Carbs', t.c, goal('c'), ' g', 'c'], ['Fat', t.f, goal('f'), ' g', 'f'], ['Added sugar', L.reduce((a, e) => a + (addG(e) || 0), 0), ADD_LIMIT(), ' g', 'add'], ['Calories', t.k, S.set.target, '', 'k']].map(([n, v, g, x, id]) => `<button type="button" class="mac" data-a="why" data-v="${id}" aria-label="${n}: see which foods it came from"><span>${n}</span><div class="bar"><i style="width:${g ? Math.min(100, v / g * 100) : 0}%${n === 'Added sugar' && g && v > g ? ';background:var(--d)' : ''}"></i></div><b>${r0(v)}${n === 'Added sugar' && noSug(L) ? '+' : ''}</b><span>${g ? `of ${r0(g)}${x}` : 'g so far'}</span></button>`).join('')}</div>
  ${noSug(L) ? `<p style="color:#f3d3e0;font-size:13px;margin-top:8px;text-align:center">+ ${noSug(L)} ${noSug(L) === 1 ? 'food has' : 'foods have'} no added sugar listed, so the real total may be higher.</p>` : ''}` : ''}
  <div class="foot">${S.set.streak && run ? `<span>${r0(run)} ${run === 1 ? 'day' : 'days'} logged in a row</span>` : '<span></span>'}<button data-a="scanNow">Scan barcode</button></div></div>
  ${S.sample ? `<section><div class="card row"><span class="x soft">Sample day, so you can look around. Camera scanning and the online food databases work only in the installed app.</span><button class="alt" data-a="wipeSample">Clear</button></div></section>` : ''}
  ${memoDue().length ? `<section><div class="card"><h2>Don't forget</h2>${memoDue().map(memoRow).join('')}</div></section>` : ''}
  ${S.set.target && S.set.tips && cur === now && st.over > 0 && S.hush !== now ? ideas() : ''}
  <section style="padding-top:6px">${MEALS.map(([m, name]) => {
    const l = L.filter(e => e.meal === m), prev = !l.length && entries(shift(cur, -1)).some(e => e.meal === m);
    return `<div class="meal"><header><span class="dot" style="background:${COL[m]}"></span><h2>${name}</h2>${l.length ? `<b>${r0(total(l))}</b>` : ''}<button class="plus" data-a="add" data-v="${m}" aria-label="Add to ${name}">+</button></header>
    ${l.map(e => `<button class="item" data-a="edit" data-v="${esc(e.id)}">${badge(score(e.food))}<span class="x"><span class="nm">${esc(e.food.name)}</span><span class="soft">${esc(amount(e))}</span></span><span class="k">${r0(U(e))}</span></button>`).join('')}
    ${prev ? `<button class="soft" style="padding:0;text-decoration:underline" data-a="repeat" data-v="${m}">Repeat the day before</button>` : ''}</div>`;
  }).join('')}</section>
  ${cur > now ? '<section class="soft">Planned ahead. These foods count on the day itself, not today.</section>' : `<section><div class="card"><div class="row"><h2 class="x">Activity</h2><button class="alt" style="background:var(--bg)" data-a="health">Edit totals</button></div>
  <div class="two" style="margin-top:8px"><div><b class="big" style="font-size:30px">${h.steps == null ? '–' : r0(h.steps)}</b><div class="soft">steps</div></div><div><b class="big" style="font-size:30px">${h.burned == null && !extraAct(cur) ? '–' : r0(burned(cur))}</b><div class="soft">active calories, ${S.set.back}% added back</div></div></div>${extraAct(cur) && h.burned != null ? `<p class="soft" style="margin-top:8px">${r0(h.burned)} from Fitbit plus ${r0(extraAct(cur))} you added.</p>` : ''}
  ${(S.acts[cur] || []).length ? `<div style="margin-top:8px">${S.acts[cur].map(x => `<button class="item" data-a="actEdit" data-v="${esc(x.id)}"><span class="x"><span class="nm">${esc(x.n)}</span><span class="soft">${r0(x.min)} min, ${EFF[x.lv].toLowerCase()}${x.worn ? ', in the Fitbit number' : ''}</span></span><span class="k">${r0(x.k)} cal</span></button>`).join('')}</div>` : ''}
  <button class="${cur === now ? 'alt' : 'go'} wide" style="margin-top:14px${cur === now ? ';background:var(--bg);font-weight:700' : ''}" data-a="act">Add activity</button>${cur === now ? fitBtn() : ''}</div></section>`}
  <section><div class="row"><h2 class="x">Notes</h2><button class="plus" data-a="memo" aria-label="Add a note">+</button></div>${(l => l.length ? l.map(memoRow).join('') : `<p class="soft" style="margin-top:4px">${S.memo.length ? 'No other notes.' : 'Foods to try, things to buy, anything to remember.'}</p>`)(S.memo.filter(m => !memoDue().includes(m) && !(m.d && m.d < today())))}</section>`;
}
/* notes for later: shown under the day's meals, and at the top once their day comes */
let M = null, memoDraft = '';
// which foods made up one of the day's totals
const WHY = { p: ['Protein', ' g'], c: ['Carbs', ' g'], f: ['Fat', ' g'], add: ['Added sugar', ' g'], k: ['Calories', ''] };
const whySheet = id => () => {
  const [name, u] = WHY[id], L = entries(cur), val = e => id === 'add' ? addG(e) : id === 'k' ? eat(e).k ?? null : eat(e)[id] ?? null;
  const known = L.map(e => [e, val(e)]).filter(([, v]) => v != null).sort((a, b) => b[1] - a[1]), none = L.filter(e => val(e) == null), tot = known.reduce((a, [, v]) => a + v, 0);
  const meal = m => (MEALS.find(x => x[0] === m) || [, ''])[1], n1 = v => v > 0 && v < 1 ? '<1' : r0(v);
  const row = (e, v) => `<button class="item" data-a="edit" data-v="${esc(e.id)}"><span class="x"><span class="nm">${esc(e.food.name)}</span><span class="soft">${esc(amount(e))}${meal(e.meal) ? ', ' + meal(e.meal) : ''}</span></span><span class="k" style="text-align:right">${v == null ? '<span class="soft">not listed</span>' : `<b>${n1(v)}${u}</b>${tot > 0 && known.length > 1 ? `<br><span class="soft">${v / tot < .005 ? '<1' : Math.round(v / tot * 100)}%</span>` : ''}`}</span></button>`;
  return { title: `${name}, ${cur === today() ? 'today' : day(cur).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}`, body: !L.length ? '<p>Nothing logged yet.</p>' : `
  <p class="soft">${r0(tot)}${u} in all${id === 'k' ? ' calories' : ''}, highest first. Tap a food to change it.</p>
  ${known.filter(([, v]) => v > 0).map(([e, v]) => row(e, v)).join('') || `<p style="margin-top:10px">None of today's foods have any ${name.toLowerCase()}.</p>`}
  ${none.length ? `<h3 style="margin:18px 0 6px">${name} not listed</h3>${none.map(e => row(e, null)).join('')}` : ''}
  ${known.some(([, v]) => !v) ? `<p class="soft" style="margin-top:14px">${known.filter(([, v]) => !v).length} more ${known.filter(([, v]) => !v).length === 1 ? 'food has' : 'foods have'} none.</p>` : ''}` };
};
const memoDue = () => S.memo.filter(m => m.d && m.d === cur);
// a dated note belongs to its day: once that day has passed it shows only when looking back at it
const memoRow = m => `<div class="row"><button class="item x" data-a="memo" data-v="${esc(m.id)}"><span class="x"><span class="nm" style="white-space:pre-wrap">${esc(m.t)}</span>${m.d ? `<span class="soft">For ${day(m.d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</span>` : ''}</span></button><button class="alt" data-a="memoDone" data-v="${esc(m.id)}" aria-label="Done: ${esc(m.t)}">Done</button></div>`;
const memoSheet = () => ({ title: M ? 'Edit note' : 'New note', after: () => $('#m-text').focus(), body: `<form id="mform" class="stackv"><label>Note<textarea id="m-text" rows="5" required>${esc(M ? M.t : memoDraft)}</textarea></label><label>Remind on the Today screen (optional)<input id="m-day" type="date" style="min-width:0" value="${esc(M?.d || '')}"></label><p class="soft">Pick a day and the note shows at the top of the Today screen on that day only. After that day it stays with that day's log. The app doesn't send alerts.</p><button class="go">Save note</button>${M ? `<button type="button" class="alt" data-a="memoDone" data-v="${esc(M.id)}">Delete note</button>` : ''}</form>` });
// A link, not script navigation: iPhone opens another app most reliably from a direct tap on a link.
const syncBtn = t => PREVIEW ? `<button class="go wide" style="margin-top:14px" data-a="sync">${t}</button>`
  : `<a class="go wide" style="margin-top:14px;min-height:48px;border-radius:12px;display:grid;place-items:center;text-decoration:none" href="shortcuts://run-shortcut?name=Plateful" data-a="sync">${t}</a>`;
// once the Fitness side is connected, it replaces the Shortcut
const fitBtn = () => S.fit.at ? `<button class="go wide" style="margin-top:14px" data-a="fsync" ${busy ? 'disabled' : ''}>${busy ? 'Updating…' : 'Update from Fitbit'}</button><p class="soft" style="margin-top:8px">Updated ${when(S.fit.at)}.</p>` : syncBtn('Update from Fitbit');
const syncSheet = () => ({ title: 'Update from Fitbit', body: `<p>The Plateful Shortcut is collecting today's numbers. When it's done, come back here and tap Finish.</p><button class="go wide" style="margin:14px 0" data-a="paste">Finish update</button><p class="soft">iPhone may ask to allow pasting. Tap Allow.</p>${syncBtn('Run it again').replace('class="go', 'class="alt')}<p class="soft" style="margin-top:16px">Nothing happened? The Shortcut may not be set up on this phone yet.</p>${howTo()}` });
/* Gentle ideas when the day is over budget. On purpose, no "minutes to burn it off" math. */
const IDEAS = { day: ['A 20-minute walk, inside or out', 'Dancing to a few favorite songs', 'An easy bike ride', 'Ten minutes of yoga or stretching', 'A swim or a walk in the pool', 'Light yard work or tidying a room', 'A few trips up and down the stairs', 'Light weights or resistance bands'], night: ['A slow stroll after dinner', 'Ten minutes of gentle stretching', 'Easy yoga before bed', 'Tidying up to some music'] };
function ideas() {
  const l = IDEAS[new Date().getHours() >= 19 ? 'night' : 'day'], o = day(cur).getDate();
  return `<section><div class="card"><div class="row"><h2 class="x">A little over today</h2><button class="alt" style="background:var(--bg)" data-a="hush">Hide</button></div><p style="margin:8px 0">That happens, and one day won't undo your progress. If you feel like moving, try one of these:</p><ul style="margin:0;padding-left:20px">${[0, 1, 2].map(i => `<li>${l[(o + i) % l.length]}</li>`).join('')}</ul><p class="soft" style="margin-top:8px">No need to make up for it. Tomorrow starts fresh.</p></div></section>`;
}
/* Kitchen measures. A cup weighs something different for every food, so it's worked out from a serving that names a volume
   ("2 tbsp (32 g)"). Plain staples that don't have one use a typical weight per cup, marked "about". */
const CUP = 236.588, VOL = { tsp: CUP / 48, tbsp: CUP / 16, cup: CUP, 'fl oz': CUP / 8, ml: 1 }, WT = { g: 1, oz: 28.3495, lb: 453.592 };
const FR = [[1 / 4, '¼'], [1 / 3, '⅓'], [1 / 2, '½'], [2 / 3, '⅔'], [3 / 4, '¾']], FRX = { '⅛': .125, '⅜': .375, '⅝': .625, '⅞': .875 };
const frac = t => { t = t.trim(); const u = t.slice(-1), f = FR.find(x => x[1] === u)?.[0] ?? FRX[u]; if (f) return (+t.slice(0, -1) || 0) + f; return t.split(/\s+/).reduce((a, x) => { const [n, d] = x.split('/'); return a + (d ? n / d : +n); }, 0); };
const NUMB = String.raw`((?:\d+\s+)?\d+\/\d+|\d*\s?[¼⅓½⅔¾⅛⅜⅝⅞]|\d*\.?\d+)\s*-?\s*`;
const VRE = RegExp(NUMB + String.raw`(cups?|tbsps?|tbs|tablespoons?|tsps?|teaspoons?|fl\.?\s?oz|fluid ounces?|ml|milliliters?)\b(?!\s*eq)`, 'i'), WRE = RegExp(NUMB + String.raw`(g|grams?|oz|ounces?|lbs?|pounds?)\b`, 'i');
const volOf = l => { const m = String(l).match(VRE); if (!m) return 0; const u = m[2].toLowerCase(); return frac(m[1]) * VOL[/^c/.test(u) ? 'cup' : /^(tb|ta)/.test(u) ? 'tbsp' : /^t/.test(u) ? 'tsp' : /^f/.test(u) ? 'fl oz' : 'ml']; };
const wtOf = l => { const m = String(l).match(WRE); if (!m) return 0; const u = m[2].toLowerCase(); return frac(m[1]) * WT[/^g/.test(u) ? 'g' : /^o/.test(u) ? 'oz' : 'lb']; };
const PERCUP = [[/\b(peanut|almond|cashew) butter\b/, 258], [/\b(soy|almond|oat|coconut|butter)? ?milk\b|\bkefir\b|\bhalf and half\b/, 244], [/\b(juice|coffee|tea|water|broth|stock|cola|soda|beer|wine|lemonade)\b/, 240], [/\bsour cream\b/, 230], [/\bcream cheese\b/, 232], [/\b(heavy|whipping) cream\b/, 238], [/\bcottage cheese\b/, 226], [/\bricotta\b/, 246], [/\byogh?urt\b/, 245], [/\bparmesan\b/, 100], [/\b(cheddar|mozzarella|monterey|colby|swiss|shredded)\b.*\bcheese\b|\bcheese\b.*\b(cheddar|mozzarella|monterey|colby|shredded)\b|\bmozzarella\b/, 113], [/^oil\b|\boil$/, 218], [/^((un)?salted |whipped )?butter\b(?! (lettuce|beans?))|\bbutter$|\bghee\b|\bmargarine\b/, 227], [/\bbrown sugar\b|\bsugars?, brown\b/, 220], [/\b(powdered|confectioner)/, 120], [/^(cane |white |granulated |raw )?sugars?\b(?! (snap|free))/, 200], [/^(\w+ ){0,3}flour\b/, 125], [/^(\w+ ){0,2}honey$/, 339], [/\bmaple syrup\b|\bsyrup\b/, 315], [/\bmayonnaise\b|\bmayo\b/, 220], [/\bketchup\b/, 272], [/\bmustard\b/, 249], [/\bsoy sauce\b/, 255], [/\bdressing\b/, 240], [/\bsalsa\b/, 256], [/\bhummus\b/, 240], [/\bguacamole\b/, 230], [/\b(jam|jelly|preserves)\b/, 320], [/\bcocoa\b/, 86], [/\brice\b.*\b(dry|uncooked|raw)\b/, 185], [/\brice\b.*\bcooked\b/, 160], [/\bquinoa\b.*\bcooked\b/, 185], [/\blentils?\b.*\bcooked\b/, 198], [/\b(beans|chickpeas)\b.*\bcooked\b/, 170], [/^(rolled |old fashioned )?oats\b/, 81], [/\balmonds\b/, 143], [/\bwalnuts\b/, 117], [/\braisins\b/, 145], [/\bchia\b/, 160], [/\bice cream\b/, 132]];
const NOCUP = /\b(bars?|cookies?|cakes?|cupcakes?|breads?|sandwich|wrap|crackers?|chips?|candy|cereal|pretzels?|cups?|waffles?|pancakes?|muffins?|toast|bagels?|buns?|pizza|chocolate|fries|popcorn|powder|mix|whey|protein|sticks?|slices?|sliced|string|steak|beef|chicken|salmon|shrimp|tuna|turkey|pork|fish|baked|fried|spray|substitute|tortillas?|lettuce|in|ground|instant|bags?|condensed|evaporated|latte|cappuccino|mocha|frappuccino|crust|dough|rolls?|ham|nuts?|snacks?|bites)\b/;
const perCup = f => { const n = plain(f.name); if (NOCUP.test(n)) return 0; const h = PERCUP.find(([re]) => re.test(n)); return h ? h[1] : 0; };
function measures(f) {
  if (f.quick || f.items || f.brand === 'Recipe') return [];
  const out = [], v = f.sv.find(s => volOf(s.l) && !(/\bcups\b/i.test(f.name) && /cup/i.test(s.l))), n = plain(f.name + ' ' + f.sv.map(s => s.l).join(' ')), typical = f.nog ? 0 : perCup(f) / CUP;
  let d = v ? v.g / volOf(v.l) : 0, about = 0; // grams in a milliliter
  if (!f.nog && (d < .03 || d > 1.7 || (typical && Math.abs(d / typical - 1) > .3))) d = 0; // "1 cup" can mean a small tub
  if (!d && typical) { d = typical; about = 1; }
  if (d) for (const u of /\b(milk|juice|coffee|tea|water|broth|stock|soup|cola|soda|beer|wine|drink|shake|smoothie|latte|cream|creamer|oil|syrup|sauce|lemonade|fl oz|ml)\b/.test(n) ? ['tsp', 'tbsp', 'cup', 'fl oz', 'ml'] : ['tsp', 'tbsp', 'cup']) out.push({ l: u, g: d * VOL[u], u: 1, about });
  const ws = f.nog && f.sv.find(s => wtOf(s.l)), w = f.nog ? (ws ? ws.g / wtOf(ws.l) : 0) : 1;
  if (w) for (const u in WT) out.push({ l: u, g: w * WT[u], u: 1 });
  return out;
}
const allSv = f => [...f.sv, ...measures(f)];
const isUnit = sv => sv.u || sv.l === 'g';
const qtyText = q => { const w = Math.floor(q + 1e-6), f = FR.find(x => Math.abs(q - w - x[0]) < .006); return f ? (w || '') + f[1] : r1(q) || +q.toFixed(2); };
const amount = e => isUnit(e.sv) ? `${qtyText(e.qty)} ${e.sv.l}${e.sv.l === 'cup' && e.qty > 1 ? 's' : ''}` : `${qtyText(e.qty)} × ${e.sv.l}`;
const foodRow = (f, a, extra = '') => `<div class="${extra ? 'swipe' : ''}" data-id="${esc(f.id)}"><div class="row"><button class="item x" data-a="${a}" data-v="${esc(f.id)}">${badge(score(f))}<span class="x"><span class="nm">${esc(f.name)}</span><span class="soft">${f.brand ? esc(f.brand) + ', ' : ''}${esc(f.sv[0].l)}</span></span><span class="k">${r0(pts() ? toPts(f, scale(f.n, f.sv[0].g).k) : scale(f.n, f.sv[0].g).k)}</span></button>${extra}</div></div>`;
function vFoods() {
  const rec = S.foods.filter(f => f.items), fav = S.foods.filter(f => f.fav && !f.items), own = S.foods.filter(f => !f.fav && !f.items);
  const block = (h, l, none) => `<section><h2>${h}</h2>${l.map(f => foodRow(f, f.items ? 'editRecipe' : f.own ? 'editFood' : 'open')).join('') || `<p class="soft" style="margin-top:6px">${none}</p>`}</section>`;
  return `<div class="hero"><h1 style="font-size:36px;margin:12px 0 14px">My foods</h1><div class="two"><button style="background:var(--b);color:#2b1320;font-weight:700" data-a="newRecipe">New recipe</button><button style="background:#ffffff24;font-weight:700" data-a="newFood">New food</button></div></div>
  ${block('Recipes', rec, 'Add ingredients once, then log a serving in one tap.')}${block('Favorites', fav, 'Open any food and tap the star to keep it here.')}${own.length ? block('Saved foods', own, '') : ''}
  ${healthiFoods()}
  ${S.miss.length ? `<section><h2>Missing list</h2><p class="soft" style="margin:6px 0">Foods to ask for in the next update.</p>${S.miss.map((m, i) => `<div class="row"><span class="x" style="overflow-wrap:anywhere">${esc(m)}</span><button class="alt" data-a="unmiss" data-v="${i}" aria-label="Remove ${esc(m)}">Remove</button></div>`).join('<div style="height:8px"></div>')}<button class="go wide" style="margin-top:14px" data-a="copyMiss">Copy the list</button></section>` : ''}`;
}
/* Averages per logged day. Today is left out until it's over, and planned days never count. */
let span = 'week';
function periods(kind) {
  const now = today(), by = {};
  for (const k of Object.keys(S.log).sort().reverse()) {
    if (k >= now || !entries(k).length) continue;
    const id = kind === 'week' ? wkStart(k) : k.slice(0, 7), t = sum(entries(k)), p = by[id] ||= { id, days: [] };
    p.days.push({ k, net: -usage(k).wk, cal: t.k, pro: t.p, gap: entries(k).some(e => e.food.n.p == null && eat(e).k > 0) });
  }
  return Object.values(by).map(p => ({ ...p, cal: p.days.reduce((a, d) => a + d.cal, 0) / p.days.length, pro: p.days.reduce((a, d) => a + d.pro, 0) / p.days.length, name: kind === 'week' ? `${sd(p.id)} to ${sd(shift(p.id, 6))}` : day(p.id + '-01').toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) }));
}
const range = (d, i) => { const v = d.map(x => x[i]); return [Math.min(...v), Math.max(...v)]; };
// what is left of the weekly extra after the week's over days; activity is used up first. Plus means left over, minus means over.
const net = p => { const n = inU(S.set.week || 0) + p.days.reduce((a, d) => a + d.net, 0); return (n > 0 ? '+' : '') + r0(n); };
const nDays = n => `${n} ${n === 1 ? 'day' : 'days'}`;
/* Old notes, such as "Week 20: 1373-2001 (43.4-73.7); -30; Avg. 1666/58.11" and "October Monthly Average: 1460; 52.45" */
function parseNotes(text) {
  const out = { weeks: [], months: [], skip: [] }; let block = [];
  const N = '(\\d+(?:\\.\\d+)?)', rng = RegExp(N + '\\s*[-\u2013\u2014]\\s*' + N, 'g');
  // rejoin lines that were wrapped
  const lines = []; for (const l of text.replace(/\u2212/g, '-').split(/\n/)) { const t = l.replace(/^[\s\u2022\u25e6*\u2043-]+(?=[a-z])/i, '').trim(); if (!t) continue; if (/^week\s*\d|monthly\s+av/i.test(t) || !lines.length || !/^week|monthly/i.test(lines.at(-1))) lines.push(t); else lines[lines.length - 1] += ' ' + t; }
  for (const l of lines) {
    let m = l.match(RegExp('^(.*?)\\s*monthly\\s+av\\w*\\.?\\s*:?\\s*' + N + '\\s*[;/,]\\s*' + N, 'i'));
    if (m) { out.months.push({ name: m[1].trim(), cal: +m[2], pro: +m[3], a: block[0], b: block.at(-1) }); block = []; continue; }
    m = l.match(/^week\s*(\d+)\s*([^:]*):\s*(.*)$/i);
    if (!m) { out.skip.push(l); continue; }
    let rest = m[3]; const w = { n: +m[1], cal: null, pro: null, lo: null, hi: null, plo: null, phi: null, net: null };
    const av = rest.match(RegExp(N + '\\s*/\\s*' + N)); if (av) { w.cal = +av[1]; w.pro = +av[2]; rest = rest.replace(av[0], ' '); }
    const R = [...rest.matchAll(rng)]; if (R[0]) { w.lo = +R[0][1]; w.hi = +R[0][2]; } if (R[1]) { w.plo = +R[1][1]; w.phi = +R[1][2]; }
    for (const x of R.slice(0, 2)) rest = rest.replace(x[0], ' ');
    rest = rest.replace(/\bavg?\b[.:]*/gi, ' ');
    const net = rest.match(/(^|[\s;(])([+-]\s*\d+|0)(?=[\s;)]|$)/); if (net) { w.net = +net[2].replace(/\s/g, ''); rest = rest.replace(net[2], ' '); }
    w.note = [m[2], rest].join(' ').replace(/[();:]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (w.lo == null && w.cal == null) { out.skip.push(l); continue; }
    out.weeks.push(w); if (w.cal != null) block.push(w.n); // only weeks with an average go into a month
  }
  return out;
}
function oldRows() {
  const h = S.hist; if (!h) return '';
  const list = [...(span === 'week' ? h.weeks : h.months)].reverse(), ro = (a, b, u) => a == null ? '' : `<br>${a.toLocaleString()} to ${b.toLocaleString()} ${u}`;
  return `<h3 style="margin:22px 0 4px">From your notes</h3>${list.map(p => span === 'week'
    ? `<div class="avg av"><span>Week ${p.n}<span class="soft">${ro(p.lo, p.hi, 'cal')}${ro(p.plo, p.phi, 'g protein')}${p.net == null ? '' : `<br>Points: ${p.net > 0 ? '+' : ''}${p.net}`}${p.note ? '<br>' + esc(p.note) : ''}</span></span><b>${p.cal == null ? '–' : r0(p.cal)}</b><b>${p.pro == null ? '–' : r0(p.pro) + ' g'}</b></div>`
    : `<div class="avg av"><span>${esc(p.name || (p.a ? `Weeks ${p.a} to ${p.b}` : 'Month'))}${p.name && p.a ? `<br><span class="soft">Weeks ${p.a} to ${p.b}</span>` : ''}</span><b>${r0(p.cal)}</b><b>${r0(p.pro)} g</b></div>`).join('') || '<p class="soft">None in the notes.</p>'}`;
}
/* Healthi "Export Logs" file. It has daily BITES and food names, but no calories, so it never feeds the calorie averages. */
function parseHealthi(text) {
  const out = { days: {}, food: [] }; let mode = '';
  for (const raw of text.replace(/\u00a0/g, ' ').split(/\r?\n/)) {
    const l = raw.trim(); if (/^"?Date"?,/.test(l)) { mode = /Daily Consumed/.test(l) ? 'd' : /Food Score/.test(l) ? 'f' : ''; continue; }
    const m = l.match(/^"?(\d{4}-\d\d-\d\d)"?,(.*)$/); if (!m || !mode) continue;
    const c = m[2].startsWith('"') ? m[2].replace(/^"|"$/g, '').split('","') : m[2].split(',');
    if (mode === 'd' && c.length >= 4 && c.slice(0, 4).every(x => isFinite(x))) out.days[m[1]] = c.slice(0, 4).map(Number);
    if (mode === 'f' && c.length >= 5) { const p = c[1].split(' \u2022 '); out.food.push({ d: m[1], name: c[0].trim(), brand: p.length > 1 ? p[0].trim() : '', sv: p.at(-1).trim() }); }
  }
  return out;
}
function addHealthi(x) {
  const h = S.hz || { days: {}, foods: [] }, by = new Map(h.foods.map(f => [f.name + '|' + f.brand, { ...f }]));
  for (const f of x.food) { if (h.days[f.d]) continue; const k = f.name + '|' + f.brand, o = by.get(k); if (o) { o.n++; o.sv = f.sv; } else by.set(k, { name: f.name, brand: f.brand, sv: f.sv, n: 1 }); }
  return { days: { ...h.days, ...x.days }, foods: [...by.values()].sort((a, b) => b.n - a.n).slice(0, 400) };
}
function healthiWeeks() {
  const h = S.hz; if (!h) return ''; const by = {};
  for (const k of Object.keys(h.days).sort()) if (h.days[k][1] > 0) { const id = span === 'week' ? wkStart(k) : k.slice(0, 7); (by[id] ||= []).push(h.days[k]); }
  const L = Object.entries(by).reverse(); if (!L.length) return '';
  return `<details style="margin-top:14px"><summary>From Healthi, in BITES</summary><div class="avg soft"><span>Per logged day</span><span>Average</span><span>${span === 'week' ? 'Week left' : ''}</span></div>${L.map(([id, d]) => `<div class="avg av"><span>${span === 'week' ? `${sd(id)} to ${sd(shift(id, 6))}` : day(id + '-01').toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}<br><span class="soft">${nDays(d.length)} logged, ${Math.min(...d.map(x => x[1]))} to ${Math.max(...d.map(x => x[1]))}</span></span><b>${r0(d.reduce((a, x) => a + x[1], 0) / d.length)}</b><b>${span === 'week' ? (d.at(-1)[3] > 0 ? '+' : '') + d.at(-1)[3] : ''}</b></div>`).join('')}</details>`;
}
let hzAll = false;
function healthiFoods() {
  const f = S.hz?.foods || []; if (!f.length) return '';
  return `<section><h2>Often eaten in Healthi</h2><p class="soft" style="margin:6px 0">Tap one to find it here. Tap Done once it's saved.</p>${f.slice(0, hzAll ? 400 : 12).map(x => { const i = f.indexOf(x); return `<div class="row"><button class="item x" data-a="hzFind" data-v="${i}"><span class="x"><span class="nm">${esc(x.name)}</span><span class="soft">${x.brand ? esc(x.brand) + ', ' : ''}${esc(x.sv)}, ${x.n} times</span></span></button><button class="alt" data-a="hzDone" data-v="${i}" aria-label="Done with ${esc(x.name)}">Done</button></div>`; }).join('')}${!hzAll && f.length > 12 ? `<button class="alt wide" style="margin-top:10px" data-a="hzMore">Show all ${f.length}</button>` : ''}</section>`;
}
let pasted = '';
const notesSheet = () => ({ title: 'Bring in old notes', after: notesShow, body: `<div class="stackv"><p>In the Notes app, open the note, select all the text and copy it. Then paste it here.</p><textarea id="n-text" rows="8" aria-label="Notes text" placeholder="Week 1: 1400-1800 (45-70); -5; Avg. 1600/58"></textarea><div id="n-out" role="status"></div><p class="soft">This stays on this phone.</p></div>` });
function notesShow() {
  const el = $('#n-out'); if (!el) return; if (!pasted.trim()) return el.innerHTML = '';
  const h = parseNotes(pasted), f = h.weeks[0], l = h.weeks.at(-1), one = w => `Week ${w.n}: ${w.lo ?? '–'} to ${w.hi ?? '–'}, average ${w.cal ?? 'none'}`;
  el.innerHTML = h.weeks.length + h.months.length ? `<p><b>Found ${h.weeks.length} weeks and ${h.months.length} monthly averages.</b></p>${f ? `<p class="soft">${one(f)}<br>${one(l)}</p>` : ''}${h.skip.length ? `<p class="soft">Skipped: ${esc(h.skip.slice(0, 4).join(' | ').slice(0, 200))}</p>` : ''}<button class="go wide" style="margin-top:12px" data-a="saveNotes">Save these</button>` : '<p class="soft">No weeks found. Lines should start with "Week" and a number.</p>';
}
function averages() {
  const P = periods(span).slice(0, span === 'week' ? 13 : 24), gap = P.some(p => p.days.some(d => d.gap));
  return `<section><h2>Averages</h2><div class="seg plain" role="group" aria-label="Show averages by">${[['week', 'By week'], ['month', 'By month']].map(([v, n]) => `<button data-a="span" data-v="${v}" aria-pressed="${span === v}">${n}</button>`).join('')}</div>
  ${P.length ? `<div class="avg soft"><span>Per logged day</span><span>Calories</span><span>Protein</span></div>${P.map(p => `<details class="av"><summary class="avg"><span>${p.name}<br><span class="soft">${nDays(p.days.length)} logged${p.days.length > 1 ? `<br>${range(p.days, 'cal').map(r0).join(' to ')} cal<br>${range(p.days, 'pro').map(r0).join(' to ')} g protein` : ''}${span === 'week' && S.set.target ? `<br>${pts() ? 'Points' : 'Calories'}: ${net(p)}` : ''}</span></span><b>${r0(p.cal)}</b><b>${r0(p.pro)} g</b></summary>${p.days.map(d => `<div class="avg soft"><span>${day(d.k).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</span><span>${r0(d.cal)}</span><span>${r0(d.pro)} g</span></div>`).join('')}</details>`).join('')}
  <p class="soft" style="margin:10px 0">Tap a row to see each day. Days with nothing logged don't count, and today joins in tomorrow.${span === 'week' ? ' The plus or minus is the weekly extra left at the end: minus means the week went over.' : ''}${gap ? ' Some foods, such as Quick calories, have no protein number, so real protein may be higher.' : ''}</p><button class="alt wide" data-a="copyAvg">Copy for Notes</button>` : '<p class="soft" style="margin-top:8px">Averages start the day after your first logged day.</p>'}
  ${healthiWeeks()}${oldRows()}<button class="alt wide" style="margin-top:10px" data-a="notes">${S.hist ? 'Replace imported notes' : 'Bring in old notes'}</button><button class="alt wide" style="margin-top:10px" data-a="hzPick">Bring in a Healthi export</button><input id="hzFile" type="file" accept=".csv,text/csv,text/plain" multiple hidden></section>`;
}
function vTrends() {
  const W = Object.entries(S.weight).sort((a, b) => a[0] < b[0] ? -1 : 1).slice(-90), u = S.set.unit;
  let chart = '<p class="soft" style="margin-top:8px">Add two weigh-ins to see a trend line.</p>';
  if (W.length > 1) {
    let a = W[0][1]; const tr = W.map(([, w]) => a += (w - a) * .25);
    const t0 = +day(W[0][0]), t1 = +day(W.at(-1)[0]), all = W.map(w => w[1]).concat(tr), lo = Math.min(...all) - 1, hi = Math.max(...all) + 1;
    const X = k => 8 + (day(k) - t0) / (t1 - t0) * 324, Y = v => 10 + (hi - v) / (hi - lo) * 130;
    chart = `<svg viewBox="0 0 340 172" style="width:100%;margin-top:10px" role="img" aria-label="Weight trend, now ${r1(tr.at(-1))} ${u}">${W.map(([k, w]) => `<circle cx="${X(k)}" cy="${Y(w)}" r="3.5" fill="var(--d)"/>`).join('')}<polyline points="${W.map(([k], i) => X(k) + ',' + Y(tr[i])).join(' ')}" fill="none" stroke="var(--act)" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/><g font-size="13" fill="var(--soft)"><text x="8" y="166">${sd(W[0][0])}</text><text x="332" y="166" text-anchor="end">${sd(W.at(-1)[0])}</text></g></svg><p class="soft">Dots are weigh-ins. The line smooths daily ups and downs, now ${r1(tr.at(-1))} ${u}.</p>`;
  }
  const D = Array.from({ length: 14 }, (_, i) => shift(today(), i - 13)), K = D.map(k => sum(entries(k)).k), T = S.set.target || 0, mx = Math.max(T, ...K, 1) * 1.1;
  const st = D.map(k => S.health[k]?.steps).filter(x => x != null);
  return `<div class="hero"><h1 style="font-size:36px;margin:12px 0 4px">Progress</h1><div class="two" style="margin-top:12px;row-gap:16px">${[['week', wkStart(today()), 'this week'], ['month', today().slice(0, 7), 'this month']].map(([k, id, n]) => { const p = periods(k).find(x => x.id === id); return `<div><b class="big">${p ? r0(p.cal) : '–'}</b><div style="color:#f3d3e0">average calories ${n}</div></div><div><b class="big">${p ? r0(p.pro) + ' g' : '–'}</b><div style="color:#f3d3e0">average protein ${n}</div></div>`; }).join('')}</div></div>
  ${averages()}
  <section><h2>Weight</h2><form id="wform" class="row" style="margin-top:10px"><input id="f-w" class="x" type="number" inputmode="decimal" step="any" min="1" placeholder="Today's weight (${u})" aria-label="Today's weight in ${u}" required><button class="go">Save</button></form>${chart}</section>
  <section><h2>Calories, last 14 days</h2><div class="bars">${K.map((k, i) => `<div style="height:${k / mx * 100}%" title="${sd(D[i])}: ${r0(k)}"></div>`).join('')}${T ? `<hr style="bottom:${T / mx * 100}%">` : ''}</div><div class="row soft" style="justify-content:space-between"><span>${sd(D[0])}</span><span>${T ? 'Dashed line: ' + r0(T) : ''}</span><span>Today</span></div>${st.length ? `<p class="soft" style="margin-top:8px">Average steps: ${r0(st.reduce((a, b) => a + b) / st.length)} a day</p>` : ''}</section>`;
}
const sd = k => day(k).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
function vSet() {
  const s = S.set;
  return `<div class="hero"><h1 style="font-size:36px;margin:12px 0 4px">Settings</h1></div>
  <section class="stackv"><label>Daily calorie target<input id="s-target" type="number" inputmode="numeric" min="1" value="${s.target ?? ''}"></label><button class="alt" data-a="calc">Work it out from height and weight</button><p class="soft" id="lowNote" ${s.target && s.target < 1200 ? '' : 'hidden'}>Targets under 1,200 are best set with a doctor or dietitian.</p>
  <label>Week starts on<select id="s-first">${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((n, i) => `<option value="${i}" ${s.first === i ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
  <label>Main number<select id="s-mode"><option value="pts" ${pts() ? 'selected' : ''}>Points</option><option value="kcal" ${pts() ? '' : 'selected'}>Calories</option></select></label>
  <label>Weekly extra, in calories<input id="s-week" type="number" inputmode="numeric" min="0" step="50" value="${s.week || ''}" placeholder="None"></label><p class="soft">A cushion to spend on any day of the week. 50 calories is 1 point, so 1,750 is 35 points. It comes out of the daily target, so the week's total stays the same.${s.target && s.week ? ` Right now that's ${r0(dayBudget())} ${unit(2)} a day plus ${r0(inU(s.week))} for the week.` : ''}</p>
  <div class="three">${[['p', 'Protein, g'], ['c', 'Carbs, g'], ['f', 'Fat, g']].map(([i, l]) => `<label>${l}<input id="s-g${i}" data-goal="${i}" type="number" inputmode="numeric" min="0" value="${s.goal[i] || ''}" placeholder="${r0(goal(i))}"></label>`).join('')}</div><label>Daily added sugar limit, g<input id="s-gadd" data-goal="add" type="number" inputmode="numeric" min="0" value="${s.goal.add || ''}" placeholder="25"></label><p class="soft">25 g is the American Heart Association's limit for most women. Added sugar is the sugar put in during cooking or processing, not the natural sugar in fruit, vegetables or plain milk. The bar turns orange once you go over.</p><p class="soft">Leave these empty to split the calorie target 20% protein, 50% carbs and 30% fat.</p>
  <label>Streak on the Today screen<select id="s-streak"><option value="1" ${s.streak ? 'selected' : ''}>Show</option><option value="0" ${s.streak ? '' : 'selected'}>Hide</option></select></label>
  <label>Activity ideas when over for the day<select id="s-tips"><option value="1" ${s.tips ? 'selected' : ''}>Show</option><option value="0" ${s.tips ? '' : 'selected'}>Hide</option></select></label>
  <label>Days to carry over from another app<input id="s-carry" type="number" inputmode="numeric" min="0" value="${s.carry?.n || ''}" placeholder="None"></label>
  <label>Active calories added back to the budget<select id="s-back">${[[0, 'None'], [50, 'Half'], [100, 'All']].map(o => `<option value="${o[0]}" ${s.back === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select></label>
  <label>Weight unit<select id="s-unit">${['lb', 'kg'].map(o => `<option ${s.unit === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label>
  <label>USDA food search key<input id="s-key" value="${esc(s.key)}" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="Using the shared demo key"></label><p class="soft">The demo key allows only a few searches an hour. A personal key is free at <a href="https://fdc.nal.usda.gov/api-key-signup" target="_blank" rel="noopener" style="color:inherit">fdc.nal.usda.gov</a>.</p></section>
  <section><h2>Fitbit</h2><p class="soft" style="margin:6px 0 12px">${S.fit.at ? `Connected through Google. Updated ${when(S.fit.at)}.` : 'Connect on the Fitness side and steps and active calories fill in here by themselves.'}</p><button class="alt wide" data-a="side" data-v="fit">Open Fitness</button><p class="soft" style="margin-top:14px">The older way, through Apple Health and an iPhone Shortcut, still works if Google sign-in doesn't.</p>${howTo()}</section>
  <section><h2>Backup</h2><p class="soft" style="margin:6px 0 12px">The log lives only on this phone. Save a copy now and then, and before changing phones.</p><div class="two"><button class="go" data-a="backup">Save a copy</button><button class="alt" data-a="restore">Restore a copy</button></div><input id="s-file" type="file" accept=".json,application/json" hidden></section>
  <section><h2>How points work</h2><p class="soft" style="margin-top:6px">Points are Plateful's own measure, so they won't match Healthi's BITES. 50 calories is about 1 point. Foods with a high score cost up to 30% less, and low-scoring foods cost up to 24% more. Food uses the daily points first, then activity, then the weekly extra.</p></section>
  <section><h2>How the score works</h2><p class="soft" style="margin-top:6px">Every food starts at 5. Protein and fiber move it up. Sugar, saturated fat and sodium move it down, all compared per 100 calories. Sugar in whole foods such as fruit isn't counted against them. It's a rough guide for comparing foods, not medical advice. A dash means the label was missing a number.</p></section>
  <section class="soft">Starbucks numbers are for standard U.S. recipes, collected by starbucksnutrition.org in November 2026, and other restaurants come from calorieorder.com in October 2026. Custom orders change the numbers. Other food data: Open Food Facts contributors (Open Database License) and USDA FoodData Central. Activity estimates use the 2024 Adult Compendium of Physical Activities. Entries can be wrong, so check the package when it matters.</section>`;
}
const howTo = () => `<details><summary>Set up the Shortcut (about 10 minutes)</summary><ol class="soft"><li>In Google Health, under Partner Apps, connect Apple Health and allow steps, active calories and weight.</li><li>In the Shortcuts app, tap + and name it exactly <b>Plateful</b>. The update button finds it by that name.</li><li>Add <b>Find Health Samples</b>: Type is Steps, Start Date is today. If a Source filter is offered, pick Google Health so the iPhone's own steps aren't counted twice.</li><li>Add <b>Calculate Statistics</b>: Sum.</li><li>Repeat both for Active Energy (or Active Calories).</li><li>For weight, add Find Health Samples: Type is Weight, sort by Start Date, latest first, limit 1.</li><li>Add a <b>Text</b> box with three lines: steps: (first sum), burned: (second sum), weight: (weight).</li><li>Add <b>Copy to Clipboard</b>.</li></ol><p class="soft">After that: tap Update from Fitbit on the Today screen, return to Plateful, and tap Finish update.</p></details>`;

/* ---------- sheets: a small stack so Back returns to the sheet below ---------- */
const dlg = $('#dlg'); let stack = [], stopCam = () => {};
function draw() {
  stopCam(); stopCam = () => {};
  if (!stack.length) { if (dlg.open) dlg.close(); render(); return; }
  const { title, body, after } = stack.at(-1)();
  dlg.innerHTML = `<div class="top"><h2>${esc(title)}</h2><button class="alt" data-a="back">${stack.length > 1 ? 'Back' : 'Close'}</button></div><div class="body">${body}</div>`;
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0; after?.();
}
const push = f => { stack.push(f); draw(); };
const back = () => { stack.pop(); draw(); };
const done = () => { stack = []; pick = null; draw(); };
dlg.addEventListener('cancel', e => { e.preventDefault(); if (stack.length === 1) done(); else back(); });

/* add food */
let meal = 'b', q = '', found = {}, remote = { q: '', list: [], msg: '' }, pick = null, shown = {};
const mealNow = () => { const h = new Date().getHours(); return h < 10 ? 'b' : h < 15 ? 'l' : h < 17 ? 's' : h < 21 ? 'd' : 's'; };
function addSheet() {
  return { title: pick ? 'Add an ingredient' : 'Add food', after: results, body: `${pick ? '' : `<select id="a-meal" aria-label="Meal">${MEALS.map(([m, n]) => `<option value="${m}" ${m === meal ? 'selected' : ''}>${n}</option>`).join('')}</select>`}
  <form id="sform" class="row" style="margin-top:10px"><input id="a-q" class="x" type="search" placeholder="Search foods" aria-label="Search foods" value="${esc(q)}" autocomplete="off" enterkeyhint="search"><button class="go">Search</button></form>
  <div class="chips"><button data-a="scan">Scan barcode</button><button data-a="label">Read a label</button><button data-a="newFood">New food</button><button data-a="quick">Quick calories</button></div><div id="res"></div>` };
}
function recents() {
  const seen = new Set(), out = [];
  for (const k of Object.keys(S.log).sort().reverse().slice(0, 45)) for (const e of [...S.log[k]].reverse()) {
    if (e.food.quick || seen.has(e.food.id)) continue; seen.add(e.food.id); out.push(e); if (out.length > 19) return out;
  }
  return out;
}
// Ignore accents, capitals and punctuation, so "caffe latte" finds "Caffè Latte".
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f'’®™]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
function results() {
  const el = $('#res'); if (!el) return;
  shown = {}; const words = plain(q).split(' ').filter(Boolean);
  const reg = l => l.map(f => (shown[f.id] = f));
  const block = (h, l) => l.length ? `<h3 style="margin-top:14px">${h}</h3>` + reg(l).map(f => foodRow(f, 'open', `<button class="plus" data-a="fast" data-v="${esc(f.id)}" aria-label="Add ${esc(f.name)} now">+</button>`)).join('') : '';
  const hit = f => { const t = plain(`${f.name} ${f.brand || ''} ${f.kw || ''}`); return words.every(w => t.includes(w.length > 3 ? w.replace(/es$|([^s])s$/, '$1') : w)); };
  if (!words.length) { el.innerHTML = (recents().length ? '<p class="soft" style="margin-top:12px">Swipe a food sideways to add it.</p>' : '') + block('Recent', recents().map(e => e.food)) + block('Favorites', S.foods.filter(f => f.fav && !recents().some(e => e.food.id === f.id))) + block('Recipes', S.foods.filter(f => f.items && !f.fav && !recents().some(e => e.food.id === f.id))) || '<p class="soft" style="margin-top:14px">Search for a food, or scan its barcode. Foods you use will show up here.</p>'; return; }
  const mine = [...new Map([...recents().map(e => e.food), ...S.foods].map(f => [f.id, f])).values()].filter(hit), ids = new Set(mine.map(f => f.id)), menu = MENU.filter(f => hit(f) && !ids.has(f.id));
  el.innerHTML = block('Yours', mine) + block('Common foods', BASIC.filter(f => hit(f) && !ids.has(f.id))) + block('Restaurants', menu.slice(0, 40)) + (menu.length > 40 ? '<p class="soft">Add a word, such as a restaurant name, to narrow this down.</p>' : '')
    + (remote.q === q ? block('USDA database', remote.list.filter(f => !ids.has(f.id))) + `<p class="soft" style="margin-top:12px">${esc(remote.msg)}</p>` : `<button class="alt wide" style="margin-top:14px" data-a="online">Search the USDA database for "${esc(q)}"</button>`)
    + `<div class="card" style="margin-top:16px"><b>Not here?</b><div class="stackv" style="gap:8px;margin-top:8px"><button class="go" data-a="newFood">Add "${esc(q.trim())}" myself</button><button class="alt" style="background:var(--bg)" data-a="missing" ${S.miss.includes(q.trim()) ? 'disabled' : ''}>${S.miss.includes(q.trim()) ? 'On the missing list' : 'Put it on the missing list'}</button></div></div>`;
}
const NET = "Couldn't reach the food database. Check the connection and try again.";
async function online() {
  const mine = q.trim(); if (!mine) return;
  if (PREVIEW) { remote = { q, list: [], msg: 'The USDA database works in the installed app, not in this preview.' }; return results(); }
  remote = { q, list: [], msg: 'Searching…' }; results();
  let r; try { const l = await usda(mine); r = { list: l, msg: l.length ? '' : 'No matches here. For a restaurant meal, look up its calories on the menu and use Quick calories. Otherwise try fewer words, or add a new food.' }; } catch (e) { r = { list: [], msg: e.message }; }
  if (q.trim() !== mine) return; remote = { q, ...r }; results();
}
async function usda(query) {
  let res;
  try { res = await fetch('https://api.nal.usda.gov/fdc/v1/foods/search?' + new URLSearchParams({ api_key: S.set.key || 'DEMO_KEY', query, pageSize: 25, dataType: 'Foundation,SR Legacy,Branded' }), { signal: AbortSignal.timeout(15000) }); }
  catch (e) { throw Error(NET); }
  if (res.status === 429) throw Error('The USDA search limit was reached. Add your own free key in Settings, or try later.');
  if (res.status === 403) throw Error("USDA didn't accept the search key. Check it in Settings.");
  if (!res.ok) throw Error(NET);
  return ((await res.json()).foods || []).map(fromUsda).filter(Boolean);
}
function fromUsda(x) {
  const v = (...ids) => { for (const i of ids) { const m = (x.foodNutrients || []).find(n => n.nutrientId === i); if (m && m.value != null) return m.value; } return null; };
  const k = v(1008, 2047, 2048); if (k == null) return null;
  const sv = [], g = /^(g|grm|ml|mlt)$/i.test(x.servingSizeUnit || '') ? x.servingSize : null;
  if (g > 0) sv.push({ l: `${x.householdServingFullText || '1 serving'} (${r1(g)} ${/^m/i.test(x.servingSizeUnit) ? 'ml' : 'g'})`, g });
  for (const m of (x.foodMeasures || []).slice(0, 6)) if (m.gramWeight > 0 && !/not specified/i.test(m.disseminationText)) sv.push({ l: m.disseminationText, g: m.gramWeight });
  sv.push({ l: '100 g', g: 100 });
  const name = /^[^a-z]+$/.test(x.description) ? x.description.toLowerCase().replace(/(^|[\s(])\w/g, c => c.toUpperCase()) : x.description;
  return { id: 'u' + x.fdcId, name, brand: x.brandName || x.brandOwner || 'USDA', code: x.gtinUpc, n: { k, p: v(1003), c: v(1005), f: v(1004), fib: v(1079), sug: v(2000, 1063), add: v(1235), sat: v(1258), na: v(1093) }, sv, whole: x.dataType !== 'Branded' && /\b(raw|fresh|plain)\b/i.test(x.description) };
}

/* barcode */
const norm = c => String(c || '').replace(/\D/g, '').replace(/^0+/, '');
function upcE(c) { // expand 8-digit UPC-E to UPC-A
  const [s, a, b, d, e, f, l, k] = c;
  const m = l <= '2' ? a + b + l + '0000' + d + e + f : l === '3' ? a + b + d + '00000' + e + f : l === '4' ? a + b + d + e + '00000' + f : a + b + d + e + f + '0000' + l;
  return s + m + k;
}
async function lookup(code) {
  code = String(code).replace(/\D/g, ''); if (code.length < 6) return toast('That barcode looks too short.');
  const own = S.foods.find(f => f.code && norm(f.code) === norm(code)) || recents().map(e => e.food).find(f => f.code && norm(f.code) === norm(code));
  if (own) { stack.pop(); return portion(own); }
  if (PREVIEW) return toast('Barcode lookups work in the installed app.');
  stack.pop(); const wait = () => ({ title: 'Looking it up', body: `<p class="soft">Barcode ${esc(code)}</p>` }); push(wait);
  const gone = () => stack.at(-1) !== wait;
  let net = 0, name = '', hit = null;
  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,brands,nutriments,serving_size,serving_quantity,nova_group`, { signal: AbortSignal.timeout(12000) });
    if (!r.ok && r.status !== 404) throw 0;
    const p = (await r.json()).product; if (p) { name = p.product_name || ''; hit = fromOff(p, code); }
  } catch (e) { net++; }
  if (gone()) return;
  if (!hit) try { hit = (await usda(code)).find(f => norm(f.code) === norm(code)) || null; } catch (e) { net++; }
  if (gone()) return;
  stack.pop();
  if (hit) return portion(hit);
  toast(net > 1 ? NET : 'Not in the database yet. Add it once and it will scan next time.');
  foodForm({ code, name });
}
function fromOff(p, code) {
  const n = p.nutriments || {}, v = k => num(n[k + '_100g']), k = v('energy-kcal') ?? (v('energy') != null ? v('energy') / 4.184 : null);
  if (k == null || !p.product_name) return null;
  const na = v('sodium'), g = num(p.serving_quantity), sv = [];
  if (g) sv.push({ l: p.serving_size || `1 serving (${g} g)`, g }); sv.push({ l: '100 g', g: 100 });
  return { id: 'o' + code, code, name: p.product_name, brand: (p.brands || '').split(',')[0], n: { k, p: v('proteins'), c: v('carbohydrates'), f: v('fat'), fib: v('fiber'), sug: v('sugars'), add: v('added-sugars'), sat: v('saturated-fat'), na: na == null ? null : na * 1000 }, sv, whole: p.nova_group === 1 };
}
const libs = {};
const lib = src => libs[src] ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete libs[src]; s.remove(); no(Error('load')); }; document.head.append(s); });
async function decode(img) {
  await lib('zxing.js');
  if (!decode.ready) { ZXingWASM.prepareZXingModule({ overrides: { locateFile: f => f.endsWith('.wasm') ? new URL('zxing_reader.wasm', location.href).href : f } }); decode.ready = true; }
  const r = (await ZXingWASM.readBarcodes(img, { formats: ['EAN13', 'EAN8', 'UPCA', 'UPCE'], tryHarder: true, maxNumberOfSymbols: 1 }))[0];
  if (!r || !r.isValid) return null;
  return /UPC-?E/i.test(r.format) && r.text.length === 8 ? upcE(r.text) : r.text;
}
function scanSheet() {
  return { title: 'Scan a barcode', after: startCam, body: `${PREVIEW ? '<p class="card">The camera works in the installed app, not in this preview.</p>' : '<div class="cam"><video playsinline muted autoplay></video><i></i></div><p class="soft" id="camMsg" style="margin:10px 0">Hold the barcode inside the frame.</p><button class="alt wide" data-a="snap">Use a photo instead</button><input id="snapFile" type="file" accept="image/*" capture="environment" hidden>'}
  <form id="cform" class="row" style="margin-top:14px"><input id="f-code" class="x" inputmode="numeric" placeholder="Or type the number" aria-label="Barcode number" autocomplete="off"><button class="go">Find</button></form>` };
}
async function startCam() {
  if (PREVIEW) return;
  const v = $('.cam video'), msg = t => { const m = $('#camMsg'); if (m) m.textContent = t; };
  let live = true, stream; stopCam = () => { live = false; stream?.getTracks().forEach(t => t.stop()); };
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } } }); }
  catch (e) { return msg('The camera is off for this app. Allow it in iPhone Settings, use a photo, or type the number.'); }
  if (!live) return stream.getTracks().forEach(t => t.stop());
  v.srcObject = stream; v.play().catch(() => {});
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); let fails = 0;
  while (live) {
    await new Promise(r => setTimeout(r, 120)); if (!live) return; if (!v.videoWidth) continue;
    const W = v.videoWidth, H = v.videoHeight, w = W * .9, h = H * .5; c.width = Math.min(1200, w); c.height = c.width * h / w;
    x.drawImage(v, (W - w) / 2, (H - h) / 2, w, h, 0, 0, c.width, c.height);
    try { const t = await decode(x.getImageData(0, 0, c.width, c.height)); if (t && live) { navigator.vibrate?.(60); return lookup(t); } }
    catch (e) { if (++fails > 3) return msg("The scanner couldn't load. Check the connection, or type the number."); }
  }
}
async function picture(file, max) {
  const url = URL.createObjectURL(file), im = new Image(); im.src = url;
  try { await im.decode(); } finally { URL.revokeObjectURL(url); }
  const s = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
  c.width = im.naturalWidth * s; c.height = im.naturalHeight * s; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c;
}

/* nutrition label photo */
// tesseract.js 7.0.0 and its English data, kept in ocr/ so nothing is loaded from another site
const OCR = new URL('ocr/', location.href).href;
function labelSheet() {
  return { title: 'Read a label', body: `<p>Take a close, straight, well-lit photo of the Nutrition Facts panel. You'll check the numbers before saving.</p><button class="go wide" style="margin-top:14px" data-a="labelPhoto">Choose a photo</button><input id="labelFile" type="file" accept="image/*" hidden><p class="soft" id="ocr" role="status" style="margin-top:12px">The first use downloads the reader, about 5 to 10 MB.</p>` };
}
async function readLabel(file) {
  const sheet = stack.at(-1), say = t => { const e = $('#ocr'); if (e) e.textContent = t; };
  say('Reading the label…');
  try {
    const c = await picture(file, 1800); await lib(OCR + 'tesseract.min.js');
    const w = await Tesseract.createWorker('eng', 1, { workerPath: OCR + 'worker.min.js', corePath: OCR, langPath: OCR, workerBlobURL: false, logger: m => m.status === 'recognizing text' && say(`Reading the label… ${Math.round(m.progress * 100)}%`) });
    const t = (await w.recognize(c)).data.text; await w.terminate();
    if (stack.at(-1) !== sheet) return;
    const f = parseLabel(t);
    if (f.k == null) return say("Couldn't find the calories in that photo. Try closer and straighter, or enter the numbers by hand.");
    stack.pop(); toast('Check every number against the package.'); foodForm(f);
  } catch (e) { say("The label reader couldn't run. Check the connection, or enter the numbers by hand."); }
}
function parseLabel(t) {
  t = t.replace(/\b[Oo](?=\s?m?g\b)/g, '0').replace(/[|]/g, ' ');
  const g = re => { const m = t.match(re); return m ? num(m[1]) : null; }, u = '[^\\d\\n]{0,12}(\\d+(?:\\.\\d+)?)\\s*';
  // the reader often sees the "g" in "(55g)" as a 9 or a q
  const ss = t.match(/serving size\s*([^\n(]*)(?:\(\s*(\d+?(?:\.\d+)?)\s*(?:g|q|9|ml)\s*\))?/i);
  return { k: g(/calories(?!\s*from)[^\d]{0,25}(\d{1,4})/i), f: g(RegExp('total fat' + u + 'g', 'i')), sat: g(RegExp('saturated fat' + u + 'g', 'i')), na: g(RegExp('sodium' + u + 'mg', 'i')), c: g(RegExp('total carb[a-z.]*' + u + 'g', 'i')), fib: g(RegExp('fiber' + u + 'g', 'i')), sug: g(RegExp('total sugars?' + u + 'g', 'i')), add: g(/(\d+(?:\.\d+)?)\s*g\s*added/i), p: g(RegExp('protein' + u + 'g', 'i')), sl: ss?.[1]?.trim() || '', sg: num(ss?.[2]) };
}

/* portion */
let P = null;
function portion(food, entry) {
  const last = entry || recents().find(e => e.food.id === food.id);
  const sv = allSv(food); if (last && !sv.some(s => s.l === last.sv.l)) sv.push(last.sv);
  P = { food, sv, i: Math.max(0, last ? sv.findIndex(s => s.l === last.sv.l) : 0), qty: last?.qty || 1, edit: entry, meal: entry?.meal || meal, days: [] };
  push(portionSheet);
}
const QC = [.25, 1 / 3, .5, 2 / 3, .75, 1, 1.5, 2];
function svOpts() {
  const o = (s, i) => `<option value="${i}" ${i === P.i ? 'selected' : ''}>${esc(s.l)}${s.u && VOL[s.l] && !P.food.nog ? ` (${s.about ? 'about ' : ''}${r1(s.g)} g)` : ''}</option>`, all = P.sv.map((s, i) => [s, i]), g = (n, l) => l.length ? `<optgroup label="${n}">${l.map(x => o(...x)).join('')}</optgroup>` : '';
  return g('Servings', all.filter(([s]) => !isUnit(s))) + g('Spoons and cups', all.filter(([s]) => isUnit(s) && VOL[s.l])) + g('Weight', all.filter(([s]) => isUnit(s) && !VOL[s.l]));
}
function quickAmounts() { const el = $('.qchips'); if (!el) return; const l = P.sv[P.i].l; el.innerHTML = l === 'g' || l === 'ml' ? '' : QC.map(q => `<button type="button" data-a="qty" data-v="${q}" aria-pressed="${Math.abs(q - P.qty) < .006}">${qtyText(q)}</button>`).join(''); }
function portionSheet() {
  const f = P.food, star = S.foods.some(x => x.id === f.id && x.fav);
  return { title: f.name, after: portionSum, body: `<div class="row"><span class="soft x">${esc(f.brand)}</span>${f.quick ? '' : `<button class="alt" data-a="star" aria-pressed="${star}">${star ? '★ Favorite' : '☆ Favorite'}</button>`}</div><div id="psum" style="margin:12px 0"></div>
  <div class="two"><label>How many<input id="p-qty" type="number" inputmode="decimal" step="any" min="0" value="${r1(P.qty) === P.qty ? P.qty : +P.qty.toFixed(3)}"></label><label>Measure<select id="p-sv">${svOpts()}</select></label></div><div class="qchips" role="group" aria-label="Quick amounts"></div>
  ${pick ? '' : `<label style="margin-top:12px">Meal<select id="p-meal">${MEALS.map(([m, n]) => `<option value="${m}" ${m === P.meal ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`}
  ${pick ? '' : `<p class="soft" style="margin:14px 0 6px">${P.edit ? 'Copy to more days' : 'Also add to'}</p><div class="days">${Array.from({ length: 6 }, (_, i) => shift(cur, i + 1)).map(k => `<button class="alt" data-a="pday" data-v="${k}" aria-pressed="false" aria-label="${day(k).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}">${day(k).toLocaleDateString(undefined, { weekday: 'short' })}<br><b>${day(k).getDate()}</b></button>`).join('')}</div>`}
  <button class="go wide" style="margin-top:16px" data-a="log">${P.edit ? 'Save changes' : pick ? 'Add ingredient' : 'Add to log'}</button>${P.edit ? '<button class="alt wide" style="margin-top:10px" data-a="unlog">Remove from log</button>' : ''}` };
}
function portionSum() {
  const el = $('#psum'); if (!el) return; quickAmounts(); const n = scale(P.food.n, (P.qty || 0) * P.sv[P.i].g), g = v => v == null ? '–' : r1(v) + ' g';
  el.innerHTML = `<div class="row"><div class="x">${pts() ? `<b class="big">${r0(toPts(P.food, n.k))}</b> ${unit(toPts(P.food, n.k))}, ${r0(n.k)} calories` : `<b class="big">${r0(n.k)}</b> calories`}</div>${badge(score(P.food))}</div><p class="soft" style="margin-top:6px">Protein ${g(n.p)}, carbs ${g(n.c)}, fat ${g(n.f)}, fiber ${g(n.fib)}</p><p style="margin-top:4px">${(() => { const a = addOf(P.food), ag = a == null ? null : a * (P.qty || 0) * P.sv[P.i].g / 100; return `<b>Added sugar ${ag == null ? 'not listed' : r1(ag) + ' g'}</b><span class="soft">, total sugar ${n.sug == null ? 'not listed' : r1(n.sug) + ' g'}</span>`; })()}</p>`;
}
function put(food, sv, qty, m, days = [cur]) {
  const made = days.map(k => { const e = { id: uid(), meal: m, food: strip(food), sv, qty }; (S.log[k] ||= []).push(e); return e; }), ids = new Set(made.map(e => e.id)); save();
  toast(days.length > 1 ? `Added ${food.name} to ${days.length} days` : `Added ${food.name}`, 'Undo', () => { for (const k in S.log) S.log[k] = S.log[k].filter(x => !ids.has(x.id)); save(); results(); if (!stack.length) render(); }, days.length > 1 ? null : () => portion(food, made[0]));
}
const strip = f => { const { items, fav, portions, ...o } = f; return JSON.parse(JSON.stringify(o)); };
const byId = id => S.foods.find(f => f.id === id) || shown[id] || BASIC.find(f => f.id === id) || MENU.find(f => f.id === id);

/* create or edit a food */
let F = null;
function foodForm(f = {}) { F = { ...f }; push(foodSheet); }
function foodSheet() {
  const i = (k, l, x = '') => `<label>${l}<input data-f="${k}" id="f-${k}" type="number" inputmode="decimal" step="any" min="0" value="${F[k] ?? ''}" ${x}></label>`;
  return { title: F.id ? 'Edit food' : 'New food', body: `<form id="fform" class="stackv"><label>Name<input id="f-name" data-f="name" value="${esc(F.name)}" required></label><div class="two"><label>Serving<input id="f-sl" data-f="sl" value="${esc(F.sl)}" placeholder="1 bar or 2 tbsp"></label>${i('sg', 'Serving weight, g')}</div>
  <p class="soft">Enter the numbers for one serving, as printed on the label. If the serving names cups or spoons, such as 1/2 cup, you can log it in any of them later.</p><div class="two">${i('k', 'Calories', 'required')}${i('p', 'Protein, g')}${i('c', 'Total carbs, g')}${i('f', 'Total fat, g')}${i('sat', 'Saturated fat, g')}${i('fib', 'Fiber, g')}${i('sug', 'Total sugars, g')}${i('add', 'Added sugars, g')}${i('na', 'Sodium, mg')}</div>
  <button class="go">Save food</button>${F.id ? '<button type="button" class="alt" data-a="delFood">Delete food</button>' : ''}</form>` };
}
function saveFood() {
  const g = num(F.sg) || 100, n = {}; for (const i of NUT) n[i] = num(F[i]) == null ? null : num(F[i]) / g * 100;
  const l = (F.sl || '').trim() || '1 serving', old = S.foods.find(x => x.id === F.id);
  const food = { id: F.id || uid(), own: 1, name: F.name.trim(), brand: '', code: F.code || old?.code, n, nog: !num(F.sg), sv: [{ l: num(F.sg) ? `${l} (${r1(g)} g)` : l, g }], raw: { ...F }, fav: old?.fav };
  if (old) S.foods[S.foods.indexOf(old)] = food; else S.foods.push(food);
  save(); stack.pop(); if (old || !stack.length) { draw(); toast('Saved ' + food.name); } else portion(food);
}

/* recipes */
let R = null;
function recipeSheet() {
  const t = sum(R.items), s = R.portions || 1;
  return { title: R.id ? 'Edit recipe' : 'New recipe', body: `<div class="stackv"><label>Name<input id="r-name" value="${esc(R.name)}"></label><label>Servings it makes<input id="r-n" type="number" inputmode="decimal" step="any" min="0.1" value="${R.portions}"></label>
  <div><h3>Ingredients</h3>${R.items.map((e, i) => `<div class="row"><div class="x" style="padding:8px 0"><span class="nm">${esc(e.food.name)}</span><div class="soft">${esc(amount(e))}, ${r0(eat(e).k)} calories</div></div><button class="alt" data-a="rmIng" data-v="${i}" aria-label="Remove ${esc(e.food.name)}">Remove</button></div>`).join('') || '<p class="soft">Nothing added yet.</p>'}</div>
  <button class="alt" data-a="ing">Add an ingredient</button><p><b class="big" id="r-k">${r0(t.k / s)}</b> calories per serving</p><button class="go" data-a="saveRecipe">Save recipe</button>${R.id ? `<button class="alt" data-a="logRecipe">Log a serving</button><button class="alt" data-a="delRecipe">Delete recipe</button>` : ''}</div>` };
}
function saveRecipe() {
  if (!R.name.trim()) return toast('Give the recipe a name.'), null; if (!R.items.length) return toast('Add at least one ingredient.'), null; if (!(R.portions > 0)) return toast('Enter how many servings it makes.'), null;
  const t = sum(R.items), n = {}; for (const i of NUT) n[i] = i === 'add' ? null : t[i] / R.portions;
  for (const i of ['p', 'sat']) if (R.items.some(e => e.food.n[i] == null && e.food.n.k >= 5)) n[i] = null;
  // sugar counted only from ingredients that aren't whole foods; unknown if any of those lacks a number
  let sugar = 0; for (const e of R.items) if (!e.food.whole) { const v = e.food.n.add ?? e.food.n.sug; if (v == null) { if (e.food.n.k >= 5) sugar = NaN; } else sugar += v * grams(e) / 100; }
  n.add = isNaN(sugar) ? null : sugar / R.portions; if (n.add == null) n.sug = null;
  const old = S.foods.find(x => x.id === R.id), f = { id: R.id || uid(), name: R.name.trim(), brand: 'Recipe', n, nog: 1, sv: [{ l: '1 serving', g: 100 }], items: R.items, portions: R.portions, fav: old?.fav };
  if (old) S.foods[S.foods.indexOf(old)] = f; else S.foods.push(f); save(); return f;
}

/* daily target: Mifflin-St Jeor resting energy x activity, minus 250 or 500 a day to lose */
let B = {};
function calcTarget(b) {
  const kg = S.set.unit === 'kg' ? num(b.w) : num(b.w) / 2.20462, cm = S.set.unit === 'kg' ? num(b.cm) : ((num(b.ft) || 0) * 12 + (num(b.inch) || 0)) * 2.54, age = num(b.age);
  if (!b.sex || !(kg >= 30 && kg <= 350) || !(cm >= 120 && cm <= 230) || !(age > 0 && age < 110)) return null;
  if (age < 18) return { msg: 'This estimate is only for adults. A doctor can help set a target for anyone under 18.' };
  const rest = 10 * kg + 6.25 * cm - 5 * age + (b.sex === 'm' ? 5 : -161), keep = Math.round(rest * b.act / 10) * 10, floor = b.sex === 'm' ? 1500 : 1200, bmi = kg / (cm / 100) ** 2;
  let k = keep - b.cut, msg = '';
  if (b.cut && bmi < 18.5) { k = keep; msg = 'At this height and weight, losing weight is not recommended, so this is the amount to stay steady. Please check with a doctor.'; }
  else if (b.cut && k < floor) { k = Math.min(keep, floor); msg = `The math came out lower, but this stops at ${r0(k)}. Going below that is best done with a doctor or dietitian.`; }
  return { k, keep, msg };
}
function calcSheet() {
  const i = (k, l, x = '') => `<label>${l}<input id="c-${k}" data-c="${k}" type="number" inputmode="decimal" step="any" min="0" value="${esc(B[k] ?? '')}" ${x}></label>`;
  const sel = (k, l, o) => `<label>${l}<select id="c-${k}" data-c="${k}">${o.map(([v, t]) => `<option value="${v}" ${String(B[k]) === String(v) ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
  return { title: 'Work out a target', after: calcShow, body: `<div class="stackv">${S.set.unit === 'kg' ? `<div class="two">${i('cm', 'Height, cm')}${i('w', 'Weight, kg')}</div>` : `<div class="three">${i('ft', 'Height, feet')}${i('inch', 'Inches')}${i('w', 'Weight, lb')}</div>`}
  <div class="two">${i('age', 'Age')}${sel('sex', 'Sex, for the formula', [['', 'Choose'], ['f', 'Female'], ['m', 'Male']])}</div>
  ${sel('act', 'Usual day', [[1.2, 'Mostly sitting, or a Fitbit adds activity'], [1.375, 'Light exercise 1 to 3 days a week'], [1.55, 'Moderate exercise 3 to 5 days a week'], [1.725, 'Hard exercise 6 or 7 days a week']])}
  ${sel('cut', 'Goal', [[0, 'Stay the same'], [250, 'Lose slowly, about 1/2 lb a week'], [500, 'Lose about 1 lb a week']])}
  <div id="cout" role="status"></div><p class="soft">An estimate from the Mifflin-St Jeor formula. Real needs can differ by a few hundred calories. Don't use it if pregnant or breastfeeding, or with a condition or medicine that affects eating or weight; ask a doctor instead.</p></div>` };
}
function calcShow() {
  const el = $('#cout'), c = calcTarget(B); if (!el) return;
  el.innerHTML = !c ? '<p class="soft">Fill in every box to see a number.</p>' : c.k == null ? `<p>${c.msg}</p>` : `<p><b class="big">${r0(c.k)}</b> calories a day</p><p class="soft" style="margin:6px 0 12px">${c.msg || (+B.cut ? `Staying the same would take about ${r0(c.keep)}.` : '')}${+B.act > 1.2 && S.set.back ? ' This already counts exercise, so using it stops Fitbit calories from being added on top.' : ''}</p><button class="go wide" data-a="useTarget">Use this target</button>`;
}

/* quick calories, health */
const quickSheet = () => ({ title: 'Quick calories', body: `<form id="qform" class="stackv"><p class="soft">Handy for restaurants that post calories on the menu.</p><label>What was it?<input id="q-name" placeholder="Restaurant meal"></label><label>Calories<input id="q-k" type="number" inputmode="numeric" min="0" step="any" required></label><button class="go">Next</button></form>` });
const EFF = ['Easy', 'Medium', 'Hard'];
let X = null, xq = '';
const lastKg = () => { const w = Object.entries(S.weight).filter(e => e[0] <= cur).sort((a, b) => a[0] < b[0] ? 1 : -1)[0]?.[1] ?? Object.entries(S.weight).sort()[0]?.[1] ?? num(S.set.body?.w); return w ? S.set.unit === 'kg' ? w : w / 2.20462 : null; };
const metOf = n => ACTS.flatMap(g => g[1]).find(a => a[0] === n)?.[1] || [3, 5, 7.5];
// calories above resting, since resting calories are already part of the daily target
const actK = x => { const kg = lastKg() || (x.w ? S.set.unit === 'kg' ? x.w : x.w / 2.20462 : 0); return Math.round((metOf(x.n)[x.lv] - 1) * kg * (x.min || 0) / 60); };
const usual = () => { const seen = {}; for (const k of Object.keys(S.acts).sort().reverse()) for (const x of [...S.acts[k]].reverse()) { (seen[x.n] ||= { x, c: 0 }).c++; } return Object.values(seen).sort((a, b) => b.c - a.c).slice(0, 5).map(o => o.x); };
const actRow = (n, s, v, plus = '') => `<div class="row"><button class="item x" data-a="actPick" data-v="${esc(n)}"><span class="x"><span class="nm">${esc(n)}</span>${s ? `<span class="soft">${s}</span>` : ''}</span></button>${plus}</div>`;
function actList() {
  const w = plain(xq).split(' ').filter(Boolean), hit = a => { const t = plain(a[0] + ' ' + a[2]); return w.every(x => (' ' + t).includes(' ' + x)); }, name = xq.trim(), u = w.length ? [] : usual();
  const g = ACTS.map(([h, l]) => [h, l.filter(a => !w.length || hit(a))]).filter(x => x[1].length), exact = ACTS.some(x => x[1].some(a => a[0].toLowerCase() === name.toLowerCase()));
  $('#x-res').innerHTML = (u.length ? `<h3 style="margin-top:14px">Your usual</h3>${u.map(x => actRow(x.n, `${r0(x.min)} min, ${EFF[x.lv].toLowerCase()}`, x.id, `<button class="plus" data-a="actFast" data-v="${esc(x.id)}" aria-label="Add ${esc(x.n)}, ${r0(x.min)} minutes, now">+</button>`)).join('')}` : '')
    + g.map(([h, l]) => `<h3 style="margin-top:14px">${h}</h3>${l.map(a => actRow(a[0])).join('')}`).join('') + (name && !exact ? `<button class="go wide" style="margin-top:16px" data-a="actPick" data-v="${esc(name)}">Add "${esc(name)}" myself</button>` : '');
}
const actSheet = () => ({ title: 'Add activity', after: actList, body: `<input id="x-q" type="search" placeholder="Search, or name your own" aria-label="Search activities" autocomplete="off" value="${esc(xq)}"><div id="x-res"></div>` });
const segs = (id, l, on) => `<div class="seg plain" role="group" style="margin:6px 0 0;grid-template-columns:repeat(${l.length},1fr)">${l.map(([v, n]) => `<button type="button" data-a="${id}" data-v="${v}" aria-pressed="${on === v}">${n}</button>`).join('')}</div>`;
function actForm() {
  const ask = !lastKg();
  return { title: X.n, after: actShow, body: `<form id="xform" class="stackv">${ask ? `<label>Your weight, ${S.set.unit}<input id="x-w" type="number" inputmode="decimal" min="50" max="800" step="any" value="${X.w || ''}"></label><p class="soft" style="margin-top:-6px">Only used to estimate calories.</p>` : ''}
  <label>Minutes<input id="x-min" type="number" inputmode="numeric" min="1" max="1440" step="1" required value="${X.min || ''}"></label>
  <div>How hard was it?${segs('actLv', [[0, 'Easy'], [1, 'Medium'], [2, 'Hard']], X.lv)}<p class="soft" id="x-hint" style="margin-top:6px"></p></div>
  <label>Active calories<input id="x-k" type="number" inputmode="numeric" min="0" max="5000" step="1" required value="${X.k ?? ''}"></label><p class="soft" style="margin-top:-6px">An estimate. If a watch or machine gave a number, type that instead.</p>
  <div>Were you wearing your Fitbit?${segs('actWorn', [[1, 'Yes'], [0, 'No']], X.worn)}<p class="soft" id="x-note" style="margin-top:6px"></p></div>
  <button class="go">${X.id ? 'Save' : 'Add activity'}</button>${X.id ? '<button type="button" class="alt" data-a="actDel">Remove</button>' : ''}</form>` };
}
function actShow() {
  if (!X.own) { X.k = X.min ? actK(X) || null : null; $('#x-k').value = X.k ?? ''; }
  document.querySelectorAll('#xform [data-a=actLv]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === X.lv)); document.querySelectorAll('#xform [data-a=actWorn]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === X.worn));
  $('#x-hint').textContent = ['Easy: you could sing.', 'Medium: you could talk, but not sing.', 'Hard: only a few words at a time.'][X.lv];
  const add = inU((X.k || 0) * S.set.back / 100);
  $('#x-note').textContent = X.worn == null ? (S.fit.w.some(w => w.k === cur && same(w.n, X.n)) ? 'Your Fitbit already recorded this one, so pick Yes.' : 'This keeps a workout from being counted twice.') : X.worn ? 'It goes on the list, but adds nothing extra. The Fitbit already counted it.' : !S.set.back ? 'It goes on the list. Settings is set to add no activity back to the budget.' : `Adds ${add} ${unit(add)} to the day${S.set.back < 100 ? `, with ${S.set.back}% added back` : ''}.`;
}
function putAct(x) { (S.acts[cur] ||= []).push(x); save(); done(); toast(`Added ${x.n}`, 'Undo', () => { S.acts[cur] = S.acts[cur].filter(y => y !== x); save(); render(); }); }
function healthSheet() {
  const h = S.health[cur] || {};
  return { title: 'Activity and weight', body: `  <form id="hform" class="stackv"><label>Steps<input id="h-steps" type="number" inputmode="numeric" min="0" step="any" value="${h.steps ?? ''}"></label><label>Active calories from Fitbit<input id="h-burned" type="number" inputmode="numeric" min="0" step="any" value="${h.burned ?? ''}"></label><label>Weight, ${S.set.unit}<input id="h-weight" type="number" inputmode="decimal" min="0" step="any" value="${S.weight[cur] ?? ''}"></label><button class="go">Save</button></form>
  ${entries(cur).length ? `<button class="alt wide" style="margin-top:12px" data-a="copyK">Copy ${r0(sum(entries(cur)).k)} calories eaten</button><p class="soft" style="margin-top:8px">To put it in Apple Health, run a Shortcut with Get Clipboard, then Log Health Sample (Dietary Energy). Do this once, at the end of the day.</p>` : ''}` };
}
function parseHealth(t) {
  const g = re => { const m = t.match(re); if (!m) return null; let s = m[1].replace(/[,\s](?=\d{3}(\D|$))/g, ''); return num(s); };
  return { steps: g(/steps?\D{0,5}([\d][\d.,]*)/i), burned: g(/(?:burned|energy|calories)\D{0,5}([\d][\d.,]*)/i), weight: g(/weight\D{0,5}([\d][\d.,]*)/i), kg: /weight[^\n]*kg/i.test(t), lb: /weight[^\n]*lb/i.test(t) };
}
function setHealth(h) {
  const o = S.health[cur] = { ...(S.health[cur] || {}) };
  for (const k of ['steps', 'burned']) if (h[k] != null) o[k] = Math.round(h[k]);
  if (h.weight) { let w = h.weight; if (h.kg && S.set.unit === 'lb') w *= 2.20462; if (h.lb && S.set.unit === 'kg') w /= 2.20462; S.weight[cur] = r1(w); }
  save();
}

/* ---------- toast ---------- */
let tt, undo, more;
function toast(m, b, f, g) { const t = $('#toast'); undo = f; more = g; t.innerHTML = `<span>${esc(m)}</span>${g ? '<button data-a="more">More days</button>' : ''}${b ? `<button data-a="undo">${b}</button>` : ''}`; t.hidden = false; (dlg.open ? dlg : document.body).append(t); clearTimeout(tt); tt = setTimeout(() => t.hidden = true, 5000); }
dlg.addEventListener('close', () => document.body.append($('#toast')));
const _draw = draw; draw = function () { document.body.append($('#toast')); _draw(); if (dlg.open && !$('#toast').hidden) dlg.append($('#toast')); };

/* ---------- actions ---------- */
const A = {
  tab(v) { view = v; render(); scrollTo(0, 0); }, day(v) { cur = shift(cur, +v); render(); }, mode(v) { S.set.mode = v; save(); render(); $(`.seg [data-v=${v}]`)?.focus({ preventScroll: true }); }, goto(v) { cur = v; render(); }, scanNow() { A.add(); push(scanSheet); }, back,
  add(v) { if (side === 'fit') { side = 'food'; view = 'today'; render(); } if (view !== 'today') cur = today(); meal = v || mealNow(); q = ''; pick = null; stack = []; push(addSheet); },
  open(v) { const f = byId(v); if (f) { if (!stack.length) { cur = today(); meal = mealNow(); } portion(f); } },
  fast(v) { const f = byId(v), l = recents().find(e => e.food.id === v), sv = l && allSv(f).find(s => s.l === l.sv.l), s = sv || f.sv[0], n = sv ? l.qty : 1; if (pick) { const cb = pick; pick = null; cb({ food: strip(f), sv: s, qty: n }); stack.pop(); return draw(); } put(f, s, n, meal); results(); },
  why(v) { if (WHY[v]) push(whySheet(v)); },
  edit(v) { const e = entries(cur).find(x => x.id === v); if (e) { stack = []; portion(e.food, e); } },
  log() {
    if (!(P.qty > 0)) return toast('Enter an amount above zero.');
    const sv = P.sv[P.i];
    if (P.edit) { Object.assign(P.edit, { qty: P.qty, sv, meal: P.meal }); save(); done(); if (P.days.length) put(P.food, sv, P.qty, P.meal, P.days); return; }
    if (pick) { const cb = pick; pick = null; cb({ food: strip(P.food), sv, qty: P.qty }); while (stack.length && stack.at(-1) !== recipeSheet) stack.pop(); return draw(); }
    put(P.food, sv, P.qty, P.meal, [cur, ...P.days]); view = 'today'; done();
  },
  qty(v) { P.qty = +v; $('#p-qty').value = +P.qty.toFixed(3); portionSum(); },
  pday(v, b) { const on = P.days.includes(v); P.days = on ? P.days.filter(k => k !== v) : [...P.days, v]; b.setAttribute('aria-pressed', !on); },
  more() { $('#toast').hidden = true; more?.(); }, hzPick() { $('#hzFile').click(); }, hzMore() { hzAll = true; const y = scrollY; render(); scrollTo(0, y); },
  hzFind(v) { const f = S.hz.foods[+v]; A.add(); q = f.name.replace(/[^\w\s'&%./-]/g, ' ').replace(/\s+/g, ' ').trim(); draw(); },
  hzDone(v) { const old = S.hz, i = +v, f = old.foods[i]; S.hz = { ...old, foods: old.foods.filter((_, j) => j !== i) }; save(); const y = scrollY; render(); scrollTo(0, y); toast('Done with ' + f.name, 'Undo', () => { S.hz = old; save(); render(); }); },
  notes() { pasted = ''; stack = []; push(notesSheet); },
  saveNotes() { const { weeks, months } = parseNotes(pasted), old = S.hist; S.hist = { weeks, months }; save(); done(); toast('Notes saved on this phone', 'Undo', () => { S.hist = old; save(); render(); }); },
  span(v) { span = v; const y = scrollY; render(); scrollTo(0, y); },
  async copyAvg() { const t = `Plateful averages ${span === 'week' ? 'by week' : 'by month'}\n` + periods(span).map(p => `${p.name}: ${range(p.days, 'cal').map(Math.round).join('-')}; ${range(p.days, 'pro').map(r1).join('-')}${span === 'week' ? '; ' + net(p) : ''}; Avg. ${Math.round(p.cal)}/${r1(p.pro)}`).join('\n'); try { await navigator.clipboard.writeText(t); toast('Copied'); } catch (e) { toast('Copying was blocked.'); } },
  hush() { S.hush = today(); save(); render(); },
  unlog() { const e = P.edit, k = cur; S.log[k] = entries(k).filter(x => x !== e); save(); done(); toast('Removed ' + e.food.name, 'Undo', () => { (S.log[k] ||= []).push(e); save(); render(); }); },
  act() { xq = ''; if (view === 'fweek' || view === 'fwork' || view === 'ftrends') cur = today(); push(actSheet); },
  actPick(v) { const u = usual().find(x => x.n === v); X = { n: v.slice(0, 60), min: u?.min || null, lv: u?.lv ?? 1, worn: u ? u.worn : null }; push(actForm); },
  actFast(v) { const x = usual().find(y => y.id === v); if (x) putAct({ ...x, id: uid() }); },
  actEdit(v) { const x = S.acts[cur].find(y => y.id === v); X = { ...x, own: 1 }; push(actForm); },
  actLv(v) { X.lv = +v; X.own = 0; actShow(); }, actWorn(v) { X.worn = +v; actShow(); },
  actDel() { const k = cur, l = S.acts[k], i = l.findIndex(y => y.id === X.id), x = l.splice(i, 1)[0]; save(); done(); toast('Removed ' + x.n, 'Undo', () => { l.splice(i, 0, x); save(); render(); }); },
  memo(v) { M = S.memo.find(m => m.id === v) || null; push(memoSheet); },
  memoDone(v) { const i = S.memo.findIndex(m => m.id === v); if (i < 0) return; const m = S.memo.splice(i, 1)[0]; save(); done(); toast('Note cleared', 'Undo', () => { S.memo.splice(i, 0, m); save(); render(); }); },
  undo() { undo?.(); $('#toast').hidden = true; },
  repeat(m) { const l = entries(shift(cur, -1)).filter(e => e.meal === m).map(e => ({ ...JSON.parse(JSON.stringify(e)), id: uid() })); (S.log[cur] ||= []).push(...l); save(); render(); },
  star(v, b) { const i = S.foods.findIndex(x => x.id === P.food.id); if (i < 0) S.foods.push({ ...strip(P.food), fav: 1 }); else { const f = S.foods[i]; f.fav = f.fav ? 0 : 1; if (!f.fav && !f.own && !f.items) S.foods.splice(i, 1); } save(); const on = S.foods.some(x => x.id === P.food.id && x.fav); b.textContent = on ? '★ Favorite' : '☆ Favorite'; b.setAttribute('aria-pressed', on); },
  online, scan() { push(scanSheet); }, label() { push(labelSheet); }, quick() { push(quickSheet); }, snap() { $('#snapFile').click(); }, labelPhoto() { if (PREVIEW) return toast('Label reading works in the installed app.'); $('#labelFile').click(); },
  newFood() { foodForm({ name: stack.length ? q.trim() : '' }); },
  missing() { const m = q.trim(); if (m && !S.miss.includes(m)) { S.miss.push(m); save(); results(); toast('Added to the missing list in My foods'); } },
  unmiss(v) { S.miss.splice(+v, 1); save(); render(); },
  async copyMiss() { try { await navigator.clipboard.writeText('Plateful is missing:\n' + S.miss.map(m => '- ' + m).join('\n')); toast('Copied. Paste it into a text.'); } catch (e) { toast('Copying was blocked.'); } }, editFood(v) { const f = byId(v); foodForm({ ...f.raw, id: f.id, code: f.code }); },
  delFood() { const i = S.foods.findIndex(f => f.id === F.id), f = S.foods.splice(i, 1)[0]; save(); done(); toast('Deleted ' + f.name, 'Undo', () => { S.foods.push(f); save(); render(); }); },
  newRecipe() { R = { name: '', portions: 4, items: [] }; stack = []; push(recipeSheet); },
  editRecipe(v) { const f = byId(v); R = { id: f.id, name: f.name, portions: f.portions, items: [...f.items] }; stack = []; push(recipeSheet); },
  ing() { q = ''; const r = R; pick = e => r.items.push(e); push(addSheet); }, rmIng(v) { R.items.splice(+v, 1); draw(); },
  saveRecipe() { const f = saveRecipe(); if (f) { done(); toast('Saved ' + f.name); } },
  logRecipe() { const f = saveRecipe(); if (f) { cur = today(); meal = mealNow(); stack = []; portion(f); } },
  delRecipe() { R.id && A.delFood.call(F = { id: R.id }); },
  calc() { const w = Object.entries(S.weight).sort((a, b) => a[0] < b[0] ? 1 : -1)[0]; B = { act: 1.2, cut: 0, ...S.set.body, ...(w ? { w: w[1] } : {}) }; stack = []; push(calcSheet); },
  useTarget() { const c = calcTarget(B); if (!c?.k) return; S.set.target = c.k; S.set.body = { ...B }; if (+B.act > 1.2) S.set.back = 0; save(); navigator.storage?.persist?.(); done(); toast(`Daily target set to ${r0(c.k)} calories`); },
  health() { push(healthSheet); },
  sync() { if (PREVIEW) return toast('In the installed app, this runs the iPhone Shortcut that collects your Fitbit numbers.'); cur = today(); setTimeout(() => { stack = []; push(syncSheet); }, 400); },
  async paste() { let t; try { t = await navigator.clipboard.readText(); } catch (e) { return toast('Pasting was blocked. Type the numbers instead.'); } const h = parseHealth(t); if (h.steps == null && h.burned == null && !h.weight) return toast('No steps, burned or weight on the clipboard. Run the Shortcut first.'); setHealth(h); done(); toast(`Updated: ${[h.steps != null && r0(h.steps) + ' steps', h.burned != null && r0(h.burned) + ' active calories', h.weight && 'weight'].filter(Boolean).join(', ')}`); },
  async copyK() { try { await navigator.clipboard.writeText(String(Math.round(sum(entries(cur)).k))); toast('Copied'); } catch (e) { toast('Copying was blocked.'); } },
  async backup() {
    if (PREVIEW) return toast('Backups work in the installed app.');
    const { set: { key: _, ...set }, ...o } = S, file = new File([JSON.stringify({ ...o, set })], `plateful-${today()}.json`, { type: 'application/json' });
    try { if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file] }); } catch (e) { if (e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9999);
  },
  restore() { $('#s-file').click(); },
  wipeSample() { S = blank(); save(); cur = today(); render(); }
};
Object.assign(A, FA);
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) A[b.dataset.a](b.dataset.v, b); });
/* swipe a food row sideways to add it; up and down still scrolls */
let sw = null, swiped = 0;
document.addEventListener('pointerdown', e => { const el = e.target.closest('.swipe'); sw = el && e.isPrimary ? { el, x: e.clientX, y: e.clientY, on: false } : null; });
document.addEventListener('pointermove', e => {
  if (!sw) return; const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
  if (!sw.on) { if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) return sw = null; if (Math.abs(dx) < 12) return; sw.on = true; }
  sw.dx = Math.max(-130, Math.min(130, dx)); sw.el.firstElementChild.style.transform = `translateX(${sw.dx}px)`; sw.el.classList.toggle('ready', Math.abs(sw.dx) > 70);
});
const swEnd = e => { const s = sw; sw = null; if (!s?.on) return; swiped = Date.now(); s.el.firstElementChild.style.transform = ''; s.el.classList.remove('ready'); if (e.type === 'pointerup' && Math.abs(s.dx) > 70) A.fast(s.el.dataset.id); };
document.addEventListener('pointerup', swEnd); document.addEventListener('pointercancel', swEnd);
document.addEventListener('click', e => { if (Date.now() - swiped < 350) { e.stopPropagation(); e.preventDefault(); } }, true);
document.addEventListener('submit', e => {
  e.preventDefault(); const id = e.target.id;
  if (id === 'setup') { S.set.target = num($('#f-first').value) || null; save(); navigator.storage?.persist?.(); render(); }
  if (id === 'sform') { $('#a-q').blur(); online(); }
  if (id === 'cform') lookup($('#f-code').value);
  if (id === 'fform') saveFood();
  if (id === 'qform') { const k = num($('#q-k').value); const f = { id: uid(), quick: 1, nog: 1, name: $('#q-name').value.trim() || 'Quick calories', brand: '', n: { k }, sv: [{ l: '1 serving', g: 100 }] }; stack.pop(); portion(f); }
  if (id === 'hform') { const g = i => num($('#h-' + i).value), o = { steps: g('steps'), burned: g('burned') }; S.health[cur] = o; delete S.weight[cur]; setHealth({ ...o, weight: g('weight') }); done(); }
  if (id === 'xform') {
    if (X.worn == null) return toast('Choose Yes or No for the Fitbit question.');
    if (X.w && !lastKg()) S.set.body = { ...S.set.body, w: X.w };
    const o = { id: X.id || uid(), n: X.n, min: X.min, lv: X.lv, k: Math.round(X.k || 0), worn: X.worn };
    if (X.id) { Object.assign(S.acts[cur].find(y => y.id === X.id), o); save(); done(); toast('Saved'); } else putAct(o);
  }
  if (id === 'mform') { const t = $('#m-text').value.trim(), d = $('#m-day').value || null; if (!t) return; if (M) Object.assign(M, { t, d }); else { S.memo.unshift({ id: uid(), t, d }); memoDraft = ''; } save(); done(); toast('Note saved'); }
  if (id === 'wform') { const w = num($('#f-w').value); if (w) { S.weight[today()] = w; save(); render(); } }
});
document.addEventListener('input', e => {
  const t = e.target, v = t.value;
  if (t.id === 'x-q') { xq = v; actList(); } if (t.id === 'x-min') { X.min = num(v); X.own = 0; actShow(); } if (t.id === 'x-w') { X.w = num(v); actShow(); } if (t.id === 'x-k') { X.k = num(v); X.own = 1; actShow(); }
  if (t.id === 'm-text' && !M) memoDraft = v;
  if (t.id === 'n-text') { pasted = v; notesShow(); }
  if (t.id === 'a-q') { q = v; results(); } if (t.id === 'p-qty') { P.qty = num(v) || 0; portionSum(); }
  if (t.dataset.f) F[t.dataset.f] = v; if (t.dataset.c) { B[t.dataset.c] = v; calcShow(); }
  if (t.id === 'r-name') R.name = v; if (t.id === 'r-n') { R.portions = num(v); $('#r-k').textContent = r0(sum(R.items).k / (R.portions || 1)); }
});
document.addEventListener('change', async e => {
  const t = e.target, v = t.value;
  if (t.id === 'a-meal') meal = v; if (t.id === 'p-meal') P.meal = v;
  if (t.id === 'p-sv') { const was = P.sv[P.i], fine = x => x.l === 'g' || x.l === 'ml'; P.i = +v; const now = P.sv[P.i]; if (fine(now)) P.qty = Math.round(P.qty * was.g / now.g); else if (fine(was)) P.qty = 1; $('#p-qty').value = P.qty; portionSum(); }
  if (t.id === 's-target') { S.set.target = num(v) || null; $('#lowNote').hidden = !(S.set.target && S.set.target < 1200); save(); }
  if (t.id === 's-first') { S.set.first = +v; save(); } if (t.id === 's-mode') { S.set.mode = v; save(); } if (t.id === 's-week') { S.set.week = num(v) || 0; save(); } if (t.id === 's-tips') { S.set.tips = +v; save(); } if (t.id === 's-streak') { S.set.streak = +v; save(); }
  if (t.id === 's-carry') { S.set.carry = num(v) ? { n: Math.round(num(v)), from: today() } : null; save(); } if (t.dataset.goal) { S.set.goal[t.dataset.goal] = num(v) || 0; save(); }
  if (t.id === 's-back') { S.set.back = +v; save(); } if (t.id === 's-key') { S.set.key = v.trim(); save(); }
  if (t.id === 's-unit' && v !== S.set.unit) { const f = v === 'kg' ? 1 / 2.20462 : 2.20462; for (const k in S.weight) S.weight[k] = r1(S.weight[k] * f); S.set.unit = v; S.set.body = {}; save(); }
  const file = t.files?.[0]; if (!file) return;
  if (t.id === 'hzFile') {
    const old = S.hz; let n = 0;
    for (const x of t.files) { const p = parseHealthi(await x.text()); n += Object.keys(p.days).length; if (Object.keys(p.days).length) S.hz = addHealthi(p); }
    if (!n) return toast("That doesn't look like a Healthi export. Use the CSV file from Export Logs.");
    save(); render(); return toast(`Brought in ${n} days from Healthi`, 'Undo', () => { S.hz = old; save(); render(); });
  }
  if (t.id === 'labelFile') readLabel(file);
  if (t.id === 'snapFile') { try { const c = await picture(file, 1600), code = await decode(c.getContext('2d').getImageData(0, 0, c.width, c.height)); if (code) lookup(code); else toast('No barcode found in that photo. Try closer, or type the number.'); } catch (x) { toast("Couldn't read that photo."); } }
  if (t.id === 's-file') { try { const o = JSON.parse(await file.text()); if (o.v !== 1 || typeof o.log !== 'object') throw 0; const old = S; S = merge(clean(o)); S.set.key ||= old.set.key; save(); render(); toast('Backup restored', 'Undo', () => { S = old; save(); render(); }); } catch (x) { toast("That file isn't a Plateful backup."); } }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) return; const t = today(); if (t !== lastToday) { if (cur === lastToday) cur = t; lastToday = t; if (!stack.length) render(); } fitAuto(); });

/* ---------- start ---------- */
if (PREVIEW && !hadData) {
  const e = (n, m, qty = 1) => { const f = BASIC.find(x => x.name === n); return { id: uid(), meal: m, food: strip(f), sv: f.sv[0], qty }; };
  S.sample = 1; S.set.target = 1800; S.set.week = 1000; S.health[cur] = { steps: 6412, burned: 240 };
  S.log[cur] = [e('Oatmeal, cooked in water', 'b'), e('Blueberries', 'b', .5), e('Milk, 2%', 'b', .5), e('Chicken breast, cooked', 'l', 1.5), e('Quinoa, cooked', 'l'), e('Broccoli, cooked', 'l'), e('Olive oil', 'l'), e('Almonds', 's')];
  for (let i = 1; i < 14; i++) { const k = shift(cur, -i); S.log[k] = [e('Egg, large', 'b', 2), e('Bread, whole wheat', 'b', 2), e('Banana', 'b'), e('Turkey, sliced deli', 'l', 2), e('Pasta, cooked', 'd', 2 + i % 3), e('Salmon, cooked', 'd', 2), e('Dark chocolate, 70-85%', 's', i % 2 + .5)]; S.health[k] = { steps: 5200 + i * 733 % 4100, burned: 200 }; S.weight[k] = r1(164 + i * .12 + [.6, -.5, .2, -.3][i % 4]); }
}
fitBoot();
if (!PREVIEW && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
