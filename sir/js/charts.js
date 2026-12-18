// Small charts for the side column, and the first view (the chain run in both clocks). Plain canvas, same colours as the 3D window.
import { INK, STATE_INK } from '../../lib/stage.js';
import { STATES, powers, fix, num } from './math.js';
import { niceStep } from './cossin.js';

const NUM = 'KaTeX_Main, "Times New Roman", serif', VAR = 'italic', WORD = 'Geist, system-ui, sans-serif', SOFT = 'rgba(246,243,236,.62)', FAINT = 'rgba(246,243,236,.14)';
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };
export function fit(canvas) {
  const d = Math.min(2, window.devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight; if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) { canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); }
  const c = canvas.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h); return { c, w, h };
}
function text(c, s, x, y, o = {}) { c.font = `${o.style || ''} ${o.weight || ''} ${o.size || 12}px ${o.font || NUM}`; c.fillStyle = o.color || SOFT; c.textAlign = o.align || 'left'; c.textBaseline = o.base || 'middle'; c.fillText(s, x, y); }
function line(c, pts, color, w = 1.6, dash) { c.strokeStyle = color; c.lineWidth = w; c.setLineDash(dash || []); c.lineJoin = 'round'; c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke(); c.setLineDash([]); }
function dot(c, x, y, r, color, ring) { c.beginPath(); c.arc(x, y, r, 0, 2 * Math.PI); c.fillStyle = color; c.fill(); if (ring) { c.strokeStyle = ring; c.lineWidth = 1.5; c.stroke(); } }
function frame(c, b, xs, ys, xname) {
  c.strokeStyle = FAINT; c.lineWidth = 1; c.strokeRect(b.x + 0.5, b.y + 0.5, b.w, b.h);
  for (const [v, s] of ys) { const y = b.Y(v); if (y > b.y - 1 && y < b.y + b.h + 1) text(c, s, b.x - 7, y, { align: 'right', size: 12.5 }); }
  for (const [v, s] of xs) text(c, s, b.X(v), b.y + b.h + 13, { align: 'center', size: 12.5 });
  if (xname) text(c, xname, b.x + b.w, b.y + b.h + 13, { align: 'right', size: 14, style: VAR });
}
const box = (x, y, w, h, x0, x1, y0, y1) => ({ x, y, w, h, X: v => x + (v - x0) / (x1 - x0) * w, Y: v => y + h - (v - y0) / (y1 - y0) * h });
const ticks = (max, n) => { const s = niceStep(max, n), out = []; for (let v = 0; v <= max * 0.93; v += s) out.push([v, num(v, 2)]); return out; };

/* the three chances as time goes on */
export function curves(canvas, M, T, max, shrink = 1) {
  const { c, w, h } = fit(canvas), N = 160, ts = Array.from({ length: N + 1 }, (_, i) => max * i / N), xs = ts.map(t => M.at(t, shrink));
  let lo = 0, hi = 1; if (!shrink) { lo = Math.min(0, ...xs.flat()); hi = Math.max(1, ...xs.flat()); } const b = box(34, 8, w - 46, h - 32, 0, max, lo, hi);
  frame(c, b, ticks(max, 4), shrink ? [[0, '0'], [0.5, '.5'], [1, '1']] : [[0, '0'], [1, '1']], 'T');
  c.save(); c.beginPath(); c.rect(b.x, b.y - 3, b.w + 4, b.h + 6); c.clip();
  for (let j = 0; j < 3; j++) { line(c, [[b.x, b.Y(M.rho[j])], [b.x + b.w, b.Y(M.rho[j])]], rgba(STATE_INK[j], 0.45), 1, [2, 4]); line(c, ts.map((t, i) => [b.X(t), b.Y(xs[i][j])]), STATE_INK[j], 2); }
  if (T !== null) { const x = b.X(Math.min(T, max)), now = M.at(Math.min(T, max), shrink); line(c, [[x, b.y], [x, b.y + b.h]], 'rgba(246,243,236,.4)', 1); for (let j = 0; j < 3; j++) dot(c, x, b.Y(now[j]), 3.6, STATE_INK[j], '#141811'); }
  c.restore();
}
/* Re and Im of the turning number */
export function turnChart(canvas, M, T) {
  const { c, w, h } = fit(canvas), N = 200, max = M.complex ? M.turn : Math.min(60, M.settle), sh = 0, b = box(34, 8, w - 46, h - 32, 0, max, M.complex ? -1.15 : -0.05, 1.15), f = t => M.parts(t, sh);
  frame(c, b, ticks(max, 4), M.complex ? [[-1, '−1'], [0, '0'], [1, '1']] : [[0, '0'], [1, '1']], 'T'); line(c, [[b.x, b.Y(0)], [b.x + b.w, b.Y(0)]], FAINT, 1);
  [INK.one, INK.i].forEach((ink, j) => line(c, Array.from({ length: N + 1 }, (_, i) => [b.X(max * i / N), b.Y(f(max * i / N)[j])]), ink, 2.2));
  if (T !== null) { const v = f(T), x = b.X(T); line(c, [[x, b.y], [x, b.y + b.h]], 'rgba(246,243,236,.4)', 1); v.forEach((y, j) => dot(c, x, b.Y(y), 4, [INK.one, INK.i][j], '#141811')); }
}
export function jumpChart(canvas, M, n) {
  const { c, w, h } = fit(canvas), y = powers(M.P, M.x0, 12), b = box(34, 10, w - 46, h - 34, -0.3, 12.3, 0, 1); frame(c, b, [0, 3, 6, 9].map(v => [v, String(v)]), [[0, '0'], [0.5, '.5'], [1, '1']], 'n'); const k = Math.floor(n + 1e-6);
  for (let j = 0; j < 3; j++) { line(c, y.map((v, i) => [b.X(i), b.Y(v[j])]), rgba(STATE_INK[j], 0.3), 1.3); y.forEach((v, i) => dot(c, b.X(i), b.Y(v[j]), i === k ? 4.6 : 2.6, rgba(STATE_INK[j], i <= k ? 1 : 0.35))); }
}
/* one state's chance, taken apart: rho, then the cos part, then the sin part */
export function partsChart(canvas, M, j, T, max, sh) {
  const { c, w, h } = fit(canvas), N = 170, ts = Array.from({ length: N + 1 }, (_, i) => max * i / N), p = ts.map(t => M.parts(t, sh)), r = M.rho[j], A = p.map(v => M.E1[j] * v[0]), B = p.map(v => M.E2[j] * v[1]), all = A.concat(B, A.map((v, i) => v + B[i]));
  let lo = Math.min(...all, -0.02) + r, hi = Math.max(...all, 0.02) + r; const m = (hi - lo) * 0.1; lo -= m; hi += m; const b = box(34, 6, w - 44, h - (j === 2 ? 24 : 12), 0, max, lo, hi);
  c.strokeStyle = FAINT; c.strokeRect(b.x + 0.5, b.y + 0.5, b.w, b.h); if (j === 2) { for (const [v, s] of ticks(max, 4)) text(c, s, b.X(v), b.y + b.h + 12, { align: 'center', size: 12 }); text(c, 'T', b.x + b.w, b.y + b.h + 12, { align: 'right', size: 14, style: VAR }); }
  line(c, [[b.x, b.Y(r)], [b.x + b.w, b.Y(r)]], rgba(INK.rho, 0.8), 1.2, [3, 4]); text(c, 'ρ', b.x - 7, b.Y(r), { align: 'right', size: 14, style: VAR, color: INK.rho });
  c.save(); c.beginPath(); c.rect(b.x, b.y, b.w + 1, b.h); c.clip();
  line(c, ts.map((t, i) => [b.X(t), b.Y(r + A[i])]), rgba(INK.one, 0.55), 1.5); line(c, ts.map((t, i) => [b.X(t), b.Y(r + B[i])]), rgba(INK.i, 0.55), 1.5); line(c, ts.map((t, i) => [b.X(t), b.Y(r + A[i] + B[i])]), STATE_INK[j], 2.4);
  const v = M.parts(T, sh), a = M.E1[j] * v[0], d = M.E2[j] * v[1], x = b.X(T); line(c, [[x, b.y], [x, b.y + b.h]], 'rgba(246,243,236,.22)', 1);
  line(c, [[x - 3, b.Y(r)], [x - 3, b.Y(r + a)]], INK.one, 5); line(c, [[x + 3, b.Y(r + a)], [x + 3, b.Y(r + a + d)]], INK.i, 5); line(c, [[x - 5, b.Y(r + a)], [x + 5, b.Y(r + a)]], 'rgba(246,243,236,.5)', 1); dot(c, x, b.Y(r + a + d), 4.4, STATE_INK[j], '#141811');
  c.restore();
}

/* ---------- the first view: one run of the chain, in both clocks ---------- */
export class ChainView {
  constructor() { this.tok = null; this.s0 = 0; this.k0 = 0; this.n = 400; }
  span(sim) { return sim.at[this.n - 1]; }
  time(sim, f) { return this.span(sim) * f ** 1.9; }
  index(sim, t) { let a = 0, b = sim.wait.length; while (a < b - 1) { const m = (a + b) >> 1; if (sim.at[m] <= t) a = m; else b = m; } return a; }
  shares(sim, t) { const k = this.index(sim, t), time = [0, 0, 0], visits = [0, 0, 0]; for (let i = 0; i <= k; i++) { time[sim.path[i]] += i < k ? sim.wait[i] : t - sim.at[k]; visits[sim.path[i]]++; } return { k, time: time.map(v => v / Math.max(t, 1e-9)), visits: visits.map(v => v / (k + 1)) }; }
  draw(canvas, M, sim, f, dt, left, still) {
    const { c, w, h } = fit(canvas), t = this.time(sim, f), { k, time, visits } = this.shares(sim, t), smooth = still ? 1 : 1 - Math.exp(-dt * 11);
    const gx = left + (w - left) * 0.27, gy = h * 0.3, R = Math.min(h * 0.215, (w - left) * 0.18), at = [[gx - R, gy + R * 0.62], [gx + R, gy + R * 0.62], [gx, gy - R * 0.86]];
    const glow = (on, color, blur) => { c.shadowColor = on ? color : 'transparent'; c.shadowBlur = on ? blur : 0; };
    // the states and the moves between them
    for (let i = 0; i < 3; i++) for (const j of [(i + 1) % 3, (i + 2) % 3]) {
      const rate = M.A[i][j]; if (rate < 0.005) continue; const [x0, y0] = at[i], [x1, y1] = at[j], dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), nx = dy / L, ny = -dx / L, bow = L * 0.17 * -1, mx = (x0 + x1) / 2 - nx * bow, my = (y0 + y1) / 2 - ny * bow;
      const q = u => [(1 - u) ** 2 * x0 + 2 * u * (1 - u) * mx + u * u * x1, (1 - u) ** 2 * y0 + 2 * u * (1 - u) * my + u * u * y1], u0 = 26 / L, u1 = 1 - 31 / L, pts = []; for (let s = 0; s <= 30; s++) pts.push(q(u0 + (u1 - u0) * s / 30));
      const here = sim.path[k] === i && sim.path[k + 1] === j, lw = 1.2 + 0.55 * Math.min(10, rate), e = pts[30], e0 = pts[27], an = Math.atan2(e[1] - e0[1], e[0] - e0[0]), hs = 8 + lw * 1.1; glow(here, STATE_INK[i], 14); line(c, pts.slice(0, 29), rgba(STATE_INK[i], here ? 0.95 : 0.5), lw);
      c.fillStyle = rgba(STATE_INK[i], here ? 0.95 : 0.6); c.beginPath(); c.moveTo(e[0] + 4 * Math.cos(an), e[1] + 4 * Math.sin(an)); c.lineTo(e[0] - hs * Math.cos(an - 0.42), e[1] - hs * Math.sin(an - 0.42)); c.lineTo(e[0] - hs * Math.cos(an + 0.42), e[1] - hs * Math.sin(an + 0.42)); c.fill(); glow(false);
      const mid = q(0.5), ox = -nx * Math.sign(bow), oy = -ny * Math.sign(bow); text(c, num(rate, 2), mid[0] + ox * (18 + lw), mid[1] + oy * (18 + lw), { size: 18, align: 'center', color: '#f6f3ec' });
    }
    const cur = sim.path[k]; if (!this.tok || still) this.tok = at[cur].slice(); const far = Math.hypot(this.tok[0] - at[cur][0], this.tok[1] - at[cur][1]); this.tok = this.tok.map((v, i) => v + (at[cur][i] - v) * smooth);
    for (let i = 0; i < 3; i++) { const on = i === cur; glow(on, STATE_INK[i], 26); dot(c, ...at[i], 22, on ? STATE_INK[i] : '#1d2218', STATE_INK[i]); glow(false); text(c, STATES[i], at[i][0], at[i][1] + 1, { size: 21, style: VAR, align: 'center', color: on ? '#141811' : STATE_INK[i] }); }
    if (far > 14) { glow(true, INK.path, 18); dot(c, ...this.tok, 7, INK.path); glow(false); }

    // shares so far, with the value they go to
    const bx = left + (w - left) * 0.57, bw = w - bx - 74, by = Math.max(40, h * 0.3 - 128); const group = (y, title, v, goal, sym) => {
      text(c, title, bx, y, { font: WORD, size: 14, color: '#f6f3ec' }); text(c, sym, bx + bw, y, { size: 16, style: VAR, align: 'right', color: INK.rho });
      for (let j = 0; j < 3; j++) { const yy = y + 28 + j * 27; text(c, STATES[j], bx, yy, { size: 16, style: VAR, color: STATE_INK[j] }); const x = bx + 24, W = bw - 24; c.fillStyle = 'rgba(246,243,236,.06)'; c.fillRect(x, yy - 8, W, 16); glow(true, STATE_INK[j], 8); c.fillStyle = rgba(STATE_INK[j], 0.85); c.fillRect(x, yy - 8, W * v[j], 16); glow(false); const gxx = x + W * goal[j]; line(c, [[gxx, yy - 12], [gxx, yy + 12]], INK.rho, 2.4); text(c, fix(v[j], 3), bx + bw + 12, yy, { size: 15, color: '#f6f3ec' }); }
    };
    group(by, 'Share of time in each state', time, M.rho, 'ρ'); group(by + 138, 'Share of visits to each state', visits, M.pi, 'π');

    // the same run in both clocks
    const x0 = left + 8, W = w - x0 - 40, y1 = h * 0.55, y2 = y1 + Math.min(104, h * 0.125), bh = 24, show = 20, kf = k + Math.min(1, (t - sim.at[k]) / Math.max(1e-9, sim.wait[k])), i0 = Math.max(0, kf - show), g0 = Math.floor(i0), t0 = i0 <= 0 ? 0 : sim.at[g0] + (i0 - g0) * sim.wait[g0]; const want = [t0, Math.max(1.2, t - t0)];
    const X = v => x0 + (v - want[0]) / want[1] * W * 0.985, cell = W / (show + 1), K = i => x0 + (i - i0) * cell;
    text(c, 'Continuous time', x0, y1 - 26, { font: WORD, size: 14, color: '#f6f3ec' }); text(c, 'each stay as long as it lasted', x0 + 112, y1 - 26, { font: WORD, size: 13 }); text(c, 'Discrete time', x0, y2 + bh + 22, { font: WORD, size: 14, color: '#f6f3ec' }); text(c, 'the same stays, one step each', x0 + 100, y2 + bh + 22, { font: WORD, size: 13 });
    c.save(); c.beginPath(); c.rect(x0, y1 - 16, W + 2, y2 + bh + 6 - y1 + 16); c.clip();
    for (let i = Math.max(0, g0); i <= k; i++) { const s = sim.path[i], a = X(sim.at[i]), b = X(Math.min(t, sim.at[i + 1])), q = K(i); c.beginPath(); c.moveTo(a, y1 + bh + 2); c.lineTo(b, y1 + bh + 2); c.lineTo(q + cell - 3, y2 - 2); c.lineTo(q, y2 - 2); c.fillStyle = rgba(STATE_INK[s], i === k ? 0.2 : 0.09); c.fill(); glow(i === k, STATE_INK[s], 14); c.fillStyle = rgba(STATE_INK[s], i === k ? 1 : 0.78); c.fillRect(a, y1, Math.max(0.8, b - a - 1), bh); c.fillRect(q, y2, cell - 3, bh); glow(false); text(c, STATES[s], q + cell / 2 - 1.5, y2 + bh / 2 + 1, { size: 15, style: VAR, align: 'center', color: '#141811' }); if (b - a > 22) text(c, STATES[s], (a + b) / 2, y1 + bh / 2 + 1, { size: 15, style: VAR, align: 'center', color: '#141811' }); }
    c.restore(); return { t, k, time, visits };
  }
}
