// 六個首領。招式用產生器寫：yield 秒數 就是等待。
import { hyp, TAU, angDiff, clamp, damp, lerp, smooth } from './util.js';
import { FOES } from './data.js';
const cos = Math.cos, sin = Math.sin, aimP = (g, b) => Math.atan2(g.p.y - b.y, g.p.x - b.x);
// 跑招式腳本
function run(g, b, dt, make) { if (b.stopT > 0) { b.stopT -= dt; return; } b.w = (b.w ?? 1.2) - dt; let n = 0; while (b.w <= 0 && n++ < 8) { if (!b.gen) b.gen = make(g, b); const r = b.gen.next(); if (r.done) { b.gen = null; b.w += .01; } else b.w += r.value; } }
const glide = (g, b, tx, ty, sp, dt, k = 4) => { const dx = tx - b.x, dy = ty - b.y, d = hyp(dx, dy) || 1, s = Math.min(sp, d * 3); b.vx = damp(b.vx, dx / d * s, k, dt); b.vy = damp(b.vy, dy / d * s, k, dt); };
const step = (g, b, dt, m = 40) => { const sl = b.slowT > 0 ? 1 - b.slowV : 1; b.x += b.vx * dt * sl; b.y += b.vy * dt * sl; const w = g.inside(b.x, b.y, m); b.x = w.x; b.y = w.y; b.hitWall = w.out; b.an += dt; if (hyp(b.x - g.p.x, b.y - g.p.y) < b.r + 6 && !(b.rise > 0) && !b.up) g.hurt(b.dmg, b.x, b.y, b.k); };
const cone = (g, b, a, H, r, T, o = {}) => g.tele.push({ k: 'cone', x: b.x, y: b.y, a, H, r0: 0, r1: r, t: 0, T, who: b, stick: 1, fn: q => { if (g.inTele(q)) g.hurt(b.dmg * (o.m || 1), b.x, b.y, b.k); o.fn?.(q); } });
const circ = (g, b, x, y, r, T, o = {}) => g.tele.push({ k: 'circ', x, y, r, t: 0, T, who: b, fn: q => { if (g.inTele(q)) g.hurt(b.dmg * (o.m || 1), x, y, b.k); o.fn?.(q); } });
const bar = (g, b, x, y, a, len, hw, T, o = {}) => g.tele.push({ k: 'bar', x, y, a, len, hw, t: 0, T, who: b, fn: q => { if (g.inTele(q) && !o.nohit) g.hurt(b.dmg * (o.m || 1), x, y, b.k); o.fn?.(q); } });
// 向外擴散的浪：用輕功或從外面躲
const ringWave = (g, b, x, y, R1, v, dmg, o = {}) => g.fx.push({ k: 'wavering', x, y, R: o.R0 || 24, R1, v, dmg, t: 0, T: 9, hit: 0, by: b.k, el: o.el, gap: o.gap, ga: o.ga, n: o.n });

export const BOSS = {
  /* 九尾狐 */
  fox: {
    init(g, b) { b.tails = 9; b.orb = []; b.spd = 95; b.th = g.rng.r(0, TAU); },
    step(g, b, dt) {
      const p = g.p; b.half = b.hp < b.mhp * .5; if (b.half && !b.split && !b.dash) { b.split = 1; b.gen = null; b.w = 1.1; g.A.boss2(); g.fx.push({ k: 'glyph', ch: '幻', x: b.x, y: b.y - 80, t: 0, T: 1.2, big: 1 }); for (const s of [-1, 1]) { const q = g.inside(b.x + s * 120, b.y + 30, 40), c = { k: 'fox', part: 1, ghost: 1, big: 1, boss: 1, x: b.x, y: b.y, vx: 0, vy: 0, kx: 0, ky: 0, r: b.r, hp: b.mhp * .035, mhp: b.mhp * .035, dmg: b.dmg * .7, m: 99, t: 0, st: 0, sc: 1, mark: -1, fl: 0, dir: 0, face: s, sd: g.rng.f(), an: 0, rise: .4, tails: 9, off: s, tx: q.x, ty: q.y, own: b, step: (g, c, dt) => BOSS.fox.ghost(g, c, dt) }; g.foes.push(c); g.bigs.push(c); } }
      if (b.dash) { step(g, b, dt); if (g.rng.f() < .6) g.R.ink(b.x, b.y - 10, 20, .3); } else { b.th += dt * .55; const R = 150, tx = p.x + cos(b.th) * R, ty = p.y + sin(b.th) * R; b.hold ? glide(g, b, b.x, b.y, 0, dt, 9) : glide(g, b, tx, ty, b.spd, dt); step(g, b, dt); b.face = p.x > b.x ? 1 : -1; b.dir = aimP(g, b); } run(g, b, dt, foxAct);
    },
    ghost(g, c, dt) { const p = g.p; if (c.own.dead) { c.dead = 1; return; } c.x += 0; const o = c.own; if (c.dash) { step(g, c, dt); } else { const a = o.th + c.off * 2.1, tx = p.x + cos(a) * 150, ty = p.y + sin(a) * 150; glide(g, c, tx, ty, 120, dt); step(g, c, dt); c.face = p.x > c.x ? 1 : -1; } run(g, c, dt, ghostAct); },
  },
  /* 畢方 */
  bifang: {
    init(g, b) { b.z = 0; b.spd = 80; }, step(g, b, dt) { const p = g.p; b.half = b.hp < b.mhp * .5; if (!b.hop) { b.hold ? glide(g, b, b.x, b.y, 0, dt, 9) : glide(g, b, p.x - b.face * 150, p.y - 40, b.spd, dt, 3); b.face = p.x > b.x ? 1 : -1; } step(g, b, dt); b.dir = aimP(g, b); run(g, b, dt, bifangAct); },
  },
  /* 夔 */
  kui: { init(g, b) { b.z = 0; b.spd = 0; g.rain = 1; }, end(g) { g.rain = 0; }, step(g, b, dt) { b.half = b.hp < b.mhp * .5; b.hold ? 0 : (b.vx = damp(b.vx, 0, 8, dt), b.vy = damp(b.vy, 0, 8, dt)); step(g, b, dt); if (!b.air) b.face = g.p.x > b.x ? 1 : -1; b.dir = aimP(g, b); run(g, b, dt, kuiAct); } },
  /* 刑天 */
  xt: {
    init(g, b) { b.spd = 58; b.shell = { H: 1.05, cut: .8 }; b.dir = Math.PI / 2; b.sh = 1; b.ax = 0; b.sw = 0; },
    step(g, b, dt) {
      const p = g.p; b.half = b.hp < b.mhp * .5; const a = aimP(g, b); if (b.down > 0) { b.down -= dt; b.shell = null; b.vx = b.vy = 0; if (b.down <= 0) { b.shell = { H: 1.05, cut: .8 }; b.sh = 1; g.A.block(); b.w = .6; } }
      else { if (!b.lock) { b.dir += clamp(angDiff(b.dir, a), -1.5 * dt, 1.5 * dt); } if (b.rush) { b.vx = cos(b.dir) * 430; b.vy = sin(b.dir) * 430; if (g.rng.f() < .7) g.R.ink(b.x, b.y, 26, .4); } else if (b.spin > 0) { b.spin -= dt; glide(g, b, p.x, p.y, 128, dt, 2.4); b.sw += dt * 13; if (hyp(p.x - b.x, p.y - b.y) < 88) g.hurt(b.dmg, b.x, b.y, 'xt'); if (g.rng.f() < .5) { const q = b.sw; g.R.push(b.x + cos(q) * 60, b.y + sin(q) * 60, 40, -sin(q) * 300, cos(q) * 300); } } else if (b.hold) { b.vx = damp(b.vx, 0, 10, dt); b.vy = damp(b.vy, 0, 10, dt); } else glide(g, b, p.x - cos(a) * 60, p.y - sin(a) * 60, b.spd * (b.half ? 1.25 : 1), dt); }
      const ox = b.x, oy = b.y; step(g, b, dt, 34); b.face = cos(b.dir) > 0 ? 1 : -1; if (b.rush) { let hit = b.hitWall; for (const o of g.rocks) if (o.r > 14 && hyp(o.x - b.x, o.y - b.y) < o.r + b.r) hit = 1; if (hit) { b.rush = 0; b.lock = 0; b.down = 4; b.sh = 0; b.gen = null; b.w = 4.2; b.x = ox; b.y = oy; g.R.shake(12); g.R.shock(b.x, b.y, 1.2); g.A.smash(); g.say(b.x, b.y - 100, '破盾', [.75, .1, .1], 1); } } if (!(b.down > 0)) run(g, b, dt, xtAct);
    },
  },
  /* 相柳 */
  xl: {
    init(g, b) { b.heads = []; b.body = 1; b.qs = []; b.spd = 26; for (let i = 0; i < 9; i++) { const a = -Math.PI * (.08 + .84 * i / 8), h = { k: 'xl', part: 1, big: 1, boss: 1, host: b, x: b.x, y: b.y, bx: cos(a) * 105, by: sin(a) * 78 - 18, i, kx: 0, ky: 0, r: 15, hp: 1, mhp: 1, m: 99, t: 0, st: 0, sc: 1, mark: -1, fl: 0, face: cos(a) > 0 ? 1 : -1, sd: g.rng.f(), an: 0, rise: 1.5, open: 0, lx: 0, ly: 0, step: () => {} }; b.heads.push(h); g.foes.push(h); g.bigs.push(h); } },
    end(g, b) { for (const h of b.heads) h.dead = 2; },
    step(g, b, dt) {
      const p = g.p, alive = Math.max(1, Math.ceil(b.hp / b.mhp * 9)); let left = b.heads.filter(h => !h.dead); if (left.length > alive) { const h = left[Math.floor(g.rng.f() * left.length)]; h.dead = 1; g.R.shake(6); g.A.smash(); g.fx.push({ k: 'headoff', x: h.x, y: h.y, t: 0, T: .9, face: h.face, vx: h.face * 60 }); g.zone({ k: 'poison', foe: 1, x: h.x, y: h.y + 20, r: 50, dur: 7, tick: .5, dmg: b.dmg * .5, by: 'xl', wait: .7 }); for (let i = 0, n = g.nb(5), o = g.rng.r(0, TAU); i < n; i++) g.ball(h.x, h.y, o + i / n * TAU, 94, b.dmg * .6, { by: 'xl', r: 6, wait: .5, life: 3 }); left = b.heads.filter(q => !q.dead); }
      if (!b.hold) glide(g, b, p.x, p.y + 60, b.spd + (9 - left.length) * 5, dt, 2); else { b.vx = damp(b.vx, 0, 6, dt); b.vy = damp(b.vy, 0, 6, dt); } step(g, b, dt, 60); b.tr = (b.tr || 0) + hyp(b.vx, b.vy) * dt; if (b.tr > 46) { b.tr = 0; g.zone({ k: 'poison', foe: 1, x: b.x, y: b.y + 10, r: 34, dur: 5, tick: .5, dmg: b.dmg * .4, by: 'xl', wait: .5 }); }
      for (const h of left) { h.t += 0; const sw = sin(b.t * 1.5 + h.i * 1.3), tx = b.x + h.bx + sw * 9 + cos(aimP(g, b)) * 16, ty = b.y + h.by + cos(b.t * 1.9 + h.i) * 7; if (h.bite) { h.x = lerp(h.x, h.lx, Math.min(1, dt * 18)); h.y = lerp(h.y, h.ly, Math.min(1, dt * 18)); } else { h.x = lerp(h.x, tx, Math.min(1, dt * 5)); h.y = lerp(h.y, ty, Math.min(1, dt * 5)); } h.face = p.x > h.x ? 1 : -1; if (h.fl <= 0) h.fl = 0; if (hyp(h.x - p.x, h.y - p.y) < h.r + 6 && !(b.rise > 0)) g.hurt(b.dmg * .8, h.x, h.y, 'xl'); } run(g, b, dt, xlAct);
    },
  },
  /* 燭陰 */
  zy: {
    init(g, b) { b.path = []; b.body = 1; b.qs = []; b.spd = 88; b.th = g.rng.r(0, TAU); b.segs = []; for (let i = 0; i < 24; i++) b.path.push(b.x, b.y); for (let i = 0; i < 11; i++) { const h = { k: 'zy', part: 1, seg: 1, big: 1, boss: 1, host: b, x: b.x, y: b.y, kx: 0, ky: 0, r: 25 - i * .9, hp: 1, mhp: 1, m: 99, t: 0, st: 0, sc: 1, mark: -1, fl: 0, sd: g.rng.f(), an: 0, rise: 1.5, i, a: 0, guard: .5, step: () => {} }; b.segs.push(h); g.foes.push(h); g.bigs.push(h); } b.fr = 0; },
    end(g, b) { for (const h of b.segs) h.dead = 2; g.wind = null; if (g.night) g.dusk(0); g.R.spot[3] = 0; },
    step(g, b, dt) {
      const p = g.p; b.half = b.hp < b.mhp * .62; b.last = b.hp < b.mhp * .3; b.th += dt * (b.fast ? 1.5 : .5); const R = b.fast ? 210 : 175; b.hold ? glide(g, b, b.hx ?? b.x, b.hy ?? b.y, 150, dt, 3) : glide(g, b, p.x + cos(b.th) * R, p.y + sin(b.th) * R * .9, b.spd * (b.fast ? 2.3 : 1), dt, 2.6); step(g, b, dt, 46); b.dir = aimP(g, b); const P = b.path; if (hyp(P[0] - b.x, P[1] - b.y) > 9) { P.unshift(b.x, b.y); if (P.length > 160) P.length = 160; }
      let d = 34, acc = 0, k = 0, sx = b.x, sy = b.y; for (const s of b.segs) { const want = 44 + s.i * 25; while (k + 3 < P.length) { const l = hyp(P[k] - sx, P[k + 1] - sy); if (acc + l >= want) break; acc += l; sx = P[k]; sy = P[k + 1]; k += 2; } const q = k + 1 < P.length ? k : P.length - 2, l = hyp(P[q] - sx, P[q + 1] - sy) || 1, u = clamp((want - acc) / l, 0, 1), nx = lerp(sx, P[q], u), ny = lerp(sy, P[q + 1], u), px = s.i ? b.segs[s.i - 1].x : b.x, py = s.i ? b.segs[s.i - 1].y : b.y; s.x = nx; s.y = ny; s.a = Math.atan2(py - ny, px - nx); if (hyp(s.x - p.x, s.y - p.y) < s.r + 5 && !(b.rise > 0)) g.hurt(b.dmg * .7, s.x, s.y, 'zy'); }
      if (b.beam) { const B = b.beam; B.t += dt; B.a += B.v * dt; const x = b.x, y = b.y - 14; for (const o of B.n) { const a = B.a + o, dx = p.x - x, dy = p.y - y, u = dx * cos(a) + dy * sin(a), v = Math.abs(-dx * sin(a) + dy * cos(a)); if (B.t > .7 && u > 0 && v < 13) g.hurt(b.dmg, x, y, 'zy'); } if (B.t > B.T) b.beam = null; } g.wind = b.blow ? { x: cos(b.dir) * b.blow, y: sin(b.dir) * b.blow } : null; g.R.spot[0] = p.x; g.R.spot[1] = p.y; g.R.spot[2] = 205; g.R.spot[3] = damp(g.R.spot[3], g.night ? .7 : 0, 2.4, dt); run(g, b, dt, zyAct);
    },
  },
};

function* foxAct(g, b) {
  const p = g.p, R = g.rng; yield b.half ? .35 : .7;
  const k = b.k0 = ((b.k0 ?? -1) + 1) % (b.half ? 4 : 3);
  if (k === 0) { for (let i = 0; i < (b.half ? 4 : 3); i++) { const a = aimP(g, b) + R.r(-.12, .12); b.hold = 1; b.pose = 4; bar(g, b, b.x, b.y, a, 270, 20, .62, { nohit: 1 }); yield .62; b.hold = 0; b.pose = 0; b.dash = 1; b.vx = cos(a) * 640; b.vy = sin(a) * 640; b.face = cos(a) > 0 ? 1 : -1; g.A.charge(); yield .4; b.dash = 0; b.vx *= .2; b.vy *= .2; yield .22; } }
  else if (k === 1) { b.hold = 1; const n = b.half ? 2 : 1; for (let i = 0; i < n; i++) { cone(g, b, aimP(g, b), 1.15, 148, .85, { fn: q => { b.sweep = .35; b.sa = q.a; g.A.charge(); g.R.shake(5); g.R.push(b.x + cos(q.a) * 80, b.y + sin(q.a) * 80, 90, cos(q.a) * 420, sin(q.a) * 420, 0, 200); } }); yield 1.15; } b.hold = 0; }
  else if (k === 2) { const n = Math.max(2, g.nb(b.half ? 6 : 5)); b.hold = 1; for (let i = 0; i < n; i++) { const a = -Math.PI * (.1 + .8 * i / (n - 1)); g.ball(b.x + cos(a) * 62, b.y - 34 + sin(a) * 44, 0, 0, b.dmg * .8, { by: 'fox', r: 7, fox: 1, life: 5, home: 1.5, wait: .5 + i * .2, launch: 1 }); const q = g.balls[g.balls.length - 1]; g.later(.5 + i * .2, () => { const s = Math.atan2(p.y - q.y, p.x - q.x) + R.r(-.35, .35); q.vx = cos(s) * 134; q.vy = sin(s) * 134; g.A.shot(); }); } yield 1.6; b.hold = 0; yield 1; }
  else { b.hold = 1; for (let w = 0; w < 3; w++) { const o = R.r(0, TAU), n = g.nb(9); for (let i = 0; i < n; i++) g.ball(b.x, b.y - 20, o + i / n * TAU, 106, b.dmg * .7, { by: 'fox', r: 6, fox: 1, life: 4 }); g.A.shot(); yield .65; } b.hold = 0; }
  yield b.half ? .5 : 1;
}
function* ghostAct(g, c) { yield 1.6 + g.rng.f() * 1.4; const a = aimP(g, c); bar(g, c, c.x, c.y, a, 240, 18, .7, { nohit: 1 }); c.vx = c.vy = 0; yield .7; c.dash = 1; c.vx = cos(a) * 580; c.vy = sin(a) * 580; yield .4; c.dash = 0; c.vx = c.vy = 0; }

function* bifangAct(g, b) {
  const p = g.p, R = g.rng, hop = function* (tx, ty, T, r) { const W = g.inside(tx, ty, 40), x0 = b.x, y0 = b.y; b.hop = 1; b.up = 1; circ(g, b, W.x, W.y, r, T, { fn: () => { g.R.shake(6); g.R.shock(W.x, W.y, .8); g.A.boom(60); g.fx.push({ k: 'spark', x: W.x, y: W.y, r, t: 0, T: .5, sd: R.f() }); const n = g.nb(b.half ? 9 : 7), o = R.r(0, TAU); for (let i = 0; i < n; i++) g.ball(W.x, W.y - 6, o + i / n * TAU, 110, b.dmg * .7, { by: 'bifang', r: 5.5, fire: 1, life: 3 }); } }); const n = Math.round(T / .033); for (let i = 1; i <= n; i++) { const u = i / n; b.x = lerp(x0, W.x, smooth(0, 1, u)); b.y = lerp(y0, W.y, smooth(0, 1, u)); b.z = sin(u * Math.PI) * 120; b.vx = b.vy = 0; yield T / n; } b.z = 0; b.up = 0; b.hop = 0; };
  yield .7; const k = b.k0 = ((b.k0 ?? -1) + 1) % (b.half ? 4 : 3);
  if (k === 0) for (let i = 0; i < 3; i++) { yield* hop(p.x + p.vx * .4, p.y + p.vy * .4, b.half ? .72 : .85, 58); yield .3; }
  else if (k === 1) { b.hold = 1; b.pose = 2; for (let i = 0; i < (b.half ? 4 : 3); i++) { const a = aimP(g, b), n = g.nb(b.half ? 4 : 3); for (let j = 0; j < n; j++) g.ball(b.x + b.face * 30, b.y - 70, a + (j - (n - 1) / 2) * .3 + .15 * (i % 2 ? 1 : -1), 146 + i * 6, b.dmg * .7, { by: 'bifang', r: 5.5, fire: 1, life: 4 }); g.A.shot(); yield .55; } b.pose = 0; b.hold = 0; }
  else if (k === 2) { b.hold = 1; b.pose = 2; for (let i = 0; i < (b.half ? 5 : 3); i++) { const a = R.r(0, Math.PI), c = i ? { x: p.x + R.r(-120, 120), y: p.y + R.r(-120, 120) } : p, L = 520, x = c.x - cos(a) * L / 2, y = c.y - sin(a) * L / 2; bar(g, b, x, y, a, L, 14, .95, { fn: () => { g.A.flame(.5); for (let j = 0; j < 14; j++) { const d = L * (j + .5) / 14, W = g.inside(x + cos(a) * d, y + sin(a) * d, 4); if (!W.out) g.zone({ k: 'flame', foe: 1, x: W.x, y: W.y, r: 17, dur: b.half ? 4.6 : 3.8, tick: .5, dmg: b.dmg * .6, by: 'bifang' }); } } }); yield .32; } b.pose = 0; yield 1.3; b.hold = 0; }
  else { b.hop = 1; b.up = 1; const c = { x: p.x, y: p.y }, a0 = Math.atan2(b.y - c.y, b.x - c.x), N = 42; for (let i = 0; i <= N; i++) { const a = a0 + i / N * TAU * 1.05, q = g.inside(c.x + cos(a) * 165, c.y + sin(a) * 165, 14), u = Math.min(1, i / 6); b.x = lerp(b.x, q.x, .3 + u * .7); b.y = lerp(b.y, q.y, .3 + u * .7); b.z = 46; b.vx = b.vy = 0; b.face = -sin(a) > 0 ? 1 : -1; if (i > 3) g.zone({ k: 'flame', foe: 1, x: q.x, y: q.y, r: 19, dur: 3.4, tick: .5, dmg: b.dmg * .6, by: 'bifang' }); yield .045; } b.z = 0; b.up = 0; b.hop = 0; yield* hop(p.x, p.y, .8, 72); yield .5; yield* hop(p.x, p.y, .7, 60); }
  yield b.half ? .4 : .8;
}
function* kuiAct(g, b) {
  const p = g.p, R = g.rng, jump = function* (T, dist, r, n) { const a = aimP(g, b), d = Math.min(dist, hyp(p.x - b.x, p.y - b.y)), W = g.inside(b.x + cos(a) * d, b.y + sin(a) * d, 60), x0 = b.x, y0 = b.y; b.air = 1; b.up = 1; circ(g, b, W.x, W.y, r, T, { fn: () => { g.R.shake(10); g.R.shock(W.x, W.y, 1.3); g.A.kui(); for (let i = 0; i < n; i++) g.later(i * .42, () => ringWave(g, b, W.x, W.y, 330, 165, b.dmg * .8, { gap: .48, n: 2, ga: Math.atan2(p.y - W.y, p.x - W.x) + R.sign() * R.r(.25, .8) })); g.R.push(W.x, W.y, 130, 0, 0, 420); g.R.ink(W.x, W.y, 70, .5, [.16, .3, .44]); } }); const N = Math.round(T / .033); for (let i = 1; i <= N; i++) { const u = i / N; b.x = lerp(x0, W.x, u); b.y = lerp(y0, W.y, u); b.z = sin(u * Math.PI) * 95; b.vx = b.vy = 0; yield T / N; } b.z = 0; b.up = 0; b.air = 0; b.sq = .3; };
  yield .55; const k = b.k0 = ((b.k0 ?? -1) + 1) % (b.half ? 4 : 3);
  if (k === 0) { for (let i = 0; i < 3; i++) { yield* jump(b.half ? .7 : .82, 190, 62, b.half && i === 2 ? 2 : 1); yield b.half ? .5 : .75; } }
  else if (k === 1) { b.pose = 1; const n = b.half ? 14 : 9; for (let i = 0; i < n; i++) { g.A.drumf(); const c = i % 3 === 0 ? { x: p.x + p.vx * .5, y: p.y + p.vy * .5 } : { x: p.x + R.r(-150, 150), y: p.y + R.r(-190, 190) }; g.tele.push({ k: 'circ', x: c.x, y: c.y, r: 38, t: 0, T: .95, who: b, fn: q => { g.fx.push({ k: 'bolt', foe: 1, x0: q.x + R.r(-40, 40), y0: g.cam.y - g.vh / 2 - 30, x1: q.x, y1: q.y, t: 0, T: .3, sd: R.f(), big: 1 }); g.R.flash([.86, .92, .98], .2, 10); g.A.thunder(); g.R.stamp(S => S.blot(q.x, q.y, 24, [.12, .12, .15], .3, { seed: q.x % 1, rough: .8, wash: .5 })); if (g.inTele(q)) g.hurt(b.dmg, q.x, q.y, 'kui'); } }); yield b.half ? .24 : .32; } b.pose = 0; yield .9; }
  else if (k === 2) { b.pose = 1; const a = aimP(g, b); cone(g, b, a, .62, 300, 1, { m: .9, fn: q => { g.A.roar(); g.R.shake(8); for (let i = 0; i < 4; i++) g.fx.push({ k: 'roar', x: b.x, y: b.y - 20, a: q.a, H: .62, R: 30 - i * 34, R1: 310, v: 520, t: 0, T: .9 }); g.R.push(b.x + cos(q.a) * 150, b.y + sin(q.a) * 150, 170, cos(q.a) * 620, sin(q.a) * 620); } }); yield 1.5; b.pose = 0; }
  else { b.pose = 1; g.A.roar(); for (let w = 0; w < 2; w++) { const v = R.chance(.5) ? 1 : -1, hole = p.y + R.r(-120, 120), S = g.S, x0 = g.cam.x - v * (g.vw / 2 + 30); for (let i = 0; i < 26; i++) { const y = g.cam.y - g.vh / 2 + (i + .5) / 26 * g.vh; if (Math.abs(y - hole) < 76) continue; g.balls.push({ x: x0, y, vx: v * 112, vy: 0, r: 8, dmg: b.dmg * .8, t: 0, life: 6, by: 'kui', tide: 1 }); } yield 1.5; } b.pose = 0; }
  yield b.half ? .4 : .8;
}
function* xtAct(g, b) {
  const p = g.p, R = g.rng, swing = function* (T, r, H) { b.lock = 1; b.hold = 1; const a = aimP(g, b); b.dir = a; b.ax = -1; cone(g, b, a, H, r, T, { fn: q => { b.ax = 1; b.sw = .32; b.sf = b.sf === 1 ? -1 : 1; g.fx.push({ k: 'slash', foe: 1, x: b.x, y: b.y - 20, a: q.a, H, r, t: 0, T: .34, flip: b.sf > 0, th: 1, sd: R.f() }); g.A.chop(); g.R.shake(5); g.R.push(b.x + cos(q.a) * r * .6, b.y + sin(q.a) * r * .6, 80, cos(q.a) * 380, sin(q.a) * 380); } }); yield T + .22; b.lock = 0; b.hold = 0; b.ax = 0; };
  yield .8; const k = b.k0 = ((b.k0 ?? -1) + 1) % (b.half ? 5 : 3);
  if (k === 0) for (let i = 0; i < 3; i++) { yield* swing(b.half ? .5 : .62, 122, 1.1); yield .16; }
  else if (k === 1) { b.lock = 1; b.hold = 1; const a = aimP(g, b); b.dir = a; bar(g, b, b.x, b.y, a, 620, 32, .95, { nohit: 1 }); g.A.growl(); yield .95; b.hold = 0; b.rush = 1; g.A.charge(); yield 1.35; b.rush = 0; b.lock = 0; b.vx *= .2; b.vy *= .2; yield .4; }
  else if (k === 2 || k === 4) { const n = b.half ? 3 : 1; b.hold = 1; for (let i = 0; i < n; i++) { const a = aimP(g, b) + (i - (n - 1) / 2) * .5; b.noaxe = 1; g.balls.push({ x: b.x, y: b.y - 30, x0: b.x, y0: b.y - 30, vx: cos(a) * 330, vy: sin(a) * 330, r: 21, dmg: b.dmg, t: 0, life: 2.5, by: 'xt', axe: 1, hard: 1 }); const q = g.balls[g.balls.length - 1]; g.later(.75, () => { q.vx *= -.06; q.vy *= -.06; }); g.later(1, () => { const c = Math.atan2(b.y - 30 - q.y, b.x - q.x); q.vx = cos(c) * 370; q.vy = sin(c) * 370; }); g.A.charge(); yield .25; } yield 1.5; b.noaxe = 0; b.hold = 0; }
  else { b.spin = 3.6; for (let i = 0; i < 6; i++) { g.A.chop(1); yield .55; } b.spin = 0; b.vx = b.vy = 0; b.hold = 1; g.on.event?.('rows', 'soldier'); if (g.foes.length < 60) for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, q = g.inside(p.x + cos(a) * 170, p.y + sin(a) * 170, 14); g.spawn('soldier', q.x, q.y); } yield 1.4; b.hold = 0; }
  yield b.half ? .45 : .9;
}
function* xlAct(g, b) {
  const p = g.p, R = g.rng, H = () => b.heads.filter(h => !h.dead); yield .7; const L = H().length, rage = L <= 5, k = b.k0 = ((b.k0 ?? -1) + 1) % 4;
  if (k === 0 || k === 2) { const n = rage ? 8 : 6; for (let i = 0; i < n; i++) { const S = H(); if (!S.length) break; const h = R.pick(S), a = Math.atan2(p.y - h.y, p.x - h.x), len = Math.min(230, hyp(p.x - h.x, p.y - h.y) + 40), x = h.x, y = h.y; h.open = 1; g.tele.push({ k: 'bar', x, y, a, len, hw: 15, t: 0, T: .7, who: h, fn: q => { h.bite = 1; h.lx = x + cos(a) * len; h.ly = y + sin(a) * len; g.A.bite(); if (g.inTele(q)) g.hurt(b.dmg, x, y, 'xl'); g.later(.34, () => { h.bite = 0; h.open = 0; }); } }); yield rage ? .3 : .42; } yield .9; }
  else if (k === 1) { b.hold = 1; for (let w = 0; w < (rage ? 4 : 3); w++) { for (const h of H()) { h.open = 1; const x = p.x + R.r(-130, 130), y = p.y + R.r(-160, 160); if (R.f() < .62) g.tele.push({ k: 'circ', x, y, r: 30, t: 0, T: 1, who: h, spit: [h.x, h.y], fn: q => { if (g.inTele(q)) g.hurt(b.dmg * .7, x, y, 'xl'); g.zone({ k: 'poison', foe: 1, x, y, r: 32, dur: 5.5, tick: .5, dmg: b.dmg * .45, by: 'xl' }); g.A.splash(1); } }); } yield 1.05; } for (const h of H()) h.open = 0; b.hold = 0; }
  else { b.hold = 1; const n = g.nb(rage ? 22 : 17); for (let i = 0; i < n; i++) { const S = H(); if (!S.length) break; const h = S[i % S.length]; h.open = 1; g.ball(h.x + h.face * 12, h.y, aimP(g, h) + sin(i * .8) * .5, 124, b.dmg * .6, { by: 'xl', r: 5.5, venom: 1, life: 3.4 }); if (i % 3 === 0) g.A.shot(); yield 2.4 / n; } for (const h of H()) h.open = 0; yield .5; b.hold = 0; }
  yield rage ? .4 : .8;
}
function* zyAct(g, b) {
  const p = g.p, R = g.rng, S = g.S, eye = on => { b.fr = on ? 1 : 0; g.dusk(on); }; yield .9; const k = b.k0 = ((b.k0 ?? -1) + 1) % (b.half ? 6 : 4);
  if (k === 0) { b.hold = 1; b.hx = b.x; b.hy = b.y; const a = aimP(g, b), v = R.sign(), N = b.last ? [0, Math.PI, Math.PI / 2, -Math.PI / 2] : b.half ? [0, Math.PI] : [0]; b.beam = { t: 0, T: b.last ? 4.6 : 3.8, a: a - v * .9, v: v * (b.last ? .62 : .72), n: N }; g.A.beam(); yield b.last ? 4.6 : 3.8; b.hold = 0; b.hx = b.hy = null; }
  else if (k === 1) { eye(1); b.fast = 1; yield 1.2; for (let i = 0; i < (b.half ? 5 : 3); i++) { const a = R.r(0, TAU), q = g.inside(p.x + cos(a) * 190, p.y + sin(a) * 190, 14); g.spawn('shade', q.x, q.y); yield .35; } yield 2.6; b.fast = 0; }
  else if (k === 2) { b.hold = 1; b.hx = b.x; b.hy = b.y; b.fr = 2; g.A.gust(); b.blow = 74; const n = g.nb(b.half ? 30 : 22), T = b.half ? 3.6 : 2.6; for (let i = 0; i < n; i++) { g.ball(b.x, b.y + 24, aimP(g, b) + R.r(-.66, .66), R.r(104, 158), b.dmg * .55, { by: 'zy', r: 5, ice: 1, slow: 1, life: 3.4 }); yield T / n; } b.blow = 0; b.fr = g.night ? 1 : 0; b.hold = 0; b.hx = b.hy = null; yield .5; if (g.night) eye(0); }
  else if (k === 3) { b.hold = 1; b.hx = b.x; b.hy = b.y; b.fr = 2; g.A.roar(); for (let i = 0; i < (b.half ? 4 : 3); i++) { ringWave(g, b, b.x, b.y, 460, 150, b.dmg * .8, { el: 3, gap: .5, ga: aimP(g, b) + R.r(-.85, .85), R0: 50 }); g.R.shake(5); yield .85; } b.fr = g.night ? 1 : 0; b.hold = 0; b.hx = b.hy = null; yield .5; }
  else if (k === 4) { b.fast = 1; for (let i = 0; i < 12; i++) { const c = { x: p.x + R.r(-150, 150), y: p.y + R.r(-190, 190) }; if (i % 3 === 0) { c.x = p.x + p.vx * .5; c.y = p.y + p.vy * .5; } circ(g, b, c.x, c.y, 40, .95, { m: .9, fn: () => { g.boom(c.x, c.y, 40, 3); g.zone({ k: 'flame', foe: 1, x: c.x, y: c.y, r: 24, dur: 2.6, tick: .5, dmg: b.dmg * .5, by: 'zy' }); } }); yield .24; } yield .9; b.fast = 0; }
  else { eye(!g.night); yield .6; b.hold = 1; b.hx = b.x; b.hy = b.y; b.fr = 2; const n = g.nb(b.last ? 32 : 25); for (let i = 0; i < n; i++) { const a = i * .62 + (i % 2) * Math.PI; g.ball(b.x, b.y + 20, a, 106, b.dmg * .6, { by: 'zy', r: 5.5, fire: !g.night, ice: g.night, life: 4 }); if (i % 4 === 0) g.A.shot(); yield 2.6 / n; } b.fr = g.night ? 1 : 0; b.hold = 0; b.hx = b.hy = null; }
  yield b.last ? .3 : b.half ? .55 : .9;
}
// 擴散的浪在 game 的特效清單裡，這裡負責推進與判定
export function waves(g, dt) { const p = g.p; for (const f of g.fx) { if (f.k !== 'wavering' && f.k !== 'roar') continue; f.R += f.v * dt; if (f.R > f.R1) { f.t = 99; continue; } if (f.k === 'roar') continue; const d = hyp(p.x - f.x, p.y - f.y), a = Math.atan2(p.y - f.y, p.x - f.x); let open = 0; if (f.gap) for (let i = 0, n = f.n || 1; i < n; i++) if (Math.abs(angDiff(f.ga + i / n * TAU, a)) < f.gap) open = 1; if (!f.hit && Math.abs(d - f.R) < 11 && !open) { if (g.hurt(f.dmg, null, null, f.by)) f.hit = 1; } } }
