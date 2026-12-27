// 雙合的追擊：b 打中 a 範圍裡的敵人時，a 再出一招。這一擊本身不會再引發追擊。
// 鳶飛魚躍：木鳶打中墨池裡的敵人，池裡躍出三條墨魚
import { hyp, TAU } from './util.js';
import { ARMS, EL, SHUI } from './data.js';
import { blast, fx, nearest, alive } from './kit.js';
const cos = Math.cos, sin = Math.sin;
export function echo(g, a, e, d) {
  const s = g.s[a]; if (!s || !alive(e)) return; const x = e.x, y = e.y, el = ARMS[a].el, dmg = Math.max(1, Math.round(Math.max((s.dmg || 20) * 1.6, d * 1.1))), R = Math.max(46, Math.min(92, (s.br || s.r || 64) * .75));
  g._ech = 1;
  blast(g, x, y, R, dmg, a, el, { lite: 1, snd: 'popm', kb: 90, nocrit: 1, spk: .8 });
  fx(g, 'ting', { x, y: y - 10, T: .3, au: 1 });
  g._ech = 0;
}
// 在 hit 裡呼叫：記住 a 剛剛打在哪裡（還有 a 留在地上的範圍）；b 打中這些地方的敵人，a 就追擊
const near = (g, a, e) => { const t = g.t - 1.2, r = 70 + e.r; for (const q of g.eP[a] || []) if (q.t > t && hyp(q.x - e.x, q.y - e.y) < r) return 1; for (const z of g.zones) if (z.src === a && hyp(z.x - e.x, z.y - e.y) < (z.r || 40) + e.r) return 1; return 0; };
function fish(g, e) { const s = g.s.yan, p = g.dF; if (!s || g.fT > g.t) return; g.fT = g.t + p.c; const x = e.x, y = e.y, dmg = Math.max(6, Math.round((s.dmg || 20) * 2)); fx(g, 'splash', { x, y, r: 46, T: .4 }); g.A.splash?.(0);
  for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + (i - 1) * .9 + g.rng.r(-.2, .2); if (g.shots.length < 280) g.shots.push({ k: 'fish', x, y: y - 4, a, v: 330, t: 0, life: 1.8, dmg, r: 13, pierce: 1, hs: new Set(), src: 'yan', sd: g.rng.f() }); } }
const inPool = (g, e) => { for (const z of g.zones) if (z.src === 'yan' && hyp(z.x - e.x, z.y - e.y) < (z.r || 40) + e.r) return 1; return 0; };
export function duoHit(g, e, T, src, d, o) {
  if (g._ech || o.echo) return; const t = g.t; if (src === 'yuan' && g.dF && !(g.fT > t) && inPool(g, e)) fish(g, e);
  if (g.eM.has(src)) { (T.dm ||= {})[src] = t; const P = g.eP[src] ||= []; if (!P.some(q => q.t > t - .3 && hyp(q.x - e.x, q.y - e.y) < 40)) { P.push({ x: e.x, y: e.y, t }); if (P.length > 24) P.shift(); } }
  const L = g.eA[src]; if (!L) return;
  for (const a of L) { const c = T.ec ||= {}; if (c[a] > t || g.ecT[a] > t) continue; if (!(T.dm?.[a] > t - 1.2) && !near(g, a, e)) continue; c[a] = t + .4; g.ecT[a] = t + .06; g.later(.05, () => echo(g, a, e, d)); }
}
