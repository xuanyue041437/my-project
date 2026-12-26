// 六張地圖新加的首領。招式一樣用產生器寫：yield 秒數 就是等待
import { hyp, TAU, angDiff, clamp, damp, lerp, smooth } from './util.js';
import { run, glide, step, cone, circ, bar, body, ringWave, beamStep, leap, fan, ringB, aimP } from './bosskit.js';
const cos = Math.cos, sin = Math.sin, PI = Math.PI, at = Math.atan2;
const face = (g, b) => { b.face = g.p.x > b.x ? 1 : -1; }, orbit = (g, b, dt, R, w, k = 4) => { b.th += dt * w; glide(g, b, g.p.x + cos(b.th) * R, g.p.y + sin(b.th) * R * .9, b.spd, dt, k); }, stay = (g, b, dt) => glide(g, b, b.x, b.y, 0, dt, 9), nextK = (b, n) => b.k0 = ((b.k0 ?? -1) + 1) % n;
const basic = (act, o = {}) => ({ init(g, b) { b.z = 0; b.spd = o.spd || 90; b.th = g.rng.r(0, TAU); o.init?.(g, b); }, end(g, b) { g.wind = null; g.fog = 0; o.end?.(g, b); }, step(g, b, dt) { b.half = b.hp < b.mhp * .5; if (b.dash) { if (g.rng.f() < .6) g.R.ink(b.x, b.y - 8, 20, .3); } else if (!b.air && !b.gone) { b.hold ? stay(g, b, dt) : orbit(g, b, dt, o.R || 160, o.w || .5); if (!b.lockf) face(g, b); } o.step?.(g, b, dt); step(g, b, dt, o.m || 40); b.dir = aimP(g, b); if (b.sq > 0) b.sq -= dt; run(g, b, dt, act); } });
const rushTo = function* (g, b, a, T, v, d, o = {}) { b.hold = 1; b.lockf = 1; b.face = cos(a) > 0 ? 1 : -1; b.pose = 4; bar(g, b, b.x, b.y, a, v * d + 40, o.hw || 22, T, { nohit: 1 }); g.A.growl(); yield T; b.hold = 0; b.pose = 5; b.dash = 1; b.vx = cos(a) * v; b.vy = sin(a) * v; g.A.charge(); yield d; b.dash = 0; b.pose = 0; b.vx *= .15; b.vy *= .15; b.lockf = 0; };
const stomps = function* (g, b, n, gap, r, T, el, o = {}) { const p = g.p; for (let i = 0; i < n; i++) { const x = p.x + p.vx * .35 + (o.sp ? g.rng.r(-o.sp, o.sp) : 0), y = p.y + p.vy * .35 + (o.sp ? g.rng.r(-o.sp, o.sp) : 0); circ(g, b, x, y, r, T, { m: o.m, fn: () => { g.fx.push({ k: o.fx || 'spike', foe: 1, x, y, r, el, t: 0, T: .55, sd: g.rng.f() }); g.R.shake(2); g.A.stone(1); o.fn?.(x, y); } }); yield gap; } };
const bolt = (g, b, x, y, r, T) => g.tele.push({ k: 'circ', x, y, r, t: 0, T, who: b, fn: q => { g.fx.push({ k: 'bolt', foe: 1, x0: q.x + g.rng.r(-40, 40), y0: g.cam.y - g.vh / 2 - 30, x1: q.x, y1: q.y, t: 0, T: .3, sd: g.rng.f(), big: 1 }); g.R.flash([.86, .92, .98], .12, 12); g.A.thunder(.6); if (g.inTele(q)) g.hurt(b.dmg, q.x, q.y, b.k); } });
const tide = (g, b, o = {}) => { const v = o.v || (g.rng.chance(.5) ? 1 : -1), hole = g.p.y + g.rng.r(-120, 120), x0 = g.cam.x - v * (g.vw / 2 + 30), n = 26; for (let i = 0; i < n; i++) { const y = g.cam.y - g.vh / 2 + (i + .5) / n * g.vh; if (Math.abs(y - hole) < (o.gap || 78)) continue; g.balls.push({ x: x0, y, vx: v * (o.sp || 116), vy: 0, r: 8, dmg: b.dmg * .75, t: 0, life: 6, by: b.k, tide: 1, ice: o.ice, fishb: o.fish }); } };

/* ══════ 青丘 ══════ */
function* liliAct(g, b) {
  const p = g.p, R = g.rng; yield b.half ? .4 : .75; const k = nextK(b, b.half ? 4 : 3);
  if (k === 0 || k === 2 && !b.half) for (let i = 0; i < (b.half ? 3 : 2); i++) { yield* rushTo(g, b, aimP(g, b), b.half ? .6 : .75, 470, .62); yield .25; }
  else if (k === 1) { // 鑽進土裡追過來
    b.hold = 1; g.A.stone(0); g.fx.push({ k: 'dirt', foe: 1, x: b.x, y: b.y, r: 44, t: 0, T: .6, sd: R.f() }); yield .35; b.gone = 1; b.up = 1; b.under = 1; const N = 34; for (let i = 0; i < N; i++) { const a = aimP(g, b), v = Math.min(172, hyp(p.x - b.x, p.y - b.y) * 3); b.x += cos(a) * v * .065; b.y += sin(a) * v * .065; b.vx = b.vy = 0; if (i % 2 === 0) g.fx.push({ k: 'mound', foe: 1, x: b.x, y: b.y, r: 20, t: 0, T: 1.4, sd: R.f() }); yield .065; }
    circ(g, b, b.x, b.y, 62, .7, { m: 1.1, fn: () => { g.R.shake(8); g.R.shock(b.x, b.y, 1); g.A.boom(60); g.fx.push({ k: 'dirt', foe: 1, x: b.x, y: b.y, r: 70, t: 0, T: .7, sd: R.f() }); ringB(g, b, b.x, b.y - 8, b.half ? 9 : 7, 112, .7, { clod: 1 }); } }); yield .7; b.gone = 0; b.under = 0; b.up = 0; b.hold = 0; b.sq = .3; yield .5; }
  else { b.hold = 1; b.pose = 4; yield .3; for (let i = 0; i < 2; i++) { g.R.shake(6); g.A.kui(); ringWave(g, b, b.x, b.y, 340, 160, b.dmg * .8, { gap: .46, n: 2, el: 4, ga: aimP(g, b) + R.sign() * R.r(.3, .9) }); yield .75; } b.pose = 0; yield* stomps(g, b, 6, .2, 32, .8, 4, { sp: 110, fx: 'dirt' }); b.hold = 0; yield .5; }
  yield b.half ? .3 : .6;
}
function* lushuAct(g, b) {
  const p = g.p, R = g.rng; yield b.half ? .35 : .7; const k = nextK(b, 3);
  if (k === 0) { b.gal = 1; b.spd = 260; const n = b.half ? 16 : 11; for (let i = 0; i < n; i++) { const u = i / n, a = b.th + PI * .7 + u * 5, d = 96 * (1 - u); circ(g, b, p.x + p.vx * .4 + cos(a) * d, p.y + p.vy * .4 + sin(a) * d, 30, .85, { fn: q => { g.fx.push({ k: 'dirt', foe: 1, x: q?.x ?? p.x, y: q?.y ?? p.y, r: 26, t: 0, T: .45, sd: R.f() }); g.A.hop(); } }); yield .19; } b.gal = 0; b.spd = 90; yield .7; }
  else if (k === 1) { b.hold = 1; b.pose = 2; for (let i = 0; i < 3; i++) { g.A.flute?.(i * 2); ringWave(g, b, b.x, b.y - 10, 360, 150, b.dmg * .75, { gap: .5, n: 2, el: 6, ga: aimP(g, b) + R.r(-1, 1) }); yield .72; } b.pose = 0; b.hold = 0; yield .5; }
  else for (let i = 0; i < 3; i++) { if (b.twin && !b.twin.dead) b.twin.go = aimP(g, b.twin); yield* rushTo(g, b, aimP(g, b), .68, 560, .55, { hw: 20 }); yield .18; }
  yield b.half ? .3 : .6;
}
const twinStep = (g, c, dt) => { const o = c.own, p = g.p; if (o.dead) { c.dead = 1; return; } c.an += dt; if (c.go != null) { c.tw = .68; c.la = c.go; c.go = null; bar(g, c, c.x, c.y, c.la, 340, 18, .68, { nohit: 1 }); } if (c.tw > 0) { c.tw -= dt; c.vx = c.vy = 0; if (c.tw <= 0) c.ds = .5; } else if (c.ds > 0) { c.ds -= dt; c.vx = cos(c.la) * 540; c.vy = sin(c.la) * 540; } else glide(g, c, p.x * 2 - o.x, p.y * 2 - o.y, 210, dt); step(g, c, dt); if (!(c.ds > 0)) c.face = p.x > c.x ? 1 : -1; };
const mkTwin = (g, b) => { const q = g.inside(b.x + 120, b.y, 40), c = { k: 'lushu', part: 1, ghost: 1, big: 1, boss: 1, x: q.x, y: q.y, vx: 0, vy: 0, kx: 0, ky: 0, r: b.r, hp: b.mhp * .05, mhp: b.mhp * .05, dmg: b.dmg * .7, m: 99, t: 0, st: 0, sc: 1, mark: -1, fl: 0, dir: 0, face: 1, sd: g.rng.f(), an: 0, rise: .5, own: b, step: twinStep }; g.foes.push(c); g.bigs.push(c); g.A.boss2(); return c; };
function* changyouAct(g, b) {
  const p = g.p, R = g.rng; yield b.half ? .45 : .8; const k = nextK(b, 3);
  if (k === 0) for (let i = 0; i < 3; i++) { yield* leap(g, b, p.x + p.vx * .4, p.y + p.vy * .4, b.half ? .6 : .72, i === 2 ? 80 : 60, 90, { fn: W => { g.fx.push({ k: 'splash', foe: 1, x: W.x, y: W.y, r: 60, t: 0, T: .5, sd: R.f() }); if (i === 2) ringB(g, b, W.x, W.y - 6, b.half ? 9 : 7, 108, .7, { drop: 1 }); } }); yield .25; }
  else if (k === 1) { b.hold = 1; b.pose = 3; for (let i = 0; i < (b.half ? 4 : 3); i++) { fan(g, b, b.x + b.face * 24, b.y - 40, aimP(g, b), 5, 1, 140, .7, { drop: 1, r: 6.5 }); g.A.splash(0); yield .6; } b.pose = 0; b.hold = 0; }
  else { // 大水：只有幾塊乾的地方能站
    b.hold = 1; b.pose = 2; g.A.laugh?.(); const S = []; for (let i = 0; i < 40 && S.length < (b.half ? 2 : 3); i++) { const a = R.r(0, TAU), d = R.r(60, 170), W = g.inside(p.x + cos(a) * d, p.y + sin(a) * d, 50); if (!S.some(q => hyp(q.x - W.x, q.y - W.y) < 120)) S.push({ x: W.x, y: W.y, r: b.half ? 40 : 46 }); } g.flood = { t: 0, T: b.half ? 1.7 : 2.1, dur: 1.5, safe: S, dmg: b.dmg * .8, by: b.k, acc: .6 }; g.on.event?.('flood'); yield (b.half ? 1.7 : 2.1) + 1.4; b.pose = 0; b.hold = 0; }
  yield b.half ? .35 : .7;
}
function* fenghuangAct(g, b) {
  const p = g.p, R = g.rng; yield b.re ? .35 : .65; const k = nextK(b, b.half || b.re ? 4 : 3);
  if (k === 0) { b.hold = 1; b.pose = 2; const n = b.re ? 4 : 3; for (let i = 0; i < n; i++) { fan(g, b, b.x, b.y - 46, aimP(g, b) + (i % 2 ? .1 : -.1), b.re ? 9 : 7, 1.7, 138, .7, { plume: i % 5 }); g.A.bird?.(); yield .55; } b.pose = 0; b.hold = 0; }
  else if (k === 1) for (let i = 0; i < 2; i++) { const a = aimP(g, b), L = 560; b.hold = 1; b.pose = 3; b.lockf = 1; b.face = cos(a) > 0 ? 1 : -1; const x = b.x, y = b.y; bar(g, b, x, y, a, L, 24, .85, { fn: () => { for (let j = 1; j < 11; j++) { const W = g.inside(x + cos(a) * L * j / 11, y + sin(a) * L * j / 11, 6); if (!W.out) g.zone({ k: 'flame', foe: 1, x: W.x, y: W.y, r: 18, dur: 2.8, tick: .5, dmg: b.dmg * .5, by: b.k }); } } }); yield .85; b.hold = 0; b.dash = 1; b.vx = cos(a) * L / .5; b.vy = sin(a) * L / .5; g.A.flame(.7); yield .5; b.dash = 0; b.vx = b.vy = 0; b.pose = 0; b.lockf = 0; yield .4; }
  else if (k === 2) { b.hold = 1; b.pose = 2; const o = R.r(0, TAU), n = b.re ? 12 : 9; for (let i = 0; i < n; i++) { const m = g.nb(5); for (let j = 0; j < m; j++) g.ball(b.x, b.y - 40, o + i * .24 * (b.re && i > 6 ? -1 : 1) + j / m * TAU, 118, b.dmg * .65, { by: b.k, r: 5.5, life: 4, plume: j }); yield .2; } b.pose = 0; b.hold = 0; yield .5; }
  else { b.hold = 1; b.pose = 2; g.A.flute?.(4); for (let i = 0; i < 2; i++) { ringWave(g, b, b.x, b.y - 20, 380, 170, b.dmg * .8, { gap: .42, n: 3, el: 3, ga: aimP(g, b) + R.r(-1, 1) }); yield .7; } b.pose = 0; b.hold = 0; }
  yield b.re ? .3 : .6;
}
/* ══════ 天山崑崙 ══════ */
function* zhuyanAct(g, b) {
  const p = g.p, R = g.rng; yield b.half ? .4 : .75; const k = nextK(b, 3);
  if (k === 0) for (let i = 0; i < 3; i++) { yield* leap(g, b, p.x + p.vx * .4, p.y + p.vy * .4, b.half ? .62 : .76, i === 2 ? 84 : 58, 100, { fn: W => { if (i === 2) ringWave(g, b, W.x, W.y, 300, 170, b.dmg * .75, { gap: .5, n: 2, ga: aimP(g, b) + R.sign() * R.r(.3, .9) }); } }); yield .2; }
  else if (k === 1) { b.hold = 1; b.pose = 3; const n = b.half ? 7 : 5, o = R.r(0, TAU); b.sp = []; for (let i = 0; i < n; i++) { const a = o + i / n * TAU, W = g.inside(p.x + cos(a) * 150, p.y + sin(a) * 150, 20); circ(g, b, W.x, W.y, 24, .7, { fn: () => { b.sp.push({ x: W.x, y: W.y, i, t: 0 }); g.A.stone(i); } }); yield .1; } yield .9; for (const q of b.sp) { const a = at(b.y - q.y, b.x - q.x), l = hyp(b.x - q.x, b.y - q.y); bar(g, b, q.x, q.y, a, l, 13, .8, { m: .9, fn: () => { q.fly = 1; g.A.spear(); } }); } yield 1.15; b.sp = []; b.pose = 0; b.hold = 0; }
  else for (let i = 0; i < (b.half ? 4 : 3); i++) { b.hold = 1; cone(g, b, aimP(g, b), 1.05, 140, b.half ? .5 : .62, { fn: q => { b.sweep = .3; b.sa = q.a; g.fx.push({ k: 'slash', foe: 1, x: b.x, y: b.y - 20, a: q.a, H: 1.05, r: 140, t: 0, T: .32, flip: i % 2, th: 1, sd: R.f() }); g.A.chop(); g.R.shake(4); } }); yield b.half ? .62 : .78; b.hold = 0; yield .1; }
  yield b.half ? .35 : .65;
}
/* ══════ 北海 ══════ */
function* zhuhuaiAct(g, b) {
  const p = g.p, R = g.rng; yield b.half ? .4 : .75; const k = nextK(b, b.half ? 3 : 2);
  if (k === 0) { let a = aimP(g, b), v = 440; const n = b.half ? 6 : 4; b.hold = 1; b.pose = 4; bar(g, b, b.x, b.y, a, 430, 28, .85, { nohit: 1 }); g.A.growl(); yield .85; b.hold = 0; b.pose = 5; b.lockf = 1; for (let i = 0; i < n; i++) { b.dash = 1; b.vx = cos(a) * v; b.vy = sin(a) * v; b.face = cos(a) > 0 ? 1 : -1; g.A.charge(); for (let j = 0; j < 40; j++) { yield .033; const ox = b.x - g.cam.x, oy = b.y - g.cam.y, hx = Math.min(g.vw, 700) / 2 - 24, hy = g.vh / 2 - 60; if (b.hitWall || Math.abs(ox) > hx && ox * b.vx > 0 || Math.abs(oy) > hy && oy * b.vy > 0) break; } g.R.shake(7); g.R.shock(b.x, b.y, .8); g.A.smash(); g.fx.push({ k: 'spike', foe: 1, x: b.x, y: b.y, r: 40, el: 2, t: 0, T: .5, sd: R.f() }); a = aimP(g, b) + R.r(-.18, .18); v = Math.min(680, v * 1.09); b.vx = b.vy = 0; if (i < n - 1) { bar(g, b, b.x, b.y, a, 400, 26, .34, { nohit: 1 }); yield .34; } } b.dash = 0; b.pose = 0; b.lockf = 0; b.hold = 1; b.dizzy = 1.8; b.vuln = 1.8; yield 1.8; b.hold = 0; }
  else if (k === 1) { b.hold = 1; b.pose = 4; yield* stomps(g, b, b.half ? 13 : 9, .26, 36, .85, 2); b.pose = 0; b.hold = 0; yield .7; }
  else { b.hold = 1; b.pose = 2; cone(g, b, aimP(g, b), .6, 290, 1, { fn: q => { g.fx.push({ k: 'icewind', foe: 1, x: b.x, y: b.y - 20, a: q.a, H: .6, r: 290, t: 0, T: .7, sd: R.f() }); g.A.frost(1); if (g.inTele(q)) p.slow = 2; } }); yield 1.5; fan(g, b, b.x, b.y - 26, aimP(g, b), 7, 1.3, 130, .7, { ice: 1 }); yield .5; b.pose = 0; b.hold = 0; }
  yield b.half ? .35 : .7;
}
function* feiyiAct(g, b) {
  const p = g.p, R = g.rng; yield b.half ? .4 : .75; const k = nextK(b, 3);
  if (k === 0) { const W = g.inside(p.x, p.y, 60), ga = R.r(0, TAU); b.coil = { x: W.x, y: W.y, R: 215, ga, t: 0, gap: b.half ? .5 : .62 }; b.coiling = 1; b.pose = 2; g.A.hiss?.(); const T = b.half ? 3.9 : 4.4; for (let i = 0; i < T * 30; i++) { yield .0333; const c = b.coil; c.t += .0333; c.R = lerp(215, 62, clamp((c.t - .9) / (T - .9), 0, 1)); c.ga += .0333 * (b.half ? .5 : .3); if (c.t > .8) { const dx = p.x - c.x, dy = p.y - c.y, d = hyp(dx, dy); if (Math.abs(d - c.R) < 15 && Math.abs(angDiff(at(dy, dx), c.ga)) > c.gap) g.hurt(b.dmg * .7, p.x + dx, p.y + dy, b.k); } } b.coil = null; b.coiling = 0; b.pose = 0; yield .4; }
  else if (k === 1) { b.hold = 1; const a = aimP(g, b), s0 = R.sign(), n = b.half ? 4 : 3; for (let i = 0; i < n; i++) { const s = i % 2 ? -s0 : s0, x = b.x - sin(a) * s * 112, y = b.y + cos(a) * s * 112; bar(g, b, x - cos(a) * 40, y - sin(a) * 40, a, 560, 102, b.half ? 1.05 : 1.2, { fn: () => { b.slam = { s, a, t: 0 }; g.R.shake(9); g.R.shock(x + cos(a) * 200, y + sin(a) * 200, 1); g.A.seal(); } }); yield b.half ? 1.15 : 1.35; } b.hold = 0; b.slam = null; yield .3; }
  else { b.hold = 1; b.pose = 2; for (let i = 0; i < (b.half ? 5 : 4); i++) { fan(g, b, b.x, b.y - 8, aimP(g, b), 3, .7, 150, .7, { fire: 1 }); circ(g, b, p.x + R.r(-90, 90), p.y + R.r(-90, 90), 30, .9, { fn: q => { const X = q?.x, Y = q?.y; if (X != null) g.zone({ k: 'flame', foe: 1, x: X, y: Y, r: 26, dur: 3.4, tick: .5, dmg: b.dmg * .5, by: b.k }); g.A.flame(.4); } }); yield .5; } b.pose = 0; b.hold = 0; }
  yield b.half ? .35 : .7;
}
function* heluoAct(g, b) {
  const p = g.p, R = g.rng; yield b.half ? .4 : .7; const k = nextK(b, b.half ? 4 : 3), fish = (x, y, a, v, o = {}) => g.balls.push({ x, y, vx: cos(a) * v, vy: sin(a) * v, r: 11, dmg: b.dmg * .75, t: 0, life: 4, by: b.k, fishb: 1, heavy: 1, ...o });
  if (k === 0) { b.hold = 1; b.split = 1; for (let w = 0; w < (b.half ? 3 : 2); w++) { const o = R.r(0, TAU), n = 10, X = p.x, Y = p.y, m = R.i(0, 4); for (let i = 0; i < n; i++) { const a = o + i / n * TAU; if (i % 5 === m) continue; const x = X + cos(a) * 235, y = Y + sin(a) * 235; bar(g, b, x, y, a + PI, 235, 10, .95, { nohit: 1, fn: () => fish(x, y, a + PI, 330, { life: 1.4 }) }); } g.A.splash(0); yield 1.15; } b.split = 0; b.hold = 0; yield .4; }
  else if (k === 1) { b.hold = 1; b.split = 1; for (let i = 0; i < (b.half ? 3 : 2); i++) { tide(g, b, { fish: 1, sp: 138, gap: 84, v: i % 2 ? 1 : -1 }); g.A.splash(1); yield 1.35; } b.split = 0; b.hold = 0; yield .4; }
  else if (k === 2) for (let i = 0; i < 3; i++) { yield* rushTo(g, b, aimP(g, b), .6, 520, .5, { hw: 20 }); const n = g.nb(4); for (let j = 0; j < n; j++) fish(b.x, b.y, R.r(0, TAU) + j, 130, { life: 3 }); yield .2; }
  else { b.hold = 1; b.pose = 2; g.A.growl(); for (let i = 0; i < 3; i++) { ringWave(g, b, b.x, b.y, 360, 165, b.dmg * .75, { gap: .46, n: 2, el: 2, ga: aimP(g, b) + R.r(-1, 1) }); yield .65; } b.pose = 0; b.hold = 0; }
  yield b.half ? .35 : .65;
}
function* yuqiangAct(g, b) {
  const p = g.p, R = g.rng; yield b.half ? .45 : .75; const k = nextK(b, b.half ? 4 : 3);
  if (k === 0) { b.hold = 1; b.pose = 2; const s = p.x > b.x ? 1 : -1; b.gst = { a: s > 0 ? 0 : PI, t: 3.6 }; g.A.gust(1); for (let i = 0; i < (b.half ? 3 : 2); i++) { tide(g, b, { v: s, ice: 1, sp: 128, gap: 80 }); yield 1.4; } b.pose = 0; b.hold = 0; yield .5; }
  else if (k === 1) { b.hold = 1; b.pose = 3; g.A.hiss?.(); for (const s of [-1, 1]) g.zone({ k: 'serpent', foe: 1, x: b.x + s * 40, y: b.y + 10, r: 17, dur: 5.5, tick: .4, dmg: b.dmg * .5, by: b.k, wait: .5, chase: b.half ? 110 : 98, wob: s }); yield .8; for (let i = 0; i < 3; i++) { fan(g, b, b.x, b.y - 50, aimP(g, b), 5, 1.1, 136, .65, { ice: 1 }); yield .6; } b.pose = 0; b.hold = 0; yield .8; }
  else if (k === 2) for (let i = 0; i < 3; i++) { yield* leap(g, b, p.x + p.vx * .4, p.y + p.vy * .4, .72, 60, 110, { fn: W => ringB(g, b, W.x, W.y - 6, 7, 112, .65, { ice: 1 }) }); yield .25; }
  else { // 化成鯤，從底下跳出來
    b.hold = 1; g.A.splash(1); g.fx.push({ k: 'splash', foe: 1, x: b.x, y: b.y, r: 90, t: 0, T: .6, sd: R.f() }); yield .3; b.gone = 1; b.up = 1; b.under = 2; for (let n = 0; n < 2; n++) { for (let i = 0; i < 26; i++) { const a = aimP(g, b), v = Math.min(210, hyp(p.x - b.x, p.y - b.y) * 3); b.x += cos(a) * v * .06; b.y += sin(a) * v * .06; b.vx = b.vy = 0; yield .06; } circ(g, b, b.x, b.y, 112, 1, { m: 1.2, fn: () => { b.kun = 1.1; g.R.shake(13); g.R.shock(b.x, b.y, 1.6); g.A.splash(1); g.A.roar2(); g.fx.push({ k: 'splash', foe: 1, x: b.x, y: b.y, r: 130, t: 0, T: .8, sd: R.f() }); ringWave(g, b, b.x, b.y, 380, 175, b.dmg * .8, { gap: .45, n: 2, el: 2, ga: aimP(g, b) + R.r(-1, 1) }); } }); yield 1.5; } b.gone = 0; b.up = 0; b.under = 0; b.hold = 0; b.sq = .3; yield .7; }
  yield b.half ? .35 : .7;
}
/* ══════ 東海 ══════ */
function* qiqueAct(g, b) {
  const p = g.p, R = g.rng; yield b.half ? .4 : .7; const k = nextK(b, b.half ? 3 : 2);
  if (k === 0) { b.up = 1; b.air = 1; for (let i = 1; i <= 8; i++) { b.z = i / 8 * 210; b.vx = b.vy = 0; yield .04; } b.high = 1; for (let n = 0; n < (b.half ? 5 : 4); n++) { for (let i = 0; i < 12; i++) { b.x = lerp(b.x, p.x + p.vx * .3, .2); b.y = lerp(b.y, p.y + p.vy * .3, .2); yield .04; } let hit = 0; circ(g, b, b.x, b.y, 56, .58, { fn: () => { g.R.shake(7); g.A.stab?.(); g.A.smash(); g.fx.push({ k: 'clawf', foe: 1, x: b.x, y: b.y, r: 62, t: 0, T: .4, sd: R.f() }); } }); for (let i = 0; i < 13; i++) { b.z = 210 * (1 - Math.pow(i / 12, 3)); yield .04; } yield .22; for (let i = 1; i <= 6; i++) { b.z = i / 6 * 210; yield .035; } } for (let i = 1; i <= 8; i++) { b.z = 210 * (1 - i / 8); yield .035; } b.z = 0; b.up = 0; b.air = 0; b.high = 0; yield .4; }
  else if (k === 1) { b.hold = 1; b.pose = 2; for (let i = 0; i < (b.half ? 5 : 4); i++) { fan(g, b, b.x, b.y - 40, aimP(g, b) + (i % 2 ? .1 : -.1), 7, 1.3, 162, .75, { plume: 6 }); g.A.gust(.4); yield .42; } b.pose = 0; b.hold = 0; }
  else for (let i = 0; i < 2; i++) { const a = aimP(g, b), L = 580; b.hold = 1; b.lockf = 1; b.pose = 3; b.face = cos(a) > 0 ? 1 : -1; for (const s of [-1, 0, 1]) bar(g, b, b.x - sin(a) * s * 104, b.y + cos(a) * s * 104, a, L, 17, .9, { fn: () => g.fx.push({ k: 'windcut', foe: 1, x: b.x - sin(a) * s * 104, y: b.y + cos(a) * s * 104, a, len: L, w: 17, t: 0, T: .4, sd: R.f() }) }); yield .9; b.hold = 0; b.dash = 1; b.vx = cos(a) * L / .42; b.vy = sin(a) * L / .42; g.A.charge(); yield .42; b.dash = 0; b.vx = b.vy = 0; b.pose = 0; b.lockf = 0; yield .35; }
  yield b.half ? .3 : .6;
}
function* tianwuAct(g, b) {
  const R = g.rng; yield b.half ? .5 : .85; const k = nextK(b, 3);
  if (k === 0) { b.hold = 1; const n = b.half ? 5 : 4, o = aimP(g, b) + PI / n; b.beam = { a: o, v: R.sign() * (b.half ? .42 : .34), n: Array.from({ length: n }, (_, i) => i / n * TAU), t: 0, T: b.half ? 5.2 : 4.6, w: 14, len: 520, water: 1 }; g.A.beam(.6); yield b.half ? 5.4 : 4.8; b.beam = null; b.hold = 0; }
  else if (k === 1) { b.hold = 1; for (let i = 0; i < (b.half ? 4 : 3); i++) { const o = aimP(g, b) + R.r(-.2, .2), sf = R.sign() > 0 ? 1 : 7, L = [0, ...R.shuffle([1, 2, 3, 4, 5, 6, 7].filter(j => j !== sf)).slice(0, b.half ? 5 : 4)]; for (const j of L) cone(g, b, o + j / 8 * TAU, .385, 300, b.half ? .95 : 1.15, { fn: q => { g.fx.push({ k: 'tailslam', foe: 1, x: b.x, y: b.y, a: q.a, r: 300, t: 0, T: .45, sd: R.f() }); } }); g.later(b.half ? .95 : 1.15, () => { g.R.shake(8); g.A.seal(); }); yield b.half ? 1.2 : 1.5; } b.hold = 0; }
  else { b.hold = 1; for (let i = 0; i < 3; i++) { tide(g, b, { sp: 124, gap: 80 }); g.A.splash(1); yield 1.3; } b.hold = 0; }
  yield b.half ? .5 : .9;
}
/* ══════ 中山 ══════ */
function* jiaochongAct(g, b) {
  const p = g.p, R = g.rng; yield b.half ? .4 : .75; const k = nextK(b, 3), hives = g.foes.filter(e => e.k === 'hive' && !e.dead).length;
  if (k === 0) { b.hold = 1; b.pose = 2; if (hives < 3) for (let i = 0; i < 3 - hives; i++) { const a = R.r(0, TAU), W = g.inside(p.x + cos(a) * R.r(120, 190), p.y + sin(a) * R.r(120, 190), 40), h = g.spawn('hive', W.x, W.y, { quiet: 1 }); h.rise = .6; } g.A.ghost?.(); yield .8; for (let i = 0; i < 3; i++) { fan(g, b, b.x + (i % 2 ? 14 : -14), b.y - 62, aimP(g, b), b.half ? 6 : 4, .9, 152, .6, { sting: 1, r: 4.6 }); g.A.needle(); yield .4; } b.pose = 0; b.hold = 0; }
  else if (k === 1) { b.hold = 1; b.pose = 3; for (let i = 0; i < (b.half ? 6 : 4); i++) { const x = p.x + p.vx * .5 + R.r(-60, 60), y = p.y + p.vy * .5 + R.r(-60, 60); circ(g, b, x, y, 42, .9, { fn: () => { g.zone({ k: 'honey', foe: 1, x, y, r: 44, dur: 6, tick: .8, dmg: b.dmg * .35, by: b.k, slow: 1 }); g.A.splash(0); } }); yield .32; } b.pose = 0; b.hold = 0; yield .5; }
  else { b.hold = 1; const n = b.half ? 14 : 9, o = aimP(g, b); for (let i = 0; i < n; i++) { for (const s of b.half ? [-1, 1] : [i % 2 ? 1 : -1]) fan(g, b, b.x + s * 14, b.y - 62, aimP(g, b) + s * (.75 - i / n * .75), 1, 0, 160, .6, { sting: 1, r: 4.6 }); if (i % 2) g.A.needle(); yield .15; } b.hold = 0; }
  yield b.half ? .35 : .7;
}
function* fuzhuAct(g, b) {
  const p = g.p, R = g.rng, branch = (x, y, a, l, d, T) => { if (d > 2) return; bar(g, b, x, y, a, l, 11 - d * 1.6, T, { m: .85, fn: () => { g.fx.push({ k: 'antler', foe: 1, x, y, a, len: l, w: 12 - d * 2, t: 0, T: .6, sd: R.f() }); if (!d) { g.A.stone(1); g.R.shake(3); } } }); for (const s of [-1, 1]) branch(x + cos(a) * l * (s > 0 ? .98 : .72), y + sin(a) * l * (s > 0 ? .98 : .72), a + s * (.44 + R.r(-.08, .08)), l * .8, d + 1, T + .22); };
  yield b.half ? .4 : .75; const k = nextK(b, 3);
  if (k === 0) { b.hold = 1; b.pose = 2; const n = b.half ? 4 : 3; for (let i = 0; i < n; i++) { const a = aimP(g, b); branch(b.x + cos(a) * 20, b.y - 20 + sin(a) * 20, a, 150, 0, .85); if (b.half) { const W = g.inside(p.x + cos(a) * 190, p.y + sin(a) * 190, 10); branch(W.x, W.y, a + PI + R.r(-.3, .3), 110, 1, 1); } yield 1.05; } b.pose = 0; b.hold = 0; yield .4; }
  else if (k === 1) for (let i = 0; i < 3; i++) { const a = aimP(g, b), x0 = b.x, y0 = b.y; yield* rushTo(g, b, a, .62, 520, .6, { hw: 20 }); const L = hyp(b.x - x0, b.y - y0); for (let d = 20; d < L; d += 40) g.zone({ k: 'puddle', foe: 1, x: x0 + cos(a) * d, y: y0 + sin(a) * d, r: 25, dur: 5, tick: .8, dmg: b.dmg * .25, by: b.k, slow: 1 }); g.A.splash(0); yield .2; }
  else { b.hold = 1; b.pose = 2; for (let i = 0; i < 3; i++) { ringWave(g, b, b.x, b.y, 380, 158, b.dmg * .75, { gap: .3, n: 4, el: 2, ga: R.r(0, TAU) }); g.A.gong?.(.4); yield .7; } b.pose = 0; b.hold = 0; }
  yield b.half ? .35 : .7;
}
function* mafuAct(g, b) {
  const p = g.p, R = g.rng; yield b.half ? .4 : .75; const k = nextK(b, 3);
  if (k === 0) { g.fog = 1; g.A.ghost?.(); b.hold = 1; yield .5; b.hide = 1; b.gone = 1; b.up = 1; const n = b.half ? 5 : 3; for (let i = 0; i < n; i++) { const a = R.r(0, TAU), W = g.inside(p.x + cos(a) * 205, p.y + sin(a) * 205, 40); b.x = W.x; b.y = W.y; b.vx = b.vy = 0; b.eyes = .85; face(g, b); g.A.laugh?.(); yield .3; const u = aimP(g, b); bar(g, b, b.x, b.y, u, 400, 24, .6, { nohit: 1 }); yield .6; b.hide = 0; b.gone = 0; b.up = 0; b.hold = 0; b.dash = 1; b.pose = 5; b.lockf = 1; b.vx = cos(u) * 760; b.vy = sin(u) * 760; b.face = cos(u) > 0 ? 1 : -1; g.A.charge(); yield .5; b.dash = 0; b.pose = 0; b.lockf = 0; b.vx = b.vy = 0; b.hold = 1; yield .3; if (i < n - 1) { b.hide = 1; b.gone = 1; b.up = 1; } } g.fog = 0; b.hide = 0; b.gone = 0; b.up = 0; b.hold = 0; yield .8; }
  else if (k === 1) for (let i = 0; i < (b.half ? 4 : 3); i++) { b.hold = 1; cone(g, b, aimP(g, b), .95, 142, b.half ? .48 : .6, { fn: q => { b.sweep = .3; b.sa = q.a; g.fx.push({ k: 'clawf', foe: 1, x: b.x + cos(q.a) * 70, y: b.y + sin(q.a) * 70, a: q.a, r: 84, t: 0, T: .4, sd: R.f() }); g.A.charge(); g.R.shake(4); } }); yield b.half ? .6 : .74; b.hold = 0; b.vx = cos(aimP(g, b)) * 260; b.vy = sin(aimP(g, b)) * 260; yield .16; }
  else { b.hold = 1; b.pose = 2; g.A.ghost?.(); b.pull = 2.6; yield* stomps(g, b, b.half ? 11 : 8, .26, 34, .8, 7, { sp: 40, fx: 'dirt' }); b.pose = 0; b.hold = 0; yield .5; }
  yield b.half ? .35 : .7;
}
function* jimengAct(g, b) {
  const p = g.p, R = g.rng; yield b.half ? .45 : .8; const k = nextK(b, 3);
  if (k === 0) { b.hold = 1; b.pose = 2; g.A.gust(1); const n = b.half ? 4 : 3; b.tor = Array.from({ length: n }, (_, i) => ({ a: i / n * TAU + R.r(0, 1), x: p.x, y: p.y, t: 0, r: 27 })); b.torT = 6.5; b.tc = { x: p.x, y: p.y }; yield 1; b.pose = 0; b.hold = 0; for (let i = 0; i < 4; i++) { fan(g, b, b.x, b.y - 40, aimP(g, b), 3, .6, 140, .65, { drop: 1 }); yield 1.1; } yield 1; }
  else if (k === 1) { b.hold = 1; b.pose = 3; b.beam = { a: aimP(g, b) + R.sign() * .9, v: 0, chase: b.half ? .56 : .5, n: b.half ? [0, PI] : [0], t: 0, T: 4, w: 15, len: 560, water: 1 }; g.A.beam(.7); yield 4.2; b.beam = null; b.pose = 0; b.hold = 0; }
  else { b.hold = 1; b.pose = 2; const n = b.half ? 14 : 10; for (let i = 0; i < n; i++) { bolt(g, b, p.x + p.vx * (i % 3 ? .15 : .6), p.y + p.vy * (i % 3 ? .15 : .6), 31, .9); if (b.half && i % 3 === 0) bolt(g, b, p.x + R.r(-150, 150), p.y + R.r(-180, 180), 31, .9); yield .3; } b.pose = 0; b.hold = 0; yield .6; }
  yield b.half ? .4 : .75;
}
function* wuluoAct(g, b) {
  const p = g.p, R = g.rng; yield b.half ? .4 : .75; const k = nextK(b, b.half ? 4 : 3);
  if (k === 0) { b.hold = 1; b.pose = 3; const n = b.half ? 4 : 2; for (let w = 0; w < 2; w++) { for (let i = 0; i < n; i++) { const a = aimP(g, b) + (i - (n - 1) / 2) * .5; g.balls.push({ x: b.x, y: b.y - 40, vx: cos(a) * 320, vy: sin(a) * 320, r: 17, dmg: b.dmg * .85, t: 0, life: 2.5, by: b.k, jade: 1, hard: 1 }); const q = g.balls[g.balls.length - 1]; g.later(.72, () => { q.vx *= -.06; q.vy *= -.06; }); g.later(.98, () => { const c = at(b.y - 40 - q.y, b.x - q.x); q.vx = cos(c) * 360; q.vy = sin(c) * 360; }); } g.A.gong?.(.5); yield 1.25; } b.pose = 0; b.hold = 0; yield .7; }
  else if (k === 1) { b.hold = 1; b.pose = 2; for (let i = 0; i < (b.half ? 5 : 4); i++) { ringWave(g, b, b.x, b.y - 10, 400, 165, b.dmg * .75, { gap: .36, n: 3, el: 1, ga: R.r(0, TAU) }); g.A.gong?.(.6); yield .62; } b.pose = 0; b.hold = 0; yield .4; }
  else if (k === 2) for (let i = 0; i < 3; i++) { yield* rushTo(g, b, aimP(g, b), .55, 560, .46, { hw: 18 }); cone(g, b, aimP(g, b), 1, 100, .6, { fn: q => g.fx.push({ k: 'clawf', foe: 1, x: b.x + cos(q.a) * 54, y: b.y + sin(q.a) * 54, a: q.a, r: 70, t: 0, T: .35, sd: R.f() }) }); b.hold = 1; yield .7; b.hold = 0; }
  else { b.hold = 1; b.pose = 2; for (let i = 0; i < 4; i++) { const v = i % 2 ? PI / 2 : 0; for (const s of [-1, 1]) { const a = v + (s > 0 ? PI : 0) + R.r(-.12, .12), o = s * 34, x = p.x - cos(a) * 280 - sin(a) * o, y = p.y - sin(a) * 280 + cos(a) * o; bar(g, b, x, y, a, 560, 19, .85, { fn: () => { g.fx.push({ k: 'runner', foe: 1, x, y, a, len: 560, t: 0, T: .5, sd: R.f() }); g.A.charge(); } }); } yield .95; } b.pose = 0; b.hold = 0; }
  yield b.half ? .35 : .7;
}
/* ══════ 大荒 ══════ */
function* kuafuAct(g, b) {
  const p = g.p, R = g.rng; yield b.half ? .5 : .85; const k = nextK(b, 3);
  if (k === 0) { b.hold = 1; b.pose = 3; for (let i = 0; i < (b.half ? 3 : 2); i++) { const a = aimP(g, b), x = b.x - cos(a) * 60, y = b.y - sin(a) * 60; bar(g, b, x, y, a, 700, 36, 1, { nohit: 1, fn: () => { g.balls.push({ x, y, vx: cos(a) * 250, vy: sin(a) * 250, r: 32, dmg: b.dmg, t: 0, life: 3.2, by: b.k, sunb: 1, hard: 1 }); const q = g.balls[g.balls.length - 1]; for (let j = 1; j < 15; j++) g.later(j * .2, () => { if (!q.gone) g.zone({ k: 'flame', foe: 1, x: q.x, y: q.y + 8, r: 22, dur: 3, tick: .5, dmg: b.dmg * .45, by: b.k }); }); g.A.flame(.8); } }); yield 1.25; } b.pose = 0; b.hold = 0; yield .8; }
  else if (k === 1) { b.hold = 1; b.pose = 2; const n = b.half ? 11 : 8; g.A.stone(0); for (let i = 0; i < n; i++) { const x = p.x + p.vx * .4 + (i % 3 ? R.r(-150, 150) : 0), y = p.y + p.vy * .4 + (i % 3 ? R.r(-150, 150) : 0), W = g.inside(x, y, 20); circ(g, b, W.x, W.y, 32, .9, { fn: () => { g.R.shake(3); g.A.chop(); if (hyp(p.x - W.x, p.y - W.y) > 26) { const o = { x: W.x, y: W.y, r: 13, art: 'taohua', f: i & 1, s: .62, fl: 1, ph: 0, tmp: g.t + 7, born: g.t }; g.rocks.push(o); } } }); yield .22; } b.pose = 0; b.hold = 0; yield .6; }
  else { b.hold = 1; b.pose = 4; g.A.gust(.8); b.suck = b.half ? 3.4 : 2.8; yield b.half ? 3.4 : 2.8; b.pose = 0; g.R.shake(9); g.A.splash(1); ringWave(g, b, b.x, b.y, 420, 185, b.dmg * .85, { gap: .44, n: 2, el: 2, ga: aimP(g, b) + R.r(-1, 1) }); ringB(g, b, b.x, b.y - 30, b.half ? 13 : 9, 126, .7, { drop: 1 }); b.hold = 0; yield .7; }
  yield b.half ? .45 : .8;
}
function* chiyouAct(g, b) {
  const p = g.p, R = g.rng; if (b.half && !b.fg) { b.fg = 1; g.fog = .85; g.A.roar(); g.R.shake(10); yield .8; } yield b.half ? .35 : .65; const k = nextK(b, 5); b.wp = k;
  if (k === 0) for (let i = 0; i < 2; i++) { b.hold = 1; cone(g, b, aimP(g, b), 1.35, 165, b.half ? .6 : .75, { fn: q => { b.sweep = .32; b.sa = q.a; g.fx.push({ k: 'slash', foe: 1, x: b.x, y: b.y - 20, a: q.a, H: 1.35, r: 165, t: 0, T: .36, flip: i % 2, th: 1, sd: R.f() }); g.A.chop(); g.R.shake(6); } }); yield b.half ? .78 : .95; b.hold = 0; }
  else if (k === 1) for (let i = 0; i < 4; i++) { b.hold = 1; const a = aimP(g, b); bar(g, b, b.x, b.y - 8, a, 350, 14, b.half ? .6 : .72, { fn: () => { b.thr = .22; b.sa = a; g.fx.push({ k: 'windcut', foe: 1, x: b.x, y: b.y - 8, a, len: 350, w: 15, t: 0, T: .32, sd: R.f() }); g.A.spear(); } }); yield b.half ? .72 : .86; b.hold = 0; }
  else if (k === 2) { b.spin = b.half ? 3.4 : 2.7; for (let i = 0; i < (b.half ? 7 : 5); i++) { g.A.chop(1); yield .5; } b.spin = 0; b.hold = 1; yield .5; b.hold = 0; }
  else if (k === 3) { b.hold = 1; b.pose = 3; const n = b.half ? 13 : 10; for (let i = 0; i < n; i++) { const x = p.x + p.vx * .4 + (i % 2 ? R.r(-110, 110) : 0), y = p.y + p.vy * .4 + (i % 2 ? R.r(-110, 110) : 0); g.tele.push({ k: 'circ', x, y, r: 27, t: 0, T: .85, who: b, arrow: [b.x, b.y - 60], fn: q => { if (g.inTele(q)) g.hurt(b.dmg * .85, q.x, q.y, b.k); g.fx.push({ k: 'stick', x: q.x, y: q.y, t: 0, T: 1.4, a: 1.2 }); g.A.poke(); } }); if (i % 2) g.A.bow(); yield .22; } b.pose = 0; b.hold = 0; yield .5; }
  else for (let i = 0; i < (b.half ? 3 : 2); i++) { yield* rushTo(g, b, aimP(g, b), .66, 600, .58, { hw: 30 }); g.R.shake(8); g.A.block(); ringB(g, b, b.x, b.y - 10, b.half ? 9 : 7, 130, .7, { iron: 1 }); yield .25; }
  yield b.half ? .3 : .6;
}

export const BOSS2 = {
  lili: basic(liliAct, { spd: 96, R: 150 }),
  lushu: basic(lushuAct, { spd: 90, R: 205, w: 1.5, step(g, b) { if (b.half && !b.twin) b.twin = mkTwin(g, b); } }),
  changyou: basic(changyouAct, { spd: 84, end(g) { g.flood = null; } }),
  fenghuang: basic(fenghuangAct, { spd: 104, R: 190, w: .8, step(g, b) { b.z = b.dash ? 10 : 24 + sin(b.t * 2.6) * 7; } }),
  zhuyan: basic(zhuyanAct, { spd: 96, R: 150, step(g, b, dt) { for (const q of b.sp || []) { q.t += dt; if (q.fly) { q.x = lerp(q.x, b.x, Math.min(1, dt * 11)); q.y = lerp(q.y, b.y - 30, Math.min(1, dt * 11)); } } } }),
  zhuhuai: basic(zhuhuaiAct, { spd: 78, R: 165, step(g, b, dt) { if (b.dizzy > 0) b.dizzy -= dt; } }),
  feiyi: { init(g, b) { b.z = 0; b.spd = 120; b.th = g.rng.r(0, TAU); b.path = []; b.body = 1; b.qs = []; b.segs = []; for (let i = 0; i < 40; i++) b.path.push(b.x, b.y - i); for (let i = 0; i < 18; i++) { const h = { k: 'feiyi', part: 1, seg: 1, big: 1, boss: 1, host: b, x: b.x, y: b.y, kx: 0, ky: 0, r: 16 - (i >> 1) * .7, hp: 1, mhp: 1, m: 99, t: 0, st: 0, sc: 1, mark: -1, fl: 0, sd: g.rng.f(), an: 0, rise: 1.5, i, a: 0, guard: .5, step: () => {} }; b.segs.push(h); g.foes.push(h); g.bigs.push(h); } }, end(g, b) { for (const h of b.segs) h.dead = 2; },
    step(g, b, dt) { const p = g.p; b.half = b.hp < b.mhp * .5; if (b.coil) { const c = b.coil, a = c.ga + (b.coil.gap + .16); b.x = damp(b.x, c.x + cos(a) * c.R, 7, dt); b.y = damp(b.y, c.y + sin(a) * c.R, 7, dt); b.vx = b.vy = 0; b.an += dt; b.a = a + PI / 2; } else { b.hold ? stay(g, b, dt) : orbit(g, b, dt, 190, .8, 2.6); step(g, b, dt, 44); b.a = (b.a ?? 0) + clamp(angDiff(b.a ?? 0, b.hold ? aimP(g, b) : hyp(b.vx, b.vy) > 14 ? at(b.vy, b.vx) : aimP(g, b)), -4 * dt, 4 * dt); } b.dir = aimP(g, b); b.face = cos(b.a) >= 0 ? 1 : -1; const P = b.path; if (hyp(P[0] - b.x, P[1] - b.y) > 7) { P.unshift(b.x, b.y); if (P.length > 170) P.length = 170; } if (b.slam) b.slam.t += dt;
      // 兩條身體：頭後面分成兩邊，各自擺動；圍起來的時候沿著圈排開
      for (const h of b.segs) { const s = h.i & 1 ? 1 : -1, n = (h.i >> 1) + 1; let x, y; if (b.coil) { const c = b.coil, span = (TAU - c.gap * 2) / 2, a = c.ga + c.gap + (s > 0 ? n / 9 * span : TAU - c.gap * 2 - n / 9 * span + .1); x = c.x + cos(a) * c.R; y = c.y + sin(a) * c.R; } else { const j = Math.min(P.length / 2 - 2, n * 3), k = j * 2, dx = P[k] - (P[k + 2] ?? P[k]), dy = P[k + 1] - (P[k + 3] ?? P[k + 1]), l = hyp(dx, dy) || 1, u = Math.min(1, n / 3), w = s * u * (17 + n * 4.5) + sin(b.t * 3.2 + n * .7 + s) * 7 * u, q = b.slam && b.slam.t < .5 && b.slam.s === s ? b.slam : null; if (q) { const f = sin(Math.min(1, q.t * 3) * PI / 2), d = n * 46 * f; x = lerp(b.x, b.x + cos(q.a) * d - sin(q.a) * s * 100, f); y = lerp(b.y, b.y + sin(q.a) * d + cos(q.a) * s * 100, f); } else { x = P[k] - dy / l * w; y = P[k + 1] + dx / l * w; } } h.x = damp(h.x, x, b.coil ? 9 : 16, dt); h.y = damp(h.y, y, b.coil ? 9 : 16, dt); if (hyp(h.x - p.x, h.y - p.y) < h.r + 5 && !(b.rise > 0) && !b.coil) g.hurt(b.dmg * .55, h.x, h.y, b.k); } run(g, b, dt, feiyiAct); } },
  heluo: basic(heluoAct, { spd: 108, R: 185, w: .8 }),
  yuqiang: basic(yuqiangAct, { spd: 92, R: 185, m: 50, step(g, b, dt) { if (b.gst) { b.gst.t -= dt; g.wind = { x: cos(b.gst.a) * 78, y: 0 }; if (b.gst.t <= 0) { b.gst = null; g.wind = null; } } if (b.kun > 0) b.kun -= dt; b.z = b.air ? b.z : b.gone ? 0 : 16 + sin(b.t * 2.2) * 5; } }),
  qique: basic(qiqueAct, { spd: 112, R: 175, w: .8, step(g, b) { if (!b.air) b.z = 18 + sin(b.t * 3) * 5; } }),
  tianwu: basic(tianwuAct, { spd: 44, R: 120, w: .3, m: 60, step(g, b, dt) { beamStep(g, b, dt, 36); b.ro = b.beam ? b.beam.a : (b.ro || 0) + dt * .2; } }),
  jiaochong: basic(jiaochongAct, { spd: 82, R: 170, end(g) { for (const e of g.foes) if (e.k === 'hive' || e.k === 'bee') e.dead = 2; } }),
  fuzhu: basic(fuzhuAct, { spd: 96, R: 190, w: .7 }),
  mafu: basic(mafuAct, { spd: 92, R: 160, step(g, b, dt) { if (b.eyes > 0) b.eyes -= dt; if (b.pull > 0) { b.pull -= dt; const a = at(b.y - g.p.y, b.x - g.p.x); g.wind = { x: cos(a) * 66, y: sin(a) * 66 }; if (b.pull <= 0) g.wind = null; } } }),
  jimeng: basic(jimengAct, { spd: 76, R: 185, init(g) { g.rain = 1; }, end(g) { g.rain = 0; }, step(g, b, dt) { beamStep(g, b, dt, 44, b.face * 26); if (b.torT > 0) { b.torT -= dt; const p = g.p, c = b.tc; c.x = damp(c.x, p.x, .55, dt); c.y = damp(c.y, p.y, .55, dt); for (const q of b.tor) { q.t += dt; q.a += dt * .85; const R = 60 + 130 * Math.abs(sin(q.t * .55 + q.a * .1)); q.x = c.x + cos(q.a) * R; q.y = c.y + sin(q.a) * R; g.R.push(q.x, q.y, 70, 0, 0, -60, 420); if (q.t > .9 && hyp(p.x - q.x, p.y - q.y) < q.r + 5) g.hurt(b.dmg * .7, q.x, q.y, b.k); } if (b.torT <= 0) b.tor = null; } } }),
  wuluo: basic(wuluoAct, { spd: 104, R: 180, w: .7 }),
  kuafu: basic(kuafuAct, { spd: 66, R: 150, m: 60, step(g, b, dt) { const p = g.p; b.trd = (b.trd || 0) + hyp(b.vx, b.vy) * dt; if (b.trd > 74 && !b.hold) { b.trd = 0; g.R.shake(2.5); g.A.stone(0); } if (b.suck > 0) { b.suck -= dt; const dx = b.x - p.x, dy = b.y - 20 - p.y, d = hyp(dx, dy) || 1, v = b.half ? 96 : 84; g.wind = { x: dx / d * v, y: dy / d * v }; g.R.push(b.x, b.y - 20, 230, 0, 0, -420, 160); if (b.suck <= 0) g.wind = null; } } }),
  chiyou: basic(chiyouAct, { spd: 88, R: 150, m: 50, step(g, b, dt) { const p = g.p; if (b.thr > 0) b.thr -= dt; if (b.sweep > 0) b.sweep -= dt; if (b.spin > 0) { b.spin -= dt; b.sw = (b.sw || 0) + dt * 13; glide(g, b, p.x, p.y, 142, dt, 2.6); if (hyp(p.x - b.x, p.y - b.y) < 92) g.hurt(b.dmg, b.x, b.y, b.k); } } }),
};
// 鳳皇：第一次倒下時浴火重生
BOSS2.fenghuang.fall = (g, b) => { if (b.re) return 0; b.re = 1; b.hp = Math.round(b.mhp * .35); b.gen = null; b.w = 1.6; b.rise = 0; b.dash = 0; b.hold = 1; b.pose = 2; b.gone = 1; g.balls.length = 0; g.tele.length = 0; g.A.revive(); g.R.flash([1, .82, .4], .7, 2.4); g.R.shake(12); g.R.shock(b.x, b.y, 1.8); g.fx.push({ k: 'rebirth', foe: 1, x: b.x, y: b.y, r: 150, t: 0, T: 1.5, sd: g.rng.f() }); g.later(1.4, () => { b.gone = 0; b.hold = 0; b.pose = 0; }); g.on.event?.('rebirth'); return 1; };
// 大水：時間一到，沒站在乾的地方就會被淹
export function floodStep(g, dt) { const F = g.flood; if (!F) return; F.t += dt; const p = g.p; if (F.t > F.T && F.t < F.T + F.dur) { if (!F.on) { F.on = 1; g.A.splash(1); g.R.shake(7); } if (!F.safe.some(q => hyp(q.x - p.x, q.y - p.y) < q.r + 6)) { p.slow = .3; F.acc += dt; if (F.acc > .55) { F.acc = 0; g.hurt(F.dmg, null, null, F.by); } } } if (F.t > F.T + F.dur + .5) g.flood = null; }
