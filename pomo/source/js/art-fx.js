// 大招與首領招式裡的東西：浪頭、喜鵲、麒麟、桂樹、八陣的石堆、封神榜、何羅魚、羽毛
import { ART } from './art.js';
import { layer, blade, curl, fur, scales, horn, quad, plume, flames } from './beast.js';
import { birdy, birdHead, dragonHead, fan } from './art-foes.js';
import { TAU, lerp, Rng } from './util.js';
const cos = Math.cos, sin = Math.sin, PI = Math.PI, DK = '#121015';
const A = (name, w, h, ax, ay, n, d, s = 2.6) => { ART[name] = { w, h, ax, ay, n, d, s, pol: 1 }; };
const RIM = (c, a = .5) => [[1.2, 1.3, 1.3, c, a], [-1.4, -1.7, 2.2, '#05040a', .5]];

/* 浪頭：朝右邊捲過去，前緣是一排浪爪 */
A('surge', 190, 150, 96, 128, 3, (k, f) => {
  const u = f / 3 * TAU, s = sin(u) * 3, c = cos(u) * 2.4, top = [[-88, 12], [-70, -8 + c], [-46, -36 + s], [-16, -70 + c], [18, -94 + s], [50, -96 + c], [72, -80 + s], [80, -58 + c], [72, -44], [60, -42]], P = [...top, [62, -56], [50, -66], [34, -62], [22, -46], [16, -24], [20, -4], [34, 14]];
  k.soft(0, 12, 84, '#0e2030', .3, 12);
  layer(k, q => { q.shape(P, { grad: [10, -96, -10, 16, '#7fc6d8', '#2f86a8', '#123c5c'], rough: .06, a: 1 }); q.atop(() => {
    for (let i = 0; i < 8; i++) { const v = i / 8, L = top.slice(0, 9).map(([x, y], j) => [x + (4 + i * 7) * (.5 + j * .06) + 2, y + 5 + i * 9.5 + (8 - j) * .4]); q.stroke(L, [.4, 1.9 - v * .7, 1.5, .3], { c: i & 1 ? '#0f3450' : '#c8eef4', a: i & 1 ? .6 : .72, rough: .1 }); }
    q.soft(30, -84, 40, '#e8fbff', .5, 22); q.soft(20, -10, 34, '#0a2438', .55, 26); }); }, { rim: RIM('#e8fbff', .6), line: 1, tex: .4 });
  // 浪爪
  layer(k, q => { const T = [[-60, -20, -2.4, 13], [-42, -42, -2.2, 15], [-22, -64, -2, 17], [0, -84, -1.8, 19], [22, -97, -1.4, 21], [44, -99, -.9, 23], [62, -90, -.4, 24], [76, -74, .15, 23], [80, -56, .7, 20], [70, -44, 1.3, 16]];
    for (const [i, [x, y, a, l]] of T.entries()) { const L = l * (1 + .14 * sin(u + i * 1.7)), b = a + .85, X = x + cos(a) * L * .55, Y = y + sin(a) * L * .55 + (i & 1 ? s : c) * .4; q.stroke([[x - cos(a) * 6, y - sin(a) * 6], [X, Y], [X + cos(b) * L * .5, Y + sin(b) * L * .5], [X + cos(b + 1.1) * L * .52 + 2, Y + sin(b + 1.1) * L * .52]], [L * .5, L * .42, L * .26, L * .08], { c: '#f6fdff', rough: .08 }); q.blob(x, y, L * .32, L * .28, { c: '#f6fdff', wob: .12, a: 1 }); }
    q.stroke(top.slice(1, 9).map(([x, y]) => [x + 1, y + 3]), [4, 8, 9, 7], { c: '#eefaff', rough: .2 }); }, { rim: [[1, 1.4, 1.6, '#ffffff', .4], [-1, -1.4, 3, '#1f5a7a', .55]], line: .8, lc: '#16364a', tex: .12 });
  for (let i = 0; i < 9; i++) { const a = -1.5 + i * .3 + f * .13, d = 34 + (i * 37 + f * 11) % 26; k.blob(48 + cos(a) * d, -74 + sin(a) * d * .8, 2.6 - (i % 3) * .6, 2.4 - (i % 3) * .5, { c: '#f4fcff', line: .7, lc: '#1f4a62' }); }
  for (const [x, y, r, d] of [[-34, -6, 9, 1], [-4, -26, 11, 1], [2, 2, 8, 1]]) curl(k, x, y, r, d, '#e6f8fc', 2, .8, u * .3, .9);
}, 2);

/* 喜鵲 */
A('magpie', 96, 92, 56, 52, 4, (k, f) => birdy(k, f, { w: ['#1f3a5c', '#0d1420', '#f4f0e6', '#ffffff'], bg: ['#15161c', '#f2eee2', '#ffffff'], L: 24, fw: 5.4, z: .86, rim: '#cfe6ff', fc: '#1a171c', tail: (k, y) => fan(k, -12, -1 + y, PI - .02, .34, 4, 33, 5, '#1c2f4a', '#0a0d14'), neck: [[8, -5], [14, -8], [18, -10]], nw: [12, 9, 7], head: (k, y) => k.at(20, -11 + y, .1, 1, 1, () => birdHead(k, .76, { c: '#15161c', beak: '#2a2730', beak2: '#15131a', eye: '#ffffff', rim: '#cfe6ff' })) }));

/* 麒麟：獨角、龍頭、鹿身、牛尾 */
A('qilin', 176, 150, 82, 126, 4, (k, f) => {
  const T = f / 4 * TAU; quad(k, f, { L: 50, H: 40, ch: 14, wa: 10, hn: 12, c: '#3f8f86', far: '#1c4a4c', hoof: '#1a1512', amp: 15, up: 10, n: 4, rim: RIM('#ffe9b8', .5), tex: .5, grad: b => [0, -58 + b, 0, -24 + b, '#2f7f86', '#63b8a4', '#f2e4b8'],
    back: (k, b) => { layer(k, q => { q.stroke([[-30, -46 + b], [-46, -56 + sin(T) * 3 + b], [-60, -50 + b], [-68, -40 + b]], [6, 5, 4, 3], { c: '#2f7f86' }); fur(q, [[-60, -52 + b], [-72, -40 + b], [-66, -28 + b]], { n: 16, len: 17, w: 5, side: 1, c: ['#e8b43a', '#c8301f', '#fff0b8'] }); }, { rim: RIM('#ffe9b8', .4), line: .8 }); },
    pat: (q, b) => { q.atop(() => scales(q, -40, -62 + b, 40, -20 + b, 7, '#123c40', .7, 1)); }, neck: (q, b) => q.stroke([[16, -46 + b], [28, -58 + b], [36, -66 + b]], [24, 19, 14], { c: '#3f9a90' }),
    front: (k, b) => { fur(k, [[-22, -52 + b], [2, -54 + b], [18, -62 + b], [30, -78 + b]], { n: 30, len: 17, w: 5, side: -1, lean: -.7, bend: -.5, c: ['#e8b43a', '#c8301f', '#fff0b8'] }); k.at(42, -70 + b, .12, 1, 1, () => { dragonHead(k, .84, { c0: '#1c4a4c', c1: '#4fae9a', c2: '#f8f0cc', mane: ['#e8b43a', '#c8301f', '#fff0b8'], ml: 13, mn: 20, horn: 0, eye: '#ffd23c', open: .35, wh: 1 }); horn(k, [[2, -12], [8, -26], [6, -42]], 6.4, { c: '#fff4d0', rc: '#c98a2a', rings: 6 }); }); for (const [x, y] of [[-24, -8], [28, -8]]) flames(k, [[x, y + b, 13, -.3, 6]], f); } });
}, 2.4);

/* 月宮的桂樹 */
A('guitree', 250, 290, 122, 270, 1, k => {
  const R = new Rng(41); layer(k, q => { q.stroke([[0, 6], [-5, -40], [7, -88], [-2, -132]], [40, 28, 22, 15], { c: '#7a5a3c', rough: .16 }); q.stroke([[3, -84], [34, -116], [62, -140]], [15, 11, 6], { c: '#7a5a3c', rough: .14 }); q.stroke([[0, -100], [-30, -128], [-58, -150]], [14, 10, 5], { c: '#7a5a3c', rough: .14 }); for (const [x, y, X, Y] of [[-12, 2, -40, 12], [10, 2, 38, 11], [0, 4, 4, 15]]) q.stroke([[x, y], [(x + X) / 2, y + 2], [X, Y]], [15, 9, 2], { c: '#7a5a3c' }); q.atop(() => { for (let i = 0; i < 26; i++) { const x = R.r(-17, 17), y = R.r(-120, 0); q.stroke([[x, y], [x + R.r(-3, 3), y + R.r(10, 22)]], [.4, 1.5, .4], { c: i % 3 ? '#3a2616' : '#c8a070', a: .7 }); } }); }, { rim: RIM('#ffe9c4', .5), line: 1.1, tex: .7 });
  const C = [[-62, -160, 40], [60, -152, 42], [-28, -196, 46], [30, -204, 46], [0, -164, 48], [-86, -136, 26], [88, -128, 26]]; for (const [i, [x, y, r]] of C.entries()) layer(k, q => { q.blob(x, y, r, r * .74, { grad: [x, y - r, x, y + r * .7, '#4f9a6a', '#1f5a48', '#0f3034'], wob: .12, a: 1 }); for (let j = 0; j < 46; j++) { const a = R.f() * TAU, d = Math.sqrt(R.f()) * r * 1.02, X = x + cos(a) * d, Y = y + sin(a) * d * .74, b = R.r(-.4, .4) + (cos(a) < 0 ? PI : 0); blade(q, X, Y, X + cos(b) * 6, Y + sin(b) * 6 - 1.4, X + cos(b) * 12, Y + sin(b) * 12, 5, ['#2f7a56', '#63b07a', '#17453c'][j % 3]); } }, { rim: RIM('#f4ffd8', .4), line: .9, tex: .4 });
  for (let i = 0; i < 190; i++) { const [x, y, r] = C[i % C.length], a = R.f() * TAU, d = Math.sqrt(R.f()) * r * .98, X = x + cos(a) * d, Y = y + sin(a) * d * .74, z = R.r(1.5, 2.5); for (let j = 0; j < 4; j++) k.dot(X + cos(j * PI / 2 + i) * z * .8, Y + sin(j * PI / 2 + i) * z * .8, z * .72, i % 4 ? '#f6b92e' : '#ffe48a'); k.dot(X, Y, z * .4, '#a8540c'); }
}, 1.7);

/* 八陣圖的石堆 */
A('stonep', 72, 84, 36, 74, 2, (k, f) => { const m = f ? -1 : 1; k.soft(4, 2, 30, '#141a1c', .36, 9); for (const [x, y, w, h] of [[0, -8, 27, 13], [m * -3, -27, 20, 11], [m * 3, -43, 14, 9], [m * -1, -56, 8, 6]]) layer(k, q => { q.shape([[x - w, y + h * .5], [x - w * .8, y - h * .7], [x - w * .1, y - h], [x + w * .74, y - h * .72], [x + w, y + h * .3], [x + w * .5, y + h], [x - w * .6, y + h]], { grad: [x, y - h, x, y + h, '#c8c4b4', '#8a8a80', '#4a4e50'], rough: .12, a: 1 }); q.atop(() => { for (let i = 0; i < 5; i++) q.stroke([[x - w * .7 + i * w * .34, y - h * .6], [x - w * .6 + i * w * .34, y + h * .2]], [.4, 1.3, .4], { c: '#2a2a2c', a: .5 }); }); }, { rim: RIM('#fff8e0', .5), line: 1, tex: .7 }); });

/* 封神榜：垂下來的黃綾榜文 */
A('bangp', 116, 176, 58, 88, 1, k => {
  k.soft(3, 5, 62, '#201408', .3, 78); layer(k, q => { q.shape([[-42, -72], [42, -72], [43, 0], [42, 70], [-42, 70], [-43, 0]], { grad: [-42, -70, 42, 70, '#fff0b0', '#f2cc62', '#d8a03a'], rough: .03, a: 1 }); q.atop(() => { const g = q.g; g.strokeStyle = '#b8321c'; g.lineWidth = 2.2; g.strokeRect(-36, -62, 72, 124); g.lineWidth = .8; g.strokeRect(-33, -59, 66, 118); for (const [x, y] of [[-24, -40], [24, 34], [22, -44], [-22, 40]]) curl(q, x, y, 9, x < 0 ? 1 : -1, '#d8943a', 2, .5); for (let c = 0; c < 5; c++) for (let r = 0; r < 9; r++) { const x = 25 - c * 12.5, y = -48 + r * 12, v = (c * 7 + r * 3) % 4; q.stroke([[x - 3, y - 3], [x + 3, y - 3.4]], 1.4, { c: '#2a1410' }); q.stroke([[x, y - 4], [x + (v - 1.5) * .8, y + 4]], 1.5, { c: '#2a1410' }); q.stroke([[x - 3.4, y + 1], [x + 3.4, y + .4]], 1.2, { c: '#2a1410' }); if (v > 1) q.dot(x + 2.6, y + 3, .9, '#2a1410'); } }); }, { rim: RIM('#fffbe0', .5), line: 1.1, tex: .4 });
  for (const y of [-76, 74]) layer(k, q => { q.stroke([[-52, y], [52, y]], 9, { c: '#a02416' }); q.atop(() => { q.stroke([[-52, y - 2.4], [52, y - 2.4]], 1.6, { c: '#ff9a7a' }); }); for (const x of [-52, 52]) q.blob(x, y, 5.6, 6.4, { c: '#e3ab3e', a: 1 }); }, { rim: RIM('#ffe9c4', .5), line: 1 });
}, 2);

/* 何羅魚分出來的魚身 */
A('hefish', 64, 40, 34, 20, 2, (k, f) => { const w = f ? 1 : -1; layer(k, q => { q.shape([[-15, 0], [-27, -9 + w * 3], [-23, 0], [-28, 9 + w * 3]], { c: '#c8432a', a: 1, rough: .08 }); q.shape([[22, 0], [12, -9], [-4, -9.600], [-17, -2], [-17, 2], [-4, 9], [12, 8]], { grad: [0, -10, 0, 10, '#2a5f8a', '#7fc0d8', '#f4f4e4'], rough: .06, a: 1 }); q.shape([[2, -8], [-4, -16], [-11, -13], [-8, -7]], { c: '#c8432a', a: 1, rough: .1 }); q.atop(() => scales(q, -18, -10, 12, 10, 5.4, '#123c5c', .75, .9)); }, { rim: RIM('#f4fcff', .5), line: 1 }); k.dot(14, -2.400, 3, '#ffe27a'); k.dot(14.800, -2.400, 1.500, DK); k.stroke([[21, 1], [16, 4]], [1.400, .5], { c: DK }); }, 2.6);

/* 羽毛當成敵彈：尖端在原點，往左拖。五色是鳳皇，第六色是鬿雀 */
A('plumeb', 60, 26, 52, 13, 7, (k, f) => { const [c0, c1, c2] = [['#e8402a', '#8a1410', '#ffd8a0'], ['#f0a82a', '#a85a10', '#fff4c0'], ['#3f9a6a', '#155038', '#c8ffd8'], ['#3a7cc8', '#143a7a', '#cce8ff'], ['#9a5ac8', '#4a1c7a', '#ecd8ff'], ['#f4f0e6', '#a8a08c', '#ffffff'], ['#3a3440', '#15121a', '#a8a0b8']][f]; layer(k, q => { plume(q, 6, 0, PI, 50, 15, c1, c0, { ln: 0, sc: c2 }); for (let i = 0; i < 7; i++) { const x = -2 - i * 6; q.stroke([[x, 0], [x - 5, -4.600]], [.9, .3], { c: c2, a: .6 }); q.stroke([[x, 0], [x - 5, 4.600]], [.9, .3], { c: c2, a: .6 }); } }, { rim: RIM('#ffffff', .4), line: .9, tex: .2 }); }, 2.4);

/* 飄在空中的花葉：桃花瓣、銀杏、楓葉 */
A('air', 26, 26, 13, 13, 3, (k, f) => {
  if (!f) layer(k, q => { q.shape([[-8, 2], [-3, -7], [5, -7], [9, 0], [3, 6], [-4, 7]], { grad: [-8, 5, 8, -6, '#fff2ee', '#f6a8b4', '#d85a78'], rough: .06, a: 1 }); q.atop(() => q.stroke([[-7, 2], [6, -3]], [.4, .9, .3], { c: '#c23a5c', a: .6 })); }, { rim: RIM('#ffffff', .4), line: .8, tex: 0 });
  else if (f === 1) { k.stroke([[-10, 8], [-3, 2]], [1.2, 1.5], { c: '#8a5a10' }); layer(k, q => { q.shape([[-3, 3], [-7, -6], [-1, -10], [3, -7], [6, -9], [11, -2], [8, 5]], { grad: [-4, 4, 8, -8, '#ffe89a', '#f2b82c', '#c87a12'], rough: .06, a: 1 }); q.atop(() => { for (let i = 0; i < 6; i++) q.stroke([[-3, 3], [-6 + i * 3.2, -10 + i * 2.4]], .6, { c: '#a8620a', a: .6 }); }); }, { rim: RIM('#fff6c8', .4), line: .8, tex: 0 }); }
  else { k.stroke([[-9, 9], [-2, 2]], [1.1, 1.4], { c: '#6a1c10' }); layer(k, q => { const P = [], n = 5; for (let i = 0; i < n * 2 + 1; i++) { const a = -PI * 1.02 + i / (n * 2) * PI * 1.32 + .1, r = i & 1 ? 5 : 11; P.push([cos(a) * r, sin(a) * r + 1]); } q.shape([[-3, 4], ...P, [1, 5]], { grad: [-6, 6, 8, -8, '#8a1410', '#d8391c', '#f59a3a'], sharp: 1, a: 1 }); q.atop(() => { for (let i = 0; i < n; i++) { const a = -PI * 1.02 + (i * 2 + 1) / (n * 2) * PI * 1.32; q.stroke([[-1, 3], [cos(a) * 9, sin(a) * 9 + 1]], .6, { c: '#ffd08a', a: .6 }); } }); }, { rim: RIM('#ffe0b0', .4), line: .8, tex: 0 }); }
}, 2.2);
