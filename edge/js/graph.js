// The random graph. Five nodes lie on a ring, node 6 above them and node 7 below.
// Three views: the numbered pairs (for the definition), one graph being coloured (for the example), and the graph
// revealed one pair at a time.
import { mix, ease, rgb } from '../../lib/stage.js';
import { PAIRS, TRIPLES, M, N, pairIndex } from './math.js';

export const INK = { yes: '#6fd0c6', no: '#f2765a', gold: '#eac77d', line: '#f6efdc', dim: '#aab396' };
export const COLOURS = ['#8fc1ee', '#f3b562', '#b9a0ee', '#9bd07c', '#ef8fb4', '#f6f3ec', '#8f9b8b'];   // the 1st, 2nd, 3rd ... colour
const R = 3.1, POS = [0, 2, 4, 1, 3].map(k => { const a = Math.PI / 2 + k * 2 * Math.PI / 5; return [R * Math.cos(a), 0, -R * Math.sin(a)]; }).concat([[0, 3.3, 0], [0, -3.3, 0]]);
export const ramp = (u, a, b) => ease((u - a) / (b - a));
/* one step: the question, the answer, then the move to the next value */
export const phase = t => { const i = Math.min(M, Math.floor(t + 1e-9)), u = Math.max(0, t - i); return { i, u, ask: i < M ? ramp(u, 0.04, 0.26) : 0, decide: i < M ? ramp(u, 0.5, 0.64) : 0, glide: i < M ? ramp(u, 0.6, 0.97) : 0 }; };
const PLAIN = rgb('#f1ead6'), PALETTE = COLOURS.map(rgb), LINE = rgb(INK.line);

export class GraphScene {
  constructor() { this.since = 9; this.spin = 0; this.w = { edges: 0, triangles: 0, chromatic: 0 }; this.v = { pairs: 0, colour: 0, run: 0 }; this.ink = null; this.pop = new Array(N).fill(0); this.clock = 0; }
  draw(g, o) {
    const { t, bits, p, kind, dt, view = 'run' } = o, { i, u, ask, decide } = phase(t), k = g.still || this.first === undefined ? 1 : 1 - Math.exp(-dt * 5); this.first = false; this.clock += dt;
    for (const f in this.w) this.w[f] += ((kind === f ? 1 : 0) - this.w[f]) * k; for (const f in this.v) this.v[f] += ((view === f ? 1 : 0) - this.v[f]) * k; this.spin += g.still ? 0 : dt * 0.11;
    const a = this.spin, c = Math.cos(a), s = Math.sin(a), P = POS.map(([x, y, z]) => [x * c + z * s, y, -x * s + z * c]), W = this.w, { pairs, run } = this.v; let { colour } = this.v; const hue = Math.max(colour, run * W.chromatic), pulse = 0.5 + 0.5 * Math.sin(this.clock * 9);
    const on = j => (j < i ? +bits[j] : j === i && bits[j] ? decide : 0);

    // ---- node colours; a node that has just changed colour swells for a moment ----
    const target = o.colour; if (!this.ink || g.still) { this.ink = target.map(q => PALETTE[q].slice()); this.last = target.slice(); }
    this.since = g.still ? 9 : this.since + dt; for (let n = 0; n < N; n++) { if (this.last[n] !== target[n]) { this.pop[n] = 1; this.last[n] = target[n]; this.since = 0; } this.pop[n] *= Math.exp(-dt * 3.2); for (let q = 0; q < 3; q++) this.ink[n][q] += (PALETTE[target[n]][q] - this.ink[n][q]) * (1 - Math.exp(-dt * 9)); }
    const ink = P.map((_, n) => mix(PLAIN, this.ink[n], hue)), rope = (x, y, alpha, width, soft) => { const m = mix(P[x], P[y], 0.5); g.line(P[x], m, mix(LINE, this.ink[x], hue * 0.85), alpha, { width, soft }); g.line(m, P[y], mix(LINE, this.ink[y], hue * 0.85), alpha, { width, soft }); };

    // ---- the definition: every pair has a number, in some order ----
    if (pairs > 0.01) {
      const turn = o.pair || { j: Math.floor(this.clock * 0.55 % (M + 2)), f: this.clock * 0.55 % 1 }, j = turn.j, f = turn.f; for (let q = 0; q < M; q++) { const [x, y] = PAIRS[q]; g.dashed(P[x], P[y], INK.dim, 0.36 * pairs, { width: 1.1, gap: 0.3 }); }
      if (j < M) { const [x, y] = PAIRS[j], al = Math.min(1, 6 * f, 6 * (1 - f)) * pairs; g.line(P[x], P[y], INK.gold, 0.9 * al, { width: 3 }); g.label('j', mix(P[x], P[y], 0.5), o.pairName(j + 1), { color: INK.gold, alpha: al, dy: -18 }); }
    }

    // ---- the example: the whole graph, with this many colours ----
    if (colour > 0.01) for (let j = 0; j < M; j++) if (bits[j]) {
      const [x, y] = PAIRS[j], red = ramp(this.since, 0.3, 0.55), clash = target[x] === target[y] ? red : 0; rope(x, y, (0.8 - 0.55 * clash) * colour, 2.8, 0.5); if (clash > 0.01) { const colour0 = colour; colour *= clash; g.line(P[x], P[y], INK.no, (0.55 + 0.45 * pulse) * colour, { width: 4.4, soft: 0.5 }); g.line(P[x], P[y], INK.no, 0.35 * pulse * colour, { width: 12 }); colour = colour0; }
    }

    if (run > 0.01) {
      // ---- pairs nobody has asked about yet ----
      for (let j = i; j < M; j++) { const [x, y] = PAIRS[j], f = j === i ? 1 - ask : 1; g.dashed(P[x], P[y], INK.dim, 0.34 * f * run, { width: 1.1, gap: 0.3 }); }
      // ---- triangles ----
      if (W.triangles > 0.01) for (const [x, y, z] of TRIPLES) {
        const e = [pairIndex(x, y), pairIndex(x, z), pairIndex(y, z)], full = Math.min(...e.map(on)), dead = e.some(j => j < i && !bits[j]);
        if (full > 0.01) { const last = Math.max(...e), fresh = last === i ? 1 - ramp(u, 0.7, 1) : last === i - 1 ? Math.max(0, 1 - ramp(u, 0, 0.3)) * 0.4 : 0; g.face(P[x], P[y], P[z], INK.yes, (0.12 + 0.3 * fresh) * full * W.triangles * run); }
        else if (!dead && e.includes(i) && i < M) { const chance = p ** e.filter(j => j > i).length; g.face(P[x], P[y], P[z], INK.gold, (0.07 + 0.15 * chance) * ask * (1 - decide) * W.triangles * run); }
      }
      // ---- the edges so far ----
      for (let j = 0; j <= Math.min(i, M - 1); j++) if (bits[j]) {
        const [x, y] = PAIRS[j], v = on(j) * run; if (v < 0.01) continue; const fresh = j === i ? 1 - ramp(u, 0.75, 1) : 0, plain = 1 - W.chromatic; rope(x, y, 0.88 * v, 2.9 + 2 * fresh, 0.5); if (fresh && plain > 0.01) { g.line(P[x], P[y], INK.yes, 0.7 * fresh * v * plain, { width: 5 }); g.line(P[x], P[y], INK.yes, 0.5 * fresh * v * plain, { width: 9 }); }
        // a new edge between two equal colours: the clash is shown before the colours change
        if (j === i && W.chromatic > 0.01 && target[x] === target[y]) { const al = v * W.chromatic * (1 - ramp(u, 0.74, 0.86)); g.line(P[x], P[y], INK.no, 0.95 * al, { width: 5, soft: 0.5 }); g.line(P[x], P[y], INK.no, 0.5 * al, { width: 14 }); }
      }
      // ---- the pair in question ----
      if (i < M && ask > 0.01) {
        const [x, y] = PAIRS[i], mid = mix(P[x], P[y], 0.5), yes = bits[i];
        if (decide < 0.99) { const q = (1 - decide) * run; g.line(P[x], P[y], INK.gold, (0.5 + 0.4 * pulse) * ask * q, { width: 3 }); for (let n = 0; n < 2; n++) { const f = ((u * 2.6 + n / 2) % 1); g.dot(mix(P[x], P[y], f), 15, INK.gold, 0.7 * ask * q * Math.sin(Math.PI * f), 1); } }
        if (!yes && decide > 0.01) { const f = decide, al = (1 - ramp(u, 0.66, 0.95)) * run; g.line(P[x], mix(P[x], mid, 1 - f), INK.no, al, { width: 2.6 }); g.line(P[y], mix(P[y], mid, 1 - f), INK.no, al, { width: 2.6 }); }
        const al = (decide < 0.5 ? ask : 1 - ramp(u, 0.86, 1)) * run; g.label('q', mid, decide < 0.5 ? (o.asks || [])[i + 1] || '?' : ((yes ? o.ones : o.zeros) || [])[i + 1] || '', { color: decide < 0.5 ? INK.gold : yes ? INK.yes : INK.no, alpha: al, dy: -15 });
      }
    }

    // ---- nodes ----
    for (let n = 0; n < N; n++) {
      const asked = run > 0.01 && i < M && PAIRS[i].includes(n) ? ask * (1 - decide) * run : 0, big = this.pop[n] * hue; g.dot(P[n], 46 + 26 * asked + 46 * big + 10 * hue, asked > 0.02 ? mix(rgb(INK.gold), ink[n], hue * 0.5) : ink[n], 0.2 + 0.3 * asked + 0.4 * big + 0.12 * hue, 1); g.dot(P[n], 12.5 + 2 * hue + 7 * big, ink[n], 1);
      g.label('n' + n, P[n], String(n + 1), { color: '#1b2016' });
    }
    return { w: 8.6, h: 8.4, az: 0.2, el: 0.3 };
  }
}
