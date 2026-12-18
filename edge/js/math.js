// Edge exposure on 7 nodes, computed exactly.
// The 21 pairs are numbered node by node at first: 12, 13, 23, 14, 24, 34, ... `setOrder` gives them another order.
// A graph is a 21-bit number with pair 1 as the highest bit, so "the first i pairs are known" is a block of 2^(21 - i) neighbouring numbers.

export const N = 7, M = 21, V = 36;
export const NODEWISE = []; for (let b = 1; b < N; b++) for (let a = 0; a < b; a++) NODEWISE.push([a, b]);
export let PAIRS = NODEWISE;                       // in the order in which they are revealed
let place = NODEWISE.map((_, j) => j);             // place[k]: when pair k of NODEWISE is revealed
export const pairIndex = (a, b) => place[a < b ? b * (b - 1) / 2 + a : a * (a - 1) / 2 + b];
const bitOf = j => 1 << (M - 1 - j), SIZE = 1 << M;
export const TRIPLES = []; for (let c = 2; c < N; c++) for (let b = 1; b < c; b++) for (let a = 0; a < b; a++) TRIPLES.push([a, b, c]);

/* ---------- f(G) for all 2,097,152 graphs ---------- */
const ones = new Uint8Array(SIZE); for (let g = 1; g < SIZE; g++) ones[g] = ones[g >> 1] + (g & 1);
function triangles() {
  const t = new Uint8Array(SIZE), others = [];   // triangles that the lowest pair of g closes with the rest
  for (let k = 0; k < M; k++) { const [a, b] = PAIRS[M - 1 - k]; others.push([0, 1, 2, 3, 4, 5, 6].filter(w => w !== a && w !== b).map(w => bitOf(pairIndex(a, w)) | bitOf(pairIndex(b, w)))); }
  for (let g = 1; g < SIZE; g++) { const low = g & -g, k = 31 - Math.clz32(low), rest = g ^ low, o = others[k]; let n = t[rest]; for (let q = 0; q < 5; q++) if ((rest & o[q]) === o[q]) n++; t[g] = n; }
  return t;
}
/* A graph can be coloured with k colours exactly when it is contained in a complete k-partite graph. So: write k at every
   complete k-partite graph (one for each way to split the nodes into k groups), then pass the smallest k down to subgraphs. */
function chromatic() {
  const c = new Uint8Array(SIZE).fill(N), group = new Array(N).fill(0);
  const split = (v, k) => {
    if (v === N) { let g = 0; for (let j = 0; j < M; j++) if (group[PAIRS[j][0]] !== group[PAIRS[j][1]]) g |= bitOf(j); if (k < c[g]) c[g] = k; return; }
    for (let q = 0; q <= k; q++) { group[v] = q; split(v + 1, Math.max(k, q + 1)); }
  };
  split(0, 0);
  for (let j = 0; j < M; j++) { const b = bitOf(j); for (let g = 0; g < SIZE; g++) if (!(g & b)) { const up = c[g | b]; if (up < c[g]) c[g] = up; } }
  return c;
}
export const F = {
  edges: { name: 'Edges', one: 'edge', many: 'edges', table: ones },
  triangles: { name: 'Triangles', one: 'triangle', many: 'triangles', table: triangles() },
  chromatic: { name: 'Chromatic number', one: 'color', many: 'colors', table: chromatic() },
};

/* Reveal the pairs in another order: order[j] is the pair of NODEWISE that comes at step j. The tables are numbered again. */
const FIRST = { triangles: F.triangles.table, chromatic: F.chromatic.table };
export function setOrder(order) {
  PAIRS = order.map(k => NODEWISE[k]); place = []; order.forEach((k, j) => { place[k] = j; });
  if (order.every((k, j) => k === j)) { for (const f in FIRST) F[f].table = FIRST[f]; return; }
  const [low, mid, high] = [0, 7, 14].map(s => Uint32Array.from({ length: 128 }, (_, x) => { let g = 0; for (let b = 0; b < 7; b++) if (x >> b & 1) g |= bitOf(order[M - 1 - s - b]); return g; }));
  for (const f in FIRST) { const from = FIRST[f], to = new Uint8Array(SIZE); for (let g = 0; g < SIZE; g++) to[g] = from[low[g & 127] | mid[g >> 7 & 127] | high[g >> 14]]; F[f].table = to; }
}

/* ---------- one graph, revealed pair by pair ---------- */
export const prefix = (bits, i) => { let g = 0; for (let j = 0; j < i; j++) if (bits[j]) g |= bitOf(j); return g; };
/* how many ways to finish, sorted by the number of further edges k and the final value v */
function count(table, base, r) { const C = new Float64Array((r + 1) * V), n = 1 << r; for (let s = 0; s < n; s++) C[ones[s] * V + table[base + s]]++; return C; }
/* For each i: `here[i]` the ways to finish once pairs 1..i are known, `other[i]` the same if pair i had gone the other way.
   These are whole numbers and do not depend on p. */
export function expose(table, bits) {
  const here = [], other = []; here[M] = count(table, prefix(bits, M), 0);
  for (let i = M; i > 0; i--) {
    const r = M - i, base = prefix(bits, i) ^ bitOf(i - 1), o = other[i] = count(table, base, r), h = here[i], up = new Float64Array((r + 2) * V), [yes, no] = bits[i - 1] ? [h, o] : [o, h];
    for (let k = 0; k <= r; k++) for (let v = 0; v < V; v++) { up[k * V + v] += no[k * V + v]; up[(k + 1) * V + v] += yes[k * V + v]; }
    here[i - 1] = up;
  }
  return { here, other };
}
/* the chance of each final value, for a given p */
export function distribution(C, p) { const r = C.length / V - 1, d = new Float64Array(V); for (let k = 0; k <= r; k++) { const w = p ** k * (1 - p) ** (r - k); for (let v = 0; v < V; v++) d[v] += C[k * V + v] * w; } return d; }
export const mean = d => { let s = 0; for (let v = 0; v < V; v++) s += v * d[v]; return s; };

/* ---------- X for every history at once, for many graphs ---------- */
export function tree(table, p) {   // node (1 << i) + (first i bits) holds X_i
  const t = new Float32Array(2 * SIZE); for (let g = 0; g < SIZE; g++) t[SIZE + g] = table[g];
  for (let x = SIZE - 1; x > 0; x--) t[x] = (1 - p) * t[2 * x] + p * t[2 * x + 1]; return t;
}
export function pathIn(t, bits) { const out = [t[1]]; let x = 1; for (let i = 0; i < M; i++) { x = 2 * x + (bits[i] ? 1 : 0); out.push(t[x]); } return out; }

/* A colouring of the known part with as few colours as possible, changing as few nodes as it can from one step to the next */
export function colourings(bits) {
  const out = [new Array(N).fill(0)];
  for (let i = 1; i <= M; i++) {
    const g = prefix(bits, i), k = F.chromatic.table[g], last = out[i - 1], adj = Array.from({ length: N }, () => []); for (let j = 0; j < i; j++) if (bits[j]) { const [a, b] = PAIRS[j]; adj[b].push(a); }
    let best = null, cost = Infinity; const c = new Array(N).fill(0);
    const go = (v, used) => { if (used >= cost) return; if (v === N) { best = c.slice(); cost = used; return; } for (let q = 0; q < k; q++) { if (adj[v].some(w => c[w] === q)) continue; c[v] = q; go(v + 1, used + (q === last[v] ? 0 : 1)); } };
    go(0, 0); out.push(best);
  }
  return out;
}
export function attempt(bits, k) {
  const edges = PAIRS.filter((_, j) => bits[j]), c = new Array(N).fill(0); let best = null, least = Infinity;
  const go = (v, used, clash) => { if (clash >= least) return; if (v === N) { best = c.slice(); least = clash; return; } for (let q = 0; q < Math.min(k, used + 1); q++) { c[v] = q; go(v + 1, Math.max(used, q + 1), clash + edges.filter(([a, b]) => b === v && c[a] === q).length); } };
  go(0, 0, 0); return { colour: best, clashes: least };
}
export function random(seed) { let a = seed | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
