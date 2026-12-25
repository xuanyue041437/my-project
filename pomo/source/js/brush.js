// 毛筆：用 Canvas 2D 畫出有粗細、飛白、暈染的筆觸。所有角色、兵器與景物都由這裡的筆觸組成。
import { Rng, clamp, lerp, TAU } from './util.js';

export const C = {
  ink: '#17161a', ink2: '#322f35', grey: '#77726c', pale: '#bdb6a7', paper: '#f1ebdc', white: '#fbf8ef',
  red: '#c0281c', crim: '#a11220', rose: '#d98a7c', gold: '#b0812a', goldL: '#e6c56e', green: '#3f7a5d', greenD: '#234a39', greenL: '#8fb59a',
  blue: '#2b5680', blueD: '#1b3550', blueL: '#93b3c8', fire: '#d95c1f', fireL: '#f4b04a', earth: '#8c5c33', earthL: '#c99c66', straw: '#d8ba7e', skin: '#ead9bf',
};
export function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }

let grainTile = null;
function grain() {
  if (grainTile) return grainTile;
  const N = 128, c = mk(N, N), g = c.getContext('2d'), im = g.createImageData(N, N), r = new Rng(77);
  for (let i = 0; i < N * N; i++) { const v = r.f(); im.data[i * 4 + 3] = v > .62 ? 255 * (v - .62) / .38 : 0; }
  g.putImageData(im, 0, 0); return grainTile = c;
}

export class Ink {
  constructor(g, seed = 1) { this.g = g; this.r = new Rng(seed); this.al = 1; g.lineCap = 'round'; g.lineJoin = 'round'; this.nz = new Float32Array(256).map(() => this.r.f() * 2 - 1); }
  n1(t) { const i = Math.floor(t), f = t - i, s = f * f * (3 - 2 * f); return lerp(this.nz[i & 255], this.nz[(i + 1) & 255], s); }
  // Catmull–Rom 取樣成等距的點
  curve(pts, step = 1.1, closed = false) {
    const n = pts.length, out = []; if (n < 2) return pts.slice();
    const P = i => closed ? pts[((i % n) + n) % n] : pts[clamp(i, 0, n - 1)], m = closed ? n : n - 1;
    for (let i = 0; i < m; i++) {
      const a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2), L = Math.hypot(c[0] - b[0], c[1] - b[1]), k = Math.max(2, Math.ceil(L / step));
      for (let j = 0; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t; out.push([.5 * (2 * b[0] + (c[0] - a[0]) * t + (2 * a[0] - 5 * b[0] + 4 * c[0] - d[0]) * t2 + (3 * b[0] - a[0] - 3 * c[0] + d[0]) * t3), .5 * (2 * b[1] + (c[1] - a[1]) * t + (2 * a[1] - 5 * b[1] + 4 * c[1] - d[1]) * t2 + (3 * b[1] - a[1] - 3 * c[1] + d[1]) * t3)]); }
    }
    if (!closed) out.push(pts[n - 1].slice()); return out;
  }
  normals(P, closed) { const n = P.length; return P.map((p, i) => { const a = P[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = P[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; }); }
  wfn(w) { return typeof w === 'function' ? w : Array.isArray(w) ? t => { const x = clamp(t, 0, 1) * (w.length - 1), i = Math.min(w.length - 2, Math.floor(x)), f = x - i, s = f * f * (3 - 2 * f); return lerp(w[i], w[i + 1], s); } : () => w; }
  // 一筆：w 可以是數字、寬度陣列或函式；dry 是飛白的程度
  stroke(pts, w, o = {}) {
    const g = this.g, P = o.raw ? pts : this.curve(pts, o.step), n = P.length; if (n < 2) return this;
    const W = this.wfn(w), N = this.normals(P), ro = o.rough ?? .13, sd = this.r.f() * 200;
    g.save(); g.globalAlpha = this.al * (o.a ?? .94); g.fillStyle = g.strokeStyle = o.c || C.ink;
    if (o.dry) {
      const nb = o.nb || clamp(Math.round(W(.4) * 1.5), 4, 18);
      for (let j = 0; j < nb; j++) {
        const s = nb > 1 ? (j / (nb - 1)) * 2 - 1 : 0, e = 1 - o.dry * Math.pow(this.r.f(), .8) * (.7 + .5 * Math.abs(s)), b = (o.dry0 || 0) * this.r.f(), i0 = Math.floor(b * (n - 1)), i1 = Math.max(i0 + 1, Math.floor(e * (n - 1))), seg = 4;
        for (let q = 0; q < seg; q++) {
          const a0 = Math.floor(lerp(i0, i1, q / seg)), a1 = Math.floor(lerp(i0, i1, (q + 1) / seg)); if (a1 <= a0) continue;
          const tm = (a0 + a1) / 2 / (n - 1); g.lineWidth = Math.max(.25, W(tm) / nb * 1.7 * (.8 + .5 * this.r.f())); g.beginPath();
          for (let i = a0; i <= a1; i++) { const h = W(i / (n - 1)) / 2 * .92 * s + this.n1(i * .15 + j * 7 + sd) * .25; const x = P[i][0] + N[i][0] * h, y = P[i][1] + N[i][1] * h; i === a0 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke();
        }
      }
    } else {
      g.beginPath();
      for (let i = 0; i < n; i++) { const h = W(i / (n - 1)) / 2 * (1 + ro * this.n1(i * .33 + sd)); const x = P[i][0] + N[i][0] * h, y = P[i][1] + N[i][1] * h; i ? g.lineTo(x, y) : g.moveTo(x, y); }
      for (let i = n - 1; i >= 0; i--) { const h = W(i / (n - 1)) / 2 * (1 + ro * this.n1(i * .33 + sd + 50)); g.lineTo(P[i][0] - N[i][0] * h, P[i][1] - N[i][1] * h); }
      g.closePath(); g.fill();
      if (!o.flat) for (const [i, t] of [[0, 0], [n - 1, 1]]) { const h = W(t) / 2; if (h > .35) { g.beginPath(); g.arc(P[i][0], P[i][1], h, 0, TAU); g.fill(); } }
    }
    g.restore(); return this;
  }
  // 封閉的面：先鋪色，再視需要勾線
  shape(pts, o = {}) {
    const g = this.g, P = o.sharp ? pts : this.curve(pts, 1.4, true), N = o.sharp ? null : this.normals(P, true), sd = this.r.f() * 200, ro = o.rough ?? .35;
    g.save(); g.globalAlpha = this.al * (o.a ?? .94);
    let f = o.c || C.ink; if (o.grad) { const [x0, y0, x1, y1, ...cs] = o.grad; f = g.createLinearGradient(x0, y0, x1, y1); cs.forEach((c, i) => f.addColorStop(i / (cs.length - 1), c)); }
    g.fillStyle = f; if (o.soft) { g.shadowColor = o.c || C.ink; g.shadowBlur = o.soft * (this.k || 3); }
    g.beginPath(); P.forEach((p, i) => { const h = N ? ro * this.n1(i * .5 + sd) : 0, x = p[0] + (N ? N[i][0] * h : 0), y = p[1] + (N ? N[i][1] * h : 0); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); if (o.c !== null) g.fill(); g.restore();
    if (o.line) this.outline(P, o.line, o.lc, o.la); return this;
  }
  outline(P, w, c = C.ink, a = .92) { const Q = P.concat([P[0]]), sd = this.r.f() * 99; return this.stroke(Q, t => w * (.75 + .55 * Math.abs(this.n1(t * 9 + sd)) + .25 * Math.sin(t * TAU + sd)), { raw: true, c, a, rough: .1 }); }
  blob(x, y, rx, ry = rx, o = {}) { const n = 10, p = [], ro = o.rot || 0, cs = Math.cos(ro), sn = Math.sin(ro), wob = o.wob ?? .05; for (let i = 0; i < n; i++) { const a = i / n * TAU, k = 1 + wob * (this.r.f() * 2 - 1), u = Math.cos(a) * rx * k, v = Math.sin(a) * ry * k; p.push([x + u * cs - v * sn, y + u * sn + v * cs]); } return this.shape(p, o); }
  dot(x, y, r, c = C.ink, a = 1) { const g = this.g; g.save(); g.globalAlpha = this.al * a; g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.restore(); return this; }
  soft(x, y, r, c = C.ink, a = .3, ry = r) { const g = this.g; g.save(); g.globalAlpha = this.al * a; g.translate(x, y); g.scale(1, ry / r); const f = g.createRadialGradient(0, 0, 0, 0, 0, r); f.addColorStop(0, c); f.addColorStop(.55, c + '88'); f.addColorStop(1, c + '00'); g.fillStyle = f; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.restore(); return this; }
  // 只畫在已經有墨的地方
  atop(fn) { const g = this.g; g.save(); g.globalCompositeOperation = 'source-atop'; fn(); g.restore(); return this; }
  under(fn) { const g = this.g; g.save(); g.globalCompositeOperation = 'destination-over'; fn(); g.restore(); return this; }
  at(x, y, rot, sx, sy, fn) { const g = this.g; g.save(); g.translate(x, y); if (rot) g.rotate(rot); if (sx !== 1 || sy !== 1) g.scale(sx, sy); fn(); g.restore(); return this; }
  eye(x, y, r, c = C.red) { this.dot(x, y, r, C.white); this.dot(x, y, r * .72, c); return this.dot(x - r * .2, y - r * .25, r * .24, C.white); }
  // 紙的顆粒咬掉一點墨
  grain(w, h, a = .22) { const g = this.g; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = a; g.fillStyle = g.createPattern(grain(), 'repeat'); g.fillRect(0, 0, w, h); g.restore(); return this; }
}
