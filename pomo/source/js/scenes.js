// 標題與結局的畫面
import { TAU, clamp, lerp, smooth, easeIO, hyp, damp } from './util.js';
import { paintTitle, setPine } from './world.js';
import { ART } from './art.js';
const INK = [.09, .085, .1], RED = [.78, .13, .10], cos = Math.cos, sin = Math.sin;

// 圍巾：一串被風吹的點
export class Scarf {
  constructor(n = 13, seg = 13) { this.n = n; this.seg = seg; this.p = null; }
  draw(R, x, y, dt, dir, w) { const n = this.n; if (!this.p) { this.p = []; for (let i = 0; i < n; i++) this.p.push(x + dir * i * this.seg, y + i * 2); } const S = this.p; S[0] = x; S[1] = y; for (let i = 1; i < n; i++) { const j = i * 2; S[j] += (dir * 90 + sin(R.time * 2.3 - i * .7) * 34) * dt; S[j + 1] += (18 + cos(R.time * 2.9 - i * .65) * 80) * dt; const dx = S[j] - S[j - 2], dy = S[j + 1] - S[j - 1], d = hyp(dx, dy) || 1; S[j] = S[j - 2] + dx / d * Math.min(d, this.seg); S[j + 1] = S[j - 1] + dy / d * Math.min(d, this.seg); } R.ribbon(S, t => w * (1.16 - t * .3), INK, .95, { rough: .2 }); R.ribbon(S, t => w * (.86 - t * .26), RED, 1, { rough: .15, dry: .22, seed: .3 }); }
}
export const eyeSpots = (R, eyes, x, y, s) => { if (eyes) for (const e of eyes) { R.blot(x + (4 + e[0] * 27) * s, y + (-190 + e[1] * 18) * s, 4.4 * s, INK, 1, { rough: .18, seed: .2 + e[0] * .1 }); R.blot(x + (4 + e[0] * 27 - 1.3) * s, y + (-190 + e[1] * 18 - 1.5) * s, 1.1 * s, [1, 1, 1], .95, { rough: .05 }); } };

export class Title {
  constructor(R, eyes) { this.R = R; this.eyes = eyes; this.t = 0; this.sc = new Scarf(); setPine(k => ART.pine.d(k)); Title.base ||= paintTitle(); R.setStage({ w: 1700, h: 1200, round: 0, p0: [.955, .925, .85], p1: [.87, .82, .70], m0: [.36, .40, .38], m1: [.52, .52, .43], fleck: 0, weave: 0 }, Title.base); R.setSky(null, 0); R.spot[3] = 0; this.P = this.path(); }
  path() { const c = 850, K = [[c + 78, 470], [c + 176, 520], [c + 200, 610], [c + 96, 668], [c - 60, 650], [c - 176, 690], [c - 196, 786], [c - 70, 842], [c + 110, 822], [c + 236, 862], [c + 250, 960]], out = []; for (let i = 0; i < K.length - 1; i++) { const a = K[Math.max(0, i - 1)], b = K[i], d = K[i + 1], e = K[Math.min(K.length - 1, i + 2)]; for (let j = 0; j < 12; j++) { const t = j / 12, t2 = t * t, t3 = t2 * t; out.push([.5 * (2 * b[0] + (d[0] - a[0]) * t + (2 * a[0] - 5 * b[0] + 4 * d[0] - e[0]) * t2 + (3 * b[0] - a[0] - 3 * d[0] + e[0]) * t3), .5 * (2 * b[1] + (d[1] - a[1]) * t + (2 * a[1] - 5 * b[1] + 4 * d[1] - e[1]) * t2 + (3 * b[1] - a[1] - 3 * d[1] + e[1]) * t3)]); } } return out; }
  frame(dt) {
    const R = this.R, c = 850; this.t += dt; const t = this.t, wide = R.VW > R.VH, z = wide ? Math.min(1, R.VH / 712) : 1; R.look(c, wide ? 688 : 640, z);
    // 燭陰盤在山間：每隔幾秒睜一次眼
    const P = this.P, n = P.length, cy = t % 9, open = cy > 5.4 && cy < 8.2, segs = 46, B = [], tail = u => 1 - .9 * smooth(.66, 1, u); for (let i = 0; i < n; i += 2) B.push(P[i][0] + sin(t * .9 + i / (n - 2) * segs * .5) * 5, P[i][1] + cos(t * .8 + i / (n - 2) * segs * .6) * 4); R.ribbon(B, u => (46 - u * 20) * tail(u), [.20, .06, .05], .62, { rough: .3, dry: .12 }); R.ribbon(B, u => (38 - u * 18) * tail(u), [.60, .20, .13], .5, { rough: .3, dry: .3, seed: .4 }); for (let i = segs; i >= 1; i--) { const u = i / segs, q = u * (n - 2), k = Math.floor(q), f = q - k, x = lerp(P[k][0], P[k + 1][0], f) + sin(t * .9 + i * .5) * 5, y = lerp(P[k][1], P[k + 1][1], f) + cos(t * .8 + i * .6) * 4, a = Math.atan2(P[Math.max(0, k - 1)][1] - P[k + 1][1], P[Math.max(0, k - 1)][0] - P[k + 1][0]), fog = clamp(.92 - .55 * smooth(.2, .5, Math.abs(sin(u * 5.4 + .3))) * u - u * .25, .12, 1); R.spr('zyseg', 0, x, y, { rot: a, s: .84 * (1.02 - u * .5) * (1 - .8 * smooth(.66, 1, u)), a: fog, warp: 2 }); }
    const hy = 446 + sin(t * .8) * 6; R.glow(c + 76, hy, 170, open ? [1, .76, .36] : [.2, .1, .1], open ? .5 : .2, 0); R.spr('zyhead', open ? 0 : 1, c + 76, hy, { s: .86, rot: sin(t * .6) * .03, warp: 2 });
    for (let i = 0; i < 7; i++) { const u = (t * .035 + i / 7) % 1; R.glow(c - 480 + u * 960, 700 + sin(i * 2.4) * 90, 210, [.965, .94, .88], .55 * sin(u * Math.PI), 0, 46); }
    // 主角
    const X = c - 84, Y = 986, s = .78, br = sin(t * 1.6) * 1.2; R.glow(X, Y + 3, 70, INK, .5, 0, 14); this.sc.draw(R, X - 18, Y - 166 * s + br, dt, -1, 17); R.spr('portrait', 0, X, Y + br * .4, { s, warp: 1.6 }); eyeSpots(R, this.eyes, X, Y + br * .4, s);
    for (let i = 0; i < 12; i++) { const u = (t * .06 + i * .083) % 1, x = c + 230 - u * 520 + sin(t * .7 + i * 2) * 26, y = 330 + ((i * 97) % 520) + u * 170; R.spr('petal', 0, x, y, { rot: t * 1.2 + i, s: .9 + (i % 3) * .3, a: .85 * sin(u * Math.PI), halo: 0, warp: 0 }); }
    if (Math.random() < dt * 1.6) { const a = Math.random() * TAU; R.ink(c + 76 + cos(a) * 80, hy + sin(a) * 80, 40, .35, open ? [.8, .4, .15] : INK); R.push(c + 76, hy, 90, cos(a) * 60, sin(a) * 60, 0, 40); } R.frame(dt);
  }
}

// 結局：替他點上眼睛
export class Finale {
  constructor(R) { this.R = R; this.t = 0; this.eyes = []; this.z = 2.5; this.tz = 2.5; this.sc = new Scarf(13, 12); this.y = 0; R.setStage({ w: 760, h: 1100, round: 0, p0: [.955, .93, .87], p1: [.88, .84, .74], m0: [.23, .05, .06], m1: [.42, .13, .10], fleck: .4, weave: 0 }, null); R.setSky(null, 0); R.spot[3] = 0; }
  get at() { return { x: 380, y: 780, s: 1 }; }
  frame(dt) { const R = this.R, q = this.at; this.t += dt; this.z = damp(this.z, this.tz, .9, dt); const k = clamp((this.z - 1) / 1.5, 0, 1); R.look(380, lerp(620, q.y - 190, k), this.z); R.glow(q.x, q.y + 6, 110, INK, .4, 0, 20); this.sc.draw(R, q.x - 22, q.y - 166, dt, -1, 20); R.spr('portrait', 0, q.x, q.y + sin(this.t * 1.5) * .8, { s: q.s, warp: 1.6, rot: 0 }); eyeSpots(R, this.eyes, q.x, q.y, q.s); if (this.eyes.length < 2) { const a = .3 + .2 * sin(this.t * 3); R.ring(q.x + 4, q.y - 189, 30, 1.2, RED, a, { dry: .5 }); } for (let i = 0; i < 10; i++) { const u = (this.t * .07 + i * .1) % 1; R.spr('petal', 0, 640 - u * 540, 200 + (i * 83) % 560 + u * 120, { rot: this.t + i, a: .8 * sin(u * Math.PI) * (1 - k), halo: 0, warp: 0 }); } R.frame(dt); }
  // 回傳是否點在臉上
  dot(wx, wy) { const q = this.at, ex = (wx - q.x - 4) / 27, ey = (wy - q.y + 190) / 18; if (Math.abs(ex) > 1.5 || Math.abs(ey) > 2 || this.eyes.length > 1) return false; this.eyes.push([clamp(ex, -.8, .8), clamp(ey, -.75, .7)]); const e = this.eyes[this.eyes.length - 1], x = q.x + 4 + e[0] * 27, y = q.y - 190 + e[1] * 18; this.R.ink(x, y, 16, .8); this.R.push(x, y, 30, 0, 0, 60); return true; }
}
