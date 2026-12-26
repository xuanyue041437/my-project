// 遊戲裡所有的數字都在這裡。畫面上的戰鬥、三選一的卡片、兵器譜，讀的是同一份資料，所以書上寫多少就是多少。
import { fmt, pct } from './util.js';

export * from './elements.js';
export * from './arsenal.js';

/* ---------- 心法：畫理 ---------- */
export const ARTS = {
  gu: { n: '骨法', g: '骨', src: '謝赫六法之二「骨法用筆」', k: 'dmg', v: [.10, .20, .30, .40, .50], t: v => `所有傷害 +${pct(v)}` },
  fei: { n: '飛白', g: '飛', src: '枯筆疾行時留下的白', k: 'cd', v: [.07, .14, .21, .28, .35], t: v => `所有兵器冷卻 −${pct(v)}` },
  ying: { n: '經營', g: '營', src: '謝赫六法之五「經營位置」', k: 'area', v: [.09, .18, .27, .36, .45], t: v => `所有攻擊範圍 +${pct(v)}` },
  dian: { n: '點睛', g: '睛', src: '張僧繇畫龍點睛', k: 'crit', v: [.07, .14, .21, .28, .35], t: v => `爆擊率 +${pct(v)}（基礎 5%）` },
  jiao: { n: '焦墨', g: '焦', src: '墨分五色裡最濃的一色', k: 'cdmg', v: [.25, .5, .75, 1, 1.25], t: v => `爆擊傷害 +${pct(v)}（基礎 200%）` },
  cai: { n: '賦彩', g: '彩', src: '謝赫六法之四「隨類賦彩」', k: 'react', v: [.25, .5, .75, 1, 1.25], t: v => `破墨威力 +${pct(v)}` },
  mo: { n: '模寫', g: '模', src: '謝赫六法之六「傳移模寫」', k: 'amt', v: [1, 1, 2, 2, 3], k2: 'dmg', v2: [0, .06, .06, .12, .12], t: (v, i) => `投射數量 +${v}${[0, .06, .06, .12, .12][i] ? `，所有傷害 +${pct([0, .06, .06, .12, .12][i])}` : ''}` },
  ji: { n: '積墨', g: '積', src: '一層乾了再上一層', k: 'dur', v: [.14, .28, .42, .56, .70], t: v => `持續時間 +${pct(v)}` },
  biao: { n: '裝裱', g: '裱', src: '讓畫站得住的功夫', k: 'hp', v: [20, 40, 60, 80, 100], t: v => `生命上限 +${v}，拿到時立刻回復 20` },
  bai: { n: '留白', g: '白', src: '不畫的地方也是畫', k: 'arm', v: [.06, .12, .18, .24, .30], t: v => `受到的傷害 −${pct(v)}` },
  qi: { n: '氣韻', g: '韻', src: '謝赫六法之首「氣韻生動」', k: 'regen', v: [.5, 1, 1.5, 2, 2.5], t: v => `每秒回復 ${fmt(v)} 點生命` },
  si: { n: '遊絲', g: '絲', src: '顧愷之「高古遊絲描」', k: 'spd', v: [.06, .12, .18, .24, .30], k2: 'dash', v2: [.08, .16, .24, .32, .40], t: (v, i) => `移動速度 +${pct(v)}，輕功冷卻 −${pct([.08, .16, .24, .32, .40][i])}` },
  ju: { n: '聚墨', g: '聚', src: '落筆之前先凝神', k: 'pick', v: [.3, .6, .9, 1.2, 1.5], k2: 'xp', v2: [.05, .10, .15, .20, .25], t: (v, i) => `拾取範圍 +${pct(v)}，經驗 +${pct([.05, .10, .15, .20, .25][i])}` },
};

export const ART_IDS = Object.keys(ARTS);

/* ---------- 角色 ---------- */
// hb 是判定點：敵彈要碰到這一小圈才算打中
export const HERO = { hp: 100, spd: 134, pick: 60, crit: .05, cdmg: 2, dashCd: 3.6, dashD: 118, inv: .55, r: 8, hb: 3.5 };
export const needXp = lv => Math.round(5 + lv * 4.6 + lv * lv * .44);
export const UPS = { // 文房四寶：永久加成
  bi: { n: '筆', k: 'dmg', v: .03, max: 5, t: i => `所有傷害 +${i * 3}%` }, mo: { n: '墨', k: 'xp', v: .04, max: 5, t: i => `經驗 +${i * 4}%` },
  zhi: { n: '紙', k: 'hp', v: 8, max: 5, t: i => `生命上限 +${i * 8}` }, yan: { n: '硯', k: 'reroll', v: 1, max: 3, t: i => `每局多 ${i} 次重抽` },
};
export const UPCOST = [12, 25, 45, 70, 100];

/* ---------- 難度：用墨色分 ---------- */
export const DIFF = {
  dan: { n: '淡墨', hp: .78, dmg: .65, spd: .94, retry: 99, ink: .7, d: '敵人生命 −22%、傷害 −35%。倒下可以無限次重畫這一卷。' },
  nong: { n: '濃墨', hp: 1, dmg: 1, spd: 1, retry: 2, ink: 1, d: '標準難度。一局可以重畫兩次。' },
  jiao: { n: '焦墨', hp: 1.25, dmg: 1.3, spd: 1.06, retry: 0, ink: 1.6, d: '敵人生命 +25%、傷害 +30%、速度 +6%。倒下就結束。' },
};

/* ---------- 妖獸 ----------
   src 引用的是《山海經》原文。hp、dmg 是第一卷之前的基礎值，越後面的卷會再乘上去 */
export const FOES = {
  rat: { n: '墨鼠', hp: 11, dmg: 7, spd: 60, r: 9, xp: 1, m: 1, how: '成群靠近，本身很弱。', src: '沒洗的筆尖滴下來的' },
  /* 青丘 */
  ape: { n: '狌狌', hp: 28, dmg: 11, spd: 42, r: 13, xp: 2, m: 1.6, how: '走近後蹲下 0.6 秒，接著跳撲。', src: '《南山經》「其狀如禺而白耳，伏行人走」' },
  bird: { n: '灌灌', hp: 8, dmg: 7, spd: 165, r: 8, xp: 1, m: .6, fly: 1, how: '排成一列橫越畫面，不會轉彎。', src: '《南山經》「其狀如鳩，其音若呵」' },
  turtle: { n: '旋龜', hp: 74, dmg: 13, spd: 25, r: 18, xp: 4, m: 5, how: '龜殼朝前，正面受到的指向傷害 −75%。繞到背後，或用範圍、迴旋攻擊。', src: '《南山經》「其狀如龜而鳥首虺尾」' },
  /* 天山 */
  huan: { n: '讙', hp: 30, dmg: 10, spd: 104, r: 12, xp: 2, m: 1.3, how: '跑得快，路線是之字形，偶爾停下來張望。', src: '《西山經》「其狀如狸，一目而三尾」' },
  manman: { n: '蠻蠻', hp: 26, dmg: 10, spd: 86, r: 10, xp: 2, m: 1, fly: 1, how: '兩隻一組，中間連著一條線，碰到會受傷。打倒其中一隻，線就斷了。', src: '《西山經》「其狀如鳧，而一翼一目，相得乃飛」' },
  huang: { n: '黃囊', hp: 58, dmg: 12, spd: 118, r: 16, xp: 3, m: 2.4, how: '沿著直線彈來彈去，撞到邊緣或石頭就換方向。', src: '帝江抖落下來的，也會跳舞' },
  /* 章莪 */
  firerat: { n: '火鼠', hp: 15, dmg: 18, spd: 84, r: 9, xp: 2, m: 1, how: '衝到身邊停 0.7 秒後爆炸，半徑 52。', src: '《神異經》說牠住在不熄的火裡，毛可以織布' },
  crow: { n: '火鴉', hp: 24, dmg: 9, spd: 66, r: 11, xp: 2, m: 1, fly: 1, how: '保持距離，瞄準之後射出一枚火羽。打倒牠，火羽會跟著熄滅。', src: '背著火飛的烏鴉' },
  zheng: { n: '猙', hp: 92, dmg: 17, spd: 52, r: 19, xp: 5, m: 5, how: '畫出一條紅線，0.8 秒後沿線衝撞。', src: '《西山經》「其狀如赤豹，五尾一角，其音如擊石」' },
  /* 邽山 */
  shanhui: { n: '山揮', hp: 52, dmg: 13, spd: 88, r: 13, xp: 3, m: 1.8, how: '跟你保持距離，朝你丟石頭，紅圈出現 1 秒後落地。', src: '《北山經》「其狀如犬而人面，善投，見人則笑，其行如風」' },
  gudiao: { n: '蠱雕', hp: 82, dmg: 17, spd: 92, r: 17, xp: 5, m: 3, fly: 1, how: '在你頭上盤旋，畫出一條紅線，再俯衝下來。', src: '《南山經》「其狀如雕而有角，其音如嬰兒之音，是食人」' },
  /* 流波 */
  fish: { n: '文鰩', hp: 17, dmg: 9, spd: 118, r: 9, xp: 1, m: .8, fly: 1, how: '成群擺尾前進，路線是波浪形。', src: '《西山經》「狀如鯉魚，魚身而鳥翼」' },
  jelly: { n: '海月', hp: 36, dmg: 9, spd: 30, r: 13, xp: 2, m: 1.4, fly: 1, how: '死的時候向四方吐出毒刺，飛一小段就會消失。', src: '浮在水面的一輪月亮' },
  crab: { n: '大蟹', hp: 150, dmg: 17, spd: 46, r: 25, xp: 6, m: 9, how: '橫著走，不會被擊退。', src: '《海內北經》「大蟹在海中」' },
  /* 太山 */
  xiegou: { n: '絜鉤', hp: 24, dmg: 9, spd: 74, r: 11, xp: 2, m: .9, fly: 1, how: '一邊飛一邊滴毒，地上的毒會留 3 秒。', src: '《東山經》「其狀如鳧而鼠尾，善登木，見則其國多疫」' },
  cong: { n: '從從', hp: 38, dmg: 12, spd: 112, r: 13, xp: 2, m: 1.8, how: '成群包抄，快追上時會加速撲一下。', src: '《東山經》「其狀如犬，六足」' },
  heyu: { n: '合窳', hp: 128, dmg: 19, spd: 48, r: 22, xp: 6, m: 7, how: '畫出一條很寬的紅線，然後一路撞過去。', src: '《東山經》「其狀如彘而人面，黃身而赤尾，其音如嬰兒」' },
  /* 常羊 */
  soldier: { n: '陰兵', hp: 42, dmg: 12, spd: 40, r: 12, xp: 2, m: 2, how: '列陣前進。靠近後先收矛 0.5 秒，再向前刺。', src: '忘了自己已經死掉的兵' },
  archer: { n: '弓手', hp: 30, dmg: 12, spd: 38, r: 12, xp: 3, m: 1.6, how: '朝你腳下射箭，紅圈出現 0.9 秒後落地。', src: '箭囊裡永遠還有一支' },
  drummer: { n: '鼓吏', hp: 86, dmg: 9, spd: 30, r: 14, xp: 6, m: 3, how: '鼓聲讓 150 以內的敵人速度 +45%。優先解決。', src: '鼓還在響，仗就沒打完' },
  rider: { n: '鬼騎', hp: 76, dmg: 19, spd: 290, r: 20, xp: 4, m: 7, how: '整排騎兵沿著紅線衝過畫面。', src: '馬蹄聲先到，人才到' },
  /* 鉤吾 */
  ding: { n: '銅鼎', hp: 160, dmg: 14, spd: 25, r: 21, xp: 7, m: 9, how: '走得很慢，從鼎口往你的四周噴出三團火。', src: '《呂氏春秋》「周鼎著饕餮，有首無身」' },
  mian: { n: '銅面', hp: 60, dmg: 15, spd: 38, r: 16, xp: 4, m: 2.4, fly: 1, how: '眼睛亮起來時會瞄準你，1 秒後沿著紅線射出一道光。', src: '眼睛往外凸，看得比誰都遠' },
  flesh: { n: '視肉', hp: 105, dmg: 13, spd: 38, r: 21, xp: 3, m: 3, how: '打倒後分裂成兩隻小的，再打倒再分裂一次。', src: '《海外南經》郭璞注「聚肉形如牛肝，有兩目」' },
  /* 共工臺 */
  toad: { n: '毒蟾', hp: 50, dmg: 12, spd: 0, r: 14, xp: 3, m: 2.4, how: '一跳一跳前進，落地留下毒液 3 秒。', src: '相柳腳邊長大的' },
  snake: { n: '虺', hp: 62, dmg: 11, spd: 82, r: 10, xp: 3, m: 2, how: '蛇行接近，身體比看起來長。', src: '還沒長大的蛇' },
  jar: { n: '蠱甕', hp: 135, dmg: 9, spd: 0, r: 18, xp: 8, m: 99, how: '不會動，每 2.6 秒放出三隻蠱。越早打破越好。', src: '別問裡面養了什麼' },
  bug: { n: '蠱', hp: 9, dmg: 6, spd: 96, r: 6, xp: 1, m: .5, fly: 1, how: '小而快，成群出現。', src: '百蟲相食，剩下的那一隻' },
  /* 崑崙 */
  tulou: { n: '土螻', hp: 86, dmg: 17, spd: 66, r: 17, xp: 4, m: 4, how: '低頭 0.55 秒，再往前猛頂一小段。', src: '《西山經》「其狀如羊而四角，是食人」' },
  qinyuan: { n: '欽原', hp: 16, dmg: 10, spd: 128, r: 9, xp: 1, m: .7, fly: 1, how: '一窩一窩飛來，停一下，再直直螫過去。', src: '《西山經》「其狀如蜂，大如鴛鴦」' },
  bo: { n: '駮', hp: 104, dmg: 18, spd: 78, r: 19, xp: 5, m: 6, how: '畫出一條很長的紅線，快馬一樣衝過去，再回頭衝一次。', src: '《西山經》「其狀如馬而白身黑尾，一角，虎牙爪，是食虎豹」' },
  /* 凶犁 */
  jiao: { n: '蛟', hp: 112, dmg: 14, spd: 98, r: 13, xp: 5, m: 4, fly: 1, how: '在空中蜿蜒，長長的身體碰到也會受傷。', src: '郭璞注「似蛇而四腳，小頭細頸」' },
  yushi: { n: '雨師妾', hp: 74, dmg: 9, spd: 34, r: 14, xp: 5, m: 2, how: '在你腳下招來一片雨，站在雨裡會變慢、會扣血。', src: '《海外東經》「其為人黑，兩手各操一蛇」' },
  leishou: { n: '雷獸', hp: 100, dmg: 15, spd: 62, r: 18, xp: 5, m: 5, how: '吼一聲，落雷排成一線往你劈過來。', src: '《大荒東經》「橛以雷獸之骨，聲聞五百里」' },
  /* 鍾山 */
  shade: { n: '影', hp: 66, dmg: 14, spd: 92, r: 12, xp: 3, m: 1.6, how: '白天幾乎不動，入夜後全速追來。', src: '畫壞的草稿，長得很像你' },
  tiangou: { n: '天狗', hp: 70, dmg: 14, spd: 104, r: 14, xp: 3, m: 2.4, how: '繞到你的側面，再撲過來。夜裡跑得更快。', src: '《西山經》「其狀如狸而白首，其音如榴榴」' },
  dummy: { n: '木人', hp: 1e12, dmg: 0, spd: 0, r: 13, xp: 0, m: 9999, hide: 1, how: '試招用的木人。', src: '' },
};
export const AFFIX = { xun: { n: '迅', d: '速度 +40%' }, jian: { n: '堅', d: '受到的傷害 −35%' }, lie: { n: '裂', d: '死時爆出八枚敵彈' }, yu: { n: '癒', d: '每秒回復 2% 生命' } };

/* ---------- 一局七卷 ----------
   難度跟著「第幾卷」走，跟選了哪一幅畫無關。boss 是首領的生命，bd 是首領的傷害 */
export const DEPTH = [
  { ord: '第一卷', time: 105, hp: 1.4, dmg: 1.15, bhp: 5200, bd: 14, sp: 1.06, cap: [20, 60], rate: [2.0, 4.6] },
  { ord: '第二卷', time: 115, hp: 3.4, dmg: 1.4, bhp: 15200, bd: 14, sp: 1.08, cap: [32, 80], rate: [2.8, 5.8] },
  { ord: '第三卷', time: 125, hp: 8.5, dmg: 1.7, bhp: 50000, bd: 21, sp: 1.1, cap: [42, 98], rate: [3.3, 7.0] },
  { ord: '第四卷', time: 130, hp: 18, dmg: 2, bhp: 90000, bd: 22, sp: 1.12, cap: [50, 112], rate: [3.7, 7.8] },
  { ord: '第五卷', time: 135, hp: 35, dmg: 2.2, bhp: 190000, bd: 25, sp: 1.14, cap: [58, 128], rate: [4.4, 9.0] },
  { ord: '第六卷', time: 140, hp: 58, dmg: 2.2, bhp: 270000, bd: 25, sp: 1.15, cap: [58, 130], rate: [4.4, 9.2] },
  { ord: '第七卷', time: 145, hp: 84, dmg: 2.2, bhp: 420000, bd: 26, sp: 1.16, cap: [62, 134], rate: [4.5, 9.4] },
];
export const STAGES = [
  { id: 'qingqiu', balls: 8, n: '青丘', fmt: '斗方', w: 1240, h: 1240, boss: 'fox', line: '墨未乾，獸先醒。', src: '《南山經》「有獸焉，其狀如狐而九尾，其音如嬰兒」', p0: [.945, .93, .88], p1: [.85, .86, .77], m0: [.26, .36, .31], m1: [.42, .50, .39], fleck: 0, weave: 0,
    mix: [[0, { rat: 1 }], [20, { rat: .84, ape: .16 }], [48, { rat: .7, ape: .22, turtle: .08 }], [80, { rat: .58, ape: .3, turtle: .12 }]], ev: [[26, 'flock', 'bird', 8], [44, 'ring', 'rat', 20], [58, 'elite', 'ape'], [72, 'flock', 'bird', 12], [90, 'ring', 'ape', 14]] },
  { id: 'tianshan', balls: 8, n: '天山', fmt: '橫披', w: 1500, h: 1040, boss: 'dijiang', line: '牠沒有臉，所以每一步都是表情。', src: '《西山經》「六足四翼，渾敦無面目，是識歌舞」', p0: [.965, .935, .85], p1: [.93, .84, .67], m0: [.42, .27, .13], m1: [.62, .44, .24], fleck: 1, weave: 0,
    mix: [[0, { rat: 1 }], [18, { rat: .78, huan: .22 }], [44, { rat: .58, huan: .24, manman: .18 }], [76, { rat: .42, huan: .28, manman: .2, huang: .1 }]], ev: [[24, 'pairs', 'manman', 4], [42, 'ring', 'rat', 20], [58, 'elite', 'huan'], [72, 'pairs', 'manman', 6], [90, 'nest', 'huang', 6]] },
  { id: 'zhange', balls: 9, n: '章莪', fmt: '立軸', w: 940, h: 1660, boss: 'bifang', line: '火從不該有火的地方燒起來。', src: '《西山經》「其狀如鶴，一足，赤文青質而白喙」', p0: [.95, .895, .80], p1: [.88, .77, .62], m0: [.35, .15, .11], m1: [.55, .29, .18], fleck: 1, weave: 0,
    mix: [[0, { rat: .7, firerat: .3 }], [25, { rat: .5, firerat: .25, crow: .25 }], [60, { firerat: .35, crow: .3, zheng: .08, rat: .27 }], [92, { firerat: .4, crow: .32, zheng: .12, ape: .16 }]], ev: [[22, 'side', 'firerat', 9], [42, 'elite', 'zheng'], [56, 'flock', 'crow', 7], [74, 'ring', 'firerat', 20], [96, 'elite', 'crow']] },
  { id: 'guishan', balls: 8, n: '邽山', fmt: '條屏', w: 1000, h: 1580, boss: 'qiongqi', line: '聽見兩個人爭吵，牠就吃掉有理的那一個。', src: '《海內北經》「窮奇狀如虎，有翼，食人從首始」', p0: [.925, .875, .84], p1: [.80, .69, .66], m0: [.26, .13, .16], m1: [.46, .28, .28], fleck: 0, weave: .3,
    mix: [[0, { rat: .7, ape: .3 }], [25, { rat: .5, ape: .3, shanhui: .2 }], [60, { rat: .36, ape: .36, shanhui: .2, gudiao: .08 }], [92, { rat: .26, ape: .4, shanhui: .22, gudiao: .12 }]], ev: [[20, 'side', 'ape', 7], [40, 'elite', 'shanhui'], [56, 'flock', 'gudiao', 3], [74, 'ring', 'ape', 18], [96, 'elite', 'gudiao']] },
  { id: 'liubo', balls: 9, n: '流波', fmt: '手卷', w: 1960, h: 860, boss: 'kui', line: '海上有鼓聲，每一聲都只用一隻腳。', src: '《大荒東經》「其光如日月，其聲如雷，其名曰夔」', p0: [.88, .905, .90], p1: [.73, .80, .81], m0: [.12, .20, .30], m1: [.25, .36, .46], fleck: 0, weave: .6,
    mix: [[0, { fish: .8, rat: .2 }], [28, { fish: .62, jelly: .3, crab: .08 }], [70, { fish: .5, jelly: .3, crab: .12, crow: .08 }], [100, { fish: .46, jelly: .3, crab: .16, crow: .08 }]], ev: [[20, 'side', 'fish', 16], [46, 'elite', 'crab'], [62, 'ring', 'jelly', 16], [84, 'side', 'fish', 24], [104, 'elite', 'jelly'], [112, 'ring', 'fish', 26]] },
  { id: 'taishan', balls: 8, n: '太山', fmt: '橫幅', w: 1700, h: 1020, boss: 'fei', line: '牠走過的地方，水乾了，草枯了。', src: '《東山經》「行水則竭，行草則死，見則天下大疫」', p0: [.90, .90, .79], p1: [.74, .76, .58], m0: [.20, .23, .12], m1: [.40, .42, .24], fleck: 0, weave: .5,
    mix: [[0, { rat: .5, cong: .5 }], [28, { rat: .25, cong: .45, xiegou: .3 }], [70, { rat: .12, cong: .48, xiegou: .3, heyu: .1 }], [100, { cong: .52, xiegou: .32, heyu: .16 }]], ev: [[20, 'side', 'cong', 10], [44, 'elite', 'heyu'], [62, 'ring', 'xiegou', 16], [84, 'side', 'cong', 16], [104, 'elite', 'cong'], [112, 'ring', 'cong', 20]] },
  { id: 'changyang', balls: 8, n: '常羊', fmt: '團扇', w: 1420, h: 1420, round: 1, boss: 'xt', line: '他沒有頭，所以不知道自己輸了。', src: '《海外西經》「以乳為目，以臍為口，操干戚以舞」', p0: [.90, .84, .70], p1: [.77, .67, .49], m0: [.18, .12, .10], m1: [.34, .24, .17], fleck: 0, weave: 1,
    mix: [[0, { soldier: .8, rat: .2 }], [30, { soldier: .66, archer: .24, drummer: .04, rat: .06 }], [75, { soldier: .56, archer: .28, drummer: .06, zheng: .1 }], [110, { soldier: .5, archer: .3, drummer: .07, zheng: .13 }]], ev: [[18, 'rows', 'soldier', 14], [36, 'riders', 'rider', 5], [54, 'elite', 'soldier'], [68, 'ring', 'soldier', 26], [88, 'riders', 'rider', 7], [102, 'elite', 'drummer'], [120, 'riders', 'rider', 9]] },
  { id: 'gouwu', balls: 8, n: '鉤吾', fmt: '金文拓', w: 1360, h: 1360, boss: 'taotie', line: '牠什麼都吃，最後只剩下一張嘴。', src: '《北山經》「其狀如羊身人面，其目在腋下，虎齒人爪」', p0: [.875, .895, .835], p1: [.66, .74, .66], m0: [.07, .19, .17], m1: [.19, .37, .31], fleck: 1, weave: .4,
    mix: [[0, { soldier: .6, rat: .4 }], [30, { soldier: .5, mian: .22, rat: .28 }], [75, { soldier: .44, mian: .24, flesh: .1, ding: .05, rat: .17 }], [105, { soldier: .42, mian: .26, flesh: .14, ding: .08, rat: .1 }]], ev: [[18, 'rows', 'soldier', 14], [38, 'nest', 'ding', 3], [54, 'elite', 'mian'], [68, 'ring', 'soldier', 26], [88, 'nest', 'mian', 7], [102, 'elite', 'ding'], [118, 'ring', 'flesh', 12]] },
  { id: 'gonggong', balls: 8, n: '共工臺', fmt: '冊頁', w: 1420, h: 1120, boss: 'xl', line: '牠爬過的地方，就不再是地。', src: '《海外北經》「相柳之所抵，厥為澤谿」', p0: [.885, .89, .77], p1: [.73, .76, .56], m0: [.13, .19, .13], m1: [.27, .34, .21], fleck: 0, weave: .3,
    mix: [[0, { bug: .5, toad: .3, snake: .2 }], [35, { bug: .4, toad: .3, snake: .26, jar: .04 }], [80, { bug: .36, toad: .28, snake: .28, jar: .05, crab: .03 }], [112, { bug: .3, toad: .3, snake: .32, jar: .06, crab: .02 }]], ev: [[16, 'nest', 'jar', 3], [38, 'elite', 'toad'], [56, 'ring', 'snake', 18], [76, 'nest', 'jar', 4], [94, 'elite', 'snake'], [118, 'ring', 'bug', 44]] },
  { id: 'kunlun', balls: 8, n: '崑崙', fmt: '通景屏', w: 1520, h: 1240, boss: 'luwu', line: '天上的花園有人看守，他有九條尾巴。', src: '《西山經》「其神狀虎身而九尾，人面而虎爪，司天之九部」', p0: [.935, .955, .935], p1: [.79, .885, .86], m0: [.13, .32, .33], m1: [.33, .54, .52], fleck: .6, weave: 0,
    mix: [[0, { qinyuan: .6, tulou: .4 }], [35, { qinyuan: .5, tulou: .32, cong: .18 }], [80, { qinyuan: .42, tulou: .3, bo: .1, cong: .18 }], [112, { qinyuan: .36, tulou: .32, bo: .16, cong: .16 }]], ev: [[16, 'side', 'qinyuan', 18], [38, 'elite', 'tulou'], [56, 'ring', 'tulou', 14], [76, 'side', 'bo', 6], [94, 'elite', 'bo'], [118, 'ring', 'qinyuan', 40]] },
  { id: 'xiongli', balls: 8, n: '凶犁', fmt: '中堂', w: 1540, h: 1540, boss: 'yinglong', line: '牠打贏了仗，卻再也回不了天上。', src: '《大荒東經》「應龍處南極，殺蚩尤與夸父，不得復上」', p0: [.855, .88, .915], p1: [.64, .71, .80], m0: [.07, .11, .23], m1: [.19, .26, .41], fleck: 0, weave: .5, rain: 1,
    mix: [[0, { fish: .59, jelly: .25, leishou: .16 }], [38, { fish: .45, jelly: .2, leishou: .13, yushi: .08, jiao: .14 }], [85, { fish: .39, jelly: .17, leishou: .15, yushi: .1, jiao: .19 }], [118, { fish: .34, jelly: .17, leishou: .17, yushi: .1, jiao: .22 }]], ev: [[20, 'side', 'fish', 26], [42, 'elite', 'leishou'], [62, 'ring', 'jiao', 8], [82, 'elite', 'yushi'], [104, 'side', 'jiao', 8], [122, 'elite', 'jiao'], [132, 'ring', 'leishou', 12]] },
  { id: 'zhongshan', balls: 9, n: '鍾山', fmt: '拓本', w: 1460, h: 1460, boss: 'zy', line: '牠睜眼是白天，閉眼是夜晚。而你，還沒有眼睛。', src: '《海外北經》「視為晝，瞑為夜，吹為冬，呼為夏」', p0: [.93, .925, .91], p1: [.83, .82, .80], m0: [.23, .05, .06], m1: [.42, .13, .10], fleck: .5, weave: 0, cycle: 22,
    mix: [[0, { shade: .5, flesh: .16, rat: .34 }], [40, { shade: .42, flesh: .18, tiangou: .2, crow: .1, bug: .1 }], [85, { shade: .38, flesh: .2, tiangou: .22, zheng: .08, archer: .12 }], [120, { shade: .38, flesh: .22, tiangou: .24, zheng: .08, mian: .08 }]], ev: [[24, 'ring', 'shade', 20], [44, 'elite', 'flesh'], [64, 'side', 'tiangou', 12], [82, 'elite', 'tiangou'], [104, 'ring', 'shade', 34], [122, 'elite', 'shade'], [136, 'side', 'tiangou', 16]] },
];
// 每一卷可以選的畫：前五卷二選一，最後兩卷固定
export const ROUTE = [['qingqiu', 'tianshan'], ['zhange', 'guishan'], ['liubo', 'taishan'], ['changyang', 'gouwu'], ['gonggong', 'kunlun'], ['xiongli'], ['zhongshan']];
export const LAST = ROUTE.length;
const SBY = Object.fromEntries(STAGES.map(s => [s.id, s])), SM = new Map();
export const depthOf = id => ROUTE.findIndex(r => r.includes(id));
export const stageOf = (id, d = depthOf(id)) => { const k = id + d; if (!SM.has(k)) SM.set(k, { ...SBY[id], ...DEPTH[d] }); return SM.get(k); };
// 一局走過的路：run.path 記著每一卷選了哪一幅；沒記到的就用第一個
export const stageAt = (run, i = run.stage) => { const d = i % LAST; return stageOf(run.path?.[i] || ROUTE[d][0], d); };
export const BOSSES = {
  fox: { n: '九尾狐', k: 1, r: 27, art: 'p_fox', src: '《南山經》「其狀如狐而九尾，其音如嬰兒」', how: '扇形尾掃、三連撲、追著你跑的狐火。剩一半生命時分出兩個幻影，幻影沒有影子。' },
  dijiang: { n: '帝江', k: 1, r: 36, art: 'p_dijiang', src: '《西山經》「其狀如黃囊，赤如丹火，六足四翼」', how: '跟著節拍跳舞，紅圈照著拍子一格一格亮起來。落地會震出一圈浪，從缺口走出去。剩一半生命時張開四翼，兩道風線繞著牠轉。' },
  bifang: { n: '畢方', k: 1, r: 26, art: 'p_bifang', src: '《西山經》「有鳥焉，其狀如鶴，一足」', how: '單足落地會震出一圈火羽；在紙上劃出燃燒的長線；半血後繞圈放火，再從圈心俯衝。' },
  qiongqi: { n: '窮奇', k: 1, r: 34, art: 'p_qiongqi', src: '《海內北經》「狀如虎，有翼，食人從首始」', how: '連撲三次，每次落地都甩出風刃；飛上天，影子停在哪裡就撲到哪裡。半血後拍翅把你吹開，整排風刃從邊緣掃進來。' },
  kui: { n: '夔', k: 1, r: 40, art: 'p_kui', src: '《大荒東經》「狀如牛，蒼身而無角，一足」', how: '每跳一次就震出一圈浪，從缺口走出去，或用輕功穿過去；鼓聲一到，紅圈裡就會落雷。半血後湧來的潮水，可以從缺口走，也可以用兵器劈開。' },
  fei: { n: '蜚', k: 1, r: 42, art: 'p_fei', src: '《東山經》「其狀如牛而白首，一目而蛇尾」', how: '走過的地方都會枯死，毒地留 4 秒。獨眼亮起來時射出目光，慢慢往你掃過去。半血後衝撞的路上也會留下毒。' },
  xt: { n: '刑天', k: .95, r: 32, art: 'p_xt', src: '《海外西經》「刑天與帝爭神，帝斷其首」', how: '盾牌擋住正面 80% 的傷害，要繞到側面。引他撞上畫的邊緣或石頭，盾會脫手 4 秒。' },
  taotie: { n: '饕餮', k: 1, r: 58, art: 'p_taotie', src: '《北山經》郭璞注「食人未盡，還害其身」', how: '張口時會把你往嘴裡吸，靠太近會被咬；兩隻長眼睛的手會拍下來。吃飽之後，再把吞下去的全部吐出來。' },
  xl: { n: '相柳', k: 1, r: 48, art: 'p_xl', src: '《海外北經》「九首，以食于九山」', how: '九顆頭輪流咬人和吐毒。每少九分之一生命就斷一顆頭，斷頭會炸成毒澤。' },
  luwu: { n: '陸吾', k: 1, r: 40, art: 'p_luwu', src: '《西山經》「虎身而九尾，人面而虎爪」', how: '九條尾巴輪流往你腳下刺；從天上降下玉柱，柱子之間會連成光。半血後九尾齊出，只留一個缺口。' },
  yinglong: { n: '應龍', k: 1, r: 44, art: 'p_yinglong', src: '《大荒東經》「旱而為應龍之狀，乃得大雨」', how: '整條龍從畫面外飛過，沿路打雷。落地後噴出水柱橫掃，再招來水龍捲。身體碰到也會受傷。' },
  zy: { n: '燭陰', k: 1, r: 46, art: 'p_zy', src: '《海外北經》「鍾山之神，名曰燭陰」', how: '睜眼是晝，目光會掃過整張紙；閉眼是夜，吹氣成冬、呼氣成夏。身體也會傷人。' },
};
/* ---------- 道具：打破墨罈、打倒敵人都可能掉，碰到就立刻生效 ---------- */
// w 是出現的機會；s 是撿到時的提示；k 是「破墨威力」的倍數
export const ITEMS = {
  peach: { n: '仙桃', art: 'peach', w: 20, heal: 25, s: '回復 25 點生命', d: '立刻回復 25 點生命。生命越低，越容易出現。' },
  lode: { n: '磁石', art: 'i_lode', w: 13, s: '墨滴和銅錢全部飛過來', d: '把整張紙上的墨滴和銅錢，全部吸到你身上。' },
  seal: { n: '定身符', art: 'i_seal', w: 10, dur: 4, s: '妖獸和敵彈定住 4 秒', d: '所有妖獸和敵彈停住 4 秒。首領不會停，但動作慢一半。' },
  bomb: { n: '震天雷', art: 'i_bomb', w: 11, r: 300, k: 8, s: '炸開一大圈', d: '炸開半徑 300 的火焰，造成 800% 破墨威力的傷害，並清掉圈內的敵彈。' },
  bell: { n: '清心鈴', art: 'i_bell', w: 14, dur: 6, r: 110, s: '敵彈全部化成墨滴', d: '畫面上的敵彈全部化成墨滴。之後 6 秒，靠近你 110 以內的敵彈也會碎掉。' },
  guard: { n: '金鐘罩', art: 'i_guard', w: 8, hits: 3, s: '擋下接下來 3 次傷害', d: '擋下接下來的 3 次傷害，用完才會消失。再撿一個就補滿。' },
  wind: { n: '神行靴', art: 'i_wind', w: 9, dur: 10, spd: .4, dash: 2.5, s: '跑得更快，輕功好得更快', d: '10 秒內移動速度 +40%，輕功的冷卻速度變成 2.5 倍。' },
  wine: { n: '烈酒', art: 'i_wine', w: 9, dur: 10, fast: 1.6, s: '出招速度變成 1.6 倍', d: '10 秒內，所有兵器的冷卻速度變成 1.6 倍。' },
  brush: { n: '點睛筆', art: 'i_brush', w: 8, dur: 8, s: '每一擊都是爆擊', d: '8 秒內，兵器的每一擊都必定爆擊。' },
  doll: { n: '紙人', art: 'i_doll', w: 10, dur: 6, r: 110, k: 5, s: '妖獸改追紙人', d: '放下一個替身，附近的妖獸 6 秒內改追紙人。時間到就炸開半徑 110，造成 500% 破墨威力的傷害。' },
  gold: { n: '元寶', art: 'i_gold', w: 11, coin: 25, s: '得到 25 錢', d: '得到 25 錢，可以在卷與卷之間買東西。' },
  ink: { n: '墨錠', art: 'i_ink', w: 3, ink: 1, s: '永久加成用的墨錠 +1', d: '得到 1 錠墨，直接存進標題的「文房」。很少見。' },
};
export const ITEM_IDS = Object.keys(ITEMS);

export const SHOP = {
  heal: { n: '金創藥', d: '立刻回復 40% 生命', c: 25 }, book: { n: '殘頁', d: '多一次三選一', c: 45, up: 25 }, roll: { n: '骰子', d: '重抽 +2', c: 20, up: 10 }, ban: { n: '橡皮', d: '剔除 +2', c: 15, up: 10 }, life: { n: '護身符', d: '倒下時原地復活一次，回復一半生命', c: 90, one: 1 },
};

/* ---------- 計算 ---------- */
export const baseMods = () => ({ dmg: 1, cd: 1, area: 1, crit: HERO.crit, cdmg: HERO.cdmg, react: 1, amt: 0, dur: 1, hp: HERO.hp, arm: 0, regen: 0, spd: 1, dash: 1, pick: 1, xp: 1 });
export function mods(arts, ups = {}) {
  const m = baseMods(); for (const id in arts) { const a = ARTS[id], i = arts[id] - 1; const put = (k, v) => { if (k === 'cd' || k === 'dash') m[k] *= 1 - v; else m[k] += v; }; put(a.k, a.v[i]); if (a.k2) put(a.k2, a.v2[i]); }
  for (const id in ups) { const u = UPS[id]; if (u && u.k !== 'reroll') m[u.k] += u.v * ups[id]; } return m;
}
