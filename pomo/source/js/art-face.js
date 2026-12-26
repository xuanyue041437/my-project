// 首領的全身像：把翅膀、尾巴、頭接起來。只給介面用（選路、妖獸圖鑑），戰鬥裡是分開畫、會動的
import { ART } from './art.js';
import { C, Ink, mk } from './brush.js';
import { lerp, TAU } from './util.js';
const cos = Math.cos, sin = Math.sin, PI = Math.PI, at = Math.atan2, hyp = Math.hypot;
// 每個零件先畫在自己大小的紙上，再貼過去；同一節身體用很多次也只畫一次
const bits = new Map(), bit = (n, f, K, dim) => { const key = n + f + '|' + K + '|' + dim, a = ART[n]; let c = bits.get(key); if (c) return c; c = mk(Math.ceil(a.w * K), Math.ceil(a.h * K)); const g = c.getContext('2d'); g.scale(K, K); g.translate(a.ax, a.ay); const k = new Ink(g, 11 + n.length * 7); k.k = K; a.d(k, f); if (dim) { g.globalCompositeOperation = 'source-atop'; g.globalAlpha = dim; g.fillStyle = '#17151a'; g.fillRect(-400, -400, 800, 800); } bits.set(key, c); return c; };
const put = (k, n, f, x, y, o = {}) => { const g = k.g, s = o.s || 1, a = ART[n], T = g.getTransform(); g.save(); g.translate(x, y); g.rotate(o.rot || 0); g.scale((o.sx || 1) * s, (o.sy || 1) * s); g.imageSmoothingQuality = 'high'; g.drawImage(bit(n, f, Math.ceil(hyp(T.a, T.b) * 2) / 2, o.dim || 0), -a.ax, -a.ay, a.w, a.h); g.restore(); };
const fan = (k, art, n, x, y, lo, hi, s) => { const L = [...Array(n).keys()].sort((a, b) => Math.abs(b - (n - 1) / 2) - Math.abs(a - (n - 1) / 2)); for (const i of L) put(k, art, [2, 3, 1, 2, 3, 2, 1, 3, 2][i], x, y, { sx: -1, rot: lerp(lo, hi, i / (n - 1)), s: s * (1 + .07 * sin(i * 2.4)) }); };
const face = (id, w, h, ax, ay, d) => { ART['p_' + id] = { w, h, ax, ay, n: 1, s: 1, face: 1, pol: 1, d(k, f) { d(k, f); bits.clear(); } }; };
// 沿著曲線排一節一節的身體
function along(k, pts, n, fn) { const P = k.curve(pts, 2), D = [0]; for (let i = 1; i < P.length; i++) D.push(D[i - 1] + hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const L = D[D.length - 1], at_ = u => { const d = u * L; let i = 1; while (i < P.length - 1 && D[i] < d) i++; const v = (d - D[i - 1]) / (D[i] - D[i - 1] || 1); return [lerp(P[i - 1][0], P[i][0], v), lerp(P[i - 1][1], P[i][1], v), at(P[i - 1][1] - P[i][1], P[i - 1][0] - P[i][0])]; }; for (let i = n; i >= 0; i--) fn(i, ...at_(i / n)); }

face('fox', 260, 220, 146, 176, k => { fan(k, 'foxtail', 9, -38, -46, -.42, 1.62, .98); put(k, 'fox', 5, 0, 0, { s: .95 }); });
face('dijiang', 270, 210, 135, 172, k => { const s = .9; for (const [dx, dy, a, q] of [[30, -96, -.5, 1], [34, -62, .22, .86]]) for (const v of [-1, 1]) put(k, 'djwing', 0, v * dx * s, dy * s, { sx: v, rot: v * (-.08 + a * .7), s: s * q * 1.02 }); put(k, 'dijiang', 0, 0, 0, { s }); });
face('bifang', 270, 260, 150, 214, k => { const s = .9; put(k, 'bfwing', 0, 6, -62, { sx: -1, rot: .02, s: s * .94, dim: .3 }); put(k, 'bifang', 0, 0, 0, { s }); put(k, 'bfwing', 0, -6, -58, { sx: -1, rot: -.2, s }); });
face('qiongqi', 290, 230, 158, 186, k => { const s = .9; put(k, 'qqwing', 0, 28 * s, -72 * s, { sx: -1, rot: .44, s: s * .94, dim: .34 }); put(k, 'qiongqi', 5, 0, 0, { s }); put(k, 'qqwing', 0, 18 * s, -66 * s, { sx: -1, rot: .12, s }); });
face('kui', 280, 250, 136, 208, k => { put(k, 'kuileg', 0, -4, -74, { s: .94 }); put(k, 'kui', 1, -6, -26, { s: .88 }); });
face('fei', 260, 190, 128, 154, k => put(k, 'fei', 4, 0, 0));
face('xt', 250, 200, 125, 172, k => { const s = .92, arm = (x0, y0, x1, y1, d) => { const L = [[x0, y0], [(x0 + x1) / 2 + d, (y0 + y1) / 2 + 12], [x1, y1]]; k.stroke(L, [25, 19], { c: C.ink, rough: .06 }); k.stroke(L, [19, 14], { c: '#a0552f', rough: .05 }); k.stroke(L, [6, 4], { c: '#eaa36b', rough: .3, a: .7 }); }; put(k, 'xt', 0, 0, 0, { s }); arm(-50, -89, -74, -56, -16); put(k, 'xtaxe', 0, -74, -56, { s, rot: -.2 }); arm(50, -89, 72, -52, 16); put(k, 'xtshield', 0, 72, -46, { s }); });
face('taotie', 330, 250, 165, 200, k => { put(k, 'tthand', 0, -108, -92, { sx: 1, s: 1.05 }); put(k, 'tthand', 0, 108, -92, { sx: -1, s: 1.05 }); put(k, 'taotie', 3, 0, 0, { s: .98 }); });
face('xl', 330, 290, 165, 224, k => {
  const H = [[0, -176, 0], [-52, -164, 1], [54, -162, 1], [-100, -132, 0], [102, -130, 0], [-126, -84, 1], [128, -80, 0], [-78, -84, 0], [80, -78, 1]], neck = ([x, y]) => { const x0 = x * .3, y0 = -40, L = [[x0, y0], [(x0 + x) / 2 + x * .22, (y0 + y) / 2 - 16], [x, y + 4]]; k.stroke(L, [33, 22], { c: C.ink, rough: .06 }); k.stroke(L, [27, 17], { c: '#2b6338', rough: .06 }); along(k, L.slice().reverse(), 5, (i, X, Y, a) => put(k, 'xlseg', 0, X, Y, { rot: a, sy: cos(a) < 0 ? -1 : 1, s: .60 + i * .05 })); };
  for (const h of H.slice(0, 5)) neck(h); for (const [x, y, o] of H.slice(0, 5)) put(k, 'xlhead', o, x, y, { sx: x < -4 ? -1 : 1, s: .84 }); put(k, 'xlbody', 0, 0, 20, { s: .94 }); for (const h of H.slice(5)) { neck(h); put(k, 'xlhead', h[2], h[0], h[1], { sx: h[0] < 0 ? -1 : 1, s: .9 }); }
});
face('luwu', 280, 250, 146, 206, k => { const s = .86; fan(k, 'luwutail', 9, -34 * s, -54 * s, -.34, 1.66, .94); put(k, 'luwu', 5, 0, 0, { s }); });
const body = (k, L, c) => { k.stroke(L, [50, 44, 36, 24], { c: C.ink, rough: .05 }); k.stroke(L, [42, 36, 28, 18], { c, rough: .05 }); }, f = a => cos(a) < 0 ? -1 : 1;
face('yinglong', 400, 340, 214, 300, k => {
  const L = [[64, -214], [18, -216], [-34, -190], [-44, -142], [2, -112], [60, -96], [84, -54], [44, -18], [-22, -14], [-76, -34], [-116, -26]]; put(k, 'ylwing', 0, -26, -176, { sx: -1, rot: .14, s: .74, dim: .3 }); body(k, L, '#9c6b2a');
  along(k, L, 21, (i, x, y, a) => { if (i === 21) { put(k, 'yltail', 0, x, y, { rot: a + PI, sy: f(a + PI), s: .8 }); return; } if (i === 6 || i === 14) for (const v of [-1, 1]) put(k, 'ylleg', 0, x + v * 10, y + 8, { sx: f(a), rot: f(a) * .24 * v, s: .84 }); if (i) put(k, 'ylseg', 0, x, y, { rot: a, sy: f(a), s: .88 - i * .021 }); }); put(k, 'ylwing', 0, -30, -172, { sx: -1, rot: -.2, s: .8 }); put(k, 'ylhead', 1, 74, -214, { s: .84 });
});
face('zy', 360, 340, 164, 300, k => {
  const L = [[10, -186], [64, -150], [104, -110], [70, -66], [0, -58], [-72, -62], [-106, -24], [-60, 6], [14, 2], [80, 8], [126, -6]]; body(k, L, '#7a2018');
  along(k, L, 23, (i, x, y, a) => { if (i === 23) { put(k, 'zytail', 0, x, y, { rot: a + PI, sy: f(a + PI), s: .72 }); return; } if (i) put(k, 'zyseg', 0, x, y, { rot: a, sy: f(a), s: .82 - i * .018 }); }); put(k, 'zyhead', 0, 0, -186, { s: .88 });
});
