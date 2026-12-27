// 五行：金、木、水、火、土會染在敵人身上，照相生的順序破墨。顏色取自國畫顏料
export const EL = [ // 雷、風、陰、陽、毒只當特效的顏色用，不會染在敵人身上
  { n: '金', pig: '泥金', c: [.66, .47, .12], h: '#8f6413' }, { n: '木', pig: '石綠', c: [.20, .45, .33], h: '#2c6a4c' }, { n: '水', pig: '石青', c: [.14, .32, .52], h: '#1f4d80' },
  { n: '火', pig: '朱砂', c: [.84, .35, .10], h: '#bf3a17' }, { n: '土', pig: '赭石', c: [.52, .33, .18], h: '#7a4c29' },
  { n: '雷', pig: '青金石', c: [.42, .27, .76], h: '#5b3bb0' }, { n: '風', pig: '月白', c: [.36, .63, .68], h: '#2f7d88' }, { n: '陰', pig: '玄墨', c: [.17, .14, .32], h: '#2b2452' },
  { n: '陽', pig: '藤黃', c: [.95, .71, .16], h: '#a86c00' }, { n: '毒', pig: '銅綠', c: [.45, .60, .10], h: '#5c7a0c' },
];
export const [JIN, MU, SHUI, HUO, TU, LEI, FENG, YIN, YANG, DU] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
export const RING = [SHUI, MU, HUO, TU, JIN]; // 相生的順序：水生木、木生火、火生土、土生金、金生水
export const INKN = 5; // 會染在敵人身上的只有金木水火土；雷、風、陰、陽、毒只當特效的顏色用

/* ---------- 破墨 ----------
   先用一種墨打中敵人，在牠腳下留下顏色；再用它「生」出來的那一種去打，就會破墨。要照相生的順序，反過來不算。
   a 是先染上的顏色，b 是後來破開它的顏色。k 是「破墨威力」的倍數，r 是半徑 */
export const burst = (lv, m = 1) => Math.round((16 + 3 * lv + lv * lv / 18) * m); // 破墨威力，隨角色等級成長
export const MARK_T = 4;
export const REACT = {
  榮: { a: SHUI, b: MU, n: '水生木', k: 1, r: 0, s: '藤蔓纏身', d: '藤蔓纏住目標 1.5 秒，造成 100% 破墨威力的傷害，並讓你回復 1 點生命。' },
  燎: { a: MU, b: HUO, n: '木生火', k: 1.3, r: 80, s: '引火炸開', d: '引爆半徑 80 的火焰，對裡面所有敵人造成 130% 破墨威力的傷害。' },
  燼: { a: HUO, b: TU, n: '火生土', k: .35, r: 64, s: '焦土', d: '留下半徑 64 的焦土 3 秒，每 0.5 秒造成 35% 破墨威力的傷害，並減速 30%。' },
  鋒: { a: TU, b: JIN, n: '土生金', k: 2.5, r: 0, s: '破甲', d: '對目標造成 250% 破墨威力的傷害，並破甲 4 秒（受到的傷害 +20%）。' },
  凝: { a: JIN, b: SHUI, n: '金生水', k: .9, r: 60, s: '結冰', d: '凍住半徑 60 內的敵人 1.5 秒，造成 90% 破墨威力的傷害。' },
};
for (const ch in REACT) REACT[ch].ch = ch;
const PAIR = new Map(); for (const Q of Object.values(REACT)) PAIR.set(Q.a * 16 + Q.b, Q);
// 腳下是 mark 色的敵人，被 el 打中，會破出哪一種：只有 el 是 mark 生出來的那一種才會
export const reactOf = (mark, el) => mark >= 0 ? PAIR.get(mark * 16 + el) || null : null;
// 某一種墨性參與的破墨：每一種都剛好兩個
export const reactsWith = el => Object.values(REACT).filter(Q => Q.a === el || Q.b === el);
