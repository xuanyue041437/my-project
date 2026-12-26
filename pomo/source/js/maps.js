// 六張地圖。一張地圖就是一局：每一波 90 秒，接著打一隻首領，打完留在原地繼續下一波，五隻都倒下才換地圖
import { Rng, TAU, hyp, clamp } from './util.js';
import { maskOf } from './land.js';

/* mix：[從第幾秒開始, {妖獸: 比重}]；ev：[第幾秒, 陣形, 妖獸, 隻數]；sky：這一波的天色 */
export const MAPS = [
  { id: 'qingqiu', n: '青丘', book: '南山經', w: 1900, h: 1900, balls: 8, hard: 1, seg: [
    { boss: 'lili', sky: 'dawn', mix: [[0, { lei: 1 }], [24, { lei: .86, ape: .14 }], [56, { lei: .74, ape: .26 }]], ev: [[22, 'flock', 'bird', 8], [40, 'ring', 'lei', 18], [60, 'elite', 'ape'], [74, 'flock', 'bird', 12]] },
    { boss: 'lushu', sky: 'noon', mix: [[0, { lei: .7, ape: .3 }], [34, { lei: .6, ape: .28, turtle: .12 }]], ev: [[16, 'side', 'lei', 14], [36, 'elite', 'turtle'], [54, 'ring', 'ape', 14], [74, 'flock', 'bird', 16]] },
    { boss: 'changyou', sky: 'rain', mix: [[0, { lei: .5, snake: .3, ape: .2 }], [40, { lei: .4, snake: .34, turtle: .12, ape: .14 }]], ev: [[18, 'ring', 'snake', 14], [38, 'elite', 'snake'], [56, 'side', 'ape', 10], [76, 'elite', 'turtle']] },
    { boss: 'fenghuang', sky: 'dusk', mix: [[0, { lei: .5, ape: .3, gudiao: .06, turtle: .14 }], [44, { lei: .4, ape: .3, snake: .2, gudiao: .1 }]], ev: [[14, 'flock', 'gudiao', 3], [34, 'ring', 'lei', 34], [54, 'elite', 'gudiao'], [74, 'flock', 'bird', 24]] },
    { boss: 'fox', sky: 'night', mix: [[0, { lei: .42, ape: .26, snake: .2, turtle: .12 }], [44, { lei: .36, ape: .26, snake: .2, gudiao: .18 }]], ev: [[14, 'side', 'snake', 14], [32, 'elite', 'ape'], [50, 'flock', 'gudiao', 5], [70, 'ring', 'ape', 24], [82, 'elite', 'gudiao']] }] },
  { id: 'tianshan', n: '天山崑崙', book: '西山經', w: 2000, h: 1840, balls: 8, hard: 1.12, seg: [
    { boss: 'dijiang', sky: 'noon', mix: [[0, { qinyuan: 1 }], [22, { qinyuan: .78, huan: .22 }], [56, { qinyuan: .6, huan: .4 }]], ev: [[20, 'pairs', 'manman', 4], [40, 'ring', 'qinyuan', 20], [60, 'elite', 'huan'], [76, 'pairs', 'manman', 6]] },
    { boss: 'bifang', sky: 'dusk', mix: [[0, { qinyuan: .6, huan: .4 }], [36, { qinyuan: .5, huan: .3, manman: .1, zheng: .1 }]], ev: [[16, 'side', 'huan', 10], [36, 'elite', 'zheng'], [56, 'pairs', 'manman', 7], [76, 'ring', 'huan', 16]] },
    { boss: 'zhuyan', sky: 'dawn', mix: [[0, { qinyuan: .46, huan: .3, tulou: .24 }], [40, { qinyuan: .4, huan: .24, tulou: .28, zheng: .08 }]], ev: [[16, 'side', 'tulou', 8], [36, 'elite', 'tulou'], [56, 'ring', 'qinyuan', 34], [76, 'elite', 'zheng']] },
    { boss: 'qiongqi', sky: 'snow', mix: [[0, { qinyuan: .4, tulou: .3, tiangou: .2, manman: .1 }], [44, { qinyuan: .34, tulou: .28, tiangou: .24, bo: .08, zheng: .06 }]], ev: [[14, 'side', 'tiangou', 8], [34, 'elite', 'tiangou'], [54, 'side', 'bo', 5], [74, 'ring', 'tulou', 16]] },
    { boss: 'luwu', sky: 'night', mix: [[0, { qinyuan: .36, tulou: .28, tiangou: .24, bo: .12 }], [44, { qinyuan: .3, tulou: .26, tiangou: .24, bo: .12, zheng: .08 }]], ev: [[14, 'ring', 'qinyuan', 44], [32, 'elite', 'bo'], [50, 'side', 'tiangou', 14], [68, 'pairs', 'manman', 10], [82, 'elite', 'zheng']] }] },
  { id: 'beihai', n: '北海', book: '北山經', w: 1840, h: 2000, balls: 8, hard: 1.24, seg: [
    { boss: 'zhuhuai', sky: 'snow', mix: [[0, { ershu: 1 }], [22, { ershu: .82, shanhui: .18 }], [56, { ershu: .7, shanhui: .22, mengji: .08 }]], ev: [[20, 'side', 'ershu', 14], [40, 'elite', 'shanhui'], [58, 'flock', 'jingwei', 6], [76, 'ring', 'ershu', 24]] },
    { boss: 'feiyi', sky: 'dawn', mix: [[0, { ershu: .6, shanhui: .24, mengji: .16 }], [40, { ershu: .5, shanhui: .22, mengji: .18, jingwei: .1 }]], ev: [[16, 'ring', 'mengji', 8], [36, 'elite', 'mengji'], [56, 'side', 'shanhui', 8], [76, 'flock', 'jingwei', 9]] },
    { boss: 'heluo', sky: 'noon', mix: [[0, { ershu: .46, snake: .3, jingwei: .24 }], [40, { ershu: .4, snake: .3, jingwei: .2, linghu: .1 }]], ev: [[16, 'ring', 'snake', 16], [36, 'elite', 'linghu'], [56, 'flock', 'jingwei', 12], [76, 'side', 'snake', 14]] },
    { boss: 'xl', sky: 'fog', mix: [[0, { ershu: .4, snake: .34, mengji: .16, linghu: .1 }], [44, { ershu: .34, snake: .32, mengji: .2, linghu: .14 }]], ev: [[14, 'side', 'mengji', 8], [34, 'elite', 'snake'], [54, 'ring', 'ershu', 44], [74, 'elite', 'linghu']] },
    { boss: 'yuqiang', sky: 'storm', mix: [[0, { ershu: .34, snake: .26, mengji: .2, jingwei: .1, linghu: .1 }], [44, { ershu: .3, snake: .26, mengji: .2, shanhui: .12, linghu: .12 }]], ev: [[14, 'ring', 'mengji', 12], [32, 'elite', 'shanhui'], [50, 'flock', 'jingwei', 16], [68, 'side', 'linghu', 5], [82, 'elite', 'mengji']] }] },
  { id: 'donghai', n: '東海', book: '東山經', w: 2060, h: 1800, balls: 9, hard: 1.36, seg: [
    { boss: 'qique', sky: 'dawn', mix: [[0, { fish: 1 }], [22, { fish: .76, cong: .24 }], [56, { fish: .62, cong: .28, jelly: .1 }]], ev: [[20, 'side', 'fish', 16], [40, 'elite', 'cong'], [58, 'ring', 'jelly', 12], [76, 'side', 'cong', 10]] },
    { boss: 'fei', sky: 'noon', mix: [[0, { fish: .5, cong: .3, xiegou: .2 }], [40, { fish: .4, cong: .3, xiegou: .22, heyu: .08 }]], ev: [[16, 'ring', 'xiegou', 14], [36, 'elite', 'heyu'], [56, 'side', 'cong', 16], [76, 'elite', 'xiegou']] },
    { boss: 'tianwu', sky: 'rain', mix: [[0, { fish: .5, jelly: .3, crab: .1, yushi: .1 }], [44, { fish: .4, jelly: .28, crab: .16, yushi: .16 }]], ev: [[16, 'side', 'fish', 26], [36, 'elite', 'crab'], [56, 'ring', 'jelly', 18], [76, 'elite', 'yushi']] },
    { boss: 'kui', sky: 'storm', mix: [[0, { fish: .44, leishou: .2, crab: .16, yushi: .1, xiegou: .1 }], [44, { fish: .36, leishou: .22, jiao: .18, crab: .14, yushi: .1 }]], ev: [[14, 'side', 'leishou', 6], [34, 'elite', 'leishou'], [54, 'ring', 'fish', 34], [74, 'side', 'jiao', 5]] },
    { boss: 'yinglong', sky: 'night', rain: 1, mix: [[0, { fish: .36, leishou: .2, jiao: .24, yushi: .1, heyu: .1 }], [44, { fish: .3, leishou: .2, jiao: .28, yushi: .12, crab: .1 }]], ev: [[14, 'ring', 'jiao', 7], [32, 'elite', 'yushi'], [50, 'side', 'jiao', 7], [68, 'ring', 'leishou', 11], [82, 'elite', 'jiao']] }] },
  { id: 'zhongshan', n: '中山', book: '中山經', w: 1900, h: 1960, balls: 9, hard: 1.48, seg: [
    { boss: 'jiaochong', sky: 'dusk', mix: [[0, { juru: 1 }], [22, { juru: .8, shangao: .2 }], [56, { juru: .66, shangao: .22, lin: .12 }]], ev: [[20, 'ring', 'juru', 22], [40, 'elite', 'shangao'], [58, 'flock', 'zhen', 6], [76, 'side', 'lin', 6]] },
    { boss: 'fuzhu', sky: 'dawn', mix: [[0, { juru: .56, shangao: .2, lin: .16, zhen: .08 }], [40, { juru: .46, shangao: .2, lin: .2, zhen: .14 }]], ev: [[16, 'side', 'juru', 24], [36, 'elite', 'lin'], [56, 'ring', 'shangao', 12], [76, 'flock', 'zhen', 9]] },
    { boss: 'mafu', sky: 'fog', mix: [[0, { juru: .46, lin: .22, mingshe: .2, zhen: .12 }], [44, { juru: .38, lin: .22, mingshe: .24, zhen: .16 }]], ev: [[16, 'side', 'mingshe', 5], [36, 'elite', 'zhen'], [56, 'ring', 'lin', 14], [76, 'elite', 'mingshe']] },
    { boss: 'jimeng', sky: 'storm', mix: [[0, { juru: .4, mingshe: .24, xiqu: .12, shangao: .24 }], [44, { juru: .32, mingshe: .26, xiqu: .16, shangao: .14, zhen: .12 }]], ev: [[14, 'side', 'xiqu', 4], [34, 'elite', 'xiqu'], [54, 'ring', 'juru', 46], [74, 'side', 'mingshe', 7]] },
    { boss: 'wuluo', sky: 'night', mix: [[0, { juru: .32, mingshe: .24, xiqu: .16, lin: .28 }], [44, { juru: .28, mingshe: .24, xiqu: .18, lin: .16, zhen: .14 }]], ev: [[14, 'flock', 'zhen', 14], [32, 'elite', 'lin'], [50, 'ring', 'mingshe', 9], [68, 'side', 'xiqu', 6], [82, 'elite', 'xiqu']] }] },
  { id: 'dahuang', n: '大荒', book: '大荒經', w: 1960, h: 1960, balls: 9, hard: 1.62, dark: 1, seg: [
    { boss: 'xt', sky: 'ember', mix: [[0, { soldier: .7, shade: .3 }], [30, { soldier: .6, archer: .2, shade: .2 }]], ev: [[16, 'rows', 'soldier', 14], [36, 'riders', 'rider', 5], [56, 'elite', 'soldier'], [74, 'ring', 'soldier', 22]] },
    { boss: 'taotie', sky: 'ember', mix: [[0, { soldier: .5, firerat: .3, mian: .2 }], [44, { soldier: .4, firerat: .26, mian: .18, flesh: .1, ding: .06 }]], ev: [[14, 'side', 'firerat', 12], [34, 'elite', 'mian'], [54, 'nest', 'ding', 3], [74, 'ring', 'firerat', 22]] },
    { boss: 'kuafu', sky: 'dusk', mix: [[0, { firerat: .4, flesh: .16, archer: .2, shade: .24 }], [44, { firerat: .34, flesh: .2, archer: .22, shade: .24 }]], ev: [[14, 'riders', 'rider', 8], [34, 'elite', 'flesh'], [54, 'ring', 'flesh', 9], [74, 'side', 'firerat', 18]] },
    { boss: 'chiyou', sky: 'fog', mix: [[0, { soldier: .44, archer: .22, mian: .18, shade: .16 }], [44, { soldier: .38, archer: .22, mian: .18, ding: .08, flesh: .14 }]], ev: [[14, 'rows', 'soldier', 22], [32, 'elite', 'archer'], [50, 'riders', 'rider', 11], [68, 'ring', 'soldier', 34], [82, 'elite', 'ding']] },
    { boss: 'zy', sky: 'void', cycle: 22, mix: [[0, { shade: .5, flesh: .16, firerat: .34 }], [44, { shade: .44, flesh: .2, mian: .14, firerat: .22 }]], ev: [[14, 'ring', 'shade', 24], [32, 'elite', 'flesh'], [50, 'side', 'shade', 18], [68, 'elite', 'shade'], [82, 'ring', 'shade', 34]] }] },
];
export const MBY = Object.fromEntries(MAPS.map(m => [m.id, m])); export const MAP_IDS = MAPS.map(m => m.id); export const SEGN = 5;

/* ---------- 天色：mul 乘、add 加、sat 彩度、vig 暗角；fx 是飄在空中的東西 ---------- */
export const SKY = {
  dawn: { n: '晨', mul: [1.05, .99, .93], add: [.012, .004, .010], sat: 1, vig: [.42, .24, .26, .30] },
  noon: { n: '午', mul: [1, 1, 1], add: [0, 0, 0], sat: 1.02, vig: [.12, .16, .20, .26] },
  dusk: { n: '暮', mul: [1.07, .90, .76], add: [.012, 0, 0], sat: 1.04, vig: [.34, .10, .10, .40] },
  night: { n: '夜', mul: [.60, .68, .93], add: [.004, .010, .030], sat: .86, vig: [.03, .05, .16, .62], light: 1 },
  rain: { n: '雨', mul: [.84, .90, .95], add: [0, 0, .008], sat: .86, vig: [.08, .14, .20, .40], rain: 1 },
  storm: { n: '雷雨', mul: [.70, .76, .88], add: [0, 0, .010], sat: .80, vig: [.05, .08, .16, .52], rain: 1, light: .6 },
  snow: { n: '雪', mul: [.95, .99, 1.04], add: [.010, .012, .016], sat: .92, vig: [.30, .40, .52, .30], snow: 1 },
  fog: { n: '霧', mul: [.88, .90, .92], add: [.070, .074, .078], sat: .82, vig: [.62, .64, .64, .46], fog: 1 },
  ember: { n: '燼', mul: [1.10, .96, .90], add: [.020, .006, .002], sat: 1.06, vig: [.20, .03, .03, .50], ember: 1 },
  void: { n: '玄冥', mul: [.92, .86, 1.02], add: [.012, .004, .016], sat: .96, vig: [.06, .02, .08, .56], ember: 1 },
};
// 每張地圖平常飄著的東西
export const AIR = { qingqiu: 'petal', tianshan: 'ginkgo', beihai: 'snow', donghai: 'mote', zhongshan: 'maple', dahuang: 'ember' };

/* ---------- 景物：[圖, 數量, 碰撞半徑, 縮放, 變化數, 種在哪裡, 間距]
   L 陸地、W 水裡、S 岸邊、H 坡上、E 靠近邊界 ---------- */
export const PROPS = {
  qingqiu: [['cragM', 9, 26, 1, 2, 'H', 190], ['cragS', 12, 24, 1, 2, 'L', 150], ['taohua', 15, 11, 1, 2, 'L', 130], ['pine', 7, 12, 1, 2, 'E', 150], ['bamboo', 9, 15, 1, 2, 'E', 130], ['luwei', 18, 0, 1, 3, 'S', 34], ['lianye', 16, 0, 1, 3, 'W', 40], ['cao', 70, 0, 1, 3, 'L', 26], ['lan', 26, 0, 1, 3, 'L', 40], ['lingzhi', 9, 0, 1, 2, 'L', 60]],
  tianshan: [['goldM', 10, 26, 1, 2, 'H', 190], ['goldS', 12, 24, 1, 2, 'L', 150], ['ginkgo', 14, 12, 1, 2, 'L', 135], ['pine', 7, 12, 1, 2, 'E', 150], ['jade', 9, 22, 1, 2, 'L', 140], ['luwei', 12, 0, 1, 3, 'S', 34], ['qiucao', 74, 0, 1, 3, 'L', 26], ['ju', 26, 0, 1, 3, 'L', 40]],
  beihai: [['snowM', 11, 26, 1, 2, 'H', 190], ['snowS', 12, 24, 1, 2, 'L', 150], ['snowpine', 12, 12, 1, 2, 'L', 140], ['hanlin', 11, 10, 1, 2, 'L', 130], ['ice', 11, 20, 1, 2, 'S', 120], ['xuecao', 56, 0, 1, 3, 'L', 30]],
  donghai: [['reefM', 9, 26, 1, 2, 'W', 190], ['reefS', 13, 24, 1, 2, 'S', 150], ['pine', 8, 12, 1, 2, 'L', 150], ['wreck', 2, 34, 1, 1, 'S', 400], ['coral', 13, 14, 1, 2, 'W', 110], ['luwei', 20, 0, 1, 3, 'S', 34], ['bei', 34, 0, 1, 3, 'L', 40], ['cao', 26, 0, .9, 3, 'L', 34]],
  zhongshan: [['jiangM', 10, 26, 1, 2, 'H', 190], ['jiangS', 12, 24, 1, 2, 'L', 150], ['maple', 16, 12, 1, 2, 'L', 130], ['pine', 6, 12, 1, 2, 'E', 150], ['pagoda', 3, 34, 1, 1, 'L', 380], ['lantern', 8, 11, 1, 1, 'L', 170], ['luwei', 14, 0, 1, 3, 'S', 34], ['qiucao', 54, 0, 1, 3, 'L', 28], ['ju', 20, 0, 1, 3, 'L', 40], ['lingzhi', 14, 0, 1, 2, 'L', 50]],
  dahuang: [['huangM', 10, 26, 1, 2, 'H', 190], ['huangS', 12, 24, 1, 2, 'L', 150], ['burnt', 13, 11, 1, 2, 'L', 130], ['blackx', 10, 20, 1, 2, 'L', 130], ['ribs', 5, 0, 1, 2, 'L', 260], ['skull', 5, 28, 1, 1, 'L', 260], ['pillar', 6, 16, 1, 1, 'L', 210], ['yujin', 34, 0, 1, 3, 'L', 44]],
};
const WIDE = { cragM: 34, goldM: 34, snowM: 34, jiangM: 34, huangM: 34, reefM: 34, cragS: 22, goldS: 22, snowS: 22, jiangS: 22, huangS: 22, reefS: 22, pagoda: 0, wreck: 38 }; // 寬的山石左右再各補一個碰撞圈
export const TALL = new Set(['cragM', 'goldM', 'snowM', 'jiangM', 'huangM', 'reefM', 'taohua', 'pine', 'bamboo', 'ginkgo', 'maple', 'snowpine', 'hanlin', 'burnt', 'pagoda', 'pillar', 'lantern', 'luwei', 'blackx', 'jade', 'ice', 'ribs', 'wreck', 'skull', 'coral']);
export const SWAY = { taohua: .012, pine: .010, bamboo: .024, ginkgo: .012, maple: .012, snowpine: .006, cao: .05, lan: .045, qiucao: .055, ju: .04, luwei: .05, xuecao: .03 };

export function layout(S, seed) {
  const R = new Rng(seed), rocks = [], decor = [], cx = S.w / 2, cy = S.h / 2, m = maskOf(S, seed), K = m.width / S.w, D = m.getContext ? m.getContext('2d').getImageData?.(0, 0, m.width, m.height)?.data : null, at = (x, y, c) => D ? D[(clamp(y * K | 0, 0, m.height - 1) * m.width + clamp(x * K | 0, 0, m.width - 1)) * 4 + c] / 255 : 0;
  const fits = (z, x, y) => { const w = at(x, y, 0), p = at(x, y, 1), h = at(x, y, 2), e = Math.min(x, y, S.w - x, S.h - y); return z === 'W' ? w > .62 : z === 'S' ? w > .30 && w < .56 : z === 'H' ? h > .30 && w < .28 && p < .3 : z === 'E' ? e < 330 && w < .28 && p < .3 : w < .28 && p < .3; };
  for (const [art, n, r, s, fr, z, gap] of PROPS[S.id] || []) for (let i = 0; i < n; i++) for (let t = 0; t < 60; t++) { const x = R.r(46, S.w - 46), y = R.r(70, S.h - 34); if (hyp(x - cx, y - cy) < (r || TALL.has(art) ? 190 : 50)) continue; if (Math.min(x, S.w - x) < 130 && Math.min(y, S.h - y) < 130 && r) continue; if (!fits(z, x, y) && (t < 32 || z === 'W' || z === 'S')) continue; const L = r || TALL.has(art) ? rocks : decor; if (rocks.some(o => o.art && hyp(o.x - x, (o.y - y) * 1.25) < (r ? Math.max(gap, o.gap) * .5 + (o.art === art ? gap * .5 : 0) : o.r + 22))) continue; if (!r && decor.some(o => hyp(o.x - x, o.y - y) < gap)) continue; const q = { x, y, r, art, gap, f: R.i(0, fr - 1), s: s * R.r(.9, 1.12), fl: R.sign(), ph: R.r(0, TAU) }; (r || art === 'ribs' ? rocks : decor).push(q); if (WIDE[art]) for (const d of [-1, 1]) rocks.push({ x: x + d * WIDE[art] * q.s, y: y - 2, r: r * .82, art: null, gap: 0 }); break; }
  return { rocks, decor };
}
