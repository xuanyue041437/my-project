// 存檔：先寫在這台裝置的瀏覽器裡。登入 Claude 的頁面主人，會再同步一份到自己的私人空間，手機和電腦就能接著玩。
// 讀寫失敗時遊戲照常進行，只是不會記得。
import { ARMS, UPS, BOOKS, BOOKN, MAP_IDS, MBY } from './data.js';
export const OPEN = 3; // 打倒第幾隻首領，就打開下一張地圖
const K = 'pomo.v2', G = 'pomo.scroll.v2', K1 = 'pomo.v1';
// 設定的預設值。操作：stick 搖桿模式、ss 大小、so 透明度、sens 推多遠才全速、sp／dp 自己擺的位置、ds 輕功鈕大小、tap 點畫面也是輕功、aim2 第二指瞄準
// 回饋：vib 震動 0～3、viba 連小動作也震、ui 操作音、ns 數字大小、stop 命中停頓、shake 晃動、flash 閃光、low 低血量提醒
// 畫面：cam 鏡頭、fxa 自己特效的濃淡、fxd 後期自動變淡、bc 敵彈顏色、dot 判定點、ptr 道具方向。敵彈：bd 數量、bv 速度、ad 自動閃避
export const SET = { m: .7, s: .9, stick: 'fix', ss: 1, so: .8, sens: 1, sp: null, dp: null, ds: 1, tap: true, aim: 'auto', aim2: true, vib: 2, viba: true, ui: true, nums: 2, ns: 1, stop: true, shake: 1, flash: true, low: true, q: 'auto', cam: 'std', fxa: 1, fxd: true, bc: 0, dot: true, ptr: true, bd: 1, bv: 1, ad: false };
// 舊版的設定：震動原本是開關，「減少閃光與震動畫面」拆成兩項
const fixSet = s => { if (!s) return {}; s = { ...s }; if (typeof s.vib === 'boolean') s.vib = s.vib ? 2 : 0; if (s.calm) { s.shake = .2; s.flash = false; } delete s.calm; return s; };
// ink 墨錠；ups 文房、hone 磨礪、own 買過的書、books 帶著的書；maps 每張地圖打到第幾隻首領、打完幾次
const base = () => ({ v: 2, at: 0, ink: 0, ups: Object.fromEntries(Object.keys(UPS).map(k => [k, 0])), hone: {}, own: [], books: [], maps: {}, map: MAP_IDS[0], run: null, mid: null, diff: 'nong', first: 'jian', eyes: null, seen: {}, st: { runs: 0, wins: 0, kills: 0, time: 0 }, tut: 0, set: { ...SET } });
const get = (k, d) => { try { const s = localStorage.getItem(k); return s ? JSON.parse(s) : d; } catch { return d; } };
const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
// 舊版一局是七卷，現在一局是一張地圖：墨錠、文房、紀錄與設定照舊，玩到一半的那一局沒辦法接。走得越遠的人，一開始打開的地圖越多
const fromOld = s => { const d = { ...s, v: 2, run: null, mid: null, maps: {} }, n = s.st?.wins > 0 ? 4 : (s.best?.stage || 0) >= 4 ? 3 : s.st?.runs > 0 ? 2 : 1; for (let i = 0; i < n - 1; i++) d.maps[MAP_IDS[i]] = { best: OPEN, wins: 0 }; if (!ARMS[d.first]) d.first = 'jian'; for (const k of ['best', 'met', 'beat', 'evo', 'last', 'seen']) delete d[k]; return d; };
const fill = s => { if (s && s.v < 2) s = fromOld(s); const b = base(), d = { ...b, ...s }; if (s?.set) s = { ...s, set: fixSet(s.set) }; for (const k of ['ups', 'st', 'set']) d[k] = { ...b[k], ...(s?.[k] || {}) }; for (const k of ['run', 'mid']) { const r = k === 'mid' ? d.mid?.run : d.run; if (r && (r.v !== 3 || !MBY[r.map] || Object.keys(r.arms).some(a => !ARMS[a]))) d[k] = null; } if (!d.run) d.mid = null; if (!MBY[d.map]) d.map = MAP_IDS[0]; d.own = d.own.filter(k => BOOKS[k]); d.books = d.books.filter(k => d.own.includes(k)).slice(0, BOOKN); return d; };
export const store = {
  d: base(), scroll: [], ref: null, late: null, busy: 0, dirty: 0, timer: 0,
  load(hot) { this.d = fill(get(K, null) || hot || get(K1, null) || {}); this.boot = this.d.at || 0; this.scroll = get(G, []); if (!Array.isArray(this.scroll)) this.scroll = []; },
  // 打開了沒：第一張一直開著；打倒上一張地圖的第三隻首領，就打開下一張
  open(id) { const i = MAP_IDS.indexOf(id); return i < 1 || (this.d.maps[MAP_IDS[i - 1]]?.best || 0) >= OPEN; },
  save(now) { this.d.at = Date.now(); put(K, this.d); if (!this.ref) return; this.dirty = 1; if (now) { this.push(); return; } if (!this.timer) this.timer = setTimeout(() => { this.timer = 0; this.push(); }, 6000); },
  // 一次只寫一份，寫的時候又有新的變化，就等寫完再補
  async push() { if (!this.ref || this.busy || !this.dirty) return; this.busy = 1; this.dirty = 0; try { await this.ref.set({ at: this.d.at, s: JSON.stringify(this.d) }); } catch { /* 沒同步到也沒關係，下次再試 */ } this.busy = 0; if (this.dirty && !this.timer) this.timer = setTimeout(() => { this.timer = 0; this.push(); }, 6000); },
  // 連上自己的私人空間。雲端比較新就換成雲端的，回傳 true
  async link() {
    const use = globalThis.claude?.use; if (!use) return false; try {
      const [db, user] = await Promise.all([use('db'), use('user')]), id = await user?.id?.(); if (!db || !id) return false; const ref = db.doc(`data/users/${id}/save`); let s = null; for (let i = 0; i < 5; i++) { s = await ref.get(); if (!s.metadata?.fromCache) break; await new Promise(r => setTimeout(r, 1500)); } if (!s || s.metadata?.fromCache) return false;
      this.ref = ref; const c = s.exists ? s.data() : null; if (c?.s && c.at > this.boot) { const v = JSON.parse(c.s); if (this.d.at === this.boot) { const set = this.boot ? this.d.set : v.set; this.d = fill({ ...v, set }); this.boot = this.d.at; put(K, this.d); return true; } this.late = fill(v); return true; } if (this.d.at > (c?.at || 0)) { this.dirty = 1; this.push(); }
    } catch { /* 沒登入或連不上，就只存在這台裝置 */ } return false;
  },
  // 頁面放著沒關、又在別台玩過：回到標題畫面時再看一次，別台比較新就換過來
  async refresh(can) { if (!this.ref || this.busy || this.dirty) return false; try { const s = await this.ref.get(), c = s.exists && !s.metadata?.fromCache ? s.data() : null; if (!c?.s || c.at <= this.d.at || !can()) return false; this.d = fill({ ...JSON.parse(c.s), set: this.d.set }); this.boot = this.d.at; put(K, this.d); return true; } catch { return false; } },
  // 雲端的進度太晚才到、這裡已經開始玩了：永久加成與紀錄取兩邊比較好的，進行中的一局以這裡為準
  merge() { const L = this.late, d = this.d; if (!L) return; this.late = null; for (const k of ['ups', 'hone', 'st']) for (const q in L[k]) d[k][q] = Math.max(d[k][q] || 0, L[k][q]); d.ink = Math.max(d.ink, L.ink); d.own = [...new Set([...d.own, ...L.own])]; for (const m in L.maps) { const a = d.maps[m] || { best: 0, wins: 0 }, b = L.maps[m]; d.maps[m] = { best: Math.max(a.best, b.best), wins: Math.max(a.wins, b.wins) }; } d.eyes ||= L.eyes; Object.assign(d.seen, L.seen); if (!d.run) { d.run = L.run; d.mid = L.mid; } this.save(); },
  addPic(p) { this.scroll.unshift(p); const size = () => this.scroll.reduce((n, q) => n + (q.img?.length || 0), 0); while (this.scroll.length > 18 || (this.scroll.length > 6 && size() > 2e6)) this.scroll.pop(); while (this.scroll.length && !put(G, this.scroll)) this.scroll.pop(); },
  wipe() { this.d = base(); this.scroll = []; try { for (const k of [K, G, K1, 'pomo.scroll.v1']) localStorage.removeItem(k); } catch { /* 無法使用儲存空間 */ } this.save(1); },
};
