// The martingale. Rounds go to the right and X goes up, from 0 to the sum of d_i.
// In every round the probability of each next value is a bar that lies to the left of the next time. The dashed gold line is their average.
import { INK, ramp } from './network.js';

const H = 7.9, LEFT = 1.5, GAP = 3.6, BAND = 0.8, SAND = '#e9dfc2', lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), out = (x, y, z) => [x - z, y, 0];
export const nice = (span, n) => { const r = span / n, q = 10 ** Math.floor(Math.log10(r)), m = r / q; return Math.max(1, (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * q); };

export class ChartScene {
  constructor() { this.all = 0; }
  draw(g, o) {
    const { net, run, ahead, ph, many, crowd, dt } = o, D = net.D, free = Math.max(120, g.H - g.pad.top), over = many ? BAND * crowd.up[crowd.H] / crowd.count + 0.3 : 0.4, under = many ? BAND * crowd.down[crowd.H] / crowd.count : 0.45, px = (free - 32) / (H + over + under),   // 32 pixels for the times below
       right = (o.plain ? 14 : many ? 104 : 62) / px, W = clamp(g.W / px - LEFT - right, 6, 60), { i, u, open, send, glide } = ph;
    this.all += ((many ? 1 : 0) - this.all) * (g.still ? 1 : 1 - Math.exp(-dt * 6)); const all = many ? Math.max(0.02, this.all) : 0, one = many ? 0 : 1 - this.all, n = many ? crowd.H : Math.max(6, run.T), c = i + glide, gap = many ? 0 : GAP, unit = W / (n + gap * clamp(n - c, 0, 1));
    const X = s => (s + gap * clamp(s - c, 0, 1)) * unit - W / 2, Y = v => v / D * H - H / 2, at = (s, v) => [X(s), Y(v), 0], L = X(0), Rt = X(n);

    // ---- the chart: everyone at 1 above, everyone at 0 below ----
    g.quad([L, -H / 2, 0], [Rt, -H / 2, 0], [Rt, H / 2, 0], [L, H / 2, 0], '#8ea3b5', 0.028); g.line([L, H / 2, 0], [Rt, H / 2, 0], INK.one, 0.55, { width: 1.6 }); g.line([L, -H / 2, 0], [Rt, -H / 2, 0], INK.zero, 0.55, { width: 1.6 });
    const every = nice(D, 5), step = nice(n, 8); let k = 0; for (let v = 0; v <= D; v += every) { if (v && D - v < every * 0.6) continue; if (v) g.line([L, Y(v), 0], [Rt, Y(v), 0], INK.dim, 0.14, { width: 1 }); g.label('y' + k++, [Rt, Y(v), 0], String(v), { color: v ? 'rgba(246,243,236,.6)' : INK.zero, x: 0, dx: 12 }); } g.label('top', [Rt, H / 2, 0], String(D), { color: INK.one, x: 0, dx: 12 });
    if (!o.plain) { g.label('all1', [L, H / 2, 0], o.names.all1, { color: INK.one, x: 0, dx: 8, dy: 13, alpha: 0.9 }); g.label('all0', [L, -H / 2, 0], o.names.all0, { color: INK.zero, x: 0, dx: 8, dy: -13, alpha: 0.9 }); g.label('tname', [Rt, -H / 2, 0], o.names.t, { color: 'rgba(246,243,236,.6)', x: 0, dx: 12, dy: 17 + (many ? BAND * crowd.down[n] / crowd.count * px : 0) }); }
    for (; k < 12; k++) g.label('y' + k, [0, 0, 0], '', { alpha: 0 }); for (let s = 0; s <= n; s++) g.line([X(s), -H / 2, 0], [X(s), -H / 2 - 0.1, 0], INK.dim, 0.7, { width: 1 }); for (let q = 0; q < 14; q++) { const s = q * step; g.label('t' + q, [X(Math.min(s, n)), -H / 2, 0], s <= n ? String(s) : '', { alpha: s <= n ? 1 : 0, color: 'rgba(246,243,236,.5)', dy: 17 + (many ? BAND * crowd.down[n] / crowd.count * px : 0) }); }
    g.dashed(at(0, run.X[0]), at(n, run.X[0]), INK.gold, 0.3, { width: 1.2, gap: 0.3 }); g.label('x0', at(n, run.X[0]), o.x0, { color: INK.gold, x: 0, dx: 36 });

    if (one > 0.01) {
      // ---- the rounds behind us, each with the values it could have led to ----
      const fan = (s, al, f = 1, flat = true) => { const p = ahead[s]; let top = 0; for (const z of p) top = Math.max(top, z); for (let v = 0; v <= D; v++) if (p[v] > 1e-4 && (flat || v !== run.X[s])) { const A = at(s, run.X[s]), B = at(s + 1, v), z = al * Math.min(1, (p[v] / top) ** 0.6); g.line(A, [lerp(A[0], B[0], f), lerp(A[1], B[1], f), 0], v > run.X[s] ? INK.one : v < run.X[s] ? INK.zero : SAND, z, { width: 1.2 }); } };
      for (let s = 0; s < i; s++) fan(s, 0.2 * one * Math.max(0.35, 0.86 ** (i - s))); if (i < run.T && open > 0) fan(i, one * open * lerp(0.75, 0.2, Math.max(send * 0.6, glide)), open, false);
      for (let s = 0; s < i; s++) { g.line(at(s, run.X[s]), at(s + 1, run.X[s + 1]), INK.gold, one, { width: 4, soft: 0.4 }); g.dot(at(s, run.X[s]), 3.2, INK.gold, one); }

      // ---- the round in question ----
      if (i < run.T && open > 0.01) {
        const p = ahead[i], x = X(i + 1), now = run.X[i], next = run.X[i + 1]; let top = 0; for (const z of p) top = Math.max(top, z); const reach = 2.2 / top ** 0.5 * open, wide = clamp(0.6 * H * px / D, 3, 13);
        for (let v = 0; v <= D; v++) if (p[v] > 1e-4) { const hit = v === next, al = one * (hit ? 1 - ramp(u, 0.93, 1) : (1 - 0.7 * send) * (1 - glide)), ink = v > now ? INK.one : v < now ? INK.zero : SAND; g.line(out(x, Y(v), 0), out(x, Y(v), Math.max(0.03, p[v] * reach)), hit && send > 0.9 ? INK.gold : ink, 0.95 * al, { width: wide, soft: 0.3 }); }
        const most = p.indexOf(top); if (!o.plain) g.label('most', out(x, Y(most), top * reach), top < 0.0095 ? (top + 1e-9).toFixed(3) : (top + 1e-9).toFixed(2), { color: 'rgba(246,243,236,.8)', x: 1, dx: -7, alpha: one * open * (1 - send) });
        g.dashed(at(i, now), [lerp(X(i), x, open), Y(now), 0], INK.gold, 0.95 * one * (1 - glide), { width: 2.2, gap: 0.24 }); g.ball([x, Y(now), 0], 4.6, INK.gold, one * ramp(open, 0.7, 1) * (1 - glide));
        if (glide > 0) g.line(at(i, now), [X(c), Y(lerp(now, next, glide)), 0], INK.gold, one, { width: 4, soft: 0.4 });
      }
      const here = i < run.T ? [X(c), Y(lerp(run.X[i], run.X[i + 1], glide)), 0] : at(run.T, run.X[run.T]); if (i === run.T) g.dot(here, 60, INK.gold, 0.4 * one, 1); g.ball(here, 7, INK.gold, one);
    }

    // ---- many runs: the two edges get thicker as more runs end there ----
    if (all > 0.01) {
      const end = Math.min(n, i + u); for (const [s, a, b, w] of crowd.steps) { if (s >= end) break; const f = Math.min(1, end - s); g.line([X(s), Y(a), 0], [X(s + f), Y(lerp(a, b, f)), 0], SAND, all * Math.min(0.85, 0.06 + 1.5 * w), { width: 1.3 }); }
      for (let s = 0; s < end; s++) { const f = Math.min(1, end - s), b = s + 1; for (const [m, v, ink, dir] of [[crowd.up, D, INK.one, 1], [crowd.down, 0, INK.zero, -1]]) { const z = q => BAND * m[q] / crowd.count, y = Y(v); g.quad([X(s), y, 0], [X(s + f), y, 0], [X(s + f), y + dir * lerp(z(s), z(b), f), 0], [X(s), y + dir * z(s), 0], ink, 0.75 * all); } g.line(at(s, crowd.av[s]), [X(s + f), Y(lerp(crowd.av[s], crowd.av[b], f)), 0], INK.gold, all, { width: 4.5, soft: 0.3 }); }
      const q = Math.min(n - 1, Math.floor(end + 1e-6)), w = Math.min(1, end - q), done = [crowd.up, crowd.down].map(m => Math.round(lerp(m[q], m[q + 1], w))); g.label('won', [Rt, H / 2, 0], `${done[0]} runs`, { color: INK.one, x: 0, dx: 38, alpha: all }); g.label('lost', [Rt, -H / 2, 0], `${done[1]} runs`, { color: INK.zero, x: 0, dx: 38, alpha: all });
    }
    return { w: W + LEFT + right, h: free / px, az: 0, el: 0, x: (right - LEFT) / 2, y: (over - under - 32 / px) / 2, z: 0 };
  }
}
