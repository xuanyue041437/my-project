// 首領共用的動作：腳本、滑行、預警、浪、光束、跳躍、敵彈
import { hyp, TAU, angDiff, clamp, damp, lerp, smooth } from './util.js';
const cos = Math.cos, sin = Math.sin;
export const aimP = (g, b) => Math.atan2(g.p.y - b.y, g.p.x - b.x);
// 跑招式腳本
export function run(g, b, dt, make) { if (b.stopT > 0) { b.stopT -= dt; return; } b.w = (b.w ?? 1.2) - dt; let n = 0; while (b.w <= 0 && n++ < 8) { if (!b.gen) b.gen = make(g, b); const r = b.gen.next(); if (r.done) { b.gen = null; b.w += .01; } else b.w += r.value; } }
export const glide = (g, b, tx, ty, sp, dt, k = 4) => { const dx = tx - b.x, dy = ty - b.y, d = hyp(dx, dy) || 1, s = Math.min(sp, d * 3); b.vx = damp(b.vx, dx / d * s, k, dt); b.vy = damp(b.vy, dy / d * s, k, dt); };
export const step = (g, b, dt, m = 40) => { const sl = b.slowT > 0 ? 1 - b.slowV : 1; b.x += b.vx * dt * sl; b.y += b.vy * dt * sl; const w = g.inside(b.x, b.y, m); b.x = w.x; b.y = w.y; b.hitWall = w.out; b.an += dt; if (hyp(b.x - g.p.x, b.y - g.p.y) < b.r + 6 && !(b.rise > 0) && !b.up) g.hurt(b.dmg, b.x, b.y, b.k); };
export const cone = (g, b, a, H, r, T, o = {}) => g.tele.push({ k: 'cone', x: b.x, y: b.y, a, H, r0: 0, r1: r, t: 0, T, who: b, stick: 1, fn: q => { if (g.inTele(q)) g.hurt(b.dmg * (o.m || 1), b.x, b.y, b.k); o.fn?.(q); } });
export const circ = (g, b, x, y, r, T, o = {}) => g.tele.push({ k: 'circ', x, y, r, t: 0, T, who: b, fn: q => { if (g.inTele(q)) g.hurt(b.dmg * (o.m || 1), x, y, b.k); o.fn?.(q); } });
export const bar = (g, b, x, y, a, len, hw, T, o = {}) => g.tele.push({ k: 'bar', x, y, a, len, hw, t: 0, T, who: b, fn: q => { if (g.inTele(q) && !o.nohit) g.hurt(b.dmg * (o.m || 1), x, y, b.k); o.fn?.(q); } });
// 長身體：一節一節跟著頭走過的路
export const body = (g, b, P, first, gap) => { const p = g.p; let acc = 0, k = 0, sx = b.x, sy = b.y; for (const s of b.segs) { const want = first + s.i * gap; while (k + 3 < P.length) { const l = hyp(P[k] - sx, P[k + 1] - sy); if (acc + l >= want) break; acc += l; sx = P[k]; sy = P[k + 1]; k += 2; } const q = k + 1 < P.length ? k : P.length - 2, l = hyp(P[q] - sx, P[q + 1] - sy) || 1, u = clamp((want - acc) / l, 0, 1), nx = lerp(sx, P[q], u), ny = lerp(sy, P[q + 1], u), px = s.i ? b.segs[s.i - 1].x : b.x, py = s.i ? b.segs[s.i - 1].y : b.y; s.x = nx; s.y = ny; s.a = Math.atan2(py - ny, px - nx); if (hyp(s.x - p.x, s.y - p.y) < s.r + 5 && !(b.rise > 0)) g.hurt(b.dmg * .55, s.x, s.y, b.k); } };
// 向外擴散的浪：用輕功或從外面躲
export const ringWave = (g, b, x, y, R1, v, dmg, o = {}) => g.fx.push({ k: 'wavering', x, y, R: o.R0 || 24, R1, v, dmg, t: 0, T: 9, hit: 0, by: b.k, el: o.el, gap: o.gap, ga: o.ga, n: o.n });

// 會轉的光束：前 0.7 秒只有細線，之後才會傷人。chase 是往你轉過去的速度
export const beamStep = (g, b, dt, h, x0 = 0) => { const B = b.beam; if (!B) return; const p = g.p; B.t += dt; if (B.chase) B.a += clamp(angDiff(B.a, Math.atan2(p.y - b.y + h, p.x - b.x - x0)), -B.chase * dt, B.chase * dt); else B.a += B.v * dt; const x = b.x + x0, y = b.y - h, L = B.len || 900, W = B.w || 13; B.x = x; B.y = y; for (const o of B.n) { const a = B.a + o, dx = p.x - x, dy = p.y - y, u = dx * cos(a) + dy * sin(a), v = Math.abs(-dx * sin(a) + dy * cos(a)); if (B.t > .7 && u > 0 && u < L && v < W) g.hurt(b.dmg * (B.dm || .62), null, null, b.k); } if (B.t > B.T) b.beam = null; };
// 跳到某個地方：影子留在地上，落地才會傷人
export const leap = function* (g, b, tx, ty, T, r, z, o = {}) { const W = g.inside(tx, ty, 50), x0 = b.x, y0 = b.y; b.up = 1; b.air = 1; circ(g, b, W.x, W.y, r, T, { m: o.m, fn: () => { g.R.shake(o.shake || 7); g.R.shock(W.x, W.y, .9); g.R.push(W.x, W.y, 110, 0, 0, 380); o.fn?.(W); } }); const N = Math.max(4, Math.round(T / .033)); for (let i = 1; i <= N; i++) { const u = i / N; b.x = lerp(x0, W.x, smooth(0, 1, u)); b.y = lerp(y0, W.y, smooth(0, 1, u)); b.z = sin(u * Math.PI) * z; b.vx = b.vy = 0; yield T / N; } b.z = 0; b.up = 0; b.air = 0; b.sq = .3; };
export const fan = (g, b, x, y, a, n, sp, v, k, o = {}) => { n = Math.max(1, g.nb(n)); for (let i = 0; i < n; i++) g.ball(x, y, a + (n > 1 ? i / (n - 1) - .5 : 0) * sp, v, b.dmg * k, { by: b.k, r: 5.5, life: 4, ...o }); };
export const ringB = (g, b, x, y, n, v, k, o = {}) => { n = Math.max(3, g.nb(n)); const a0 = g.rng.r(0, TAU); for (let i = 0; i < n; i++) g.ball(x, y, a0 + i / n * TAU, v, b.dmg * k, { by: b.k, r: 5.5, life: 3.4, ...o }); };
