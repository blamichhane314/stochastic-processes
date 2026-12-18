// A chain on S, I, R, for any rates. Row vectors: u A = lambda u.
// rate[i] is how fast state i is left; fwd[i] is the probability that the next state is the next one in
// S -> I -> R -> S (the rest goes the other way). It starts with rate (4, 5, 1) and fwd (1, 1, 1).

export const STATES = ['S', 'I', 'R'];
export const HW = { rate: [4, 5, 1], fwd: [1, 1, 1] };

// complex numbers as [re, im]
export const cadd = (p, q) => [p[0] + q[0], p[1] + q[1]];
export const csub = (p, q) => [p[0] - q[0], p[1] - q[1]];
export const cmul = (p, q) => [p[0] * q[0] - p[1] * q[1], p[0] * q[1] + p[1] * q[0]];
export const cdiv = (p, q) => { const d = q[0] * q[0] + q[1] * q[1]; return [(p[0] * q[0] + p[1] * q[1]) / d, (p[1] * q[0] - p[0] * q[1]) / d]; };
export const cabs = p => Math.hypot(p[0], p[1]);
export const conj = p => [p[0], -p[1]];

export const rowTimes = (x, M) => [0, 1, 2].map(j => x[0] * M[0][j] + x[1] * M[1][j] + x[2] * M[2][j]);
export const corner = i => [0, 1, 2].map(j => (i === j ? 1 : 0));

// A row vector u with u (A - lambda I) = 0 is orthogonal to every column, so it is the cross product of two columns.
function eigenRow(A, l) {
  const col = j => [0, 1, 2].map(i => csub([A[i][j], 0], i === j ? l : [0, 0]));
  let best = null, size = -1;
  for (const [j, k] of [[0, 1], [1, 2], [0, 2]]) {
    const p = col(j), q = col(k);
    const u = [0, 1, 2].map(i => csub(cmul(p[(i + 1) % 3], q[(i + 2) % 3]), cmul(p[(i + 2) % 3], q[(i + 1) % 3])));
    const n = Math.hypot(...u.map(cabs));
    if (n > size) { size = n; best = u; }
  }
  const big = Math.max(...best.map(cabs));
  const d = cabs(best[0]) > 0.03 * big ? best[0] : best.reduce((m, z) => (cabs(z) > cabs(m) ? z : m));
  return best.map(z => cdiv(z, d));      // first entry 1
}

export function model(rate, fwd, start = 0) {
  const P = [[0, fwd[0], 1 - fwd[0]], [1 - fwd[1], 0, fwd[1]], [fwd[2], 1 - fwd[2], 0]];
  const A = P.map((row, i) => row.map((v, j) => (i === j ? -rate[i] : rate[i] * v)));
  // det(A - lambda I) = -lambda (lambda^2 + s lambda + q); q is the sum of the three 2 x 2 minors, and rho is their shares
  const minors = [A[1][1] * A[2][2] - A[1][2] * A[2][1], A[0][0] * A[2][2] - A[0][2] * A[2][0], A[0][0] * A[1][1] - A[0][1] * A[1][0]];
  const s = rate[0] + rate[1] + rate[2], q = minors[0] + minors[1] + minors[2];
  const rho = minors.map(m => m / q);
  const flow = rho.map((r, i) => r * rate[i]), total = flow[0] + flow[1] + flow[2], pi = flow.map(v => v / total);
  const disc = s * s - 4 * q, repeated = Math.abs(disc) < 1e-7 * s * s, complex = !repeated && disc < 0;
  const alpha = -s / 2, beta = repeated ? 0 : Math.sqrt(Math.abs(disc)) / 2;
  const l2 = complex ? [alpha, beta] : [alpha + beta, 0], l3 = complex ? [alpha, -beta] : [alpha - beta, 0];
  // when A shrinks the whole plane by one number, every direction is an eigenvector; two of them are named here
  const every = repeated && [0, 1].every(i => { const w = rowTimes(PLANE[i], A); return w.every((v, j) => Math.abs(v - alpha * PLANE[i][j]) < 1e-7 * s); });
  const u2 = every ? [[1, 0], [-1, 0], [0, 0]] : eigenRow(A, l2), u3 = every ? [[1, 0], [0, 0], [-1, 0]] : complex ? u2.map(conj) : eigenRow(A, l3);
  // x(T) = rho + e^{alpha T} (a C(T) + g S(T)), a = x(0) - rho, g = x(0) A - alpha a,
  // C, S = cos, sin/beta (complex), 1, T (repeated), cosh, sinh/beta (real)
  const x0 = corner(start), a = x0.map((v, i) => v - rho[i]), v0 = rowTimes(x0, A), g = v0.map((v, i) => v - alpha * a[i]);
  const b = complex ? g.map(v => v / beta) : null;
  // a and b are 2 Re(c2 u2) and -2 Im(c2 u2)
  let c2 = null, c3 = null;
  if (!repeated) {
    const d0 = [a[0], 0], d1 = [a[1], 0], det = csub(cmul(u2[0], u3[1]), cmul(u3[0], u2[1]));
    c2 = cdiv(csub(cmul(d0, u3[1]), cmul(u3[0], d1)), det); c3 = cdiv(csub(cmul(u2[0], d1), cmul(d0, u2[1])), det);
  }
  const parts = (T, shrink = 1) => {
    const e = Math.exp(alpha * shrink * T);
    if (complex) return [e * Math.cos(beta * T), e * Math.sin(beta * T)];
    if (repeated) return [e, e * T];
    return [Math.exp(l2[0] * T), Math.exp(l3[0] * T)];
  };
  const E1 = complex || repeated ? a : u2.map(z => c2[0] * z[0]), E2 = complex ? b : repeated ? g : u3.map(z => c3[0] * z[0]);
  const at = (T, shrink = 1) => { const [f, h] = parts(T, shrink); return rho.map((r, i) => r + E1[i] * f + E2[i] * h); };
  // the jump chain: 1 and the roots of mu^2 + mu + det P
  const detP = fwd[0] * fwd[1] * fwd[2] + (1 - fwd[0]) * (1 - fwd[1]) * (1 - fwd[2]), dP = 1 - 4 * detP;
  const mu = dP < 0 ? { complex: true, re: -0.5, im: Math.sqrt(-dP) / 2, size: Math.sqrt(detP) } : { complex: false, hi: (-1 + Math.sqrt(dP)) / 2, lo: (-1 - Math.sqrt(dP)) / 2 };
  return {
    rate, fwd, start, P, A, s, q, disc, repeated, every, complex, alpha, beta, l2, l3, u2, u3, rho, pi, x0, a, b, g, c2, c3, E1, E2, parts, at, mu, detP,
    turn: complex ? 2 * Math.PI / beta : Infinity,                        // time of one full turn
    settle: 6 / (complex || repeated ? -alpha : -l2[0]),                  // time for the slowest part to fall to e^{-6}
  };
}

// The plane of differences (entries add to 0). e1 points from S to I, e2 from the middle of S and I to R.
export const PLANE = [[-1, 1, 0].map(v => v / Math.SQRT2), [-1, -1, 2].map(v => v / Math.sqrt(6))];
export const onPlane = (X, Y) => [0, 1, 2].map(i => X * PLANE[0][i] + Y * PLANE[1][i]);
export const planeXY = d => PLANE.map(e => d[0] * e[0] + d[1] * e[1] + d[2] * e[2]);
export function powers(P, x0, n) { const out = [x0]; for (let k = 0; k < n; k++) out.push(rowTimes(out[k], P)); return out; }

export function random(seed) {
  let a = seed | 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export function simulate(M, n, seed) {
  const r = random(seed), path = [M.start], wait = [], at = [0];
  for (let k = 0; k < n; k++) {
    const i = path[k]; wait.push(-Math.log(1 - r()) / M.rate[i]); at.push(at[k] + wait[k]);
    path.push(r() < M.fwd[i] ? (i + 1) % 3 : (i + 2) % 3);
  }
  return { path, wait, at };
}

// ---------- numbers as TeX ----------
export function num(v, d = 3) {
  if (Math.abs(v - Math.round(v)) < 5e-7) return String(Math.round(v) + 0);
  const t = v.toFixed(d); return Number(t) === 0 ? '0' : String(Number(t));
}
export const fix = (v, d = 4) => (Math.abs(v) < 0.5 * 10 ** -d ? (0).toFixed(d) : v.toFixed(d));
export function cnum(z, d = 3) {
  const re = Math.abs(z[0]) < 5e-7 ? 0 : z[0], im = Math.abs(z[1]) < 5e-7 ? 0 : z[1];
  if (!im) return num(re, d);
  const m = Math.abs(im), i = (Math.abs(m - 1) < 5e-7 ? '' : num(m, d)) + 'i';
  return re ? `${num(re, d)} ${im < 0 ? '-' : '+'} ${i}` : (im < 0 ? '-' : '') + i;
}
// the smallest whole number that clears every fraction, or 0 if none up to 400 does
export function denominator(list) {
  for (let d = 1; d <= 400; d++) if (list.every(v => Math.abs(v * d - Math.round(v * d)) < 1e-8 * d)) return d;
  return 0;
}
export function vec(v, d = 3) {
  const n = denominator(v);
  if (n > 1) return `\\tfrac{1}{${n}}(${v.map(x => num(x * n)).join(',\\,')})`;
  return `(${v.map(x => num(x, d)).join(',\\,')})`;
}
export function cfrac(z) { const n = denominator(z); return n > 1 ? `\\tfrac{1}{${n}}(${cnum(z.map(x => x * n))})` : cnum(z); }
export const matrix = M => `\\begin{pmatrix} ${M.map(r => r.map(v => num(v, 2)).join(' & ')).join(' \\\\ ')} \\end{pmatrix}`;
