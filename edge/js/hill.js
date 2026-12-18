// The martingale. Steps go to the right and the value of f goes up, seen straight on, so a level line looks level.
// The chance of each final value stands out of the chart towards the reader. The gold line is X, the average of those chances.
import { mix } from '../../lib/stage.js';
import { M, V } from './math.js';
import { COLOURS, INK, phase, ramp } from './graph.js';

const H = 7.9, LEFT = 2, GAP = 4.4, SAND = '#e9dfc2', lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const out = (x, y, z) => [x - 0.66 * z, y - 0.3 * z, 0.4 * z];
export const nice = (span, n) => { const r = span / n, q = 10 ** Math.floor(Math.log10(r)), m = r / q; return Math.max(1, (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * q); };
/* How far chances are drawn out. Flat distributions are drawn larger, so the first hill and the last spike both fit. */
const reach = d => { let top = 0; for (const z of d) top = Math.max(top, z); return 2.9 / top ** 0.5; };

export class HillScene {
  constructor() { this.lo = null; this.many = 0; this.seen = null; this.hue = null; }
  draw(g, o) {
    const px = Math.max(60, g.H - g.pad.top) / (H + 1.7), right = (o.palette ? 94 : o.word ? 72 : 12) / px, W = clamp(g.W / px - LEFT - right, 7, 26);
    const { t, p, bits, D, O, m, other, dt } = o, { i, u, ask, decide, glide } = phase(t), k = g.still ? 1 : 1 - Math.exp(-dt * 5);
    // the range of values worth showing
    let lo = Math.min(...m, ...other.slice(1)), hi = Math.max(...m, ...other.slice(1)); for (const d of o.many ? [D[0]] : D) for (let v = 0; v < V; v++) if (d[v] > 6e-3) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    if (o.many && o.crowd) { o.crowd.ends.forEach((s, v) => { if (s > 0) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }); if (o.crowd.high !== undefined) { lo = Math.min(lo, o.crowd.low); hi = Math.max(hi, o.crowd.high); } } lo -= 0.6; hi += 0.6; if (o.palette) { lo = 0; hi -= 0.15; } else if (hi - lo < 3.6) { const c = (hi + lo) / 2; lo = c - 1.8; hi = c + 1.8; } if (lo < -0.6) { hi -= lo + 0.6; lo = -0.6; }
    if (this.lo === null || g.still) { this.lo = lo; this.hi = hi; } this.lo += (lo - this.lo) * k; this.hi += (hi - this.hi) * k; this.many += ((o.many ? 1 : 0) - this.many) * k; if (this.hue === null || g.still) this.hue = o.palette ? 1 : 0; this.hue += ((o.palette ? 1 : 0) - this.hue) * k; const hue = this.hue, tint = v => mixInk(SAND, COLOURS[clamp(v - 1, 0, 6)], hue);
    // shapes follow the numbers smoothly when the statistic or p changes
    if (!this.seen || g.still || o.fresh) this.seen = { D: D.map(d => d.slice()), O: O.map(d => d && d.slice()), m: m.slice(), other: other.slice() };
    const S = this.seen, kk = g.still ? 1 : 1 - Math.exp(-dt * 10); for (let j = 0; j <= M; j++) { for (let v = 0; v < V; v++) { S.D[j][v] += (D[j][v] - S.D[j][v]) * kk; if (j) S.O[j][v] += (O[j][v] - S.O[j][v]) * kk; } S.m[j] += (m[j] - S.m[j]) * kk; if (j) S.other[j] += (other[j] - S.other[j]) * kk; }
    const one = 1 - this.many, all = this.many, Y = v => (v - this.lo) / (this.hi - this.lo) * H - H / 2, v0 = Math.max(0, Math.floor(this.lo)), v1 = Math.min(V - 1, Math.ceil(this.hi)), inside = v => v >= this.lo - 0.01 && v <= this.hi + 0.01;
    // the step in question is given more room than the others
    const c = i + glide, gap = GAP * one, unit = W / (M + gap * clamp(M - c, 0, 1)), X = s => (s + gap * clamp(s - c, 0, 1)) * unit - W / 2;

    // ---- the chart ----
    const L = X(0), Rt = X(M); g.quad([L, -H / 2, 0], [Rt, -H / 2, 0], [Rt, H / 2, 0], [L, H / 2, 0], '#8ea3b5', 0.028); const every = nice(this.hi - this.lo, 5); let n = 0;
    for (let v = Math.ceil((this.lo - 0.01) / every) * every + 0; v <= this.hi; v += every, n++) { g.line([L, Y(v), 0], [Rt, Y(v), 0], INK.dim, 0.17, { width: 1 }); g.label('y' + n, [Rt, Y(v), 0], o.palette && v > 0 ? `${v}<span class="dots">${COLOURS.slice(0, v).map(c => `<i style="background:${c}"></i>`).join('')}</span>` : String(v), { color: 'rgba(246,243,236,.66)', x: 0, dx: 12 }); }
    for (; n < 14; n++) g.label('y' + n, [0, 0, 0], '', { alpha: 0 }); g.label('what', [Rt, H / 2, 0], o.word, { color: 'rgba(246,243,236,.66)', x: 1, dy: -14 });
    for (let j = 0; j <= M; j++) g.line([X(j), -H / 2, 0], [X(j), -H / 2 + 0.11, 0], INK.dim, 0.6, { width: 1 });

    // ---- the chromatic number: colours stacked up to X. Up to now the stack follows the path; from here on it is level, the
    // value expected at every later step ----
    const stack = (xa, a, xb, b, al) => { for (let n = 0; n < Math.min(COLOURS.length, Math.ceil(Math.max(a, b) - 1e-9)); n++) { const cuts = [0, 1]; for (const e of [n, n + 1]) { const f = (e - a) / (b - a); if (f > 0 && f < 1) cuts.push(f); } cuts.sort((x, y) => x - y); for (let q = 1; q < cuts.length; q++) { const f0 = cuts[q - 1], f1 = cuts[q], h0 = clamp(lerp(a, b, f0), n, n + 1), h1 = clamp(lerp(a, b, f1), n, n + 1); if (h0 - n < 1e-6 && h1 - n < 1e-6) continue; const x0 = lerp(xa, xb, f0), x1 = lerp(xa, xb, f1); g.quad([x0, Y(n), 0], [x1, Y(n), 0], [x1, Y(h1), 0], [x0, Y(h0), 0], COLOURS[n], al); } } };
    if (hue > 0.01) { const cur = i < M ? lerp(S.m[i], S.m[i + 1], glide) : S.m[M]; if (one > 0.01) { for (let j = 0; j < i; j++) stack(X(j), S.m[j], X(j + 1), S.m[j + 1], 0.2 * hue * one); if (i < M && glide > 0) stack(X(i), S.m[i], X(c), cur, 0.2 * hue * one); if (i < M) stack(X(c), cur, Rt, cur, 0.075 * hue * one); } if (all > 0.01) stack(L, S.m[0], Rt, S.m[0], 0.11 * hue * all); }

    // ---- the distributions left behind, joined into one surface ----
    const top = (x, d, v, f) => out(x, Y(v), d[v] * f), edge = (x, d, f, ink, al, w) => { for (let v = v0; v < v1; v++) if (inside(v) && inside(v + 1) && (d[v] > 1e-4 || d[v + 1] > 1e-4)) g.line(top(x, d, v, f), top(x, d, v + 1, f), ink, al, { width: w }); };
    const join = (xa, a, fa, xb, b, fb, al) => { for (let v = v0; v < v1; v++) { if (!inside(v) || !inside(v + 1)) continue; const A = top(xa, a, v, fa), B = top(xa, a, v + 1, fa), C = top(xb, b, v + 1, fb), E = top(xb, b, v, fb), s = q => al * Math.min(1, q[2] / 0.25); g.face(A, B, C, SAND, s(A), s(B), s(C)); g.face(A, C, E, SAND, s(A), s(C), s(E)); } };
    const yes = i < M ? (bits[i] ? S.D[i + 1] : S.O[i + 1]) : null, no = i < M ? (bits[i] ? S.O[i + 1] : S.D[i + 1]) : null, won = i < M && bits[i], share = won ? p : 1 - p, grow = lerp(share, 1, glide), x = X(c), F = S.D.map(reach), now = i < M ? lerp(F[i], F[i + 1], glide) : F[M];
    const few = v1 - v0 < 9, wide = clamp(34 / (v1 - v0), 5, 13), bars = (x2, d, f, ink, al, w) => { for (let v = v0; v <= v1; v++) if (inside(v) && d[v] > 2e-3) g.line(out(x2, Y(v), 0), out(x2, Y(v), d[v] * f), ink === SAND ? tint(v) : ink, al, { width: w, soft: 0.3 }); };
    if (one > 0.01 && few) { for (let j = 0; j < i; j++) bars(X(j), S.D[j], F[j], SAND, one * Math.max(0.1, 0.3 * 0.88 ** (i - j)), 3); if (i < M && glide > 0.01) bars(X(i), S.D[i], F[i], SAND, 0.26 * glide * one, 3); }
    if (one > 0.01 && !few) {
      for (let j = 0; j < i; j++) { edge(X(j), S.D[j], F[j], SAND, one * Math.max(0.07, 0.3 * 0.84 ** (i - j)), 1.3); join(X(j), S.D[j], F[j], X(j + 1), S.D[j + 1], F[j + 1], 0.05 * one); }
      if (i < M && glide > 0.01) { edge(X(i), S.D[i], F[i], SAND, 0.26 * glide * one, 1.3); join(X(i), S.D[i], F[i], x, S.D[i + 1].map((v, q) => lerp(S.D[i][q], v, glide)), now, 0.05 * one * glide); }
    }

    // ---- the path, and at every step the branch that was not taken ----
    const at = (j, v) => [X(j), Y(v), 0], here = i < M ? [x, Y(lerp(S.m[i], S.m[i + 1], glide)), 0] : at(M, S.m[M]);
    g.dashed(at(0, S.m[0]), at(M, S.m[0]), INK.gold, 0.5 * one + 0.2 * all, { width: 1.3, gap: 0.3 });
    for (let j = 0; j < i; j++) { const ink = bits[j] ? INK.no : INK.yes; g.line(at(j, S.m[j]), at(j + 1, S.other[j + 1]), ink, 0.4 * one, { width: 1.4 }); g.dot(at(j + 1, S.other[j + 1]), 2.6, ink, 0.6 * one); }
    for (let j = 0; j < i; j++) { g.line(at(j, S.m[j]), at(j + 1, S.m[j + 1]), INK.gold, one, { width: 4, soft: 0.4 }); g.dot(at(j, S.m[j]), 3, INK.gold, one); } if (i < M && glide > 0) g.line(at(i, S.m[i]), here, INK.gold, one, { width: 4, soft: 0.4 });

    // ---- the distribution now: what a yes would leave and what a no would leave, added together ----
    if (one > 0.01 && i < M) {
      const f = ask * (1 - glide), ya = won ? grow / share : 1 - decide, nb = won ? 1 - decide : grow / share, ay = won ? one : one * (1 - decide), an = won ? one * (1 - decide) : one, shape = S.D[i].map((_, v) => yes[v] * p * ya + no[v] * (1 - p) * nb);
      if (!few) for (let v = v0; v < v1; v++) if (inside(v) && inside(v + 1)) g.quad([x, Y(v), 0], [x, Y(v + 1), 0], top(x, shape, v + 1, now), top(x, shape, v, now), SAND, 0.05 * one);
      for (let v = v0; v <= v1; v++) { if (!inside(v)) continue; const y = Y(v), zb = no[v] * (1 - p) * nb * now, za = yes[v] * p * ya * now, base = tint(v), inkA = mixInk(base, INK.yes, f), inkB = mixInk(base, INK.no, f); if (zb > 0.004) g.line(out(x, y, 0), out(x, y, zb), inkB, 0.95 * an, { width: wide, soft: 0.3 }); if (za > 0.004) g.line(out(x, y, zb), out(x, y, zb + za), inkA, 0.95 * ay, { width: wide, soft: 0.3 }); }
      if (!few) edge(x, shape, now, SAND, 0.6 * one, 1.6);
      let best = v0; for (let v = v0; v <= v1; v++) if (shape[v] > shape[best]) best = v; if (o.word) g.label('most', out(x, Y(best), shape[best] * now), (Math.max(...D[i]) + 1e-9).toFixed(2),   /* the number is exact; only the bar eases */ { color: 'rgba(246,243,236,.8)', x: 1, dx: -8, dy: 4, alpha: one * ramp(ask, 0.3, 1) * (1 - decide) });
    }
    if (one > 0.01 && i === M) { const v = Math.round(S.m[M]), z = S.D[M][v] * F[M], end = mixInk(INK.gold, COLOURS[clamp(v - 1, 0, 6)], hue); g.line(out(x, Y(v), 0), out(x, Y(v), z), end, one, { width: wide, soft: 0.3 }); g.ball(out(x, Y(v), z), wide / 2 + 1, end, one); g.dot(out(x, Y(v), 0), 60, INK.gold, 0.4 * one, 1); }

    // ---- the two possible next values ----
    if (i < M && ask > 0.01 && one > 0.01) {
      const from = at(i, S.m[i]), yv = bits[i] ? S.m[i + 1] : S.other[i + 1], nv = bits[i] ? S.other[i + 1] : S.m[i + 1], push = Math.max(0, 24 - (Y(yv) - Y(nv)) * px) / 2;
      for (const [val, ink, w, word, hit, dy] of [[nv, INK.no, 1 - p, 'no', !won, push], [yv, INK.yes, p, 'yes', won, -push]]) { const exact = hit ? m[i + 1] : other[i + 1]; const part = Math.max(0, 0.075 - (Y(yv) - Y(nv)) / 2) * (word === 'yes' ? 1 : -1), end = at(i + 1, val), al = one * ask * (hit ? 1 - glide : 1 - 0.6 * decide), tip = mix(from, end, ask); end[1] += part; tip[1] += part; g.line([from[0], from[1] + part, 0], tip, ink, al, { width: 2 + 8 * w * (1 - 0.85 * decide), soft: 0.45 }); g.ball(tip, 5, ink, al); g.label(word, end, `${((word === 'yes' ? o.ones : o.zeros) || [])[i + 1] || ''}&emsp;${exact.toFixed(2)}`, { color: ink, alpha: one * ramp(ask, 0.5, 1) * (1 - decide), x: 1, dx: -4, dy: dy + (word === 'yes' ? -15 : 15) }); }
    }
    if (one > 0.01) g.ball(here, 7, INK.gold, one);

    // ---- many graphs at once ----
    if (all > 0.01 && o.crowd) {
      const { steps, av, ends } = o.crowd, end = Math.min(M, i + glide), done = ramp(t, M - 1.5, M);
      for (const [j, a, b, share2] of steps) { if (j >= end) break; const f = Math.min(1, end - j), y0 = Y(a), y1 = Y(lerp(a, b, f)); if (Math.max(y0, y1) < H / 2 + 0.05 && Math.min(y0, y1) > -H / 2 - 0.05) g.line([X(j), y0, 0], [X(j + f), y1, 0], SAND, all * Math.min(0.85, 0.07 + 1.5 * share2), { width: 1.3 }); }
      bars(X(0), S.D[0], F[0], SAND, 0.8 * all, wide); if (done > 0.01) bars(X(M), ends, F[0] * done, SAND, 0.8 * all, wide); if (!few) { edge(X(0), S.D[0], F[0], INK.line, 0.8 * all, 1.8); edge(X(M), S.D[0], F[0], INK.line, done * all, 1.8); }
      for (let j = 0; j < end; j++) { const f = Math.min(1, end - j); g.line(at(j, S.m[j]), [X(j + f), Y(lerp(S.m[j], S.m[j + 1], f)), 0], INK.yes, all, { width: 2.4, soft: 0.4 }); }
      for (let j = 0; j < end; j++) { const f = Math.min(1, end - j); g.line(at(j, av[j]), [X(j + f), Y(lerp(av[j], av[j + 1], f)), 0], INK.gold, all, { width: 4.5, soft: 0.3 }); }
    }
    g.label('x0', at(M, S.m[0]), o.x0, o.palette ? { color: INK.gold, x: 1, dx: -8, dy: 15 } : { color: INK.gold, x: 0, dx: 42 });
    return { w: W + LEFT + right, h: H + 1.7, az: 0, el: 0, x: (right - LEFT) / 2, y: 0.1, z: 0 };
  }
}
const toHex = v => Math.round(v * 255).toString(16).padStart(2, '0'), parts = h => [1, 3, 5].map(q => parseInt(h.slice(q, q + 2), 16) / 255);
function mixInk(a, b, t) { if (t < 0.01) return a; const A = parts(a), B = parts(b), s = Math.round(Math.min(1, t) * 24) / 24; return '#' + A.map((v, q) => toHex(lerp(v, B[q], s))).join(''); }
