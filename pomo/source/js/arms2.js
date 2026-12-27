// 藤鞭、雷、風、陰、陽、針蛇蠱與生花筆的招式
import { hyp, TAU, angDiff, clamp, lerp, smooth, easeOut } from './util.js';
import { EL, ARMS, JIN, SHUI, MU, LEI, FENG, YIN, YANG, DU, HUO, TU } from './data.js';
import { INK, fx, inkArc, inkLine, nearest, front, some, cutBalls, bud, blast, track, P_, through, seek, alive, strike, spirit, zap } from './kit.js';
const cos = Math.cos, sin = Math.sin, PI = Math.PI, at = Math.atan2;
const inView = (g, r = 0) => g.foes.filter(e => alive(e) && !e.rise && !e.part && g.view(e.x, e.y, r));
// 一群蠱蟲、鬼影的目標：優先挑還沒被咬過的
const push = (g, o) => { g.shots.push(o); return o; };

/* ---------- 各兵器的動作 ---------- */
// 一鞭
function lash(g, s, dir) {
  const p = g.p, a = p.aim, H = ARMS.teng.H, r = s.r, in_ = r * .66; let n = 0; fx(g, 'lash', { a, r, H, dir, T: .34, evo: s.ev }); g.A.whip(); g.later(.07, () => {
    g.sector(p.x, p.y, a, H, r, (e, d) => { const tip = d + e.r > in_; if (g.hit(e, s.dmg * (tip ? 2 : 1) * (s.gold && (e.elite || e.boss) ? 1.5 : 1), 'teng', { el: MU, dir: 1, kb: 90, ka: a, stun: s.root })) n++; if (s.bind && !e.boss && !e.dead) { if (!(e.bind > 0)) g.binds.push(e); e.bind = s.bind; } }); if (n) g.stop(.02); g.binds = g.binds.filter(e => !e.dead && e.bind > 0);
    cutBalls(g, p.x, p.y, a, H, r, bud('teng')); g.R.shake(1.8); g.R.push(p.x + cos(a) * r * .8, p.y + sin(a) * r * .8, 60, cos(a) * 420 - sin(a) * 260 * dir, sin(a) * 420 + cos(a) * 260 * dir);
    if (s.th) for (let i = 0; i < s.vn; i++) { const q = a + (i - (s.vn - 1) / 2) * .36, x = p.x + cos(q) * r * .86, y = p.y + sin(q) * r * .86; if (g.inside(x, y, 4).out) continue; g.zone({ k: 'thorn', x, y, r: s.br, dur: s.vd, tick: .4, dmg: s.dmg * s.th, src: 'teng', el: MU }); if (s.gold && i === (s.vn >> 1)) { fx(g, 'sunburst', { x, y, r: s.br, T: .5 }); blast(g, x, y, s.br, s.dmg * s.gold, 'teng', MU, { acc: 1, kb: 160, snd: 'popm' }); } }
  });
}
// 一道奔雷：從 (x,y) 往 a 劃過去
function flashCut(g, s, x, y, a, k = 1) {
  const len = s.len, w = s.w, X = x + cos(a) * len, Y = y + sin(a) * len; fx(g, 'flashcut', { x, y: y - 8, a, len, w, T: .42, evo: s.ev }); g.beam(x, y, a, len, w, e => { if (s.exe && g.exec(e, s.exe, 'ben', { el: LEI })) return; g.hit(e, s.dmg * k, 'ben', { el: LEI, dir: 1, kb: 60, ka: a }); }); g.shearBeam(x, y - 6, a, len, w + 6, bud('ben')); g.R.push(x + cos(a) * len * .5, y + sin(a) * len * .5, 80, cos(a) * 700, sin(a) * 700); inkLine(g, x, y - 8, a, Math.min(len, 420), 14, .35, EL[LEI].c);
  if (s.det) for (let i = 0; i < s.dn; i++) { fx(g, 'scar', { x, y: y - 4, a, len, w: w * s.dw, T: .5 + i * .3, i }); g.later(.5 + i * .3, () => { fx(g, 'scarb', { x, y: y - 4, a, len, w: w * s.dw, T: .4 }); g.beam(x, y, a, len, w * s.dw, e => g.hit(e, s.dmg * s.det, 'ben', { el: LEI, kb: 40, ka: a + PI / 2 })); g.A.thunder(.5); g.R.shake(2.4); }); } return [X, Y];
}
const twister = (g, s, x, y, a, o = {}) => push(g, { k: 'twister', x, y, a, v: 210, t: 0, life: 1.45, acc: 0, dmg: s.dmg * s.tw, r: s.tr, src: 'shan', sd: g.rng.f(), ...o });

export const FIRE2 = {
  /* ── 木 ── */
  teng(g, w, s) { const n = s.rep || 1; w.c = (w.c || 0) + 1; for (let i = 0; i < n; i++) { const d = (w.c + i) % 2 ? 1 : -1; i ? g.later(i * .17, () => lash(g, s, d)) : lash(g, s, d); } },
  /* ── 雷 ── */
  leigu(g, w, s) {
    const p = g.p, A = ARMS.leigu; w.show = s.n * (s.n > 5 ? .16 : A.beat) + .3; const gap = s.n > 5 ? .16 : A.beat; for (let i = 0; i < s.n; i++) g.later(i * gap, () => {
      const last = s.last && i === s.n - 1, k = (1 + (s.ramp || 0) * i) * (last ? s.last : 1), r = s.r * (last ? 1.6 : 1), a = p.aim; w.bt = .16; w.big = last; g.A.drumf(1 + i * .05); fx(g, 'beat', { a, H: A.H, r: 70 + (i % 3) * 14, T: .3, big: last });
      if (last && s.all) { const L = inView(g).slice(0, s.all); L.forEach((e, j) => g.later(j * .012, () => { if (!e.dead) fx(g, 'bolt', { x0: e.x + g.rng.r(-46, 46), y0: g.cam.y - g.vh / 2 - 40, x1: e.x, y1: e.y, T: .36, big: 1, r: 34, c: LEI }); if (j < 4) g.A.thunder(.7); g.hit(e, s.dmg * k, 'leigu', { el: LEI, kb: 60, ox: e.x, oy: e.y - 20, stun: .8 }); })); g.R.flash([.88, .86, 1], .3, 6); g.R.shake(8); g.R.shock(p.x, p.y, 1.4); return; }
      const d1 = s.len * (i + 1) / s.n, d0 = d1 - s.len / s.n - 22, L = some(g, front(g, a, A.H, d1 + 16).filter(e => e._d > d0), s.k); for (let j = 0; j < s.k; j++) { const e = L[j], q = a + (s.k > 1 ? (j / (s.k - 1) - .5) * 1.5 : 0) * A.H * .8 + g.rng.r(-.12, .12), d = d1 * g.rng.r(.86, 1), x = e ? e.x : p.x + cos(q) * d, y = e ? e.y : p.y + sin(q) * d; strike(g, x, y, r, s.dmg * k, 'leigu', { quiet: j > 0, stun: last ? .8 : 0, shake: last ? 5 : 1.4 }); }
      if (s.wave) { fx(g, 'palm', { a, H: .8, r: s.wl, T: .34, drum: 1 }); g.sector(p.x, p.y, a, .8, s.wl, e => g.hit(e, s.dmg * s.wave, 'leigu', { el: LEI, kb: 260, ka: a })); g.R.push(p.x + cos(a) * 70, p.y + sin(a) * 70, 90, cos(a) * 420, sin(a) * 420); }
    });
  },
  ben(g, w, s) {
    const p = g.p, n = s.n || 1; w.show = .3; g.A.sword(1); g.A.thunder(.4); g.R.flash([.88, .86, 1], .05, 14); let x = p.x, y = p.y, a = p.aim; const seen = new Set(); for (let i = 0; i < n; i++) { const go = () => { if (i) { const X = s.link ? x : p.x, Y = s.link ? y : p.y; let e = null, bd = 380; for (const q of g.foes) if (alive(q) && !seen.has(q.host || q)) { const d = hyp(q.x - X, q.y - Y); if (d > 30 && d < bd && g.view(q.x, q.y, -4)) { bd = d; e = q; } } if (!e) { if (!s.link) a = p.aim + (i % 2 ? .3 : -.3) * i; else { seen.clear(); a += 2.4; } } else { seen.add(e.host || e); a = at(e.y - Y, e.x - X); } if (!s.link) { x = p.x; y = p.y; } } else if (p.tgt) seen.add(p.tgt); const E = flashCut(g, s, x, y, a); if (s.link) { const W = g.inside(E[0], E[1], 16); x = W.x; y = W.y; } }; i ? g.later(i * .075, go) : go(); } g.stop(.03); g.R.shake(3);
  },
  /* ── 風 ── */
  shan(g, w, s) {
    const p = g.p, a = p.aim, H = s.HH || ARMS.shan.H; w.show = .4; w.sw = .3; fx(g, 'gust', { a, H, r: s.r, T: .5, evo: s.ev }); g.A.gust(.7); let n = 0; g.sector(p.x, p.y, a, H, s.r, (e, d) => { if (g.hit(e, s.dmg, 'shan', { el: FENG, dir: 1, kb: 460, ka: at(e.y - p.y, e.x - p.x) })) n++; }); cutBalls(g, p.x, p.y, a, H, s.r, bud('shan')); if (n) g.stop(.02); for (const u of [.3, .6, .9]) g.R.push(p.x + cos(a) * s.r * u, p.y + sin(a) * s.r * u, 90, cos(a) * 620, sin(a) * 620); g.R.shake(2);
    if (s.tn) for (let i = 0; i < s.tn; i++) { const q = a + (i - (s.tn - 1) / 2) * .5; twister(g, s, p.x + cos(q) * 40, p.y + sin(q) * 40, q); }
    if (s.bn) for (let i = 0; i < s.bn; i++) { const q = a + (s.bn > 1 ? i / (s.bn - 1) - .5 : 0) * (s.fire ? 1.6 : 1.1); push(g, s.fire ? { k: 'phoenix', x: p.x + cos(q) * 20, y: p.y - 8 + sin(q) * 20, a: q, v: 330, t: -i * .03, life: 1.6, dmg: s.dmg * s.bk, br: s.br, r: 12, hs: new Set(), look: 0, src: 'shan', sd: g.rng.f() } : { k: 'blade', x: p.x + cos(q) * 26, y: p.y - 8 + sin(q) * 26, a: q, v: 460, t: 0, life: 340 / 460, dmg: s.dmg * s.bk, r: 16, pierce: 4, hs: new Set(), src: 'shan', sd: g.rng.f() }); }
  },
  ling(g, w, s) {
    const p = g.p, n = s.rep || 1; w.c = (w.c || 0) + 1; for (let i = 0; i < n; i++) g.later(i * .17, () => { const a = p.aim, H = ARMS.ling.H, r = s.r * (1 + (s.far || 0) * i), fin = s.fin && i === n - 1, d = (w.c + i) % 2 ? 1 : -1, W = []; let n_ = 0; fx(g, 'ribbon', { a, H, r, T: .46, dir: d, evo: s.ev, big: fin }); g.A.whip(.6); g.sector(p.x, p.y, a, H, r, (e, q) => { g.hit(e, s.dmg * (fin ? s.fin : 1), 'ling', { el: FENG, dir: 1, kb: fin ? 260 : 80, ka: a + d * 1.2 }); if (!e.boss && !e.noKb && !e.jar && !e.dead && n_++ < 16) { const u = g.rng.r(-.5, .5); e.tug = { x: p.x + cos(a + u) * 88, y: p.y + sin(a + u) * 88, t: .3 }; g.stun(e, .35); } if (s.wr2 && !e.dead && !e.jar) W.push(e); }); cutBalls(g, p.x, p.y, a, H, r, bud('ling')); g.R.push(p.x + cos(a) * r * .7, p.y + sin(a) * r * .7, 80, -sin(a) * 420 * d, cos(a) * 420 * d); g.R.shake(1.4);
      if (s.wr2) { W.sort((x, y) => y.hp - x.hp); for (const e of W.slice(0, s.wr2)) { g.stun(e, 1); fx(g, 'wrap', { e, x: e.x, y: e.y, r: e.r, T: 1 }); if (s.yank && !e.boss && !e.noKb) { const q = g.rng.r(-.7, .7); e.tug = { x: p.x + cos(a + q) * 74, y: p.y + sin(a + q) * 74, t: .5 }; } g.later(.95, () => { if (!e.dead) g.hit(e, s.dmg * s.wk, 'ling', { el: FENG }); }); } if (s.yank && W.length) g.later(1, () => { const x = p.x + cos(a) * 74, y = p.y + sin(a) * 74; blast(g, x, y, s.br, s.dmg * s.wk, 'ling', FENG, { kb: 220 }); }); } });
  },
  /* ── 陰 ── */
  yue(g, w, s) { const p = g.p, A = ARMS.yue; for (let i = 0; i < s.n; i++) { const a = p.aim + (i - (s.n - 1) / 2) * .5; push(g, { k: 'crescent', x: p.x + cos(a) * 20, y: p.y - 8 + sin(a) * 20, a, v: A.v, t: 0, life: 9, T: A.T, acc: A.tick, s, r: 20, dmg: s.dmg, src: 'yue', sd: g.rng.f() }); } g.A.moon?.(); },
  fan(g, w, s) { const p = g.p, W = g.inside(p.x + cos(p.aim) * 70, p.y + sin(p.aim) * 70, 20), o = push(g, { k: 'banner', x: W.x, y: W.y, t: 0, life: s.dur + .3, dur: s.dur, acc: .35, s, src: 'fan', sd: g.rng.f() }); if (s.zk) g.zone({ k: 'soul', x: W.x, y: W.y, r: s.r, dur: s.dur, tick: .4, dmg: s.dmg * s.zk, src: 'fan', el: YIN, slow: .3, pull: s.pull ? 48 : 0, sip: s.sip }); g.A.ghost?.(); g.A.stone(0); return o; },
  ying(g, w, s) { const p = g.p; for (let i = 0; i < s.n; i++) { const a = p.aim + (i - (s.n - 1) / 2) * 1.1; push(g, { k: 'puppet', x: p.x + cos(a) * 24, y: p.y + sin(a) * 24, t: -i * .1, life: s.dur + 2, dur: s.dur, acc: .2, c: 0, s, src: 'ying', face: cos(a) > 0 ? 1 : -1, a, sd: g.rng.f(), i }); } g.A.paper(); },
  /* ── 陽 ── */
  jing(g, w, s) { w.on = s.dur; w.dur = s.dur; w.acc = 0; w.dir = w.dir === 1 ? -1 : 1; w.n = 0; g.A.beam(.5); },
  zhong(g, w, s) { const p = g.p, n = s.two ? 2 : 1; for (let i = 0; i < n; i++) { const a = p.aim + (n > 1 ? (i ? .85 : -.85) : 0), W = g.inside(p.x + cos(a) * 92, p.y + sin(a) * 92, 30); push(g, { k: 'bell', x: W.x, y: W.y, t: 0, T: s.fall ? .4 : .02, life: s.dur + 2, dur: s.dur, n: 0, bn: g.beatN || 0, cd: 0, s, src: 'zhong', sd: g.rng.f() }); } },
  gun(g, w, s) {
    const p = g.p, a = p.aim, H = ARMS.gun.H, B = bud('gun'); w.c = (w.c || 0) + 1; w.show = .35; let n = 0; fx(g, 'staff', { a, H, r: s.r, T: .4, flip: w.c % 2, evo: s.ev, ph: 0 }); g.sector(p.x, p.y, a, H, s.r, e => { if (g.hit(e, s.dmg, 'gun', { el: JIN, dir: 1, kb: 40 })) { n++; launch(g, e, at(e.y - p.y, e.x - p.x) + g.rng.r(-.15, .15), s); } }); cutBalls(g, p.x, p.y, a, H, s.r, B); g.A.swing(1); if (n) { g.stop(.035); g.R.shake(3); g.A.stone(0); }
    if (s.evn && w.c % s.evn === 0) g.later(.26, () => { const u = p.aim, len = s.len; fx(g, 'poke', { a: u, len, w: s.w, T: .42, evo: s.ev }); g.beam(p.x, p.y, u, len, s.w, e => g.hit(e, s.dmg * s.pk, 'gun', { el: JIN, dir: 1, kb: 200, ka: u, stun: .3 })); g.shearBeam(p.x, p.y - 6, u, len, s.w + 6, B); g.A.spear(); g.R.shake(4); inkLine(g, p.x, p.y - 8, u, len, 15, .35); if (s.pil) { const W = g.inside(p.x + cos(u) * len * .8, p.y + sin(u) * len * .8, 20); push(g, { k: 'pillar', x: W.x, y: W.y, t: -.05, T: .34, life: 3, r: s.pr, dmg: s.dmg * s.pil, src: 'gun', sd: g.rng.f() }); } });
    if (s.sp) g.later(.12, () => { w.sp = s.sp; w.sa = 0; w.bud = B; });
  },
  // 金烏：挑敵人最多的那一排，從畫面一頭飛到另一頭
  wu(g, w, s) {
    const p = g.p, L = inView(g); w.d = -(w.d || -1); let y0 = p.y - 30, best = 0; for (let i = 0; i < 9; i++) { const y = g.cam.y + (i / 8 - .5) * g.vh * .8, n = L.reduce((c, e) => c + (Math.abs(e.y - y) < s.r + e.r ? e.boss ? 8 : e.elite ? 3 : 1 : 0), 0) - Math.abs(y - p.y) * .002; if (n > best) { best = n; y0 = y; } }
    const D = Math.min(g.vw, 760) + s.r * 2 + 50; for (let i = 0; i < s.n; i++) { const y = y0 + (i - (s.n - 1) / 2) * s.r * 1.75, d = i % 2 ? -w.d : w.d; push(g, { k: 'sun', x: g.cam.x - d * D / 2, y, y0: y, d, D, a: d > 0 ? 0 : PI, v: s.v, t: -i * .2, life: 30, go: 0, acc: 0, ra: 0, fd: 0, s, r: s.r, back: s.back ? 1 : 0, src: 'wu', sd: g.rng.f() }); } g.A.bird?.(); g.A.flame(.5);
  },
  /* ── 針、蛇、蠱 ── */
  zhen(g, w, s) { const p = g.p, A = ARMS.zhen, n = Math.round(s.n); w.show = .2; for (let i = 0; i < n; i++) { const a = p.aim + (n > 1 ? (i - (n - 1) / 2) * .13 : 0) + g.rng.r(-.045, .045); push(g, { k: 'pin', x: p.x + cos(a) * 18, y: p.y - 8 + sin(a) * 18, a, v: A.spd, t: 0, life: A.range / A.spd, dmg: s.dmg, r: 8, pierce: 0, hop: s.hop || 0, hs: new Set(), s, src: 'zhen', evo: s.ev, sd: g.rng.f(), on: e => { xue(g, e, s); if (s.mist && g.rng.f() < .22) { fx(g, 'venomb', { x: e.x, y: e.y, r: s.mr, T: .4, el: JIN }); blast(g, e.x, e.y, s.mr, s.dmg * 2.4, 'zhen', JIN, { lite: 1, snd: 0 }); } } }); } if ((w.sn = (w.sn || 0) + 1) % 2) g.A.needle(); },
  she(g, w, s) {
    const p = g.p, M = s.big ? s.bign || 1 : 0, N = s.n + M, lo = (N - M) >> 1; for (let i = 0; i < N; i++) { const B = s.big && i >= lo && i < lo + M, a = p.aim + (N > 1 ? (i / (N - 1) - .5) * 2.2 : 0); push(g, { k: 'viper', x: p.x + cos(a) * 14, y: p.y + sin(a) * 14, a, v: ARMS.she.spd * (s.fast ? 1.45 : 1), t: -i * .04, life: 5, hop: s.hop, dmg: s.dmg * (B ? s.big : 1), r: B ? s.r : 15, big: B ? 1 : 0, s, tr: [], hs: new Set(), look: 0, acc: 0, wob: g.rng.r(0, TAU), src: 'she', evo: s.ev, sd: g.rng.f() }); } g.A.hiss?.();
    if (s.ba) g.later(.25, () => { const a = p.aim, L = Math.max(g.vw, g.vh) * .75 + 120; push(g, { k: 'basnake', x: p.x - cos(a) * L * .8, y: p.y - sin(a) * L * .8, a, v: 620, t: 0, life: L * 1.8 / 620, dmg: s.dmg * s.ba, r: s.br, hs: new Set(), P: [], exe: s.exe, src: 'she', sd: g.rng.f() }); g.A.roar2(); g.R.shake(5); });
  },
  gu(g, w, s) { const p = g.p, L = inView(g).filter(e => !(e.host || e).para && hyp(e.x - p.x, e.y - p.y) < ARMS.gu.range).sort((a, b) => b.hp - a.hp).slice(0, s.n); g.A.paper(); for (const [i, e] of L.entries()) push(g, { k: 'seed', x0: p.x, y0: p.y - 14, x: p.x, y: p.y - 14, e, t: -i * .05, T: .32, life: 2, s, src: 'gu', sd: g.rng.f(), b: g.rng.sign() * 40 }); },
  /* ── 生花筆 ── */
  bi(g, w, s) { const P = w.P; if (!P || P.length < 12) return; const Q = P.slice(); w.P = P.slice(0, 2); stroke(g, s, Q); },
};
// 點穴：3 秒內點滿 ps 穴就定住，封穴時可以補一根重針
function xue(g, e, s) { const T = e.host || e; if (T.dead || T.jar) return; if (!(T.xt > g.t)) T.xn = 0; T.xn = (T.xn || 0) + 1; T.xt = g.t + 3; if (T.xn < s.ps || T.vb > g.t) return; T.xn = 0; T.vb = g.t + .5; g.stun(e, s.st); fx(g, 'venomb', { x: e.x, y: e.y, r: e.r + 26, T: .45, el: JIN }); if (s.burst) { g.hit(e, s.dmg * s.burst, 'zhen', { el: JIN, kb: 60 }); g.A.popm(); } if (s.br) g.near(e.x, e.y, s.br, q => { const Q = q.host || q; if (q !== e && !Q.dead) { if (!(Q.xt > g.t)) Q.xn = 0; Q.xn = Math.min(s.ps - 1, (Q.xn || 0) + 2); Q.xt = g.t + 3; } }); }
// 齊眉棍：把敵人打飛。飛行途中撞到誰，誰就受傷
export function launch(g, e, a, s) { const T = e.host || e; if (T.boss || T.noKb || T.jar || T.dead || T.elite) return; T.shot = { a, t: .36, v: 640 / (1 + T.m * .1), d: s.dmg * s.fly, land: s.land ? s.dmg * s.land : 0, br: s.br, hs: new Set([T]) }; g.stun(T, .6); T.lift = T.liftT = .36; }
export function flung(g, e, dt) {
  const q = e.shot; q.t -= dt; e.x += cos(q.a) * q.v * dt; e.y += sin(q.a) * q.v * dt; const W = g.inside(e.x, e.y, e.r); if (W.out) { e.x = W.x; e.y = W.y; q.t = 0; g.hit(e, q.d, 'gun', { el: JIN }); }
  g.near(e.x, e.y, e.r + 6, f => { const T = f.host || f; if (q.hs.has(T) || f.jar) return; q.hs.add(T); g.hit(f, q.d, 'gun', { el: JIN, kb: 150, ka: q.a, stun: .2 }); fx(g, 'clang', { x: (e.x + f.x) / 2, y: (e.y + f.y) / 2 - 6, r: 16, T: .22 }); }); if (g.rng.f() < .5) g.R.ink(e.x, e.y, 11, .3);
  if (q.t <= 0) { e.shot = null; if (q.land) blast(g, e.x, e.y, q.br, q.land, 'gun', JIN, { lite: 1, snd: 'popm', kb: 90, spk: .7 }); }
}
// 蠱：寄生在敵人身上，倒下時炸開，再鑽進旁邊的敵人
export function infect(g, e, s, gen, dmg) { const T = e.host || e; if (T.dead || T.jar || T.para) return; T.para = { s, gen, dmg, t: 0, acc: .2 }; fx(g, 'bitef', { x: e.x, y: e.y - 6, r: 18, T: .3, el: TU }); }
export function gnaw(g, e, dt) { const q = e.para; q.t += dt; q.acc += dt; if (q.acc >= ARMS.gu.tick) { q.acc -= ARMS.gu.tick; g.hit(e, q.dmg, 'gu', { el: TU, tick: 1 }); } if (!e.dead && q.t >= q.s.dur) { if (q.s.ripe) hatch(g, e); e.para = null; } }
export function hatch(g, e) {
  const q = e.para, s = q.s, { x, y } = e; e.para = null; if (e.dead && s.gold && g.rng.f() < s.gold) g.coins(x, y, 1); g.later(.05, () => { fx(g, 'venomb', { x, y, r: s.br, T: .5, el: TU }); blast(g, x, y, s.br, q.dmg * s.pop, 'gu', TU, { lite: 1, kb: 90, spk: .8, snd: 'popm', each: f => { if (s.pst) g.stun(f, s.pst); } }); if (q.gen >= s.gen) return;
    const seen = new Set([e]); let n = 0; for (let i = 0; i < 14 && n < s.sp; i++) { const f = nearest(g, x, y, 170, seen); if (!f) break; seen.add(f.host || f); if ((f.host || f).para) continue; n++; push(g, { k: 'seed', x0: x, y0: y - 8, x, y, e: f, t: 0, T: .26, life: 2, s, gen: q.gen + 1, dmg: q.dmg * (1 + (s.grow || 0)), src: 'gu', sd: g.rng.f(), b: g.rng.sign() * 26 }); } });
}
// 生花筆：一筆落下；圈起來就整塊重傷
const plen = P => { let l = 0; for (let i = 2; i < P.length; i += 2) l += hyp(P[i] - P[i - 2], P[i + 1] - P[i - 1]); return l; };
const within = (P, x, y) => { let c = 0; for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) if ((P[i + 1] > y) !== (P[j + 1] > y) && x < (P[j] - P[i]) * (y - P[i + 1]) / (P[j + 1] - P[i + 1]) + P[i]) c ^= 1; return c; };
function stroke(g, s, P) {
  fx(g, 'inkpath', { P, w: s.w, T: .62 }); g.A.swing(.8); const hs = new Set(); for (let i = 2; i < P.length; i += 2) { const dx = P[i] - P[i - 2], dy = P[i + 1] - P[i - 1]; g.beam(P[i - 2], P[i - 1], at(dy, dx), hyp(dx, dy), s.w, e => { const T = e.host || e; if (hs.has(T)) return; hs.add(T); g.hit(e, s.dmg, 'bi', { el: SHUI, kb: 40 }); }); if (i % 6 === 0) g.R.ink(P[i], P[i + 1], 16, .5); }
  g.R.stamp(R => R.ribbon(P, u => s.w * 1.1 * Math.min(1, u * 6, (1 - u) * 4), [.12, .11, .13], .16, { dry: .4, seed: g.t % 1 })); if (s.stay) g.zone({ k: 'inkway', P, tm: Array(P.length / 2).fill(0), x: P[0], y: P[1], r: s.w, hw: s.w * .8, dur: s.stay, tick: .4, dmg: s.dmg * s.sk, src: 'bi', el: SHUI, slow: .25 });
}
function enclose(g, s, P) {
  let cx = 0, cy = 0, A = 0; for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) { A += P[j] * P[i + 1] - P[i] * P[j + 1]; cx += P[i]; cy += P[i + 1]; } A = Math.abs(A) / 2; cx /= P.length / 2; cy /= P.length / 2; const R = Math.max(40, Math.sqrt(A / PI)), L = []; g.near(cx, cy, R * 2.4, e => { if (alive(e) && within(P, e.x, e.y)) L.push(e); }); const k = s.loop * (1 + (s.per || 0) * Math.min(25, L.length));
  fx(g, 'loopfill', { P, x: cx, y: cy, r: R, T: .8, n: L.length }); g.A.seal(); g.R.shake(5); g.R.shock(cx, cy, .9); g.stop(.05); g.R.stamp(q => q.poly(Array.from({ length: P.length / 2 }, (_, i) => [P[i * 2], P[i * 2 + 1]]), [.12, .12, .16], .10)); for (const e of L) { if (s.exe && g.exec(e, s.exe, 'bi', { el: SHUI })) continue; g.hit(e, s.dmg * k, 'bi', { el: SHUI, stun: .4, crit: 0 }); } if (s.pool) g.zone({ k: 'pool', x: cx, y: cy, r: Math.min(130, R), dur: 3, tick: .4, dmg: s.dmg * .3, src: 'bi', el: SHUI, slow: .35 });
  if (s.lin) { const a = g.p.aim; push(g, { k: 'qilin', x: cx, y: cy, a, v: 60, t: 0, life: 2.4, dmg: s.dmg * s.lin, r: 44, hs: new Set(), src: 'bi', sd: g.rng.f() }); g.A.roar2(); }
}
// 奔雷刀：輕功衝過的路上再斬一刀
export function dashCut(g, a) { const s = g.s.ben, p = g.p; if (s) { const x = p.x, y = p.y; g.later(.12, () => { flashCut(g, { ...s, len: Math.max(170, s.len * .7) }, x, y, a, 1.5); g.A.sword(1); g.A.thunder(.4); }); } }
const seep = (g, e) => g.slow(e, .3, 1);

const hideT = (g, w, s, dt) => { if (w.show > 0) w.show -= dt; if (w.bt > 0) w.bt -= dt; if (w.sw > 0) w.sw -= dt; };
export const TICK2 = {
  leigu: hideT, ben: hideT, shan: hideT, zhen: hideT,
  // 記住走過的路；走回自己畫過的線上，就是圈起來了
  bi(g, w, s, dt) {
    const p = g.p, P = w.P ||= [p.x, p.y]; w.lc = Math.max(0, (w.lc || 0) - dt); const n = P.length, dx = p.x - P[n - 2], dy = p.y - P[n - 1], d = hyp(dx, dy); if (d > 160) { w.P = [p.x, p.y]; return; } if (d < 11) return; P.push(p.x, p.y); while (plen(P) > s.len) P.splice(0, 2);
    if (w.lc <= 0) for (let i = 0; i < P.length - 30; i += 2) if (hyp(P[i] - p.x, P[i + 1] - p.y) < 24) { const Q = P.slice(i); if (plen(Q) < 170) break; w.lc = .7; w.P = [p.x, p.y]; stroke(g, s, Q); enclose(g, s, Q); w.cd = Math.max(w.cd, s.cd * .5); break; }
  },
  jing(g, w, s, dt) {
    if (!(w.on > 0)) return; const p = g.p, A = ARMS.jing; w.on -= dt; const u = 1 - w.on / w.dur, k = s.foc ? 1 + (s.foc - 1) * Math.min(1, u * 1.15) : 1; w.a = s.foc ? p.aim : p.aim + w.dir * lerp(-A.H, A.H, u); w.kk = k; w.acc += dt; if (w.acc < A.tick) return; w.acc -= A.tick; w.n++;
    const L = s.dual ? [[w.a - .035, YANG], [w.a + .035, YIN]] : [[w.a, YANG]]; for (const [i, [a, el]] of L.entries()) { if (s.dual && (w.n + i) % 2) continue; let first = null, fd = 1e9; const hs = new Set(); g.beam(p.x, p.y, a, s.len, s.w, (e, d) => { const T = e.host || e; if (hs.has(T)) return; hs.add(T); g.hit(e, s.dmg * k, 'jing', { el, dir: 1, tick: 1, kb: 8 }); if (s.vul) e.vuln = Math.max(e.vuln || 0, s.vul); if (d < fd && !e.dead) { fd = d; first = e; } }); if (g.rng.f() < .5) g.R.ink(p.x + cos(a) * s.len * g.rng.r(.3, 1), p.y + sin(a) * s.len * g.rng.r(.3, 1), 16, .25, EL[el].c);
      if (s.ref && first) { w.rf = []; let n = 0; g.near(first.x, first.y, 175, e => { const T = e.host || e; if (n >= s.ref || hs.has(T) || !alive(e)) return; hs.add(T); n++; w.rf.push([first.x, first.y - 8, e.x, e.y - 8]); g.hit(e, s.dmg * s.rk, 'jing', { el: YANG, tick: 1 }); if (s.vul) e.vuln = Math.max(e.vuln || 0, s.vul); }); w.rt = .12; } } if (w.rt > 0) w.rt -= dt;
  },
  gun(g, w, s, dt) {
    hideT(g, w, s, dt); if (!(w.sp > 0)) return; const p = g.p, a = p.aim, x = p.x + cos(a) * 66, y = p.y + sin(a) * 66; w.sp -= dt; w.sa += dt; w.th = (w.th || 0) + dt * 19; cutBalls(g, x, y, 0, 9, s.br * .8, w.bud); if (w.sa >= .12) { w.sa -= .12; g.near(x, y, s.br, e => g.hit(e, s.dmg * s.sk, 'gun', { el: JIN, tick: 1, kb: 60, ox: p.x, oy: p.y })); g.R.push(x, y, s.br, 0, 0, 30, 360); }
  },
};

/* ---------- 飛行物與召喚物 ---------- */
export const STEP2 = {
  // 自己找敵人的小東西：鬼、蠱、金蠶。咬完 bite 口就消失
  spirit(g, q, dt, mv) {
    q.v = Math.min(q.v1, q.v + 260 * dt); if (q.look <= q.t) { q.look = q.t + .22; q.e = nearest(g, q.x, q.y, 320, q.hs); if (!q.e && q.bug && q.hs.size && q.t - (q.lb || 0) > .6) { q.hs.clear(); q.e = nearest(g, q.x, q.y, 320); } } if (q.e && !q.e.dead) q.a += clamp(angDiff(q.a, at(q.e.y - 6 - q.y, q.e.x - q.x)), -8 * dt, 8 * dt); else q.a += sin(q.t * 3 + q.wob) * 2 * dt; q.a += sin(q.t * 9 + q.wob) * 1.4 * dt; mv(); const W = g.inside(q.x, q.y, 2); if (W.out) q.a += PI * dt * 3;
    g.near(q.x, q.y, q.r, e => { const T = e.host || e; if (q.gone || e.jar || q.hs.has(T)) return; q.hs.add(T); g.hit(e, q.dmg, q.src, { el: q.el, kb: 40, ka: q.a, nocrit: q.nocrit, mark: q.mark }); if (q.up) q.dmg *= 1 + q.up; if (q.poi) g.poison(e, q.poi, q.src); fx(g, 'bitef', { x: q.x, y: q.y, r: 16, T: .25, el: q.el }); q.look = 0; q.lb = q.t; if (--q.bite <= 0) q.gone = 1; }); if (g.rng.f() < .25) g.R.ink(q.x, q.y, 10, .25, EL[q.el].c);
  },
  /* 風 */
  twister(g, q, dt, mv) { mv(); q.v *= Math.exp(-.25 * dt); q.acc += dt; g.near(q.x, q.y, q.r * 1.7, (e, dx, dy) => { if (!e.boss && !e.noKb) { const d = hyp(dx, dy) || 1, v = 150 * dt; e.x += -dx / d * v - dy / d * v * .8 + cos(q.a) * 60 * dt; e.y += -dy / d * v + dx / d * v * .8 + sin(q.a) * 60 * dt; } }); if (q.acc >= .2) { q.acc -= .2; g.near(q.x, q.y, q.r, e => g.hit(e, q.dmg, q.src, { el: FENG, tick: 1 })); } g.R.push(q.x, q.y, q.r * 1.8, cos(q.a) * 80, sin(q.a) * 80, 0, 460); if (g.rng.f() < .4) g.R.ink(q.x, q.y, q.r * .5, .2, EL[FENG].c); },
  blade(g, q, dt, mv) { mv(); through(g, q, FENG, 70); },
  pebble(g, q, dt, mv) { mv(); through(g, q, TU, 80); if (g.rng.f() < .3) g.R.ink(q.x, q.y, 10, .3, EL[TU].c); },
  phoenix(g, q, dt, mv) { if (q.t > .08) seek(g, q, dt, 300, 7); mv(); let h = q.t > q.life - .03; if (!h) g.near(q.x, q.y, q.r, e => { if (!e.jar) h = 1; }); if (g.rng.f() < .4) g.R.ink(q.x, q.y, 12, .3, EL[HUO].c); if (h && !q.gone) { q.gone = 1; fx(g, 'spark', { x: q.x, y: q.y, r: q.br, T: .5 }); blast(g, q.x, q.y, q.br, q.dmg, 'shan', HUO, { lite: 1, snd: 'popm', spk: .8 }); } },
  windrg(g, q, dt, mv) { q.a0 ??= q.a; mv(); through(g, q, q.el, 200, 1, q.lift ? { lift: q.lift } : {}); g.R.push(q.x, q.y, 100, cos(q.a) * 420, sin(q.a) * 420, 0, sin(q.t * 9) * 260); g.R.ink(q.x, q.y, 30, .35, EL[q.el].c); if (g.rng.f() < .3) g.R.shake(1.4); },
  /* 殘月刃 */
  crescent(g, q, dt, mv) {
    const s = q.s, u = clamp(q.t / q.T, 0, 1); if (q.t < q.T) mv(); else { q.hd = (q.hd || 0) + dt; if (s.pull) g.near(q.x, q.y, q.r * 1.6, (e, dx, dy) => { if (!e.boss && !e.noKb) { const d = hyp(dx, dy) || 1; e.x -= dx / d * 90 * dt; e.y -= dy / d * 90 * dt; } }); } q.r = lerp(20, s.r, easeOut(Math.min(1, u * 1.1))); q.acc += dt; if (q.acc >= ARMS.yue.tick) { q.acc -= ARMS.yue.tick; g.near(q.x, q.y, q.r, e => g.hit(e, q.dmg, 'yue', { el: YIN, tick: 1, kb: 14, ka: q.a })); } g.R.push(q.x, q.y, q.r, cos(q.a) * 120, sin(q.a) * 120, 0, 160); if (g.rng.f() < .4) g.R.ink(q.x, q.y, 20, .3, EL[YIN].c); const W = g.inside(q.x, q.y, 10); q.x = W.x; q.y = W.y;
    if (q.t >= q.T && (q.hd || 0) >= (s.hold || 0)) { q.gone = 1; if (s.pop) { fx(g, 'dark', { x: q.x, y: q.y, r: q.r * 1.3, T: .7 }); g.R.shake(6); g.R.shock(q.x, q.y, 1); blast(g, q.x, q.y, q.r * 1.25, q.dmg * s.pop, 'yue', YIN, { kb: 200, spk: .8, T: .6 }); } if (s.sh) for (let i = 0; i < s.sh; i++) { const a = i / s.sh * TAU + q.sd * 6; g.shots.push({ k: 'shard', x: q.x + cos(a) * 14, y: q.y + sin(a) * 14, a, v: 360, t: 0, life: 1.1, dmg: q.dmg * s.sk, r: 11, pierce: 2, look: 0, hs: new Set(), ice: s.ice, src: 'yue', sd: g.rng.f() }); } if (s.sh) g.A.frost(.5); }
  },
  shard(g, q, dt, mv) { if (q.t > .16) seek(g, q, dt, 260, 9); mv(); through(g, q, YIN, 50, 1, q.ice ? { stun: q.ice } : {}); },
  /* 招魂幡 */
  banner(g, q, dt) { const s = q.s; if (q.t > q.dur) return; q.acc += dt; if (q.acc >= ARMS.fan.every) { q.acc -= ARMS.fan.every; for (let i = 0; i < s.gn; i++) { const a = g.rng.r(0, TAU); spirit(g, q.x + cos(a) * 10, q.y - 40 + sin(a) * 8, a, { dmg: s.dmg, src: 'fan', el: YIN, bite: s.bite || 1, v: 120, v1: 300, life: 3.4 }); } g.A.ghost?.(.6); } },
  /* 皮影人：跑向敵人、出刀 */
  puppet(g, q, dt) {
    const s = q.s, p = g.p; q.an = (q.an || 0) + dt; if (q.t > q.dur) { if (!q.out) { q.out = 1; if (s.pop) { const { x, y } = q; q.gone = 1; fx(g, 'confetti', { x, y, r: s.br, T: .8 }); g.R.shake(5); blast(g, x, y, s.br, s.dmg * s.pop, 'ying', YIN, { kb: 200, spk: .8 }); if (s.again && !q.kid) for (let i = 0; i < 1; i++) { const a = g.rng.r(0, TAU); g.shots.push({ ...q, x: x + cos(a) * 20, y: y + sin(a) * 20, t: 0, dur: 1.5, life: 4, kid: 1, gone: 0, out: 0, acc: 0, sd: g.rng.f() }); } return; } } const dx = p.x - q.x, dy = p.y - q.y, d = hyp(dx, dy) || 1; q.x += dx / d * 360 * dt; q.y += dy / d * 360 * dt; q.face = dx > 0 ? 1 : -1; if (d < 20) q.gone = 1; return; }
    if (!(q.look > q.t)) { q.look = q.t + .3; q.e = nearest(g, q.x, q.y, 330) || nearest(g, p.x, p.y, 330); } const e = q.e && !q.e.dead ? q.e : null, R = s.r * (q.kid ? .75 : 1), tx = e ? e.x : p.x + cos(p.aim + 1) * 40, ty = e ? e.y : p.y + sin(p.aim + 1) * 40, dx = tx - q.x, dy = ty - q.y, d = hyp(dx, dy) || 1; if (d > R * .55) { const v = Math.min(d / dt, 270) * dt; q.x += dx / d * v; q.y += dy / d * v; q.mv = 1; } else q.mv = 0; if (Math.abs(dx) > 3) q.face = dx > 0 ? 1 : -1; q.acc += dt; if (q.cut > 0) q.cut -= dt;
    if (s.lure) for (const f of g.foes) if (!f.boss && !f.dead && hyp(f.x - q.x, f.y - q.y) < s.lure) f.bait = q; if (q.acc >= ARMS.ying.tick && e && d < R + e.r) { q.acc = 0; q.c++; const sp = s.spin && q.c % 4 === 0, a = at(dy, dx), k = (s.big || 1) * (sp ? s.spin : 1), r = R * (sp ? 1.6 : 1); q.cut = .26; q.ca = a; q.cs = sp; fx(g, 'pcut', { x: q.x, y: q.y - 10, a, r, H: sp ? 3.1416 : 1.25, T: .3, flip: q.c % 2 }); g.sector(q.x, q.y, a, sp ? 3.2 : 1.25, r, f => { if (s.exe && g.exec(f, s.exe, 'ying', { el: YIN })) return; g.hit(f, s.dmg * k, 'ying', { el: YIN, kb: sp ? 160 : 70, ox: q.x, oy: q.y }); }); g.A.sword(0); }
  },
  /* 梵鐘：每出一招就跟著響一聲 */
  bell(g, q, dt) {
    const s = q.s, p = g.p; if (q.st == null) { if (q.t < q.T) return; q.st = 0; g.A.gong?.(); if (s.fall) { g.R.shake(5); g.R.shock(q.x, q.y, .9); g.stop(.04); fx(g, 'sealed', { x: q.x, y: q.y, r: s.r, T: .5, bell: 1 }); g.near(q.x, q.y, s.r, e => g.hit(e, s.dmg * s.fall, 'zhong', { el: YANG, kb: 60, ox: q.x, oy: q.y, stun: s.trap || .3 })); } }
    q.st += dt; q.cd -= dt; if (q.ring > 0) q.ring -= dt; if (s.trap && q.st < s.trap) g.near(q.x, q.y, s.r, (e, dx, dy) => { if (!e.boss) { g.stun(e, .1); const d = hyp(dx, dy); if (d > s.r * .6) { e.x -= dx * dt * 3; e.y -= dy * dt * 3; } } });
    const ring = k => { q.n++; q.cd = s.gap; q.ring = .22; const big = s.big && q.n % s.big === 0; for (let j = 0; j < s.rn; j++) push(g, { k: 'ringw', x: q.x, y: q.y, R: 16, R1: s.rr * (big ? 1.25 : 1), t: -j * .14, life: 3, v: 340, dmg: s.dmg * k * (big ? s.bk : 1) * (j ? .5 : 1), kb: s.push ? 190 : 24, stun: big ? .6 : 0, eat: s.eat, hs: new Set(), src: 'zhong', big, sd: g.rng.f() }); g.A.gong?.(big ? .8 : .4); if (big) g.R.shake(3); };
    if (q.st < s.dur) { if (q.cd <= 0 && q.bn !== (g.beatN || 0)) { q.bn = g.beatN || 0; ring(1); } if (p.dash > 0 && !q.dz && hyp(p.x - q.x, p.y - q.y) < 46) { q.dz = 1; ring(2); g.R.shake(4); } if (p.dash <= 0) q.dz = 0; return; }
    q.gone = 1; if (s.brk) { fx(g, 'sunburst', { x: q.x, y: q.y, r: s.r * 1.9, T: .6 }); fx(g, 'shards', { x: q.x, y: q.y, T: .6 }); g.R.shake(6); blast(g, q.x, q.y, s.r * 1.8, s.dmg * s.brk, 'zhong', YANG, { kb: 220, spk: .8, T: .55 }); }
  },
  ringw(g, q, dt) { if (q.t < 0) return; q.R += q.v * dt; if (q.R > q.R1) { q.gone = 1; return; } g.near(q.x, q.y, q.R + 10, (e, dx, dy) => { const T = e.host || e, d = hyp(dx, dy); if (q.hs.has(T) || d < q.R - 26 - e.r) return; q.hs.add(T); g.hit(e, q.dmg, q.src, { el: YANG, kb: q.kb, ox: q.x, oy: q.y, stun: q.stun }); if (q.slow) g.slow(e, q.slow, 2); }); if (q.eat) g.shearIn(q.x, q.y, q.R + 8, q.eat > 1 ? null : { n: 2 }, b => hyp(b.x - q.x, b.y - q.y) > q.R - 26); },
  pillar(g, q) { if (q.t < q.T || q.done) return; q.done = 1; q.life = q.T + .7; g.A.seal(); g.R.shake(9); g.R.shock(q.x, q.y, 1.2); g.stop(.05); fx(g, 'after', { x: q.x, y: q.y, r: q.r * 1.1, T: .5 }); blast(g, q.x, q.y, q.r, q.dmg, q.src || 'gun', YANG, { kb: 240, stun: q.stun || .7, nocrit: q.src === 'nao' ? 1 : 0, spk: .6, T: .55 }); },
  /* 金烏：化成太陽，從一頭飛到另一頭 */
  sun(g, q, dt) {
    const s = q.s; if (q.t < 0) return; q.go += q.v * dt; const u = clamp(q.go / q.D, 0, 1); q.x += q.d * q.v * dt; q.y = q.y0 - sin(u * PI) * 24; q.acc += dt; if (q.acc >= ARMS.wu.tick) { q.acc -= ARMS.wu.tick; g.near(q.x, q.y, q.r, e => g.hit(e, s.dmg, 'wu', { el: HUO, tick: 1 })); }
    if (s.ray && (q.ra += dt) >= .4) { q.ra -= .4; const seen = new Set(); for (let i = 0; i < s.ray; i++) { const e = nearest(g, q.x, q.y, 190 + q.r * .4, seen); if (!e) break; seen.add(e.host || e); const a = at(e.y - q.y, e.x - q.x), L = hyp(e.x - q.x, e.y - q.y) + 30; fx(g, 'ray', { x: q.x, y: q.y - 6, a, len: L, w: 8, T: .3, el: YANG }); g.hit(e, s.dmg * s.rk, 'wu', { el: HUO, kb: 40, ox: q.x, oy: q.y }); } }
    if (s.fk && (q.fd += q.v * dt) >= s.fg) { q.fd = 0; g.zone({ k: 'plume', x: q.x, y: q.y + g.rng.r(4, q.r * .5), r: s.br, dur: s.fd, tick: .3, dmg: s.dmg * s.fk, src: 'wu', el: HUO }); }
    if (u >= 1) { if (s.pop) { const W = g.inside(q.x - q.d * q.r, q.y, 10); fx(g, 'sunburst', { x: W.x, y: W.y, r: q.r * 1.2, T: .7 }); g.R.shake(4); blast(g, W.x, W.y, q.r * 1.15, s.dmg * s.pop, 'wu', HUO, { kb: 160, spk: .9, T: .55 }); } if (q.back) { q.back = 0; q.d = -q.d; q.a = q.d > 0 ? 0 : PI; q.go = 0; } else q.gone = 1; }
  },
  /* 針、蛇 */
  pin(g, q, dt, mv) { mv(); through(g, q, JIN, 20); },
  seed(g, q) { const e = q.e; if (q.t < 0) return; if (!e || e.dead) { q.gone = 1; return; } const u = clamp(q.t / q.T, 0, 1); q.x = lerp(q.x0, e.x, u) + sin(u * PI) * q.b; q.y = lerp(q.y0, e.y - 8, u) - sin(u * PI) * 46; if (u >= 1) { q.gone = 1; infect(g, e, q.s, q.gen || 1, q.dmg ?? q.s.dmg); if (g.rng.f() < .5) g.A.bite?.(); } },
  // 獲麟筆畫活的麒麟
  qilin(g, q, dt, mv) { q.v = Math.min(560, q.v + 900 * dt); mv(); through(g, q, SHUI, 260, 1, { stun: .3 }); g.shearIn(q.x, q.y, q.r, { n: 3 }); g.R.push(q.x, q.y, 100, cos(q.a) * 420, sin(q.a) * 420); g.R.ink(q.x, q.y, 26, .4, EL[SHUI].c); },
  viper(g, q, dt, mv) {
    const s = q.s; if (q.look <= q.t) { q.look = q.t + .2; q.e = nearest(g, q.x, q.y, 300, q.hs); if (!q.e && q.hs.size && q.t - (q.lb || 0) > .6) { q.hs.clear(); q.e = nearest(g, q.x, q.y, 300); } } if (q.e && !q.e.dead) q.a += clamp(angDiff(q.a, at(q.e.y - q.y, q.e.x - q.x)), -9 * dt, 9 * dt); const a0 = q.a; q.a += sin(q.t * 12 + q.wob) * .55; mv(); q.a = a0; const W = g.inside(q.x, q.y, 4); if (W.out) { q.x = W.x; q.y = W.y; q.a += PI * .6; } q.tr.unshift(q.x, q.y); const m = q.big ? 44 : 20; if (q.tr.length > m) q.tr.length = m;
    g.near(q.x, q.y, q.r, e => { const T = e.host || e; if (q.gone || q.hs.has(T)) return; q.hs.add(T); g.hit(e, q.dmg, 'she', { el: TU, kb: 50, ka: q.a }); seep(g, e); fx(g, 'bitef', { x: e.x, y: e.y - 4, r: q.big ? 30 : 18, T: .28, el: TU }); if (s.mist) { const { x, y } = e; g.later(.05, () => blast(g, x, y, s.br, s.dmg * s.mist, 'she', TU, { lite: 1, snd: 0, kb: 40 })); } q.look = 0; q.lb = q.t; if (g.rng.f() < .4) g.A.bite?.(); if (--q.hop <= 0) q.gone = 1; });
    if (q.big && (q.acc += dt) >= .3) { q.acc -= .3; const hs = new Set(); for (let i = 8; i < q.tr.length; i += 8) g.near(q.tr[i], q.tr[i + 1], 15, e => { const T = e.host || e; if (hs.has(T)) return; hs.add(T); g.hit(e, s.dmg * .4, 'she', { el: TU, tick: 1 }); }); }
  },
  basnake(g, q, dt, mv) { mv(); P_(q, 26); g.near(q.x, q.y, q.r, e => { const T = e.host || e; if (q.hs.has(T)) return; q.hs.add(T); if (g.exec(e, q.exe, 'she', { el: TU })) return; g.hit(e, q.dmg, 'she', { el: TU, kb: 260, ka: q.a }); g.poison(e, q.dmg * .03, 'she'); }); g.R.push(q.x, q.y, 110, cos(q.a) * 520, sin(q.a) * 520); g.R.ink(q.x, q.y, 34, .45, EL[DU].c); if (g.rng.f() < .4) g.R.shake(2); },
};
