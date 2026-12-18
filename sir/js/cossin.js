// The distribution at time T as rho + (one arrow times cos) + (another arrow times sin), with time going up.
// First the complex number e^{lambda T} and its two shadows, then the same curve laid into the space of S, I, R.
import { INK, STATE_INK, add, sub, mul, mix, ease } from '../../lib/stage.js';
import { STATES, planeXY, cmul, cabs, num, vec, cfrac, cnum, fix } from './math.js';
import { space, tex } from './eigen.js';

const H = 7.6, BASE = -3.4;
const co = v => (num(v) === '1' ? '' : num(v) === '-1' ? '-' : num(v));
export const SIDES = M => M.complex ? [`\\cos ${co(M.beta)}T`, `\\sin ${co(M.beta)}T`] : M.repeated ? [`1`, `T`] : [`e^{${co(M.l2[0])}T}`, `e^{${co(M.l3[0])}T}`];
const decay = M => `e^{${co(M.alpha)}T}`;

export const STEPS = [
  { name: 'Three terms', on: { space: 1, helix: 1, walls: 0, arrows: 0, mirror: 0, shrink: 1 }, cam: { w: 12.4, h: 10.6, az: -0.5, el: 0.4, y: 0.5 },
    line: M => `x(T) = \\rho + c_2e^{\\lambda_2T}u_2 + c_3e^{\\lambda_3T}u_3`, more: M => (M.c2 ? `c_2 = ${cfrac(M.c2)},\\quad c_3 = ${cfrac(M.c3)}` : ''),
    say: M => `Time $T$ goes up, and the floor is the triangle of the distributions on $S$, $I$, $R$. The curve is $x(T)$ for the chain that starts at $${STATES[M.start]}$: each of its points stands over the distribution at that time, and the faint curve on the floor is the same path seen from above. By the notes, $x(T)$ is $\\rho$ plus one term for each of the other two eigenvalues. That is the lit line on the right.` },
  { name: 'cos and sin', alt: 'Two real factors', on: { space: 0, helix: 1, walls: 1, arrows: 1, mirror: 0, shrink: 0 }, cam: { w: 13.4, h: 10.8, az: 0.5, el: 0.3, y: 0.3, x: -0.4 },
    line: M => M.complex ? `e^{(${cnum([M.alpha, 0])} \\pm ${co(M.beta)}i)T} = ${decay(M)}\\bigl(\\cos ${co(M.beta)}T \\pm i\\sin ${co(M.beta)}T\\bigr)` : `e^{\\lambda_2T} = ${SIDES(M)[0]},\\quad e^{\\lambda_3T} = ${SIDES(M)[1]}`, more: () => '',
    say: M => M.complex ? `The lit line writes $e^{\\lambda_2 T}$ as $${decay(M)}$ times a number on the unit circle. This picture shows only that number, $e^{${co(M.beta)}iT}$, and leaves out $${decay(M)}$. The circle on the floor is the unit circle of the complex plane, with $1$ in teal and $i$ in violet. As $T$ goes up the number goes round it, and that draws the coil. Its shadow on one wall is its real part, $\\cos ${co(M.beta)}T$, and on the other wall its imaginary part, $\\sin ${co(M.beta)}T$.`
      : 'Both eigenvalues are real here, so there is no cosine and no sine. Each wall shows one of the two factors in the lit line, and both only shrink.' },
  { name: 'The imaginary parts cancel', alt: 'Both terms are real', on: { space: 0, helix: 0.0, walls: 1, arrows: 0, mirror: 1, shrink: 0 }, cam: { w: 12.8, h: 11.2, az: 0.42, el: 0.56, y: 0.35, x: -0.4 }, pick: true,
    line: M => M.complex ? 'c_3e^{\\lambda_3T}u_3 = \\overline{c_2e^{\\lambda_2T}u_2},\\quad \\text{so the sum is }2\\,\\mathrm{Re}\\bigl(c_2e^{\\lambda_2T}u_2\\bigr)' : '\\text{both terms are already real}', more: () => '',
    say: (M, o) => M.complex ? `For the state $${STATES[o.pick]}$, the gold coil is the entry of the second term and the blue coil the entry of the third term, both still without the factor $${decay(M)}$. The two are complex conjugates: mirror images that turn opposite ways. Added tip to tail they end on the real line, so their imaginary parts cancel and the sum is real. With $${decay(M)}$ and $\\rho$ put back, that sum gives $\\mathbb{P}(X(T) = ${STATES[o.pick]})$.` : 'Both terms are real numbers here, so there is nothing to cancel.' },
  { name: 'Two directions, a and b', on: { space: 1, helix: 1, walls: 1, arrows: 1, mirror: 0, shrink: 0 }, cam: { w: 15, h: 12.4, az: 0.16, el: 0.42, y: 0.7, x: 0.4 },
    line: M => M.complex ? `x(T) = \\rho + ${decay(M)}\\bigl(a\\cos ${co(M.beta)}T + b\\sin ${co(M.beta)}T\\bigr)` : M.repeated ? `x(T) = \\rho + ${decay(M)}(a + bT)` : `x(T) = \\rho + a\\,${SIDES(M)[0]} + b\\,${SIDES(M)[1]}`,
    more: M => { const a = `\\htmlClass{k-one}{a = ${vec(M.E1)}}`, b = `\\htmlClass{k-i}{b = ${vec(M.E2)}}`; return a.includes('frac') && b.includes('frac') ? `${a},\\quad ${b}` : [a, b]; },
    say: M => M.complex ? `The last two steps together give the lit line, with two fixed vectors $a$ and $b$ whose entries are on the right. On the floor the teal arrow from $\\rho$ is $a$ and the violet arrow is $b$. Since $a = x(0) - \\rho$, the point starts at $x(0)$. The cosine moves it along $a$ and the sine along $b$. This picture still leaves out $${decay(M)}$, so the point goes round $\\rho$ on a closed curve, and the sums on the right are not probabilities yet.`
      : 'With real eigenvalues the lit line has two fixed vectors $a$ and $b$, the teal and the violet arrow on the floor, and no cosine or sine. The point moves toward $\\rho$ and does not go round it.' },
  { name: 'The exponential factor', on: { space: 1, helix: 1, walls: 1, arrows: 1, mirror: 0, shrink: 1 }, cam: { w: 17, h: 13.6, az: 0.16, el: 0.44, y: 0.8, x: 0.5 }, toggle: true,
    line: M => `\\mathbb{P}(X(T) = S) = ${num(M.rho[0], 3)} + \\dots`, more: () => '',
    say: (M, o) => { if (!M.complex) return `Nothing was left out here, so these are the true lengths of the arrows. The term with the eigenvalue nearer to 0, the one with $e^{${co(M.l2[0])}T}$, is the slower of the two, and it decides how fast $x(T)$ comes to $\\rho$.`;
      if (!o.shrink) return `The switch is off, so $${decay(M)}$ is left out and the two arrows keep their length. The sums on the right are then not probabilities. Turn the switch on to see $x(T)$ itself.`;
      const q = M.turn / 4, left = 100 * Math.exp(M.alpha * q), late = q > 6 / Math.abs(M.alpha) + 1e-9;
      return `Now the factor $${decay(M)}$ is back. It multiplies both arrows, so they shrink as $T$ goes up, and the point spirals into $\\rho$. The three lit lines are the result: the probability of each state at time $T$. The turn is hard to see because this factor falls fast: after a quarter turn, at $T = ${num(q, 2)}$${late ? ', which is past the end of this slider' : ''}, it is down to $${num(left, left < 10 ? 1 : 0)}\\%$.`; } },
];
// The last line of the derivation, state by state
export function perState(M) {
  if (!M.complex) return null; const v = [...M.rho, ...M.a, ...M.b]; let n = 0; for (let d = 1; d <= 400 && !n; d++) if (v.every(x => Math.abs(x * d - Math.round(x * d)) < 1e-8 * d)) n = d;
  const t = (x, f, first) => { const s = num(Math.abs(x), n ? 0 : 3); return `${x < -1e-9 ? '-' : first ? '' : '+'} ${s === '1' ? '' : s}${f}`; };
  return STATES.map((s, i) => n ? `\\mathbb{P}(X(T){=}${s}) = \\tfrac{${num(M.rho[i] * n)}}{${n}} + \\tfrac{${decay(M)}}{${n}}\\bigl(\\htmlClass{k-one}{${t(M.a[i] * n, SIDES(M)[0], true)}} \\htmlClass{k-i}{${t(M.b[i] * n, SIDES(M)[1])}}\\bigr)`
    : `\\mathbb{P}(X(T){=}${s}) = ${num(M.rho[i])} + ${decay(M)}\\bigl(\\htmlClass{k-one}{${t(M.a[i], SIDES(M)[0], true)}} \\htmlClass{k-i}{${t(M.b[i], SIDES(M)[1])}}\\bigr)`);
}
export const range = (M, shrink) => M.complex ? (shrink ? Math.min(M.settle, M.turn) : M.turn) : Math.min(M.settle, 60);

export class CosSinScene {
  constructor() { this.w = null; this.pickw = [1, 0, 0]; }
  draw(g, M, o) {
    const step = STEPS[o.step], goal = { ...step.on }; if (step.toggle) goal.shrink = o.shrink ? 1 : 0; if (!M.complex) { goal.shrink = 1; if (goal.mirror) { goal.mirror = 0; goal.helix = 1; goal.arrows = 1; } }
    const k = g.still || !this.w ? 1 : 1 - Math.exp(-o.dt * 3); if (!this.w) this.w = { ...goal, max: range(M, goal.shrink > 0.5), lay: goal.space };
    for (const i in goal) this.w[i] += (goal[i] - this.w[i]) * k; this.w.lay = this.w.space;
    this.w.max = Math.exp(Math.log(this.w.max) + (Math.log(range(M, goal.shrink > 0.5)) - Math.log(this.w.max)) * k); for (let j = 0; j < 3; j++) this.pickw[j] += ((o.pick === j ? 1 : 0) - this.pickw[j]) * k;
    const W = this.w, max = W.max, T = Math.min(o.T, max), sh = W.shrink, yOf = t => BASE + H * t / max, m = ease(W.lay), big = Math.max(Math.hypot(...M.E1), Math.hypot(...M.E2), 1.2), size = Math.min(2.5, 6.2 / big) * (1 + 0.22 * ease(sh) * m);
    const sp = space(1, size, [0, BASE, 0]), floor = sp.point, rho = floor(M.rho);
    // the two directions that carry cos and sin: the axes of the complex plane, then a and b
    const A0 = [2.5, 0, 0], B0 = [0, 0, -2.5], A1 = sp.dir(M.E1), B1 = sp.dir(M.E2), turnTo = (p, q) => { const a0 = Math.atan2(-p[2], p[0]), a1 = Math.atan2(-q[2], q[0]); let d = a1 - a0; return { a0, d, r0: Math.hypot(p[0], p[2]), r1: Math.hypot(q[0], q[2]) }; };
    const ta = turnTo(A0, A1), tb = turnTo(B0, B1); const wrap = x => ((x + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; ta.d = wrap(ta.d); let db = wrap(tb.d); for (const c of [db - 2 * Math.PI, db + 2 * Math.PI]) if (Math.abs(c - ta.d) < Math.abs(db - ta.d)) db = c; tb.d = db;
    const go = t => { const a = t.a0 + t.d * m, r = t.r0 + (t.r1 - t.r0) * m; return [r * Math.cos(a), 0, -r * Math.sin(a)]; }, EA = go(ta), EB = go(tb);
    const c = mix([0, BASE, 0], rho, m), up = t => [c[0], yOf(t), c[2]], f = t => M.parts(t, sh), at = (t, x, y) => add(add(up(t), EA, x), EB, y), N = 220, times = Array.from({ length: N + 1 }, (_, i) => max * i / N);
    const upto = Math.min(N, Math.floor(T / max * N)), cut = pts => pts.slice(0, upto + 1);

    // ---- floor: the triangle, or the complex plane ----
    const tri = [0, 1, 2].map(i => floor([0, 1, 2].map(j => (i === j ? 1 : 0)))), ta1 = m;
    g.face(tri[0], tri[1], tri[2], '#8fa07a', 0.09 * ta1); for (let i = 0; i < 3; i++) { g.line(tri[i], tri[(i + 1) % 3], INK.line, 0.8 * ta1, { width: 1.8 }); g.dot(tri[i], 4.2, STATE_INK[i], ta1); g.label('cs' + i, tri[i], `<b>${STATES[i]}</b>`, { color: STATE_INK[i], alpha: ta1, dx: i === 0 ? -16 : i === 1 ? 16 : 0, dy: i === 2 ? -14 : 12 }); }
    const cpx = 1 - m; if (cpx > 0.02 && M.complex) { for (let i = -3; i <= 3; i++) { const t = i / 2; g.line(at(0, t, -1.5), at(0, t, 1.5), INK.line, (i ? 0.12 : 0.4) * cpx, { width: 1.1 }); g.line(at(0, -1.5, t), at(0, 1.5, t), INK.line, (i ? 0.12 : 0.4) * cpx, { width: 1.1 }); } g.label('one', at(0, 1.16, 0), tex('1'), { color: INK.one, alpha: cpx, dy: 12 }); g.label('ii', at(0, 0, 1.16), tex('i'), { color: INK.i, alpha: cpx, dy: 8, dx: 10 }); }
    if (M.complex) { const ring = []; for (let i = 0; i < 120; i++) { const t = i / 120 * 2 * Math.PI; ring.push(at(0, Math.cos(t), Math.sin(t))); } g.poly(ring, INK.path, 0.35 * (1 - sh) + 0.09 * sh * W.walls, { closed: true, width: 1.4 }); }

    // ---- the time axis ----
    g.line(up(0), up(max), INK.rho, 0.6, { width: 1.8 }); g.arrow(up(max * 0.98), up(max * 1.07), INK.rho, 0.7, { width: 1.8, head: 0.26 }); g.label('T', up(max * 1.07), tex('T'), { color: INK.rho, dy: -14 });
    const tickEvery = niceStep(max, 3.4); for (let t = tickEvery; t < max * 0.97; t += tickEvery) { g.dot(up(t), 2.2, INK.rho, 0.7); g.label('tk' + Math.round(t / tickEvery), up(t), num(t, 2), { color: '#b9a675', x: 1, dx: -9, alpha: W.walls * 0.9 + (1 - W.walls) * 0.9 }); }
    for (let i = Math.floor(max / tickEvery) + 1; i < 14; i++) g.label('tk' + i, up(0), '', { alpha: 0 });
    g.ball(up(0), 4.6, INK.rho, m); g.label('r0', up(0), tex('\\rho'), { color: INK.rho, alpha: m, dy: 18 });

    // ---- the two walls: each is the shadow of the curve along the other direction ----
    const behind = (dir) => { const az = step.cam.az; return dir[0] * Math.sin(az) + dir[2] * Math.cos(az) > 0 ? -1 : 1; };
    const sB = behind(EB), sA = behind(EA); this.sB = this.sB === undefined || g.still ? sB : this.sB + (sB - this.sB) * k; this.sA = this.sA === undefined || g.still ? sA : this.sA + (sA - this.sA) * k;
    const off = 1.5, oB = this.sB * off, oA = this.sA * off, names = SIDES(M), [x, y] = f(T), mirror = W.mirror;
    const wA = (t, v) => at(t, v, oB), wB = (t, v) => at(t, oA, v), wa = W.walls;
    if (wa > 0.01) {
      const wall = (w, ink, idx, name) => {
        const R = 1.24; g.quad(w(0, -R), w(0, R), w(max, R), w(max, -R), ink, 0.035 * wa); g.poly([w(0, -R), w(0, R), w(max, R), w(max, -R)], ink, 0.22 * wa, { closed: true, width: 1.1 }); g.line(w(0, 0), w(max, 0), ink, 0.4 * wa, { width: 1.1 });
        const curve = times.map(t => w(t, f(t)[idx])), one = wa * (1 - mirror);
        g.poly(curve, ink, 0.26 * one, { width: 1.5 }); const d = cut(curve); d.push(w(T, f(T)[idx])); g.poly(d, ink, one, { width: 3 });
        for (let i = 0; i < upto; i += 2) { const p = w(times[i], 0), q = curve[i], p2 = w(times[Math.min(upto, i + 2)], 0), q2 = curve[Math.min(upto, i + 2)]; g.face(p, q, q2, ink, 0.1 * one); g.face(p, q2, p2, ink, 0.1 * one); }
        g.label('w' + idx, w(max, 0), mirror > 0.5 ? (idx ? 'imaginary parts' : 'real part of the sum') : tex((M.complex && sh > 0.5 ? decay(M) : '') + name), { color: ink, alpha: wa, dy: -16 });
      };
      wall(wA, INK.one, 0, names[0]); wall(wB, INK.i, 1, names[1]);
    }

    // ---- the curve itself ----
    const hx = W.helix; if (hx > 0.01) { const pts = times.map(t => { const [u, w] = f(t); return at(t, u, w); }); g.poly(pts, INK.path, 0.2 * hx, { width: 1.5 }); const d = cut(pts), now = at(T, x, y); d.push(now); g.poly(d, INK.path, hx, { width: 3.2 });
      const floorPts = times.map(t => { const [u, w] = f(t); return at(0, u, w); }), fd = cut(floorPts), fn = at(0, x, y); fd.push(fn); g.poly(fd, INK.path, 0.5 * hx * m, { width: 1.8 }); g.dashed(now, fn, INK.path, 0.3 * hx * m, { width: 1.1, gap: 0.3 }); g.dot(fn, 4, INK.path, 0.8 * hx * m);
      g.ball(now, 6, INK.path, hx); g.label('now', now, tex(m > 0.5 ? 'x(T)' : M.complex ? `e^{${co(M.beta)}iT}` : ''), { color: INK.path, alpha: hx, x: 0, dx: 13, dy: -13 }); }

    // ---- at this moment: so much of a, then so much of b ----
    const ar = W.arrows; if (ar > 0.01) {
      const o0 = up(T), pa = at(T, x, 0), pb = at(T, 0, y), p = at(T, x, y); g.face(o0, pa, p, INK.path, 0.07 * ar); g.face(o0, p, pb, INK.path, 0.07 * ar);
      g.arrow(o0, pa, INK.one, ar, { width: 4 }); g.arrow(o0, pb, INK.i, ar, { width: 4 }); g.dashed(pa, p, INK.i, 0.8 * ar, { width: 1.8 }); g.dashed(pb, p, INK.one, 0.8 * ar, { width: 1.8 }); g.dot(o0, 3.6, INK.rho, ar);
      if (wa > 0.02) { g.line(p, wA(T, x), INK.one, 0.5 * wa * ar, { width: 1.1 }); g.line(p, wB(T, y), INK.i, 0.5 * wa * ar, { width: 1.1 }); g.ball(wA(T, x), 4.6, INK.one, wa * ar); g.ball(wB(T, y), 4.6, INK.i, wa * ar); }
      if (m > 0.02) { g.arrow(up(0), at(0, 1, 0), INK.one, 0.45 * m * ar, { width: 2 }); g.arrow(up(0), at(0, 0, 1), INK.i, 0.45 * m * ar, { width: 2 }); g.label('la', at(0, 0.55, 0), tex('a'), { color: INK.one, alpha: m * ar, dy: -15 }); g.label('lb', at(0, 0, 1.1), tex('b'), { color: INK.i, alpha: m * ar }); }
    }

    // ---- the second and third pieces, for one state ----
    if (mirror > 0.01 && M.complex) {
      const w = [0, 1].map(j => [0, 1, 2].reduce((s, i) => s + this.pickw[i] * cmul(M.c2, M.u2[i])[j], 0)), top = Math.max(...M.u2.map(u => cabs(cmul(M.c2, u)))), s = 0.6 / top, z = (t, sg) => { const a = M.beta * t * 1, r = [Math.cos(a), Math.sin(a)], v = cmul(w, r); return [v[0] * s, sg * v[1] * s]; };
      for (const [sg, ink, id] of [[1, '#f1d9a8', 'm2'], [-1, '#a9c7dd', 'm3']]) { const pts = times.map(t => at(t, ...z(t, sg))); g.poly(pts, ink, 0.22 * mirror, { width: 1.4 }); const d = cut(pts); d.push(at(T, ...z(T, sg))); g.poly(d, ink, 0.95 * mirror, { width: 2.6 }); }
      const p2 = z(T, 1), p3 = z(T, -1), o0 = up(T), q = at(T, ...p2), sum = [2 * p2[0], 0]; g.arrow(o0, q, '#f1d9a8', mirror, { width: 3.4 }); g.arrow(o0, at(T, ...p3), '#a9c7dd', mirror, { width: 3.4 }); g.dashed(q, at(T, ...sum), '#a9c7dd', mirror, { width: 2 }); g.dashed(at(T, ...p3), at(T, ...sum), '#f1d9a8', mirror, { width: 2 }); g.arrow(o0, at(T, ...sum), INK.one, mirror, { width: 4.2 });
      const apart = Math.min(1, Math.abs(p2[1]) * 5); const far = Math.sign(p2[1]) || 1; g.label('p2t', at(T, p2[0], p2[1] + far * 0.3), 'second term', { color: '#f1d9a8', alpha: mirror * apart }); g.label('p3t', at(T, p3[0], p3[1] - far * 0.3), 'third term', { color: '#a9c7dd', alpha: mirror * apart }); g.label('ps', at(T, sum[0] + Math.sign(sum[0] || 1) * 0.24, 0), 'sum', { color: INK.one, alpha: mirror * Math.min(1, Math.abs(sum[0]) * 4) });
      const real = times.map(t => wA(t, 2 * z(t, 1)[0])), rd = cut(real); rd.push(wA(T, sum[0])); g.poly(real, INK.one, 0.25 * mirror, { width: 1.5 }); g.poly(rd, INK.one, mirror, { width: 3 }); g.line(at(T, ...sum), wA(T, sum[0]), INK.one, 0.5 * mirror, { width: 1.1 }); g.ball(wA(T, sum[0]), 4.6, INK.one, mirror);
      for (const sg of [1, -1]) { const im = times.map(t => wB(t, z(t, sg)[1])), d = cut(im), ink = sg > 0 ? '#f1d9a8' : '#a9c7dd'; d.push(wB(T, z(T, sg)[1])); g.poly(im, ink, 0.2 * mirror, { width: 1.3 }); g.poly(d, ink, 0.85 * mirror, { width: 2.2 }); } g.line(wB(0, 0), wB(T, 0), INK.i, mirror, { width: 3 }); g.ball(wB(T, 0), 4.6, INK.i, mirror);
    }
    return W.walls > 0.4 && m > 0.5 ? frame(step.cam, tri.concat([0, max].flatMap(t => [-1.24, 1.24].flatMap(v => [wA(t, v), wB(t, v)])), [up(max * 1.16)], M.complex && sh < 0.5 ? [0, 1, 2, 3, 4, 5, 6, 7].map(i => at(0, Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4))) : [])) : step.cam;
  }
}
/* the smallest window that holds these points, seen from the direction of `cam` */
function frame(cam, pts) {
  const { az, el } = cam, r = [Math.cos(az), 0, -Math.sin(az)], u = [-Math.sin(el) * Math.sin(az), Math.cos(el), -Math.sin(el) * Math.cos(az)], dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  const X = pts.map(p => dot(p, r)), Y = pts.map(p => dot(p, u)), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), c = add(mul(r, (x0 + x1) / 2), u, (y0 + y1) / 2);
  return { az, el, x: c[0], y: c[1], z: c[2], w: (x1 - x0) * 1.2, h: (y1 - y0) * 1.1 };
}
export function niceStep(max, n = 5) { const r = max / n, p = 10 ** Math.floor(Math.log10(r)), q = r / p; return (q < 1.5 ? 1 : q < 3.5 ? 2 : q < 7.5 ? 5 : 10) * p; }
