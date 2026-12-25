// 二十種兵器的招式。FIRE：冷卻好了出一招；TICK：持續型（撐傘、噴火、光環）；shotStep：飛在空中與留在地上的東西
import { hyp, TAU, angDiff, clamp, lerp, smooth, easeOut, easeIn } from './util.js';
import { EL, ARMS, JIN, MU, SHUI, HUO, TU } from './data.js';

const INK = [.09, .085, .1], cos = Math.cos, sin = Math.sin, PI = Math.PI, at = Math.atan2;
const fx = (g, k, o) => { const f = { k, t: 0, T: .3, sd: g.rng.f(), ...o }; g.fx.push(f); return f; };
const inkArc = (g, x, y, a, H, r, c, k = .5) => { for (let i = -2; i <= 2; i++) { const q = a + i / 2 * H * .85; g.R.ink(x + cos(q) * r * .8, y + sin(q) * r * .8, 22, k * .5, c); } };
const inkLine = (g, x, y, a, len, r, k, c = INK) => { const n = Math.ceil(len / 46); for (let i = 1; i <= n; i++) g.R.ink(x + cos(a) * len * i / n, y + sin(a) * len * i / n, r, k, c); };
// 最近的敵人；skip 是要跳過的，prefer 讓它優先挑還沒打過的
const nearest = (g, x, y, r, skip) => { let b = null, bd = r; g.near(x, y, r, (e, dx, dy) => { if (skip?.has(e.host || e) || e.rise > .3) return; const d = hyp(dx, dy); if (d < bd) { bd = d; b = e; } }); return b; };
// 彈跳的下一個目標：優先挑遠一點的，路線才會拉開
const hopTo = (g, x, y, r, skip) => { const L = []; g.near(x, y, r, (e, dx, dy) => { if (skip?.has(e.host || e) || e.rise > .3) return; if (hyp(dx, dy) > r * .38) L.push(e); }); return L.length ? g.rng.pick(L) : nearest(g, x, y, r, skip); };
// 斬落扇形裡的敵彈
const cutBalls = (g, x, y, a, H, r, fn) => g.shearIn(x, y, r, b => H > 3 || hyp(b.x - x, b.y - y) < 26 || Math.abs(angDiff(a, at(b.y - y, b.x - x))) < H + .1, fn);
// 炸開：半徑裡每個敵人打一次。acc 是火花的顏色
export const ACC = [1, 4, 2, 3, 6];
export function blast(g, x, y, r, dmg, src, el, o = {}) {
  fx(g, 'blast', { x, y, r, el, acc: o.acc ?? ACC[el], T: o.T ?? (r > 70 ? .5 : .38), spk: o.spk ?? .6, lite: o.lite, soft: o.soft }); if (!o.lite) { g.R.push(x, y, r * 1.4, 0, 0, 240, 30); g.R.ink(x, y, r * .8, .45, EL[el].c); g.R.stamp(R => R.blot(x, y, r * .62, [.12, .1, .1], .13, { seed: x * .013 % 1, wash: .7, rough: .6 })); if (r > 84) g.R.shake(o.shake ?? 3); }
  if (o.snd !== 0) (o.snd ? g.A[o.snd]?.() : g.A.boom(r)); g.near(x, y, r, e => g.hit(e, dmg, src, { el, dir: o.dir, kb: o.kb ?? 130, ox: x, oy: y, stun: o.stun, tick: o.tick }));
}
// 地縫：從 (x,y) 往 a 方向裂開，前端以每秒 1300 的速度推進
export function crack(g, x, y, a, o) {
  const go = again => { const hs = new Set(); fx(g, 'crack', { x: x + cos(a) * o.from, y: y + sin(a) * o.from, a, len: o.len, w: o.w, T: again ? .6 : 1, again }); g.beam(x, y, a, o.len + o.from, o.w, (e, u) => { const T = e.host || e; if (hs.has(T)) return; hs.add(T); g.later(Math.max(0, u) / 1300, () => g.hit(e, o.dmg, o.src, { el: TU, dir: o.dir, kb: 110, ka: a })); }, o.from * .8); inkLine(g, x, y, a, o.len, 24, .5, EL[TU].c); };
  go(0); const j0 = g.rng.f() * 9; g.R.stamp(R => { const P = [x + cos(a) * o.from, y + sin(a) * o.from], n = Math.ceil(o.len / 30); for (let i = 1; i <= n; i++) { const d = o.from + o.len * i / n, j = (Math.abs(sin(i * 91.7 + j0) * 4375.5) % 1 * 2 - 1) * o.w * .5; P.push(x + cos(a) * d - sin(a) * j, y + sin(a) * d + cos(a) * j); } R.ribbon(P, t => 10 * (1 - t) + 1.4, INK, .36, { dry: .2, seed: j0 % 1 }); }); if (o.again) g.later(.5, () => { go(1); g.A.chop(1); g.R.shake(4); });
  if (o.rock) g.later(o.len / 1300 + .04, () => { const X = x + cos(a) * (o.len + o.from), Y = y + sin(a) * (o.len + o.from); fx(g, 'spire', { x: X, y: Y, r: o.br, T: .8 }); g.R.shake(4); blast(g, X, Y, o.br, o.rock, o.src, TU, { dir: o.dir, kb: 60, stun: .5, spk: .35 }); });
  if (g.duo.has('srpz') && o.src === 'axe') for (const b of g.bams) { const dx = b.x - x, dy = b.y - y, u = dx * cos(a) + dy * sin(a), v = Math.abs(-dx * sin(a) + dy * cos(a)); if (u > 0 && u < o.len + 30 && v < o.w + 22 && b.t < b.dur) { b.t = b.dur; b.pop = 0; b.done = 1; g.later(u / 1300, () => { fx(g, 'leaves', { x: b.x, y: b.y, r: 60, T: .6 }); blast(g, b.x, b.y, 60, b.dmg * 2, 'zhu', MU, { snd: 'popm' }); }); } }
}
// 落雷：劈中一圈，留下雷池，再往旁邊跳。s 是五雷符的數值
export function thunder(g, e, x, y, dmg, s, o = {}) {
  if (e && !e.dead) { x = e.x; y = e.y; } const r = s.r, seen = new Set(), hit = { el: MU, dir: 1, ox: x, oy: y - 60, kb: 40 }; fx(g, 'bolt', { x0: x + g.rng.r(-60, 60), y0: g.cam.y - g.vh / 2 - 40, x1: x, y1: y, T: .4, big: 1, r }); g.R.flash([.86, .92, .98], o.soft ? .06 : .16, 12); g.R.shake(o.soft ? 1.5 : 3.6); g.A.thunder(); g.R.ink(x, y, r * .8, .7, INK); g.R.push(x, y, r * 1.6, 0, 0, 260); g.R.stamp(R => R.blot(x, y, r * .5, [.12, .1, .14], .3, { seed: x % 1, rough: .9 }));
  g.near(x, y, r, q => { const T = q.host || q; if (seen.has(T)) return; seen.add(T); g.hit(q, dmg, 'fu', hit); }); if (s.field && !o.nofield) g.zone({ k: 'field', x, y, r: s.br, dur: 2, tick: .4, dmg: s.dmg * s.field, src: 'fu', el: MU });
  let cx = x, cy = y; for (let i = 0; i < (o.chain ?? s.chain); i++) { const b = nearest(g, cx, cy, ARMS.fu.jump, seen); if (!b) break; seen.add(b.host || b); const x0 = cx, y0 = cy; cx = b.x; cy = b.y; g.later(.05 + i * .05, () => { if (b.dead) return; fx(g, 'bolt', { x0, y0: y0 - 6, x1: b.x, y1: b.y - 6, T: .32 }); g.hit(b, dmg * s.fall, 'fu', { el: MU, dir: 1, ox: x0, oy: y0, kb: 40 }); }); }
}

/* ---------- 各兵器用到的動作 ---------- */
// 一劍
function cut(g, s, o) {
  const p = g.p, a = p.aim, { d, H, r, th, flip } = o, evo = !!s.big; let n = 0; fx(g, 'slash', { a, H, r, T: th ? .46 : .36, flip, th, fire: o.fire, bo: o.bo, evo, back: o.back }); g.sector(p.x, p.y, a, H, r, e => { if (g.hit(e, d, 'jian', { el: JIN, dir: 1, kb: th ? 210 : 110 })) n++; }); cutBalls(g, p.x, p.y, a, H, r); g.A.sword(th); if (n) g.stop(th ? .055 : .02); g.R.shake(th ? 4 : 1.4);
  inkArc(g, p.x, p.y - 8, a, H, r, o.fire ? EL[HUO].c : INK, th ? .9 : .6); const v = flip ? -1 : 1; g.R.push(p.x + cos(a) * r * .7, p.y + sin(a) * r * .7, r * .5, -sin(a) * 380 * v + cos(a) * 160, cos(a) * 380 * v + sin(a) * 160); if (th) { const x = p.x, y = p.y - 8, sd = g.rng.f(); g.R.stamp(R => R.arc(x, y, r * .86, 8, a, H, INK, .16, { dry: .5, seed: sd, flip })); }
  if (g.duo.has('tdkj')) for (const L of g.lamps) if (!L.kid && L.t >= 0 && hyp(L.x - p.x, L.y - p.y) < r + 24 && Math.abs(angDiff(a, at(L.y - p.y, L.x - p.x))) < H + .25) { L.boost = 2; L.t = L.T; }
  if (o.wave) { const R = s.r * .34 * (evo ? 2 : 1) * (th ? 1.2 : 1); g.shots.push({ k: 'wave', x: p.x + cos(a) * r * .3, y: p.y - 8 + sin(a) * r * .3, a, v: 560, t: 0, life: s.wr / 560, dmg: d * s.wave, r: R, hs: new Set(), fire: o.fire, src: 'jian', evo, flip, sd: g.rng.f() }); }
}
// 一槍
export function thrust(g, s, off = 0) {
  const p = g.p, a = p.aim + off, hj = g.duo.has('hjdd'), X = p.x + cos(a) * s.len, Y = p.y + sin(a) * s.len; let n = 0; fx(g, 'thrust', { a, len: s.len, w: s.w, T: .4, evo: !!s.tri }); g.beam(p.x, p.y, a, s.len, s.w, (e, u) => { if (g.hit(e, s.dmg * (hj && e.chill > 0 ? 1.6 : 1), 'qiang', { el: JIN, dir: 1, kb: 150, ka: a, crit: u > s.len * .75 - e.r * .4 })) n++; }); g.shearBeam(p.x, p.y - 6, a, s.len, s.w + 8); g.A.spear(); if (n) g.stop(.025); g.R.shake(1.6);
  inkLine(g, p.x, p.y - 8, a, s.len, 16, .4); for (const u of [.35, .65, .95]) g.R.push(p.x + cos(a) * s.len * u, p.y + sin(a) * s.len * u, 46, cos(a) * 560, sin(a) * 560); if (s.tip) g.later(.05, () => { g.shearIn(X, Y, s.br); blast(g, X, Y, s.br, s.dmg * s.tip, 'qiang', JIN, { dir: 1, spk: .9, snd: 'popm' }); });
}
const rocket = (g, x, y, a, s, o = {}) => g.shots.push({ k: 'rocket', x, y, a, v: ARMS.feng.spd * g.rng.r(.82, 1.18), wob: g.rng.r(0, TAU), t: 0, life: g.rng.r(.55, .95), dmg: s.dmg, r: 9, br: s.br, home: s.home, src: 'feng', ...o });
const ring = (g, x, y, a, s, hop, o = {}) => g.shots.push({ k: 'ring', x, y, a, v: ARMS.quan.spd, t: 0, life: 14, dmg: s.dmg, r: s.r, s, hop, free: 0, e: null, hs: new Set(), last: null, P: [], src: 'quan', sd: g.rng.f(), ...o });
const kite = (g, s, a, sd, again) => { const p = g.p; g.shots.push({ k: 'kite', x0: p.x, y0: p.y - 8, x: p.x, y: p.y - 8, a, a0: a, sd, t: 0, T: ARMS.yuan.T, life: 9, dmg: s.dmg, r: s.r, s, again, hs: new Set(), P: [], src: 'yuan' }); g.A.kite(); };
const needle = (g, s, a, o = {}) => { const p = g.p; g.shots.push({ k: 'needle', x: p.x + cos(a) * 30, y: p.y - 8 + sin(a) * 30, a, v: 560, t: 0, life: .66, dmg: s.ndmg, r: 9, pierce: 1, hs: new Set(), src: 'san', ...o }); g.A.needle(); };
// 燈落下爆炸
function lampBoom(g, L) {
  const s = L.s, d = L.dmg * (L.boost || 1); blast(g, L.x, L.y, L.r, d, 'deng', HUO, { kb: 190, spk: L.kid ? .5 : .7, T: L.kid ? .42 : .62, lite: L.kid }); if (!L.kid) { fx(g, 'spark', { x: L.x, y: L.y, r: L.r, T: .7 }); g.R.shake(5); g.R.shock(L.x, L.y, .7); if (s.burn) g.zone({ k: 'blaze', x: L.x, y: L.y, r: L.r * .7, dur: 2.5, tick: .4, dmg: s.dmg * s.burn, src: 'deng', el: HUO }); } if (g.duo.has('zltd')) g.drunk = 3;
  if (!L.kid && s.kids) { const F = g.foes.filter(e => !e.dead && !(e.rise > 0) && hyp(e.x - L.x, e.y - L.y) < 240); for (let i = 0; i < s.kids; i++) { const e = F.length ? g.rng.pick(F) : null, a = i / s.kids * TAU + g.rng.r(-.6, .6); g.lamps.push({ x0: L.x, y0: L.y, x: L.x, y: L.y, tx: e ? e.x : L.x + cos(a) * 110, ty: e ? e.y : L.y + sin(a) * 110, t: 0, T: g.rng.r(.6, .85), dmg: s.dmg * .4, r: 58, kid: 1, s, sd: g.rng.f() }); } }
}
const stoneBoom = (g, q, r, d) => { fx(g, 'blast', { x: q.x, y: q.y, r, el: TU, acc: q.b ? 0 : 6, T: .42, spk: .5 }); g.A.boom(r); g.R.push(q.x, q.y, r * 1.3, 0, 0, 220); g.near(q.x, q.y, r, e => g.hit(e, d, 'qi', { el: TU, kb: 160, ox: q.x, oy: q.y })); };

export const FIRE = {
  /* ── 金 ── */
  jian(g, w, s) {
    w.c = (w.c || 0) + 1; const th = w.c % 3 === 0, fire = g.drunk > 0, bo = w.boost ? 1 : 0, k = (bo ? 2 : 1) * (fire ? 1.5 : 1), flip = w.c % 2; w.boost = 0; cut(g, s, { d: s.dmg * (th ? 1.5 : 1) * k, H: th ? ARMS.jian.H3 : ARMS.jian.H, r: s.r * (th ? 1.1 * (s.big || 1) : 1), th, fire, bo, flip, wave: s.wave }); if (s.back) g.later(.18, () => cut(g, s, { d: s.dmg * s.back * k, H: ARMS.jian.H, r: s.r * .94, flip: 1 - flip, fire, bo, back: 1 }));
  },
  qiang(g, w, s) { const n = s.tri || 1; for (let r = 0; r < s.rep; r++) for (let i = 0; i < n; i++) { const o = i - (n - 1) / 2, t = r * .2 + Math.abs(o) * .04; t ? g.later(t, () => thrust(g, s, o * .32)) : thrust(g, s, o * .32); } if (s.drg) g.later(.12, () => { const p = g.p, a = p.aim; g.shots.push({ k: 'sdrg', x: p.x + cos(a) * 40, y: p.y - 8 + sin(a) * 40, a, v: 620, t: 0, life: 520 / 620, dmg: s.dmg * s.drg, r: 38, hs: new Set(), src: 'qiang', sd: g.rng.f() }); g.A.charge(); }); },
  dao(g, w, s) { w.c = (w.c || 0) + 1; const p = g.p, a = p.aim, A = ARMS.dao, big = s.fan && w.c % s.fan === 0, n = s.n * (big ? 2 : 1), sp = big ? Math.min(.22, 2.1 / n) : Math.min(.1, .62 / n); for (let i = 0; i < n; i++) { const o = i - (n - 1) / 2, q = a + o * sp, L = big ? 2 : 10; g.shots.push({ k: 'knife', x: p.x + cos(a) * 16 - sin(a) * o * L, y: p.y - 8 + sin(a) * 16 + cos(a) * o * L, a: q, v: A.spd, t: 0, life: A.range / A.spd, dmg: s.dmg, r: A.hr, pierce: s.pierce, hop: s.hop, ret: s.ret, hs: new Set(), src: 'dao', evo: !!s.ret, sd: g.rng.f() }); } if (big) fx(g, 'fan', { a, r: 90, H: 1.05, T: .3 }); g.A.knife(); g.R.push(p.x + cos(a) * 40, p.y + sin(a) * 40, 50, cos(a) * 320, sin(a) * 320); },
  quan(g, w, s) { const p = g.p; w.cw = 0; for (let i = 0; i < s.n; i++) { const a = p.aim + (i - (s.n - 1) / 2) * .7; ring(g, p.x + cos(a) * 18, p.y - 8 + sin(a) * 18, a, s, s.hop, { moon: i & 1, mine: 1, evo: s.hop > 11 }); } g.A.ringing(0); g.R.push(p.x, p.y, 50, cos(p.aim) * 300, sin(p.aim) * 300); },
  /* ── 木 ── */
  gong(g, w, s, extra) {
    const p = g.p, one = extra != null; if (!one) w.c = (w.c || 0) + 1; const sun = s.sun && !one && w.c % 4 === 0; const vol = k => {
      let b = null, bd = 0; for (const e of g.foes) { if (e.dead || e.rise > .3 || e.gone || !g.view(e.x, e.y, -6)) continue; const d = hyp(e.x - p.x, e.y - p.y); if (d > bd) { bd = d; b = e; } } const a = b ? at(b.y - p.y, b.x - p.x) : p.aim, n = sun ? 1 : one ? extra : s.n; w.a = a; w.show = .5;
      for (let i = 0; i < n; i++) { const q = { k: 'arrow', x: p.x + cos(a) * 14, y: p.y - 8 + sin(a) * 14, x0: p.x, y0: p.y, a: a + (i - (n - 1) / 2) * .12, v: ARMS.gong.spd * (sun ? .8 : 1), t: 0, life: 1.05, dmg: s.dmg * (sun ? s.sun : 1), r: sun ? 65 : ARMS.gong.hr, pierce: sun ? 999 : s.pierce, pop: sun ? 0 : s.dmg * s.pop, br: s.br, hs: new Set(), sun, src: 'gong', evo: !!s.sun, sd: g.rng.f() }; g.shots.push(q); if (sun) q.tr = track(g, q, 36, 2.2, s.dmg * .25, 'gong'); } g.A.bow(sun); if (sun) g.R.shake(5); fx(g, 'twang', { x: p.x + cos(a) * 16, y: p.y - 8 + sin(a) * 16, a, T: .24, sun });
      if (g.duo.has('wjqf') && !one && !k) for (let i = 0; i < 3; i++) rocket(g, p.x, p.y - 8, a + g.rng.r(-.3, .3), g.s.feng);
    }; vol(0); if (s.rep > 1 && !sun && !one) g.later(.17, () => vol(1));
  },
  zhu(g, w, s) {
    const p = g.p, a0 = p.aim, x = p.x, y = p.y, R = s.rows3; for (let q = 0; q < R; q++) { const a = a0 + (q - (R - 1) / 2) * .4; for (let i = 0; i < s.n; i++) g.later(.02 + i * .042, () => { const d = 40 + i * ARMS.zhu.gap, X = x + cos(a) * d + g.rng.r(-3, 3), Y = y + sin(a) * d + g.rng.r(-3, 3); if (g.inside(X, Y, 4).out) return; g.bams.push({ x: X, y: Y, r: s.r, t: 0, dur: s.dur, dmg: s.dmg, pop: s.pop, br: s.br, f: g.rng.i(0, 2), sd: g.rng.f(), fl: g.rng.sign() }); fx(g, 'sprout', { x: X, y: Y, r: s.r, T: .34 }); g.near(X, Y, s.r, e => g.hit(e, s.dmg, 'zhu', { el: MU, kb: 150, ox: X, oy: Y, stun: s.root })); g.A.bamboo(i); g.R.ink(X, Y, 17, .4, EL[MU].c); g.R.push(X, Y, 34, 0, -90, 130); g.R.stamp(k => k.blot(X, Y + 2, 11, [.2, .3, .22], .3, { seed: X % 1, rough: .8 })); }); } g.R.shake(2);
  },
  fu(g, w, s) { const p = g.p, F = g.foes.filter(e => !e.dead && !(e.rise > 0) && !e.gone && g.view(e.x, e.y, 0)).sort((a, b) => b.hp - a.hp); if (!F.length) { w.cd = .25; return; } for (let i = 0; i < s.n; i++) { const e = F[i % Math.min(F.length, s.n)]; g.shots.push({ k: 'fu', e, x: p.x, y: p.y - 14, a: p.aim + (i - (s.n - 1) / 2) * .7, v: 240, t: 0, life: 3, s, src: 'fu', evo: !!s.twice, sd: g.rng.f() }); } if (s.cloud) g.shots.push({ k: 'cloud', e: F[0], x: F[0].x, y: F[0].y, t: 0, life: 4, acc: 0, s, src: 'fu', sd: g.rng.f() }); g.A.paper(); },
  yuan(g, w, s) { for (let i = 0; i < s.n; i++) { const a = g.p.aim + (i - (s.n - 1) / 2) * .55; i ? g.later(i * .08, () => kite(g, s, a, i % 2 ? -1 : 1, s.again)) : kite(g, s, a, 1, s.again); } },
  /* ── 水 ── */
  qin(g, w, s) {
    const p = g.p; w.show = .5 + s.n * .16; if (g.w.jian && g.duo.has('qxjd')) g.w.jian.boost = 1;
    for (let i = 0; i < s.n; i++) g.later(i * .16, () => { const kill = s.kill && i === s.n - 1; g.shots.push({ k: 'sound', x: p.x, y: p.y - 8, a: p.aim, H: s.H || ARMS.qin.H, R: 18, R1: s.r, v: ARMS.qin.spd * (kill ? 1.25 : 1), t: 0, life: 12, dmg: s.dmg * (kill ? s.kill : 1), echo: s.echo, hs: new Set(), kill, src: 'qin', sd: g.rng.f(), i }); g.A.qin(i, kill); });
    if (s.cut) g.later(.16 * s.n + .06, () => { const a = p.aim, H = (s.H || ARMS.qin.H) * .82, hs = new Set(); for (let i = 0; i < 5; i++) { const q = a + (i / 2 - 1) * H; fx(g, 'string', { x: p.x, y: p.y - 8, a: q, len: 380, T: .5 }); g.beam(p.x, p.y, q, 380, 14, e => { const T = e.host || e; if (hs.has(T)) return; hs.add(T); g.hit(e, s.dmg * s.cut, 'qin', { el: SHUI, dir: 1, kb: 60, ka: q }); }); inkLine(g, p.x, p.y - 8, q, 380, 12, .3, EL[SHUI].c); } g.A.snap(); g.R.shake(3); });
    if (g.duo.has('tqtc')) g.later(.16 * s.n, () => { if (g.s.qiang) thrust(g, g.s.qiang); });
  },
  yan(g, w, s) { const p = g.p, U = []; for (let i = 0; i < s.n; i++) { const q = g.dense(ARMS.yan.range, s.r, U) || { x: p.x + cos(p.aim + i) * 120, y: p.y + sin(p.aim + i) * 120 }; U.push(q); g.shots.push({ k: 'blob', x0: p.x, y0: p.y - 16, x: p.x, y: p.y, tx: q.x, ty: q.y, t: -i * .1, T: .42, life: 9, s, src: 'yan', sd: g.rng.f() }); } g.A.splash(0); },
  san(g, w, s) { w.on = s.dur; w.acc = .25; w.rain = 0; w.dur = s.dur; g.A.umbrella(1); },
  /* ── 火 ── */
  hulu(g, w, s) { w.on = s.dur; w.acc = 0; w.gd = 0; w.dur = s.dur; g.A.flame(s.dur); },
  deng(g, w, s) {
    const p = g.p, a = p.aim, A = ARMS.deng, T = g.in.aim == null && p.tgt && !p.tgt.dead ? p.tgt : null, D = T ? clamp(hyp(T.x - p.x, T.y - p.y) - (T.boss ? 0 : (T.spd || 0) * .95), 50, A.dist) : A.dist;
    for (let i = 0; i < s.n; i++) { const o = i - (s.n - 1) / 2, q = s.line ? a + (i % 2 ? .07 : -.07) : a + o * .55, d = s.line ? 76 + i * 74 : D * (1 - Math.abs(o) * .06); g.lamps.push({ x0: p.x, y0: p.y, x: p.x, y: p.y, tx: p.x + cos(q) * d, ty: p.y + sin(q) * d, t: s.line ? 0 : -i * .08, T: s.line ? .75 + i * .15 : A.fly, dmg: s.dmg, r: s.r, s, sd: g.rng.f(), evo: !!s.line }); } g.A.lamp();
  },
  feng(g, w, s) {
    const p = g.p, go = n => { w.show = .6; for (let i = 0; i < n; i++) g.later(i * .018, () => rocket(g, p.x + cos(p.aim) * 16, p.y - 8 + sin(p.aim) * 16, p.aim + (g.rng.f() + g.rng.f() - 1) * ARMS.feng.H, s)); g.A.rockets(); g.R.push(p.x + cos(p.aim) * 30, p.y + sin(p.aim) * 30, 60, cos(p.aim) * 300, sin(p.aim) * 300); g.R.shake(2); }; go(s.n); if (s.two) g.later(.5, () => go(Math.round(s.n * s.two)));
    if (s.dragon) { g.shots.push({ k: 'dragon', x: p.x, y: p.y - 8, a: p.aim, v: 330, t: 0, life: 560 / 330, acc: .15, dmg: s.dragon, dend: s.dend, r: 52, src: 'feng', sd: g.rng.f() }); g.A.charge(); }
  },
  lun(g, w, s) { const p = g.p; for (let i = 0; i < s.n; i++) { const o = i - (s.n - 1) / 2; g.shots.push({ k: 'wheel', x0: p.x, y0: p.y, x: p.x, y: p.y, a: p.aim, o, t: -Math.abs(o) * .06, life: 12, acc: ARMS.lun.tick, s, r: s.r, dmg: s.dmg, n: s.n, spin: g.rng.r(0, 6), src: 'lun', sd: g.rng.f() }); } g.A.wheel(s.grind ? 2.4 : 1.4); },
  /* ── 土 ── */
  yin(g, w, s) { const p = g.p, U = []; for (let i = 0; i < s.n; i++) { const big = s.tai && i === s.n - 1, r = s.r * (big ? s.tai : 1); let q = g.dense(ARMS.yin.range, r, big ? [] : U); if (!q) { if (i) q = { x: U[0].x + cos(i * 1.57) * s.r * 1.4, y: U[0].y + sin(i * 1.57) * s.r * 1.4 }; else q = { x: p.x + cos(p.aim) * 110, y: p.y + sin(p.aim) * 110 }; } U.push(q); g.shots.push({ k: 'seal', x: q.x, y: q.y, r, big, t: -i * .16 - (big ? .16 : 0), T: big ? .62 : .5, life: 9, s, crk: s.crk && (!s.tai || big), src: 'yin', evo: !!s.tai }); } },
  qi(g, w, s) {
    const p = g.p, a = p.aim, A = ARMS.qi, C = g.foes.filter(e => !e.dead && !(e.rise > 0) && hyp(e.x - p.x, e.y - p.y) < 250 && Math.abs(angDiff(a, at(e.y - p.y, e.x - p.x))) < 1.15); for (let i = 0; i < s.n; i++) {
      let x, y; if (C.length && i % 2 === 0) { const e = g.rng.pick(C); x = e.x; y = e.y; } else { const q = a + g.rng.r(-.85, .85), d = g.rng.r(90, 230); x = p.x + cos(q) * d; y = p.y + sin(q) * d; } const W = g.inside(x, y, 14); w.c = (w.c || 0) + 1; const b = w.c & 1;
      g.later(i * .09, () => { g.stones.push({ x: W.x, y: W.y, b, t: 0, dur: s.dur, sd: g.rng.f() }); while (g.stones.length > s.max) { const o = g.stones.shift(); if (s.pop) stoneBoom(g, o, s.br, s.dmg * s.pop); } g.near(W.x, W.y, A.sr, e => g.hit(e, s.dmg, 'qi', { el: TU, kb: 90, ox: W.x, oy: W.y })); g.A.stone(i); fx(g, 'drop', { x: W.x, y: W.y, r: A.sr, T: .36, b }); g.R.push(W.x, W.y, 46, 0, 0, 150);
        if (s.end && g.stones.length >= s.end) g.later(.22, () => { const L = g.stones.splice(0); if (L.length >= 3) { g.R.shake(5); for (const q of L) stoneBoom(g, q, s.br, s.edmg); } }); });
    }
  },
  axe(g, w, s) {
    const p = g.p, a = p.aim, x = p.x, y = p.y; fx(g, 'chop', { x, y: y - 8, a, r: s.r, T: .5, evo: !!s.again }); g.later(.1, () => { let n = 0; g.sector(x, y, a, ARMS.axe.H, s.r, e => { if (g.hit(e, s.dmg, 'axe', { el: TU, dir: 1, kb: 320, ka: a })) n++; }); cutBalls(g, x, y, a, ARMS.axe.H, s.r); g.A.chop(); g.R.shake(6); g.R.shock(x + cos(a) * s.r * .6, y + sin(a) * s.r * .6, .8); if (n) g.stop(.05); g.R.push(x + cos(a) * s.r * .7, y + sin(a) * s.r * .7, 80, cos(a) * 420, sin(a) * 420, 160); inkArc(g, x, y, a, 1, s.r, EL[TU].c, .8);
      for (let i = 0; i < s.tri; i++) crack(g, x, y, a + (i - (s.tri - 1) / 2) * .4, { len: s.len, w: s.w, from: 30, dmg: s.dmg * s.ck, src: 'axe', dir: 1, again: s.again, rock: s.rock && s.dmg * s.rock, br: s.br }); });
  },
  chui(g, w, s) {
    w.c = (w.c || 0) + 1; g.shots.push({ k: 'hammer', t: 0, life: 9, ph: 0, dir: w.c % 2 ? 1 : -1, a0: g.p.aim, th: g.p.aim, R: 20, s, hs: new Set(), P: [], src: 'chui', x: g.p.x, y: g.p.y, evo: !!s.meteor }); g.A.swing(); if (g.duo.has('lxgy') && g.s.gong) FIRE.gong(g, g.w.gong, g.s.gong, 3);
    if (s.meteor) g.later(1.05, () => { const p = g.p, q = g.dense(320, 130) || { x: p.x + cos(p.aim) * 140, y: p.y + sin(p.aim) * 140 }; g.shots.push({ k: 'meteor', x: q.x, y: q.y, r: 130, t: 0, T: .62, life: 3, dmg: s.dmg * s.meteor, src: 'chui', sd: g.rng.f() }); });
  },
};
// 沿途留下的火路：跟著 q 走，一段一段接起來
function track(g, q, hw, dur, dmg, src) { const z = { k: 'track', P: [q.x, q.y + 8], x: q.x, y: q.y, r: hw, hw, dur, tick: .3, dmg, src, el: HUO, live: q, follow: 1 }; g.zone(z); return g.zones[g.zones.length - 1]; }

const hide = (g, w, s, dt) => { if (w.show > 0) w.show -= dt; };
export const TICK = {
  gong: hide, qin: hide, feng: hide,
  san(g, w, s, dt) {
    const p = g.p, A = ARMS.san, dao = g.w.dao; if (dao && g.run.arms.dao) dao.fast = w.on > 0 && g.duo.has('fdjl') ? 2 : 1; w.k = clamp((w.k || 0) + (w.on > 0 ? dt * 9 : -dt * 7), 0, 1); if (!(w.on > 0)) return; w.on -= dt; const a = p.aim;
    cutBalls(g, p.x, p.y, a, A.H, s.r, b => { if (s.refl) { const e = nearest(g, b.x, b.y, 260); needle(g, s, e ? at(e.y - b.y, e.x - b.x) : a, { x: b.x, y: b.y, dmg: s.ndmg * s.refl, big: 1, pierce: 3 }); } if (g.duo.has('ccjj') && g.s.gong && !(w.cj > g.t)) { w.cj = g.t + .1; FIRE.gong(g, g.w.gong, g.s.gong, 1); } });
    w.acc += dt; if (w.acc >= A.tick) { w.acc -= A.tick; g.sector(p.x, p.y, a, A.H, s.r, e => g.hit(e, s.dmg, 'san', { el: SHUI, dir: 1, kb: 150, tick: 1 })); g.R.push(p.x + cos(a) * s.r * .7, p.y + sin(a) * s.r * .7, s.r * .7, cos(a) * 160, sin(a) * 160, 0, 120); } if (s.rain && (w.rain += dt) >= .11) { w.rain -= .11; needle(g, s, a + g.rng.r(-.5, .5)); }
    if (w.on <= 0) { for (let i = 0; i < s.n; i++) g.later(i * .016, () => needle(g, s, a + (i / Math.max(1, s.n - 1) - .5) * 1.05 + g.rng.r(-.03, .03))); g.A.umbrella(0); if (s.spin) { w.k = 0; g.shots.push({ k: 'spin', x0: p.x, y0: p.y - 8, x: p.x, y: p.y - 8, a, t: 0, life: 5, acc: .15, dmg: s.dmg, r: s.r * .5 * (s.big || 1), spin: 0, src: 'san', evo: !!s.big, sd: g.rng.f() }); g.A.wheel(.9, 1); } }
  },
  hulu(g, w, s, dt) {
    if (!(w.on > 0)) return; const p = g.p, a = p.aim, A = ARMS.hulu, H = A.H; w.on -= dt; w.acc += dt; for (const u of [.4, .8]) g.R.push(p.x + cos(a) * s.r * u, p.y + sin(a) * s.r * u, 54, cos(a) * 230, sin(a) * 230); if (g.rng.f() < .6) g.R.ink(p.x + cos(a) * s.r * g.rng.r(.3, .95), p.y + sin(a) * s.r * g.rng.r(.3, .95), 26, .22, EL[HUO].c);
    if (w.acc >= A.tick) {
      w.acc -= A.tick; g.sector(p.x, p.y, a, H, s.r, e => { g.hit(e, s.dmg, 'hulu', { el: HUO, dir: 1, tick: 1, kb: 14 }); e.burn = { d: s.dmg * .6, n: 6, acc: e.burn ? e.burn.acc : 0, src: 'hulu' }; });
      if (g.duo.has('zjst')) for (let i = g.stones.length - 1; i >= 0; i--) { const q = g.stones[i]; if (hyp(q.x - p.x, q.y - p.y) < s.r && Math.abs(angDiff(a, at(q.y - p.y, q.x - p.x))) < H + .1) { g.stones.splice(i, 1); blast(g, q.x, q.y, 65, g.s.qi.dmg * 2.5, 'qi', TU, { acc: 3 }); } }
      if (s.ground && (w.gd = (w.gd || 0) + 1) % 3 === 0) { const d = s.r * g.rng.r(.35, .95), q = a + g.rng.r(-H, H) * .8, W = g.inside(p.x + cos(q) * d, p.y + sin(q) * d, 8); if (!W.out) g.zone({ k: 'blaze', x: W.x, y: W.y, r: 38, dur: 2.5, tick: .3, dmg: s.dmg * s.ground, src: 'hulu', el: HUO }); }
    }
    if (w.on <= 0 && s.jar) { const T = g.in.aim == null && p.tgt && !p.tgt.dead ? p.tgt : null, d = T ? clamp(hyp(T.x - p.x, T.y - p.y), 80, 240) : 200; g.shots.push({ k: 'jar', x0: p.x, y0: p.y - 14, x: p.x, y: p.y, tx: p.x + cos(a) * d, ty: p.y + sin(a) * d, t: 0, T: .42, life: 3, s, src: 'hulu', sd: g.rng.f() }); g.A.splash(0); }
  },
  yu(g, w, s, dt) {
    const p = g.p; w.acc = (w.acc || 0) + dt; if (w.acc >= .5) { w.acc -= .5; g.near(p.x, p.y, s.r, e => { g.slow(e, s.slow, .7); e.chill = .7; g.hit(e, s.dmg, 'yu', { el: SHUI, tick: 1, soft: 1 }); }); } if (!s.freeze) return; w.fz = (w.fz || 0) + dt; if (w.fz < s.freeze) return; w.fz = 0;
    fx(g, 'frost', { x: p.x, y: p.y, r: s.r, T: .8, me: 1 }); g.A.frost(); g.shearIn(p.x, p.y, s.r); g.near(p.x, p.y, s.r, e => { g.stun(e, s.ft); e.ice = s.ft; }); if (s.ice) for (let i = 0; i < 5; i++) { const a = p.aim + (i - 2) * .2; g.shots.push({ k: 'icicle', x: p.x + cos(a) * 24, y: p.y - 8 + sin(a) * 24, a, v: 520, t: 0, life: .62, dmg: s.dmg * s.ice, r: 13, hs: new Set(), src: 'yu', sd: g.rng.f() }); }
  },
};

/* ---------- 飛行物、棋子、竹子、燈 ---------- */
const through = (g, q, el, kb = 50, dir = 1, stop = 0) => g.near(q.x, q.y, q.r, e => {
  const T = e.host || e; if (q.gone || q.hs.has(T)) return; q.hs.add(T); const d = q.k === 'arrow' ? q.dmg * Math.min(2, 1 + hyp(q.x - q.x0, q.y - q.y0) / 300) : q.dmg, x = e.x, y = e.y; if (g.hit(e, d, q.src, { el, dir, kb, ka: q.a, ox: q.x - cos(q.a) * 30, oy: q.y - sin(q.a) * 30 }) && stop) g.stop(stop);
  if (q.pop > 0) { const m = q.pop; q.pop = 0; blast(g, x, y, q.br, m, q.src, el, { dir, spk: .85, snd: 'popm' }); }
  if (q.pierce != null && --q.pierce < 0) { const n = q.hop > 0 ? nearest(g, q.x, q.y, ARMS.dao.seek, q.hs) : null; if (n) { q.hop--; q.pierce = 0; q.a = at(n.y - 6 - q.y, n.x - q.x); q.t = q.life - .38; fx(g, 'ting', { x: q.x, y: q.y, T: .25, au: 1 }); } else q.gone = 1; }
});
const P_ = (q, n) => { const P = q.P; P.unshift(q.x, q.y); if (P.length > n * 2) P.length = n * 2; }; // 記住走過的路，畫尾跡用
export function shotStep(g, dt) {
  const p = g.p, D = ARMS; if (g.drunk > 0) g.drunk -= dt; for (const e of g.foes) if (e.chill > 0) e.chill -= dt;
  for (const q of g.shots) {
    q.t += dt; if (q.t < 0) continue; const mv = () => { q.x += cos(q.a) * q.v * dt; q.y += sin(q.a) * q.v * dt; };
    switch (q.k) {
      case 'wave': mv(); g.shearIn(q.x, q.y, q.r); through(g, q, JIN, 90); if (g.rng.f() < .6) g.R.ink(q.x, q.y, 18, .35, q.fire ? EL[HUO].c : INK); g.R.push(q.x, q.y, q.r, cos(q.a) * 200, sin(q.a) * 200); break;
      case 'sdrg': mv(); g.shearIn(q.x, q.y, q.r + 8); through(g, q, JIN, 220); g.R.ink(q.x, q.y, 24, .5, INK); g.R.push(q.x, q.y, 60, cos(q.a) * 360, sin(q.a) * 360); break;
      case 'needle': mv(); through(g, q, SHUI, 40); break;
      case 'icicle': mv(); through(g, q, SHUI, 60); break;
      case 'feather': mv(); q.v *= Math.exp(-1.6 * dt); through(g, q, MU, 50, 0); break;
      case 'fish': { const e = q.e && !q.e.dead ? q.e : (q.e = nearest(g, q.x, q.y, 260)); if (e) q.a += clamp(angDiff(q.a, at(e.y - 6 - q.y, e.x - q.x)), -7 * dt, 7 * dt); mv(); through(g, q, SHUI, 80); break; }
      case 'knife': if (q.back) { q.a = at(p.y - 8 - q.y, p.x - q.x); if (hyp(p.x - q.x, p.y - 8 - q.y) < 18) q.gone = 1; } mv(); through(g, q, JIN, 60); if (q.ret && !q.back && q.t > q.life - .02) { q.back = 1; q.life = 9; q.hs = new Set(); q.v *= 1.15; } break;
      case 'arrow': mv(); through(g, q, MU, q.sun ? 240 : 110); if (q.sun) { g.R.ink(q.x, q.y, 36, .5, EL[HUO].c); g.R.push(q.x, q.y, 80, cos(q.a) * 300, sin(q.a) * 300); if (g.rng.f() < .5) g.R.shake(1.6); } break;
      case 'ring': ringStep(g, q, dt); break;
      case 'kite': kiteStep(g, q, dt); break;
      case 'wheel': wheelStep(g, q, dt); break;
      case 'hammer': hammerStep(g, q, dt); break;
      case 'spin': { // 旋出去的傘：0.5 秒到最遠，停一下，再加速飛回
        const L = 260, o = .55, h = .75; q.spin += dt * 16; if (q.t < o) { const k = easeOut(q.t / o); q.x = q.x0 + cos(q.a) * L * k; q.y = q.y0 + sin(q.a) * L * k; } else if (q.t > h) { const v = 200 + (q.t - h) * 1500, dx = p.x - q.x, dy = p.y - 8 - q.y, d = hyp(dx, dy) || 1; q.x += dx / d * Math.min(d, v * dt); q.y += dy / d * Math.min(d, v * dt); if (d < 22) { q.gone = 1; g.A.catch(); } } q.acc += dt; cutBalls(g, q.x, q.y, 0, 9, q.r); if (q.acc >= .15) { q.acc -= .15; g.near(q.x, q.y, q.r, e => g.hit(e, q.dmg, 'san', { el: SHUI, kb: 60, tick: 1, ox: q.x, oy: q.y })); g.R.push(q.x, q.y, q.r * 1.3, 0, 0, 40, 320); g.R.ink(q.x, q.y, 16, .25, EL[SHUI].c); } break;
      }
      case 'fu': {
        const e = q.e; if (q.stuck == null) { if (e.dead) { let b = null, bh = 0; for (const f of g.foes) if (!f.dead && !(f.rise > 0) && g.view(f.x, f.y) && f.hp > bh) { bh = f.hp; b = f; } if (b) q.e = b; else { q.gone = 1; break; } } const a = at(q.e.y - 8 - q.y, q.e.x - q.x); q.a += clamp(angDiff(q.a, a), -(5 + q.t * 9) * dt, (5 + q.t * 9) * dt); q.v = Math.min(620, q.v + 760 * dt); mv(); if (hyp(q.x - q.e.x, q.y - q.e.y + 8) < q.e.r + 12) { q.stuck = .22; q.n = q.s.twice || 1; } } else { q.x = e.x; q.y = e.y - e.r * .8; q.stuck -= dt; if (q.stuck <= 0) { thunder(g, e, e.x, e.y, q.s.dmg, q.s); q.n--; if (q.n > 0) q.stuck = .26; else q.gone = 1; } } break;
      }
      case 'cloud': { if (!q.e || q.e.dead) q.e = nearest(g, q.x, q.y, 300); const e = q.e; if (e) { const dx = e.x - q.x, dy = e.y - q.y, d = hyp(dx, dy) || 1, v = Math.min(d / dt, 170); q.x += dx / d * v * dt; q.y += dy / d * v * dt; } q.acc += dt; if (q.acc >= .5) { q.acc -= .5; if (g.foes.some(f => !f.dead && hyp(f.x - q.x, f.y - q.y) < q.s.r + f.r + 40)) { fx(g, 'bolt', { x0: q.x + g.rng.r(-16, 16), y0: q.y - 92, x1: q.x + g.rng.r(-8, 8), y1: q.y, T: .3, big: 1, r: q.s.r, cl: 1 }); g.A.thunder(); g.R.ink(q.x, q.y, 26, .5, INK); g.near(q.x, q.y, q.s.r, f => g.hit(f, q.s.dmg * q.s.cloud, 'fu', { el: MU, dir: 1, ox: q.x, oy: q.y - 60, tick: 1 })); } } break; }
      case 'sound': {
        if (!q.rev) { q.R += q.v * dt; if (q.R > q.R1) { if (!q.echo) { q.gone = 1; break; } q.rev = 1; q.hs = new Set(); q.dmg *= q.echo; q.R = q.R1; } } else { q.R -= q.v * 1.1 * dt; if (q.R < 26) { q.gone = 1; break; } }
        g.near(q.x, q.y, q.R + 12, (e, dx, dy) => { const B = e.host || e; if (q.hs.has(B)) return; const d = hyp(dx, dy); if (d < q.R - 20 - e.r || Math.abs(angDiff(q.a, at(dy, dx))) > q.H + Math.asin(Math.min(1, e.r / Math.max(d, 1)))) return; q.hs.add(B); g.hit(e, q.dmg, 'qin', { el: SHUI, dir: 1, kb: q.rev ? -60 : q.kill ? 240 : 60, ox: q.x, oy: q.y, slow: .25, slowT: 1, stun: q.kill && !q.rev ? .8 : 0 }); }); if (g.rng.f() < .5) { const a = q.a + g.rng.r(-q.H, q.H); g.R.ink(q.x + cos(a) * q.R, q.y + sin(a) * q.R, 16, .22, EL[SHUI].c); } break;
      }
      case 'blob': { const u = clamp(q.t / q.T, 0, 1); q.x = lerp(q.x0, q.tx, u); q.y = lerp(q.y0, q.ty, u) - sin(u * PI) * (q.kid ? 34 : 90); if (u >= 1) { q.gone = 1; land(g, q); } break; }
      case 'jar': { const u = clamp(q.t / q.T, 0, 1); q.x = lerp(q.x0, q.tx, u); q.y = lerp(q.y0, q.ty, u) - sin(u * PI) * 70; if (u >= 1) { q.gone = 1; fx(g, 'spark', { x: q.tx, y: q.ty, r: q.s.br, T: .7 }); g.R.shake(6); g.R.shock(q.tx, q.ty, .8); blast(g, q.tx, q.ty, q.s.br, q.s.dmg * q.s.jar, 'hulu', HUO, { kb: 220, spk: .75, T: .6 }); g.zone({ k: 'blaze', x: q.tx, y: q.ty, r: q.s.br * .6, dur: 1.4, tick: .3, dmg: q.s.dmg, src: 'hulu', el: HUO }); } break; }
      case 'rocket': {
        if (q.home && q.t > .12) { if (!(q.look > q.t)) { q.look = q.t + .12; q.e = nearest(g, q.x + cos(q.a) * 50, q.y + sin(q.a) * 50, 130); } if (q.e && !q.e.dead) q.a += clamp(angDiff(q.a, at(q.e.y - 6 - q.y, q.e.x - q.x)), -8 * dt, 8 * dt); } q.a += sin(q.t * 9 + q.wob) * 1.5 * dt; mv(); let h = q.t > q.life || g.inside(q.x, q.y, 2).out; if (!h) g.near(q.x, q.y, q.r, () => { h = 1; });
        if (h) { q.gone = 1; fx(g, 'pop', { x: q.x, y: q.y, r: q.br, T: .36 }); g.near(q.x, q.y, q.br, e => g.hit(e, q.dmg, 'feng', { el: HUO, dir: 1, kb: 80, ox: q.x - cos(q.a) * 20, oy: q.y - sin(q.a) * 20 })); g.A.popm(); if (g.rng.f() < .5) g.R.ink(q.x, q.y, 22, .3, EL[HUO].c); } break;
      }
      case 'dragon': mv(); q.acc += dt; g.R.ink(q.x - cos(q.a) * 40, q.y - sin(q.a) * 40, 30, .4, EL[HUO].c); g.R.push(q.x, q.y, 80, cos(q.a) * 320, sin(q.a) * 320); if (q.acc >= .15) { q.acc -= .15; g.near(q.x, q.y, q.r, e => g.hit(e, q.dmg, 'feng', { el: HUO, dir: 1, kb: 140, ka: q.a, tick: 1, ox: q.x - cos(q.a) * 30, oy: q.y - sin(q.a) * 30 })); } if (q.t > q.life && !q.done) { q.done = 1; fx(g, 'spark', { x: q.x, y: q.y, r: 130, T: .8 }); g.R.shake(7); g.R.shock(q.x, q.y, 1); blast(g, q.x, q.y, 130, q.dmg * q.dend, 'feng', HUO, { kb: 240, spk: .8, T: .7 }); } break;
      case 'seal': if (q.t >= q.T) { q.gone = 1; stampDown(g, q); } break;
      case 'meteor': if (q.t >= q.T) { q.gone = 1; fx(g, 'spark', { x: q.x, y: q.y, r: q.r, T: .8 }); g.R.shake(9); g.R.shock(q.x, q.y, 1.4); g.R.flash([1, .9, .7], .2, 9); g.stop(.05); for (let i = 0; i < 5; i++) fx(g, 'rubble', { x: q.x, y: q.y, a: i / 5 * TAU + g.rng.r(-.3, .3), r: q.r, T: .7 }); blast(g, q.x, q.y, q.r, q.dmg, 'chui', TU, { kb: 260, stun: .5, spk: .8, T: .7, acc: 3 }); } break;
    }
    if (q.t > q.life) q.gone = 1;
  }
  g.shots = g.shots.filter(q => !q.gone);
  for (const L of g.lamps) { L.t += dt; const u = clamp(L.t / L.T, 0, 1), k = 1 - (1 - u) * (1 - u); L.x = lerp(L.x0, L.tx, k); L.y = lerp(L.y0, L.ty, k); if (L.t >= L.T) { L.gone = 1; lampBoom(g, L); } } g.lamps = g.lamps.filter(L => !L.gone);
  for (const b of g.bams) { b.t += dt; if (b.t >= b.dur && !b.done) { b.done = 1; if (b.pop) { fx(g, 'leaves', { x: b.x, y: b.y, r: b.br, T: .6 }); blast(g, b.x, b.y, b.br, b.dmg * b.pop, 'zhu', MU, { kb: 60, lite: 1, snd: 'popm', spk: .7 }); } } } g.bams = g.bams.filter(b => b.t < b.dur + .25);
  stonesStep(g, dt);
}

/* 乾坤圈：朝目標飛，碰到就彈向下一個；彈完飛回手上 */
function ringStep(g, q, dt) {
  const p = g.p, s = q.s; P_(q, 9); q.spin = (q.spin || 0) + dt * 22; const go = a => { q.a = a; q.x += cos(a) * q.v * dt; q.y += sin(a) * q.v * dt; };
  if (q.home) { const dx = p.x - q.x, dy = p.y - 8 - q.y, d = hyp(dx, dy); go(at(dy, dx)); if (d < 22) { q.gone = 1; if (!q.mine) return; g.A.catch(); const w = g.w.quan; if (s.cat && w && !w.cw) { w.cw = 1; const a = p.aim; fx(g, 'palm', { a, H: .75, r: s.cr, T: .42, evo: q.evo }); g.sector(p.x, p.y, a, .75, s.cr, e => g.hit(e, s.dmg * s.cat, 'quan', { el: JIN, kb: 260, ka: a })); cutBalls(g, p.x, p.y, a, .75, s.cr); g.R.push(p.x + cos(a) * 60, p.y + sin(a) * 60, 90, cos(a) * 480, sin(a) * 480); g.R.shake(3); inkArc(g, p.x, p.y - 8, a, .7, s.cr, EL[JIN].c, .6); } } }
  else if (q.free > 0) { q.free -= dt; go(q.a); if (q.free <= 0) q.e = nearest(g, q.x, q.y, ARMS.quan.seek * 1.2) || null, q.e || (q.home = 1, q.hs = new Set()); }
  else {
    if (!q.e || q.e.dead || q.e.gone) { const h = p.tgt; q.e = nearest(g, q.x, q.y, ARMS.quan.seek, q.last ? new Set([q.last]) : null) || (q.last ? null : h && !h.dead && hyp(h.x - q.x, h.y - q.y) < 420 ? h : null); if (!q.e) { if (q.last || q.t > .5) { q.home = 1; q.hs = new Set(); } else go(q.a); return; } }
    const e = q.e, dx = e.x - q.x, dy = e.y - 6 - q.y, d = hyp(dx, dy); go(at(dy, dx)); if (d < e.r + q.r * .5 + q.v * dt) { // 彈
      const T = e.host || e; if (!q.hs.has(T)) { q.hs.add(T); g.hit(e, q.dmg, 'quan', { el: JIN, kb: 90, ka: q.a }); } q.hop--; fx(g, 'clang', { x: q.x, y: q.y, r: q.r * 1.7, T: .3, moon: q.moon }); g.A.ringing(1); if (s.sh) blast(g, e.x, e.y, s.br, q.dmg * s.sh, 'quan', JIN, { lite: 1, soft: 1, snd: 0, kb: 70, T: .34 }); q.last = T; q.hs = new Set([T]);
      if (q.hop <= 0) { q.home = 1; q.e = null; q.hs = new Set(); } else { q.e = hopTo(g, q.x, q.y, ARMS.quan.seek, new Set([T])); if (!q.e) { q.free = .13; q.a += PI + g.rng.r(-.8, .8); q.last = null; q.hs = new Set(); } }
    }
  }
  through(g, q, JIN, 70, 0); if (g.rng.f() < .4) g.R.ink(q.x, q.y, 14, .3, q.moon ? EL[SHUI].c : EL[JIN].c); g.R.push(q.x, q.y, 34, cos(q.a) * 160, sin(q.a) * 160, 0, 120);
}
/* 木鳶：繞一個橢圓。終點永遠是你現在站的地方 */
function kiteStep(g, q, dt) {
  const p = g.p, s = q.s, u = clamp(q.t / q.T, 0, 1), th = u * TAU, A = s.dist * sin(u * PI), B = q.sd * s.dist * .26 * sin(th), k = smooth(.42, 1, u), bx = lerp(q.x0, p.x, k), by = lerp(q.y0, p.y - 8, k), x = bx + cos(q.a0) * A - sin(q.a0) * B, y = by + sin(q.a0) * A + cos(q.a0) * B; if (hyp(x - q.x, y - q.y) > .5) q.a = at(y - q.y, x - q.x); q.x = x; q.y = y; P_(q, 12); through(g, q, MU, s.drag ? 60 : 110, 0);
  if (s.drag) g.near(q.x, q.y, q.r, e => { if (!e.boss && !e.noKb) { e.x += cos(q.a) * 210 * dt; e.y += sin(q.a) * 210 * dt; } }); if (g.rng.f() < .4) g.R.ink(q.x, q.y, 16, .25, EL[MU].c); g.R.push(q.x, q.y, q.r * 1.5, cos(q.a) * 260, sin(q.a) * 260);
  if (g.duo.has('yfyy') && !(q.fs > q.t)) for (const z of g.zones) if (z.k === 'pool' && hyp(z.x - q.x, z.y - q.y) < z.r + 10) { q.fs = q.t + .5; for (let i = 0; i < 3; i++) g.shots.push({ k: 'fish', x: z.x + g.rng.r(-20, 20), y: z.y - 8, a: q.a + (i - 1) * .9, v: 380, t: -i * .05, life: 1.1, dmg: g.s.yan.dmg * 6, r: 15, hs: new Set(), src: 'yan', sd: g.rng.f() }); g.A.splash(1); break; }
  if (u >= .5 && !q.half) { q.half = 1; q.hs = new Set(); if (s.fea) { fx(g, 'flap', { x: q.x, y: q.y, r: q.r * 1.8, T: .4 }); for (let i = 0; i < s.fn; i++) { const a = q.a + i / s.fn * TAU; g.shots.push({ k: 'feather', x: q.x + cos(a) * 12, y: q.y + sin(a) * 12, a, v: 430, t: 0, life: .42, dmg: s.dmg * s.fea, r: 11, pierce: 2, hs: new Set(), src: 'yuan', sd: g.rng.f() }); } g.A.knife(); } }
  if (u >= 1) { q.gone = 1; g.A.catch(); if (q.again) kite(g, s, p.aim, -q.sd, 0); }
}
/* 風火輪：滾出去、（打轉）、滾回來 */
function wheelStep(g, q, dt) {
  const p = g.p, s = q.s, o = .7, h = o + (s.grind ? 1 : .08), side = q.n > 2 ? q.o * 120 : q.o * 30, hot = g.duo.has('hsjy') && g.w.hulu?.on > 0, spinning = q.t > o && q.t < h && s.grind; const R = s.r * (hot ? 1.5 : 1) * (spinning ? s.grind : 1); q.r += (R - q.r) * Math.min(1, dt * 12); q.hot = hot; const x0 = q.x, y0 = q.y;
  if (q.t < o) { const u = easeOut(q.t / o), l = sin(u * PI) * side * (q.n > 2 ? 1 : 0) + (q.n > 2 ? 0 : side * u); q.x = q.x0 + cos(q.a) * s.dist * u - sin(q.a) * l; q.y = q.y0 + sin(q.a) * s.dist * u + cos(q.a) * l; q.spin += dt * 20; }
  else if (q.t < h) { q.spin += dt * 34; if (spinning) { g.near(q.x, q.y, q.r * 1.5, (e, dx, dy) => { if (!e.boss && !e.noKb) { const d = hyp(dx, dy) || 1; e.x -= dx / d * 80 * dt; e.y -= dy / d * 80 * dt; } }); if (g.rng.f() < .3) g.R.shake(1.2); } }
  else { const v = 120 + (q.t - h) * 1200, dx = p.x - q.x, dy = p.y - q.y, d = hyp(dx, dy) || 1; q.x += dx / d * Math.min(d, v * dt); q.y += dy / d * Math.min(d, v * dt); q.spin -= dt * 22; q.back = 1; if (d < 24) { q.gone = 1; g.A.catch(); } }
  const gone = g.inside(q.x, q.y, 6); q.x = gone.x; q.y = gone.y; g.shearIn(q.x, q.y, q.r); q.vx = (q.x - x0) / dt; q.vy = (q.y - y0) / dt; q.acc += dt; if (q.acc >= ARMS.lun.tick) { q.acc -= ARMS.lun.tick; g.near(q.x, q.y, q.r, e => g.hit(e, q.dmg * (hot ? 1.5 : 1), 'lun', { el: HUO, kb: 40, tick: 1, ox: q.x, oy: q.y })); }
  if (s.trail && !q.tr) q.tr = track(g, { x: q.x0, y: q.y0 - 8 }, s.r * .62, 2, s.dmg * s.trail, 'lun'), q.tr.live = q; if (q.back && q.tr) { q.tr.live = null; } if (g.rng.f() < (spinning ? .12 : .6)) g.R.ink(q.x, q.y, 22, .3, EL[HUO].c); g.R.push(q.x, q.y, q.r * 1.3, q.vx * .5, q.vy * .5, 0, 200);
}
/* 流星錘：甩出、橫掃、（回掃）、砸地、收回 */
function hammerStep(g, q, dt) {
  const p = g.p, s = q.s, H = ARMS.chui.H, out = .13, sw = .4, n = s.twice ? 2 : 1; let d = q.dir, th = q.th, R = q.R; if (q.ph === 0) { const u = clamp(q.t / out, 0, 1); th = q.a0 - d * H; R = lerp(24, s.r, easeOut(u)); if (u >= 1) { q.ph = 1; q.t0 = q.t; q.i = 0; q.P.length = 0; fx(g, 'swing', { a: q.a0, H, r: s.r + 30, sw, T: .68, flip: d > 0 ? 0 : 1, evo: q.evo }); } }
  else if (q.ph === 1) { const u = clamp((q.t - q.t0) / sw, 0, 1), k = u * u * (3 - 2 * u), v = q.i % 2 ? -1 : 1; th = q.a0 - d * v * H * (1 - 2 * k); R = s.r; if (u >= 1) { if (s.slam && q.i === 0) { const X = p.x + cos(th) * R, Y = p.y + sin(th) * R; g.R.shake(6); g.R.shock(X, Y, .8); fx(g, 'spire', { x: X, y: Y, r: s.br, T: .7, lo: 1 }); blast(g, X, Y, s.br, s.dmg * s.slam, 'chui', TU, { stun: .5, kb: 150, spk: .5, T: .55 }); g.stop(.04); } q.i++; q.hs = new Set(); q.t0 = q.t; if (q.i >= n) q.ph = 2; else { g.A.swing(); fx(g, 'swing', { a: q.a0, H, r: s.r + 30, sw, T: .68, flip: d > 0 ? 1 : 0, evo: q.evo }); } } }
  else { const u = clamp((q.t - q.t0) / .16, 0, 1); R = lerp(s.r, 16, easeIn(u)); if (u >= 1) { q.gone = 1; g.A.catch(); } }
  const pv = q.th; q.th = th; q.R = R; q.x = p.x + cos(th) * R; q.y = p.y - 8 + sin(th) * R; P_(q, 11); const lo = Math.min(0, angDiff(th, pv)), hi = Math.max(0, angDiff(th, pv)); // 這一步掃過的角度
  g.near(p.x, p.y, R + 34, (e, dx, dy) => { const T = e.host || e; if (q.hs.has(T)) return; const dd = hyp(dx, dy), a = angDiff(th, at(dy, dx)), m = Math.asin(Math.min(1, e.r / Math.max(dd, 1))), head = dd + e.r > R - 46; if (dd > 20 && (a < lo - m - (head ? 34 / R : .03) || a > hi + m + (head ? 34 / R : .03))) return; q.hs.add(T); const back = q.i > 0 || q.ph === 2; if (g.hit(e, s.dmg * (head ? 1 : .5), 'chui', { el: TU, kb: back ? 260 : 210, ka: back ? at(-dy, -dx) : th + q.dir * PI / 2 }) && head) g.stop(.025); });
  g.shearIn(p.x, p.y - 8, R + 26, b => { const a = angDiff(th, at(b.y - p.y + 8, b.x - p.x)); return a > lo - .16 && a < hi + .16 || hyp(b.x - q.x, b.y - q.y) < 34; });
  if (q.ph === 1) { g.R.ink(q.x, q.y, 24, .45, EL[TU].c); const v = (q.i % 2 ? -1 : 1) * d; g.R.push(q.x, q.y, 70, -sin(th) * 460 * v, cos(th) * 460 * v); if (g.rng.f() < .3) g.R.shake(1.5); }
}
/* 墨落地 */
function land(g, q) {
  const s = q.s, x = q.tx, y = q.ty, kid = q.kid, r = kid ? s.br : s.r, W = g.inside(x, y, 6); if (!kid) { fx(g, 'splash', { x, y, r: r * 1.15, T: .55 }); g.near(x, y, r, e => g.hit(e, s.dmg * s.spl, 'yan', { el: SHUI, kb: 90, ox: x, oy: y })); g.R.shake(2.5); g.A.splash(1); if (s.kid) for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + g.rng.f() * 2, d = r * g.rng.r(1.25, 1.55); g.shots.push({ k: 'blob', x0: x, y0: y - 6, x, y, tx: x + cos(a) * d, ty: y + sin(a) * d, t: 0, T: .32, life: 3, s, kid: 1, src: 'yan', sd: g.rng.f() }); } }
  if (!W.out) g.zone({ k: 'pool', x, y, r, dur: kid ? 2.5 : s.dur, tick: ARMS.yan.tick, dmg: s.dmg * (kid ? s.kid : 1), src: 'yan', el: SHUI, slow: .35, pull: kid ? 0 : s.pull, rip: kid ? 0 : s.rip && s.dmg * s.rip, end: kid ? 0 : s.end && s.dmg * s.end, kid }); g.R.ink(x, y, r * .9, .8); g.R.push(x, y, r * 1.4, 0, 0, 230, 60); const sd = g.rng.f(); g.R.stamp(R => R.blot(x, y, r * .85, [.12, .12, .16], .2, { seed: sd, wash: .8, rough: .4 }));
}
/* 大印落地 */
function stampDown(g, q) {
  const s = q.s; let r = q.r, st = s.stun; if (g.duo.has('hdwl') && g.zones.some(z => z.k === 'pool' && hyp(z.x - q.x, z.y - q.y) < z.r)) { r *= 1.4; st *= 2; } const x = q.x, y = q.y; let n = 0; g.near(x, y, r, e => { if (g.hit(e, s.dmg, 'yin', { el: TU, kb: 100, ox: x, oy: y, stun: st })) n++; }); g.A.seal(); g.R.shake(q.big ? 13 : 8); g.R.shock(x, y, q.big ? 1.7 : 1.1); if (n) g.stop(q.big ? .07 : .04); g.R.ink(x, y, r, .5, EL[TU].c); g.R.push(x, y, r * 1.5, 0, 0, 440);
  fx(g, 'sealed', { x, y, r, T: q.big ? .75 : .6, evo: q.evo }); const ro = g.rng.r(-.12, .12); fx(g, 'print', { x, y, r, ro, T: 1.7 }); g.R.stamp(R => R.spr('stamp', 0, x, y, { s: r / 56, a: .17, rot: ro }));
  if (s.aft) g.later(.35, () => { fx(g, 'after', { x, y, r: r * 1.7, T: .5 }); g.R.shake(3); g.A.chop(1); g.near(x, y, r * 1.7, e => g.hit(e, s.dmg * s.aft, 'yin', { el: TU, kb: 120, ox: x, oy: y })); }); if (q.crk) for (let i = 0; i < 4; i++) crack(g, x, y, i * PI / 2 + PI / 4, { len: q.big ? 320 : 160, w: 20, from: r * .55, dmg: s.dmg * s.crk, src: 'yin' });
  if (g.duo.has('wlhd') && g.s.fu) g.later(.12, () => thunder(g, null, x, y, g.s.fu.dmg, g.s.fu, { chain: 0, nofield: 1 })); if (g.duo.has('qkyz') && g.s.quan) ring(g, x, y - 8, g.rng.r(0, TAU), g.s.quan, 4, { hs: new Set(), t: .51 });
}
/* 棋子連線與圍地。圍起來的範圍是整串棋子的外框 */
export function groups(g) { // 相連的棋子分成幾串，各自算出外框（凸包）
  const Q = g.stones, L = ARMS.qi.link, id = Q.map((_, i) => i), f = i => { while (id[i] !== i) i = id[i]; return i; }; for (let i = 0; i < Q.length; i++) for (let j = i + 1; j < Q.length; j++) if (hyp(Q[i].x - Q[j].x, Q[i].y - Q[j].y) < L) id[f(i)] = f(j); const M = new Map(); Q.forEach((q, i) => { const k = f(i); M.has(k) ? M.get(k).push(q) : M.set(k, [q]); });
  const out = []; for (const G of M.values()) { if (G.length < 3) continue; const S = G.slice().sort((a, b) => a.x - b.x || a.y - b.y), cr = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x), half = P => { const h = []; for (const p of P) { while (h.length > 1 && cr(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; }; const hull = half(S).concat(half(S.reverse())); if (hull.length > 2) out.push(hull); } return out;
}
function stonesStep(g, dt) {
  const s = g.s.qi, w = g.w.qi; if (!g.stones.length) return; for (const q of g.stones) { q.t += dt; if (q.t >= q.dur && s?.pop) stoneBoom(g, q, s.br, s.dmg * s.pop); } g.stones = g.stones.filter(q => q.t < q.dur); if (!s || !w) return; w.la = (w.la || 0) + dt; if (w.la < ARMS.qi.tick) return; w.la = 0; const seen = new Set(), L = ARMS.qi.link, Q = g.stones;
  for (let i = 0; i < Q.length; i++) for (let j = i + 1; j < Q.length; j++) { const d = hyp(Q[i].x - Q[j].x, Q[i].y - Q[j].y); if (d < L && d > 4) g.beam(Q[i].x, Q[i].y, at(Q[j].y - Q[i].y, Q[j].x - Q[i].x), d, 9, e => { const T = e.host || e; if (!seen.has(T)) { seen.add(T); g.hit(e, s.ldmg, 'qi', { el: TU, tick: 1 }); } }); }
  if (s.inn) for (const H of groups(g)) { let x = 0, y = 0, r = 0; for (const q of H) { x += q.x / H.length; y += q.y / H.length; } for (const q of H) r = Math.max(r, hyp(q.x - x, q.y - y)); g.near(x, y, r, e => { const T = e.host || e; if (seen.has(T)) return; for (let i = 0; i < H.length; i++) { const a = H[i], b = H[(i + 1) % H.length]; if ((b.x - a.x) * (e.y - a.y) - (b.y - a.y) * (e.x - a.x) < 0) return; } seen.add(T); g.hit(e, s.ldmg * s.inn, 'qi', { el: TU, tick: 1 }); }); }
}
