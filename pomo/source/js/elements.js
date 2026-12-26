// 六種墨性排成一圈：水、雷、金、毒、火、風。相鄰的兩種碰在一起，就會破墨。顏色取自國畫顏料
export const EL = [ // 木、土、陰、陽只當特效的顏色用，不會染在敵人身上
  { n: '金', pig: '泥金', c: [.66, .47, .12], h: '#8f6413' }, { n: '木', pig: '石綠', c: [.20, .45, .33], h: '#2c6a4c' }, { n: '水', pig: '石青', c: [.14, .32, .52], h: '#1f4d80' },
  { n: '火', pig: '朱砂', c: [.84, .35, .10], h: '#bf3a17' }, { n: '土', pig: '赭石', c: [.52, .33, .18], h: '#7a4c29' },
  { n: '雷', pig: '青金石', c: [.42, .27, .76], h: '#5b3bb0' }, { n: '風', pig: '月白', c: [.36, .63, .68], h: '#2f7d88' }, { n: '陰', pig: '玄墨', c: [.17, .14, .32], h: '#2b2452' },
  { n: '陽', pig: '藤黃', c: [.95, .71, .16], h: '#a86c00' }, { n: '毒', pig: '銅綠', c: [.45, .60, .10], h: '#5c7a0c' },
];
export const [JIN, MU, SHUI, HUO, TU, LEI, FENG, YIN, YANG, DU] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
export const RING = [SHUI, LEI, JIN, DU, HUO, FENG]; // 圖上從正上方開始順時針排

/* ---------- 破墨 ----------
   敵人腳下已經有一種顏色，再被圈上相鄰的另一種打中，就會破墨，不分先後。
   k 是「破墨威力」的倍數，r 是半徑 */
export const burst = (lv, m = 1) => Math.round((16 + 3 * lv + lv * lv / 18) * m); // 破墨威力，隨角色等級成長
export const MARK_T = 4;
export const REACT = {
  霆: { a: SHUI, b: LEI, n: '水＋雷', k: 1.3, r: 160, nt: 6, s: '連環雷', d: '雷順著水跑，連續電到 6 個敵人，各造成 130% 破墨威力的傷害。' },
  磁: { a: LEI, b: JIN, n: '雷＋金', k: 1.3, r: 120, s: '吸成一團', d: '把半徑 120 內的敵人吸成一團，再造成 130% 破墨威力的傷害。' },
  蝕: { a: JIN, b: DU, n: '金＋毒', k: .5, r: 130, nt: 8, s: '破甲腐蝕', d: '護甲被腐蝕：受到的傷害 +20%，持續 4 秒，並且每 0.4 秒再受 50% 破墨威力的傷害，共 8 次。目標倒下時，傳給旁邊的 2 個敵人。' },
  爆: { a: DU, b: HUO, n: '毒＋火', k: 1.9, r: 88, s: '大爆炸', d: '毒氣被點著，炸開半徑 88，造成 190% 破墨威力的傷害。' },
  颺: { a: HUO, b: FENG, n: '火＋風', k: .8, r: 100, bk: .28, s: '延燒', d: '火勢順著風捲開半徑 100，造成 80% 破墨威力的傷害，並讓敵人著火 3 秒，每 0.5 秒再燒 28%。' },
  凝: { a: FENG, b: SHUI, n: '風＋水', k: 1, r: 60, s: '結冰', d: '寒風把水吹成冰：凍住半徑 60 內的敵人 1.5 秒，造成 100% 破墨威力的傷害。' },
};
for (const ch in REACT) REACT[ch].ch = ch;
const PAIR = new Map(); for (const Q of Object.values(REACT)) { PAIR.set(Q.a * 16 + Q.b, Q); PAIR.set(Q.b * 16 + Q.a, Q); }
// 腳下是 mark 色的敵人，被 el 打中，會破出哪一種
export const reactOf = (mark, el) => mark >= 0 ? PAIR.get(mark * 16 + el) || null : null;
// 某一種墨性參與的破墨：每一種都剛好兩個
export const reactsWith = el => Object.values(REACT).filter(Q => Q.a === el || Q.b === el);
