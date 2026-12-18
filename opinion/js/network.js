// The social network. Every agent has d_i dots, one for each of its neighbors (itself included), in the color of its action.
// The dots lie on the links, beside their agent, so the number of teal dots is X = the sum of d_i A^i.
// The definition view has no dots: there one agent at a time chooses, and a ring is the action it has chosen for the next time.
import { add, cross, ease, mix, mul, rgb, unit } from '../../lib/stage.js';
import { N, bit } from './math.js';

export const INK = { one: '#6fd0c6', zero: '#f2765a', gold: '#eac77d', line: '#f6efdc', dim: '#aab396' };
const R = 3.1, POS = [0, 1, 2, 3, 4].map(k => { const a = Math.PI / 2 - k * 2 * Math.PI / 5; return [R * Math.cos(a), 0, -R * Math.sin(a)]; }).concat([[0, 3.3, 0], [0, -3.3, 0]]), NEAR = 0.72, BACK = '#151a12';
export const SHOW = 3.8;   // seconds for one agent in the definition view
export const ramp = (u, a, b) => ease((u - a) / (b - a));
/* one round: what could happen, then every agent chooses a neighbor, then the actions and X change */
export const phase = (t, T) => { const i = Math.min(T, Math.floor(t + 1e-9)), u = Math.max(0, t - i), on = i < T; return { i, u, open: on ? ramp(u, 0.04, 0.26) : 0, send: on ? ramp(u, 0.46, 0.72) : 0, glide: on ? ramp(u, 0.74, 0.97) : 0, turned: on && u > 0.72 }; };
const ONE = rgb(INK.one), ZERO = rgb(INK.zero);

export class NetworkScene {
  constructor() { this.spin = 0; this.clock = 0; this.v = { definition: 0, proof: 0, run: 0, agree: 0 }; this.ink = null; this.own = new Float64Array(N); this.pop = new Float32Array(N); this.home = 1; this.ring = new Float32Array(N); this.rink = Array.from({ length: N }, () => ZERO); }
  draw(g, o) {
    const { net, dt, view } = o, first = !this.ink, k = g.still || first ? 1 : 1 - Math.exp(-dt * 5); this.clock = g.still ? o.clock || 0 : this.clock + dt; this.spin += g.still ? 0 : dt * 0.1;
    for (const f in this.v) this.v[f] += ((view === f ? 1 : 0) - this.v[f]) * k; const V = this.v, play = o.ph && view === 'run' ? o.ph : { i: 0, u: 0, open: 0, send: 0, glide: 0, turned: false };
    const a = this.spin, c = Math.cos(a), s = Math.sin(a), P = POS.map(([x, y, z]) => [x * c + z * s, y, -x * s + z * c]), M4 = g.cam.matrixWorld.elements, right = [M4[0], M4[1], M4[2]], up = [M4[4], M4[5], M4[6]], eye = [M4[8], M4[9], M4[10]], dot3 = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
    // an agent's own dot lies where its links leave the most room on the screen
    const angle = (n, j) => { const w = add(P[j], P[n], -1); return Math.atan2(dot3(w, up), dot3(w, right)); }, snap = g.still || (this.seen = (this.seen || 0) + 1) < 4, away = P.map((p, n) => {
      const q = net.nb[n].slice(1).map(j => angle(n, j)).sort((x, y) => x - y); let wide = -1, to = 0; q.forEach((x, z) => { const gap = (z + 1 < q.length ? q[z + 1] : q[0] + 2 * Math.PI) - x; if (gap > wide + 1e-6) { wide = gap; to = x + gap / 2; } });
      const turn = Math.atan2(Math.sin(to - this.own[n]), Math.cos(to - this.own[n])); this.own[n] += turn * (snap ? 1 : 1 - Math.exp(-dt * 2.5)); return add(add(p, right, NEAR * Math.cos(this.own[n])), up, NEAR * Math.sin(this.own[n]));
    });

    // ---- the definition: agent `who` chooses among its neighbors. All agents choose from the actions A of the time before,
    //      so a disc keeps its color until the round is complete (D.k === N), and a ring holds the action that was chosen (D.B) ----
    const D = view === 'definition' ? o.demo : null, f = D ? D.f : 0, who = D && D.k >= 0 && D.k < N ? D.k : -1, from = who < 0 ? -1 : D.pick[who], lit = who < 0 ? 0 : ramp(f, 0.03, 0.14) * (1 - ramp(f, 0.9, 0.99)) * V.definition, sent = ramp(f, 0.46, 0.66);
    const state = n => bit(D ? (D.k === N && f > 0.3 ? D.B : D.A) : o.state, n);
    for (let n = 0; n < N; n++) { const on = D && D.k >= 0 && (n < D.k || n === D.k && f > 0.66) ? (D.k === N ? 1 - ramp(f, 0.3, 0.42) : 1) : 0; this.ring[n] = g.still ? on : this.ring[n] + (on - this.ring[n]) * (1 - Math.exp(-dt * 9)); if (D && D.k >= 0) this.rink[n] = bit(D.B, n) ? ONE : ZERO; }

    // ---- colors: an agent that has just changed swells for a moment ----
    if (first || g.still) { this.ink = P.map((_, n) => (state(n) ? ONE : ZERO).slice()); this.last = P.map((_, n) => state(n)); }
    for (let n = 0; n < N; n++) { const q = state(n), to = q ? ONE : ZERO; if (this.last[n] !== q) { this.last[n] = q; this.pop[n] = 1; } this.pop[n] *= Math.exp(-dt * 3.2); for (let e = 0; e < 3; e++) this.ink[n][e] += (to[e] - this.ink[n][e]) * (1 - Math.exp(-dt * 10)); }
    const ink = this.ink;
    this.home += ((o.home ?? 1) - this.home) * (g.still ? 1 : 1 - Math.exp(-dt * 2.4)); const h = this.home;

    // ---- links, half in the color of each end ----
    const quiet = 1 - 0.55 * Math.max(lit, play.send * (1 - ramp(play.u, 0.84, 1)));
    for (const [x, y] of net.edges) { const m = mix(P[x], P[y], 0.5); g.line(P[x], m, ink[x], 0.42 * quiet, { width: 2, soft: 0.5 }); g.line(m, P[y], ink[y], 0.42 * quiet, { width: 2, soft: 0.5 }); }
    for (let n = 0; n < N; n++) g.line(P[n], away[n], ink[n], 0.42 * quiet, { width: 2, soft: 0.5 });

    // ---- the dots ----
    const shown = 1 - V.definition, dot = (p, n, al = shown) => { const on = (ink[n][2] - ZERO[2]) / (ONE[2] - ZERO[2]), big = this.pop[n]; g.dot(p, 17 + 12 * big, ink[n], (0.12 + 0.4 * on + 0.3 * big) * al, 1); g.dot(p, 3 + 1.7 * on + 1.5 * big, ink[n], (0.6 + 0.4 * on) * al); };
    for (const [x, y] of net.edges) for (const [own, other] of [[x, y], [y, x]]) {
      const way = unit(add(P[other], P[own], -1)), L = Math.hypot(...add(P[other], P[own], -1)), at = NEAR + (L - 2 * NEAR) * (1 - h), side = unit(cross(way, eye)); dot(add(add(P[own], way, at), side, 0.3 * Math.sin(Math.PI * h)), own);
    }
    for (let n = 0; n < N; n++) dot(away[n], n);

    // ---- what could happen: light runs along every link ----
    const maybe = play.open * (1 - play.send) * V.run;
    if (maybe > 0.01) for (const [x, y] of net.edges) for (const [p, q, z] of [[x, y, 0], [y, x, 0.5]]) { const w = (this.clock * 0.55 + z + x * 0.21) % 1; g.dot(mix(P[p], P[q], w), 13, INK.gold, 0.6 * maybe * Math.sin(Math.PI * w), 1); }

    // ---- what does happen: the action of the chosen neighbor travels to the agent ----
    const travel = (j, i, w, al, one) => {
      const shift = mul(unit(cross(add(P[i], P[j], -1), eye)), 0.1), A = j === i ? away[i] : add(P[j], shift), B = j === i ? P[i] : add(P[i], shift), q = mix(A, B, w), col = one ? ONE : ZERO;
      g.line(A, q, col, 0.85 * al, { width: 3.4, soft: 0.4 }); if (w < 0.995) g.ball(q, 6.5, col, al);
    };
    if (view === 'run' && play.send > 0.001 && o.pick) { const al = 1 - ramp(play.u, 0.82, 1); for (let i = 0; i < N; i++) travel(o.pick[i], i, play.send, al, bit(o.from, o.pick[i])); }
    if (lit > 0.01) {
      const beside = j => { const w = j === who ? this.own[who] : angle(who, j) + Math.PI / 2, up1 = j !== who && Math.sin(w) < 0 ? -1 : 1; return { dx: 17 * Math.cos(w) * up1, dy: -17 * Math.sin(w) * up1 }; };
      for (const j of net.nb[who]) { const q = j === who ? away[who] : P[j]; g.line(P[who], q, INK.gold, 0.75 * lit, { width: 2.6 }); g.label('f' + j, mix(P[who], q, j === who ? 1 : 0.52), o.share(net.d[who]), { color: INK.gold, alpha: lit, ...beside(j) }); }
      if (sent > 0.001) travel(from, who, sent, lit, bit(D.A, from)); g.dot(P[who], 74, INK.gold, 0.4 * lit, 1);
    }

    // ---- the agents ----
    for (let n = 0; n < N; n++) { const big = this.pop[n]; g.dot(P[n], 52 + 40 * big, ink[n], 0.3 + 0.35 * big, 1); const ra = this.ring[n] * V.definition; if (ra > 0.01) { g.dot(P[n], 22, this.rink[n], ra); g.dot(P[n], 18, BACK, ra); } g.dot(P[n], 13.5 + 5 * big, ink[n], 1); g.label('n' + n, P[n], String(n + 1), { color: '#1b2016' }); }
    return { w: 9.2, h: 9, az: 0.2, el: 0.3 };
  }
}
