import { Stage } from '../../lib/stage.js';
import { F, M, PAIRS, TRIPLES, pairIndex, expose, distribution, mean, tree, pathIn, colourings, attempt, random, prefix, setOrder } from './math.js';
import { COLOURS, GraphScene, phase } from './graph.js';
import { HillScene } from './hill.js';

const $ = s => document.querySelector(s), K = s => window.katex.renderToString(s, { throwOnError: false, trust: true, strict: false });
const rich = s => s.replace(/\$([^$]+)\$([.,:;]?)/g, (_, f, p) => (p ? `<span style="white-space:nowrap">${K(f)}${p}</span>` : K(f)));
const url = new URLSearchParams(location.search), still = url.has('still'), KINDS = ['chromatic', 'edges', 'triangles'], MANY = 300, REST = 0.42;   // REST: a question is open, both answers are shown
const st = { view: url.get('view') || (url.has('t') || url.has('f') || url.has('many') ? 'run' : 'definition'), kind: url.get('f') || 'chromatic', p: +(url.get('p') || 0.5), seed: +(url.get('seed') || 424), t: +(url.get('t') || 0), play: false, goal: null, many: url.has('many'), k: +(url.get('k') || 1), auto: !url.has('k'), clock: still ? +(url.get('clock') || 2.4) : 0 };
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
  const t = tree(F[st.kind].table, st.p), r = random(2024), seen = new Map(), av = new Float64Array(M + 1), ends = new Float64Array(36); let low = Infinity, high = -Infinity, big = 0;
  for (let n = 0; n < MANY; n++) { const q = pathIn(t, n ? PAIRS.map(() => r() < st.p) : bits); for (let j = 0; j <= M; j++) { av[j] += q[j] / MANY; low = Math.min(low, q[j]); high = Math.max(high, q[j]); if (j) big = Math.max(big, Math.abs(q[j] - q[j - 1])); } ends[Math.round(q[M])] += 1 / MANY; for (let j = 0; j < M; j++) { const id = `${j}|${q[j].toFixed(3)}|${q[j + 1].toFixed(3)}`; seen.set(id, (seen.get(id) || 0) + 1); } }
  crowd = { av, ends, low, high, big, steps: [...seen].map(([id, c]) => [...id.split('|').map(Number), c / MANY]).sort((a, b) => a[0] - b[0]) };
}

// ---------- the two opening views ----------
$('#definition').innerHTML = `<h2>The edge exposure martingale</h2>
  <p>${rich('Let $G$ be a random graph on the vertex set $V = \\{1,\\dots,n\\}$, obtained by independently choosing to include each possible edge with probability $p$. The probability space over such random graphs is denoted by $\\mathbf{G}_{n,p}$.')}</p>
  <p>${rich('Label the $m = n(n-1)/2$ possible edges with $1,\\dots,m$, in any order. For $1 \\le j \\le m$, the indicator $I_j$ takes the value $1$ if edge $j$ is present in $G$, and $0$ otherwise. These indicators are independent, and each takes the value $1$ with probability $p$.')}</p>
  <p>${rich('Consider any real-valued function $f$ defined over the space of all graphs. The <em>edge exposure martingale</em> is the sequence of random variables $X_0,\\dots,X_m$ such that')}</p>
  <div class="eq">${K('X_i = \\mathbb{E}\\bigl[\\,f(G) \\mid I_1,\\dots,I_i\\,\\bigr]')}</div>
  <p>${rich('while $X_0 = \\mathbb{E}[\\,f(G)\\,]$ and $X_m = f(G)$.')}</p>
  <p class="pic">${rich('In the picture $n = 7$, so there are $m = 21$ possible edges, drawn as dashed lines. The gold line is edge $j$, with its indicator $I_j$. Here the edges are numbered node by node, which is one of the orders the notes allow.')}</p>
  <a class="src" href="https://courses.grainger.illinois.edu/cs574/fa2026/lectures/11/19_martingales.pdf#page=2" target="_blank" rel="noopener">Har-Peled, Martingales (Illinois CS574, Chapter 19), Example 19.1.6, page 2</a>
  <button class="next" data-v="example">Example: the chromatic number</button>`;
const discs = k => COLOURS.slice(0, k).map(c => `<i style="background:${c}"></i>`).join('');
$('#example').innerHTML = `<h2>Example: the chromatic number</h2>
  <p>${rich('Take $f(G) = \\chi(G)$, the chromatic number of $G$: the smallest number of colors such that it is possible to color the nodes in such a way that no neighboring nodes have the same color.')}</p>
  <p class="pic">${rich('The picture is one graph $G$ with $n = 7$ nodes, colored with $1, 2, 3, \\dots$ colors in turn. For each number of colors it shows a coloring with as few red edges as any. A red edge joins two nodes of the same color.')}</p>
  <div id="tries"></div>
  <div class="eq small">${K('X_i = \\mathbb{E}\\bigl[\\,\\chi(G) \\mid I_1,\\dots,I_i\\,\\bigr]')}</div>
  <p class="pic">${rich('This is the edge exposure martingale of $\\chi$: the expected chromatic number, given the first $i$ indicators.')}</p>
  <a class="src" href="https://web.stanford.edu/class/cs265/Lectures/Lecture16/l16.pdf#page=2" target="_blank" rel="noopener">${rich('The example is Valiant and Wootters, Stanford CS265, Lecture 16, Example 4, page 2. The symbols $X_i$ and $I_j$ are those of Har-Peled.')}</a>
  <button class="next" data-v="run">Reveal it edge by edge</button>`;
function attempts() {
  put('#tries', tries.map((a, q) => `<button data-k="${q + 1}" aria-pressed="${q + 1 === st.k}"><span class="discs">${discs(q + 1)}</span><span>${a.clashes ? `at best ${a.clashes} ${a.clashes === 1 ? 'edge joins' : 'edges join'} two nodes of the same color` : rich(`no neighboring nodes have the same color, so $\\chi(G) = ${q + 1}$`)}</span></button>`).join(''));
  document.querySelectorAll('#tries button').forEach(b => { b.onclick = () => { st.k = +b.dataset.k; st.auto = false; key = ''; }; });
}
/* room for the words that lie over the pictures, in a wide and in a narrow window */
function fit() { const slim = innerWidth <= 1000; stages[0].pad = st.view !== 'run' ? { top: slim ? 8 : 24, bottom: slim ? 8 : 24, left: 0 } : slim ? { top: 6, bottom: 6, left: 290 } : { top: 74, bottom: 92, left: 0 }; stages[1].pad = { top: slim ? 138 : 178, bottom: 0, left: 0 }; stages.forEach(s => s.resize()); }
addEventListener('resize', () => fit());
function show(view) {
  st.view = view; document.body.dataset.view = view; st.goal = null; st.play = false; st.t = still ? st.t : 0; if (!still) st.clock = 0; if (view === 'example' && !still) { st.k = 1; st.auto = true; since = 0; } if (view === 'run') fresh = true;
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
/* the stops of the arrow keys: every step k, where the last answer is told, and k + REST, where the next question is open */
const stop = (from, dir) => { const q = []; for (let k = 0; k <= M; k++) { q.push(k); if (k < M) q.push(k + REST); } const next = dir > 0 ? q.find(v => v > from + 0.01) : q.reverse().find(v => v < from - 0.01); return next ?? (dir > 0 ? M : 0); };
{ let held = false; const box = $('#row'), hit = e => { const c = document.elementFromPoint(e.clientX, box.getBoundingClientRect().top + 8)?.closest('.cell'); if (c) go(rest(+c.dataset.j)); };
  box.onpointerdown = e => { held = true; box.setPointerCapture(e.pointerId); hit(e); }; box.onpointermove = e => { if (held) hit(e); }; box.onpointerup = box.onpointercancel = () => { held = false; }; }
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey) return; if (st.view !== 'run') { if (e.key === 'ArrowRight') show(st.view === 'definition' ? 'example' : 'run'); if (e.key === 'ArrowLeft') show('definition'); return; }
  if (e.key === ' ') { e.preventDefault(); $('#play').click(); return; } if (e.target.matches('input') || !e.key.startsWith('Arrow')) return;
  const from = st.goal ?? st.t; if (e.key === 'ArrowRight') go(stop(from, 1)); if (e.key === 'ArrowLeft') go(stop(from, -1));
});

// ---------- the page around the pictures ----------
const cache = new Map(), put = (s, h) => { if (cache.get(s) !== h) { cache.set(s, h); $(s).innerHTML = h; } }, f2 = v => v.toFixed(2), plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const PLAY = '<svg viewBox="0 0 12 12"><path d="M2.5 1 11 6l-8.500 5z"/></svg>', PAUSE = '<svg viewBox="0 0 12 12"><path d="M2 1h3v10H2zM7 1h3v10H7z"/></svg>';
const cap = w => w[0].toUpperCase() + w.slice(1), sides = t => [pairIndex(t[0], t[1]), pairIndex(t[0], t[2]), pairIndex(t[1], t[2])];
/* the triangles that contain pair i and can still appear, and the triangles that edge j has just closed */
const golden = i => TRIPLES.filter(t => { const e = sides(t); return e.includes(i) && !e.some(j => j < i && !bits[j]); }).length;
const closed = j => TRIPLES.filter(t => { const e = sides(t); return e.includes(j) && e.every(q => q <= j && bits[q]); }).length;
/* the question about pair i: the two values X can take, and that their average is the present X */
function question(i) {
  const a = A[st.kind], [x, y] = PAIRS[i], n = i + 1, one = bits[i] ? a.m[n] : a.other[n], zero = bits[i] ? a.other[n] : a.m[n]; let more = '';
  if (st.kind === 'chromatic') more = ` In the coloring shown, nodes ${x + 1} and ${y + 1} have ${colour[i][x] === colour[i][y] ? 'the same color' : 'different colors'}.`;
  if (st.kind === 'triangles') { const g = golden(i); more = g ? ` ${g === 1 ? 'The gold triangle contains' : `The ${g} gold triangles contain`} this edge and can still appear.` : ' No triangle that contains this edge can still appear.'; }
  if (Math.abs(one - zero) < 0.005) return `Whether edge ${n} is present or absent, $X_{${n}} = ${f2(one)}$, the same as $X_{${i}}$: the teal and the coral line end together. For this graph the answer no longer changes the expected value.${more}`;
  return `If edge ${n} is present, which has probability $p = ${f2(st.p)}$, then $X_{${n}} = ${f2(one)}$: the teal line. If it is absent, $X_{${n}} = ${f2(zero)}$: the coral line. With the weights $p$ and $1 - p$ the two values average to $X_{${i}} = ${f2(a.m[i])}$. This is the martingale property.${more}`;
}
/* the answer about pair j: the new X, and what the edge did to the graph */
function answer(j) {
  const a = A[st.kind], [x, y] = PAIRS[j], n = j + 1, b = bits[j], head = `The gold point moves to $X_{${n}} = ${f2(a.m[n])}$, the value for $I_{${n}} = ${+b}$.`;
  if (st.kind === 'edges') { const k = F.edges.table[prefix(bits, n)]; return `${head} ${cap(plural(n, 'possible edge'))} ${n === 1 ? 'is' : 'are'} exposed, and ${k} of them ${k === 1 ? 'is' : 'are'} present.`; }
  if (st.kind === 'triangles') { const c = b ? closed(j) : 0, T = F.triangles.table[prefix(bits, n)]; return `${head} ${b ? (c ? `The edge closes ${plural(c, 'triangle')}, shown in teal.` : 'The edge closes no triangle yet.') : 'The triangles that needed this edge cannot appear any more.'} The exposed edges form ${plural(T, 'triangle')} so far.`; }
  const now = colour[j], then = colour[j + 1], same = now[x] === now[y], k0 = F.chromatic.table[prefix(bits, j)], k1 = F.chromatic.table[prefix(bits, n)], moved = now.filter((q, v) => q !== then[v]).length, enough = k => `${cap(plural(k, 'color'))} ${k === 1 ? 'is' : 'are'} enough for the edges exposed so far.`;
  if (!b) return `${head} The coloring shown stays as it is. ${enough(k0)}`;
  if (!same) return `${head} Its two nodes already have different colors in the coloring shown, so the coloring stays. ${enough(k0)}`;
  return `${head} In the coloring shown the edge joins two nodes of the same color, drawn in red, so the coloring changes: ${moved === 1 ? 'one node takes' : `${moved} nodes take`} another color. ${k1 > k0 ? `A ${NTH[k1 - 1]} color is needed for the edges exposed so far.` : enough(k0)}`;
}
/* what the graph has so far, beside what it is expected to have in the end; colours are filled like glasses */
function compare(here) {
  const a = A[st.kind], hue = st.kind === 'chromatic', shown = hue ? Math.ceil(Math.max(...a.m, ...a.other.slice(1)) - 1e-9) : 0, so = F[st.kind].table[prefix(bits, here)];
  for (const [id, v, word] of [['#sofar', so, String(so)], ['#expect', a.m[here], f2(a.m[here])]]) { const box = $(id); [...box.querySelectorAll('i')].forEach((d, q) => { d.hidden = q >= shown; d.firstChild.style.height = Math.max(0, Math.min(1, v - q)) * 100 + '%'; }); box.lastChild.textContent = word; }
  put('#exl', `Expected in the end, ${K(`X_{${here}}`)}`);
}
/* the definition of X_n, with the value it has for each answer to pair n; and the martingale property */
const list = n => (n === 1 ? 'I_1' : n === 2 ? 'I_1, I_2' : `I_1,\\dots,I_{${n}}`), from = s => `<span class="from">${s}</span>`;
function branches(i, decided, a, g) {
  if (i === M) { put('#m2', ''); put('#m3', ''); return; }
  const n = i + 1, one = bits[i] ? a.m[n] : a.other[n], zero = bits[i] ? a.other[n] : a.m[n], row = (c, v, b) => { const k = decided && b !== +bits[i] ? 'dim' : c; return `\\htmlClass{${k}}{${f2(v)}} & \\htmlClass{${k}}{\\text{if } I_{${n}} = ${b}}`; };
  put('#m2', K(`X_{${n}} = \\mathbb{E}[\\,${g} \\mid ${list(n)}\\,] = \\begin{cases} ${row('y', one, 1)} \\\\ ${row('n', zero, 0)} \\end{cases}`));
  put('#m3', K(`\\mathbb{E}[\\,X_{${n}} \\mid ${i === 0 ? 'X_0' : i === 1 ? 'X_0, X_1' : `X_0,\\dots,X_{${i}}`}\\,] = X_{${i}}`) + from('Definition 19.1.1'));
}
function words(i, decided, told, pj) {
  if (st.view === 'definition') { const q = pj < M ? PAIRS[pj] : null; put('#note', rich(q ? `Edge $j = ${pj + 1}$ is the pair of nodes ${q[0] + 1} and ${q[1] + 1}. Its indicator is $I_{${pj + 1}}$.` : `These are the $m = ${M}$ possible edges on $n = 7$ nodes.`)); return; }
  if (st.view === 'example') { attempts(); return; } if (st.view !== 'run') return;
  const f = F[st.kind], a = A[st.kind], X = a.m, g = fG(st.kind), hue = st.kind === 'chromatic';
  document.querySelectorAll('#kinds button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === st.kind)); document.querySelectorAll('#modes button').forEach(b => b.setAttribute('aria-pressed', (b.dataset.m === '1') === st.many)); put('#pl', K(`p = ${f2(st.p)}`));
  const here = decided ? i + 1 : i; for (const k of KINDS) put('#v-' + k, f2(A[k].m[here])); compare(here);
  cells.forEach((c, j) => { c.className = 'cell' + (j < here ? (bits[j] ? ' yes' : ' no') : j === i && st.t > 0.03 ? ' now' : ''); c.firstChild.textContent = j < here ? (bits[j] ? '1' : '0') : j === i ? '?' : ''; });
  if (st.many) {
    const unit = st.kind !== 'triangles';   // the theorem asks for steps of at most 1; the number of triangles can move by more
    put('#m1', K('\\mathbb{E}[\\,X_i\\,] = \\mathbb{E}[\\,X_0\\,] \\;\\text{ for all } i \\ge 0') + from('Lemma 19.1.2')); put('#m2', unit ? K('\\mathbb{P}\\bigl[\\,|X_m - X_0| > \\lambda\\sqrt{m}\\,\\bigr] < 2\\exp(-\\lambda^2/2)') + from('Azuma, Theorem 19.1.9') : ''); put('#m3', unit ? K('\\text{if } |X_{i+1} - X_i| \\le 1 \\;\\text{ for all }\\; 0 \\le i < m') : '');
    put('#title', `${MANY} random graphs`);
    put('#say', rich(st.t === 0 ? `${MANY} graphs with the same $p$. Each thin line will be the path $X_0, \\dots, X_{${M}}$ of one graph, and the teal line is the graph on the left. The shape at the left edge stands out of the chart: it gives the probability of each value of $${g}$.`
      : st.t < M ? `Each thin line is the path of $X_i$ for one graph, and lines that many graphs share are brighter. The teal line is the graph on the left, and the numbers beside that graph belong to it. The gold line is the average of the ${MANY} paths. It stays near the dashed line at $X_0 = ${f2(X[0])}$, as the first formula says.`
      : `At step ${M} every line has reached its $${g}$. The shape at the right edge counts the ${MANY} final values, and the one at the left edge is their exact distribution. The average of the final values is ${f2(crowd.av[M])}, and $X_0 = ${f2(X[0])}$. With ${MANY} graphs a difference of about ${f2(2 * Math.sqrt(Math.max(0, a.D[0].reduce((q, d, v) => q + v * v * d, 0) - X[0] ** 2) / MANY))} is to be expected. ${unit ? `The largest single step among these paths is ${f2(crowd.big)}, so the condition of the theorem holds.` : `Here a single step is as large as ${f2(crowd.big)}, so the theorem for steps of at most 1 is not shown.`}`)); return;
  }
  const v = X[here]; put('#m1', K(here === 0 ? `X_0 = \\mathbb{E}[\\,${g}\\,] = \\htmlClass{g}{${f2(v)}}` : here === M ? `X_{21} = ${g} = \\htmlClass{g}{${Math.round(v)}}` : `X_{${here}} = \\mathbb{E}[\\,${g} \\mid ${list(here)}\\,] = \\htmlClass{g}{${f2(v)}}`));
  branches(i, decided, a, g);
  if (st.t === 0) {
    const full = Math.floor(v), part = Math.round((v - full) * 100), tail = `The number beside it is the probability of the most likely value. The dashed lines in the graph are the ${M} possible edges, and the number under each name at the top left is $X_i$ for that function.`; put('#title', 'No edge is exposed yet');
    put('#say', rich(hue ? `$X_0 = \\mathbb{E}[\\chi(G)] = ${f2(v)}$ is the gold point. The stack of colors is that high: ${plural(full, 'full color')} and ${part}% of a ${NTH[full]}. The bars at the left edge stand out of the chart, and each is the probability of one value of $\\chi(G)$. ${tail}`
      : `$X_0 = \\mathbb{E}[f(G)] = ${f2(v)}$ is the gold point. The curve at the left edge stands out of the chart: over each value of $f(G)$ it is as far out as that value is likely. ${tail}`)); return;
  }
  if (i === M) { const n = Math.round(v); put('#title', `All ${M} possible edges are exposed`); put('#say', rich(`Nothing random is left, so $X_{21} = ${g} = ${n}$: this graph ${hue ? 'needs' : 'has'} ${n} ${n === 1 ? f.one : f.many}. The gold line is one path of the martingale $X_0, \\dots, X_{21}$. At each step the thin teal or coral line shows the value the other answer would have given.`)); return; }
  const j = decided ? i : told ? i - 1 : -1;   // the pair whose answer is told now
  if (j >= 0) { const [x, y] = PAIRS[j]; put('#title', `Edge ${j + 1}, between nodes ${x + 1} and ${y + 1}, is ${bits[j] ? 'present' : 'absent'} <span class="${bits[j] ? 'y' : 'n'}">${K(`I_{${j + 1}} = ${+bits[j]}`)}</span>`); put('#say', rich(answer(j))); return; }
  const [x, y] = PAIRS[i]; put('#title', `Is edge ${i + 1}, between nodes ${x + 1} and ${y + 1}, present?`); put('#say', rich(question(i)));
}

// ---------- every frame ----------
const stages = ['#graph', '#hill'].map((s, q) => new Stage($(s + ' canvas'), $(s + ' .tags'), { still, pad: { top: q ? 150 : 74, bottom: q ? 0 : 92, left: 0 } })), graph = new GraphScene(), hill = new HillScene(), names = Array.from({ length: M + 1 }, (_, j) => K(`I_{${j}}`)), [zeros, ones] = [0, 1].map(b => Array.from({ length: M + 1 }, (_, j) => K(`I_{${j}} = ${b}`))), asks = Array.from({ length: M + 1 }, (_, j) => K(`I_{${j}} = \\,?`));
stages[1].returns = true; const X0 = K('X_0'); let last = 0, key = '', since = 0;
function tick(ms) {
  const dt = Math.min(0.05, last ? (ms - last) / 1000 : 0.016); last = ms; if (dirty) settle(); const run = st.view === 'run'; if (run && st.many && !crowd) gather();
  if (st.goal !== null) { const d = st.goal - st.t, v = Math.abs(d) <= 1.05 ? 0.8 : 2 + Math.abs(d) * 3.2; st.t = Math.abs(d) <= v * dt ? st.goal : st.t + Math.sign(d) * v * dt; if (st.t === st.goal) st.goal = null; } else if (st.play) { st.t = Math.min(M, st.t + dt * (st.many ? 4.2 : st.kind === 'chromatic' ? 0.5 : 0.62)); if (st.t >= M) st.play = false; }
  if (st.view === 'example' && st.auto && !still) { since += dt; if (since > 2 && st.k < tries.length) { since = 0; st.k++; } }
  const a = A[st.kind], ph = phase(st.t), i = ph.i, decided = i < M && ph.u > 0.57, painted = i < M && ph.u > 0.76, told = i > 0 && i < M && ph.u < 0.04;   // a clash is seen for a moment before the colours change; `told`: step i exactly, the answer to pair i is the last thing that happened
  if (st.view === 'definition' && !still) st.clock += dt; const turn = st.clock * 0.55 % (M + 2), pj = Math.floor(turn);   // the definition numbers the pairs one after another
  const o = { view: st.view === 'definition' ? 'pairs' : run ? 'run' : 'colour', pairName: j => names[j], pair: { j: pj, f: turn - pj }, asks, t: st.t, dt, p: st.p, kind: st.kind, bits, colour: st.view === 'example' ? tries[st.k - 1].colour : colour[painted ? i + 1 : i], D: a.D, O: a.O, m: a.m, other: a.other, many: st.many, crowd, palette: st.kind === 'chromatic', word: { edges: 'edges', triangles: 'triangles', chromatic: 'colors' }[st.kind], x0: X0, ones, zeros, fresh };
  stages[0].begin(); stages[0].end(graph.draw(stages[0], o), dt); if (run) { stages[1].begin(); stages[1].end(hill.draw(stages[1], o), dt); fresh = false; }
  put('#play', st.play ? PAUSE : PLAY); $('#p').style.setProperty('--f', (st.p - 0.1) / 0.8 * 100 + '%');
  const k2 = [st.view, st.k, i, decided, told, st.t === 0, st.t > 0.03, st.t >= M, st.kind, st.p, st.many, st.seed, order, st.view === 'definition' ? pj : 0].join(); if (k2 !== key) { key = k2; words(i, decided, told, pj); } requestAnimationFrame(tick);
}
draw(); row(); show(st.view); document.fonts.load('16px KaTeX_Main').then(() => document.fonts.load('italic 16px KaTeX_Math')).then(() => requestAnimationFrame(tick)); window.__edge = { st, show, shuffle, get order() { return order; }, get A() { return A; }, get bits() { return bits; }, get colour() { return colour; }, get tries() { return tries; }, get crowd() { return crowd; }, stages, go };
