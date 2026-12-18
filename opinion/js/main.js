import { Stage } from '../../lib/stage.js';
import { ALL, FIRST, N, ahead, bit, following, many, meanTime, network, random, randomNetwork, run, value } from './math.js';
import { INK, NetworkScene, SHOW, phase } from './network.js';
import { ChartScene, nice } from './chart.js';

const $ = s => document.querySelector(s), K = s => window.katex.renderToString(s, { throwOnError: false, trust: true, strict: false });
const rich = s => s.replace(/\$([^$]+)\$([.,:;]?)/g, (_, f, p) => (p ? `<span style="white-space:nowrap">${K(f)}${p}</span>` : K(f)));
const url = new URLSearchParams(location.search), still = url.has('still'), num = (k, v) => (url.has(k) ? +url.get(k) || 0 : v), VIEWS = ['definition', 'proof', 'run', 'agree'], REST = 0.42, RUNS = 1000;   // REST: all that could happen is shown, nothing has happened yet
const st = { view: VIEWS.includes(url.get('view')) ? url.get('view') : 'definition', net: num('g', 0), W: num('w', 5) & ALL, seed: num('seed', 4), t: num('t', 0), step: Math.min(4, Math.max(1, num('step', 1))), auto: !url.has('step'), play: false, goal: null, clock: still ? num('clock', 1.2) : 0 };

// ---------- the network, one run from W, and all runs from W ----------
let net, path, dist, crowd, mean, dirty = true, key = '', since = 0, stamp = 0, refused = 0;
function settle() { if (st.W === 0 || st.W === ALL) st.W = 5; net = st.net ? randomNetwork(st.net) : network(FIRST); mean = meanTime(net); path = run(net, st.W, st.seed); dist = path.S.slice(0, -1).map(s => ahead(net, s)); crowd = null; dirty = false; stamp++; if (st.view === 'run') st.t = Math.min(st.t, path.T); row(); key = ''; }
const last_ = () => (st.view === 'agree' ? crowd.H : path.T);
function restart(play = true) { dirty = true; st.t = 0; st.clock = 0; st.goal = null; st.play = play && !still && (st.view === 'run' || st.view === 'agree'); }
/* changes the private signal of one agent; at least one agent keeps the other value */
function flip(i) { const w = st.W ^ 1 << i; if (w === 0 || w === ALL) { refused = performance.now() + 3200; key = ''; return; } st.W = w; restart(st.view === 'agree'); }

// ---------- the two opening views ----------
$('#definition').innerHTML = `<h2>The voter model</h2>
  <p>${rich('The social network $G = (V, E)$ is an undirected graph with $n$ vertices. $V$ is the set of agents. The set of neighbors of $i$ is $\\partial i$, and $\\partial i$ includes $i$. Let $d_i = |\\partial i|$.')}</p>
  <p>${rich('In each time period $t = 0, 1, 2, \\dots$ agent $i$ has an action $A_t^i \\in \\{0, 1\\}$. It starts with its private signal: $A_0^i = W_i$.')}</p>
  <p>${rich('For $t > 0$, in each round each agent chooses a neighboring agent to emulate. All choices are independent. For all $i$ and all $j \\in \\partial i$,')}</p>
  <div class="eq">${K('\\mathbb{P}\\bigl[\\,A_t^i = A_{t-1}^j\\,\\bigr] = \\dfrac{1}{d_i}')}</div>
  <p class="pic">${rich('In the picture $n = 7$. A disc is an agent: teal if its action is $1$, coral if it is $0$. The gold lines from an agent go to its neighbors, and the short one stands for the agent itself. The picture takes the agents one at a time. In the model they all choose in the same round, from the actions at time $t - 1$. So a disc keeps its color until all have chosen, and the ring around it is the action it chose. Click an agent to change its private signal.')}</p>
  <a class="src" href="https://arxiv.org/pdf/1401.4770#page=16" target="_blank" rel="noopener">Mossel and Tamuz, Opinion Exchange Dynamics: Section 1.5.2 (page 4), Section 2.2.1 (page 11), exercise on page 13</a>
  <button class="next" data-v="proof">The martingale</button>`;
$('#proof').innerHTML = `<h2>The martingale</h2>
  <div class="eq">${K('X_t = \\displaystyle\\sum_{i \\in V} d_i A_t^i \\;\\text{ is a martingale.}')}</div>
  <p>${rich('The picture shows the actions at time $t - 1$. Agent $i$ has $d_i$ dots, one for each of its neighbors, in the color of $A_{t-1}^i$. So the number of teal dots is $X_{t-1}$.')}</p>
  <div id="steps">${[
    ['\\mathbb{E}\\bigl[\\,X_t \\mid A_{t-1}\\,\\bigr] = \\sum_{i \\in V} d_i \\sum_{j \\in \\partial i} \\frac{1}{d_i}\\, A_{t-1}^j', 'Agent $i$ chooses each $j \\in \\partial i$ with probability $1/d_i$, so the inner sum is the probability that $A_t^i = 1$. In the picture every agent gives one dot to each of its neighbors. The dots at agent $i$ are now the actions it chooses from.'],
    ['\\phantom{\\mathbb{E}\\bigl[\\,X_t \\mid A_{t-1}\\,\\bigr]} = \\sum_{i \\in V} \\sum_{j \\in \\partial i} A_{t-1}^j', 'The $d_i$ cancels. What is left for agent $i$ is the number of teal dots that lie at it.'],
    ['\\phantom{\\mathbb{E}\\bigl[\\,X_t \\mid A_{t-1}\\,\\bigr]} = \\sum_{j \\in V} d_j A_{t-1}^j', 'Count the same dots by the agent they came from. The graph is undirected, so $j \\in \\partial i$ exactly when $i \\in \\partial j$, and agent $j$ appears in $d_j$ of the inner sums. Its $d_j$ dots go back to it.'],
    ['\\phantom{\\mathbb{E}\\bigl[\\,X_t \\mid A_{t-1}\\,\\bigr]} = X_{t-1}', 'This is $X_{t-1}$ by its definition: no dot was added or removed. The voter model is a Markov chain, so conditioning on $A_{t-1}$ is conditioning on the whole past, and this is the martingale property.'],
  ].map(([f, why], q) => `<button data-k="${q + 1}"><span class="f">${K(f)}</span><span class="why">${rich(why)}</span></button>`).join('')}</div>
  <a class="src" href="https://arxiv.org/pdf/1401.4770#page=18" target="_blank" rel="noopener">Mossel and Tamuz, exercise on page 13, first part. The notes leave the proof to the reader.</a>
  <button class="next" data-v="run">Round by round</button>`;
document.querySelectorAll('#steps button').forEach(b => { b.onclick = () => { st.step = +b.dataset.k; st.auto = false; key = ''; }; });

/* the definition view shows the same run as "Round by round", slowly: in slot k of a round agent k + 1 chooses, in slot N the round
   is complete and all actions change together. After the last round one slot rests, and it starts again from W. */
function demo() {
  const slot = Math.floor(st.clock / SHOW), f = st.clock / SHOW - slot, per = N + 1, q = slot % (path.T * per + 1), r = Math.floor(q / per), k = q - r * per;
  return r >= path.T ? { t: path.T, k: -1, f, A: path.S[path.T], B: path.S[path.T], pick: null } : { t: r + 1, k, f, A: path.S[r], B: path.S[r + 1], pick: path.picks[r] };
}
const part = D => (D.k < 0 ? 0 : D.k === N ? (D.f < 0.3 ? 1 : 2) : D.f < 0.46 ? 3 : 4);
function note(D) {
  if (D.k < 0) return `All agents have the same action, so no choice can change it. The picture starts again from $W$.`;
  if (D.k === N) return D.f < 0.3 ? `Round ${D.t}: all ${N} agents have chosen. The rings are their actions at time ${D.t}.` : `Round ${D.t} is complete. Every agent takes the action it chose, so the discs now show time ${D.t}.`;
  const i = D.k + 1, d = net.d[D.k], j = D.pick[D.k];
  if (D.f < 0.46) return `Round ${D.t}, agent ${i}: $\\partial ${i} = \\{${net.nb[D.k].map(q => q + 1).sort((x, y) => x - y).join(', ')}\\}$, so $d_{${i}} = ${d}$. It chooses each of them with probability $\\tfrac{1}{${d}}$.`;
  return `Round ${D.t}, agent ${i} chooses ${j === D.k ? 'itself' : 'agent ' + (j + 1)} to emulate: $A_{${D.t}}^{${i}} = A_{${D.t - 1}}^{${j + 1}} = ${bit(D.A, j)}$, shown as the ring.`;
}
/* room for the words that lie over the pictures, in a wide and in a narrow window */
function fit() { const slim = innerWidth <= 1000, read = st.view === 'definition' || st.view === 'proof'; stages[0].pad = slim && !read ? { top: 8, bottom: 8, left: 236 } : { top: slim ? (st.view === 'definition' ? 30 : 10) : 40, bottom: slim ? 56 : 84, left: 0 };   /* in a narrow window the count stands beside the network */ stages[1].pad = { top: st.view === 'run' ? (slim ? 78 : 112) : slim ? 124 : read ? 0 : 158, bottom: 0, left: 0 }; stages.forEach(s => s.resize()); }
addEventListener('resize', () => fit());
function show(view) {
  st.view = view; document.body.dataset.view = view; st.goal = null; st.play = false; if (!still) { st.t = 0; st.clock = 0; if (view === 'proof') { st.step = 1; st.auto = true; since = 0; } if (view === 'agree') st.play = true; }
  document.querySelectorAll('#views button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === view)); if (view === 'run') st.t = Math.min(st.t, path.T); fit(); key = ''; if (!still) history.replaceState(null, '', view === 'definition' ? location.pathname : '?view=' + view);
}

// ---------- controls ----------
let cells = [];
/* one column for each time, one cell for each agent */
function row() { const T = path.T, every = nice(T, 18); $('#row').classList.toggle('dense', T > 60); $('#row').innerHTML = Array.from({ length: T + 1 }, (_, t) => `<button class="cell" data-t="${t}" aria-label="time ${t}">${'<i></i>'.repeat(N)}<span>${t % every ? '&nbsp;' : t}</span></button>`).join(''); cells = [...document.querySelectorAll('#row .cell')]; }
document.querySelectorAll('button[data-v]').forEach(b => { b.onclick = () => show(b.dataset.v); });
$('#rerun').onclick = () => { st.seed = following(st.seed); restart(); };
$('#start').onclick = () => { const r = random(st.seed = following(st.seed)); let w = st.W; while (w === st.W || w === 0 || w === ALL) w = Math.floor(r() * (ALL + 1)); st.W = w; restart(); };
$('#graph').onclick = () => { st.net = following(st.net || 7); restart(); };
$('#play').onclick = () => { if (st.t >= last_()) st.t = 0; st.goal = null; st.play = !st.play; };
const go = t => { st.play = false; st.goal = t; };
/* the stops of the arrow keys: every time k, and k + REST, where all that can happen in the next round is shown */
const stop = (from, dir) => { const T = path.T, q = []; for (let k = 0; k <= T; k++) { q.push(k); if (k < T) q.push(k + REST); } const next = dir > 0 ? q.find(v => v > from + 0.01) : q.reverse().find(v => v < from - 0.01); return next ?? (dir > 0 ? T : 0); };
{ let held = false; const box = $('#row'), hit = e => { const b = box.getBoundingClientRect(), c = document.elementFromPoint(e.clientX, b.top + 8)?.closest('.cell'); if (c) go(+c.dataset.t); };
  box.onpointerdown = e => { held = true; box.setPointerCapture(e.pointerId); hit(e); }; box.onpointermove = e => { if (held) hit(e); }; box.onpointerup = box.onpointercancel = () => { held = false; }; }
/* a click on an agent, not a drag */
{ const c = $('#net canvas'); let down = null; const near = e => { let best = -1, least = 24; for (let n = 0; n < N; n++) { const b = stages[0].tags.get('n' + n)?.el.getBoundingClientRect(); if (!b) continue; const d = Math.hypot(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2); if (d < least) { least = d; best = n; } } return best; };
  c.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; }); c.addEventListener('pointerup', e => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5) { const n = near(e); if (n >= 0) flip(n); } down = null; }); c.addEventListener('pointermove', e => { if (!down) c.style.cursor = near(e) >= 0 ? 'pointer' : 'grab'; }); }
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey) return; const k = VIEWS.indexOf(st.view);
  if (st.view !== 'run') { if (e.key === 'ArrowRight' && k < 3) show(VIEWS[k + 1]); if (e.key === 'ArrowLeft' && k) show(VIEWS[k - 1]); if (e.key === ' ' && st.view === 'agree') { e.preventDefault(); $('#play').click(); } return; }
  if (e.key === ' ') { e.preventDefault(); $('#play').click(); return; } if (!e.key.startsWith('Arrow')) return;
  const from = st.goal ?? st.t; if (e.key === 'ArrowRight') go(stop(from, 1)); if (e.key === 'ArrowLeft') go(stop(from, -1));
});

// ---------- the page around the pictures ----------
const cache = new Map(), put = (s, h) => { if (cache.get(s) !== h) { cache.set(s, h); $(s).innerHTML = h; } }, f2 = v => v.toFixed(2);
const PLAY = '<svg viewBox="0 0 12 12"><path d="M2.5 1 11 6l-8.500 5z"/></svg>', PAUSE = '<svg viewBox="0 0 12 12"><path d="M2 1h3v10H2zM7 1h3v10H7z"/></svg>';
const f3 = v => v.toFixed(3), chance = p => (p < 0.0095 ? (p + 1e-9).toFixed(3) : (p + 1e-9).toFixed(2)),   /* a half is rounded up: 0.125 is 0.13 */ names = q => (q.length === 1 ? `agent ${q[0] + 1} changes` : `agents ${q.slice(0, -1).map(n => n + 1).join(', ')} and ${q[q.length - 1] + 1} change`), cap = w => w[0].toUpperCase() + w.slice(1);
/* X as the sum of d_i over the agents with action 1, each term with its name */
const sum = s => { const q = []; for (let i = 0; i < N; i++) if (bit(s, i)) q.push(i); return q.length > 1 ? `${q.map(i => `\\underbrace{\\htmlClass{y}{${net.d[i]}}}_{d_{${i + 1}}}`).join(' + ')} = ` : q.length ? `d_{${q[0] + 1}} = ` : ''; };
/* what round r did: which actions changed, and what that does to X */
function result(r) {
  const a = path.S[r - 1], b = path.S[r], up = [], down = []; for (let n = 0; n < N; n++) if (bit(a, n) !== bit(b, n)) (bit(b, n) ? up : down).push(n); const had = `This value had probability ${chance(dist[r - 1][path.X[r]])}.`;
  if (!up.length && !down.length) return `In round ${r} every agent chose a neighbor with its own action, so no action changes and $X_{${r}} = X_{${r - 1}} = ${path.X[r]}$. ${had}`;
  const parts = []; if (down.length) parts.push(`${names(down)} to 0`); if (up.length) parts.push(`${names(up)} to 1`);
  return `In round ${r}, ${parts.join(' and ')}. Each changes $X$ by its $d_i$: $X_{${r}} = ${path.X[r - 1]}${down.map(n => ` - ${net.d[n]}`).join('')}${up.map(n => ` + ${net.d[n]}`).join('')} = ${path.X[r]}$. ${had}`;
}
function words(i, turned, stage) {
  const no = performance.now() < refused ? 'That click is not taken: at least one agent must keep the other private signal. ' : '';
  if (st.view === 'definition') { put('#note', rich(no + note(demo()))); return; } const X0 = value(net, st.W);
  if (st.view === 'proof') {
    document.querySelectorAll('#steps button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.k === st.step));
    /* the teal dots that lie at each agent: one from each neighbor in lines 1 and 2, its own in lines 3 and 4 */
    const at = Array.from({ length: N }, (_, n) => (st.step < 3 ? net.nb[n].reduce((a, j) => a + bit(st.W, j), 0) : bit(st.W, n) * net.d[n]));
    put('#note', rich(`${no}Teal dots at agents 1 to ${N}: $${at.join(' + ')} = \\htmlClass{y}{${X0}}$`)); return;
  }
  if (st.view === 'agree') {
    const end = st.t >= crowd.H, p = X0 / net.D, open = RUNS - crowd.up[crowd.H] - crowd.down[crowd.H]; put('#count', K(`X_0 = ${sum(st.W)}\\htmlClass{g}{${X0}}`)); $('#m2').classList.add('tall');
    put('#m1', K('\\mathbb{E}[\\,X_T\\,] = \\mathbb{E}[\\,X_0\\,]')); put('#m2', K(`\\mathbb{P}\\bigl[\\,A_\\infty = 1 \\mid W\\,\\bigr] = \\dfrac{\\sum_{i \\in V} d_i W_i}{\\sum_{i \\in V} d_i} = \\dfrac{${X0}}{${net.D}} = \\htmlClass{g}{${f3(p)}}`));
    put('#m3', K(`\\mathbb{E}[\\,T\\,] = \\htmlClass{g}{${mean[st.W].toFixed(1)}} \\le 2 d n^2 = ${2 * net.dmax * N * N}, \\quad d = \\max_i d_i = ${net.dmax},\\; n = ${N}`));
    [...$('#hist').children].forEach((c, t) => c.classList.toggle('on', end || t <= i)); put('#title', end ? `${crowd.won} of ${RUNS} runs end with all agents at 1` : `${RUNS} runs from the same private signals`);
    put('#say', rich(no + (end ? `That share is ${f3(crowd.won / RUNS)}, and the formula gives $${X0}/${net.D} = ${f3(p)}$. With ${RUNS} runs a difference of about ${f2(2 * Math.sqrt(p * (1 - p) / RUNS))} is to be expected. The gold line is the average of $X_t$ over the runs. It stays near $X_0 = ${X0}$ at every time, because $X_t$ is a martingale. At time $T$ this is $\\mathbb{E}[X_T] = \\mathbb{E}[X_0]$. ${open ? `The chart stops at time ${crowd.H}, where ${open} runs have not ended yet. ` : ''}The bars under the chart count the runs by $T$. Their mean is ${crowd.time.toFixed(1)}.`
      : `Each thin line is $X_t$ in one run. All runs start from the private signals $W$ shown in the network. A run ends on the top line when all agents have action 1, and on the bottom line when all have action 0. The numbers at the right count the runs that have ended there. Click an agent to change its private signal.`))); return;
  }
  $('#m2').classList.remove('tall'); const here = turned ? i + 1 : i, s = path.S[here], T = path.T; put('#count', K(`X_{${here}} = ${sum(s)}\\htmlClass{g}{${path.X[here]}}`));
  put('#m1', K('X_t = \\sum_{i \\in V} d_i A_t^i')); put('#m3', ''); cells.forEach((c, t) => { c.classList.toggle('now', t === here); [...c.children].forEach((q, n) => { if (n < N) q.className = t <= here ? (bit(path.S[t], n) ? 'one' : 'zero') : ''; }); });
  if (i === T) {
    const v = path.X[T] ? 1 : 0; put('#m2', K(`X_T = ${v ? '\\sum_{i \\in V} d_i = ' : ''}${path.X[T]}`)); put('#title', rich(`All agents agree: $T = ${T}$`));
    put('#say', rich(`${no}Time ${T} is the first time at which all agents have the same action, so the stopping time is $T = ${T}$. All actions are ${v}, so $X_T = ${v ? `\\sum_{i \\in V} d_i = ${net.D}$: every dot is teal, and the gold point is on the top line` : '0$: no dot is teal, and the gold point is on the bottom line'}. Every agent now chooses among neighbors with action ${v}, so nothing can change.`)); return;
  }
  put('#m2', K(`\\mathbb{E}\\bigl[\\,X_{${i + 1}} \\mid A_{${i}}\\,\\bigr] = X_{${i}} = \\htmlClass{g}{${path.X[i]}}`));
  /* stage 0: time i, nothing of the next round yet. 1: the bars. 2: the agents choose. 3: the actions have changed, time i + 1 */
  if (stage === 0 && i === 0) { put('#title', 'Time 0'); put('#say', rich(`${no}Each agent starts with its private signal, $A_0^i = W_i$. Agent $i$ has $d_i$ dots in the color of its action, so the number of teal dots is $X_0 = ${X0}$, the gold point on the chart. Click an agent to change its private signal. Under the picture every column is a time and every row an agent. The arrow keys go step by step.`)); return; }
  if (stage === 0 || stage === 3) { put('#title', `Time ${here}`); put('#say', rich(no + cap(result(here)))); return; }
  put('#title', `Round ${i + 1}`);
  put('#say', rich(no + (stage === 1 ? `Before the agents choose. Each bar is the probability of one value of $X_{${i + 1}}$, given the actions at time ${i}. Bars above $X_{${i}} = ${path.X[i]}$ are teal and bars below are coral. The number at the longest bar is its probability, and the others are drawn to the same scale. With these probabilities the values average to ${path.X[i]}, the dashed gold line. That is the formula above the chart.`
    : `Each agent chooses one of its neighbors to emulate, and the action of that neighbor runs to it along the edge. An agent that chooses itself gets its own action back along its short line.`)));
}
/* how many runs need each number of rounds */
function histogram() { const E = crowd.ends, top = Math.max(...E), every = nice(E.length, 14); put('#hist', [...E].map((c, t) => `<div><i style="height:${52 * c / top}px"></i><span>${t % every ? '&nbsp;' : t}</span></div>`).join('') + `<b>${K('T')}</b>`); }

// ---------- every frame ----------
const stages = ['#net', '#chart'].map(s => new Stage($(s + ' canvas'), $(s + ' .tags'), { still })), scene = new NetworkScene(), chart = new ChartScene(), X0 = K('X_0'), NAMES = { all1: K('A_t^i = 1 \\text{ for all } i'), all0: K('A_t^i = 0 \\text{ for all } i'), t: K('t') }, shares = {}, share = d => shares[d] ||= K(`\\tfrac{1}{${d}}`); stages[1].returns = true; let last = 0;
function tick(ms) {
  const dt = Math.min(0.05, last ? (ms - last) / 1000 : 0.016); last = ms; if (dirty) settle(); const all = st.view === 'agree', two = all || st.view === 'run'; if (all && !crowd) { crowd = many(net, st.W, RUNS, st.seed, path); histogram(); }
  const end = two ? last_() : 0; if (st.goal !== null) { const d = st.goal - st.t, v = Math.abs(d) <= 1.05 ? 0.9 : 2 + Math.abs(d) * 3.2; st.t = Math.abs(d) <= v * dt ? st.goal : st.t + Math.sign(d) * v * dt; if (st.t === st.goal) st.goal = null; } else if (st.play) { st.t = Math.min(end, st.t + dt * (all ? Math.max(3, end / 8) : 0.36)); if (st.t >= end) st.play = false; }
  if (st.view === 'proof' && st.auto && !still) { since += dt; if (since > [10, 6, 10, 9][st.step - 1]) { since = 0; st.step = st.step % 4 + 1; } }
  if (st.view === 'definition' && !still) st.clock += dt; const D = st.view === 'definition' ? demo() : null;
  const ph = phase(Math.min(st.t, two ? end : 0), two ? end : 1), { i } = ph, turned = st.view === 'run' && ph.turned, state = st.view === 'run' ? path.S[turned ? i + 1 : i] : D ? D.A : st.W;
  stages[0].begin(); stages[0].end(scene.draw(stages[0], { view: st.view, net, state, from: st.view === 'run' ? path.S[i] : 0, pick: path.picks[i], ph, dt, home: st.view === 'proof' && st.step < 3 ? 0 : 1, share, clock: num('clock', 1.2), demo: D }), dt);
  if (two) { stages[1].begin(); stages[1].end(chart.draw(stages[1], { net, run: path, ahead: dist, ph, many: all, crowd, dt, x0: X0, names: NAMES }), dt); }
  put('#play', st.play ? PAUSE : PLAY); const stage = st.view !== 'run' || i >= path.T ? 0 : ph.u < 0.04 ? 0 : ph.u < 0.46 ? 1 : turned ? 3 : 2, no = ms < refused;
  const k2 = [st.view, st.step, i, stage, st.t >= end, stamp, no, D ? [D.t, D.k, part(D)] : 0].join(); if (k2 !== key) { key = k2; words(i, turned, stage); } requestAnimationFrame(tick);
}
settle(); show(st.view); document.fonts.load('16px KaTeX_Main').then(() => document.fonts.load('italic 16px KaTeX_Math')).then(() => requestAnimationFrame(tick)); window.__opinion = { st, show, stages, go, flip, get net() { return net; }, get path() { return path; }, get crowd() { return crowd; }, get dist() { return dist; }, get mean() { return mean; } };
