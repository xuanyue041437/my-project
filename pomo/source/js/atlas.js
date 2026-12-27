// 把毛筆畫的圖收進貼圖：一張放哪裡都用得到的（主角、兵器、道具、字），一張放這張地圖的景物與妖獸，一張放這張地圖的五隻首領
import { Ink, C, mk } from './brush.js';
import { ART } from './art.js';
import './art-hero.js';
import './art-arms.js';
import './art-items.js';
import './art-foes.js';
import './art-gods.js';
import './art-gods2.js';
import './art-foes2.js';
import './art-weapons.js';
import './art-arms2.js';
import './art-land.js';
import './art-fx.js';
import './art-polish.js';
import './art-face.js';
import './art-fit.js';
import './art-crop.js';
import { solo } from './beast.js';
import { FOES, SETS, REACT, MAPS, MBY } from './data.js';
import { PROPS } from './maps.js';

const uniq = s => [...new Set(s)].join('');
export const GLYPHS = uniq('0123456789%+−×,.閃盾斬彈護身符破幻吞吐九琴棋書畫蠢笨醜呆' + Object.keys(REACT).join('') + Object.values(SETS).map(s => s.t3[0]).join(''));
const GP = 64, PAD = 10, SLOT = 224, NS = 8;
// 每個首領用到的圖
const BOSSART = {
  fox: ['fox', 'foxtail'], dijiang: ['dijiang', 'djwing'], bifang: ['bifang', 'bfwing'], qiongqi: ['qiongqi', 'qqwing'], kui: ['kui', 'kuileg'], fei: ['fei'], xt: ['xt', 'xtaxe', 'xtshield'], taotie: ['taotie', 'tthand'], xl: ['xlhead', 'xlseg', 'xlbody'], luwu: ['luwu', 'luwutail'], yinglong: ['ylhead', 'ylseg', 'ylleg', 'yltail', 'ylwing'], zy: ['zyhead', 'zyseg', 'zytail'],
  lili: ['lili'], lushu: ['lushu'], changyou: ['changyou'], fenghuang: ['fenghuang', 'fhwing', 'fhtail', 'plumeb'], zhuyan: ['zhuyan', 'zhyarm'], zhuhuai: ['zhuhuai'], feiyi: ['fyhead', 'fyseg', 'fytail'], heluo: ['heluo', 'hlbody', 'hefish'], yuqiang: ['yuqiang', 'yqwing', 'yqsnake', 'kun'], qique: ['qique', 'qjwing', 'plumeb'], tianwu: ['tianwu', 'twhead', 'twtail'], jiaochong: ['jiaochong', 'hive', 'bee'], fuzhu: ['fuzhu'], mafu: ['mafu'], jimeng: ['jimeng'], wuluo: ['wuluo', 'jadering', 'panther'], kuafu: ['kuafu', 'kfstaff'], chiyou: ['chiyou', 'cyarm'],
}, CALLS = { zy: ['shade'], fei: ['xiegou'], taotie: ['flesh'], xt: ['soldier'], jiaochong: ['hive', 'bee'] };
const PAGED = new Set([...Object.keys(FOES).filter(k => k !== 'dummy'), 'jiaoseg', 'mingseg', ...Object.values(BOSSART).flat(), 'portrait', ...Object.values(PROPS).flatMap(L => L.map(q => q[0]))]);
// 這一頁要放哪些圖：title 是標題與結局；地圖名字是景物加妖獸；地圖名字後面加 + 是那裡的五隻首領
export function pageOf(id) {
  if (id === 'title') return ['portrait', 'zyhead', 'zyseg', 'pine', 'taohua', 'maple']; const L = new Set(); if (id.endsWith('+')) { for (const G of MBY[id.slice(0, -1)].seg) for (const k of [...BOSSART[G.boss], ...(CALLS[G.boss] || [])]) L.add(k); return [...L].filter(k => ART[k]); }
  for (const q of PROPS[id]) L.add(q[0]); for (const G of MBY[id].seg) { for (const [, m] of G.mix) for (const k in m) L.add(k); for (const e of G.ev) L.add(e[2]); } if (L.has('jiao')) L.add('jiaoseg'); if (L.has('mingshe')) L.add('mingseg'); return [...L].filter(k => ART[k]);
}
export function paint(g, name, f, K) { const a = ART[name]; g.save(); g.scale(K, K); g.translate(a.ax, a.ay); const k = new Ink(g, 11 + name.length * 7); k.k = K; solo(name, g.canvas, () => a.d(k, f)); g.restore(); return k; }

// 每畫這麼多毫秒就讓一次手。讀取畫面全黑的時候可以多畫一點
export const PACE = { ms: 14 };
// 把一批圖排進一張大畫布。Q 是縮圖的倍率：手機用 .75
async function pack(names, onP, maxH, Q, extra = []) {
  const jobs = [...extra]; for (const n of names) { const a = ART[n]; if (!a) continue; for (let f = 0; f < a.n; f++) jobs.push({ n, f, a, w: Math.ceil(a.w * a.s * Q), h: Math.ceil(a.h * a.s * Q) }); }
  jobs.sort((a, b) => b.h - a.h || b.w - a.w); const W = 4096; let x = 0, y = 0, sh = 0; for (const j of jobs) { const w = j.w + PAD * 2, h = j.h + PAD * 2; if (x + w > W) { x = 0; y += sh; sh = 0; } j.x = x + PAD; j.y = y + PAD; x += w; sh = Math.max(sh, h); }
  const H = Math.min(maxH, Math.ceil((y + sh) / 128) * 128), big = mk(W, H), G = big.getContext('2d'), rects = {}, tmp = mk(8, 8), tg = tmp.getContext('2d'); if (y + sh > maxH) console.warn('atlas too tall', y + sh);
  let t = performance.now(), i = 0; const uv = j => ({ u0: j.x / W, v0: j.y / H, u1: (j.x + j.w) / W, v1: (j.y + j.h) / H });
  for (const j of jobs) {
    if (j.slot != null) rects['slot' + j.slot] = { x: j.x, y: j.y, ...uv(j) };
    else if (j.ch) { const d = /[0-9%+−×,.]/.test(j.ch), gp = j.gp || GP; G.save(); G.beginPath(); G.rect(j.x - 6, j.y - 6, j.w + 12, j.h + 12); G.clip(); G.font = `${gp}px ${d ? 'Num,Kai' : 'Boku,Kai'},serif`; G.textAlign = 'center'; G.textBaseline = 'middle'; G.lineJoin = 'round'; G.lineWidth = 11 * gp / GP; G.strokeStyle = '#000'; G.fillStyle = '#fff'; const cx = j.x + j.w / 2, cy = j.y + j.h / 2 + 3 * gp / GP; G.strokeText(j.ch, cx, cy); G.fillText(j.ch, cx, cy); G.restore(); rects['g' + j.ch] = { ...uv(j), w: j.w / gp, h: j.h / gp }; }
    else { tmp.width = j.w; tmp.height = j.h; tg.lineCap = tg.lineJoin = 'round'; const k = paint( /* 畫布剛好一張圖大，分層打光才不會白白多算 */ tg, j.n, j.f, j.a.s * Q); k.grain(j.w, j.h, .13); G.drawImage(tmp, 0, 0, j.w, j.h, j.x, j.y, j.w, j.h); (rects[j.n] ||= [])[j.f] = { ...uv(j), w: j.a.w, h: j.a.h, ax: j.a.ax, ay: j.a.ay }; }
    i++; if (performance.now() - t > PACE.ms) { onP?.(i / jobs.length); await new Promise(r => setTimeout(r)); t = performance.now(); }
  }
  tmp.width = tmp.height = 1; return { canvas: big, rects, W, H };
}
// 哪裡都要用的那一張。slot 是空位：這一局帶著哪幾件兵器，就把握在手上的樣子畫進去
export const buildAtlas = (onP, maxH = 4096, Q = 1) => pack(Object.keys(ART).filter(n => !ART[n].ui && !ART[n].face && !PAGED.has(n)), onP, maxH, Q, [...[...GLYPHS].map(ch => { const gp = '琴棋書畫'.includes(ch) ? 190 : GP; return { ch, gp, w: gp * (/[0-9%+−×,.]/.test(ch) ? .74 : 1.16) | 0, h: gp * 1.2 | 0 }; }), ...Array.from({ length: NS }, (_, slot) => ({ slot, w: SLOT, h: SLOT }))]);
export const buildPage = (id, onP, maxH = 4096, Q = 1) => pack(pageOf(id), onP, maxH, Q).then(p => ({ ...p, id }));
export function paintSlot(name) { const a = ART[name], c = mk(SLOT, SLOT), g = c.getContext('2d'); g.lineCap = g.lineJoin = 'round'; const k = paint(g, name, 0, SLOT / a.w); k.grain(SLOT, SLOT, .1); return { c, w: a.w, h: a.h, ax: a.ax, ay: a.ay }; }
export const SLOTN = NS;

/* 介面用的圖：自動裁掉留白、置中。rot 讓長兵器斜放 */
const cache = new Map(), kid = (name, f, px, rot) => name + '|' + f + '|' + px + '|' + rot;
export const cached = (name, f = 0, px = 128, rot = 0) => cache.get(kid(name, f, px, rot));
export function icon(name, f = 0, px = 128, rot = 0) {
  const key = kid(name, f, px, rot); let u = cache.get(key); if (u) return u;
  const a = ART[name]; if (!a) return ''; const o = mk(px, px), g = o.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; if (a.ui) { const K = px / a.w * 1.03, k = paint(Object.assign(g, { lineCap: 'round', lineJoin: 'round' }), name, f, K); k.grain(px, px, .1); u = o.toDataURL(); cache.set(key, u); return u; }
  // 只畫到夠用的大小：以前一律放大 2.4 倍，平板一張圖要畫很久
  const K = Math.min(2.4, Math.max(1, px * 1.6 / Math.max(a.w, a.h))), t = mk(a.w * K, a.h * K), T = t.getContext('2d', { willReadFrequently: true }); T.lineCap = T.lineJoin = 'round'; const k = paint(T, name, f, K); k.grain(t.width, t.height, .1);
  const D = Math.hypot(t.width, t.height), q = mk(D, D), qg = q.getContext('2d', { willReadFrequently: true }); qg.translate(D / 2, D / 2); qg.rotate(rot); qg.drawImage(t, -t.width / 2, -t.height / 2);
  const W = q.width, d = qg.getImageData(0, 0, W, W).data; let x0 = W, x1 = 0, y0 = W, y1 = 0; for (let y = 0; y < W; y += 2) for (let x = 0; x < W; x += 2) if (d[(y * W + x) * 4 + 3] > 60) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const w = x1 - x0 + 4, h = y1 - y0 + 4, s = px * .94 / Math.max(w, h); g.drawImage(q, x0 - 2, y0 - 2, w, h, (px - w * s) / 2, (px - h * s) / 2, w * s, h * s);
  u = o.toDataURL(); cache.set(key, u); return u;
}
// 一次要很多張圖的時候（兵器譜、妖獸），先放空白，再一張一張補上，畫面才不會卡住
let filling = 0; const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
export function img(name, f = 0, px = 160, rot = 0, cls = '') { const u = cached(name, f, px, rot); if (u) return `<img src="${u}" alt=""${cls}>`; if (!filling) { filling = 1; setTimeout(fill); } return `<img src="${BLANK}" data-ic="${name}|${f}|${px}|${rot}" alt=""${cls}>`; }
function fill() {
  const t = performance.now(), L = [...document.querySelectorAll('img[data-ic]')].map(e => { const b = e.getBoundingClientRect(); return [b.bottom > -60 && b.top < innerHeight + 60 ? 0 : 1, e]; }).sort((a, b) => a[0] - b[0]); if (!L.length) { filling = 0; return; }
  for (const [, e] of L) { const [a, f, px, r] = e.dataset.ic.split('|'); e.src = icon(a, +f, +px, +r); e.removeAttribute('data-ic'); if (performance.now() - t > 6) break; } setTimeout(fill, 24); // 每畫一點就停一下，讓畫面先動
}
