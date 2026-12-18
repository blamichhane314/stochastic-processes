// The points of the jump chain, followed all the way in to pi.
//
// S goes to I with probability a and to R with 1 - a; I goes to R; R goes to S. The other eigenvalues of P are
// mu = -1/2 + i sqrt(a - 1/4) and its conjugate, and P w = mu w for w = (mu^2, 1, mu). Put a distribution y at the complex number
// y w. Then I, R, S are at 1, mu, mu^2, pi is at 0, and n jumps from I lead to mu^n.
import { INK, STATE_INK, rgb, mix, ease } from '../../lib/stage.js';

const L = 3.5, TAU = Math.PI * 2, K = s => window.katex.renderToString(s, { throwOnError: false });
export const STAR5 = (3 - Math.sqrt(5)) / 2, LOW = 0.27;

export function plane(a) {
  const im = Math.sqrt(Math.max(1e-6, a - 0.25)), size = Math.sqrt(a), turn = Math.atan2(im, -0.5), k = Math.PI / 2 - 2 * turn;      // k puts S at the top
  return { a, im, size, turn, k, lr: Math.log(size) };
}
/* the smallest q up to 13 for which the turn is a whole number of q-ths, and how many */
export function arms(turn) { for (let q = 2; q <= 13; q++) { const p = turn / TAU * q; if (Math.abs(p - Math.round(p)) < 2e-4) return { q, p: Math.round(p) }; } return null; }

export class PatternScene {
  constructor(stage) { this.g = stage; this.s = 1; }
  jumps(o) {      // how far the slider goes: 10 or so jumps, then a zoom of a million, or 600 jumps
    const { lr } = plane(o.a); if (lr > -1e-12) return 24; return Math.min(600, Math.log(0.14) / lr + Math.log(1e6) / -lr);
  }
  one(o) {
    const g = this.g, al = 1, { a, f } = o, Q = plane(a), still = Q.lr > -1e-12, n = f * this.jumps(o), s = this.s, whole = Math.floor(n + 1e-9), part = ease(Math.min(1, (n - whole) / 0.72));
    const u = still ? -9 : (n * -Q.lr + Math.log(0.14)), lz = u < -0.6 ? 0 : u > 0.6 ? u : (u + 0.6) ** 2 / 2.4, far = 2.7;
    const at = k => { const r = L * Math.exp(s * (Q.lr * k + lz)), w = Q.k + Q.turn * k; return [r * Math.cos(w), r * Math.sin(w), 0]; };
    const hue = k => { const w = ((Q.k + Q.turn * k - Math.PI / 2) % TAU + TAU) % TAU, i = Q.turn, r = TAU - Q.turn;      // S at 0, I after one turn the other way round, R before it
      const I = ((Q.k - Math.PI / 2) % TAU + TAU) % TAU, R = ((Q.k + i - Math.PI / 2) % TAU + TAU) % TAU; return w < I ? mix(rgb(STATE_INK[0]), rgb(STATE_INK[1]), ease(w / I)) : w < R ? mix(rgb(STATE_INK[1]), rgb(STATE_INK[2]), ease((w - I) / (R - I))) : mix(rgb(STATE_INK[2]), rgb(STATE_INK[0]), ease((w - R) / (TAU - R))); };
    const outer = still || s < 0.02 ? 0 : Math.max(0, Math.floor((lz - Math.log(far) / s) / -Q.lr)), from = Math.max(0, outer, whole - 420), count = whole - from + 1, thin = Math.min(1, 6 / Math.sqrt(count + 1)), soft = count > 30 ? 0 : 0.5, wide = count > 120 ? 1.1 : count > 40 ? 1.5 : 2.1, fill = Math.min(0.15, 1.5 / count), O = [0, 0, 0];
    // the triangle itself
    const c = [2, 0, 1].map(at), edge = al * (0.5 * Math.max(0, 1 - lz / 2.2) * s + 0.12 * (1 - s));
    for (let i = 0; i < 3; i++) g.line(c[i], c[(i + 1) % 3], INK.line, edge, { width: 1.3, soft: 0.4 });
    if (edge > 0.02) g.face(c[0], c[1], c[2], INK.line, edge * 0.12);
    ['S', 'I', 'R'].forEach((t, i) => { const r = Math.hypot(c[i][0], c[i][1]) || 1, d = (still || s < 0.5 ? 26 : 24); g.label('c' + t, c[i], K(t), { alpha: al * Math.max(0, 1 - lz / 0.9), color: STATE_INK[i], dx: c[i][0] / r * d, dy: -c[i][1] / r * d }); });
    // the rays of a star
    const star = arms(Q.turn); if (star) for (let j = 0; j < star.q; j++) { const w = Q.k + TAU * j / star.q, R = L * (s > 0.5 ? far : 1); g.line(O, [R * Math.cos(w), R * Math.sin(w), 0], INK.rho, al * 0.22, { b: al * 0.05, width: 1 }); }
    if (star && star.q > 3) for (let j = 0; j < star.q; j++) { const p = i => { const w = Q.k + Q.turn * i; return [L * Math.cos(w), L * Math.sin(w), 0]; }; g.line(p(j), p(j + 1), INK.rho, al * 0.42 * (0.4 + 0.6 * s), { width: 1.1 }); }
    if (s < 0.99) { const pts = []; for (let i = 0; i < 120; i++) pts.push([L * Math.cos(TAU * i / 120), L * Math.sin(TAU * i / 120), 0]); g.poly(pts, INK.rho, al * 0.25 * (1 - s), { closed: true, width: 1 }); }
    // the jumps
    for (let k = from; k <= whole; k++) {
      const p = at(k), old = s < 0.5 ? Math.max(0.12, 1 - (whole - k) / 130) : 1, w = al * thin * old; const here = hue(k);
      if (k < whole || part > 0) { const q0 = at(k + 1), t = k < whole ? 1 : part, q = mix(p, q0, t), next = hue(k + 1); g.line(p, mix(p, q, 0.5), here, w * 0.95, { width: wide, soft }); g.line(mix(p, q, 0.5), q, mix(here, next, 0.5), w * 0.95, { width: wide, soft }); g.face(O, p, q, here, 0, al * old * fill, al * old * fill); }
      const r = Math.hypot(p[0], p[1]); if (count < 160) g.ball(p, 3.4 + Math.min(1.6, r * 0.3), here, al * old * Math.min(1, thin * 2));
      if (count < 40 && r > 0.5 && r < L * 1.5 && k > 2 && s > 0.5) g.label('n' + k % 60, p, K(String(k)), { alpha: al * 0.85 * Math.min(1, (r - 0.5) * 3), color: '#f6f3ec', dx: p[0] / r * 16, dy: -p[1] / r * 16 });
    }
    const here = mix(at(whole), at(whole + 1), part); g.ball(here, 6.4, INK.path, al); g.ball(O, 5, INK.rho, al); g.label('pi', O, K('\\pi'), { alpha: al, color: INK.rho, dy: 17, dx: 11 });
    return { n: whole, zoom: Math.exp(s * lz), star, Q };
  }

  draw(o, dt) {
    const to = o.shrink ? 1 : 0; this.s += (to - this.s) * (this.g.still ? 1 : 1 - Math.exp(-dt * 6)); if (Math.abs(this.s - to) < 0.002) this.s = to;
    this.info = this.one(o); return { w: L * 2.3, h: L * 2.36, az: 0, el: 0, x: 0, y: 0, z: 0 };
  }
}
