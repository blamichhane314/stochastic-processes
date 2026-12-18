// The voter model on an undirected graph, as in the exercise of Section 2.2 of Mossel and Tamuz, page 13.
// Agent i has d_i = |∂i| neighbors, itself included, and in every round copies one of them, each with chance 1/d_i.
// The opinions of all agents are one number: bit i is the opinion of agent i. With 7 agents there are 128 cases, so all
// chances on the page are exact. Only the run that is drawn is random.

export const N = 7, ALL = (1 << N) - 1;
export function random(seed) { let a = seed | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const following = seed => (seed * 48271 + 11) % 2147483647;

export function network(edges) {
  const nb = Array.from({ length: N }, (_, i) => [i]); for (const [a, b] of edges) { nb[a].push(b); nb[b].push(a); }
  const d = nb.map(q => q.length), D = d.reduce((a, b) => a + b, 0); return { edges, nb, d, D, dmax: Math.max(...d) };
}
export const FIRST = [[0, 1], [0, 2], [0, 4], [0, 5], [0, 6], [1, 2], [2, 3], [4, 5]];   // the graph the page starts with
/* a connected graph: first a tree, then a few more edges */
export function randomNetwork(seed) {
  const r = random(seed), has = new Set(), edges = [], put = (a, b) => { const k = a < b ? a * N + b : b * N + a; if (a === b || has.has(k)) return; has.add(k); edges.push(a < b ? [a, b] : [b, a]); };
  for (let i = 1; i < N; i++) put(i, Math.floor(r() * i)); const more = 1 + Math.floor(r() * 5); for (let k = 0; k < more; k++) put(Math.floor(r() * N), Math.floor(r() * N)); return network(edges);
}
export const bit = (s, i) => s >> i & 1;
/* X = the sum of d_i A^i */
export const value = (net, s) => { let x = 0; for (let i = 0; i < N; i++) if (bit(s, i)) x += net.d[i]; return x; };
/* the chance that agent i holds 1 after the next round */
export const chance = (net, s, i) => net.nb[i].reduce((a, j) => a + bit(s, j), 0) / net.d[i];
/* the chance of each value of X after the next round */
export function ahead(net, s) {
  let p = new Float64Array(net.D + 1); p[0] = 1;
  for (let i = 0; i < N; i++) { const c = chance(net, s, i), d = net.d[i], q = new Float64Array(net.D + 1); for (let v = 0; v <= net.D; v++) if (p[v]) { q[v] += p[v] * (1 - c); if (c) q[v + d] += p[v] * c; } p = q; }
  return p;
}
/* one run until everyone agrees: picks[t][i] is the agent whom agent i copies in round t + 1 */
export function run(net, start, seed) {
  const r = random(seed), S = [start], X = [value(net, start)], picks = []; let s = start;
  while (s !== 0 && s !== ALL) { const pick = net.nb.map(q => q[Math.floor(r() * q.length)]); let n = 0; for (let i = 0; i < N; i++) if (bit(s, pick[i])) n |= 1 << i; picks.push(pick); S.push(n); X.push(value(net, n)); s = n; }
  return { S, X, picks, T: picks.length };
}
/* E[T] from every start: solve (I - Q) t = 1 over the starts in which the agents do not all agree */
export function meanTime(net) {
  const m = ALL - 1, A = [];
  for (let s = 1; s <= m; s++) {
    let p = new Float64Array([1]); for (let i = 0; i < N; i++) { const c = chance(net, s, i), q = new Float64Array(p.length * 2); for (let k = 0; k < p.length; k++) { q[k] = p[k] * (1 - c); q[k + p.length] = p[k] * c; } p = q; }
    const row = new Float64Array(m + 1); for (let k = 1; k <= m; k++) row[k - 1] = (k === s ? 1 : 0) - p[k]; row[m] = 1; A.push(row);
  }
  for (let c = 0; c < m; c++) {
    let best = c; for (let k = c + 1; k < m; k++) if (Math.abs(A[k][c]) > Math.abs(A[best][c])) best = k; [A[c], A[best]] = [A[best], A[c]];
    for (let k = c + 1; k < m; k++) { const f = A[k][c] / A[c][c]; if (f) for (let q = c; q <= m; q++) A[k][q] -= f * A[c][q]; }
  }
  const t = new Float64Array(ALL + 1); for (let c = m - 1; c >= 0; c--) { let v = A[c][m]; for (let q = c + 1; q < m; q++) v -= A[c][q] * t[q + 1]; t[c + 1] = v / A[c][c]; } return t;
}
/* many runs from one start. Equal steps are drawn once, brighter the more runs take them. `H` is the last round that is drawn. */
export function many(net, start, count, seed, first) {
  const runs = []; for (let k = 0, s = seed; k < count; k++) { runs.push(k || !first ? run(net, start, s = following(s)) : first); }
  const T = runs.map(q => q.T).sort((a, b) => a - b), H = Math.max(6, T[Math.ceil(0.97 * count) - 1]), av = new Float64Array(H + 1), up = new Float64Array(H + 1), down = new Float64Array(H + 1), seen = new Map(), ends = new Float64Array(T[count - 1] + 1);
  for (const q of runs) {
    const top = q.X[q.T] > 0; ends[q.T]++; for (let t = 0; t <= H; t++) { av[t] += q.X[Math.min(t, q.T)] / count; if (q.T <= t) (top ? up : down)[t]++; }
    for (let t = 0; t < Math.min(H, q.T); t++) { const id = t * 4096 + q.X[t] * 64 + q.X[t + 1]; seen.set(id, (seen.get(id) || 0) + 1); }
  }
  return { count, H, av, up, down, ends, longest: T[count - 1], won: runs.filter(q => q.X[q.T] > 0).length, time: T.reduce((a, b) => a + b, 0) / count, steps: [...seen].map(([id, c]) => [Math.floor(id / 4096), Math.floor(id % 4096 / 64), id % 64, c / count]).sort((a, b) => a[0] - b[0]) };
}
