// The eigenvectors in space. A distribution (x_S, x_I, x_R) is a point; all of them form a triangle.
// Differences of distributions lie in the plane of that triangle, and there the complex pair acts as a turn and a shrink.
import { INK, STATE_INK, add, sub, mix, len, ease } from '../../lib/stage.js';
import { STATES, onPlane, planeXY, num, cnum, vec, powers, fix, random } from './math.js';

const L = 6, TIP = -Math.acos(1 / Math.sqrt(3)), C0 = Math.cos(-Math.PI / 4), S0 = Math.sin(-Math.PI / 4);
export const tex = s => window.katex.renderToString(s, { throwOnError: false });

/* The (S, I, R) space in the window. tip 0: R points up. tip 1: the triangle lies flat, S left, I right, R behind. */
export function space(tip, L_ = L, at = [0, 0, 0]) {
  const c = Math.cos(TIP * tip), s = Math.sin(TIP * tip);
  const turn = d => { const x = C0 * d[1] + S0 * d[0], z = -S0 * d[1] + C0 * d[0], y = d[2]; return [x * L_, (y * c - z * s) * L_, (y * s + z * c) * L_]; };
  const point = x => add(turn([x[0] - 1 / 3, x[1] - 1 / 3, x[2] - 1 / 3]), at);
  return { dir: turn, point };
}

const CONST = { tri: 1, axes: 1, flow: 1, stair: 0, rho: 1, ray: 0, plate: 0, laid: 0, turnpt: 0, orbit: 0, path: 0, jump: 0, shrink: 1, tip: 0, lines: 0 };
const TURNS = { name: 'time', sym: 'T', max: M => (M.complex ? M.turn : M.settle), show: (v, M) => fix(v, 2), dur: 8, loop: true };
const SETTLE = { ...TURNS, max: M => Math.min(M.settle, 60), dur: 7 };

export const STEPS = [
  { id: 'point', name: 'The distribution x(T)', on: { stair: 1, axes: 1, flow: 0, rho: 0, path: 1 }, v: { ...SETTLE, dur: 9 }, cam: { w: 13.4, h: 9.4, az: 0.5, el: 0.24, y: 0.95 }, chart: 'curves', lit: ['A'],
    say: M => `The row vector $x(T)$ is the distribution of the chain at time $T$: its entries are the probabilities of $S$, $I$ and $R$. They add up to 1, so $x(T)$ is a point of the triangle with the corners $S$, $I$, $R$. The white ball is $x(T)$ for the chain that starts at $${STATES[M.start]}$, the curve is its whole path, and the three colored steps under the ball are its three entries.` },
  { id: 'velocity', name: 'How x(T) moves', on: { flow: 1, axes: 1, stair: 0, rho: 0, path: 1 }, v: { ...SETTLE, dur: 9 }, cam: { w: 12.5, h: 9.2, az: 0.16, el: 0.3, y: 0.95 }, chart: 'curves', lit: ['A'],
    say: () => `By the notes, $x'(T) = x(T)A$: the generator $A$ gives the direction and the speed with which the distribution moves. The arrow at the ball is $x(T)A$, drawn longer than it is so that it can be seen. It shrinks to nothing as $x(T)$ comes to rest. Every streak is another distribution that moves by the same equation.` },
  { id: 'zero', name: 'Eigenvalue 0: the stationary distribution', on: { flow: 0.55, axes: 1, rho: 1, ray: 1, path: 0 }, v: null, cam: { w: 13.4, h: 9.4, az: -0.42, el: 0.22, y: 0.95 }, chart: 'curves', lit: ['zero', 'rho'],
    say: () => `The gold point $\\rho$ does not move: $\\rho A = 0$. So $\\rho$ is an eigenvector of $A$ with the eigenvalue $\\lambda_1 = 0$, scaled so that its entries add up to 1. It is the stationary distribution of the continuous-time chain, and every streak ends there. The dotted lines in the chart are its three entries.` },
  { id: 'number', name: 'The other two eigenvalues', on: { tip: 1, flow: 0, axes: 0, plate: 1, rho: 0.5, turnpt: 1, orbit: 1, shrink: 0, lines: 1 }, v: TURNS, cam: { w: 14.5, h: 10.6, az: -0.28, el: 0.42, y: 2.3 }, chart: 'turn', lit: ['eq', 'lam'],
    say: M => { const eq = `$\\lambda^2 + ${num(M.s, 2)}\\lambda + ${num(M.q, 2)} = 0$`; return M.complex ? `The other two eigenvalues solve ${eq}. Here they are complex, $${num(M.alpha)} \\pm ${num(M.beta)}i$. The small plane over the triangle is the plane of complex numbers, with the number $1$ in teal and $i$ in violet. The white arrow is $e^{${num(M.beta)}iT}$: it turns by the angle $${num(M.beta)}T$. The whole factor $e^{\\lambda_2 T}$ also shrinks, by $e^{${num(M.alpha)}T}$. That part is left out of this picture, so that the turn can be seen.`
      : M.repeated ? `The other two eigenvalues solve ${eq}. Here they are the same real number, $${num(M.alpha)}$. Every point moves straight toward $\\rho$, and its distance to $\\rho$ changes by the factor $e^{${num(M.alpha)}T}$. Nothing turns.`
      : `The other two eigenvalues solve ${eq}. Here they are real, $\\lambda_2 = ${num(M.l2[0])}$ and $\\lambda_3 = ${num(M.l3[0])}$. The teal line through $\\rho$ has the direction of $u_2$ and the violet line that of $u_3$. On the teal line the distance to $\\rho$ changes by the factor $e^{${num(M.l2[0])}T}$, on the violet line by $e^{${num(M.l3[0])}T}$. Nothing turns.`; } },
  { id: 'jump', name: 'The discrete-time chain', on: { tip: 1, flow: 0, axes: 0, rho: 0, jump: 1, path: 0 }, v: { name: 'jumps', sym: 'n', max: () => 12, show: v => String(Math.floor(v + 1e-6)), dur: 14, loop: true }, cam: { w: 12, h: 8.4, az: 0.18, el: 0.66, y: 0.6, z: -0.8 }, chart: 'jumps', lit: ['P'],
    say: M => { const head = 'Let $Y_n$ be the state after $n$ jumps. It is a discrete-time Markov chain with the transition matrix $P$. The dots are its distributions $y(n) = y(0)P^n$ after $0, 1, 2, \\dots$ jumps, joined by arcs so that their order can be seen.'; return M.mu.complex ? `${head} Besides 1, the eigenvalues of $P$ are $${cnum([M.mu.re, M.mu.im], 2)}$ and its conjugate, with absolute value $${num(M.mu.size, 2)}$. ` + (M.mu.size > 0.9995 ? 'Since that is 1, nothing shrinks: the chain visits its three states in a fixed order for ever, and $y(n)$ never settles at $\\pi$.' : 'Since that is below 1, the distance of $y(n)$ to $\\pi$ shrinks by this factor with every jump, so $y(n)$ settles at $\\pi$.')
      : `${head} Besides 1, the eigenvalues of $P$ are real and negative here, $${num(M.mu.hi, 2)}$ and $${num(M.mu.lo, 2)}$. So $y(n)$ jumps from one side of $\\pi$ to the other and comes nearer to it each time.`; } },
];
/* the picture on the homepage: the turn in the plane of complex numbers, and the same turn in the space of S, I, R */
const TILE = { id: 'tile', on: { tip: 1, flow: 0, axes: 0, plate: 1, laid: 1, rho: 1, turnpt: 1, orbit: 1, shrink: 0, lines: 1 }, v: TURNS, cam: { w: 14.6, h: 10.8, az: 0.34, el: 0.5, y: 2.2, x: 0.3, z: -0.3 } };

/* R S = M for a 2 x 2 matrix: a turn by `th` and a stretch S. `flip` when M turns the plane over. */
function polar(m) {
  const flip = m[0][0] * m[1][1] - m[0][1] * m[1][0] < 0, [a, b, c, d] = [m[0][0], flip ? -m[0][1] : m[0][1], m[1][0], flip ? -m[1][1] : m[1][1]];
  const th = Math.atan2(c - b, a + d), co = Math.cos(th), si = Math.sin(th);
  return { th, flip, S: [[co * a + si * c, co * b + si * d], [-si * a + co * c, -si * b + co * d]] };
}

export class EigenScene {
  constructor() {
    this.w = null; this.r = random(11); this.p = Array.from({ length: 520 }, () => this.fresh({}, true)); this.q = Array.from({ length: 170 }, () => this.freshZ({}, true)); this.lay = 0; this.trail = 0;
  }
  fresh(o, any) { let a = this.r(), b = this.r(); if (a + b > 1) { a = 1 - a; b = 1 - b; } o.x = [a, b, 1 - a - b]; o.life = 2.6 + 3 * this.r(); o.age = any ? this.r() * o.life : 0; return o; }
  freshZ(o, any) { const r = 1.36 * Math.sqrt(0.02 + 0.98 * this.r()), t = 2 * Math.PI * this.r(); o.z = [r * Math.cos(t), r * Math.sin(t)]; o.life = 3 + 4 * this.r(); o.age = any ? this.r() * o.life : 0; return o; }

  draw(g, M, o) {
    const step = o.tile ? TILE : STEPS[o.step], goal = { ...CONST, ...step.on }; if (!M.complex) { goal.shrink = 1; if (goal.plate) goal.plate = 0; if (goal.laid) goal.laid = 0; goal.orbit = 0; }
    const k = g.still || !this.w ? 1 : 1 - Math.exp(-o.dt * 3.4); if (!this.w) this.w = { ...goal, cx: M.complex ? 1 : 0 };
    for (const i in goal) this.w[i] += (goal[i] - this.w[i]) * k; this.w.cx += ((M.complex ? 1 : 0) - this.w.cx) * k;
    const layGoal = step === TILE ? 1 : 0; this.lay += (layGoal - this.lay) * (g.still ? 1 : 1 - Math.exp(-o.dt * 9));
    const W = this.w, sp = space(W.tip), P = sp.point, D = sp.dir;
    this.M = M; const v = o.v, rho = P(M.rho), corner = [0, 1, 2].map(i => P([0, 1, 2].map(j => (i === j ? 1 : 0)))), O = P([0, 0, 0]);

    // ---- the space ----
    for (let i = 0; i < 3; i++) {
      const e = [0, 1, 2].map(j => (i === j ? 1.16 : 0)), p = P(e);
      g.arrow(O, p, STATE_INK[i], 0.5 * W.axes, { width: 1.6, head: 0.3, soft: 0 });
      g.label('ax' + i, p, tex(`x_${STATES[i]}`), { color: STATE_INK[i], alpha: W.axes, dy: i === 2 ? -16 : 6, dx: i === 0 ? -16 : i === 1 ? 18 : 0 });
      g.label('st' + i, corner[i], `<b>${STATES[i]}</b>`, { color: STATE_INK[i], alpha: W.tri, dx: i === 0 ? -20 : i === 1 ? 20 : 22 * (1 - W.tip), dy: i === 2 ? -14 * W.tip - 4 : 14 });
      g.dot(corner[i], 4.5, STATE_INK[i], W.tri);
    }
    g.face(corner[0], corner[1], corner[2], '#8fa07a', 0.075 * W.tri);
    for (let i = 0; i < 3; i++) g.line(corner[i], corner[(i + 1) % 3], INK.line, 0.75 * W.tri, { width: 1.8 });
    for (let n = 1; n < 5; n++) for (let i = 0; i < 3; i++) { const t = n / 5, a = corner[i], b = corner[(i + 1) % 3], c = corner[(i + 2) % 3]; g.line(mix(a, b, t), mix(a, c, t), INK.line, 0.11 * W.tri, { width: 1 }); }

    // ---- everything else that moves by x A ----
    if (W.flow > 0.01) {
      const rate = 0.42 / Math.abs(M.alpha), h = Math.min(0.05, o.dt) * rate;
      for (const q of this.p) {
        q.age += o.dt; const d = q.x.map((x, i) => x - M.rho[i]), vel = [0, 1, 2].map(j => d[0] * M.A[0][j] + d[1] * M.A[1][j] + d[2] * M.A[2][j]);
        if (q.age > q.life || Math.hypot(...d) < 0.012) { this.fresh(q); continue; }
        q.x = q.x.map((x, i) => x + vel[i] * h); let way = Math.min(0.34, q.age) * rate; for (let i = 0; i < 3; i++) if (vel[i] > 0) way = Math.min(way, q.x[i] / vel[i]); const back = P(q.x.map((x, i) => x - vel[i] * way)), here = P(q.x);
        const al = W.flow * W.shrink * Math.min(1, q.age * 1.6, (q.life - q.age) * 1.6) * Math.min(1, Math.hypot(...d) / 0.16);
        g.line(back, here, '#c8d6a8', 0, { b: 0.62 * al, width: 1.6 }); g.dot(here, 1.7, '#eef4d6', 0.8 * al);
      }
    }

    // ---- rho ----
    if (W.ray > 0.01) { g.arrow(O, rho, INK.rho, W.ray, { width: 3.4 }); g.line(rho, P(M.rho.map(x => x * 1.22)), INK.rho, 0.45 * W.ray, { b: 0 }); this.stair(g, P, M.rho, 0.75 * W.ray, 'r'); }
    g.ball(rho, 5.4, INK.rho, W.rho); g.label('rho', rho, tex('\\rho') + (W.ray > 0.5 ? `<span class="val">${tex('= ' + vec(M.rho))}</span>` : ''), { color: INK.rho, alpha: W.rho, x: W.tip > 0.5 ? 0.5 : 0, dx: W.tip > 0.5 ? (W.laid > 0.5 ? -15 : 0) : 14, dy: W.tip > 0.5 ? (W.laid > 0.5 ? -10 : 20) : -10 });

    // ---- the real directions, when they exist ----
    const real = W.lines * (1 - W.cx); if (real > 0.01 && !M.complex) this.lines(g, M, D, rho, real, o, W);

    // ---- the plane of complex numbers, and where the eigenvector puts it ----
    if (M.complex && W.cx > 0.02) this.planes(g, M, D, rho, o, W);

    // ---- the distribution from the starting state ----
    if (W.path > 0.01) {
      const T = o.T, sh = W.shrink, N = 180, end = step.v && step.v.sym === 'T' ? step.v.max(M) : M.settle, pts = []; for (let i = 0; i <= N; i++) pts.push(P(M.at(end * (i / N) ** 1.4, sh)));
      const upto = T === null ? 1 : Math.min(1, T / end) ** (1 / 1.4) * N, now = P(M.at(T === null ? end : T, sh));
      g.poly(pts, INK.path, 0.2 * W.path, { width: 1.4 }); const done = pts.slice(0, Math.floor(upto) + 1); done.push(now); g.poly(done, INK.path, 0.95 * W.path, { width: 2.8 });
      const d = M.at(T, sh); if (W.stair > 0.01) this.stair(g, P, d, W.stair, 'x');
      if (W.tip > 0.5 && W.rho > 0.5) g.line(rho, now, INK.path, 0.4 * W.path, { width: 1.3 });
      g.ball(now, 6, INK.path, W.path); g.label('x', now, tex(`x(T)`), { color: INK.path, alpha: W.path, x: 0, dx: 14, dy: -14 });
      const vel = [0, 1, 2].map(j => d[0] * M.A[0][j] + d[1] * M.A[1][j] + d[2] * M.A[2][j]), show = step.id === 'velocity' ? W.path * Math.min(1, W.flow) : 0;
      if (show > 0.02) { const k2 = 0.62 / Math.abs(M.alpha), tip = P(d.map((x, i) => x + vel[i] * k2)); g.arrow(now, tip, INK.side, show, { width: 3 }); if (len(sub(tip, now)) > 0.5) g.label('vel', tip, tex('xA'), { color: INK.side, alpha: show, dy: 16 }); }
    }
    if (W.jump > 0.01) this.jumps(g, M, P, step.id === 'jump' ? v : 0, W.jump);
    return step.cam;
  }

  /* three steps along the axes, as long as the three chances */
  stair(g, P, x, al, id) {
    const a = P([0, 0, 0]), b = P([x[0], 0, 0]), c = P([x[0], x[1], 0]), d = P(x), p = [a, b, c, d];
    for (let i = 0; i < 3; i++) { g.line(p[i], p[i + 1], STATE_INK[i], al, { width: 5, soft: 0.25 }); g.label(id + i, mix(p[i], p[i + 1], [0.28, 0.5, 0.66][i]), fix(x[i], 2), { color: STATE_INK[i], alpha: al * Math.min(1, Math.max(0, x[i] * 14 - 0.6)), dx: i === 2 ? 25 : i === 1 ? 14 : 0, dy: i === 2 ? 0 : i === 1 ? 15 : 17 }); }
  }

  lines(g, M, D, rho, al, o, W) {
    const T = o.T ?? 0;
    [[M.u2, M.l2, INK.one, 2], [M.u3, M.l3, INK.i, 3]].forEach(([u, l, ink, n]) => {
      const d = planeXY(u.map(z => z[0])), t = unit2(d), dir = D(onPlane(t[0], t[1])), far = 1.05; g.line(add(rho, dir, -far), add(rho, dir, far), ink, 0.5 * al, { width: 1.6 });
      const show = W.turnpt; g.arrow(rho, add(rho, dir, 0.8), ink, al * show, { width: 3.4 }); g.label('ru' + n, add(rho, dir, 0.9), tex(`u_${n}`), { color: ink, alpha: al * show });
      if (W.turnpt > 0.02) for (const s of [-1, 1]) for (const q of [0.35, 0.7, 1]) { const f = Math.exp(l[0] * T); g.ball(add(rho, dir, s * q * f), 4.4, ink, al * W.turnpt); }
    });
  }

  planes(g, M, D, rho, o, W) {
    const T = o.T ?? 0, al = W.cx, sh = W.shrink, unitPlate = 2.15, top = [0, 5.3, -0.4], p = M.u2.map(z => z[0]), q = M.u2.map(z => -z[1]), k = Math.min(0.5, 0.85 / Math.max(Math.hypot(...p), Math.hypot(...q)));
    const P1 = planeXY(p).map(x => x * k * L), P2 = planeXY(q).map(x => x * k * L), F = polar([[P1[0], P2[0]], [P1[1], P2[1]]]);
    const plane = m => {
      const th = F.th * m, co = Math.cos(th), si = Math.sin(th), S = F.S.map((r, i) => r.map((x, j) => (i === j ? unitPlate : 0) * (1 - m) + x * m)), c = mix(top, rho, m), fl = F.flip ? Math.cos(Math.PI * m) : 1, up = F.flip ? Math.sin(Math.PI * m) : 0;
      const vecOf = (x, y) => { const a = S[0][0] * x + S[0][1] * y * fl, b = S[1][0] * x + S[1][1] * y * fl; return [co * a - si * b, up * y * Math.hypot(S[0][1], S[1][1]), -(si * a + co * b)]; };
      return { c, at: z => add(c, vecOf(z[0], z[1])) };
    };
    const z = (() => { const e = Math.exp(M.alpha * sh * T), t = M.beta * T; return [e * Math.cos(t), e * Math.sin(t)]; })();
    const sheet = (Q, a, id, names) => {
      if (a < 0.01) return; const R = 1.5, n = 6;
      g.quad(Q.at([-R, -R]), Q.at([R, -R]), Q.at([R, R]), Q.at([-R, R]), '#8ea3b5', 0.035 * a);
      for (let i = -n / 2; i <= n / 2; i++) { const t = i * R / (n / 2), s = i === 0 ? 0.42 : 0.13; g.line(Q.at([t, -R]), Q.at([t, R]), INK.line, s * a, { width: 1.1 }); g.line(Q.at([-R, t]), Q.at([R, t]), INK.line, s * a, { width: 1.1 }); }
      const circle = []; for (let i = 0; i < 120; i++) { const t = i / 120 * 2 * Math.PI; circle.push(Q.at([Math.cos(t), Math.sin(t)])); }
      g.fan(Q.c, circle, INK.path, 0.03 * a, 0.0); g.poly(circle, INK.path, 0.55 * a, { closed: true, width: 1.7 });
      for (const s of this.q) { const t = -0.3 / 1.0, b = [s.z[0] * Math.cos(t) - s.z[1] * Math.sin(t), s.z[0] * Math.sin(t) + s.z[1] * Math.cos(t)], f = a * W.orbit * Math.min(1, s.age * 1.4, (s.life - s.age) * 1.4); g.line(Q.at(b), Q.at(s.z), '#c8d6a8', 0, { b: 0.42 * f, width: 1.4 }); }
      g.arrow(Q.c, Q.at([1, 0]), INK.one, a, { width: 3.4 }); g.arrow(Q.c, Q.at([0, 1]), INK.i, a, { width: 3.4 });
      g.label(id + '1', Q.at([names ? 1.18 : 1.22, 0]), names ? tex('\\mathrm{Re}\\,u_2') : tex('1'), { color: INK.one, alpha: a }); g.label(id + 'i', Q.at([0, names ? 1.17 : 1.22]), names ? tex('-\\mathrm{Im}\\,u_2') : tex('i'), { color: INK.i, alpha: a });
    };
    for (const s of this.q) { s.age += o.dt; if (s.age > s.life) this.freshZ(s); const t = o.dt * 0.75, c = Math.cos(t), n = Math.sin(t); s.z = [s.z[0] * c - s.z[1] * n, s.z[0] * n + s.z[1] * c]; }
    const A = plane(0), B = plane(this.lay), a0 = al * W.plate, a1 = al * W.laid; sheet(A, a0, 'h', false); sheet(B, a1, 'l', this.lay > 0.6);
    g.label('cp', A.at([-1.5, 1.5]), 'complex numbers', { color: '#b9c0ad', alpha: a0, x: 0, y: 1, dy: -4 });
    if (a1 > 0.02 && a0 > 0.02) for (const [w, ink] of [[[0, 0], INK.rho], [[1, 0], INK.one], [[0, 1], INK.i]]) g.dashed(A.at(w), B.at(w), ink, 0.34 * Math.min(a0 * 1.6, a1) * this.lay, { width: 1.1, gap: 0.34 });
    if (W.turnpt > 0.02) {
      const trail = []; for (let i = 0; i <= 60; i++) { const s = Math.max(0, T - (60 - i) / 60 * Math.min(T, M.turn * 0.45)), e = Math.exp(M.alpha * sh * s); trail.push([e * Math.cos(M.beta * s), e * Math.sin(M.beta * s)]); }
      for (const [Q, a, id] of [[A, a0, 'zt'], [B, a1 * this.lay, 'lt']]) {
        if (a < 0.02) continue; const h = Q.at(z), t = a * W.turnpt; g.poly(trail.map(w => Q.at(w)), INK.path, i => (i / 60) ** 1.5 * t, { width: 3.4 }); g.arrow(Q.c, h, INK.path, t, { width: 2.6, head: 0.36 }); g.ball(h, 5.6, INK.path, t);
        if (id === 'zt') g.label(id, Q.at(mul3(z, 1.3)), tex(sh > 0.5 ? 'e^{\\lambda_2T}' : `e^{${num(M.beta) === '1' ? '' : num(M.beta)}iT}`), { color: INK.path, alpha: t });
      }
      if (a1 > 0.02) g.dashed(A.at(z), B.at(z), INK.path, 0.5 * Math.min(a0, a1) * W.turnpt * this.lay, { width: 1.3, gap: 0.3 });
    }
  }

  jumps(g, M, P, n, al) {
    const y = powers(M.P, M.x0, 12), k = Math.min(11, Math.floor(n)), u = Math.min(1, (n - k) / 0.92), up = [0, 1, 0], pi = P(M.pi), arc = (a, b, t) => add(mix(a, b, t), up, Math.sin(Math.PI * t) * len(sub(b, a)) * 0.24);
    g.ball(pi, 5.4, INK.rho, al); g.label('pi', pi, tex('\\pi') + `<span class="val">${tex('= ' + vec(M.pi))}</span>`, { color: INK.rho, alpha: al, dy: 22 });
    for (let i = 0; i <= k; i++) {
      const a = P(y[i]), b = P(y[i + 1]), upto = i < k ? 1 : ease(u), pts = [], old = i < k ? Math.max(0.12, 0.8 * 0.72 ** (k - i)) : 1; for (let j = 0; j <= 30; j++) pts.push(arc(a, b, j / 30 * upto));
      g.poly(pts, INK.path, old * al, { width: 2.6 }); g.dot(a, 3.6, INK.path, al * Math.max(0.35, old)); if (i === k) { g.line(pi, pts[30], INK.path, 0.35 * al, { width: 1.2 }); g.ball(pts[30], 6, INK.path, al); g.label('yn', pts[30], tex(`y(${n - k > 0.5 ? k + 1 : k})`), { color: INK.path, alpha: al * Math.max(0, 1 - 4 * Math.min(u, 1 - u)), x: 0, dx: 14, dy: -16 }); }
    }
  }
}
const unit2 = d => { const l = Math.hypot(d[0], d[1]) || 1; return [d[0] / l, d[1] / l]; };
const mul3 = (z, k) => [z[0] * k, z[1] * k];
