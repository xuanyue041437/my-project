// 聲音：全部即時合成。撥弦用 Karplus–Strong，鐘磬是不和諧泛音的疊加，其他都是濾過的噪音。
import { clamp, lerp } from './util.js';
const SR = 32000, mtof = m => 440 * Math.pow(2, (m - 69) / 12);

/* ---------- 預先算好的波形 ---------- */
function pluck(midi, dur = 2.4, bright = .5) {
  // 環形緩衝的長度取整數，剩下的小數用內插補足，音才會準；.38 是低通濾波造成的延遲
  const f = mtof(midi), n = Math.floor(SR * dur), out = new Float32Array(n), want = SR / f - .38, L = Math.ceil(want), fr = L - want, d = new Float32Array(L); let s = 1234567 + midi * 77, lp = 0;
  const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x3fffffff) - 1; for (let i = 0; i < L; i++) { lp += (rnd() - lp) * (.22 + bright * .5); d[i] = lp; }
  let m = 0; for (const v of d) m += v; m /= L; for (let i = 0; i < L; i++) d[i] -= m;
  let p = 0, y1 = 0, b1 = 0, b2 = 0; const loss = Math.pow(.001, 1 / (f * dur * 1.05));
  for (let i = 0; i < n; i++) { const a = d[p], q = d[(p + 1) % L], v = a + (q - a) * fr, w = (v * .62 + y1 * .38) * loss; y1 = v; d[p] = w; p = (p + 1) % L; b1 += (v - b1) * .12; b2 += (b1 - b2) * .12; out[i] = v * .8 + b2 * .9; }
  return norm(fadeOut(out, .2), .9);
}
function bell(midi, dur, parts) {
  const f = mtof(midi), n = Math.floor(SR * dur), out = new Float32Array(n);
  for (const [r, a, k] of parts) { const w = 2 * Math.PI * f * r / SR, dc = Math.exp(-k / SR); let e = a; for (let i = 0; i < n; i++) { out[i] += Math.sin(w * i) * e; e *= dc; } }
  for (let i = 0; i < 60; i++) out[i] *= i / 60; return norm(fadeOut(out, .3), .9);
}
function drum(f0, f1, dur, noise) { const n = Math.floor(SR * dur), out = new Float32Array(n); let ph = 0, lp = 0; for (let i = 0; i < n; i++) { const t = i / SR, f = f1 + (f0 - f1) * Math.exp(-t * 22); ph += 2 * Math.PI * f / SR; lp += ((Math.random() * 2 - 1) - lp) * .25; out[i] = Math.sin(ph) * Math.exp(-t * 6.2 / dur) + lp * noise * Math.exp(-t * 42); } for (let i = 0; i < 24; i++) out[i] *= i / 24; return norm(fadeOut(out, .1), .95); }
function wood(f, dur) { const n = Math.floor(SR * dur), out = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / SR; out[i] = Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 46) + .5 * Math.sin(2 * Math.PI * f * 1.53 * t) * Math.exp(-t * 70) + (Math.random() - .5) * .3 * Math.exp(-t * 400); } return norm(out, .9); }
function pink(dur) { const n = Math.floor(SR * dur), o = new Float32Array(n); let a = 0, b = 0, c = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; a = .997 * a + .029 * w; b = .985 * b + .032 * w; c = .95 * c + .048 * w; o[i] = a + b + c + w * .05; } const x = Math.floor(SR * .2); for (let i = 0; i < x; i++) { const k = i / x; o[i] = o[i] * k + o[n - x + i] * (1 - k); } return norm(o.subarray(0, n - x), .9); }
// 每個八度能量相同的噪音，風聲、刀聲都從這裡濾出來
function hiss(dur) { const n = Math.floor(SR * dur), o = new Float32Array(n); let a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; a = .99886 * a + w * .0555179; b = .99332 * b + w * .0750759; c = .969 * c + w * .153852; d = .8665 * d + w * .3104856; e = .55 * e + w * .5329522; f = -.7616 * f - w * .016898; o[i] = a + b + c + d + e + f + g + w * .5362; g = w * .115926; } const x = Math.floor(SR * .2); for (let i = 0; i < x; i++) { const k = i / x; o[i] = o[i] * k + o[n - x + i] * (1 - k); } return norm(o.subarray(0, n - x), .9); }
function fadeOut(a, s) { const n = Math.floor(SR * s), L = a.length; for (let i = 0; i < n && i < L; i++) a[L - 1 - i] *= i / n; return a; }
function norm(a, p) { let m = 0; for (const v of a) m = Math.max(m, Math.abs(v)); if (m > 0) for (let i = 0; i < a.length; i++) a[i] *= p / m; return a; }

const ZHONG = [[.5, .35, 1.5], [1, 1, 1.1], [1.19, .5, 1.6], [2, .55, 2], [2.52, .32, 2.8], [3.01, .22, 3.6], [4.1, .14, 5.5], [5.43, .08, 8]];
const QING = [[1, 1, 2.4], [2.76, .42, 4.2], [5.4, .22, 8], [8.93, .08, 14]];
let bank = null;
export function makeBank() { // 開場前先算好，避免第一聲延遲
  if (bank) return bank; const P = [38, 45, 52, 59, 66, 73, 80];
  return bank = { pluck: P.map(m => [m, pluck(m, m < 50 ? 3.2 : m < 65 ? 2.4 : 1.7, m < 50 ? .35 : .55)]), zhong: [[50, bell(50, 4.2, ZHONG)], [62, bell(62, 3.6, ZHONG)]], qing: [[74, bell(74, 2.4, QING)], [86, bell(86, 1.8, QING)]], drum: drum(150, 52, .75, .5), big: drum(98, 34, 1.5, .8), tap: drum(260, 150, .16, .9), wood: wood(620, .16), tick: wood(1750, .05), noise: pink(3.2), hiss: hiss(2.6) };
}


// 五聲音階的不同調式；每一幅畫一首曲子
const MO = { yu: [0, 3, 5, 7, 10], shang: [0, 2, 5, 7, 10], gong: [0, 2, 4, 7, 9], zhi: [0, 2, 5, 7, 9], jue: [0, 3, 5, 8, 10] };
const _ = -1;
const SONGS = [
  { bpm: 104, sc: MO.gong, root: 50, bass: [0, _, _, 0, _, _, 3, _], arp: [0, 2, 3, 2, 4, 3, 2, 3], dr: 'x...x..xx...x.x.', tp: '..x...x...x...xx', wd: '....x.......x...', lead: 'str', a: [5, _, 7, _, 8, _, 7, 5, 6, _, _, _, 5, _, 3, _, 2, _, 3, _, 5, _, 6, 5, 3, _, _, _, _, _, _, _], b: [8, _, 7, 8, 10, _, 8, _, 7, _, 5, 7, 6, _, _, _, 5, _, 6, 5, 3, _, 2, _, 5, _, _, _, _, _, _, _] },
  { bpm: 116, sc: MO.yu, root: 52, bass: [0, 0, _, 0, _, 2, 3, _], arp: [0, 3, 2, 3, 5, 3, 2, 1], dr: 'x..x..x.x..x.x..', tp: 'x.x.x.x.x.x.x.xx', wd: '..x..x....x..x..', lead: 'str', a: [5, 5, _, 6, 7, _, 5, _, 8, _, 7, 6, 5, _, _, _, 3, 3, _, 5, 6, _, 5, _, 3, _, 2, _, 0, _, _, _], b: [10, _, 8, _, 7, 8, 7, _, 5, _, 6, 5, 3, _, _, _, 5, _, 3, _, 2, 3, 5, _, 0, _, _, _, _, _, _, _] },
  { bpm: 96, sc: MO.shang, root: 47, bass: [0, _, _, _, 0, _, 2, _], arp: [0, 3, 5, 3, 7, 5, 3, 2], dr: 'x.......x..x....', tp: '....x.x.....x.x.', wd: '........x.......', lead: 'xiao', a: [5, _, _, _, 7, _, 8, _, 7, _, _, _, 5, _, _, _, 3, _, _, _, 5, _, 6, _, 5, _, _, _, _, _, _, _], b: [8, _, _, 7, 10, _, _, _, 8, _, 7, _, 5, _, _, _, 6, _, _, 5, 3, _, _, _, 5, _, _, _, _, _, _, _] },
  { bpm: 122, sc: MO.jue, root: 50, bass: [0, 0, 0, _, 0, 0, 3, 2], arp: [0, 0, 3, 0, 5, 3, 0, 2], dr: 'x.xxx.x.x.xxx.xx', tp: 'xxxxxxxxxxxxxxxx', wd: '....x.......x..x', lead: 'str', a: [5, _, 5, 6, 5, _, 3, _, 5, _, 7, _, 8, _, _, _, 8, _, 7, 8, 6, _, 5, _, 3, _, 2, _, 5, _, _, _], b: [10, _, 10, 11, 10, _, 8, _, 7, _, 8, _, 5, _, _, _, 3, _, 5, 3, 2, _, 0, _, 5, _, _, _, _, _, _, _] },
  { bpm: 88, sc: [0, 1, 5, 6, 10], root: 45, bass: [0, _, 0, _, _, 1, _, _], arp: [0, 1, 3, 1, 5, 3, 1, 0], dr: 'x.....x.x.....xx', tp: '..x...x...x...x.', wd: '...x......x..x..', lead: 'xiao', a: [5, _, _, 6, 5, _, _, _, 3, _, _, _, 1, _, _, _, 5, _, 6, _, 8, _, _, _, 6, _, 5, _, _, _, _, _], b: [8, _, _, _, 10, _, 8, _, 6, _, _, _, 5, _, _, _, 3, _, 5, _, 1, _, _, _, 0, _, _, _, _, _, _, _] },
  { bpm: 126, sc: MO.yu, root: 45, bass: [0, _, 0, 0, _, 0, 4, 3], arp: [0, 3, 5, 7, 5, 3, 2, 3], dr: 'x..xx.x.x..xx.xx', tp: 'x.xxx.xxx.xxx.xx', wd: '..x...x...x...x.', lead: 'str', a: [5, _, 7, 8, 10, _, 8, _, 7, _, 8, 7, 5, _, _, _, 6, _, 7, 6, 5, _, 3, _, 2, _, 3, _, 5, _, _, _], b: [10, _, 12, _, 11, _, 10, 8, 7, _, _, _, 8, _, 10, _, 8, _, 7, _, 5, _, 6, 5, 3, _, 2, _, 0, _, _, _] },
  { bpm: 118, sc: MO.gong, root: 53, bass: [0, _, 3, _, 0, _, 3, 2], arp: [0, 3, 5, 3, 4, 3, 5, 3], dr: 'x..x..x.x..x..x.', tp: 'x.xx.xx.x.xx.xx.', wd: '..x..x....x..x.x', lead: 'str', a: [7, _, 8, 7, 5, _, 3, _, 5, _, 6, 5, 3, _, 2, _, 3, _, 5, 6, 7, _, 8, _, 7, 6, 5, _, 5, _, _, _], b: [10, _, 8, 10, 12, _, 10, _, 8, _, 7, 8, 5, _, _, _, 6, _, 8, 7, 5, _, 3, _, 2, 3, 5, _, 5, _, _, _] },
  { bpm: 100, sc: MO.yu, root: 43, bass: [0, _, 0, _, 0, 0, _, 2], arp: [0, 2, 0, 3, 0, 2, 0, 5], dr: 'x.x...x.x.x..xx.', tp: '....x..x....x..x', wd: 'x.......x.......', lead: 'str', a: [5, _, _, 5, 6, _, 5, _, 3, _, _, _, 2, _, 3, _, 5, _, _, 7, 6, _, 5, _, 3, _, 2, _, 0, _, _, _], b: [8, _, _, 8, 7, _, 8, _, 10, _, _, _, 8, _, 7, _, 6, _, 5, _, 3, _, 5, _, 2, _, _, _, 0, _, _, _] },
  { bpm: 92, sc: MO.gong, root: 52, bass: [0, _, _, 2, _, _, 3, _], arp: [0, 2, 4, 5, 7, 5, 4, 2], dr: 'x.......x.....x.', tp: '..x...x...x...x.', wd: '............x...', lead: 'xiao', a: [7, _, _, _, 9, _, 10, _, 9, _, 7, _, 5, _, _, _, 6, _, _, 7, 5, _, 4, _, 5, _, _, _, _, _, _, _], b: [10, _, _, 9, 12, _, _, _, 10, _, 9, _, 7, _, _, _, 9, _, _, 7, 6, _, 5, _, 7, _, _, _, _, _, _, _] },
  { bpm: 128, sc: MO.jue, root: 47, bass: [0, 0, _, 0, 2, _, 3, _], arp: [0, 5, 3, 5, 0, 5, 3, 7], dr: 'xx.x..x.xx.x.xx.', tp: 'x.x.xxx.x.x.xxxx', wd: '...x...x...x..x.', lead: 'str', a: [5, _, 6, _, 8, _, _, 7, 6, _, 5, _, 3, _, _, _, 5, _, 6, 8, 10, _, 8, _, 6, _, 8, _, 5, _, _, _], b: [10, _, _, 11, 10, _, 8, _, 10, _, 8, 6, 5, _, _, _, 3, _, 5, _, 6, _, 8, _, 6, 5, 3, _, 5, _, _, _] },
  { bpm: 108, sc: MO.jue, root: 45, bass: [0, _, _, 0, _, 0, 2, _], arp: [0, 3, 2, 3, 0, 3, 5, 3], dr: 'x..x...xx..x..x.', tp: '.x..x.x..x..x.xx', wd: '....x..x....x...', lead: 'xiao', a: [5, _, _, 3, 5, _, 6, _, 5, _, 3, _, 2, _, _, _, 3, _, _, 5, 6, _, 8, _, 6, _, 5, _, 3, _, _, _], b: [8, _, _, 6, 8, _, 10, _, 8, _, 6, _, 5, _, _, _, 6, _, 5, _, 3, _, 2, _, 0, _, _, _, _, _, _, _] },
];
// 每張地圖五波各用一首：[曲子, 移調, 快慢]。首領一上場，同一首會變快，樂器全部進來
const TUNE = {
  qingqiu: [[0, 0, 1], [6, -3, 1], [1, 0, 1], [10, 2, 1.04], [3, 0, 1]],
  tianshan: [[8, 0, 1], [6, 0, 1], [1, 3, 1.02], [9, -2, 1], [5, 2, 1]],
  beihai: [[2, 0, 1], [10, 0, 1], [4, 2, 1.08], [7, 2, 1.08], [5, 0, 1]],
  donghai: [[2, 3, 1.08], [0, 3, 1.05], [6, 2, 1.02], [1, -2, 1.04], [9, 0, 1]],
  zhongshan: [[10, -2, 1], [8, -3, 1.08], [4, 0, 1.06], [3, -2, 1], [9, 2, 1]],
  dahuang: [[7, 0, 1], [4, 3, 1.12], [1, -4, 1.05], [3, 2, 1.02], [5, -2, 1.03]],
};
const TITLE = [0, _, _, _, 3, _, 5, _, 4, _, _, _, 3, _, 2, _, 0, _, _, _, 2, _, 3, _, _, _, _, _, _, _, _, _, 5, _, _, _, 7, _, 8, _, 7, _, _, _, 5, _, 3, _, 4, _, 3, _, 2, _, _, _, 0, _, _, _, _, _, _, _];

export class Sound {
  constructor() { this.ctx = null; this.music = .7; this.sfx = .9; this.st = 0; this.mode = 'off'; this.gates = {}; this.step = 0; this.next = 0; this.inten = 0; this.root = 50; this.sc = MO.gong; }
  unlock() {
    if (this.ctx) { if (this.ctx.state !== 'running' && !this.sus) this.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; try { this.ctx = new AC({ latencyHint: 'interactive' }); } catch { return; } const c = this.ctx, B = makeBank(), buf = a => { const b = c.createBuffer(1, a.length, SR); b.copyToChannel(a, 0); return b; };
    this.b = {}; for (const k in B) this.b[k] = Array.isArray(B[k]) ? B[k].map(([m, a]) => [m, buf(a)]) : buf(B[k]);
    const cmp = c.createDynamicsCompressor(); cmp.threshold.value = -17; cmp.ratio.value = 7; cmp.attack.value = .004; cmp.release.value = .16; const out = c.createGain(); out.gain.value = .84; cmp.connect(out).connect(c.destination); this.mLP = c.createBiquadFilter(); this.mLP.type = 'lowpass'; this.mLP.frequency.value = 9000; this.mG = c.createGain(); this.mLP.connect(this.mG).connect(cmp); this.sG = c.createGain(); this.sG.connect(cmp);
    const n = Math.floor(c.sampleRate * 2.2), ir = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < n; i++) { const t = i / n; lp += ((Math.random() * 2 - 1) - lp) * lerp(.7, .14, t); d[i] = lp * Math.pow(1 - t, 2.8) * (i < 300 ? i / 300 : 1); } } this.rev = c.createConvolver(); this.rev.buffer = ir; this.rG = c.createGain(); this.rev.connect(this.rG).connect(cmp); this.setVol(this.music, this.sfx);
    this.timer = setInterval(() => this.pump(), 45); if (!this.sus) this.ctx.resume().catch(() => {}); if (this.mode !== 'off') this.next = this.now + .3;
  }
  setVol(m, s) { this.music = m; this.sfx = s; if (this.ctx) { this.mG.gain.value = 1.15 * m; this.sG.gain.value = .8 * s; this.rG.gain.value = .7 * Math.max(m, s); } }
  suspend(v) { this.sus = v; if (this.ctx) v ? this.ctx.suspend().catch(() => {}) : this.ctx.resume().catch(() => {}); }
  gate(k, ms) { const t = performance.now(); if (t - (this.gates[k] || 0) < ms) return false; this.gates[k] = t; return !!this.ctx && this.ctx.state === 'running'; }
  get now() { return this.ctx.currentTime; }
  play(b, o = {}) {
    const c = this.ctx; if (!c || !b) return null; const s = c.createBufferSource(), g = c.createGain(), t = Math.max(o.at || 0, c.currentTime); s.buffer = b; s.playbackRate.value = o.rate || 1; if (o.bend) { s.playbackRate.setValueAtTime((o.rate || 1) * o.bend, t); s.playbackRate.exponentialRampToValueAtTime(o.rate || 1, t + (o.bt || .12)); } g.gain.value = o.g ?? .3; let n = s; if (o.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; n.connect(f); n = f; } if (o.hp) { const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = o.hp; n.connect(f); n = f; } n.connect(g); let e = g; if (o.pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(o.pan, -1, 1); g.connect(p); e = p; } e.connect(o.m ? this.mLP : this.sG); if (o.rev) { const r = c.createGain(); r.gain.value = o.rev; e.connect(r).connect(this.rev); } s.start(t); if (o.dur) { g.gain.setValueAtTime(o.g ?? .3, t + o.dur * .5); g.gain.linearRampToValueAtTime(0, t + o.dur); s.stop(t + o.dur + .02); } return s;
  }
  near(list, m) { let b = list[0]; for (const e of list) if (Math.abs(e[0] - m) < Math.abs(b[0] - m)) b = e; return [b[1], Math.pow(2, (m - b[0]) / 12)]; }
  deg(d) { const o = Math.floor(d / 5), i = ((d % 5) + 5) % 5; return this.root + this.sc[i] + 12 * o; }
  str(m, g, o = {}) { const [b, r] = this.near(this.b.pluck, m); return this.play(b, { rate: r, g, rev: .3, ...o }); }
  zhong(m, g, o = {}) { const [b, r] = this.near(this.b.zhong, m); return this.play(b, { rate: r, g, rev: .55, ...o }); }
  qing(m, g, o = {}) { const [b, r] = this.near(this.b.qing, m); return this.play(b, { rate: r, g, rev: .45, ...o }); }
  xiao(m, at, dur, g = .1) {
    const c = this.ctx, o = c.createOscillator(), o2 = c.createOscillator(), G = c.createGain(), v = c.createOscillator(), vg = c.createGain(), f = mtof(m), n = c.createBufferSource(), nf = c.createBiquadFilter(), ng = c.createGain(); o.type = 'sine'; o2.type = 'triangle'; o.frequency.value = f; o2.frequency.value = f; o.frequency.setValueAtTime(f * .97, at); o.frequency.exponentialRampToValueAtTime(f, at + .08); v.frequency.value = 4.8; vg.gain.setValueAtTime(0, at); vg.gain.linearRampToValueAtTime(f * .011, at + Math.min(.6, dur * .7)); v.connect(vg); vg.connect(o.frequency); vg.connect(o2.frequency); const g2 = c.createGain(); g2.gain.value = .22; o.connect(G); o2.connect(g2).connect(G); n.buffer = this.b.noise; n.loop = true; nf.type = 'bandpass'; nf.frequency.value = f * 2; nf.Q.value = 3; ng.gain.value = .5; n.connect(nf).connect(ng).connect(G);
    G.gain.setValueAtTime(0, at); G.gain.linearRampToValueAtTime(g, at + .08); G.gain.setValueAtTime(g * .86, at + dur * .7); G.gain.linearRampToValueAtTime(0, at + dur); G.connect(this.mLP); const r = c.createGain(); r.gain.value = .5; G.connect(r).connect(this.rev); for (const x of [o, o2, v, n]) { x.start(at); x.stop(at + dur + .05); }
  }
  whoosh(f0, f1, dur, g, q = .9, at = 0) { const c = this.ctx; if (!c) return; const t = c.currentTime + at, n = c.createBufferSource(), f = c.createBiquadFilter(), G = c.createGain(); g *= 3.4; n.buffer = this.b.hiss; n.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur); G.gain.setValueAtTime(0, t); G.gain.linearRampToValueAtTime(g, t + dur * .12); G.gain.exponentialRampToValueAtTime(.0008, t + dur); n.connect(f).connect(G).connect(this.sG); const r = c.createGain(); r.gain.value = .25; G.connect(r).connect(this.rev); n.start(t, Math.random() * 2); n.stop(t + dur + .03); }

  /* ---------- 配樂：波次越後面，樂器越多 ---------- */
  key(id, n = 0) { const [i, up, k] = (TUNE[id] || TUNE.qingqiu)[n % 5], S = SONGS[i]; this.st = i; this.tk = k; this.sc = S.sc; this.root = S.root + up; }
  stage(id, n) { this.key(id, n); this.mode = 'stage'; this.step = 0; this.inten = 0; if (this.ctx) { this.next = this.now + .6; this.mLP.frequency.setTargetAtTime(9000, this.now, .3); this.zhong(this.root, .34); this.play(this.b.big, { g: .42, rev: .5 }); } }
  boss(id, n) { this.key(id, n); this.mode = 'boss'; this.step = 0; if (this.ctx) { this.next = this.now + .9; this.play(this.b.big, { g: .8, rev: .7 }); this.play(this.b.big, { g: .6, rev: .6, at: this.now + .3 }); this.zhong(this.root - 12, .5, { at: this.now + .1 }); } }
  title() { this.sc = MO.yu; this.root = 50; this.mode = 'title'; this.step = 0; if (this.ctx) { this.next = this.now + .8; this.mLP.frequency.setTargetAtTime(9000, this.now, .3); } }
  rest() { this.sc = MO.gong; this.root = 50; this.mode = 'rest'; this.step = 0; if (this.ctx) this.next = this.now + 1; }
  hush() { this.mode = 'hush'; }
  duck(v) { if (this.ctx) this.mLP.frequency.setTargetAtTime(v ? 700 : 9000, this.now, .12); }
  bpm() { return this.mode === 'title' ? 62 : this.mode === 'rest' ? 74 : SONGS[this.st].bpm * (this.tk || 1) * (this.mode === 'boss' ? 1.12 : 1); }
  pump() { if (!this.ctx || this.ctx.state !== 'running' || this.mode === 'off' || this.mode === 'hush') return; const now = this.now; if (this.next < now - .3) this.next = now + .05; while (this.next < now + .16) { this.beat(this.step, this.next); this.step++; this.next += (this.mode === 'title' || this.mode === 'rest' ? 30 : 15) / this.bpm(); } }
  beat(s, t) {
    const R = Math.random, S = (d, g, o) => this.str(this.deg(d), g, { m: 1, at: t + R() * .008, pan: (R() - .5) * .5, ...o }), D = (k, g, o) => this.play(this.b[k], { m: 1, at: t, g, rev: .18, ...o });
    if (this.mode === 'title') { const b = s % 64, q = TITLE[b]; if (q >= 0) S(q + (s % 128 > 63 ? 5 : 0), .3, { bend: b % 8 === 0 ? .943 : 0 }); if (b % 16 === 0) S(-5, .26); if (b % 32 === 24) this.qing(this.deg(10), .05, { m: 1, at: t }); if (b === 0 && s > 60) this.zhong(this.root - 12, .16, { m: 1, at: t }); return; }
    if (this.mode === 'rest') { const b = s % 32, q = SONGS[0].a[b]; if (q >= 0) S(q, .24, { bend: b % 8 === 0 ? .943 : 0 }); if (b % 8 === 0) S(-5 + (b % 16 ? 2 : 0), .2); if (b % 16 === 12) D('wood', .08); return; }
    const X = SONGS[this.st], bo = this.mode === 'boss', L = bo ? 3 : this.inten * 3, b = s % 16, bar = Math.floor(s / 16), h = s >> 1; // 十六分音符
    if (X.dr[b] === 'x' && (L > .35 || b === 0)) D(b === 0 ? 'big' : 'drum', b === 0 ? .34 : bo ? .30 : .22, { rate: b % 8 === 0 ? 1 : 1.12 }); if (X.tp[b] === 'x' && L > .9) D('tap', (bo ? .11 : .075) * (b % 4 === 0 ? 1.3 : 1), { rate: 1.1 + (b % 3) * .06 }); if (X.wd[b] === 'x' && L > .5) D('wood', .10, { rate: b % 2 ? 1.25 : 1 }); if (bo && b % 4 === 2) D('tick', .07);
    if (s % 2 === 0) { const q = X.bass[(h) % 8]; if (q >= 0) S(q - 5, bo ? .30 : .25, { lp: 2200 }); if (L > .6 || h % 2 === 0) S(X.arp[h % 8] + (bar % 4 === 3 ? 1 : 0), .10 + L * .015); }
    if (bar >= 2 || bo) { const m = (Math.floor(bar / 4) % 2 ? X.b : X.a)[(s >> 1) % 32]; if (s % 2 === 0 && m >= 0) { const nx = 30 / this.bpm(); X.lead === 'xiao' ? this.xiao(this.deg(m + 5), t, nx * 2.1, bo ? .12 : .095) : (S(m, .27, { bend: (s >> 1) % 4 === 0 ? .943 : 0 }), bo || L > 2 ? S(m + 5, .11) : 0); if (bo && X.lead !== 'xiao' && (s >> 1) % 8 === 0) this.xiao(this.deg(m + 5), t, nx * 3.4, .05); } }
    if (bar % 4 === 0 && b === 0) this.zhong(this.deg(0) - 12, bo ? .2 : .11, { m: 1, at: t }); if (L > 1.6 && b === 12 && R() < .5) this.qing(this.deg(10 + Math.floor(R() * 3)), .035, { m: 1, at: t });
  }

  /* ---------- 音效 ---------- */
  hit(cr, bl) { if (bl) { if (this.gate('hb', 60)) this.play(this.b.wood, { g: .12, rate: 1.7 }); return; } if (cr) { if (this.gate('hc', 45)) { this.play(this.b.tap, { g: .2, rate: 1.5 }); this.play(this.b.tick, { g: .16, rate: .8 }); } } else if (this.gate('hit', 38)) this.play(this.b.tap, { g: .085, rate: 1.15 + Math.random() * .5 }); }
  kill(big) { if (big) { this.play(this.b.drum, { g: .5, rate: .8, rev: .5 }); this.zhong(this.deg(5), .18); } else if (this.gate('kill', 46)) this.play(this.b.tap, { g: .13, rate: .72 + Math.random() * .2, rev: .12 }); }
  react(ch, el) { if (this.gate('re', 70)) { this.zhong(this.deg([5, 7, 6, 8, 5, 9, 10, 3, 11, 4][el]) + 12, .13); this.str(this.deg([8, 10, 7, 11, 6, 12, 13, 5, 14, 9][el]), .15); if (el === 5) this.play(this.b.tick, { g: .14, rate: .6 }); else if (el === 7) this.whoosh(500, 140, .3, .14, 1.4); } }
  boom(r) { if (this.gate('boom', 60)) { this.play(this.b.big, { g: .3 + Math.min(.3, r / 260), rate: 1.25 - r / 400, rev: .35 }); this.whoosh(900, 90, .45, .16, .6); } }
  popm() { if (this.gate('popm', 34)) { this.play(this.b.tap, { g: .13, rate: .8 + Math.random() * .3 }); this.play(this.b.tick, { g: .07, rate: .5 }); } }
  hurt(f) { if (!this.ctx) return; this.play(this.b.big, { g: .7, rate: 1.35 }); this.str(this.root - 11, .36, { lp: 900 }); this.str(this.root - 10, .28, { lp: 900 }); const t = this.now; this.mLP.frequency.cancelScheduledValues(t); this.mLP.frequency.setTargetAtTime(500, t, .02); this.mLP.frequency.setTargetAtTime(f < .3 ? 2400 : 9000, t + .35, .35); }
  revive() { [0, 3, 5, 8, 10].forEach((d, i) => this.zhong(this.deg(d) + 12, .16, { at: this.now + i * .1 })); this.boom(120); }
  death() { this.mode = 'hush'; this.play(this.b.big, { g: .9, rate: .6, rev: .9 }); [5, 3, 2, 0, -2].forEach((d, i) => this.str(this.deg(d), .24, { at: this.now + .3 + i * .34, lp: 1500 })); }
  elite() { this.play(this.b.big, { g: .5, rate: .9, rev: .6 }); this.zhong(this.root - 5, .26); }
  ring() { for (let i = 0; i < 4; i++) this.play(this.b.drum, { g: .24 + i * .06, rate: 1 + i * .05, at: this.now + i * .13, rev: .3 }); }
  riders() { for (let i = 0; i < 12; i++) this.play(this.b.tap, { g: .10 + i * .012, rate: .75 + (i % 3) * .12, at: this.now + i * .085 }); }
  bossDead() { this.mode = 'hush'; this.play(this.b.big, { g: .9, rate: .7, rev: .9 }); [0, 2, 3, 5, 7, 8, 10].forEach((d, i) => this.str(this.deg(d), .24, { at: this.now + .25 + i * .12 })); this.zhong(this.root, .42, { at: this.now + .2 }); }
  boss2() { this.play(this.b.big, { g: .7, rev: .6 }); this.zhong(this.deg(3), .3); }
  dash() { if (this.gate('dash', 90)) this.whoosh(500, 2300, .24, .2, 1.4); }
  dusk(on) { this.zhong(this.root - 12 + (on ? 0 : 7), .34); this.whoosh(on ? 1600 : 200, on ? 120 : 1700, 1.1, .22, .7); }
  pick() { if (!this.gate('pick', 42)) return; this.pk = performance.now() - (this.pt || 0) < 420 ? (this.pk + 1) % 10 : 0; this.pt = performance.now(); this.qing(this.deg(10 + this.pk), .045); }
  coin() { if (this.gate('coin', 50)) this.qing(this.deg(14), .028, { rate: 2.2 }); }
  chest() { [5, 7, 8, 10, 12].forEach((d, i) => this.str(this.deg(d), .2, { at: this.now + i * .06 })); this.zhong(this.deg(5), .16); }
  // 兵器
  sword(th) { if (!this.gate('sw', 50)) return; this.whoosh(th ? 1500 : 2300, th ? 420 : 800, th ? .26 : .17, th ? .30 : .25, 1.3); this.play(this.b.tick, { g: .05, rate: 1.6 }); if (th) this.qing(this.root + 36, .03); }
  spear() { if (this.gate('sp', 45)) { this.whoosh(700, 3200, .13, .2, 1.8); this.play(this.b.tap, { g: .13, rate: 1.4, at: this.now + .05 }); } }
  knife() { if (this.gate('kn', 50)) for (let i = 0; i < 2; i++) this.whoosh(3200, 1500, .1, .2, 2.4, i * .035); }
  bow(sun) { if (!this.gate('bw', 40)) return; this.str(this.root + 7, .16, { dur: .16, lp: 2400, rev: .1 }); this.whoosh(2600, 700, .2, sun ? .22 : .1, 2); if (sun) { this.zhong(this.root + 5, .22); this.whoosh(300, 1500, .6, .2, .8); } }
  bamboo(i) { if (this.gate('bb', 26)) this.play(this.b.wood, { g: .16, rate: .82 + (i % 8) * .07, rev: .12 }); }
  paper() { if (this.gate('pp', 60)) this.whoosh(4200, 2600, .12, .16, 1.2); }
  thunder(v = 1) { if (this.gate('th', 60)) { this.play(this.b.big, { g: .5 * v, rate: 1.1, rev: .7 }); this.whoosh(5200, 180, .42, .3 * v, .35); } }
  qin(i, k) { if (this.gate('qn', 30)) { this.str(this.deg([5, 7, 8, 10, 12, 13, 15, 17][i % 8]), .26, { bend: .95 }); if (k) this.str(this.deg(0), .4, { lp: 1600 }); } }
  splash(k) { if (this.gate('spl' + k, 80)) k ? (this.whoosh(900, 180, .4, .22, .7), this.play(this.b.tap, { g: .16, rate: .5 })) : this.whoosh(500, 1100, .25, .15, 1); }
  umbrella(on) { if (this.gate('um', 60)) { this.whoosh(on ? 300 : 900, on ? 1100 : 350, .16, .16, .8); this.play(this.b.tap, { g: .16, rate: on ? .9 : 1.2 }); } }
  needle() { if (this.gate('nd', 40)) this.play(this.b.tick, { g: .06, rate: 1.7 + Math.random() * .4 }); }
  block() { if (this.gate('blk', 60)) { this.play(this.b.wood, { g: .15, rate: 1.5 }); this.qing(this.root + 38, .02); } }
  flame(d) { if (this.gate('fl', 200)) { this.whoosh(260, 620, d, .3, .5); this.whoosh(1200, 700, d, .09, .7); } }
  lamp() { if (this.gate('lm', 80)) this.whoosh(220, 520, .5, .16, .8); }
  rockets(v = 1) { if (this.gate('rk', 100)) for (let i = 0; i < (v < .6 ? 2 : 6); i++) this.whoosh(900 + i * 130, 3000, .26, .12 * v, 1.8, i * .04); }
  seal() { if (this.gate('sl', 70)) { this.play(this.b.big, { g: .72, rate: .92, rev: .5 }); this.play(this.b.wood, { g: .22, rate: .5 }); } }
  stone(i) { if (this.gate('st', 45)) this.play(this.b.tick, { g: .34, rate: .72 + (i % 3) * .06, rev: .2 }); }
  chop(k) { if (this.gate('ch', 80)) { this.play(this.b.drum, { g: k ? .3 : .52, rate: .7, rev: .35 }); this.whoosh(420, 90, .4, .2, .6); } }
  ringing(k) { if (!k) { if (this.gate('rg0', 70)) { this.whoosh(1800, 3600, .2, .16, 2); this.qing(this.root + 31, .08); } return; } if (!this.gate('rg', 40)) return; this.rk = performance.now() - (this.rt || 0) < 700 ? (this.rk + 1) % 8 : 0; this.rt = performance.now(); this.qing(this.deg(10 + this.rk), .10, { rate: 1.5 }); this.play(this.b.tick, { g: .22, rate: 1.35 }); }
  catch() { if (this.gate('ct', 60)) { this.play(this.b.wood, { g: .2, rate: 1.1 }); this.whoosh(1600, 700, .1, .12, 1.4); } }
  kite() { if (this.gate('kt', 90)) for (let i = 0; i < 4; i++) this.whoosh(700 + i * 90, 1500, .13, .13, 1.1, i * .15); }
  wheel(d, w) { if (this.gate('wh', 160)) { this.whoosh(w ? 500 : 180, w ? 900 : 420, d, w ? .16 : .26, .7); if (!w) for (let i = 0; i < 7; i++) this.play(this.b.tap, { g: .09, rate: .62 + (i % 2) * .1, at: this.now + i * d / 8 }); } }
  swing(v = 1) { if (this.gate('swg', 90)) { this.whoosh(260, 1150, .34, .34 * v, .9); for (let i = 0; i < 6; i++) this.play(this.b.tick, { g: .09, rate: 1.2 + (i % 3) * .22, at: this.now + i * .045 }); } }
  snap() { if (this.gate('snp', 120)) { [17, 15, 13, 12, 10].forEach((d, i) => this.str(this.deg(d), .2, { at: this.now + i * .016, bend: 1.12, bt: .2 })); this.play(this.b.tick, { g: .3, rate: .9 }); } }
  roar2() { if (this.gate('r2', 300)) { this.str(this.root - 12, .4, { lp: 800, bend: 1.5, bt: .5 }); this.whoosh(160, 640, .7, .3, 1); } }
  frost(v = 1) { if (this.gate('fr', 120)) [15, 17, 20].forEach((d, i) => this.qing(this.deg(d), .06 * v, { at: this.now + i * .04 })); }
  // 斬落敵彈：連著斬，音越來越高
  cut(n) { if (!this.gate('cut', 45)) return; this.ck = performance.now() - (this.cT || 0) < 600 ? Math.min(9, this.ck + 1) : 0; this.cT = performance.now(); this.qing(this.deg(11 + this.ck), .075 + Math.min(6, n) * .012, { rate: 1.35 }); this.whoosh(3800, 1500, .13, .2, 2.2); this.play(this.b.tick, { g: .2, rate: 1.5 }); }
  // 墨罈破掉
  jar() { if (!this.gate('jar', 60)) return; this.play(this.b.wood, { g: .34, rate: .62 }); this.play(this.b.drum, { g: .2, rate: 1.5 }); for (let i = 0; i < 6; i++) this.play(this.b.tick, { g: .2 - i * .02, rate: .7 + Math.random() * .8, at: this.now + .02 + i * .034 }); this.whoosh(800, 170, .25, .2, .7); }
  // 每一種道具的聲音
  item(id) {
    if (!this.ctx) return; const t = this.now, D = (d, g, dt, o) => this.str(this.deg(d), g, { at: t + dt, ...o }), Q = (d, g, dt, o) => this.qing(this.deg(d), g, { at: t + dt, ...o }); switch (id) {
      case 'peach': [5, 8, 10, 13].forEach((d, i) => D(d, .2, i * .07)); Q(15, .10, .26); break; case 'gold': for (let i = 0; i < 6; i++) { this.qing(this.deg(13 + i % 3), .15, { rate: 2, at: t + i * .05 }); this.play(this.b.tick, { g: .14, rate: 1.5 + (i % 3) * .2, at: t + i * .05 }); } break; case 'ink': this.zhong(this.deg(5), .24); Q(10, .08, .12); Q(15, .07, .24); break;
      case 'lode': this.whoosh(260, 2800, .55, .3, 1.1); [5, 7, 8, 10, 12, 15].forEach((d, i) => D(d, .16, i * .05)); break; case 'seal': this.paper(); this.zhong(this.root + 7, .4); [17, 15, 12].forEach((d, i) => Q(d, .08, .06 + i * .07)); break;
      case 'bomb': this.play(this.b.big, { g: 1, rate: .72, rev: .8 }); this.play(this.b.drum, { g: .7, rate: .6, at: t + .05 }); this.whoosh(1500, 60, 1, .5, .45); break; case 'bell': for (let i = 0; i < 7; i++) this.qing(this.root + 36 + (i % 2) * 3, .10 - i * .009, { rate: 1.12, at: t + i * .07 }); break;
      case 'guard': if (this.gate('gd', 60)) { this.zhong(this.root, .62); this.zhong(this.root + 12, .24, { at: t + .02 }); this.play(this.b.wood, { g: .2, rate: .7 }); } break; case 'wind': this.whoosh(380, 3200, .3, .3, 1.2); this.whoosh(500, 3600, .3, .24, 1.4, .14); break;
      case 'wine': this.whoosh(260, 760, .5, .28, .6); [0, 3, 5, 8].forEach((d, i) => D(d, .22, i * .055, { bend: .9 })); break; case 'brush': this.whoosh(2800, 900, .24, .2, 1.6); D(8, .24, .05); D(12, .24, .14); D(15, .2, .23); break; default: this.paper(); this.play(this.b.wood, { g: .24, rate: .8 }); D(7, .2, .06); D(5, .2, .15);
    }
  }
  fade() { if (this.gate('fd', 200)) { this.str(this.deg(5), .11); this.str(this.deg(3), .10, { at: this.now + .09 }); } }
  // 手指的回饋：握住搖桿、推到底、輕功好了、輕功還沒好
  feel(k) { if (!this.ctx) return; if (k === 'grab') { if (this.gate('fg', 90)) this.play(this.b.tick, { g: .15, rate: 1.05 }); } else if (k === 'edge') { if (this.gate('fe', 160)) this.play(this.b.tick, { g: .08, rate: 1.9 }); } else if (k === 'ready') { this.qing(this.root + 31, .05); this.play(this.b.tick, { g: .12, rate: 1.4 }); } else if (k === 'deny') { if (this.gate('fn', 120)) this.play(this.b.wood, { g: .16, rate: .62 }); } }
  beat2() { this.play(this.b.drum, { g: .3, rate: .62 }); this.play(this.b.drum, { g: .22, rate: .56, at: this.now + .17 }); }
  // 妖獸
  fuse() { if (this.gate('fu', 120)) this.whoosh(2400, 4200, .6, .07, 3); }
  shot() { if (this.gate('sh', 80)) this.play(this.b.tap, { g: .13, rate: .62 }); }
  charge() { if (this.gate('cg', 120)) this.whoosh(200, 900, .5, .26, .8); }
  growl() { if (this.gate('gr', 200)) { this.str(this.root - 17, .3, { lp: 500, bend: 1.2, bt: .4 }); this.whoosh(140, 260, .7, .22, 1.4); } }
  poke() { if (this.gate('pk', 70)) this.play(this.b.tap, { g: .12, rate: 1 }); }
  drumf(k = 1) { if (this.gate('df', 60)) this.play(this.b.drum, { g: .3, rate: .95 * k, rev: .3 }); }
  hop() { if (this.gate('hp', 130)) this.play(this.b.tap, { g: .08, rate: .7 }); }
  stab() { if (this.gate('stb', 70)) { this.whoosh(2600, 700, .12, .26, 1.8); this.play(this.b.drum, { g: .3, rate: 1.3, at: this.now + .05 }); this.play(this.b.tick, { g: .26, rate: 1.1, at: this.now + .05 }); } }
  smash(v = 1) { if (!this.gate('sm', 40)) return; this.play(this.b.wood, { g: .3 * v, rate: .6 }); this.play(this.b.tick, { g: .3 * v, rate: .5 }); this.whoosh(2600, 500, .25, .2 * v, .6); }
  kui() { this.play(this.b.big, { g: .9, rate: .72, rev: .8 }); this.whoosh(300, 60, .9, .26, .5); }
  roar() { this.str(this.root - 17, .5, { lp: 700, bend: 1.4, bt: .7 }); this.str(this.root - 18, .4, { lp: 600, bend: 1.4, bt: .7 }); this.whoosh(180, 420, 1.1, .4, .9); }
  bite() { if (this.gate('bt', 70)) { this.play(this.b.tick, { g: .3, rate: .7 }); this.whoosh(900, 300, .12, .18, 1); } }
  beam(v = 1) { if (!this.gate('bm', 90)) return; this.whoosh(300, 2600, .7, .2 * v, 2); this.zhong(this.root + 7, .2 * v); }
  gust(v) { if (v) { if (this.gate('gs', 90)) this.whoosh(320, 1300, .5, .42 * v, .7); } else this.whoosh(300, 900, 2.6, .34, .5); }
  // 新兵器
  whip(v = 1) { if (this.gate('wp', 55)) { this.whoosh(500, 3600, .15, .24 * v, 1.7); this.play(this.b.tick, { g: .34 * v, rate: 1.7, at: this.now + .08 }); this.play(this.b.tap, { g: .16 * v, rate: 1.7, at: this.now + .08 }); } }
  flute(i) { if (this.gate('ft', 40)) this.xiao(this.deg([10, 12, 13, 12, 15, 13, 17, 15][i % 8]), this.now, .32, .13); }
  moon() { if (this.gate('mn', 90)) { this.qing(this.deg(15), .08); this.qing(this.deg(17), .05, { at: this.now + .06 }); this.whoosh(1700, 420, .5, .2, 1.6); } }
  ghost(v = 1) { if (this.gate('gh', 160)) { this.whoosh(900, 240, .55, .2 * v, 4); this.whoosh(1300, 420, .4, .12 * v, 5, .08); this.str(this.deg(-3), .12 * v, { lp: 900, bend: 1.2, bt: .3 }); } }
  bird() { if (this.gate('bd', 120)) for (let i = 0; i < 3; i++) this.whoosh(1900 + i * 300, 3900, .09, .18, 6, i * .1); }
  hiss() { if (this.gate('hs', 120)) this.whoosh(6200, 3900, .36, .16, 1); }
  gong(v = 1) { if (this.gate('gg', 70)) { this.zhong(this.root, .56 * v); this.zhong(this.root + 12, .24 * v, { at: this.now + .02 }); } }
  laugh() { if (this.gate('lg', 300)) for (let i = 0; i < 5; i++) this.play(this.b.tap, { g: .09, rate: 1.5 - i * .09, at: this.now + i * .075 }); }
  setmove() { if (this.gate('stm', 200)) { this.play(this.b.big, { g: .6, rev: .7 }); [0, 5, 7, 10, 12, 15].forEach((d, i) => this.str(this.deg(d), .24, { at: this.now + i * .045 })); this.zhong(this.deg(5), .3, { at: this.now + .1 }); } }
  // 介面
  levelup() { this.duck(1); [5, 7, 8, 10].forEach((d, i) => this.str(this.deg(d), .24, { at: this.now + i * .06 })); this.qing(this.deg(10), .06, { at: this.now + .25 }); }
  choose(evo) { this.duck(0); this.zhong(this.deg(5), .22); this.str(this.deg(0), .3); if (evo) { [5, 8, 10, 13, 15].forEach((d, i) => this.zhong(this.deg(d) + 12, .13, { at: this.now + .1 + i * .08 })); this.play(this.b.big, { g: .6, rev: .7 }); } }
  tap() { this.play(this.b.wood, { g: .15, rate: 1.25 }); }
  page() { this.whoosh(2600, 1400, .14, .13, 1); }
  stamp() { this.play(this.b.big, { g: .5, rate: 1.2 }); this.play(this.b.wood, { g: .2, rate: .6 }); }
  dotEye(i) { this.zhong(this.root + (i ? 19 : 12), .4); this.play(this.b.big, { g: .5, rate: .9, rev: .8 }); }
  tone(d, g = .2) { this.zhong(this.deg(d), g); this.str(this.deg(d), g * .8); }
}
// 還沒解鎖聲音之前（手機要等第一次碰觸），所有音效都安靜地略過
for (const k of Object.getOwnPropertyNames(Sound.prototype)) if (!/^(constructor|unlock|setVol|suspend|gate|now|key|stage|boss|title|rest|hush|bpm|pump|beat|near|deg|bossDead|death)$/.test(k)) { const f = Sound.prototype[k]; Sound.prototype[k] = function (...a) { return this.ctx && this.b ? f.apply(this, a) : null; }; }
for (const k of ['bossDead', 'death']) { const f = Sound.prototype[k]; Sound.prototype[k] = function (...a) { if (this.ctx && this.b) f.apply(this, a); else this.mode = 'hush'; }; }
