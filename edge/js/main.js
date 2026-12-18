import { Stage } from '../../lib/stage.js';
import { F, M, PAIRS, expose, distribution, mean, tree, pathIn, colourings, attempt, random, prefix, setOrder } from './math.js';
import { COLOURS, GraphScene, phase } from './graph.js';
import { HillScene } from './hill.js';

const $ = s => document.querySelector(s), K = s => window.katex.renderToString(s, { throwOnError: false, trust: true, strict: false });
const rich = s => s.replace(/\$([^$]+)\$([.,:;]?)/g, (_, f, p) => (p ? `<span style="white-space:nowrap">${K(f)}${p}</span>` : K(f)));
const url = new URLSearchParams(location.search), still = url.has('still'), KINDS = ['chromatic', 'edges', 'triangles'], MANY = 300, REST = 0.42;   // REST: a question is open, both answers are shown
const st = { view: url.get('view') || (url.has('t') || url.has('f') || url.has('many') ? 'run' : 'definition'), kind: url.get('f') || 'chromatic', p: +(url.get('p') || 0.5), seed: +(url.get('seed') || 424), t: +(url.get('t') || 0), play: false, goal: null, many: url.has('many'), k: +(url.get('k') || 1), auto: !url.has('k') };
const NTH = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh'], fG = k => (k === 'chromatic' ? '\\chi(G)' : 'f(G)');

// ---------- one random graph: a pair is an edge when its own number is below p, so moving p changes as little as possible ----------
let U, bits, A = {}, colour, tries, crowd = null, fresh = true, dirty = true;
let order = PAIRS.map((_, j) => j), mixed = 0;   // order[j]: which pair is revealed at step j
function draw() { const r = random(st.seed); U = order.map(() => r()); bits = null; }
/* the same graph, its pairs revealed in another order; a finished graph stays finished, so only the path changes */
function reorder(next) {
  order = next; setOrder(order); bits = null; dirty = true; row(); st.goal = null; $('#nodewise').hidden = order.every((k, j) => k === j);
  if (st.t < M) { st.t = 0; fresh = true; st.play = !still; }
}
function shuffle() { const r = random(1000 + ++mixed * 7919 + Math.floor(Math.random() * 1e6)), q = order.slice(); for (let j = M - 1; j > 0; j--) { const k = Math.floor(r() * (j + 1)); [q[j], q[k]] = [q[k], q[j]]; } reorder(q); }
function settle() {
  const now = order.map(k => U[k] < st.p); if (!bits || now.some((b, j) => b !== bits[j])) { bits = now; for (const k of KINDS) A[k] = { C: expose(F[k].table, bits) }; colour = colourings(bits); tries = Array.from({ length: F.chromatic.table[prefix(bits, M)] }, (_, q) => attempt(bits, q + 1)); st.k = Math.min(st.k, tries.length); }
  for (const k of KINDS) { const a = A[k]; a.D = a.C.here.map(c => distribution(c, st.p)); a.O = a.C.other.map(c => c && distribution(c, st.p)); a.m = a.D.map(mean); a.other = a.O.map(d => (d ? mean(d) : 0)); }
  crowd = null; dirty = false; key = '';
}
/* many graphs: equal steps are drawn once, brighter the more graphs take them */
function gather() {
  const t = tree(F[st.kind].table, st.p), r = random(2024), seen = new Map(), av = new Float64Array(M + 1), ends = new Float64Array(36);
  for (let n = 0; n < MANY; n++) { const q = pathIn(t, n ? PAIRS.map(() => r() < st.p) : bits); for (let j = 0; j <= M; j++) av[j] += q[j] / MANY; ends[Math.round(q[M])] += 1 / MANY; for (let j = 0; j < M; j++) { const id = `${j}|${q[j].toFixed(3)}|${q[j + 1].toFixed(3)}`; seen.set(id, (seen.get(id) || 0) + 1); } }
  crowd = { av, ends, steps: [...seen].map(([id, c]) => [...id.split('|').map(Number), c / MANY]).sort((a, b) => a[0] - b[0]) };
}

// ---------- the two opening views ----------
$('#definition').innerHTML = `<h2>Definition</h2>
  <p>${rich('Let $G$ be a random graph on the vertex set $V = \\{1,\\dots,n\\}$. Each possible edge is included independently with probability $p$. This is $\\mathbf{G}_{n,p}$.')}</p>
  <p>${rich('Label the $m = n(n-1)/2$ possible edges $1,\\dots,m$ in any order. The indicator $I_j$ is $1$ if edge $j$ is present in $G$, and $0$ otherwise.')}</p>
  <p>${rich('Let $f$ be any real-valued function on graphs. The <em>edge exposure martingale</em> is the sequence of random variables $X_0,\\dots,X_m$ such that')}</p>
  <div class="eq">${K('X_i = \\mathbb{E}\\bigl[\\,f(G) \\mid I_1,\\dots,I_i\\,\\bigr]')}</div>
  <p>${rich('with $X_0 = \\mathbb{E}[\\,f(G)\\,]$ and $X_m = f(G)$.')}</p>
  <a class="src" href="https://courses.grainger.illinois.edu/cs574/fa2026/lectures/11/19_martingales.pdf#page=2" target="_blank" rel="noopener">Har-Peled, Martingales, Example 19.1.6, page 2</a>
  <button class="next" data-v="example">Example: the chromatic number</button>`;
const discs = k => COLOURS.slice(0, k).map(c => `<i style="background:${c}"></i>`).join('');
$('#example').innerHTML = `<h2>Example: the chromatic number</h2>
  <p>${rich('Take $f(G) = \\chi(G)$, the chromatic number: the smallest number of colors for the nodes such that no neighboring nodes have the same color.')}</p>
  <div id="tries"></div>
  <div class="eq small">${K('X_i = \\mathbb{E}\\bigl[\\,\\chi(G) \\mid I_1,\\dots,I_i\\,\\bigr]')}</div>
  <a class="src" href="https://web.stanford.edu/class/cs265/Lectures/Lecture16/l16.pdf#page=2" target="_blank" rel="noopener">Valiant and Wootters, CS265 Lecture 16, Example 4, page 2</a>
  <button class="next" data-v="run">Reveal it edge by edge</button>`;
function attempts() {
  put('#tries', tries.map((a, q) => `<button data-k="${q + 1}" aria-pressed="${q + 1 === st.k}"><span class="discs">${discs(q + 1)}</span><span>${a.clashes ? `${a.clashes} ${a.clashes === 1 ? 'edge joins' : 'edges join'} equal colors` : rich(`no edge joins equal colors, so $\\chi(G) = ${q + 1}$`)}</span></button>`).join(''));
  document.querySelectorAll('#tries button').forEach(b => { b.onclick = () => { st.k = +b.dataset.k; st.auto = false; key = ''; }; });
}
/* room for the words that lie over the pictures, in a wide and in a narrow window */
function fit() { const slim = innerWidth <= 1000; stages[0].pad = st.view !== 'run' ? { top: slim ? 8 : 24, bottom: slim ? 8 : 24, left: 0 } : slim ? { top: 6, bottom: 6, left: 290 } : { top: 74, bottom: 92, left: 0 }; stages[1].pad = { top: slim ? 138 : 178, bottom: 0, left: 0 }; stages.forEach(s => s.resize()); }
addEventListener('resize', () => fit());
function show(view) {
  st.view = view; document.body.dataset.view = view; st.goal = null; st.play = false; st.t = still ? st.t : 0; if (view === 'example' && !still) { st.k = 1; st.auto = true; since = 0; } if (view === 'run') fresh = true;
  document.querySelectorAll('#views button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === view)); fit(); key = ''; if (!still) history.replaceState(null, '', view === 'definition' ? location.pathname : '?view=' + view);
}

// ---------- controls ----------
$('#kinds').innerHTML = KINDS.map(k => `<button data-k="${k}"><span>${F[k].name}</span><b id="v-${k}"></b></button>`).join('');
let cells = [];
/* the pairs in the order in which they are revealed; node by node they fall into groups */
function row() {
  const plain = order.every((k, j) => k === j), cell = ([x, y], j) => `<button class="cell" data-j="${j}" aria-label="pair ${x + 1} and ${y + 1}"><i></i><span>${x + 1}–${y + 1}</span></button>`;
  $('#row').innerHTML = plain ? [1, 2, 3, 4, 5, 6].map(b => `<div class="group" style="flex:${b}">${PAIRS.map((q, j) => (q[1] === b ? cell(q, j) : '')).join('')}</div>`).join('') : `<div class="group">${PAIRS.map(cell).join('')}</div>`;
  cells = [...document.querySelectorAll('#row .cell')]; key = '';
}
for (const id of ['#sofar', '#expect']) $(id).innerHTML = COLOURS.map(c => `<i style="--c:${c}"><u></u></i>`).join('') + '<b></b>';
document.querySelectorAll('button[data-v]').forEach(b => { b.onclick = () => show(b.dataset.v); });
document.querySelectorAll('#kinds button').forEach(b => { b.onclick = () => { st.kind = b.dataset.k; crowd = null; key = ''; }; });
document.querySelectorAll('#modes button').forEach(b => { b.onclick = () => { st.many = b.dataset.m === '1'; st.t = 0; st.goal = null; st.play = !still; key = ''; }; });
$('#p').value = st.p; $('#p').oninput = e => { st.p = Math.round(e.target.value * 100) / 100; dirty = true; };
$('#again').onclick = () => { st.seed = (st.seed * 48271 + 11) % 2147483647; draw(); dirty = fresh = true; st.t = 0; st.goal = null; st.play = true; };
$('#shuffle').onclick = shuffle; $('#nodewise').onclick = () => reorder(order.map((_, j) => j));
$('#play').onclick = () => { if (st.t >= M) st.t = 0; st.goal = null; st.play = !st.play; };
const rest = j => (j >= M ? M : j < 0 ? 0 : j + REST), go = t => { st.play = false; st.goal = t; };
{ let held = false; const box = $('#row'), hit = e => { const c = document.elementFromPoint(e.clientX, box.getBoundingClientRect().top + 8)?.closest('.cell'); if (c) go(rest(+c.dataset.j)); };
  box.onpointerdown = e => { held = true; box.setPointerCapture(e.pointerId); hit(e); }; box.onpointermove = e => { if (held) hit(e); }; box.onpointerup = box.onpointercancel = () => { held = false; }; }
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey) return; if (st.view !== 'run') { if (e.key === 'ArrowRight') show(st.view === 'definition' ? 'example' : 'run'); if (e.key === 'ArrowLeft') show('definition'); return; }
  if (e.key === ' ') { e.preventDefault(); $('#play').click(); return; } if (e.target.matches('input') || !e.key.startsWith('Arrow')) return;
  const from = st.goal ?? st.t, j = Math.floor(from), open = from - j >= REST - 0.01; if (e.key === 'ArrowRight') go(rest(from === 0 ? 0 : open ? j + 1 : j)); if (e.key === 'ArrowLeft') go(from >= M ? rest(M - 1) : from <= REST ? 0 : rest(from - j > REST + 0.01 ? j : j - 1));
});

// ---------- the page around the pictures ----------
const cache = new Map(), put = (s, h) => { if (cache.get(s) !== h) { cache.set(s, h); $(s).innerHTML = h; } }, f2 = v => v.toFixed(2), plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const PLAY = '<svg viewBox="0 0 12 12"><path d="M2.5 1 11 6l-8.500 5z"/></svg>', PAUSE = '<svg viewBox="0 0 12 12"><path d="M2 1h3v10H2zM7 1h3v10H7z"/></svg>';
const about = {
  edges: (i, decided) => { const n = i + +decided, k = F.edges.table[prefix(bits, n)]; return n === 0 ? 'No pair is known yet.' : `${plural(n, 'pair')} ${n === 1 ? 'is' : 'are'} known, and ${k} of them ${k === 1 ? 'is an edge' : 'are edges'}.`; },
  triangles: () => 'The gold triangles are the ones this pair could close.',
  /* what this pair does to the colours */
  chromatic: (i, decided) => {
    const [x, y] = PAIRS[i], now = colour[i], then = colour[i + 1], same = now[x] === now[y], k0 = F.chromatic.table[prefix(bits, i)], k1 = F.chromatic.table[prefix(bits, i + 1)], moved = now.filter((q, n) => q !== then[n]).length, are = k0 === 1 ? 'is' : 'are';
    if (!decided) return same ? `Nodes ${x + 1} and ${y + 1} have the same color now. If there is an edge, the colors have to change.` : `Nodes ${x + 1} and ${y + 1} already have different colors, so an edge would not change the colors now.`;
    if (!bits[i]) return 'No edge, so the colors stay as they are.';
    if (k1 > k0) return `${plural(k0, 'color')} ${are} no longer enough. A ${NTH[k1 - 1]} color comes in.`;
    return same ? `${moved === 1 ? 'One node changes its color' : `${moved} nodes change their colors`}, and ${plural(k0, 'color')} ${are} still enough.` : `The colors stay as they are, and ${plural(k0, 'color')} ${are} still enough.`;
  },
};
/* what the graph has so far, beside what it is expected to have in the end; colours are filled like glasses */
function compare(here) {
  const a = A[st.kind], hue = st.kind === 'chromatic', shown = hue ? Math.ceil(Math.max(...a.m, ...a.other.slice(1)) - 1e-9) : 0, so = F[st.kind].table[prefix(bits, here)];
  for (const [id, v, word] of [['#sofar', so, String(so)], ['#expect', a.m[here], f2(a.m[here])]]) { const box = $(id); [...box.querySelectorAll('i')].forEach((d, q) => { d.hidden = q >= shown; d.firstChild.style.height = Math.max(0, Math.min(1, v - q)) * 100 + '%'; }); box.lastChild.textContent = word; }
}
/* the definition of X_n, with the value it has for each answer to pair n; and the martingale property */
const list = n => (n === 1 ? 'I_1' : n === 2 ? 'I_1, I_2' : `I_1,\\dots,I_{${n}}`), from = s => `<span class="from">${s}</span>`;
function branches(i, decided, a, g) {
  if (i === M) { put('#m2', ''); put('#m3', ''); return; }
  const n = i + 1, one = bits[i] ? a.m[n] : a.other[n], zero = bits[i] ? a.other[n] : a.m[n], row = (c, v, b) => { const k = decided && b !== +bits[i] ? 'dim' : c; return `\\htmlClass{${k}}{${f2(v)}} & \\htmlClass{${k}}{\\text{if } I_{${n}} = ${b}}`; };
  put('#m2', K(`X_{${n}} = \\mathbb{E}[\\,${g} \\mid ${list(n)}\\,] = \\begin{cases} ${row('y', one, 1)} \\\\ ${row('n', zero, 0)} \\end{cases}`));
  put('#m3', K(`\\mathbb{E}[\\,X_{${n}} \\mid ${i === 0 ? 'X_0' : i === 1 ? 'X_0, X_1' : `X_0,\\dots,X_{${i}}`}\\,] = X_{${i}}`) + from('Definition 19.1.1'));
}
function words(i, decided) {
  if (st.view === 'example') { attempts(); return; } if (st.view !== 'run') return;
  const f = F[st.kind], a = A[st.kind], X = a.m, g = fG(st.kind), hue = st.kind === 'chromatic';
  document.querySelectorAll('#kinds button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === st.kind)); document.querySelectorAll('#modes button').forEach(b => b.setAttribute('aria-pressed', (b.dataset.m === '1') === st.many)); put('#pl', K(`p = ${f2(st.p)}`));
  const here = decided ? i + 1 : i; for (const k of KINDS) put('#v-' + k, f2(A[k].m[here])); compare(here);
  cells.forEach((c, j) => { c.className = 'cell' + (j < here ? (bits[j] ? ' yes' : ' no') : j === i && st.t > 0.03 ? ' now' : ''); c.firstChild.textContent = j < here ? (bits[j] ? '1' : '0') : j === i ? '?' : ''; });
  if (st.many) {
    const unit = st.kind !== 'triangles';   // the theorem asks for steps of at most 1; the number of triangles can move by more
    put('#m1', K('\\mathbb{E}[\\,X_i\\,] = \\mathbb{E}[\\,X_0\\,]') + from('Lemma 19.1.2')); put('#m2', unit ? K('\\mathbb{P}\\bigl[\\,|X_m - X_0| > \\lambda\\sqrt{m}\\,\\bigr] < 2\\exp(-\\lambda^2/2)') + from('Azuma, Theorem 19.1.9') : ''); put('#m3', unit ? K('|X_{i+1} - X_i| \\le 1 \\;\\text{ for all }\\; 0 \\le i < m') : '');
    put('#title', `${MANY} random graphs`); put('#say', 'Each line is one graph, and the bright one is the graph on the left. The gold line is their average.'); return;
  }
  const v = X[here]; put('#m1', K(here === 0 ? `X_0 = \\mathbb{E}[\\,${g}\\,] = \\htmlClass{g}{${f2(v)}}` : here === M ? `X_{21} = ${g} = \\htmlClass{g}{${Math.round(v)}}` : `X_{${here}} = \\mathbb{E}[\\,${g} \\mid ${list(here)}\\,] = \\htmlClass{g}{${f2(v)}}`));
  branches(i, decided, a, g);
  if (st.t === 0) {
    const full = Math.floor(v), part = Math.round((v - full) * 100); put('#title', 'Nothing is known yet');
    put('#say', rich(hue ? `The stack of colors is as high as $X_0$: ${plural(full, 'full color')} and ${part}% of a ${NTH[full]}. The bars show how likely each value of $\\chi(G)$ is.` : 'The hill shows how likely each value of $f(G)$ is.')); return;
  }
  if (i === M) { const n = Math.round(v); put('#title', 'Every pair is known'); put('#say', rich(`This graph ${hue ? 'needs' : 'has'} $${n}$ ${n === 1 ? f.one : f.many}. Only one value is left, so $X_{21} = ${g}$.`)); return; }
  const [x, y] = PAIRS[i]; put('#title', `Is there an edge between ${x + 1} and ${y + 1}?` + (decided ? ` <span class="${bits[i] ? 'y' : 'n'}">${K(`I_{${i + 1}} = ${+bits[i]}`)}</span>` : '')); put('#say', rich(about[st.kind](i, decided)));
}

// ---------- every frame ----------
const stages = ['#graph', '#hill'].map((s, q) => new Stage($(s + ' canvas'), $(s + ' .tags'), { still, pad: { top: q ? 150 : 74, bottom: q ? 0 : 92, left: 0 } })), graph = new GraphScene(), hill = new HillScene(), names = Array.from({ length: M + 1 }, (_, j) => K(`I_{${j}}`)), [zeros, ones] = [0, 1].map(b => Array.from({ length: M + 1 }, (_, j) => K(`I_{${j}} = ${b}`)));
stages[1].returns = true; const X0 = K('X_0'); let last = 0, key = '', since = 0;
function tick(ms) {
  const dt = Math.min(0.05, last ? (ms - last) / 1000 : 0.016); last = ms; if (dirty) settle(); const run = st.view === 'run'; if (run && st.many && !crowd) gather();
  if (st.goal !== null) { const d = st.goal - st.t, v = Math.abs(d) <= 1.05 ? 0.9 : 2 + Math.abs(d) * 3.2; st.t = Math.abs(d) <= v * dt ? st.goal : st.t + Math.sign(d) * v * dt; if (st.t === st.goal) st.goal = null; } else if (st.play) { st.t = Math.min(M, st.t + dt * (st.many ? 4.2 : st.kind === 'chromatic' ? 0.5 : 0.62)); if (st.t >= M) st.play = false; }
  if (st.view === 'example' && st.auto && !still) { since += dt; if (since > 2 && st.k < tries.length) { since = 0; st.k++; } }
  const a = A[st.kind], ph = phase(st.t), i = ph.i, decided = i < M && ph.u > 0.57, painted = i < M && ph.u > 0.76;   // a clash is seen for a moment before the colours change
  const o = { view: st.view === 'definition' ? 'pairs' : run ? 'run' : 'colour', pairName: j => names[j], t: st.t, dt, p: st.p, kind: st.kind, bits, colour: st.view === 'example' ? tries[st.k - 1].colour : colour[painted ? i + 1 : i], D: a.D, O: a.O, m: a.m, other: a.other, many: st.many, crowd, palette: st.kind === 'chromatic', word: { edges: 'edges', triangles: 'triangles', chromatic: 'colors' }[st.kind], x0: X0, ones, zeros, fresh };
  stages[0].begin(); stages[0].end(graph.draw(stages[0], o), dt); if (run) { stages[1].begin(); stages[1].end(hill.draw(stages[1], o), dt); fresh = false; }
  put('#play', st.play ? PAUSE : PLAY); $('#p').style.setProperty('--f', (st.p - 0.1) / 0.8 * 100 + '%');
  const k2 = [st.view, st.k, i, decided, st.t === 0, st.t > 0.03, st.kind, st.p, st.many, st.seed, order].join(); if (k2 !== key) { key = k2; words(i, decided); } requestAnimationFrame(tick);
}
draw(); row(); show(st.view); document.fonts.load('16px KaTeX_Main').then(() => document.fonts.load('italic 16px KaTeX_Math')).then(() => requestAnimationFrame(tick)); window.__edge = { st, show, shuffle, get order() { return order; }, get A() { return A; }, get bits() { return bits; }, get colour() { return colour; }, get tries() { return tries; }, get crowd() { return crowd; }, stages, go };
