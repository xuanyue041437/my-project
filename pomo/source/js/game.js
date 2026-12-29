// 戰鬥核心：主角、敵人、傷害、掉落、波次。這裡不碰畫面，所以可以在沒有螢幕的情況下模擬測試。
import { clamp, lerp, damp, hyp, TAU, angDiff, Rng } from './util.js';
import { EL, reactOf, MARK_T, burst, ARMS, ARTS, ARM_IDS, ART_IDS, SETS, SETSOF, setCount, setGain, HERO, needXp, DIFF, FOES, AFFIX, BOSSES, MAXLV, TOPLV, SLOTS, ITEMS, ITEM_IDS, TERMS, TQ, STARTERS, LAST, stageAt, stat, mods, HUO, SHUI, LEI, DU, TU, INKN } from './data.js';
import { FIRE, TICK, shotStep, blast } from './arms.js';
import { setStep, setKill } from './sets.js';
import { flung, gnaw, dashCut } from './arms2.js';
import { floodStep } from './bosses2.js';
import { foeStep, foeDie } from './foes.js';
import { BOSS, waves } from './bosses.js';
import { DUO, DUOS, duosOn, fuseOf, TRAIT, TKIND } from './arsenal.js';
import { inkLine, fx } from './kit.js';
import { duoHit } from './duo.js';

const CELL = 44, SLOTXY = [[0, 0], [0, -1], [1, -.4], [-1, -.4], [0, -2], [1, -1.4], [-1, -1.4], [0, -3], [1, -2.4], [-1, -2.4], [2, -.8], [-2, -.8], [2, -1.8], [-2, -1.8]];
const ASLOTS = 5; // 心法最多五種
// meta：帶進這一局的書房加成 { ups, hone, books }
export const newRun = (diff, arm, meta = {}, seed = 1, map = 'qingqiu') => {
  const { ups = {}, hone = {}, books = [] } = meta, run = { v: 3, map, diff, first: arm, arms: { [arm]: (hone[arm] || 0) > 4 ? 2 : 1 }, arts: {}, terms: {}, ups: { ...ups }, hone: { ...hone }, books: books.slice(), lv: 1, xp: 0, coin: 0, kills: 0, stage: 0, hp: null, rolls: 2 + (ups.yan || 0), bans: 2 + (ups.jia || 0), out: [], life: 0, retry: DIFF[diff].retry, by: {}, time: 0, picks: 0, react: 0, loop: 0, buy: {}, bosses: 0, seed };
  if (books.includes('tiangong')) { const L = ARM_IDS.filter(k => k !== arm); run.arms[L[Math.abs(seed) % L.length]] = 1; } return run;
};

const duoOn = (on, e, T, t) => on === 'cold' ? e.slowT > 0 || e.ice > 0 : on === 'stun' ? e.stun > 0 || e.lift > 0 : on === 'root' ? e.root > 0 || e.bind > 0 : on === 'vuln' ? e.vuln > 0 : on === 'xue' ? T.xn >= 2 && T.xt > t : on === 'para' ? !!T.para : 0;
export class Game {
  constructor(R, A, o = {}) {
    this.R = R; this.A = A; this.rng = new Rng(o.seed); this.vw = 400; this.vh = 850; this.in = { mx: 0, my: 0, aim: null }; this.aimMode = 'auto'; this.bd = 1; this.bv = 1; this.auto = false; this.on = o.on || {}; this.cam = { x: 0, y: 0, z: 1 }; this.mode = 'idle'; this.rocks = []; this.decor = []; this.head = new Int32Array(1); this.qn = 0; this.qc = 0; this.next = new Int32Array(1024); this.clearAll();
  }
  clearAll() { this.foes = []; this.shots = []; this.balls = []; this.zones = []; this.tele = []; this.gems = []; this.fx = []; this.nums = []; this.tasks = []; this.bams = []; this.stones = []; this.lamps = []; this.boss = null; this.bigs = []; this.t = 0; this.hs = 0; this.hsT = -9; this.im = 0; this.jars = []; this.jarT = 0; this.bf = {}; this.guard = 0; this.doll = null; this.itT = 0; this.cutC = 0; this.lastB = -9; this.binds = []; this.wind = null; this.rain = 0; this.set = {}; this.phan = 0; this.haste = {}; this.link = null; this.flood = null; this.fog = 0; this.snowT = 0; this.bridge = 0; this.wardT = 0; this.dashT = -9; }
  // 打中時停頓一下；太密集就略過，免得整場都卡卡的
  stop(s) { if (s >= .04) this.on.heavy?.(); if (this.noStop || this.t - this.hsT < .28) return; this.hsT = this.t; this.hs = Math.max(this.hs, s); }
  get S() { return stageAt(this.run); }
  get D() { return DIFF[this.run.diff]; }

  /* ---------- 開局與換卷 ---------- */
  start(run) { this.run = run; this.p = { x: 0, y: 0, vx: 0, vy: 0, hp: 1, aim: 0, face: 1, inv: 0, dash: 0, dcd: 0, dx: 0, dy: 0, an: 0, mv: 0, slow: 0, hitT: 9 }; this.w = {}; this.recalc(); this.p.hp = run.hp ?? this.m.hp; }
  recalc() {
    const r = this.run, old = this.m?.hp; r.terms ||= {}; this.m = mods(r); this.s = {}; const own = Object.keys(r.arms), C = this.sets = setCount(own), m = this.m, on = k => C[k] > 1;
    if (on('zhulin')) { m.regen += .8; m.spd += .06; } if (on('jinshan')) m.arm += .08; if (on('queqiao')) { m.spd += .08; m.pick += .3; } if (on('lanting')) m.react += .2; if (C.yaji > 3) m.react += .4;
    const fu = r.fuse ||= {}; this.duo = duosOn(own); this.eA = {}; this.eM = new Set(); this.ecT ||= {}; this.eP ||= {}; this.dN = {}; this.dE = {}; this.dSp = {}; this.dH = {}; this.dV = {}; this.dK = {}; this.dR = {}; this.dSt = {}; this.dB = null; this.dF = null; this.nx ||= {}; this.lf ||= {}; this.spT ||= {};
    for (const q of DUO) { if (!r.arms[q.a] || !r.arms[q.b]) continue; const P = (m, k) => (m[k] ||= []).push(q);
      switch (q.k) { case 'echo': (this.eA[q.b] ||= []).push(q.a); this.eM.add(q.a); break; case 'next': P(this.dN, q.b); break; case 'spawn': P(this.dSp, q.a); break; case 'haste': P(this.dH, q.a); break; case 'vs': P(this.dV, q.a); if (q.x) (this.dE ||= {})[q.b] = q.x; break; case 'kill': P(this.dK, q.a); break;
        case 'react': this.dR[q.a + '|' + q.b] = q.p; break; case 'big': if (q.stun) this.dSt[q.a] = q.stun; break; case 'block': this.dB = q; break; case 'fish': this.dF = q; this.eM.add(q.b); break; } }
    // 合招：三件以上互融（借彼此的招性），湊滿齊發（主將出手，其他跟著出手）
    this.lend = {}; this.qf = {}; this.lt ||= {}; for (const k in C) { const S = SETS[k], n = C[k]; if (n < 3) continue; const H = S.a.filter(x => r.arms[x]);
      for (const b of H) for (const L of H) if (L !== b && !(this.lend[b] ||= []).some(q => q.L === L)) this.lend[b].push({ L, k: TRAIT[L][0] });
      if (n >= S.a.length) for (const x of H) if (x !== S.lead) (this.qf[S.lead] ||= []).push({ b: x, key: 'qf:' + k + ':' + x }); }
    this.fl = {}; for (const id of own) { this.s[id] = stat(id, r.arms[id], m, setGain(id, C, own, fu)); this.w[id] ||= { cd: .25 + Math.random() * .3 }; const f = {}; for (const k of SETSOF[id]) if (on(k)) f[k] = 1; this.fl[id] = f; } for (const id in this.w) if (!r.arms[id]) delete this.w[id];
    if (old && this.p && this.m.hp > old) this.p.hp += this.m.hp - old; this.pw = burst(r.lv, m.react);
  }
  // 把難度和第幾波乘進去；無盡模式每多一輪再加成
  scale() { const S = this.S, d = this.D, L = this.run.loop; return { hp: S.hp * d.hp * (1 + L * 1.9), dmg: S.dmg * d.dmg * (1 + L * .32), spd: d.spd * (S.sp || 1) * (1 + L * .05) }; }
  enter(i, props) {
    this.run.stage = i; this.clearAll(); const S = this.S, p = this.p; this.sc = this.scale(); this.rocks = props || []; p.x = S.w / 2; p.y = S.h / 2; this.rain = S.rain ? 1 : 0; p.vx = p.vy = 0; p.aim = 0; p.inv = 1; p.dash = 0; p.dcd = 0; this.cam.x = p.x; this.cam.y = p.y; this.ei = 0; this.acc = 1.2; this.flow = this.rng.r(0, TAU); this.flowT = 9; this.night = 0; this.nightT = S.cycle || 0; this.mode = 'wave'; this.k0 = this.run.kills; this.by0 = { ...this.run.by }; this.t0 = this.run.time; for (const id in this.w) { const w = this.w[id]; for (const k in w) delete w[k]; w.cd = .3 + this.rng.r(0, .5); }
    const g = new Int32Array(Math.ceil(S.w / CELL + 2) * Math.ceil(S.h / CELL + 2)).fill(-1); this.head = g; this.gw = Math.ceil(S.w / CELL + 2); this.gh = Math.ceil(S.h / CELL + 2); this.hist = []; this.beatN = 0; this.book('wave'); if (!this.train) for (let i = 0; i < 3; i++) this.putJar();
  }
  // 同一張地圖的下一波：人留在原地，場上清乾淨，時間重新算
  onward(i) { const p = this.p, R = this.rocks, D = this.decor, x = p.x, y = p.y, cx = this.cam.x, cy = this.cam.y, J = this.jars.filter(j => !j.dead); this.run.hp = null; this.enter(i, R); this.decor = D; p.x = x; p.y = y; this.cam.x = cx; this.cam.y = cy; this.jars = J; for (let k = J.length; k < 3; k++) this.putJar(); p.inv = 1.5; }
  // 帶著的書在特定時刻生效
  book(when) { const B = this.run.books || []; if (when === 'wave' && B.includes('zhouyi') && !this.train) { const k = (this.run.loop || 0) * LAST + (this.run.stage || 0); if (this.run.zyw !== k) { this.run.zyw = k; this.run.rolls++; } } if (when === 'boss' && B.includes('sunzi')) { this.war = 12; for (const k in this.w) this.w[k].cd = 0; } }

  // 接著上次的進度：時間、生命，首領戰就讓首領帶著剩下的血量出場
  resumeAt(m) { const S = this.S; this.p.hp = clamp(m.hp, 1, this.m.hp); this.p.inv = 2; if (m.boss != null) { this.t = S.time; this.ei = 99; this.bossHp = m.boss; } else { this.t = Math.min(m.t, S.time - 1); while (this.ei < S.ev.length && S.ev[this.ei][0] <= this.t) this.ei++; this.acc = 6; } }

  /* ---------- 格子索引：快速找附近的敵人 ---------- */
  grid() { const h = this.head, F = this.foes; h.fill(-1); if (this.next.length < F.length) this.next = new Int32Array(F.length * 2); for (let i = 0; i < F.length; i++) { const e = F[i], c = clamp(Math.floor(e.x / CELL), 0, this.gw - 1) + clamp(Math.floor(e.y / CELL), 0, this.gh - 1) * this.gw; this.next[i] = h[c]; h[c] = i; } }
  near(x, y, r, fn) { // 對半徑內的每個敵人做事；大型敵人另外檢查。qn 是這一次查詢的編號，讓有好幾截身體的首領一招只挨一次
    const qn = this.qn; this.qn = ++this.qc; const F = this.foes, q = r + 26, x0 = clamp(Math.floor((x - q) / CELL), 0, this.gw - 1), x1 = clamp(Math.floor((x + q) / CELL), 0, this.gw - 1), y0 = clamp(Math.floor((y - q) / CELL), 0, this.gh - 1), y1 = clamp(Math.floor((y + q) / CELL), 0, this.gh - 1);
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) for (let k = this.head[j * this.gw + i]; k >= 0; k = this.next[k]) { const e = F[k]; if (!e || e.dead || e.big) continue; const dx = e.x - x, dy = e.y - y, R = r + e.r; if (dx * dx + dy * dy < R * R) fn(e, dx, dy); }
    for (const e of this.bigs) if (!e.dead) { const dx = e.x - x, dy = e.y - y, R = r + e.r; if (dx * dx + dy * dy < R * R) fn(e, dx, dy); } for (const j of this.jars) if (!j.dead) { const dx = j.x - x, dy = j.y - y, R = r + j.r; if (dx * dx + dy * dy < R * R) fn(j, dx, dy); } this.qn = qn;
  }
  sector(x, y, a, H, r, fn) { this.near(x, y, r, (e, dx, dy) => { const d = hyp(dx, dy); if (d < e.r + 6 || Math.abs(angDiff(a, Math.atan2(dy, dx))) < H + Math.asin(Math.min(1, e.r * .8 / Math.max(d, 1)))) fn(e, d, dx, dy); }); }
  // 沿著一條線；fn 會拿到敵人在線上的位置
  beam(x, y, a, len, w, fn, from = 0) { const c = Math.cos(a), s = Math.sin(a), mx = x + c * len / 2, my = y + s * len / 2; this.near(mx, my, len / 2 + w, e => { const dx = e.x - x, dy = e.y - y, u = dx * c + dy * s, v = Math.abs(-dx * s + dy * c); if (u > from - e.r && u < len + e.r && v < w + e.r) fn(e, u, v); }); }
  view(x, y, m = 0) { return Math.abs(x - this.cam.x) < this.vw / 2 + m && Math.abs(y - this.cam.y) < this.vh / 2 + m; }
  // 範圍內敵人最密的地方；used 用來避開已經選過的位置
  dense(range, r, used = []) {
    const p = this.p, C = this.foes.filter(e => !e.dead && !e.rise && this.view(e.x, e.y, -8) && hyp(e.x - p.x, e.y - p.y) < range + e.r); if (!C.length) return null; let best = null, bs = -1; const n = Math.min(26, C.length);
    for (let i = 0; i < n; i++) { const e = C[n < C.length ? Math.floor(this.rng.f() * C.length) : i]; if (used.some(u => hyp(u.x - e.x, u.y - e.y) < r * 1.15)) continue; let k = 0; this.near(e.x, e.y, r * .85, q => { k += q.boss ? 6 : q.elite ? 3 : 1; }); if (k > bs) { bs = k; best = e; } } return best && { x: best.x, y: best.y, e: best };
  }
  later(t, fn) { this.tasks.push({ t, fn }); }

  /* ---------- 傷害 ---------- */
  // o：el 五行、dir 是否為指向攻擊、kb 擊退、crit 必定爆擊、tick 持續傷害、mark:0 不染色、soft 只在沒有顏色時染色
  hit(e, dmg, src, o = {}) {
    if (e.jar) { this.smash(e); return 1; }
    if (e.dead || e.gone || e.rise > .3 || dmg <= 0) return 0; const T = e.host || e; if (T.body && this.qn) { if (T.qs.includes(this.qn)) return 0; T.qs.push(this.qn); if (T.qs.length > 5) T.qs.shift(); } const m = this.m, p = this.p, W = ARMS[src] ? this.s[src] : null, F = W ? this.fl[src] : null; if (W && o.el != null) o.el = ARMS[src].el; let d = dmg, cr = o.crit || (!o.nocrit && (this.bf.brush > 0 || this.rng.f() < m.crit + (W?.crit || 0) + (m.full && p.hp > this.m.hp * .9 ? m.full : 0))), bl = 0;
    if (F) { if (F.fengyu && e.mark >= 0) d *= 1.3; if ((F.fengshen || F.xiangyao) && (e.elite || e.boss)) d *= 1.2; if (F.wolong && e.slowT > 0) d *= 1.15; if (F.suihan && (e.slowT > 0 || e.ice > 0)) d *= 1.25; if (F.xiake && this.t - this.dashT < 2.5) d *= 1.35; if (F.yishui && T.hp >= T.mhp) d *= 1.6; if (F.zhongkui && !o.tick && !o.fin && this.exec(e, .08, src)) return 1; }
    if (m.exec && !o.tick && !o.fin && src !== 'life' && this.exec(e, m.exec, src)) return 1; { const q = hyp(e.x - p.x, e.y - p.y); let k = 1; if (m.near && q < 130 + e.r) k += m.near; if (m.far && q > 220) k += m.far; if (m.hunt && (e.elite || e.boss)) k += m.hunt; if (m.low && p.hp < this.m.hp * .4) k += m.low; if (m.after && this.t - this.dashT < 2.5) k += m.after; if (this.war > 0) k += .4; d *= k; } if (e.sink > 0) d *= 1.2; if (e.armor > 0 && !o.tick) { e.armor--; d *= .3; bl = 1; if (!e.armor) this.on.crack?.(e); }
    if (e.shell && o.dir) { const ox = o.ox ?? p.x, oy = o.oy ?? p.y, a = Math.abs(angDiff(e.dir, Math.atan2(oy - e.y, ox - e.x))); if (a < e.shell.H) { d *= 1 - e.shell.cut; bl = 1; } }
    { if (this.dE?.[src]) e.vuln = Math.max(e.vuln || 0, this.dE[src]); const X = this.nx?.[src]; if (X && X.t > this.t) d *= 1 + X.p; const V = this.dV?.[src]; if (V) for (const q of V) if (duoOn(q.on, e, T, this.t)) d *= 1 + q.p; if (o.stun && this.dSt?.[src]) o.stun *= this.dSt[src]; }
    if (e.vuln > 0) d *= 1.2; if (e.affix === 'jian') d *= .65; if (e.guard) d *= 1 - e.guard; if (cr) d *= W?.cx || m.cdmg; d = Math.max(1, Math.round(d + 1e-9));
    T.hp -= d; if (!o.tick) e.hb = .7; if (e.fl0 > this.t - .3) e.fq = this.R.time; e.fl0 = this.t; e.fl = bl ? .06 : .11; if (e.host) e.host.fl = .05; this.run.by[src] = (this.run.by[src] || 0) + d; this.dealt = (this.dealt || 0) + d; this.num(e, d, cr, o.el, o.tick ? src : null, bl, src === 'po');
    if (o.kb && !e.boss && !e.noKb) { const a = o.ka ?? Math.atan2(e.y - (o.oy ?? p.y), e.x - (o.ox ?? p.x)), k = o.kb / e.m; e.kx += Math.cos(a) * k; e.ky += Math.sin(a) * k; } if (this.link && !this.link.mute && src !== 'wugu') this.link.pool += d; if (F?.yishan && o.stun) o.stun *= 1.5; if (o.lift && !e.boss) { this.stun(e, o.lift); e.lift = o.lift; e.liftT = o.lift; } else if (o.stun) this.stun(e, o.stun); if (o.slow) this.slow(e, o.slow, o.slowT || 1);
    if (o.el != null && o.mark !== 0 && !(T.hp <= 0)) this.dye(e, o.el, o.soft, src); else if (o.el != null && o.mark !== 0 && !(e.imm > 0)) { const Q = reactOf(e.mark, o.el); if (Q) this.react(e, o.el, Q, src); }
    if (e.bind > 0 && !o.bd) { let n = 0; for (const q of this.binds) if (q !== e && !q.dead && q.bind > 0 && n++ < 4) this.hit(q, d * .25, 'teng', { bd: 1, nocrit: 1, tick: 1 }); }
    if (!o.tick) { this.A.hit(cr, bl); if (this.im < 5) { this.im++; this.fx.push({ k: 'im', x: e.x, y: e.y - Math.min(24, e.r * .8), a: o.ka ?? Math.atan2(e.y - (o.oy ?? p.y), e.x - (o.ox ?? p.x)), r: (cr ? 30 : 20) + Math.min(16, e.r * .5), el: o.el ?? -1, cr, bl, t: 0, T: cr ? .3 : .22, sd: this.rng.f() }); } } if (this.eM?.size && ARMS[src]) duoHit(this, e, T, src, d, o); if (this.lend?.[src] && !o.lend && !o.tick) this.trait(e, T, src, d); if (T.hp <= 0 && !T.dead) this.kill(T, src, o); return d;
  }
  // 互融：src 打中 e，用借來的招性再補一手。補出去的這一擊不會再觸發招性
  trait(e, T, src, d) {
    const t = this.t, R = this.rng, P = this.m.setp || 1, c = this.lt, p = this.p;
    for (const q of this.lend[src]) { const K = TKIND[q.k], key = src + '|' + q.L; if (K.p < 1 && (c[key] > t || R.f() > K.p * P)) continue; const el = ARMS[q.L].el, O = { el, lend: 1, nocrit: 1 }, x = e.x, y = e.y, a = Math.atan2(y - p.y, x - p.x), D = Math.max(1, d * (K.k || 0));
      switch (q.k) {
        case 'line': c[key] = t + .25; this.later(.04, () => { inkLine(this, x, y, a, 170, 11, .45, EL[el].c); this.beam(x, y, a, 170, 24, f => { if (f !== e) this.hit(f, D, q.L, { ...O, dir: 1, ox: x, oy: y }); }); }); break;
        case 'bounce': { c[key] = t + .2; let f = null, fd = 160; this.near(x, y, 160, (g2, dx, dy) => { const h = Math.hypot(dx, dy); if (g2 !== e && !g2.dead && h < fd) { fd = h; f = g2; } }); if (f) { inkLine(this, x, y, Math.atan2(f.y - y, f.x - x), fd, 8, .4, EL[el].c); this.later(.06, () => this.hit(f, D, q.L, O)); } break; }
        case 'blast': c[key] = t + .25; this.later(.05, () => { this.boom(x, y, 44, el, .6); this.near(x, y, 44, f => this.hit(f, D, q.L, { ...O, kb: 60 })); }); break;
        case 'slow': if (e.slowT > 0 || e.ice > 0) this.hit(e, D, q.L, { ...O, mark: 0 }); this.slow(e, .3, 1.5); break;
        case 'stun': c[key] = t + .5; this.stun(e, .6); this.later(.03, () => { fx(this, 'ting', { x, y: y - 10, T: .25 }); this.hit(e, D, q.L, { ...O, kb: 80 }); }); break;
        case 'bolt': c[key] = t + .3; this.later(.08, () => { fx(this, 'bolt', { x0: x + R.r(-40, 40), y0: this.cam.y - this.vh / 2 - 40, x1: x, y1: y, T: .35, r: 30, c: el }); this.near(x, y, 30, f => this.hit(f, Math.max(1, d * K.k), q.L, O)); }); break;
        case 'push': if (!e.boss && !e.noKb) { const k = 240 / (e.m || 1); e.kx += Math.cos(a) * k; e.ky += Math.sin(a) * k; } this.hit(e, D, q.L, { ...O, mark: 0 }); break;
        case 'root': c[key] = t + .5; e.root = Math.max(e.root || 0, 1); this.stun(e, .3); this.later(.05, () => this.hit(e, D, q.L, O)); break;
        case 'ink': if (!(T.hp <= 0)) this.dye(e, el, 1, q.L); break;
        case 'expose': e.vuln = Math.max(e.vuln || 0, 2); break;
        case 'echo': c[key] = t + .2; this.later(.2, () => { if (!e.dead) { fx(this, 'ting', { x, y: y - 10, T: .25 }); this.hit(e, D, q.L, O); } }); break;
      } }
  }
  // 雙合：a 打倒的敵人炸開 b 的墨
  duoKill(e, src) { if (this.lend?.[src]?.some(q => q.k === 'heal') && !(this.lt.heal > this.t)) { this.lt.heal = this.t + 2; this.heal(1, 1); } const K = this.dK?.[src]; if (!K || this.kT > this.t) return; this.kT = this.t + .05; for (const q of K) { const s = this.s[q.b]; if (!s) continue; const x = e.x, y = e.y, el = ARMS[q.b].el, dmg = Math.max(8, (s.dmg || 20) * q.f); this.later(.05, () => { this.boom(x, y, q.r, el, .8); this.near(x, y, q.r, f => this.hit(f, dmg, q.b, { el, nocrit: 1, kb: 80, tick: 1 })); }); } }
  stun(e, t) { if (e.boss) { e.slowV = Math.max(e.slowV || 0, .3); e.slowT = Math.max(e.slowT || 0, t); } else { e.stun = Math.max(e.stun || 0, t); } }
  slow(e, v, t) { if (!(e.slowT > 0) || v >= e.slowV) { e.slowV = e.boss ? v * .4 : v; e.slowT = t; } }
  dye(e, el, soft, by) {
    if (e.imm > 0 || !(el < INKN)) return; const Q = reactOf(e.mark, el); if (Q) return this.react(e, el, Q, by); if (soft && e.mark >= 0 && e.mark !== el) return; if (e.mark !== el) e.mk = by; e.mark = el; e.markT = MARK_T;
  }
  // 五種破墨，照相生的順序。Q 是配方，el 是後來破開它的那個顏色
  react(e, el, Q, by) {
    const up = this.dR?.[e.mk + '|' + by]; if (up) Q = { ...Q, r: Q.r * 1.3 }; const P = this.pw * (1 + (up || 0)), x = e.x, y = e.y, from = e.mark, src = 'po', o = { el, mark: 0, nocrit: 1 }, F = this.fx, at = Math.atan2, around = (r, fn) => this.near(x, y, r, fn); e.mark = -1; e.imm = .8; this.run.react++; (this.run.seen ||= {})[Q.ch] = 1; if (this.hist.length < 60) this.hist.push(Q.ch); this.on.react?.(Q.ch);
    this.A.react(Q.ch, el); F.push({ k: 'glyph', ch: Q.ch, x, y: y - e.r - 34, t: 0, T: .9, el, e2: from }); this.R.ink(x, y, 34, .7, EL[el].c); this.R.ink(x, y, 26, .5, EL[from].c); this.R.push(x, y, 60, 0, 0, 150, 90);
    switch (Q.ch) {
      case '榮': this.stun(e, 1.5); e.root = 1.5; this.heal(1, 1); F.push({ k: 'vines', e, x, y, r: e.r, t: 0, T: 1.5 }); this.hit(e, P * Q.k, src, o); break;
      case '燎': this.boom(x, y, Q.r, HUO); this.A.flame(.4); around(Q.r, q => this.hit(q, P * Q.k, src, { ...o, kb: 110, ka: at(q.y - y, q.x - x) })); break;
      case '燼': this.zone({ k: 'ash', x, y, r: Q.r, dur: 3, tick: .5, dmg: P * Q.k, src, el: TU, slow: .3, mark: 0 }); break;
      case '鋒': e.vuln = 4; F.push({ k: 'pierce', x, y, t: 0, T: .35, r: e.r + 22, a: this.rng.r(0, TAU) }); this.R.shake(2.5); this.hit(e, P * Q.k, src, o); break;
      case '凝': F.push({ k: 'frost', x, y, r: Q.r, t: 0, T: .6 }); around(Q.r, q => { this.stun(q, 1.5); q.ice = 1.5; this.hit(q, P * Q.k, src, o); }); break;
    }
  }
  // 生命太低的小怪直接收走
  exec(e, k, src, o = {}) { const T = e.host || e; if (T.boss || T.elite || T.jar || T.dead || T.train || T.hp / T.mhp > k) return 0; this.hit(T, T.hp + 1, src, { nocrit: 1, mark: 0, ...o, fin: 1 }); return 1; }
  burn(e, d, src, n = 6) { if (e.jar) return; if (this.sets.shiri > 1) d *= 1.6; e.burn = { d, n, acc: e.burn ? e.burn.acc : 0, src }; }
  num(e, v, cr, el, tick, bl, po) {
    const T = e.host || e; if (T.boss && !e.ghost) { const q = T.na ||= { v: 0, c: 0, n: 0, t: this.t }; q.v += v; if (cr) q.c += v; q.el = el; q.n++; return; }
    if (tick) { const n = e.nq; if (n && n.src === tick && n.t < .42 && this.t - n.at < .5 && this.nums.includes(n)) { n.v += v; n.t = Math.min(n.t, .1); n.cr ||= cr; n.pop = .1; return; } }
    // 同一隻、同一個數字在很短的時間內連中，寫成「48×3」
    const l = e.nl; if (!tick && l && l.v === v && !l.cr === !cr && l.t < .3) { l.c = (l.c || 1) + 1; l.w = (String(v).length + String(l.c).length + .9) * (cr ? 5.6 : 4.2) + 2; l.t = Math.min(l.t, .06); l.pop = .1; return; }
    // 畫面上的數字多起來以後，同一隻連續受到的傷害加成一個
    if (!tick && !po && l && !l.po && this.nums.length > 14 && l.t < .34 && this.nums.includes(l)) { l.v = l.v * (l.c || 1) + v; l.c = 0; l.cr ||= cr; l.w = String(l.v).length * (l.cr ? 5.6 : 4.2) + 2; l.t = Math.min(l.t, .08); l.pop = .1; return; }
    // 再多的話，只留爆擊和比較大的
    this.navg = (this.navg || v) * .94 + v * .06; if (this.nums.length > 34 && !cr && v < this.navg * 1.1) return; if (this.nums.length > 60) this.nums.shift(); const w = String(v).length * (cr ? 5.6 : 4.2) + 2, N = this.nums, x0 = e.x + this.rng.r(-3, 3), y0 = e.y - e.r - 8; let x = x0, y = y0, ok = 0;
    // 跟還沒飄走的數字錯開：先往上，再往兩旁找空位。周圍真的滿了，爆擊可以頂掉比較小或比較舊的數字，其他的就不寫
    for (const [cx, cy] of SLOTXY) { x = x0 + cx * (w * 2 + 1); y = y0 + cy * 12.5; ok = 1; for (let i = N.length - 1, c = 0; i >= 0 && c < 44; i--, c++) { const q = N[i]; if (q.s || q.t > .5) continue; const u = 1 - q.t / q.T; if (Math.abs(q.x - x) < w + q.w && Math.abs(q.y - 24 * (1 - u * u * u) - y) < (cr || q.cr ? 14 : 11.5)) { ok = 0; break; } } if (ok) break; } if (!ok) { if (!cr) return; const B = []; for (const q of N) { if (q.s || q.t > .6) continue; const u = 1 - q.t / q.T; if (Math.abs(q.x - x0) < w + q.w && Math.abs(q.y - 24 * (1 - u * u * u) - y0) < 14) { if (q.cr && q.v >= v && q.t < .3) return; B.push(q); } } for (const q of B) N.splice(N.indexOf(q), 1); x = x0; y = y0; }
    const n = { x, y, w, v, at: this.t, t: 0, T: cr ? .95 : .74, cr, el: el ?? -1, src: tick, bl, po, vx: 0, pop: .12 }; this.nums.push(n); if (tick) e.nq = n; else e.nl = n;
  }
  // 首領：把這半秒受到的傷害加起來，左右輪流寫在身體旁邊
  bossNum() { const b = this.boss, q = b?.na; if (!q || !q.n || this.t - q.t < .42) return; q.s = -(q.s || -1); const cr = q.c > q.v * .5, w = String(q.v).length * 6.4 + 2; this.nums.push({ x: b.x + q.s * (b.r * .9 + w + 6), y: b.y - 30 - (b.z || 0) * .6, w, v: q.v, sum: 1, at: this.t, t: 0, T: 1.05, cr, el: -1, vx: q.s * 10, pop: .14 }); q.v = q.c = q.n = 0; q.t = this.t; }
  say(x, y, s, c, big) { this.nums.push({ x, y, s, t: 0, T: 1.1, c, cr: big, vx: 0, pop: .12, el: -1 }); }
  boom(x, y, r, el, q = 1) { this.fx.push({ k: 'boom', x, y, r, t: 0, T: .42, el, sd: this.rng.f(), rot: this.rng.r(0, TAU) }); this.R.ink(x, y, r * .8, .55 * q, EL[el].c); this.R.push(x, y, r * 1.3, 0, 0, 260 * q, 40); this.R.stamp(R => R.blot(x, y, r * .72, [.12, .1, .1], .13 * q, { seed: x * .013 % 1, wash: .7, rough: .5 })); this.A.boom(r); }
  zone(z) { this.zones.push({ t: 0, acc: z.tick, sd: this.rng.f(), ...z }); }
  // 傷害主角
  hurt(dmg, x, y, by) {
    const p = this.p; if (p.inv > 0 || p.dash > 0 || this.mode === 'over' || this.mode === 'clear' || this.god) return false; for (const b of this.balls) if (!b.gone && !b.hard && hyp(b.x - p.x, b.y - p.y) < 96) { b.gone = 1; this.fx.push({ k: 'ting', x: b.x, y: b.y, t: 0, T: .25 }); } // 身邊的敵彈一起震散，不會連著中
    if (this.guard > 0) { this.guard--; p.inv = .8; this.fx.push({ k: 'gong', x: p.x, y: p.y - 12, r: 34, t: 0, T: .5, sd: this.rng.f() }); this.A.item('guard'); this.R.shake(3); this.R.push(p.x, p.y, 90, 0, 0, 260); this.on.guard?.(this.guard); return true; }
    const d = Math.max(1, Math.round(dmg * this.sc.dmg * (1 - this.m.arm) * (this.phan > 0 && this.sets.nezha > 3 ? .5 : 1))); p.hp -= d; p.inv = x == null ? .85 : HERO.inv; p.hitT = 0; this.nums.push({ x: p.x, y: p.y - 40, s: '−' + d, t: 0, T: .9, c: [.75, .05, .1], cr: 1, vx: 0, pop: .12, el: -1 }); this.R.shake(6); this.R.flash([.75, .06, .08], .22, 7); this.A.hurt(p.hp / this.m.hp); this.R.ink(p.x, p.y - 12, 26, .8, [.7, .06, .08]); this.lastBy = by; this.on.hurt?.(d);
    if (p.hp <= 0) this.fall(); return true;
  }
  fall() {
    const p = this.p; if (this.run.life > 0) { this.run.life--; p.hp = Math.round(this.m.hp / 2); p.inv = 2.4; this.R.flash([1, 1, .96], .7, 3); this.R.shock(p.x, p.y, 1.6); this.near(p.x, p.y, 190, e => this.hit(e, 60 + this.run.lv * 10, 'life', { kb: 420, nocrit: 1 })); this.balls.length = 0; this.A.revive(); this.say(p.x, p.y - 60, '護身符', [.72, .1, .1], 1); return; }
    p.hp = 0; this.mode = 'over'; this.A.death(); this.R.shake(10); for (let i = 0; i < 7; i++) this.R.ink(p.x + this.rng.r(-16, 16), p.y + this.rng.r(-26, 10), 40, 1.1); this.R.push(p.x, p.y, 120, 0, 0, 180, 130); this.on.dead?.();
  }
  heal(v, quiet) { const p = this.p, o = p.hp; p.hp = Math.min(this.m.hp, p.hp + v); if (!quiet && p.hp > o) this.say(p.x, p.y - 44, '+' + Math.round(p.hp - o), [.15, .45, .3]); }

  /* ---------- 敵人 ---------- */
  spawn(k, x, y, o = {}) {
    const F = FOES[k], S = this.sc, sz = o.size || 1, el = o.elite, e = { k, x, y, vx: 0, vy: 0, kx: 0, ky: 0, r: F.r * sz * (el ? 1.5 : 1), hp: F.hp * S.hp * sz * sz * (el ? 9 : 1), dmg: F.dmg * (el ? 1.35 : 1), spd: F.spd * S.spd * (el ? .92 : 1) * this.rng.r(.92, 1.08), xp: el ? 0 : F.xp, m: F.m * (el ? 4 : 1), fly: F.fly, tough: F.hp >= 70, t: this.rng.r(0, 3), st: 0, sc: sz * (el ? 1.6 : 1), elite: el, affix: null, mark: -1, markT: 0, fl: 0, dir: 0, face: 1, sd: this.rng.f(), an: this.rng.r(0, 4), rise: 0, ...o };
    if (el) { e.affix = this.rng.pick(Object.keys(AFFIX)); if (e.affix === 'xun') e.spd *= 1.4; e.big = e.r > 24; } if (F.r > 24) e.big = 1; if (k === 'turtle') e.shell = { H: 1.25, cut: .75 }; if (k === 'crab' || k === 'ding' || k === 'linghu' || k === 'xiqu') e.noKb = 1; if (k === 'lin') e.armor = 5; if (k === 'jiao' || k === 'mingshe') { e.body = 1; e.qs = []; } e.mhp = e.hp; if (this.view(x, y, 6) && !o.quiet) e.rise = .65; if (this.bf.seal > 0) e.stun = e.tag = this.bf.seal; this.foes.push(e); if (e.big) this.bigs.push(e); this.on.met?.(k); return e;
  }
  // 蠻蠻：兩隻一組，中間連著一條線
  pair(x, y) { const a = this.rng.r(0, TAU), L = []; for (const s of [-1, 1]) { const w = this.inside(x + Math.cos(a) * 34 * s, y + Math.sin(a) * 34 * s, 14); L.push(this.spawn('manman', w.x, w.y, { hue: s > 0 ? 1 : 0, nopair: 1 })); } L[0].mate = L[1]; L[1].mate = L[0]; return L; }
  // 視窗外圍的出生點，夾在紙的範圍裡
  edge(a, extra = 34) { const S = this.S, c = Math.cos(a), s = Math.sin(a), hw = this.vw / 2 + extra, hh = this.vh / 2 + extra, k = Math.min(hw / Math.max(Math.abs(c), .001), hh / Math.max(Math.abs(s), .001)); return this.inside(this.cam.x + c * k, this.cam.y + s * k, 16); }
  inside(x, y, m = 12) { const S = this.S; if (S.round) { const R = S.w / 2 - m, dx = x - S.w / 2, dy = y - S.h / 2, d = hyp(dx, dy); return d > R ? { x: S.w / 2 + dx / d * R, y: S.h / 2 + dy / d * R, out: 1 } : { x, y }; } let nx = clamp(x, m, S.w - m), ny = clamp(y, m, S.h - m); const c = Math.max(0, 150 - Math.max(0, m)), cx = nx < m + c ? m + c : nx > S.w - m - c ? S.w - m - c : nx, cy = ny < m + c ? m + c : ny > S.h - m - c ? S.h - m - c : ny; if (cx !== nx && cy !== ny && c > 0) { const dx = nx - cx, dy = ny - cy, d = hyp(dx, dy); if (d > c) { nx = cx + dx / d * c; ny = cy + dy / d * c; } } return { x: nx, y: ny, out: nx !== x || ny !== y }; }
  pickMix(t) { let M = this.S.mix[0][1]; for (const [s, m] of this.S.mix) if (t >= s) M = m; let q = this.rng.f(); for (const k in M) { q -= M[k]; if (q <= 0) return k; } return Object.keys(M)[0]; }
  director(dt) {
    const S = this.S, t = this.t, u = clamp(t / S.time, 0, 1), cap = lerp(S.cap[0], S.cap[1], u) * (1 + this.run.loop * .15), rate = lerp(S.rate[0], S.rate[1], u); this.flowT -= dt; if (this.flowT < 0) { this.flowT = this.rng.r(9, 14); this.flow += this.rng.sign() * this.rng.r(1, 2.4); }
    while (this.ei < S.ev.length && t >= S.ev[this.ei][0]) this.event(...S.ev[this.ei++].slice(1));
    this.acc += rate * dt * (this.foes.length < cap * .35 ? 1.8 : 1); if (this.acc >= 3 && this.foes.length < cap) { const n = this.rng.i(2, 4), a = this.rng.chance(.62) ? this.flow + this.rng.r(-.5, .5) : this.rng.r(0, TAU), q = this.edge(a); for (let i = 0; i < n && this.foes.length < cap + 3; i++) { this.acc--; const w = this.inside(q.x + this.rng.r(-34, 34), q.y + this.rng.r(-34, 34), 16), k = this.pickMix(t); if (k === 'manman') { this.pair(w.x, w.y); this.acc--; } else this.spawn(k, w.x, w.y); } } else if (this.foes.length >= cap) this.acc = Math.min(this.acc, 3);
    if (t >= S.time) this.bossIn();
  }
  event(k, foe, n) {
    const p = this.p, R = this.rng; this.on.event?.(k, foe);
    if (k === 'elite') { const q = this.edge(this.flow, 40); this.spawn(foe, q.x, q.y, { elite: 1 }); this.A.elite(); }
    else if (k === 'pairs') { const a0 = this.flow; for (let i = 0; i < n; i++) { const a = a0 + (i - (n - 1) / 2) * .5, q = this.edge(a, 40); this.pair(q.x, q.y); } }
    else if (k === 'ring') { const r = Math.min(230, Math.max(this.vw, this.vh) * .42); for (let i = 0; i < n; i++) { const a = i / n * TAU, q = this.inside(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, 14), e = this.spawn(foe, q.x, q.y); e.rise = 1; e.ring = 5; } this.A.ring(); }
    else if (k === 'flock') { const a = R.pick([0, Math.PI, R.r(0, TAU)]), c = Math.cos(a), s = Math.sin(a), d = this.vw * .6 + 80; for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 26, x = p.x - c * (d + Math.abs(o) * .8) - s * o, y = p.y - s * (d + Math.abs(o) * .8) + c * o, e = this.spawn(foe, x, y, { quiet: 1 }); if (foe === 'bird') { e.vx = c * e.spd; e.vy = s * e.spd; } e.dir = a; } }
    else if (k === 'side') { const a = R.pick([0, Math.PI]) + R.r(-.3, .3), q = this.edge(a); for (let i = 0; i < n; i++) { const w = this.inside(q.x + R.r(-50, 50), q.y + R.r(-170, 170), 14); this.spawn(foe, w.x, w.y); } }
    else if (k === 'rows') { const a = this.flow, c = Math.cos(a), s = Math.sin(a), q = this.edge(a, 20); for (let i = 0; i < n; i++) { const u = (i % 7 - 3) * 27, v = Math.floor(i / 7) * 30, w = this.inside(q.x - s * u + c * v, q.y + c * u + s * v, 14); this.spawn(foe, w.x, w.y); } }
    else if (k === 'riders') { const a = R.pick([0, Math.PI, Math.PI / 2, -Math.PI / 2]) + R.r(-.25, .25), c = Math.cos(a), s = Math.sin(a), L = Math.max(this.vw, this.vh) + 160; for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 56 + R.r(-8, 8), x = p.x - c * L / 2 - s * o, y = p.y - s * L / 2 + c * o; this.tele.push({ k: 'bar', x, y, a, len: L, hw: 16, t: -i * .09, T: 1.05, fn: () => { const e = this.spawn('rider', x, y, { quiet: 1 }); e.vx = c * e.spd * 1.35; e.vy = s * e.spd * 1.35; e.dir = a; e.line = L; } }); } this.A.riders(); }
    else if (k === 'nest') for (let i = 0; i < n; i++) { const a = this.flow + i / n * TAU, q = this.inside(p.x + Math.cos(a) * R.r(130, 180), p.y + Math.sin(a) * R.r(130, 200), 30); this.spawn(foe, q.x, q.y); }
  }
  kill(e, src, o = {}) {
    if (e.dead) return; if (e.boss && !e.part && BOSS[e.k].fall?.(this, e)) return; e.dead = 1; e.hp = 0; this.run.kills++; const R = this.R, c = o.el != null ? EL[o.el].c : [.09, .085, .1]; if (e.boss && !e.part) return this.bossDown(e); if (e.part) { this.fx.push({ k: 'die', e, x: e.x, y: e.y, t: 0, T: .5 }); R.ink(e.x, e.y - 20, 60, .9); this.run.kills--; return; }
    this.A.kill(e.elite); this.fx.push({ k: 'die', e, x: e.x, y: e.y, t: 0, T: .34 }); R.ink(e.x, e.y - 4, e.r * 1.7, .75); R.ink(e.x, e.y, e.r * 1.2, .4, c); R.push(e.x, e.y, e.r * 4, e.kx * .8, e.ky * .8, 90, this.rng.r(-80, 80)); const sd = this.rng.f(), sz = e.r * this.rng.r(.7, 1.25); R.stamp(q => { q.blot(e.x, e.y, sz, [.12, .11, .13], .2, { seed: sd, wash: .75, rough: .7 }); if (o.el != null) q.blot(e.x + sz * .4, e.y + sz * .3, sz * .7, c, .16, { seed: sd + .3, wash: .6, rough: .7 }); });
    for (const b of this.balls) if (b.own === e && !b.gone) { b.gone = 1; this.fx.push({ k: 'ting', x: b.x, y: b.y, t: 0, T: .25 }); }
    foeDie(this, e); this.duoKill(e, src); setKill(this, e, src); if (e.elite) { this.gems.push({ k: 'chest', x: e.x, y: e.y, t: 0, v: 0 }); this.drop(this.roll(), e.x, e.y); this.coins(e.x, e.y, 10); R.shock(e.x, e.y, .8); this.hs = .07; }
    if (e.xp && !(this.S.time && this.mode === 'clear')) this.gem(e.x, e.y, e.xp); if (this.rng.f() < .055) this.coins(e.x, e.y, 1); if (this.m.sip && this.run.kills % 40 === 0) this.heal(this.m.sip, 1); if (this.m.pop && src !== 'term' && this.rng.f() < this.m.pop) { const x0 = e.x, y0 = e.y; this.later(.06, () => blast(this, x0, y0, 60, this.pw * 1.5, 'term', HUO, { lite: 1, snd: 'popm', kb: 90, spk: .8, nocrit: 1, mark: 0 })); } if (this.itT > 18 && this.rng.f() < (this.itT - 18) * .003) { this.itT = 0; this.drop(this.roll(), e.x, e.y); }
    // 神兵「燎原」：著火的敵人倒下時爆開。「玄冰」：圈內倒下的敵人碎成冰屑
    const h = this.s.hulu, y = this.s.yu; if (h?.burst && e.burn && src !== 'life') { const x0 = e.x, y0 = e.y; this.later(.06, () => blast(this, x0, y0, 60, h.dmg * h.burst, 'hulu', HUO, { lite: 1, snd: 'popm', kb: 110, spk: .7 })); } if (y?.shat && hyp(e.x - this.p.x, e.y - this.p.y) < y.r + e.r) { const x0 = e.x, y0 = e.y; this.later(.06, () => blast(this, x0, y0, 56, y.dmg * y.shat, 'yu', SHUI, { lite: 1, snd: 'frost', kb: 60, spk: .95, acc: 7 })); }
  }
  gem(x, y, v) { if (this.gems.length > 240) { let b = null, bd = 1e9; for (const g of this.gems) if (g.k === 'xp') { const d = hyp(g.x - x, g.y - y); if (d < bd) { bd = d; b = g; } } if (b) { b.v += v; return; } } const a = this.rng.r(0, TAU); this.gems.push({ k: 'xp', x, y, vx: Math.cos(a) * 50, vy: Math.sin(a) * 50, t: 0, v }); }
  coins(x, y, n) { for (let i = 0; i < n; i++) { const a = this.rng.r(0, TAU), s = this.rng.r(40, 130); this.gems.push({ k: 'coin', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, v: 1 }); } }
  bossIn() { const S = this.S; this.mode = 'boss'; this.t = S.time; for (const e of this.foes) if (!e.elite && this.rng.f() < .55 && !this.view(e.x, e.y, 0)) e.dead = 2; const B = BOSSES[S.boss], q = this.inside(this.p.x + this.rng.sign() * 90, this.p.y - Math.min(230, this.vh * .3), 90), hp = Math.round(S.bhp * B.k * this.D.hp * (1 + this.run.loop * 1.9)), b = { k: S.boss, boss: 1, big: 1, x: q.x, y: q.y, vx: 0, vy: 0, kx: 0, ky: 0, r: B.r, hp, mhp: hp, dmg: S.bd, m: 99, t: 0, st: 0, sc: 1, mark: -1, markT: 0, fl: 0, dir: Math.PI / 2, face: 1, sd: .37, an: 0, rise: 1.5, spd: 60 }; this.boss = b; this.foes.push(b); this.bigs.push(b); if (this.bossHp) { b.hp = Math.max(1, Math.round(hp * this.bossHp)); this.bossHp = 0; } BOSS[S.boss].init(this, b); this.book('boss'); this.on.boss?.(S.boss, b); this.A.boss(S.id, S.d); this.R.shock(b.x, b.y, 1.2); }
  bossDown(b) {
    BOSS[b.k].end?.(this, b); this.flood = null; this.fog = 0; this.wind = null; this.rocks = this.rocks.filter(o => !o.tmp); this.mode = 'clear'; this.clearT = 0; this.hs = .32; const R = this.R; this.A.bossDead(); R.shock(b.x, b.y, 2, 640); R.flash([1, .98, .92], .8, 2.6); R.shake(14); for (let i = 0; i < 10; i++) { R.ink(b.x + this.rng.r(-50, 50), b.y + this.rng.r(-50, 40), 60, 1.1); } R.push(b.x, b.y, 220, 0, 0, 520, 200); R.stamp(q => { for (let i = 0; i < 7; i++) q.blot(b.x + Math.cos(i * 2.4) * 40, b.y + Math.sin(i * 2.4) * 30, 30 + i * 5, [.12, .1, .12], .3, { seed: i * .17, wash: .7, rough: .6 }); });
    this.run.bosses++; this.balls.length = 0; this.tele.length = 0; this.fx.push({ k: 'bossdie', e: b, x: b.x, y: b.y, t: 0, T: 1.8 }); for (const e of this.foes) if (!e.dead && e !== b) { e.dead = 1; this.fx.push({ k: 'die', e, x: e.x, y: e.y, t: 0, T: .5 }); this.gem(e.x, e.y, e.xp || 1); } this.zones = this.zones.filter(z => !z.foe); this.coins(b.x, b.y, 40); if (this.m.haul) this.run.coin += this.m.haul; this.on.bossDown?.(b.k);
  }

  /* ---------- 升級 ---------- */
  gainXp(v) { const r = this.run; r.xp += v * this.m.xp; while (r.xp >= needXp(r.lv)) { r.xp -= needXp(r.lv); r.lv++; r.picks++; this.pw = burst(r.lv, this.m.react); } }
  // 三選一：條件齊了的神兵一定會出現。同一套合招的兵器比較容易出現
  offer(n = 3 + (this.run.books?.includes('linquan') ? 1 : 0)) {
    const r = this.run, R = this.rng, A = Object.keys(r.arms), T = Object.keys(r.arts), pool = [], out = [], ban = new Set(r.out), ev = A.filter(k => this.canEvo(k)), used = this.slots(); if (ev.length) { const id = R.pick(ev); out.push({ t: 'evo', id, lv: r.arms[id] + 1 }); }
    const fz = this.fusable(); if (fz.length) out.push(R.pick(fz));
    for (const k of A) if (r.arms[k] < MAXLV) pool.push([{ t: 'arm', id: k, lv: r.arms[k] + 1 }, 1.35]); for (const k of T) if (r.arts[k] < MAXLV) pool.push([{ t: 'art', id: k, lv: r.arts[k] + 1 }, .85]);
    if (used < SLOTS) for (const k of ARM_IDS) if (!r.arms[k] && !ban.has(k)) { let c = 0; for (const q of SETSOF[k]) c = Math.max(c, this.sets[q] || 0); const pal = A.some(a => reactOf(ARMS[a].el, ARMS[k].el)); pool.push([{ t: 'arm', id: k, lv: 1 }, (A.length < 3 ? .32 : .2) * (c > 1 ? 3.4 : c ? 1.7 : pal ? 1 : .6)]); }
    if (T.length < ASLOTS) for (const k of ART_IDS) if (!r.arts[k] && !ban.has(k)) pool.push([{ t: 'art', id: k, lv: 1 }, A.some(a => ARMS[a].need === k) ? .62 : .24]);
    const fresh = A.length < 3 && r.lv >= 2; if (fresh && !out.length) { const c = pool.filter(q => q[0].t === 'arm' && q[0].lv === 1); if (c.length) { let s = 0; for (const q of c) s += q[1]; let x = R.f() * s, i = 0; while (i < c.length - 1 && (x -= c[i][1]) > 0) i++; out.push(c[i][0]); pool.splice(pool.indexOf(c[i]), 1); } }
    while (out.length < n && pool.length) { let s = 0; for (const q of pool) s += q[1]; let x = R.f() * s, i = 0; while (i < pool.length - 1 && (x -= pool[i][1]) > 0) i++; out.push(pool.splice(i, 1)[0][0]); }
    const fill = [{ t: 'heal', v: 30 }, { t: 'coin', v: 15 }, { t: 'heal', v: 30 }]; while (out.length < n) out.push(fill[out.length % 2]); return R.shuffle(out);
  }
  // 五級之後升成神兵，要帶著對應的心法。絕世不能直接升，要兩把神兵融合
  canEvo(k) { const r = this.run, l = r.arms[k]; return l === MAXLV && !!r.arts[ARMS[k].need]; }
  // 佔了幾格：融進別把的不算
  slots() { const r = this.run, F = r.fuse || {}; return Object.keys(r.arms).filter(k => !F[k]).length; }
  fused(k) { const F = this.run.fuse || {}; return !!F[k] || Object.values(F).includes(k); }
  // 兩把都是神兵、組成雙合，而且都還沒融合過
  fusable() { const r = this.run, o = []; for (const key of this.duo || []) { const [a, b] = fuseOf(key); if (r.arms[a] === MAXLV + 1 && r.arms[b] === MAXLV + 1 && !this.fused(a) && !this.fused(b)) o.push({ t: 'fuse', id: a, b, key, lv: TOPLV }); } return o; }
  take(o) {
    const r = this.run, was = { ...this.sets }; if (o.t === 'arm') r.arms[o.id] = o.lv; else if (o.t === 'art') r.arts[o.id] = o.lv; else if (o.t === 'evo') { r.arms[o.id] = Math.min(MAXLV + 1, r.arms[o.id] + 1); this.R.flash([1, .94, .7], .5, 3); } else if (o.t === 'fuse') { (r.fuse ||= {})[o.b] = o.id; r.arms[o.id] = TOPLV; this.R.flash([1, .9, .6], .7, 2.4); this.R.shake?.(8); } else if (o.t === 'heal') this.heal(o.v); else if (o.t === 'coin') r.coin += o.v; else if (o.t === 'term') { r.terms[o.id] = (r.terms[o.id] || 0) + 1; if (o.id === 'ming') r.life++; } this.recalc(); this.p.inv = Math.max(this.p.inv, .8);
    for (const k in this.sets) if (this.sets[k] > 1 && this.sets[k] !== (was[k] || 0)) this.on.set?.(k, this.sets[k]); return o;
  }
  // 貨郎這次帶來的四種詞條：品級越高越少見，越後面的波越容易出現好的
  wares(n = 4) {
    const r = this.run, R = this.rng, u = r.stage % LAST, L = Object.keys(TERMS).filter(k => (r.terms[k] || 0) < TERMS[k].max && !(k === 'gu' && this.slots() >= SLOTS)), out = []; while (out.length < n && L.length) { let s = 0; const W = L.map(k => { const q = TERMS[k].q, w = TQ[q].w * (q > 1 ? .55 + u * .3 : 1) / L.filter(x => TERMS[x].q === q).length; s += w; return w; }); let x = R.f() * s, i = 0; while (i < L.length - 1 && (x -= W[i]) > 0) i++; out.push(L.splice(i, 1)[0]); } return out;
  }

  /* ---------- 每一步 ---------- */
  dashGo(to) { const p = this.p; if (p.dcd > 0 || p.dash > 0 || this.mode === 'over') return false; const I = this.in, l = hyp(I.mx, I.my), a = to ?? (l > .15 ? Math.atan2(I.my, I.mx) : p.go ?? p.aim + Math.PI); p.dash = .2; p.dx = Math.cos(a); p.dy = Math.sin(a); p.da = a; p.inv = Math.max(p.inv, .32); p.dcd = HERO.dashCd * this.m.dash; this.dashT = this.t; dashCut(this, a); this.A.dash(); this.fx.push({ k: 'dash', x: p.x, y: p.y, a, t: 0, T: .4 }); this.R.push(p.x, p.y, 60, p.dx * 420, p.dy * 420); return true; }
  update(dt) {
    if (this.hs > 0) { this.hs -= dt; dt *= .12; } this.bigs = this.foes.filter(e => e.big && !e.dead); if (this.mode === 'idle') return; const p = this.p, m = this.m, R = this.R; if (this.mode !== 'over') { this.t += dt; if (this.mode === 'wave' || this.mode === 'boss') this.run.time += dt; }
    if (this.mode === 'clear') this.clearT += dt; this.im = 0; this.grid(); if (this.war > 0) this.war -= dt; if (m.ward && (this.mode === 'wave' || this.mode === 'boss') && this.guard < 1 && (this.wardT += dt) >= m.ward) { this.wardT = 0; this.guard = 1; this.A.item('guard'); }
    // 主角
    if (this.mode !== 'over') {
      const I = this.in; let l = hyp(I.mx, I.my), mx = I.mx, my = I.my; if (l > 1) { mx /= l; my /= l; l = 1; } p.slow = Math.max(0, p.slow - dt); const wd = this.bf.wind > 0 ? ITEMS.wind : null, sp = HERO.spd * m.spd * (p.slow > 0 ? .6 : 1) * (wd ? 1 + wd.spd : 1) * (this.bridge > 0 ? 1.25 : 1); if (this.auto) this.dodge(); if (p.dcd > 0 && (p.dcd = Math.max(0, p.dcd - dt * (wd ? wd.dash : 1))) === 0) this.on.ready?.(); p.inv = Math.max(0, p.inv - dt); p.hitT += dt;
      if (p.dash > 0) { p.dash -= dt; const v = HERO.dashD / .2; p.vx = p.dx * v; p.vy = p.dy * v; R.ink(p.x, p.y - 8, 13, .4); } else { p.vx = damp(p.vx, mx * sp, 16, dt); p.vy = damp(p.vy, my * sp, 16, dt); } p.px = p.x; p.py = p.y; p.x += p.vx * dt + (this.wind?.x || 0) * dt; p.y += p.vy * dt + (this.wind?.y || 0) * dt; p.mv = l; if (l > .15) p.go = Math.atan2(my, mx); if (l > .1) p.an += dt * hyp(p.vx, p.vy) * .072; for (const o of this.rocks) if (o.r) { const dx = p.x - o.x, dy = p.y - o.y, d = hyp(dx, dy), q = o.r + 7; if (d < q && d > .01) { p.x = o.x + dx / d * q; p.y = o.y + dy / d * q; } } const w = this.inside(p.x, p.y, 13); p.x = w.x; p.y = w.y; this.aim(dt, mx, my, l); if (m.regen) p.hp = Math.min(m.hp, p.hp + m.regen * dt); if (Math.abs(Math.cos(p.aim)) > .12) p.face = Math.cos(p.aim) > 0 ? 1 : -1;
    }
    for (let i = this.tasks.length - 1; i >= 0; i--) { const k = this.tasks[i]; if ((k.t -= dt) <= 0) { this.tasks.splice(i, 1); k.fn(); } }
    if (this.mode === 'wave' && !this.train) this.director(dt); if (this.S.cycle && this.mode === 'wave') { this.nightT -= dt; if (this.nightT <= 0) this.dusk(!this.night); }
    if (this.mode === 'wave' || this.mode === 'boss') for (const id in this.run.arms) { const w = this.w[id], s = this.s[id], T = TICK[id]; if (T) T(this, w, s, dt); const F = FIRE[id]; if (F) { w.cd -= dt * (w.fast || 1) * (this.bf.wine > 0 ? ITEMS.wine.fast : 1) * this.hurry(id); if (w.cd <= 0) { if (this.foes.length || this.train) { w.cd += s.cd; if (w.cd < 0) w.cd = 0; F(this, w, s); this.fired(id); w.fl = .18; if (id !== 'zhong') this.beatN = (this.beatN || 0) + 1; if (this.fl[id]?.sijue) for (const k of SETS.sijue.a) if (k !== id && this.w[k] && this.run.arms[k]) this.w[k].cd -= .12; } else w.cd = 0; } } if (w.fl > 0) w.fl -= dt; }
    if (this.phan > 0) this.phan -= dt; setStep(this, dt); shotStep(this, dt); this.zoneStep(dt); this.teleStep(dt); waves(this, dt); floodStep(this, dt); if (this.rocks.some(o => o.tmp < this.t)) this.rocks = this.rocks.filter(o => !(o.tmp < this.t));
    // 敵人
    for (const e of this.foes) if (!e.dead) { this.status(e, dt); if (e.dead) continue; const lag = this.bf.seal > 0 ? .5 : 1; if (e.part) e.step?.(this, e, dt * lag); else if (e.boss) BOSS[e.k].step(this, e, dt * lag); else foeStep(this, e, dt); }
    this.foes = this.foes.filter(e => !e.dead); this.ballStep(dt); this.gemStep(dt); this.itemStep(dt); for (const a of [this.fx, this.nums]) for (let i = a.length - 1; i >= 0; i--) if ((a[i].t += dt) >= a[i].T) a.splice(i, 1); for (const n of this.nums) { if (n.pop > 0) n.pop -= dt; } this.bossNum();
    if (this.run.picks > 0 && (this.mode === 'wave' || this.mode === 'boss') && !this.train) this.on.level?.();
    // 鏡頭
    const S = this.S, mg = 46, L = 20, B = this.boss, on = this.mode === 'boss' && B && !B.dead, lx = on ? clamp((B.x - p.x) * .34, -this.vw * .2, this.vw * .2) : 0, ly = on ? clamp((B.y - p.y) * .34, -this.vh * .17, this.vh * .15) : 0; this.lx = damp(this.lx || 0, lx, 2.4, dt); this.ly = damp(this.ly || 0, ly, 2.4, dt); const tx = p.x + Math.cos(p.aim) * L + this.lx, ty = p.y + Math.sin(p.aim) * L + this.ly; this.cam.x = damp(this.cam.x, S.w + mg * 2 < this.vw ? S.w / 2 : clamp(tx, this.vw / 2 - mg, S.w - this.vw / 2 + mg), 5, dt); this.cam.y = damp(this.cam.y, S.h + mg * 2 < this.vh ? S.h / 2 : clamp(ty, this.vh / 2 - mg - 30, S.h - this.vh / 2 + mg), 5, dt);
  }
  hurry(id) { const f = this.fl[id]; let k = (f?.nezha && this.phan > 0 ? 2.5 : 1) * (f?.sijue && this.haste.sijue > this.t ? 1.6 : 1); for (const q of this.dH?.[id] || []) if (this.lf[q.b] > this.t - q.w) k *= 1 + q.p; return k; }
  // 雙合：兵器出手的那一刻。next 讓搭檔接下來變強，spawn 讓搭檔跟著出一次
  fired(id) {
    const t = this.t; this.lf[id] = t; for (const q of this.dN?.[id] || []) { const B = this.nx[q.a]; if (!(B?.t > t) || B.p <= q.p) this.nx[q.a] = { t: t + q.w, p: q.p }; }
    if (this._sp) return; for (const q of this.dSp?.[id] || []) this.cast(q.b, q.key, q.c); for (const q of this.qf?.[id] || []) this.cast(q.b, q.key, .3);
  }
  cast(b, key, c) { const t = this.t, F = FIRE[b], w = this.w[b], s = this.s[b]; if (!F || !w || !s || this.spT[key] > t) return; this.spT[key] = t + c; this._sp = 1; try { F(this, w, s); } finally { this._sp = 0; } this.lf[b] = t; }
  // 草船借箭：傘擋下子彈，弓回射
  duoBlock() { const q = this.dB; if (q && this.run.arms[q.b]) this.cast(q.b, q.key, q.c); }
  dusk(on) { this.night = on ? 1 : 0; this.nightT = this.S.cycle || 20; this.A.dusk(on); this.on.dusk?.(on); }
  aim(dt, mx, my, l) {
    const p = this.p, I = this.in; let want = p.aim, k = 9; if (I.aim != null) { want = I.aim; k = 24; p.tgt = null; } else if (this.aimMode === 'move') { if (l > .15) want = Math.atan2(my, mx); k = 14; }
    else { let b = null, bd = 440; for (const e of this.foes) { if (e.dead || e.rise > .3 || e.gone) continue; const d = hyp(e.x - p.x, e.y - p.y) - e.r - (e === p.tgt ? 24 : 0); if (d < bd && this.view(e.x, e.y, 10)) { bd = d; b = e; } } p.tgt = b; if (b) want = Math.atan2(b.y - p.y, b.x - p.x); else if (l > .15) want = Math.atan2(my, mx); }
    p.aim += clamp(angDiff(p.aim, want), -k * dt, k * dt); if (p.aim > Math.PI) p.aim -= TAU; if (p.aim < -Math.PI) p.aim += TAU;
  }
  status(e, dt) {
    e.t += dt; if (e.rise > 0) e.rise -= dt; if (e.fl > 0) e.fl -= dt; if (e.hb > 0) e.hb -= dt; if (e.slowT > 0) e.slowT -= dt; if (e.vuln > 0) e.vuln -= dt; if (e.imm > 0) e.imm -= dt; if (e.root > 0) e.root -= dt; if (e.tag > 0) e.tag -= dt; if (e.ice > 0) e.ice -= dt; if (e.markT > 0 && (e.markT -= dt) <= 0) e.mark = -1; if (e.buff > 0) e.buff -= dt; if (e.lift > 0) e.lift -= dt; if (e.sink > 0) e.sink -= dt; if (e.bind > 0) e.bind -= dt; if (e.tug) { const q = e.tug, k = Math.min(1, dt / Math.max(q.t, dt)); e.x += (q.x + (e.sd - .5) * 30 - e.x) * k * .9; e.y += (q.y + (e.sd * 7 % 1 - .5) * 30 - e.y) * k * .9; if ((q.t -= dt) <= 0) e.tug = null; } if (e.affix === 'yu' && e.hp < e.mhp) e.hp = Math.min(e.mhp, e.hp + e.mhp * .02 * dt);
    if (e.shot) flung(this, e, dt); if (e.para && !e.dead) gnaw(this, e, dt); if (e.dead) return;
    if (e.burn) { const b = e.burn; b.acc += dt; if (b.acc >= .5) { b.acc -= .5; b.n--; this.hit(e, b.d, b.src, { el: HUO, tick: 1, soft: 1, nocrit: 1 }); } if (b.n <= 0) e.burn = null; }
  }
  zoneStep(dt) {
    const p = this.p; for (const z of this.zones) {
      z.t += dt; if (z.t < (z.wait || 0)) continue; z.acc += dt; if (z.foe) { if (z.chase) { const a = Math.atan2(p.y - z.y, p.x - z.x); z.x += Math.cos(a) * z.chase * dt; z.y += Math.sin(a) * z.chase * dt; } if (hyp(p.x - z.x, p.y - z.y) < z.r + 4 && z.t < z.dur - .15) { if (z.slow) p.slow = .2; if (z.acc >= z.tick) { if (this.hurt(z.dmg, null, null, z.by)) z.acc = 0; } } continue; }
      if (z.P) { this.trackStep(z, dt); continue; }
      if (z.clear) this.shearIn(z.x, z.y, z.r); if (z.vx) { z.x += z.vx * dt; z.y += z.vy * dt; } if (z.pull) this.near(z.x, z.y, z.r * 1.15, (e, dx, dy) => { if (!e.boss && !e.noKb) { const d = hyp(dx, dy) || 1, v = Math.min(d / dt, z.pull > 1 ? z.pull : 56) * dt; e.x -= dx / d * v; e.y -= dy / d * v; } });
      if (z.acc >= z.tick) { z.acc -= z.tick; let n = 0; this.near(z.x, z.y, z.r, e => { if (z.slow) this.slow(e, z.slow, z.tick + .15); if (z.sink) e.sink = z.tick + .1; if (z.dmg) this.hit(e, z.dmg, z.src, { el: z.el, tick: 1, mark: z.mark, soft: z.soft }); z.on?.(e); n++; }); if (n && z.sip) this.heal(z.sip * z.tick, 1); }
      // 洗墨硯：漣漪與墨龍
      if (z.rip && (z.rt = (z.rt || 0) + dt) >= z.ri && z.t < z.dur - .2) { z.rt -= z.ri; this.fx.push({ k: 'ripple', x: z.x, y: z.y, r0: z.r * .5, r: z.r * 1.6, t: 0, T: .55, sd: this.rng.f() }); this.R.push(z.x, z.y, z.r * 1.6, 0, 0, 200); this.near(z.x, z.y, z.r * 1.6, e => this.hit(e, z.rip, z.src, { el: z.el, kb: 40, ox: z.x, oy: z.y })); }
      if (z.end && !z.fin && z.t > z.dur - .5) { z.fin = 1; const { x, y, r, end, src, el } = z; this.fx.push({ k: 'inkdragon', x, y, r, t: 0, T: 1.05, sd: this.rng.f() }); this.A.roar2(); this.later(.24, () => { this.R.shake(8); this.R.shock(x, y, 1.3); blast(this, x, y, r * 1.6, end, src, el, { kb: 240, stun: .4, spk: .7, T: .7 }); }); }
      if (z.done && z.t >= z.dur) { z.done(z); z.done = null; }
    }
    this.zones = this.zones.filter(z => z.t < z.dur);
  }
  // 一條燃燒的路：每個點各自記時間，時間到就從尾巴開始熄滅
  trackStep(z, dt) {
    const P = z.P, M = z.tm ||= [0]; z.age = (z.age || 0) + dt; z.t = .5; if (z.live) { const q = z.live, y = q.y + 8, n = P.length; if (q.gone) z.live = null; else if (hyp(P[n - 2] - q.x, P[n - 1] - y) > 24) { P.push(q.x, y); M.push(z.age); } } while (M.length && z.age - M[0] > z.dur) { M.shift(); P.splice(0, 2); } if (!z.live && M.length < 2) { z.t = z.dur; return; }
    if (z.acc >= z.tick) { z.acc -= z.tick; const S = new Set(); for (let i = 1; i < M.length; i++) { const x = P[i * 2 - 2], y = P[i * 2 - 1], dx = P[i * 2] - x, dy = P[i * 2 + 1] - y; this.beam(x, y, Math.atan2(dy, dx), hyp(dx, dy), z.hw, e => { const T = e.host || e; if (S.has(T)) return; S.add(T); this.hit(e, z.dmg, z.src, { el: z.el, tick: 1 }); }); } }
  }
  // 敵人的預警：紅色區域填滿的瞬間才會出手
  teleStep(dt) { for (let i = this.tele.length - 1; i >= 0; i--) { const q = this.tele[i]; q.t += dt; if (q.who?.dead || (q.who?.stun > 0 && !q.who.boss)) { this.tele.splice(i, 1); continue; } if (q.who && q.stick) { q.x = q.who.x; q.y = q.who.y; } if (q.t >= q.T) { this.tele.splice(i, 1); q.fn?.(q); } } }
  inTele(q) { const p = this.p, dx = p.x - q.x, dy = p.y - q.y, d = hyp(dx, dy); if (q.k === 'circ') return d < q.r + 4; if (q.k === 'cone') return d < q.r1 + 5 && d > (q.r0 || 0) - 5 && Math.abs(angDiff(q.a, Math.atan2(dy, dx))) < q.H + .06; const c = Math.cos(q.a), s = Math.sin(q.a), u = dx * c + dy * s, v = Math.abs(-dx * s + dy * c); return u > -5 && u < q.len + 5 && v < q.hw + 5; }
  // 首領的敵彈每三枚就有一枚是重彈：大一圈、帶著環，只有紙傘、清心鈴和輕功擋得住
  ball(x, y, a, spd, dmg, o = {}) { const hv = BOSSES[o.by] && !o.hard && !o.axe && (this.hvc = ((this.hvc || 0) + 1) % 3) === 0; this.balls.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, dmg, t: 0, life: o.life || 5, by: o.by, ...o, r: (o.r || 5) * (hv ? 1.35 : 1), heavy: hv ? 1 : 0 }); }
  // 一輪要放幾枚：跟著設定裡的「敵彈數量」增減
  nb(n) { return Math.max(1, Math.round(n * this.bd)); }
  // 小怪能不能出手：場上的敵彈有上限，而且不會好幾隻同時開火
  room(k = 1) { return this.balls.length < (this.S.balls || 9) * this.bd * k; }
  shoot() { if (!this.room() || this.t - this.lastB < .5 / this.bd) return false; this.lastB = this.t; return true; }
  ballStep(dt) {
    const p = this.p, py = p.y - 6, bell = this.bf.bell > 0 ? ITEMS.bell.r : 0, hold = this.bf.seal > 0, k = dt * this.bv; let n = 0;
    for (const b of this.balls) {
      if (b.gone) continue; const d0 = hyp(b.x - p.x, b.y - py); if (bell && d0 < bell && this.shear(b, 1)) { n++; continue; } if (p.dash > 0 && d0 < 28 && this.shear(b, 1)) { n++; continue; } if (hold && !b.hard) continue;
      b.t += k; if (b.home && b.t < b.home) { const a = Math.atan2(p.y - b.y, p.x - b.x), v = hyp(b.vx, b.vy), c = Math.atan2(b.vy, b.vx), n = c + clamp(angDiff(c, a), -1.9 * k, 1.9 * k); b.vx = Math.cos(n) * v; b.vy = Math.sin(n) * v; } if (b.wait > 0) { b.wait -= k; continue; } b.x += b.vx * k; b.y += b.vy * k;
      if (hyp(b.x - p.x, b.y - py) < (b.tide ? b.r + 7 : b.r * .8 + HERO.hb) && this.hurt(b.dmg, null, null, b.by)) { b.gone = 1; if (b.slow) p.slow = 1.2; } if (this.inside(b.x, b.y, -30).out) b.gone = 1;
      // 竹子擋得住敵彈
      if (!b.gone && !b.hard && !b.heavy) for (const q of this.bams) if (q.t < q.dur && q.cut > 0 && Math.abs(b.x - q.x) < 9 + b.r && Math.abs(b.y - q.y + 14) < 24) { if (this.shear(b)) { n++; if (--q.cut <= 0) q.t = Math.max(q.t, q.dur - .25); } break; }
    }
    if (n) this.sheared(n); this.balls = this.balls.filter(b => !b.gone && b.t < b.life);
  }
  // 斬落一枚敵彈：碎成墨花，每三枚有一枚化成墨滴飛回身上。hard 是斬不掉的（刑天的斧）
  shear(b, strong) { if (b.gone || b.hard || b.heavy && !strong) return 0; b.gone = 1; this.run.cut = (this.run.cut || 0) + 1; this.fx.push({ k: 'shred', x: b.x, y: b.y, a: Math.atan2(b.vy, b.vx), t: 0, T: .32, sd: this.rng.f() }); if (++this.cutC % 3 === 0) this.gems.push({ k: 'xp', x: b.x, y: b.y, vx: 0, vy: 0, t: .3, v: 1, mag: .01 }); return 1; }
  sheared(n) { this.A.cut(n); this.on.cut?.(n); if (n > 3) this.say(this.p.x, this.p.y - 58, '斬彈 ×' + n, [.14, .32, .52], 0); }
  // 斬落一個範圍裡的敵彈。ok 用來判斷形狀，fn 對每一枚做事。
  // bud 是這一招還剩幾枚可以斬（{ n: 2 }）；沒給 bud 的是紙傘和道具：不限數量，重彈也擋得下
  shearIn(x, y, r, bud, ok, fn) { if (bud && bud.n <= 0) return 0; let n = 0; for (const b of this.balls) if (!b.gone && !b.hard && hyp(b.x - x, b.y - y) < r + b.r && (!ok || ok(b)) && this.shear(b, !bud)) { n++; fn?.(b); if (bud && --bud.n <= 0) break; } if (n) this.sheared(n); return n; }
  shearBeam(x, y, a, len, w, bud) { const c = Math.cos(a), s = Math.sin(a); return this.shearIn(x + c * len / 2, y + s * len / 2, len / 2 + w, bud, b => { const dx = b.x - x, dy = b.y - y, u = dx * c + dy * s; return u > -8 && u < len + 8 && Math.abs(-dx * s + dy * c) < w + b.r; }); }
  // 自動輕功：再一下子就要被打中、而且輕功好了，就往空的那一側閃
  dodge() {
    const p = this.p; if (p.dcd > 0 || p.dash > 0 || p.inv > 0 || this.guard > 0 || this.bf.seal > 0 || (this.mode !== 'wave' && this.mode !== 'boss')) return; let a = null;
    for (const b of this.balls) { if (b.gone || b.wait > 0) continue; const dx = b.x - p.x, dy = b.y - p.y + 6, vx = b.vx * this.bv - p.vx, vy = b.vy * this.bv - p.vy, v2 = vx * vx + vy * vy; if (v2 < 9) continue; const t = -(dx * vx + dy * vy) / v2; if (t > 0 && t < .18 && hyp(dx + vx * t, dy + vy * t) < b.r * .8 + HERO.hb + 2.5) { a = Math.atan2(vy, vx) + Math.PI / 2; break; } }
    if (a == null) for (const q of this.tele) { const l = q.T - q.t; if (l > 0 && l < .16 && this.inTele(q)) { a = q.k === 'circ' ? Math.atan2(p.y - q.y, p.x - q.x) : q.a + Math.PI / 2; break; } } if (a == null) return;
    const D = HERO.dashD, bad = q => { const x = p.x + Math.cos(q) * D, y = p.y + Math.sin(q) * D; let s = this.inside(x, y, 20).out ? 9 : 0; for (const b of this.balls) if (hyp(b.x - x, b.y - y) < 46) s += 2; for (const e of this.foes) if (!e.dead && hyp(e.x - x, e.y - y) < e.r + 30) s += 3; return s; }; this.dashGo(bad(a) <= bad(a + Math.PI) ? a : a + Math.PI); this.on.dodge?.();
  }
  gemStep(dt) {
    const p = this.p, pr = HERO.pick * this.m.pick, all = this.mode === 'clear' && this.clearT > .5; if (this.mode === 'over') return; for (const g of this.gems) {
      g.t += dt; if (g.vx) { g.x += g.vx * dt; g.y += g.vy * dt; g.vx *= Math.exp(-5 * dt); g.vy *= Math.exp(-5 * dt); } const dx = p.x - g.x, dy = p.y - 6 - g.y, d = hyp(dx, dy); if (!g.mag && g.t > .25 && (d < (g.k === 'chest' || g.k === 'item' ? 32 : pr) || all && (g.k !== 'item' || g.id === 'peach' || g.id === 'gold' || g.id === 'ink'))) g.mag = .01; if (g.mag) { g.mag += dt; const v = Math.min(d / dt, 120 + g.mag * 900); g.x += dx / (d || 1) * v * dt; g.y += dy / (d || 1) * v * dt; if (d < 14) { g.gone = 1; if (g.k === 'xp') { this.gainXp(g.v); this.A.pick(); } else if (g.k === 'coin') { this.cf = (this.cf || 0) + g.v * this.m.gold; const n = Math.floor(this.cf); this.cf -= n; this.run.coin += n; this.A.coin(); } else if (g.k === 'item') this.use(g.id); else { this.run.picks++; this.chests = (this.chests || 0) + 1; this.A.chest(); } } }
    } this.gems = this.gems.filter(g => !g.gone);
  }

  /* ---------- 道具與墨罈 ---------- */
  // 抽一個道具：血少時多給仙桃；這一卷沒什麼敵彈時少給清心鈴；首領戰不太需要磁石
  roll() { const u = this.p.hp / this.m.hp, B = this.mode === 'boss', L = ITEM_IDS.map(k => [k, ITEMS[k].w * (k === 'peach' ? (u > .85 ? .3 : u < .4 ? 2.2 : 1) * (this.run.terms?.tao ? 1.8 : 1) : k === 'bell' ? this.balls.length > 3 ? 1.4 : this.S.balls > 8 || B ? 1 : .35 : k === 'lode' && B ? .15 : k === 'guard' && this.guard > 0 ? .3 : 1)]); let s = 0; for (const q of L) s += q[1]; let x = this.rng.f() * s; for (const q of L) if ((x -= q[1]) <= 0) return q[0]; return 'peach'; }
  drop(id, x, y) { const L = this.gems.filter(g => g.k === 'item'); if (L.length > 9) L[0].gone = 1; const a = this.rng.r(0, TAU), w = this.inside(x, y, 24); this.gems.push({ k: 'item', id, x: w.x, y: w.y, vx: Math.cos(a) * 60, vy: Math.sin(a) * 60, t: 0, v: 0 }); }
  putJar() {
    const p = this.p, S = this.S, B = this.mode === 'boss'; for (let i = 0; i < 16; i++) { const a = this.rng.r(0, TAU), d = B ? this.rng.r(130, 260) : this.rng.r(190, 420), x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d; if (this.inside(x, y, 44).out || this.rocks.some(o => o.r && hyp(o.x - x, o.y - y) < o.r + 26) || this.jars.some(j => !j.dead && hyp(j.x - x, j.y - y) < 130)) continue; this.jars.push({ jar: 1, noKb: 1, m: 9, x, y, r: 15, t: 0, sd: this.rng.f() }); return; }
  }
  smash(j) { if (j.dead) return; j.dead = 1; this.fx.push({ k: 'shards', x: j.x, y: j.y, t: 0, T: .6, sd: j.sd }); this.A.jar(); this.R.ink(j.x, j.y, 34, .9); this.R.push(j.x, j.y, 60, 0, 0, 200); this.R.stamp(R => R.blot(j.x, j.y, 17, [.12, .11, .13], .4, { seed: j.sd, wash: .5, rough: .8 })); this.drop(this.roll(), j.x, j.y); this.jarT = this.rng.r(13, 18); this.on.jar?.(); }
  // 撿到之後
  use(id) {
    const I = ITEMS[id], p = this.p; this.run.items = (this.run.items || 0) + 1; this.A.item(id); this.fx.push({ k: 'got', x: p.x, y: p.y - 10, id, t: 0, T: .55 }); if (I.dur && id !== 'doll') this.bf[id] = I.dur; if (I.heal) this.heal(I.heal * this.m.peach); if (I.coin) this.run.coin += Math.round(I.coin * this.m.gold); if (I.hits) this.guard = I.hits;
    if (id === 'lode') { for (const g of this.gems) if (g.k === 'xp' || g.k === 'coin') g.mag ||= .01; this.R.push(p.x, p.y, 260, 0, 0, -320); }
    else if (id === 'seal') { for (const e of this.foes) if (!e.boss && !e.dead) e.stun = e.tag = I.dur; this.fx.push({ k: 'hush', x: p.x, y: p.y, r: 460, t: 0, T: .7 }); }
    else if (id === 'bomb') { const x = p.x, y = p.y; this.fx.push({ k: 'quake', x, y, r: I.r, t: 0, T: .9, sd: this.rng.f() }); this.R.flash([1, .82, .5], .4, 5); this.R.shake(13); this.R.shock(x, y, 2); this.R.push(x, y, 300, 0, 0, 640); for (let i = 0; i < 8; i++) this.R.ink(x + Math.cos(i * .785) * 150, y + Math.sin(i * .785) * 150, 60, .6, EL[HUO].c); this.shearIn(x, y, I.r); this.near(x, y, I.r, e => this.hit(e, this.pw * I.k, 'item', { nocrit: 1, kb: 320, mark: 0, ox: x, oy: y })); this.hs = .08; }
    else if (id === 'bell') { let n = 0; for (const b of this.balls) if (this.view(b.x, b.y, 30)) n += this.shear(b, 1); if (n) this.sheared(n); this.fx.push({ k: 'hush', x: p.x, y: p.y, r: 420, t: 0, T: .7, bell: 1 }); }
    else if (id === 'doll') { const a = p.aim + Math.PI, w = this.inside(p.x + Math.cos(a) * 40, p.y + Math.sin(a) * 40, 20); this.doll = { x: w.x, y: w.y, vx: 0, vy: 0, t: 0, T: I.dur, sd: this.rng.f() }; }
    this.on.item?.(id);
  }
  itemStep(dt) {
    const p = this.p, on = this.mode === 'wave' || this.mode === 'boss'; if (!on) return; this.itT += dt; for (const k in this.bf) if (this.bf[k] > 0 && (this.bf[k] -= dt) <= 0) { this.bf[k] = 0; this.on.fade?.(k); }
    const D = this.doll; if (D) { D.t += dt; if (D.t >= D.T) { const I = ITEMS.doll, { x, y } = D; this.doll = null; this.fx.push({ k: 'confetti', x, y, r: I.r, t: 0, T: .9, sd: D.sd }); this.R.shake(6); this.R.shock(x, y, 1); this.R.push(x, y, I.r * 1.3, 0, 0, 380); this.A.boom(90); this.shearIn(x, y, I.r); this.near(x, y, I.r, e => this.hit(e, this.pw * I.k, 'item', { nocrit: 1, kb: 260, mark: 0, ox: x, oy: y })); } }
    for (const j of this.jars) if (!j.dead) { j.t += dt; const d = hyp(j.x - p.x, j.y - p.y); if (d < 25) this.smash(j); else if (d > 820) j.dead = 2; } this.jars = this.jars.filter(j => !j.dead);
    if (!this.train && this.jars.length < 3 && (this.jarT -= dt) <= 0) { this.jarT = this.rng.r(13, 18); this.putJar(); }
  }
}
