// 各種兵器共用的動作：找敵人、炸開、貫穿、留下火路
import { hyp, TAU, angDiff, clamp } from './util.js';
import { EL, ARMS, HUO } from './data.js';
export const INK = [.09, .085, .1]; const cos = Math.cos, sin = Math.sin, at = Math.atan2;

export const fx = (g, k, o) => { const f = { k, t: 0, T: .3, sd: g.rng.f(), ...o }; g.fx.push(f); return f; };
export const inkArc = (g, x, y, a, H, r, c, k = .5) => { for (let i = -2; i <= 2; i++) { const q = a + i / 2 * H * .85; g.R.ink(x + cos(q) * r * .8, y + sin(q) * r * .8, 22, k * .5, c); } };
export const inkLine = (g, x, y, a, len, r, k, c = INK) => { const n = Math.ceil(len / 46); for (let i = 1; i <= n; i++) g.R.ink(x + cos(a) * len * i / n, y + sin(a) * len * i / n, r, k, c); };
export const alive = e => !e.dead && !(e.rise > .3) && !e.gone && !e.jar;
// 最近的敵人；skip 是要跳過的
export const nearest = (g, x, y, r, skip) => { let b = null, bd = r; g.near(x, y, r, (e, dx, dy) => { if (e.jar || skip?.has(e.host || e) || e.rise > .3) return; const d = hyp(dx, dy); if (d < bd) { bd = d; b = e; } }); return b; };
// 彈跳的下一個目標：優先挑遠一點的，路線才會拉開
export const hopTo = (g, x, y, r, skip) => { const L = []; g.near(x, y, r, (e, dx, dy) => { if (e.jar || skip?.has(e.host || e) || e.rise > .3) return; if (hyp(dx, dy) > r * .38) L.push(e); }); return L.length ? g.rng.pick(L) : nearest(g, x, y, r, skip); };
// 前方扇形裡的敵人，照條件排好
export const front = (g, a, H, r) => { const p = g.p, L = []; g.sector(p.x, p.y, a, H, r, (e, d) => { if (alive(e)) L.push(e), e._d = d; }); return L; };
// 從 L 裡挑 n 個，盡量不重複
export const some = (g, L, n) => { const Q = g.rng.shuffle(L.slice()), o = []; for (let i = 0; i < n && Q.length; i++) o.push(Q[i % Q.length]); return o; };
// 這一招還能斬落幾枚敵彈
export const bud = (id, k = 1) => ({ n: Math.round((ARMS[id].cut?.n || 0) * k) });
// 斬落扇形裡的敵彈；不給 b 就是紙傘：不限數量，重彈也擋
export const cutBalls = (g, x, y, a, H, r, b, fn) => g.shearIn(x, y, r, b, q => H > 3 || hyp(q.x - x, q.y - y) < 26 || Math.abs(angDiff(a, at(q.y - y, q.x - x))) < H + .1, fn);
// 炸開：半徑裡每個敵人打一次。acc 是火花的顏色
export const ACC = [1, 4, 2, 3, 6, 8, 9, 10, 11, 12];
export function blast(g, x, y, r, dmg, src, el, o = {}) {
  fx(g, 'blast', { x, y, r, el, acc: o.acc ?? ACC[el], T: o.T ?? (r > 70 ? .5 : .38), spk: o.spk ?? .6, lite: o.lite, soft: o.soft }); if (!o.lite) { g.R.push(x, y, r * 1.4, 0, 0, 240, 30); g.R.ink(x, y, r * .8, .45, EL[el].c); g.R.stamp(R => R.blot(x, y, r * .62, [.12, .1, .1], .13, { seed: x * .013 % 1, wash: .7, rough: .6 })); if (r > 84) g.R.shake(o.shake ?? 3); }
  if (o.snd !== 0) (o.snd ? g.A[o.snd]?.() : g.A.boom(r)); let n = 0; g.near(x, y, r, e => { if (o.each) o.each(e); if (g.hit(e, dmg, src, { el, dir: o.dir, kb: o.kb ?? 130, ox: x, oy: y, stun: o.stun, lift: o.lift, tick: o.tick, crit: o.crit, mark: o.mark, nocrit: o.nocrit })) n++; }); return n;
}
// 沿途留下的火路：跟著 q 走，一段一段接起來
export function track(g, q, hw, dur, dmg, src, el = HUO) { const z = { k: 'track', P: [q.x, q.y + 8], x: q.x, y: q.y, r: hw, hw, dur, tick: .3, dmg, src, el, live: q, follow: 1 }; g.zone(z); return g.zones[g.zones.length - 1]; }
export const P_ = (q, n) => { const P = q.P; P.unshift(q.x, q.y); if (P.length > n * 2) P.length = n * 2; }; // 記住走過的路，畫尾跡用
// 飛行物貫穿：每個敵人只打一次
export const through = (g, q, el, kb = 50, dir = 1, o = {}) => g.near(q.x, q.y, q.r, e => {
  const T = e.host || e; if (q.gone || q.hs.has(T)) return; q.hs.add(T); const d = q.k === 'arrow' ? q.dmg * Math.min(2, 1 + hyp(q.x - q.x0, q.y - q.y0) / 300) : q.dmg, x = e.x, y = e.y; g.hit(e, d, q.src, { el, dir, kb, ka: q.a, ox: q.x - cos(q.a) * 30, oy: q.y - sin(q.a) * 30, ...o });
  if (q.on) q.on(e, x, y); if (q.pop > 0) { blast(g, x, y, q.br, q.pop, q.src, el, { dir, spk: .85, snd: 'popm' }); if (!(--q.pn > 0)) q.pop = 0; }
  if (q.pierce != null && --q.pierce < 0) { const n = q.hop > 0 ? nearest(g, q.x, q.y, ARMS.dao.seek, q.hs) : null; if (n) { q.hop--; q.pierce = 0; q.a = at(n.y - 6 - q.y, n.x - q.x); q.t = q.life - .38; fx(g, 'ting', { x: q.x, y: q.y, T: .25, au: 1 }); } else q.gone = 1; }
});
// 轉向附近的敵人
export const seek = (g, q, dt, r = 260, w = 7) => { if (!q.e || q.e.dead || q.look < q.t) { q.look = q.t + .25; q.e = nearest(g, q.x, q.y, r, q.hs?.size ? q.hs : null) || q.e; } if (q.e && !q.e.dead) q.a += clamp(angDiff(q.a, at(q.e.y - 6 - q.y, q.e.x - q.x)), -w * dt, w * dt); };
// 落雷：劈中一圈
export function strike(g, x, y, r, dmg, src, o = {}) {
  fx(g, 'bolt', { x0: x + g.rng.r(-46, 46), y0: g.cam.y - g.vh / 2 - 40, x1: x, y1: y, T: .36, big: 1, r, c: o.c ?? 5 }); if (!o.quiet) { g.R.flash([.88, .86, 1], .05, 13); g.R.shake(o.shake ?? 1.6); g.A.thunder(o.vol ?? .7); } g.R.ink(x, y, r * .7, .5, EL[5].c); g.R.push(x, y, r * 1.4, 0, 0, 220); g.R.stamp(R => R.blot(x, y, r * .45, [.12, .1, .14], .22, { seed: Math.abs(x) % 1, rough: .9 }));
  let n = 0; g.near(x, y, r, e => { if (g.hit(e, dmg, src, { el: o.el ?? 5, kb: o.kb ?? 50, ox: x, oy: y, stun: o.stun, crit: o.crit, mark: o.mark })) n++; }); return n;
}
// 一群會自己找敵人的小東西：鬼、蠱、墨魚……
export const spirit = (g, x, y, a, o) => g.shots.push({ k: 'spirit', x, y, a, v: 200, v1: 330, t: 0, life: 3.4, r: 13, hs: new Set(), bite: 1, look: 0, wob: g.rng.r(0, TAU), sd: g.rng.f(), ...o });
export const zap = (g, x0, y0, x1, y1, T = .28) => fx(g, 'bolt', { x0, y0, x1, y1, T, c: 5 });
