import { Stage } from '../../lib/stage.js';
import { HW, STATES, model, simulate, num, cnum, vec, matrix, fix, cmul, conj } from './math.js';
import { EigenScene, STEPS as ES } from './eigen.js';
import { CosSinScene, STEPS as CS, range, perState, SIDES } from './cossin.js';
import { PatternScene, STAR5, LOW, plane as planeOf, arms } from './pattern.js';
import { ChainView, curves, turnChart, jumpChart, partsChart } from './charts.js';

const $ = s => document.querySelector(s), K = (s, o) => window.katex.renderToString(s, { throwOnError: false, trust: true, strict: false, ...o });
const rich = s => s.replace(/\$([^$]+)\$([.,:;]?)/g, (_, f, p) => (p ? `<span style="white-space:nowrap">${K(f)}${p}</span>` : K(f)));
const url = new URLSearchParams(location.search), still = url.has('still');
const SETS = { '4, 5, 1': HW, 'Equal rates': { rate: [3, 3, 3], fwd: [1, 1, 1] }, 'Real eigenvalues': { rate: [10, 1, 1], fwd: [1, 1, 1] }, 'Jumps both ways': { rate: [4, 5, 1], fwd: [0.9, 0.9, 0.9] } };
const st = { view: url.get('view') || 'eigen', step: { eigen: +(url.get('step') || 1) - 1, cos: +(url.get('step') || 1) - 1 }, f: +(url.get('t') || 0), play: !still, shrink: true, pick: 0, start: 0, want: { rate: HW.rate.slice(), fwd: HW.fwd.slice() }, cur: { rate: HW.rate.slice(), fwd: HW.fwd.slice() } };
if (url.get('set')) { const s = Object.values(SETS)[+url.get('set')]; for (const k of ['want', 'cur']) st[k] = { rate: s.rate.slice(), fwd: s.fwd.slice() }; }
for (const [v, list] of [['eigen', ES], ['cos', CS]]) st.step[v] = st.view === v ? Math.max(0, Math.min(list.length - 1, st.step[v] || 0)) : 0;
let M = model(st.cur.rate, st.cur.fwd, st.start), sim = simulate(M, 420, 753), simKey = '';

// ---------- the chain's own controls, the same in every view ----------
const chain = $('#chain'), INKS = ['var(--S)', 'var(--I)', 'var(--R)'];
chain.innerHTML = STATES.map((s, i) => `<div class="from"><div class="row"><label for="r${i}"><b style="color:${INKS[i]}">${s}</b> is left at rate</label><input type="text" id="rt${i}" inputmode="decimal" aria-label="rate out of ${s}"></div><input type="range" id="r${i}" min="0.2" max="12" step="any" style="--c:${INKS[i]}">
  <div class="go" title="The probabilities of the two jumps out of ${s}"><span id="pa${i}"></span><input type="range" id="p${i}" min="0" max="1" step="any" aria-label="probability of ${s} to ${STATES[(i + 1) % 3]}" style="--c:${INKS[(i + 1) % 3]}"><span id="pb${i}"></span></div></div>`).join('')
  + `<div class="starts"><span>Starts at</span><div class="seg" id="starts">${STATES.map((s, i) => `<button data-i="${i}">${s}</button>`).join('')}</div></div><div class="sets">${Object.keys(SETS).map(k => `<button data-k="${k}">${k}</button>`).join('')}</div>`;
const spread = v => Math.max(...v) - Math.min(...v), nameOf = s => (s.alt && !M.complex ? s.alt : s.name), minus = s => s.replace('-', '−');
const near = (v, list, d) => { for (const x of list) if (Math.abs(v - x) < d) return x; return v; };
for (let i = 0; i < 3; i++) {
  $('#r' + i).oninput = e => { st.want.rate[i] = near(Math.round(e.target.value * 100) / 100, Array.from({ length: 12 }, (_, n) => n + 1), 0.06); controls(); };
  $('#p' + i).oninput = e => { st.want.fwd[i] = near(Math.round(e.target.value * 100) / 100, [0, 0.5, 1], 0.012); controls(); };
  const set = e => { const v = parseFloat(e.target.value); if (v > 0) st.want.rate[i] = Math.min(50, Math.max(0.05, v)); controls(true); }; $('#rt' + i).onchange = set; $('#rt' + i).onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') e.target.blur(); };
}
chain.querySelectorAll('.sets button').forEach(b => { b.onclick = () => { const s = SETS[b.dataset.k]; st.want = { rate: s.rate.slice(), fwd: s.fwd.slice() }; controls(); }; });
chain.querySelectorAll('#starts button').forEach(b => { b.onclick = () => { st.start = +b.dataset.i; controls(); if (st.view !== 'chain') st.f = 0; }; });
function controls(force) {
  for (let i = 0; i < 3; i++) {
    const r = st.want.rate[i], p = st.want.fwd[i], R = $('#r' + i), Q = $('#p' + i), t = $('#rt' + i);
    if (document.activeElement !== R || +R.value !== r) R.value = r; R.style.setProperty('--f', Math.min(100, (r - 0.2) / 11.8 * 100) + '%'); if (force || document.activeElement !== t) t.value = num(r, 2);
    Q.value = p; Q.style.setProperty('--f', p * 100 + '%'); put('#pa' + i, `to <span style="color:${INKS[(i + 2) % 3]}">${K(STATES[(i + 2) % 3])}</span> ${K(num(1 - p, 2))}`); put('#pb' + i, `to <span style="color:${INKS[(i + 1) % 3]}">${K(STATES[(i + 1) % 3])}</span> ${K(num(p, 2))}`);
  }
  const same = (a, b) => [0, 1, 2].every(i => a.rate[i] === b.rate[i] && a.fwd[i] === b.fwd[i]); chain.querySelectorAll('.sets button').forEach(b => b.setAttribute('aria-pressed', same(SETS[b.dataset.k], st.want))); chain.querySelectorAll('#starts button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.i === st.start));
}
const cache = new Map(); function put(sel, html) { if (cache.get(sel) === html) return; cache.set(sel, html); const el = $(sel); if (el) el.innerHTML = html; }

// ---------- the window ----------
const stage = new Stage($('#gl'), $('#tags'), { still, pad: { top: 26, bottom: 152, left: 130 } }), eigen = new EigenScene(), cosin = new CosSinScene(), flat = new ChainView(), pattern = new PatternScene(stage);
const steps = () => (st.view === 'eigen' ? ES : st.view === 'cos' ? CS : []), step = () => steps()[st.step[st.view]];
const shrinkOn = () => { const s = step(); return !s ? true : s.toggle ? st.shrink || !M.complex : !!(s.on.shrink ?? 1) || !M.complex; };
function variable() {
  if (st.view === 'chain') return { dur: 70, loop: false };
  if (st.view === 'cos') return { name: 'time', sym: 'T', max: m => range(m, shrinkOn()), show: v => fix(v, 2), dur: shrinkOn() ? 9 : 10, loop: true };
  return step().v;
}
function go(view, k) {
  const change = view !== st.view; st.view = view; if (k !== undefined) st.step[view] = Math.max(0, Math.min(steps().length - 1, k)); st.f = 0; if (!still) st.play = true; if (step()?.toggle) st.shrink = true; if (view === 'pattern') pat.shrink = true;
  cache.clear(); build(); key = ''; if (change) { $('#gl').hidden = $('#tags').hidden = view === 'chain'; $('#flat').hidden = view !== 'chain'; } const s = new URLSearchParams(); s.set('view', view); if (steps().length) s.set('step', st.step[view] + 1); dress(); if (!still) history.replaceState(null, '', '?' + s);
}
const PLAY = '<svg viewBox="0 0 12 12"><path d="M2.5 1 11 6l-8.500 5z"/></svg>', PAUSE = '<svg viewBox="0 0 12 12"><path d="M2 1h3v10H2zM7 1h3v10H7z"/></svg>';

// ---------- the page around it ----------
function build() {
  document.querySelectorAll('#views button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === st.view));
  $('#steps').innerHTML = steps().map((s, i) => `<button data-i="${i}" title="${s.name}" aria-label="${s.name}" aria-pressed="${i === st.step[st.view]}">${i + 1}</button>`).join(''); document.querySelectorAll('#steps button').forEach(b => { b.onclick = () => go(st.view, +b.dataset.i); });
  const s = step(), side = $('#side'); cache.delete('#title'); put('#title', s ? nameOf(s) : 'One simulated path of the chain'); $('#shrink').hidden = !(s && s.toggle);
  if (st.view === 'pattern') { side.innerHTML = ''; return; }
  if (st.view === 'chain') side.innerHTML = eq('A', 1) + eq('P', 1) + eq('rhopi', 1) + plot('plotA', 'The distribution at time T, from the start state', 'na') + plot('plotB', 'The distribution after n jumps, from the start state');
  else if (st.view === 'eigen') side.innerHTML = (s.lit.includes('P') ? eq('P', 1) + eq('mu', 1) + eq('pi', 1) : ['A', 'eq', 'lam', 'rho', 'u'].map(k => eq(k, s.lit.includes(k) || (k === 'lam' && s.lit.includes('zero')))).join(''))
    + plot('plotA', { curves: 'The distribution x(T): the probability of each state', turn: 'Real and imaginary part of the turning number', jumps: 'The distribution y(n) after n jumps' }[s.chart], s.chart === 'curves' || s.chart === 'turn' ? 'na' : '');
  else { side.innerHTML = CS.map((c, i) => `<button class="eq${i === st.step.cos ? ' lit' : ''}" data-i="${i}"><small id="nm${i}">${c.name}</small><div id="ln${i}"></div><div class="more" id="lm${i}"></div></button>`).join('') + (st.step.cos === 0 ? plot('plotA', 'The distribution x(T): the probability of each state', 'na') : st.step.cos === 1 ? plot('plotA', M.complex ? 'The two shadows on the walls' : 'The two factors', 'na')
      : st.step.cos === 2 ? `<div class="plot"><h3>The two terms for one state, without the exponential factor<span class="seg" id="pick">${STATES.map((n, i) => `<button data-i="${i}">${n}</button>`).join('')}</span></h3><div class="pieces" id="pieces"></div></div>`
      : '<div class="key" id="key"></div>' + STATES.map((n, j) => `<div class="part${j === 2 ? ' last' : ''}"><div class="sum" id="sum${j}"></div><div class="plot" style="margin:0;padding:0"><canvas id="pt${j}"></canvas></div></div>`).join('')); side.querySelectorAll('button.eq').forEach(b => { b.onclick = () => go('cos', +b.dataset.i); }); side.querySelectorAll('#pick button').forEach(b => { b.onclick = () => { st.pick = +b.dataset.i; }; }); }
  side.scrollTop = 0;
}
const eq = (k, lit) => `<div class="eq${lit ? ' lit' : ''}" id="eq-${k}"></div>`, plot = (id, t, now) => `<div class="plot"><h3><em id="${id}-t">${t}</em><span id="${id}-n"></span></h3><canvas id="${id}"></canvas>${now ? `<div class="now" id="${id}-v"></div>` : ''}</div>`;
function maths() {
  const A = `A = ${matrix(M.A)}`, P = `P = ${matrix(M.P)}`; put('#eq-A', '<small>The generator</small>' + K(A)); put('#eq-P', '<small>The transition matrix of the discrete-time chain</small>' + K(P)); put('#eq-rhopi', '<small>The stationary distributions: of the continuous-time chain, then of the discrete-time chain</small>' + K(`\\rho = ${vec(M.rho)}`) + '<div class="two">' + K(`\\pi = ${vec(M.pi)}`) + '</div>'); put('#eq-pi', '<small>Its stationary distribution</small>' + K(`\\pi = ${vec(M.pi)}`));
  if (st.view === 'chain') return;
  if (st.view === 'eigen') {
    put('#eq-mu', '<small>The eigenvalues of P</small>' + K('\\det(P - \\mu I) = 0') + '<div class="two">' + K(`\\mu = 1,\\quad ${M.mu.complex ? `${num(M.mu.re, 3)} \\pm ${num(M.mu.im, 3)}i` : `${num(M.mu.hi)},\\quad ${num(M.mu.lo)}`}`) + '</div>');
    put('#eq-eq', '<small>The eigenvalues of A</small>' + K(`\\det(A - \\lambda I) = -\\lambda\\,(\\lambda^2 + ${num(M.s, 2)}\\lambda + ${num(M.q, 2)}) = 0`) + '<div class="two">' + K(`\\lambda = \\frac{-${num(M.s, 2)} \\pm \\sqrt{${num(M.s * M.s, 2)} - ${num(4 * M.q, 2)}}}{2} = \\frac{-${num(M.s, 2)} \\pm \\sqrt{${num(M.disc, 2)}}}{2}`) + '</div>');
    put('#eq-lam', K(M.complex && (cnum(M.l2) + cnum(M.l3)).length > 18 ? `\\lambda_1 = 0,\\quad \\lambda_{2,3} = ${cnum([M.alpha, 0])} \\pm ${num(M.beta)}i` : `\\lambda_1 = 0,\\quad \\lambda_2 = ${cnum(M.l2)},\\quad \\lambda_3 = ${cnum(M.l3)}`)); put('#eq-rho', '<small>The stationary distribution</small>' + K(`\\rho A = 0:\\quad \\rho = ${vec(M.rho)}`));
    const row = f => `(${M.u2.map(f).join(',\\,')})`; put('#eq-u', '<small>' + (M.complex ? 'An eigenvector of the second eigenvalue, with its real and imaginary part' : 'Eigenvectors of the second and the third eigenvalue') + '</small>' + K(`u_2 = (${M.u2.map(z => cnum(z)).join(',\\,')})`) + '<div class="two">' + (M.complex ? K(`\\htmlClass{k-one}{\\mathrm{Re}\\,u_2 = ${row(z => num(z[0], 2))}},\\quad \\htmlClass{k-i}{\\mathrm{Im}\\,u_2 = ${row(z => num(z[1], 2))}}`) : K(`u_3 = (${M.u3.map(z => cnum(z)).join(',\\,')})`)) + '</div>');
  } else {
    const all = perState(M); CS.forEach((c, i) => { put('#ln' + i, i === 4 && all ? all.map(s => `<div class="st">${K(s)}</div>`).join('') : i === 4 ? K(`x(T) = \\rho + a\\,${SIDES(M)[0]} + b\\,${SIDES(M)[1]}`) : K(c.line(M))); const m = c.more(M); put('#lm' + i, Array.isArray(m) ? m.map(s => `<div class="two">${K(s)}</div>`).join('') : m ? K(m) : ''); });
    const sh = shrinkOn(), e = sh && M.complex ? `e^{${num(M.alpha)}T}` : ''; put('#key', `<span class="g" style="color:var(--gold)">${K('\\rho')}</span><span class="k-one">${K(`a\\,${e}${SIDES(M)[0]}`)}</span><span class="k-i">${K(`b\\,${e}${SIDES(M)[1]}`)}</span><span>and their sum</span>${sh ? '' : '<p>Without the exponential factor these sums are not probabilities.</p>'}`);
  }
}
const now = (v) => STATES.map((s, j) => `<span style="color:${INKS[j]}"><i>${s}</i>${minus(fix(v[j], 3))}</span>`).join('');
function panels(v, T) {
  const s = step(), sh = shrinkOn() ? 1 : 0;
  if (st.view === 'chain') { curves($('#plotA'), M, null, Math.min(M.settle, 30)); jumpChart($('#plotB'), M, 99); put('#plotA-v', ''); return; }
  if (st.view === 'eigen') {
    const c = $('#plotA'); if (s.chart === 'curves') { const t = s.v ? T : null, max = variable() ? variable().max(M) : M.settle; curves(c, M, t, max, sh); put('#plotA-v', t === null ? now(M.rho) : now(M.at(t, sh))); put('#plotA-n', sh ? '' : 'shrinking left out'); }
    else if (s.chart === 'jumps') jumpChart(c, M, v);
    else { turnChart(c, M, s.v.sym === 'T' ? T : null); const q = M.parts(T ?? 0, 0), n = SIDES(M); put('#plotA-v', s.v.sym === 'T' ? `<span class="k-one">${K(n[0])} = ${minus(fix(q[0], 3))}</span><span class="k-i">${K(n[1])} = ${minus(fix(q[1], 3))}</span>` : `<span class="k-one">${K(n[0])}</span><span class="k-i">${K(n[1])}</span>`); }
    return;
  }
  if (st.step.cos === 0) { curves($('#plotA'), M, T, range(M, true)); put('#plotA-v', now(M.at(T))); return; }
  if (st.step.cos === 1) { turnChart($('#plotA'), M, T); const q = M.parts(T, 0), n = SIDES(M); put('#plotA-v', `<span class="k-one">${K(n[0])} = ${minus(fix(q[0], 3))}</span><span class="k-i">${K(n[1])} = ${minus(fix(q[1], 3))}</span>`); return; }
  if (st.step.cos === 2) {
    document.querySelectorAll('#pick button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.i === st.pick)); if (!M.complex) { put('#pieces', '<div><span>Both terms are real here, so there is nothing to add up.</span></div>'); return; }
    const w = cmul(M.c2, M.u2[st.pick]), z = cmul(w, M.parts(T, 0)), c = v => `${fix(v[0], 3)} ${v[1] < 0 ? '-' : '+'} ${fix(Math.abs(v[1]), 3)}\\,i`;
    put('#pieces', `<div style="color:#f1d9a8"><span>second term</span>${K(c(z))}</div><div style="color:#a9c7dd"><span>third term</span>${K(c(conj(z)))}</div><div class="k-one"><span>sum</span>${K(fix(2 * z[0], 3))}</div>`); return;
  }
  const max = range(M, !!sh), q = M.parts(T, sh); for (let j = 0; j < 3; j++) { partsChart($('#pt' + j), M, j, T, max, sh); const a = M.E1[j] * q[0], b = M.E2[j] * q[1], sg = x => (x < -0.00005 ? '−' : '+') + ' ' + fix(Math.abs(x), 3); put('#sum' + j, `<span style="color:${INKS[j]}"><i style="font-family:KaTeX_Math;font-style:italic">${STATES[j]}</i> ${fix(M.rho[j] + a + b, 3).replace('-', '−')}</span><span>=</span><span class="g">${fix(M.rho[j], 3)}</span><span class="k-one">${sg(a)}</span><span class="k-i">${sg(b)}</span>`); }
}

// ---------- the pattern ----------
const pat = { shrink: !url.has('turn'), want: Math.min(1, Math.max(LOW, +url.get('a') || 0.71)) }; pat.cur = pat.want;      // the probability of S to I
const STARS = [['Triangle', 1], ['8-pointed star', 0.5], ['5-pointed star', STAR5], ['0.71', 0.71]];
$('#tune').innerHTML = `<div class="row"><label for="ra"><b style="color:var(--S)">S</b> goes to <b style="color:var(--I)">I</b></label><input type="text" id="ta" inputmode="decimal" aria-label="probability of S to I"></div><input type="range" id="ra" min="${LOW}" max="1" step="any" style="--c:var(--gold)"><div class="sets" id="picks">${STARS.map(p => `<button>${p[0]}</button>`).join('')}</div>`;
const setA = v => { pat.want = Math.min(1, Math.max(LOW, v)); tune(); };
$('#ra').oninput = e => setA(near(Math.round(e.target.value * 100) / 100, STARS.map(p => p[1]), 0.008));
$('#ta').onchange = e => { const v = parseFloat(e.target.value); if (!Number.isNaN(v)) setA(v); tune(true); }; $('#ta').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') e.target.blur(); };
document.querySelectorAll('#picks button').forEach((b, i) => { b.onclick = () => { pat.want = STARS[i][1]; pat.shrink = true; st.f = 0; st.play = !still; tune(true); }; });
function tune(force) {
  const v = pat.want, r = $('#ra'), t = $('#ta'); if (document.activeElement !== r || Math.abs(+r.value - v) > 0.006) r.value = v; r.style.setProperty('--f', (v - LOW) / (1 - LOW) * 100 + '%'); if (force || document.activeElement !== t) t.value = num(v, 3);
  document.querySelectorAll('#picks button').forEach((b, i) => b.setAttribute('aria-pressed', Math.abs(STARS[i][1] - v) < 1e-6)); key = '';
}
/* the window has no side column in this view, and a dragged picture swings back */
function dress() {
  const on = st.view === 'pattern', tall = on && innerWidth < 900; document.body.classList.toggle('pattern', on); stage.returns = on;
  stage.pad = on ? { top: tall ? 190 : 20, bottom: 140, left: tall ? 0 : innerWidth < 1200 ? 60 : 0 } : { top: 26, bottom: 152, left: 130 }; stage.resize(); pattern.s = 1;
}
addEventListener('resize', () => { if (st.view === 'pattern') dress(); });
const big = v => (v < 10 ? num(v, 1) : Math.round(+v.toPrecision(3)).toLocaleString('en-US').replace(/,/g, '{,}')), STAR = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen'];
function patternSay(Q, s) {
  const d = Q.turn * 180 / Math.PI, t = num(d, 1);
  const base = 'The numbered points are the distributions after $n$ jumps of the discrete-time chain that starts at $I$. The plane is laid out so that $\\pi$ is the center, $I$ is the number $1$, $R$ is $\\mu$ and $S$ is $\\mu^2$, where $\\mu$ is the complex eigenvalue of $P$ in the box. Then point $n$ is $\\mu^n$.';
  if (Q.lr > -1e-12) return `${base} Here $|\\mu| = 1$ and each jump is a third of a turn, so the chain goes round its three corners for ever.`;
  if (!pat.shrink) return s ? `${base} With the switch off the distance to $\\pi$ is held fixed and only the turn is drawn. Each jump is $\\tfrac{${s.p}}{${s.q}}$ of a turn, so ${STAR[s.q] || s.q} jumps close ${[8, 11].includes(s.q) ? 'an' : 'a'} ${STAR[s.q] || s.q}-pointed star.` : `${base} With the switch off the distance to $\\pi$ is held fixed and only the turn is drawn. Each jump turns by $${t}^\\circ$, so three jumps make one turn and $${num(3 * d - 360, 1)}^\\circ$ more.`;
  return s ? `${base} Each jump is $\\tfrac{${s.p}}{${s.q}}$ of a turn and multiplies the distance to $\\pi$ by $|\\mu| = ${num(Q.size, Q.size > 0.9995 ? 6 : 3)}$, so the points lie on ${STAR[s.q] || s.q} rays and move in along them.` : `${base} Each jump turns the point by $${t}^\\circ$ around $\\pi$ and multiplies its distance to $\\pi$ by $|\\mu| = ${num(Q.size, Q.size > 0.9995 ? 6 : 3)}$. Three jumps make one turn and $${num(3 * d - 360, 1)}^\\circ$ more, at $${num(Q.size ** 3, 3)}$ of the distance.`;
}
function patternTick(dt) {
  const d = pat.want - pat.cur; pat.cur = still || Math.abs(d) < 0.0004 ? pat.want : pat.cur + d * (1 - Math.exp(-dt * 8));
  if (st.play && !still) { st.f += dt / Math.max(16, Math.min(40, pattern.jumps({ a: pat.want }) * 0.46)); if (st.f >= 1) st.f = 0; }
  stage.begin(); const cam = pattern.draw({ a: pat.cur, f: st.f, shrink: pat.shrink }, dt); stage.end(cam, dt); const r = pattern.info, sw = $('#shrink');
  for (const q of ['.clock label', '#t', '#val', '#play', '#shrink']) $(q).hidden = false; const t = $('#t'); if (!t.matches(':active')) t.value = st.f; t.style.setProperty('--f', st.f * 100 + '%'); put('#play', st.play ? PAUSE : PLAY); sw.style.visibility = r.Q.lr > -1e-12 ? 'hidden' : ''; sw.setAttribute('aria-checked', pat.shrink);
  put('#var', 'jumps'); put('#val', K(`n = ${big(r.n)}`) + (r.zoom > 1.05 ? `<span class="zoom">${K(`\\times ${big(r.zoom)}`)}</span>` : ''));
  const k2 = ['pattern', pat.shrink, pat.want].join(); if (k2 === key) return; key = k2; const a = pat.want, Q = planeOf(a);
  put('#title', Q.lr > -1e-12 ? 'Round the triangle' : !pat.shrink ? 'Only the turning' : rich('Closer and closer to $\\pi$')); put('#say', rich(patternSay(Q, arms(Q.turn))));
  put('#notes', K(`P = \\begin{pmatrix} 0 & ${num(a, 3)} & ${num(1 - a, 3)} \\\\ 0 & 0 & 1 \\\\ 1 & 0 & 0 \\end{pmatrix}`) + `<div class="two">${K(`\\mu = ${cnum([-0.5, Q.im])}`)}</div><div class="two">${K(`|\\mu| = ${num(Q.size, 3)}`)}</div><div class="two">${K('I = 1,\\; R = \\mu,\\; S = \\mu^2')}</div><div class="two">${K('y(n) = \\mu^n')}</div>`);
}
// the wheel moves along the slider
$('#gl').addEventListener('wheel', e => { if (st.view !== 'pattern') return; e.preventDefault(); e.stopImmediatePropagation(); st.play = false; st.f = Math.max(0, Math.min(1, st.f + Math.max(-60, Math.min(60, e.deltaY)) * (e.ctrlKey ? -0.0012 : 0.0003))); }, { passive: false, capture: true });

// ---------- every frame ----------
let last = 0, uiAt = 0, key = '';
function tick(ms) {
  const dt = Math.min(0.05, last ? (ms - last) / 1000 : 0.016); last = ms;
  if (st.view === 'pattern') { patternTick(dt); requestAnimationFrame(tick); return; }
  let moving = false; for (const k of ['rate', 'fwd']) for (let i = 0; i < 3; i++) { const d = st.want[k][i] - st.cur[k][i]; if (d) { moving = true; st.cur[k][i] = still || Math.abs(d) < 0.002 ? st.want[k][i] : st.cur[k][i] + d * (1 - Math.exp(-dt * 9)); } }
  if (moving || M.start !== st.start) M = model(st.cur.rate, st.cur.fwd, st.start); const sk = [...st.want.rate, ...st.want.fwd, st.start].join(); if (sk !== simKey) { simKey = sk; sim = simulate(model(st.want.rate, st.want.fwd, st.start), 420, 753); }
  const V = variable(); if (V && st.play && !still) { st.f += dt / V.dur; if (st.f >= 1) { if (V.loop) st.f = 0; else { st.f = 1; st.play = false; } } }
  const max = V && V.max ? V.max(M) : 1, v = st.f * max, T = V && V.sym === 'T' ? v : 0;
  if (st.view === 'chain') { const r = flat.draw($('#flat'), M, sim, st.f, dt, 268, still); put('#val', K(`T = ${fix(r.t, 2)}`)); put('#var', `${r.k} jump${r.k === 1 ? '' : 's'}`); { const top = STATES.filter((_, j) => M.rho[j] > Math.max(...M.rho) - 1e-9); put('#say', rich('The chain stays in a state for an exponential time, then jumps. The upper bars are the share of time this path has spent in each state, and the lower bars the share of visits. The gold marks are the stationary distributions: $\\rho$ for the continuous-time chain, $\\rho A = 0$, and $\\pi$ for the discrete-time chain, $\\pi = \\pi P$. The bars come nearer to the marks as the path gets longer. ' + (spread(M.pi) > 1e-6 ? '' : spread(M.rho) < 1e-6 ? 'Here all three rates are equal, so $\\rho = \\pi$.' : `Here $\\pi$ is the same for all three states, and ${top.length === 1 ? `$${top[0]}$ has the largest entry of $\\rho$, because it is left at the lowest rate.` : `$${top.join('$ and $')}$ have the largest entries of $\\rho$, because they are left at the lowest rate.`}`))); } }
  else { stage.begin(); const o = { step: st.step[st.view], v, T, dt, shrink: shrinkOn(), pick: st.pick }, cam = (st.view === 'eigen' ? eigen : cosin).draw(stage, M, o); stage.end(cam, dt); if (V) { put('#val', V.sym ? K(V.sym === 'T' || V.sym === 'n' ? `${V.sym} = ${V.show(v, M)}` : `${V.sym} = ${V.show(v, M).replace('°', '^\\circ')}`) : V.show(v, M)); put('#var', V.name); } }
  $('.clock label').hidden = $('#t').hidden = $('#val').hidden = $('#play').hidden = !V; const t = $('#t'); if (!t.matches(':active')) t.value = st.f; t.style.setProperty('--f', st.f * 100 + '%'); put('#play', st.play ? PAUSE : PLAY);
  const k2 = [st.view, st.step[st.view], st.f, st.shrink, st.pick, ...st.cur.rate, ...st.cur.fwd, st.start, innerWidth, innerHeight].join(); if (k2 !== key && (still || ms - uiAt > 30)) { key = k2; uiAt = ms; maths(); panels(v, T); if (st.view !== 'chain') { put('#say', rich(step().say(M, st))); put('#title', nameOf(step())); if (st.view === 'eigen' && step().chart === 'turn') put('#plotA-t', M.complex ? 'Real and imaginary part of the turning number' : 'The two factors'); if (st.view === 'cos') CS.forEach((c, i) => put('#nm' + i, nameOf(c))); } const sw = $('#shrink'); sw.setAttribute('aria-checked', shrinkOn()); sw.style.visibility = M.complex ? '' : 'hidden'; }
  requestAnimationFrame(tick);
}
$('#t').oninput = e => { st.play = false; st.f = +e.target.value; }; $('#play').onclick = () => { if (st.f >= 1) st.f = 0; st.play = !st.play; };
$('#shrink').onclick = () => { if (st.view === 'pattern') { pat.shrink = !pat.shrink; key = ''; return; } const V = variable(), T = st.f * V.max(M); st.shrink = !st.shrink; key = ''; st.f = Math.min(1, T / variable().max(M)); }; document.querySelectorAll('#views button').forEach(b => { b.onclick = () => go(b.dataset.v); });
addEventListener('keydown', e => { if (e.target.matches('input[type=text]') || e.metaKey || e.ctrlKey) return; if (e.key === ' ') { e.preventDefault(); if (!(e.target instanceof HTMLButtonElement) || e.target.id === 'play') $('#play').click(); } else if (!e.target.matches('input') && (e.key === 'ArrowRight' || e.key === 'ArrowLeft') && steps().length) go(st.view, st.step[st.view] + (e.key === 'ArrowRight' ? 1 : -1)); });
controls(); build(); dress(); tune(); $('#gl').hidden = $('#tags').hidden = st.view === 'chain'; $('#flat').hidden = st.view !== 'chain';
document.fonts.load('16px KaTeX_Main').then(() => document.fonts.load('italic 16px KaTeX_Math')).then(() => { key = ''; requestAnimationFrame(tick); }); window.__sir = { st, pat, pattern, go, get M() { return M; }, stage };
