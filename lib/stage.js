// The 3D window. Everything is redrawn from the numbers on every frame: a scene calls line, face, arrow, dot, glow
// and label with points in space, so a change in the rates moves the picture without any jump.
// Bloom and the camera follow the kit of the graph generators app (genlab/ar-explorer/app/js/arch-kit.js).
import * as THREE from './vendor/three/three.module.js';

export const INK = {
  S: '#86bbea', I: '#f08a6c', R: '#cfd6c0',       // the three states
  rho: '#eac77d', one: '#6fd0c6', i: '#b9a0ee',    // rho; the number 1, Re, cos; the number i, Im, sin
  path: '#fbf5e6', side: '#f2765a', line: '#aab396', dim: '#7d876d',
};
export const STATE_INK = [INK.S, INK.I, INK.R];
const FOV = 30, TAN = Math.tan(FOV * Math.PI / 360);
const seen = new Map();
export function rgb(c) {
  if (typeof c !== 'string') return c;
  let v = seen.get(c); if (!v) { const n = parseInt(c.slice(1), 16); v = [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; seen.set(c, v); }
  return v;
}
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const len = a => Math.hypot(a[0], a[1], a[2]);
export const unit = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const ease = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };

const BLEND = { transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
/* Colours go out multiplied by their opacity; `soft` 1 adds light, 0 covers. */
class Batch {
  constructor(max, stride, names, quad, vertexShader, fragmentShader, uniforms, order) {
    this.max = max; this.stride = stride; this.data = new Float32Array(max * stride); this.n = 0;
    const g = new THREE.InstancedBufferGeometry(); this.buf = new THREE.InstancedInterleavedBuffer(this.data, stride, 1); this.buf.setUsage(THREE.DynamicDrawUsage);
    g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(quad), 3));
    let o = 0; for (const [name, size] of names) { g.setAttribute(name, new THREE.InterleavedBufferAttribute(this.buf, size, o)); o += size; }
    this.geo = g; this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...BLEND, uniforms, vertexShader, fragmentShader }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
  }
  flush() { this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0; this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, this.n * this.stride); this.buf.needsUpdate = true; }
}

class Bloom {
  constructor() {
    const quad = new THREE.BufferGeometry(); quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const pass = (uniforms, frag, o = {}) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, ...o,
      vertexShader: 'varying vec2 uv_; void main() { uv_ = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 uv_;' + frag });
    this.blur = pass({ src: { value: null }, step_: { value: new THREE.Vector2() } }, `uniform sampler2D src; uniform vec2 step_;
      void main() { vec3 c = texture2D(src, uv_).rgb * .196; c += (texture2D(src, uv_ + step_ * 1.41).rgb + texture2D(src, uv_ - step_ * 1.41).rgb) * .297;
        c += (texture2D(src, uv_ + step_ * 3.29).rgb + texture2D(src, uv_ - step_ * 3.29).rgb) * .0945; c += (texture2D(src, uv_ + step_ * 5.18).rgb + texture2D(src, uv_ - step_ * 5.18).rgb) * .0104; gl_FragColor = vec4(c, 1.); }`);
    this.mix = pass({ a: { value: null }, b: { value: null }, c: { value: null }, gain: { value: new THREE.Vector3(0.46, 0.32, 0.26) } }, `uniform sampler2D a, b, c; uniform vec3 gain;
      void main() { vec3 g = texture2D(a, uv_).rgb * gain.x + texture2D(b, uv_).rgb * gain.y + texture2D(c, uv_).rgb * gain.z;
        g = 1. - exp(-max(mix(vec3(dot(g, vec3(.3, .6, .1))), g, 1.4), 0.)); g += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.; g = max(g, 0.); gl_FragColor = vec4(g, max(g.r, max(g.g, g.b))); }`,
      { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
    this.mesh = new THREE.Mesh(quad, this.blur); this.mesh.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.mesh); this.cam = new THREE.Camera(); this.t = [];
  }
  size(w, h) {
    if (this.copy) this.copy.dispose(); for (const p of this.t) for (const x of p) x.dispose();
    this.copy = new THREE.FramebufferTexture(w, h); this.copy.minFilter = this.copy.magFilter = THREE.LinearFilter;
    this.t = [2, 4, 8].map(d => [0, 1].map(() => new THREE.WebGLRenderTarget(Math.max(1, Math.round(w / d)), Math.max(1, Math.round(h / d)), { type: THREE.HalfFloatType, depthBuffer: false })));
  }
  run(r) {
    const auto = r.autoClear; r.autoClear = false; r.copyFramebufferToTexture(this.copy);
    let src = this.copy; this.mesh.material = this.blur; const u = this.blur.uniforms;
    for (const [x, y] of this.t) {
      u.src.value = src; u.step_.value.set(1 / x.width, 0); r.setRenderTarget(x); r.render(this.scene, this.cam);
      u.src.value = x.texture; u.step_.value.set(0, 1 / x.height); r.setRenderTarget(y); r.render(this.scene, this.cam); src = y.texture;
    }
    r.setRenderTarget(null); this.mesh.material = this.mix; ['a', 'b', 'c'].forEach((n, i) => { this.mix.uniforms[n].value = this.t[i][1].texture; });
    r.render(this.scene, this.cam); r.autoClear = auto;
  }
}

const COMMON = 'vec4 paint(vec3 c, float a, float soft) { return vec4(c * a, a * (1. - soft)); }';
export class Stage {
  constructor(canvas, labels, o = {}) {
    this.c = canvas; this.box = labels; this.still = !!o.still; this.pad = o.pad || { top: 0, bottom: 0, left: 0 };
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: this.still });
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(FOV, 1, 0.1, 400); this.bloom = new Bloom();
    const U = this.U = { res: { value: new THREE.Vector2(1, 1) }, dpr: { value: 1 } };
    this.lines = new Batch(14000, 13, [['p0', 3], ['p1', 3], ['c', 3], ['al', 2], ['w', 1], ['soft', 1]], [-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], `
      attribute vec3 p0, p1, c; attribute vec2 al; attribute float w, soft; uniform vec2 res; uniform float dpr;
      varying vec3 vc; varying float va, vs, side, hw;
      void main() {
        vec4 a = modelViewMatrix * vec4(p0, 1.), b = modelViewMatrix * vec4(p1, 1.); float near = -.1;
        if (a.z > near && b.z > near) { gl_Position = vec4(2., 2., 2., 1.); return; }
        if (a.z > near) a = mix(a, b, (near - a.z) / (b.z - a.z)); else if (b.z > near) b = mix(b, a, (near - b.z) / (a.z - b.z));
        vec4 ca = projectionMatrix * a, cb = projectionMatrix * b, q = position.y < .5 ? ca : cb;
        vec2 d = (cb.xy / cb.w - ca.xy / ca.w) * res; float l = length(d); d = l > 1e-3 ? d / l : vec2(1., 0.);
        hw = w * dpr * .5; float e = hw + 1.; side = position.x * e; vc = c; vs = soft; va = position.y < .5 ? al.x : al.y;
        q.xy += vec2(-d.y, d.x) * position.x * e * 2. / res * q.w; gl_Position = q;
      }`, `varying vec3 vc; varying float va, vs, side, hw; ${COMMON}
      void main() { gl_FragColor = paint(vc, va * min(1., hw * 2.) * (1. - smoothstep(max(hw - .5, 0.), hw + .5, abs(side))), vs); }`, U, 2);
    this.dots = new Batch(3000, 9, [['p', 3], ['c', 3], ['a', 1], ['r', 1], ['soft', 1]], [-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], `
      attribute vec3 p, c; attribute float a, r, soft; uniform vec2 res; uniform float dpr; varying vec3 vc; varying float va, vs, pr; varying vec2 q;
      void main() { vec4 v = projectionMatrix * modelViewMatrix * vec4(p, 1.); pr = r * dpr + 1.; q = position.xy; vc = c; va = a; vs = soft; v.xy += position.xy * pr * 2. / res * v.w; gl_Position = v; }`, `
      varying vec3 vc; varying float va, vs, pr; varying vec2 q; ${COMMON}
      void main() { float d = length(q), k = vs > .5 ? pow(max(0., 1. - d), 2.4) : 1. - smoothstep(1. - 2. / pr, 1., d); if (k <= 0.) discard; gl_FragColor = paint(vc, va * k, vs); }`, U, 4);
    const M = 24000; this.tri = { max: M, n: 0, p: new Float32Array(M * 3), c: new Float32Array(M * 4) };
    const g = this.tri.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.tri.p, 3)); g.setAttribute('col', new THREE.BufferAttribute(this.tri.c, 4));
    this.tri.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...BLEND, vertexShader: 'attribute vec4 col; varying vec4 vc; void main() { vc = col; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec4 vc; ${COMMON} void main() { gl_FragColor = paint(vc.rgb, vc.a, 1.); }` }));
    this.cone = { max: 6000, n: 0, p: new Float32Array(18000), c: new Float32Array(24000) };
    const h = this.cone.geo = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.BufferAttribute(this.cone.p, 3)); h.setAttribute('col', new THREE.BufferAttribute(this.cone.c, 4));
    this.cone.mesh = new THREE.Mesh(h, new THREE.ShaderMaterial({ ...BLEND, side: THREE.FrontSide, vertexShader: 'attribute vec4 col; varying vec4 vc; void main() { vc = col; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec4 vc; ${COMMON} void main() { gl_FragColor = paint(vc.rgb, vc.a, 0.); }` }));
    for (const b of [this.tri, this.cone]) { b.mesh.frustumCulled = false; this.scene.add(b.mesh); } this.tri.mesh.renderOrder = 1; this.cone.mesh.renderOrder = 3;
    this.scene.add(this.lines.mesh, this.dots.mesh);
    this.tags = new Map(); this.user = { az: 0, el: 0, zoom: 1, x: 0, y: 0 }; this.spin = { az: 0, el: 0 }; this.now = null;
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(canvas.parentElement); this.pointer(); this.resize();
  }
  resize() {
    const b = this.c.parentElement.getBoundingClientRect(); this.W = Math.max(1, b.width); this.H = Math.max(1, b.height);
    this.r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); this.r.setSize(this.W, this.H, false); this.bloom.size(this.c.width, this.c.height);
    this.cam.aspect = this.W / this.H; this.cam.setViewOffset(this.W, this.H, -this.pad.left / 2, (this.pad.bottom - this.pad.top) / 2, this.W, this.H);
    if (this.onresize) this.onresize();
  }
  pointer() {
    const c = this.c; let d = null; c.style.touchAction = 'none'; c.style.cursor = 'grab';
    c.addEventListener('pointerdown', e => { d = { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey }; this.spin = { az: 0, el: 0 }; c.setPointerCapture(e.pointerId); c.style.cursor = 'grabbing'; });
    c.addEventListener('pointermove', e => {
      if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY;
      if (d.pan) { const k = (this.now ? this.now.dist : 20) * TAN * 2 / this.H; this.user.x -= dx * k; this.user.y += dy * k; return; }
      this.user.az -= dx * 0.005; this.user.el = Math.max(-1.3, Math.min(1.5, this.user.el + dy * 0.004)); this.spin = { az: -dx * 0.005 * 60, el: dy * 0.004 * 60 }; d.t = performance.now();
    });
    const up = () => { if (d && performance.now() - (d.t || 0) > 60) this.spin = { az: 0, el: 0 }; d = null; c.style.cursor = 'grab'; if (this.returns) this.recentre(); };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('contextmenu', e => e.preventDefault());
    c.addEventListener('dblclick', () => this.recentre());
    c.addEventListener('wheel', e => { const page = document.documentElement; if (!e.ctrlKey && page.scrollHeight > page.clientHeight + 4) return; e.preventDefault(); this.user.zoom = Math.max(0.3, Math.min(2.6, this.user.zoom * Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * (e.ctrlKey ? 0.008 : 0.0014)))); }, { passive: false });
    this.dragging = () => !!d;
  }
  recentre() { this.home = { ...this.user }; this.homeT = 0; this.spin = { az: 0, el: 0 }; }

  begin() { this.lines.n = this.dots.n = this.tri.n = this.cone.n = 0; for (const t of this.tags.values()) t.used = false; }
  /* o: width, soft (1 adds light), b (opacity at the far end) */
  line(p, q, color, alpha = 1, o = {}) {
    const B = this.lines; if (alpha <= 0.002 && !(o.b > 0.002) || B.n >= B.max) return; const c = rgb(color), k = B.n++ * 13, d = B.data;
    d[k] = p[0]; d[k + 1] = p[1]; d[k + 2] = p[2]; d[k + 3] = q[0]; d[k + 4] = q[1]; d[k + 5] = q[2]; d[k + 6] = c[0]; d[k + 7] = c[1]; d[k + 8] = c[2];
    d[k + 9] = alpha; d[k + 10] = o.b ?? alpha; d[k + 11] = o.width || 1.4; d[k + 12] = o.soft ?? 1;
  }
  poly(pts, color, alpha = 1, o = {}) { const f = typeof alpha === 'function' ? alpha : null; for (let i = 1; i < pts.length; i++) this.line(pts[i - 1], pts[i], color, f ? f(i - 1) : alpha, f ? { ...o, b: f(i) } : o); if (o.closed && pts.length > 2) this.line(pts[pts.length - 1], pts[0], color, f ? f(0) : alpha, o); }
  dashed(p, q, color, alpha = 1, o = {}) { const L = len(sub(q, p)), n = Math.min(80, Math.max(1, Math.round(L / (o.gap || 0.26)))); for (let i = 0; i < n; i++) this.line(mix(p, q, i / n), mix(p, q, (i + 0.55) / n), color, alpha, o); }
  face(p, q, r, color, a, b = a, c = a) {
    const B = this.tri; if (Math.max(a, b, c) <= 0.001 || B.n + 3 > B.max) return; const col = rgb(color);
    [[p, a], [q, b], [r, c]].forEach(([v, al]) => { const k = B.n++; B.p.set(v, k * 3); B.c[k * 4] = col[0]; B.c[k * 4 + 1] = col[1]; B.c[k * 4 + 2] = col[2]; B.c[k * 4 + 3] = al; });
  }
  quad(a, b, c, d, color, alpha) { this.face(a, b, c, color, alpha); this.face(a, c, d, color, alpha); }
  fan(centre, pts, color, alpha, rim = alpha) { for (let i = 0; i < pts.length; i++) this.face(centre, pts[i], pts[(i + 1) % pts.length], color, alpha, rim, rim); }
  arrow(p, q, color, alpha = 1, o = {}) {
    const d = sub(q, p), L = len(d); if (L < 1e-4 || alpha < 0.004) return;
    const h = Math.min(o.head || 0.46, L * 0.5), r = h * 0.32, u = mul(d, 1 / L), base = add(q, u, -h);
    this.line(p, add(q, u, -h * 0.8), color, alpha, { width: o.width || 3, soft: o.soft ?? 0 });
    const s = unit(cross(u, Math.abs(u[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), t = cross(u, s), c = rgb(color), N = 14, B = this.cone;
    for (let i = 0; i < N; i++) {
      if (B.n + 6 > B.max) return;
      const g = [i, i + 1].map(j => { const w = j / N * 2 * Math.PI; return add(mul(s, Math.cos(w)), mul(t, Math.sin(w))); }), e = g.map(v => add(base, v, r));
      const n = unit(add(g[0], g[1])), light = 0.72 + 0.28 * Math.max(0, n[0] * 0.35 + n[1] * 0.75 + n[2] * 0.55);
      for (const [v, k] of [[q, light], [e[0], light], [e[1], light], [base, 0.5], [e[1], 0.5], [e[0], 0.5]]) { const m = B.n++; B.p.set(v, m * 3); B.c[m * 4] = c[0] * k; B.c[m * 4 + 1] = c[1] * k; B.c[m * 4 + 2] = c[2] * k; B.c[m * 4 + 3] = alpha; }
    }
  }
  dot(p, r, color, alpha = 1, soft = 0) { const B = this.dots; if (alpha <= 0.003 || B.n >= B.max) return; const c = rgb(color), k = B.n++ * 9, d = B.data; d[k] = p[0]; d[k + 1] = p[1]; d[k + 2] = p[2]; d[k + 3] = c[0]; d[k + 4] = c[1]; d[k + 5] = c[2]; d[k + 6] = alpha; d[k + 7] = r; d[k + 8] = soft; }
  ball(p, r, color, alpha = 1) { this.dot(p, r * 4.2, color, alpha * 0.42, 1); this.dot(p, r, color, alpha); }
  /* A label is page text placed over the picture, so it stays sharp and formulas are set by KaTeX. */
  label(key, p, html, o = {}) {
    let t = this.tags.get(key);
    if (!t) { const el = document.createElement('div'); el.className = 'tag'; el.dataset.k = key; this.box.append(el); t = { el, html: null }; this.tags.set(key, t); }
    if (t.html !== html) { t.el.innerHTML = html; t.html = html; t.w = 0; }
    t.used = true; t.p = p; t.o = o; t.alpha = o.alpha ?? 1;
  }
  end(want, dt) {
    const aspect = this.W / this.H, freeH = this.H / Math.max(120, this.H - this.pad.top - this.pad.bottom), freeW = this.W / Math.max(200, this.W - this.pad.left);
    const dist = Math.max(want.w * freeW / (2 * TAN * aspect), want.h * freeH / (2 * TAN)), goal = { x: want.x || 0, y: want.y || 0, z: want.z || 0, az: want.az, el: want.el, dist };
    const f = this.still || !this.now ? 1 : 1 - Math.exp(-dt * 2.6); if (!this.now) this.now = { ...goal }; else for (const i in goal) this.now[i] += (goal[i] - this.now[i]) * f;
    const U = this.user;
    if (this.home) { this.homeT = Math.min(1, this.homeT + dt / 0.7); const e = 1 - ease(this.homeT); for (const i of ['az', 'el', 'x', 'y']) U[i] = this.home[i] * e; U.zoom = 1 + (this.home.zoom - 1) * e; if (this.homeT >= 1) this.home = null; }
    else if (!this.dragging()) { U.az += this.spin.az * dt; U.el = Math.max(-1.3, Math.min(1.5, U.el + this.spin.el * dt)); const k = Math.exp(-dt * 4.5); this.spin.az *= k; this.spin.el *= k; }
    const n = this.now, az = n.az + U.az, el = Math.max(-0.35, Math.min(1.5, n.el + U.el)), D = n.dist * U.zoom, tx = n.x + U.x * Math.cos(az), ty = n.y + U.y, tz = n.z - U.x * Math.sin(az);
    this.cam.position.set(tx + D * Math.cos(el) * Math.sin(az), ty + D * Math.sin(el), tz + D * Math.cos(el) * Math.cos(az)); this.cam.lookAt(tx, ty, tz); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
    this.eye = this.cam.position.toArray();
    this.U.res.value.set(this.c.width, this.c.height); this.U.dpr.value = this.r.getPixelRatio(); this.lines.flush(); this.dots.flush();
    for (const b of [this.tri, this.cone]) { b.geo.setDrawRange(0, b.n); b.mesh.visible = b.n > 0; for (const a of ['position', 'col']) { const t = b.geo.attributes[a]; t.clearUpdateRanges(); t.addUpdateRange(0, b.n * t.itemSize); t.needsUpdate = true; } }
    this.r.render(this.scene, this.cam); this.bloom.run(this.r);
    const v = new THREE.Vector3();
    for (const t of this.tags.values()) {
      if (!t.used || t.alpha < 0.02) { if (!t.off) { t.el.style.opacity = 0; t.off = true; } continue; }
      v.set(...t.p).project(this.cam); const o = t.o; if (!t.w) { t.w = t.el.offsetWidth; t.h = t.el.offsetHeight; }
      const x = (v.x + 1) / 2 * this.W + (o.dx || 0) - (o.x ?? 0.5) * t.w, y = (1 - v.y) / 2 * this.H + (o.dy || 0) - (o.y ?? 0.5) * t.h;
      t.el.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`; t.el.style.opacity = v.z > 1 ? 0 : t.alpha; t.off = false; if (o.color) t.el.style.color = o.color;
    }
  }
}
